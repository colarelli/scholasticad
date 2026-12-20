'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {gunzipSync} = require('node:zlib');
const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';
const html = execFileSync(php, ['-r',
    '$_SERVER["HTTP_HOST"]="127.0.0.1"; $_SERVER["REMOTE_ADDR"]="127.0.0.1"; require "index.php";'
], {cwd: root, maxBuffer: 5e6});
const mime = {'.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
    '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.webp': 'image/webp'};
const evidence = process.env.SCHAD_ARCH_EVIDENCE;

async function boot(browser, width, height, options = {}) {
    const page = await browser.newPage({viewport: {width, height}, ...options, locale: 'it-IT', acceptDownloads: true});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', async dialog => {
        errors.push(dialog.message());
        await dialog.dismiss();
    });
    page.on('console', message => {
        if (message.type() === 'error' && !/^(Failed to load resource|Permissions policy violation: unload)/.test(message.text())) {
            errors.push(message.text());
        }
    });
    page.errors = errors;
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') {
            return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        }
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        if (!file.startsWith(root + path.sep)) return route.fulfill({status: 404});
        try {
            await fs.access(file);
            return route.fulfill({path: file, contentType: mime[path.extname(file)]});
        } catch {
            return route.fulfill({status: 404});
        }
    });
    await page.goto(host + '/index.php', {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => {
        window.main = window.angular && angular.element(document.getElementById('main')).scope();
        return main?.renderer && main.history.states.length && !document.querySelector('.total')?.classList.contains('hided');
    }, null, {timeout: 45000}).catch(error => {
        throw new Error('CAD bootstrap failed: ' + JSON.stringify(errors), {cause: error});
    });
    await page.evaluate(() => {
        const addMesh = Preview3D.prototype.addMesh;
        Preview3D.prototype.addMesh = function (mesh) {
            if (mesh.name === 'arch-preview') {
                window.archPreview = mesh;
                window.archViewport = this;
            }
            return addMesh.call(this, mesh);
        };
    });
    return page;
}

async function capture(page, name) {
    if (evidence) await page.screenshot({path: path.join(evidence, name + '.png'), animations: 'disabled'});
}

async function open(page) {
    const menu = await page.locator('#sidebar').evaluate(sidebar =>
        [...sidebar.querySelectorAll('.title-sidebar')].map(heading => heading.getAttribute('data-sch-i18n-text')));
    const index = menu.indexOf('arch.sidebar');
    assert.ok(index > 0);
    assert.deepEqual(menu.slice(index - 1, index + 2), ['sidebar.section.mathematics', 'arch.sidebar', 'sidebar.section.drawing']);
    for (const id of ['column', 'dome']) {
        assert.ok(await page.locator(`[data-architecture-future="${id}"]`).isDisabled());
    }
    await page.waitForFunction(() => !main.showArchPanelFlag && !main.disableRender && !main.insertMode);
    await page.locator('[data-open-arch]').click();
    await page.locator('#arch-workspace .arch-preview-3d canvas').waitFor();
    await page.locator('#arch-workspace .arch-outline').waitFor();
    await page.locator('#arch-workspace').evaluate(element =>
        Promise.all(element.getAnimations().map(animation => animation.finished.catch(() => {}))));
}

function waitWorkspaceClosed(page) {
    return page.locator('#arch-workspace').waitFor({state: 'hidden'});
}

async function scene(page) {
    return page.evaluate(() => ({
        count: main.sceneObjects.length,
        history: main.history.actualState,
        recipe: main.sceneObjects[0]?.geometry.parameters,
        selected: main.selectedObjects.map(mesh => mesh.name)
    }));
}

async function chooseFamily(section, family) {
    await section.locator('.arch-family-picker summary').click();
    await section.locator(`[data-arch-family=${family}]`).click();
}

async function localization(page) {
    const works = JSON.parse(await fs.readFile(path.join(root, 'assets/arch-catalog/catalog.json'), 'utf8'));
    const registry = JSON.parse(await fs.readFile(path.join(root, 'js/i18n/locales/registry.json'), 'utf8'));
    await open(page);
    const section = page.locator('#arch-workspace');
    await chooseFamily(section, 'segmental');
    await section.locator('[data-arch-open-catalog]').click();
    const card = section.locator('[data-arch-work="ponte-vecchio"]');
    await card.waitFor();
    for (const {code} of registry) {
        const actual = await page.evaluate(async ({code, works}) => {
            const api = ScholastiCADI18n;
            await api.setLocale(code);
            const scope = angular.element(document.querySelector('#arch-workspace')).scope();
            const reference = Object.keys(ScholastiCADBootstrapLocales.it.translation).filter(key => key.startsWith('arch.'));
            const dictionary = ScholastiCADBootstrapLocales[code].translation;
            return {
                missing: reference.filter(key => !dictionary[key]?.trim()),
                sector: api.t('arch.singleSector', {index: 2, total: 5}),
                title: api.t('arch.catalog.title'),
                works: works.map(work => scope.archWorkText(work)),
                links: works.flatMap(work => work.links.map(link => scope.archLinkText(link)))
            };
        }, {code, works});
        assert.deepEqual(actual.missing, [], code);
        assert.match(actual.sector, /2/);
        assert.match(actual.sector, /5/);
        assert.doesNotMatch(actual.sector, /[{}]/);
        assert.deepEqual(actual.works, works.map(work => work[code]), code);
        for (const work of works) for (const field of ['name', 'place', 'date', 'context', 'observe']) {
            assert.ok(work[code][field]?.trim(), `${code}: ${work.id}.${field}`);
        }
        assert.deepEqual(actual.links, works.flatMap(work => work.links.map(link => link.labels?.[code] || link.label)), code);
        const work = works.find(work => work.id === 'ponte-vecchio');
        const info = card.locator('.arch-architecture-info');
        await info.locator('h3').filter({hasText: work[code].name}).waitFor();
        assert.equal(await info.locator('.arch-work-date').innerText(), `${work[code].place} · ${work[code].date}`);
        assert.equal(await info.locator('p').nth(1).innerText(), work[code].context);
        assert.equal(await info.locator('.arch-observe').innerText(), work[code].observe);
        assert.equal(await info.locator('li a').first().innerText(), work.links[0].labels?.[code] || work.links[0].label);
        assert.equal(await section.locator('#arch-architecture-title').innerText(), actual.title);
    }
    await page.evaluate(() => ScholastiCADI18n.setLocale('it'));
    await section.locator('[data-arch-close-catalog]').click();
    await section.locator('[data-arch-cancel]').click();
    await waitWorkspaceClosed(page);
    console.log('Archi: localizzazione di tutte le lingue e delle 21 opere verificata');
}

async function catalog(page, section, size) {
    for (const [family, expected] of [['horseshoe', 3], ['round', 3], ['segmental', 2], ['pointed', 3], ['elliptic', 1]]) {
        await chooseFamily(section, family);
        await section.locator('[ng-model=generationMode]').selectOption('opening');
        await section.locator('[data-arch-input=leg]').fill('31,5');
        if (family === 'round') await section.locator('[data-arch-input=leg]').fill('');
        await section.locator('[data-arch-layer=dimensions]').check();
        await section.locator('.arch-front-tools .zoom-in').click();
        const draft = () => section.evaluate(element => {
            const scope = angular.element(element).scope();
            return {recipe: scope.model.recipe, inputs: scope.inputs, layers: scope.layers,
                viewBox: element.querySelector('.arch-front').getAttribute('viewBox'),
                camera: archViewport.getCamera().position.toArray(), history: main.history.actualState,
                outline: element.querySelector('.arch-outline').getAttribute('d')};
        });
        // A voluntary zoom also inhibits any still-pending automatic fit from the parameter edit.
        await section.locator('.arch-preview-area .zoom-out').click();
        const before = await draft();
        await section.locator('[data-arch-open-catalog]').click();
        const gallery = section.locator('.arch-architecture');
        await gallery.locator('[data-arch-work]').waitFor();
        assert.equal(await gallery.locator('[data-arch-work]').count(), 1);
        assert.equal(await gallery.locator('[data-arch-work-option]').count(), expected);
        for (const option of await gallery.locator('[data-arch-work-option]').all()) {
            await option.click();
            const image = gallery.locator('.arch-photo-target > img:not(.arch-catalog-detail-photo)');
            await image.evaluate(node => node.decode());
            assert.ok(await image.evaluate(node => node.naturalWidth > 200 && node.currentSrc.startsWith(location.origin)));
            assert.ok(await gallery.locator('a[href^="https://"]').count() >= 2);
            assert.ok(await gallery.locator('.arch-ideal-comparison svg').isVisible());
        }
        if (family === 'round') {
            await gallery.locator('[data-arch-work-option=colosseo]').click();
            await capture(page, size + '-architettura');
            await gallery.locator('.arch-photo-modes button').last().click();
            assert.ok(await gallery.locator('img.arch-catalog-detail-photo').isVisible());
            await capture(page, size + '-architettura-dettaglio');
            await gallery.locator('.arch-photo-target').click();
            assert.ok(await gallery.locator('.arch-image-zoom').isVisible());
            assert.ok(await gallery.locator('.arch-image-scroll').evaluate(el => el.scrollWidth > el.clientWidth));
            const scroller = gallery.locator('.arch-image-scroll');
            const picture = await scroller.boundingBox();
            const beforePan = await scroller.evaluate(el => [el.scrollLeft, el.scrollTop]);
            await page.mouse.move(picture.x + picture.width / 2, picture.y + picture.height / 2);
            await page.mouse.down();
            await page.mouse.move(picture.x + picture.width / 2 - 60, picture.y + picture.height / 2 - 40, {steps: 4});
            await page.mouse.up();
            assert.ok(await gallery.locator('.arch-image-zoom').count());
            assert.notDeepEqual(await scroller.evaluate(el => [el.scrollLeft, el.scrollTop]), beforePan);
            await capture(page, size + '-architettura-zoom');
            await gallery.locator('.arch-image-stage .home').click();
            assert.equal(await gallery.locator('.arch-image-zoom').count(), 0);
            assert.deepEqual(await scroller.evaluate(el => [el.scrollLeft, el.scrollTop]), [0, 0]);
            await capture(page, size + '-architettura-ripristino');
            await page.keyboard.press('Escape');
        } else {
            await section.locator('[data-arch-close-catalog]').click();
        }
        await gallery.waitFor({state: 'detached'});
        assert.deepEqual(await draft(), before);
        if (family === 'round') {
            assert.equal(await section.locator('[data-arch-input=leg]').inputValue(), '');
            assert.ok(await section.locator('[data-arch-confirm]').isDisabled());
        }
        await section.locator('.arch-front-tools .home').click();
        if (family === 'round') await capture(page, size + '-ritorno-alla-bozza');
    }
}

async function basic(page, size) {
    const before = await scene(page);
    await open(page);
    const section = page.locator('#arch-workspace');
    const confirm = section.locator('[data-arch-confirm]');
    const span = section.locator('[data-arch-input=span]');
    const polygon = section.locator('.arch-outline');
    const original = await polygon.getAttribute('d');
    await span.fill('');
    assert.ok(await confirm.isDisabled());
    assert.equal(await polygon.getAttribute('d'), original);
    await span.fill('100,5');
    assert.ok(await confirm.isEnabled());
    await span.fill('108,5');
    assert.notEqual(await polygon.getAttribute('d'), original);
    await span.fill('100');
    for (const id of ['round', 'segmental', 'pointed', 'horseshoe']) {
        await chooseFamily(section, id);
        assert.ok(await confirm.isEnabled());
        if (id === 'segmental') {
            const rise = section.locator('[data-arch-input=rise]');
            await rise.fill('50');
            assert.ok(await confirm.isDisabled());
            await rise.fill('30,5');
            assert.ok(await confirm.isEnabled());
        }
        if (id === 'pointed') {
            for (const preset of ['low', 'high', 'equilateral']) {
                await section.locator(`[data-arch-preset=${preset}]`).click();
                assert.ok(await confirm.isEnabled());
            }
        }
        const layout = await section.evaluate(element => {
            const actions = element.querySelector('.arch-actions').getBoundingClientRect();
            const views = Array.from(element.querySelectorAll('.arch-card'), card => card.getBoundingClientRect());
            return actions.right <= innerWidth && actions.bottom <= innerHeight &&
                views.every(view => view.right <= innerWidth && view.bottom <= innerHeight && view.width >= 200) &&
                element.querySelector('.arch-body').scrollWidth <= element.querySelector('.arch-body').clientWidth;
        });
        assert.ok(layout, `${size} ${id} layout`);
        assert.ok(await section.evaluate(element => {
            const {drawing, model} = angular.element(element).scope();
            const points = new Set(Array.from(element.querySelector('.arch-outline').getAttribute('d')
                .matchAll(/[ML]([^, ]+),([^ ]+)/g), ([, x, y]) => x + ',' + y));
            const mesh = window.archPreview.geometry;
            return model.profile.length === points.size && mesh.vertices.length === points.size * 2 &&
                mesh.vertices.every(v => points.has((drawing.x0 + v.x * drawing.scale) + ',' +
                    (drawing.y0 - v.y * drawing.scale))) &&
                Math.abs(mesh.parameters.rise ?? mesh.parameters.span / 2) === model.f;
        }), `${id} SVG and mesh share every profile point`);
        await capture(page, `${size}-${id}`);
        await section.locator('[data-arch-layer=dimensions]').check();
        assert.equal(await section.locator('.arch-dimension').count(), id === 'horseshoe' ? 4 : 3);
        assert.equal(await section.locator('.arch-construction').count(), 0);
        await section.locator('[data-arch-layer=construction]').check();
        assert.equal(await section.locator('.arch-guide-circle').count(), id === 'pointed' ? 2 : 1);
        await section.locator('[data-arch-layer=names]').check();
        assert.ok(await section.locator('.arch-names').isVisible());
        assert.equal(await section.locator('.arch-names text').count(), 0);
        assert.ok(await section.locator('.arch-name-key').isVisible());
        await capture(page, `${size}-${id}-layers`);
        await section.locator('[data-arch-layer=dimensions]').uncheck();
        assert.equal(await section.locator('.arch-dimension').count(), 0);
        assert.ok(await section.locator('.arch-names').isVisible());
        await section.locator('[data-arch-layer=construction]').uncheck();
        await section.locator('[data-arch-layer=names]').uncheck();
    }
    await section.locator('[data-arch-side=math]').click();
    assert.match(await section.locator('.arch-math').innerText(), /L² \/ \(8f\) \+ f \/ 2/);
    await section.locator('[data-arch-property=radius]').click();
    assert.ok(await section.locator('.arch-construction .arch-highlight').count() > 0);
    await capture(page, `${size}-formulas`);
    await section.locator('[data-arch-side=parameters]').click();
    await catalog(page, section, size);
    await section.locator('[data-arch-cancel]').click();
    await waitWorkspaceClosed(page);
    assert.deepEqual(await scene(page), before);
    assert.equal(await section.isVisible(), false);
    await open(page);
    const previewVertices = await page.evaluate(() => archPreview.geometry.vertices.map(v => v.toArray()));
    await confirm.click();
    await waitWorkspaceClosed(page);
    assert.equal(await section.isVisible(), false);
    const inserted = await scene(page);
    assert.equal(inserted.count, before.count + 1);
    assert.equal(inserted.recipe.family, 'round');
    assert.equal(inserted.history, before.history + 1);
    assert.deepEqual(await page.evaluate(() => main.sceneObjects[0].geometry.vertices.map(v => v.toArray())), previewVertices);
    await select(page);
    const selected = await scene(page);
    await open(page);
    await page.keyboard.press('Escape');
    await waitWorkspaceClosed(page);
    assert.deepEqual(await scene(page), selected);
    assert.deepEqual(page.errors, []);
}

async function select(page, name) {
    await page.evaluate(name => main.$apply(() => {
        main.deselectAll();
        main.selectedObjects = [main.sceneObjects.find(mesh => name ? mesh.name === name : mesh.geometry.type === 'ArchGeometry')];
        main.selectObjects();
    }), name);
}

async function archState(page, name) {
    return page.evaluate(name => {
        main.scene.updateMatrixWorld(true);
        const mesh = main.sceneObjects.find(obj => obj.geometry.type === 'ArchGeometry' && (name === 'mirrored'
            ? new THREE.Matrix4().fromArray(obj.geometry.archFrame).determinant() < 0 : (!name || name === obj.name)));
        if (!mesh) return null;
        const {vertices, faces, parameters, archFrame} = mesh.geometry;
        const round = array => array.map(n => Math.round(n * 1e7) / 1e7 || 0);
        const world = vertices.map(v => v.clone().applyMatrix4(mesh.matrixWorld));
        const volume = faces.reduce((sum, {a, b, c}) => sum + world[a].dot(world[b].clone().cross(world[c])) / 6, 0);
        return {name: mesh.name, recipe: parameters, frame: round(archFrame),
            matrix: round(mesh.matrixWorld.toArray()), world: world.map(v => round(v.toArray())),
            hole: mesh.hole, color: mesh.originalHex.getHex(), faces: faces.length,
            closed: THREE.BooleanGeometryUtils.inspectBoundaryIncidence(mesh.geometry).ok, volume};
    }, name);
}

function assertSameArch(actual, expected) {
    assert.ok(actual && expected);
    assert.ok(Math.abs(actual.volume - expected.volume) < 1e-5);
    assert.deepEqual({...actual, volume: undefined}, {...expected, volume: undefined});
}

async function recover(page, direction, index) {
    await page.evaluate(dir => main.$apply(() => main.recoverHistory(dir)), direction);
    await page.waitForFunction(expected => main.history.actualState === expected, index);
}

async function dump(page) {
    return page.evaluate(() => {
        main.deselectAll();
        return JSON.stringify(main.buildSPJData(false));
    });
}

async function reopen(page, spj) {
    await page.evaluate(() => {
        window.archPreviousHistory = main.history;
        main.$apply(() => main.importProject());
    });
    await page.locator('#importInput').setInputFiles({
        name: 'archi.spj', mimeType: 'application/json', buffer: Buffer.from(spj)
    });
    await page.locator('.modal-dialog [ng-click="upload()"]').click();
    await page.waitForFunction(() => main.history !== archPreviousHistory && main.history.states.length === 1);
}

async function edit(page, name) {
    await select(page, name);
    const editor = page.locator('[data-edit-arch]');
    if (await editor.isVisible()) {
        // The viewport sends this event when picking another object while Settings is open.
        await page.evaluate(mesh => main.$apply(() => main.$root.$broadcast('pointToMesh', {mesh})), name);
    } else await page.locator('button[data-tool="settings"]:visible').first().click();
    await editor.click();
    await page.locator('#arch-workspace .arch-preview-3d canvas').waitFor();
}

async function exportFiles(page, facets, prefix) {
    for (const [method, ext] of [['exportSTL', 'stl'], ['export3MF', '3mf'], ['exportOBJ', 'obj'], ['exportPNG', 'png']]) {
        const download = page.waitForEvent('download', {timeout: 20000});
        await page.evaluate(format => main[format](false), method);
        const file = await download;
        assert.ok(file.suggestedFilename().endsWith('.' + ext));
        const filePath = await file.path();
        const bytes = await fs.readFile(filePath);
        assert.ok(bytes.length > 200);
        if (ext === 'stl') assert.equal((bytes.toString().match(/facet normal/g) || []).length, facets);
        if (ext === 'obj') assert.ok(/\nf\s/.test(bytes.toString()));
        if (ext === 'png') {
            assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
            assert.ok(bytes.readUInt32BE(16) > 400 && bytes.readUInt32BE(20) > 250);
        }
        if (ext === '3mf') {
            const result = execFileSync(process.env.SCHAD_PYTHON || 'python', ['-c', [
                'import sys, zipfile, xml.etree.ElementTree as ET',
                'archive = zipfile.ZipFile(sys.argv[1])',
                'root = ET.fromstring(archive.read("3D/3dmodel.model"))',
                'assert root.attrib["unit"] == "millimeter"',
                'print(len(root.findall(".//{*}triangle")))'
            ].join('\n'), filePath], {encoding: 'utf8'});
            assert.equal(Number(result), facets);
        }
        if (evidence) await file.saveAs(path.join(evidence, prefix + (ext === 'png' ? '-export' : '') + '.' + ext));
    }
}

async function lifecycle(page) {
    const initial = await archState(page);
    assert.ok(initial.closed && initial.volume > 0);
    await select(page);
    assert.equal((await scene(page)).selected.length, 1);
    await page.evaluate(() => main.$apply(() => {
        const group = main.selectionGroup;
        group.position.x += 17;
        group.position.y += 6;
        group.position.z -= 10;
        group.rotation.y += 0.47;
        group.scale.set(1.13, 1.06, 0.84);
        group.updateMatrixWorld(true);
        // Settings flushes the pending gizmo pose through the normal CAD path.
    }));
    await page.locator('button[data-tool="settings"]').first().click();
    await page.locator('[data-edit-arch]').waitFor();
    const moved = await archState(page, initial.name);
    assert.notDeepEqual(moved.world, initial.world);
    assert.notDeepEqual(moved.frame, initial.frame);
    await page.locator('[data-edit-arch]').click();
    const workspace = page.locator('#arch-workspace');
    await workspace.locator('.arch-preview-3d canvas').waitFor();
    await page.waitForFunction(archPreviewInFrame);
    await capture(page, 'riapertura-forma-trasformata');
    await workspace.locator('[data-arch-input=depth]').fill('37,5');
    const beforeCancel = await scene(page);
    await workspace.locator('[data-arch-cancel]').click();
    await waitWorkspaceClosed(page);
    assertSameArch(await archState(page, initial.name), moved);
    assert.deepEqual(await scene(page), beforeCancel);

    await page.locator('[data-edit-arch]').click();
    await workspace.locator('.arch-preview-3d canvas').waitFor();
    await workspace.locator('[data-arch-input=depth]').fill('37,5');
    const index = await page.evaluate(() => {
        main.initHistory(undefined, undefined, {commitImmediately: true});
        return main.history.actualState;
    });
    await workspace.locator('[data-arch-confirm]').click();
    await waitWorkspaceClosed(page);
    assert.equal(await workspace.isVisible(), false);
    const edited = await archState(page, initial.name);
    assert.deepEqual(edited.matrix, moved.matrix);
    assert.deepEqual(edited.frame, moved.frame);
    assert.equal(edited.recipe.depth, 37.5);
    assert.equal((await scene(page)).history, index + 1);
    await recover(page, '-', index);
    assertSameArch(await archState(page, initial.name), moved);
    await recover(page, '+', index + 1);
    assertSameArch(await archState(page, initial.name), edited);

    const spj = await dump(page);
    const record = JSON.parse(spj).objects[0].geometries.find(g => g.type === 'ArchGeometry');
    assert.equal(record.depth, 37.5);
    assert.equal(record.archFrame.length, 16);
    await reopen(page, spj);
    const reopened = await archState(page);
    assert.ok(reopened, 'a persisted arch loads as ArchGeometry');
    assertSameArch(reopened, {...edited, name: reopened.name});
    await edit(page, reopened.name);
    assert.equal(await workspace.locator('[data-arch-input=depth]').inputValue(), '37,5');
    await workspace.locator('[data-arch-cancel]').click();
    await waitWorkspaceClosed(page);
    await page.locator('#mesh-properties-box .pyramid-inspector-v2-back').click();
    await exportFiles(page, edited.faces, 'arco-trasformato');

    await select(page, reopened.name);
    await page.evaluate(() => main.$apply(() => main.duplicateObjects()));
    await page.waitForFunction(() => main.sceneObjects.filter(mesh => mesh.geometry.type === 'ArchGeometry').length === 2);
    const copyName = await page.evaluate(name => main.sceneObjects.find(mesh => mesh.name !== name).name, reopened.name);
    assertSameArch(await archState(page, copyName), {...edited, name: copyName});
    await select(page, copyName);
    await page.locator('button.sc-empty').click();
    assert.equal((await archState(page, copyName)).hole, true);
    await page.locator('button.sc-full').click();
    assert.equal((await archState(page, copyName)).hole, false);
    console.log('Archi: editing, transforms, SPJ, History, duplication, hollow/solid and exports passed');
}

async function reflection(page) {
    await select(page);
    await page.locator('[ng-mousedown="openIsometrieTool()"]').click();
    const iso = page.locator('#isometrie-panel');
    await iso.locator('.dropdown-toggle').click();
    await iso.locator('[ng-click^="selectIsometrieType(\'reflection\'"]').click();
    await iso.locator('#isometrie-merge-checkbox').uncheck();
    await iso.locator('input[name=reflection-axis][value=y]').click();
    const before = await page.evaluate(() => main.sceneObjects.length);
    await iso.locator('[ng-click="ok()"]').click();
    await page.waitForFunction(count => main.sceneObjects.length === count + 1 &&
        main.sceneObjects.some(mesh => /_reflected/.test(mesh.name)) && !main.showIsometriePanelFlag, before);
    const name = await page.evaluate(() => main.sceneObjects.find(mesh => /_reflected/.test(mesh.name)).name);
    const reflected = await archState(page, name);
    assert.ok(reflected.closed && reflected.volume > 0);
    await reopen(page, await dump(page));
    const reopened = await archState(page, 'mirrored');
    assert.ok(reopened, 'reflected frame survived SPJ import');
    assertSameArch(reopened, {...reflected, name: reopened.name});
    await edit(page, reopened.name);
    await page.locator('[data-arch-input=thickness]').fill('16');
    await page.locator('[data-arch-confirm]').click();
    await waitWorkspaceClosed(page);
    const edited = await archState(page, reopened.name);
    assert.deepEqual(edited.matrix, reflected.matrix);
    assert.deepEqual(edited.frame, reflected.frame);
    assert.ok(edited.closed && edited.volume > 0);
    await page.locator('#mesh-properties-box .pyramid-inspector-v2-back').click();
    console.log('Archi: reflected instance stays editable and outward-facing after SPJ round trip');
}

const examples = {
    'sequenza-tutto-sesto': {
        arches: [-76, 0, 76].map(x => ['round', 56, null, 8, 24, x, 0, 0, 0x5ca7b7])
    },
    'ponte-ribassato': {
        arches: [-72, 0, 72].map(x => ['segmental', 54, 15, 8, 26, x, 10, 0, 0xb78551]),
        blocks: [[222, 8, 28, 0, 35, 0, 0xc2a489],
            ...[-108, -36, 36, 108].map(x => [12, 20, 26, x, 10, 0, 0xc2a489])]
    },
    'facciata-sesto-acuto': {
        arches: [-64, 0, 64].map(x => ['pointed', 44, x === 0 ? 44 : 33, 7, 18, x, 16, 0, 0xa57987]),
        blocks: [[192, 8, 22, 0, 4, 0, 0xb69aa5],
            ...[-91, -37, -27, 27, 37, 91].map(x => [8, 8, 18, x, 12, 0, 0xb69aa5])]
    },
    'composizione-ferro-di-cavallo': {
        arches: [['horseshoe', 60, 49, 8, 20, 0, 0, -19, 0x40778c],
            ['horseshoe', 40, 32, 7, 16, -69, 0, 15, 0xc78463],
            ['horseshoe', 40, 32, 7, 16, 69, 0, 15, 0xc78463]]
    },
    'parete-incisa': {
        arches: [['round', 74, null, 11, 14, 0, 12, 10, 0x5ca7b7]],
        blocks: [[140, 80, 18, 0, 40, 0, 0xc7a181]]
    }
};

async function loadExample(page, spec) {
    return page.evaluate(({arches, blocks = []}) => {
        const colors = code => new THREE.MeshLambertMaterial({color: code, flatShading: true});
        function put(geometry, color, x, y, z) {
            const mesh = new THREE.Mesh(geometry, colors(color));
            mesh.position.set(x, y, z);
            return main.addObject(mesh);
        }
        main.deselectAll();
        [...main.sceneObjects].forEach(mesh => main.deleteObject(mesh));
        arches.forEach(([family, span, rise, t, p, x, y, z, color]) =>
            put(new THREE.ArchGeometry(1, family, span, rise, t, p), color, x, y, z));
        blocks.forEach(([w, h, d, x, y, z, color]) => put(new THREE.BoxGeometry(w, h, d), color, x, y, z));
        main.initHistory(undefined, undefined, {commitImmediately: true});
        main.render();
    }, spec);
}

async function saveExample(page, name, spj) {
    if (evidence) {
        await fs.writeFile(path.join(evidence, name + '.spj'), spj);
        await capture(page, name);
    }
}

async function solidBooleans(page, family = 'round', rise = null) {
    const example = {
        arches: [[family, 60, rise, 15, 20, 0, 0, 0, 0x5ca7b7]],
        blocks: [[16, 23, 26, -36, 10, 0, 0xc2a489]]
    };
    const volumes = [];
    for (const mode of ['union', 'intersection']) {
        await loadExample(page, example);
        const arch = await archState(page);
        await page.evaluate(() => main.$apply(() => {
            main.selectedObjects = [...main.sceneObjects];
            main.selectObjects();
        }));
        await page.locator('button.sc-' + mode).click();
        await page.waitForFunction(() => !main.booling && main.sceneObjects.some(mesh =>
            mesh.visible && mesh.geometry.type === 'BooledGeometry'));
        const result = await page.evaluate(() => {
            const mesh = main.sceneObjects.find(mesh => mesh.geometry.type === 'BooledGeometry');
            const {vertices, faces} = mesh.geometry;
            const volume = faces.reduce((sum, {a, b, c}) => sum + vertices[a].dot(vertices[b].clone().cross(vertices[c])) / 6, 0);
            return {volume, closed: THREE.BooleanGeometryUtils.inspectBoundaryIncidence(mesh.geometry).ok};
        });
        assert.ok(result.volume > 0 && result.closed);
        volumes.push(result.volume);
        if (mode === 'union') volumes.push(-arch.volume);
    }
    assert.ok(Math.abs(volumes.reduce((sum, v) => sum + v, 0) - 16 * 23 * 26) < 0.1);
    console.log('Archi: solid union and intersection conserve the combined volume');
}

async function schematic(page) {
    await loadExample(page, {arches: [['round', 30, null, 6, 14, 0, 0, 0, 0x5ca7b7]]});
    await page.evaluate(() => main.$apply(() => main.exportProject()));
    const dialog = page.locator('.modal-dialog');
    await dialog.locator('[data-format=schematic]').click();
    await page.waitForFunction(() => {
        const element = document.querySelector('.modal-dialog');
        const scope = angular.element(element?.querySelector('[data-format=schematic]')).scope();
        return scope?.minedObjects?.length > 0 && !scope.miningMeshes;
    }, null, {timeout: 20000});
    const pending = page.waitForEvent('download', {timeout: 15000});
    await dialog.locator('[data-sch-i18n-text="export.downloadClose"]').click();
    const file = await pending;
    assert.ok(file.suggestedFilename().endsWith('.schematic'));
    const bytes = await fs.readFile(await file.path());
    const nbt = bytes[0] === 31 && bytes[1] === 139 ? gunzipSync(bytes) : bytes;
    assert.equal(nbt[0], 10);
    const key = Buffer.from('Blocks');
    const offset = nbt.indexOf(key) + key.length;
    assert.ok(offset > key.length);
    const count = nbt.readUInt32BE(offset);
    assert.ok(count > 0 && nbt.subarray(offset + 4, offset + 4 + count).some(value => value > 0));
    if (evidence) await file.saveAs(path.join(evidence, 'arco-tutto-sesto.schematic'));
    console.log('Archi: Schematic download contains occupied voxels');
}

async function booleansAndExamples(page) {
    for (const [name, spec] of Object.entries(examples)) {
        await loadExample(page, spec);
        if (name === 'parete-incisa') break;
        const spj = await dump(page);
        await reopen(page, spj);
        assert.equal(await page.evaluate(() => main.sceneObjects.filter(mesh => mesh.geometry.type === 'ArchGeometry').length),
            spec.arches.length);
        await saveExample(page, name, spj);
    }

    await select(page);
    await page.locator('button.sc-empty').click();
    await page.evaluate(() => main.$apply(() => {
        main.deselectAll();
        main.selectedObjects = [...main.sceneObjects];
        main.selectObjects();
    }));
    await page.locator('button.sc-union').click();
    await page.waitForFunction(() => main.sceneObjects.some(mesh => mesh.visible && mesh.geometry.type === 'BooledGeometry'));
    await page.waitForFunction(() => !main.booling);
    const result = await page.evaluate(() => {
        const mesh = main.sceneObjects.find(mesh => mesh.geometry.type === 'BooledGeometry');
        const {vertices, faces} = mesh.geometry;
        const volume = faces.reduce((sum, {a, b, c}) => sum + vertices[a].dot(vertices[b].clone().cross(vertices[c])) / 6, 0);
        return {faces: faces.length, volume, children: mesh.children.map(child => child.geometry.type),
            closed: THREE.BooleanGeometryUtils.inspectBoundaryIncidence(mesh.geometry).ok};
    });
    assert.ok(result.closed && result.volume < 140 * 80 * 18 && result.volume > 140 * 80 * 12);
    assert.ok(result.children.includes('ArchGeometry'));
    const booleanProject = await dump(page);
    await reopen(page, booleanProject);
    assert.ok(await page.evaluate(() => main.sceneObjects.some(mesh => mesh.geometry.type === 'BooledGeometry' &&
        mesh.children.some(child => child.geometry.parameters?.family === 'round'))));
    await saveExample(page, 'parete-incisa', booleanProject);
    await exportFiles(page, result.faces, 'parete-incisa');

    await page.evaluate(() => main.$apply(() => {
        main.selectedObjects = [main.sceneObjects.find(mesh => mesh.geometry.type === 'BooledGeometry')];
        main.selectObjects();
    }));
    await page.locator('button.sc-ungroup').click();
    await page.waitForFunction(() => main.sceneObjects.some(mesh => mesh.visible && mesh.geometry.type === 'ArchGeometry'));
    const recovered = await archState(page);
    assert.equal(recovered.recipe.span, 74);
    assert.ok(recovered.hole && recovered.closed);
    console.log('Archi: five example projects reopened, hollow subtraction, grouped operands and separation passed');
}

async function compareEditors(page, size) {
    await page.locator('[data-open-arch]').scrollIntoViewIfNeeded();
    await capture(page, size + '-menu-architettura');
    await select(page);
    await page.locator('[ng-mousedown="openIsometrieTool()"]').click();
    const iso = page.locator('#isometrie-panel');
    await iso.waitFor();
    await iso.locator('.dropdown-toggle').click();
    await iso.locator('[ng-click^="selectIsometrieType(\'reflection\'"]').click();
    await capture(page, size + '-isometrie');
    await iso.locator('[ng-click="cancel()"]:visible').click();
    for (const [tool, label] of [['spline', 'tracciato'], ['lathe', 'rivoluzione']]) {
        await page.locator(`[ng-addgeometry-on-click=${tool}]`).click();
        const editor = page.locator(`#${tool}-geometry-panel`);
        await editor.locator('.overlay-footer, [ng-click="cancel()"]').last().waitFor();
        await editor.locator('canvas').first().waitFor();
        await editor.evaluate(el => Promise.all(el.getAnimations({subtree: true}).filter(animation =>
            animation.effect.getComputedTiming().endTime < Infinity).map(animation => animation.finished.catch(() => {}))));
        await capture(page, size + '-' + label);
        await editor.locator('[ng-click="cancel()"]').click();
        await page.waitForFunction(() => !main.disableRender && !main.showSplinePanelFlag && !main.showLathePanelFlag);
    }
}

async function phaseTwo(page, size) {
    await open(page);
    const section = page.locator('#arch-workspace');
    const before = await scene(page);
    const sceneToggle = section.locator('.show-scene-toggle');
    await sceneToggle.hover();
    await page.mouse.down();
    await page.waitForFunction(() => archViewport.getScene().children.some(child => child.userData.sceneReferencePreviewObject));
    await capture(page, size + '-contesto-3d');
    assert.deepEqual(await scene(page), before);
    await page.mouse.up();
    assert.ok(await page.evaluate(() => !archViewport.getScene().children.some(child => child.userData.sceneReferencePreviewObject)));
    const depth = section.locator('[data-arch-input=depth]');
    await section.locator('.arch-field input[type=range]').nth(2).press('ArrowRight');
    await page.waitForFunction(() => Number(document.querySelector('[data-arch-input=depth]').value.replace(',', '.')) > 24);
    await depth.fill('24');
    await section.locator('[data-arch-side=glossary]').click();
    await page.waitForFunction(() => document.querySelector('[data-arch-layer=names]').checked);
    assert.ok(!await section.locator('[data-arch-layer=construction]').isChecked());
    assert.ok(!await section.locator('[data-arch-layer=dimensions]').isChecked());
    await section.locator('.arch-glossary button').first().click();
    assert.ok(await section.locator('.arch-highlight').count() > 0);
    await section.locator('[data-arch-side=parameters]').click();
    const front = section.locator('.arch-front');
    const originalView = await front.getAttribute('viewBox');
    assert.equal(originalView, '0 0 440 300');
    const originalGeometry = await section.locator('.arch-outline').getAttribute('d');
    await section.locator('.arch-front-tools .zoom-in').click();
    assert.notEqual(await front.getAttribute('viewBox'), originalView);
    const zoomed = await front.getAttribute('viewBox');
    const box = await front.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 20, {steps: 3});
    await page.mouse.up();
    assert.notEqual(await front.getAttribute('viewBox'), zoomed);
    assert.equal(await section.locator('.arch-outline').getAttribute('d'), originalGeometry);
    await capture(page, size + '-prospetto-zoom');
    await section.locator('.arch-front-tools .home').click();
    assert.equal(await front.getAttribute('viewBox'), originalView);
    await chooseFamily(section, 'elliptic');
    await section.locator('[ng-model="layers.comparison"]').check();
    await section.locator('[data-arch-layer=construction]').check();
    assert.ok(await section.locator('.arch-comparison').isVisible());
    await capture(page, size + '-ellittico-confronto');
    await section.locator('[ng-model=generationMode]').selectOption('opening');
    const leg = section.locator('[data-arch-input=leg]');
    await leg.fill('32,5');
    await section.locator('[data-arch-layer=dimensions]').check();
    assert.ok(await section.locator('.arch-dimensions').textContent().then(x => x.includes('32,5')));
    await capture(page, size + '-vano-ellittico');
    await section.locator('[data-arch-cancel]').click();
    await waitWorkspaceClosed(page);
    assert.deepEqual(await scene(page), before);
}

async function productionPanels(page, size) {
    await open(page);
    const section = page.locator('#arch-workspace');
    const mode = section.locator('[ng-model=generationMode]');
    const confirm = section.locator('[data-arch-confirm]');
    const fields = () => section.locator('[data-arch-input]:visible').evaluateAll(nodes =>
        nodes.map(node => node.dataset.archInput));
    assert.deepEqual(await fields(), ['span', 'thickness', 'depth']);
    await capture(page, size + '-corpo');
    await mode.selectOption('opening');
    assert.deepEqual(await fields(), ['span', 'depth', 'leg']);
    await section.locator('[data-arch-input=leg]').fill('30');
    await capture(page, size + '-vano');
    await mode.selectOption('sectors');
    assert.deepEqual(await fields(), ['span', 'thickness', 'depth', 'count']);
    const count = section.locator('[data-arch-input=count]');
    await count.fill('5,5');
    assert.ok(await confirm.isDisabled());
    await count.fill('6');
    assert.ok(await confirm.isEnabled());
    assert.equal(await section.locator('.arch-joint').count(), 5);
    await count.fill('5');
    const ranges = section.locator('.arch-field input[type=range]');
    assert.equal(await ranges.last().getAttribute('step'), '1');
    await ranges.last().press('ArrowRight');
    assert.equal(await count.inputValue(), '6');
    await count.fill('5');
    await section.locator('[data-arch-layer=dimensions]').check();
    await section.locator('[data-arch-layer=construction]').check();
    await section.locator('[data-arch-side=glossary]').click();
    assert.ok(await section.locator('.arch-key-sector').isVisible());
    await section.locator('.arch-glossary button').first().click();
    assert.ok(await section.locator('.arch-highlight').count() > 0);
    await capture(page, size + '-conci-lessico');
    await section.locator('[data-arch-side=math]').click();
    await section.locator('[data-arch-property=sectorAngle]').click();
    assert.ok(await section.locator('.arch-front').isVisible());
    assert.ok(await section.locator('.arch-math').isVisible());
    await capture(page, size + '-formule');
    await section.locator('[data-arch-side=parameters]').click();
    await chooseFamily(section, 'pointed');
    assert.equal(await mode.inputValue(), 'body');
    assert.ok(await mode.locator('option[value=sectors]').isDisabled());
    await section.locator('[data-arch-cancel]').click();
    await waitWorkspaceClosed(page);
}

async function sharedPreviewControls(page, size) {
    const vertical = size === '1366x768';
    await page.evaluate(vertical => main.$apply(() => {
        const reference = main.sceneObjects[0];
        window.previousArchSettings = {
            settings: main.modelerSettings, images: main.backgroundImages, imageSettings: main.imageSettings,
            reference, position: reference.position.clone()
        };
        reference.position.x -= 36;
        reference.position.z -= 45;
        reference.updateMatrixWorld(true);
        const paper = document.createElement('canvas');
        const ink = paper.getContext('2d');
        ink.strokeStyle = '#527e94';
        ink.setLineDash([6, 4]);
        ink.strokeRect(45, 28, 210, 94);
        ink.beginPath();
        ink.moveTo(150, 16);
        ink.lineTo(150, 134);
        ink.stroke();
        const sample = paper.toDataURL();
        main.modelerSettings = {...main.modelerSettings, maxPlaneHeight: 160, maxPlaneVisible: vertical};
        main.backgroundImages = {horizontal: sample, vertical: sample};
        main.imageSettings = {horizontal: {opacity: 42, scale: 75}, vertical: {opacity: 63}};
    }), vertical);
    await open(page);
    const section = page.locator('#arch-workspace');
    await page.waitForFunction(vertical => archViewport.getScene().children.filter(child =>
        /^backgroundImagePlane/.test(child.name)).length === (vertical ? 2 : 1), vertical);
    const state = () => page.evaluate(() => ({
        grid: archViewport.gridSize,
        mainGrid: main.gridSize,
        vertical: Boolean(archViewport.getMaxHeightPlane()),
        height: archViewport.maxPlaneHeight,
        camera: archViewport.getCamera().position.toArray(),
        background: archViewport.getScene().children.filter(child => /^backgroundImagePlane/.test(child.name))
            .map(child => ({opacity: child.material.opacity, visible: child.visible}))
    }));
    const initial = await state();
    assert.deepEqual(initial.grid, initial.mainGrid);
    assert.equal(initial.height, 160);
    assert.equal(initial.vertical, vertical);
    assert.deepEqual(initial.background.map(bg => bg.opacity).sort(), vertical ? [.42, .63] : [.42]);
    assert.ok(await section.evaluate(el => {
        const footer = el.querySelector('.control-buttons').getBoundingClientRect();
        return Math.abs(footer.bottom - innerHeight) < 1 && footer.height === 55;
    }));
    assert.ok(await section.evaluate(el => getComputedStyle(el).animationName === 'fadeInDown'));
    const controls = section.locator('.arch-preview-area .panels-buttons');
    await controls.locator('.zoom-in').click();
    const zoomed = (await state()).camera;
    assert.notDeepEqual(zoomed, initial.camera);
    await section.locator('[data-arch-input=depth]').fill('25');
    assert.deepEqual((await state()).camera, zoomed);
    await controls.locator('.home').click();
    assert.notDeepEqual((await state()).camera, zoomed);
    assert.ok(await page.evaluate(archPreviewInFrame));
    await controls.locator('.background-toggle').focus();
    await page.keyboard.down('Space');
    assert.ok((await state()).background.every(bg => !bg.visible));
    await page.keyboard.up('Space');
    assert.deepEqual((await state()).background, initial.background);
    await controls.locator('.object-toggle').hover();
    await page.mouse.down();
    assert.equal(await page.evaluate(() => archPreview.visible), false);
    await page.mouse.up();
    assert.equal(await page.evaluate(() => archPreview.visible), true);
    await capture(page, size + '-archi-editor-preview');
    await controls.locator('.show-scene-toggle').hover();
    await page.mouse.down();
    await page.waitForFunction(() => archViewport.getScene().children.some(child => child.userData.sceneReferencePreviewObject));
    await capture(page, size + '-sfondo-e-scena');
    await page.mouse.up();
    await section.locator('[data-arch-cancel]').click();
    assert.ok(await section.evaluate(el => el.classList.contains('fadeOutUp')));
    await waitWorkspaceClosed(page);
    assert.ok(await page.evaluate(() => !main.showArchPanelFlag && main.imageSettings.horizontal.originalGridSize === undefined));
    await page.evaluate(() => main.$apply(() => {
        const {settings, images, imageSettings, reference, position} = previousArchSettings;
        reference.position.copy(position);
        reference.updateMatrixWorld(true);
        Object.assign(main, {modelerSettings: settings, backgroundImages: images, imageSettings});
        main.render();
    }));
    if (!vertical) {
        await page.emulateMedia({reducedMotion: 'reduce'});
        await open(page);
        assert.equal(await section.evaluate(el => getComputedStyle(el).animationName), 'none');
        await page.keyboard.press('Escape');
        await waitWorkspaceClosed(page);
        await page.emulateMedia({reducedMotion: 'no-preference'});
    }
}

function archPreviewInFrame() {
    const camera = archViewport.getCamera();
    const mesh = archPreview;
    return mesh.geometry.vertices.every(vertex => {
        const point = vertex.clone().applyMatrix4(mesh.matrixWorld).project(camera);
        return Math.abs(point.x) <= .97 && Math.abs(point.y) <= .97 && Math.abs(point.z) < 1;
    });
}

async function polishViews(page, size) {
    await open(page);
    const section = page.locator('#arch-workspace');
    const input = field => section.locator(`[data-arch-input=${field}]`);
    const camera = () => page.evaluate(() => archViewport.getCamera().position.toArray());
    assert.ok(await page.evaluate(archPreviewInFrame));
    const setExtreme = async (family, rise, thickness) => {
        await chooseFamily(section, family);
        await page.waitForFunction(archPreviewInFrame);
        await input('span').fill('100');
        await input('rise').fill(rise);
        await input('thickness').fill(thickness);
        await page.waitForFunction(archPreviewInFrame);
    };
    await setExtreme('horseshoe', '98', '45');
    for (const layer of ['dimensions', 'construction', 'names']) await section.locator(`[data-arch-layer=${layer}]`).check();
    await capture(page, size + '-ferro-corretto');
    await setExtreme('pointed', '160', '40');
    const beforeDrag = await camera();
    const riseThumb = section.locator('.arch-field:has([data-arch-input=rise]) .inspector-thumb-value-box');
    await riseThumb.scrollIntoViewIfNeeded();
    const handle = await riseThumb.boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + handle.width / 2 + 34, handle.y + handle.height / 2, {steps: 3});
    assert.notEqual(await input('rise').inputValue(), '160');
    await page.waitForTimeout(300);
    assert.deepEqual(await camera(), beforeDrag);
    await page.mouse.up();
    await page.waitForFunction(archPreviewInFrame);
    await input('rise').fill('160');
    await section.locator('.arch-preview-area .home').click();
    await capture(page, size + '-acuto-corretto');
    const content = section.locator('.arch-control-content');
    await input('depth').focus();
    await content.evaluate(el => { el.scrollTop = el.scrollHeight; });
    assert.ok(await section.locator('.arch-inspector-views').isVisible());
    assert.ok(await input('depth').evaluate(el => {
        const field = el.getBoundingClientRect();
        const controls = el.closest('.arch-control-content').getBoundingClientRect();
        return field.top >= controls.top && field.bottom <= controls.bottom;
    }));
    await input('rise').fill('1');
    assert.ok(await section.locator('#arch-parameter-status').evaluate(el =>
        el.getBoundingClientRect().bottom <= el.closest('.arch-controls').getBoundingClientRect().bottom));
    await input('depth').focus();
    for (let index = 0; index < 3; index++) await page.keyboard.press('Tab');
    assert.ok(await section.locator('[data-arch-preset]').last().evaluate(button => {
        const card = button.closest('.arch-control-content').getBoundingClientRect();
        const field = button.getBoundingClientRect();
        return document.activeElement === button && field.top >= card.top && field.bottom <= card.bottom;
    }));
    await capture(page, size + '-scroll-e-validazione');
    await input('rise').fill('160');
    await section.locator('.arch-preview-area .zoom-in').click();
    const manual = await camera();
    await input('rise').fill('250');
    await chooseFamily(section, 'horseshoe');
    await input('thickness').fill('55');
    await page.waitForTimeout(300);
    assert.deepEqual(await camera(), manual);
    await section.locator('.arch-preview-area .home').click();
    assert.ok(await page.evaluate(archPreviewInFrame));
    const resetCamera = await camera();
    const canvas = await section.locator('.arch-preview-3d canvas').boundingBox();
    await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
    await page.mouse.down();
    await page.mouse.move(canvas.x + canvas.width / 2 + 38, canvas.y + canvas.height / 2 + 10, {steps: 3});
    await page.mouse.up();
    const orbited = await camera();
    assert.notDeepEqual(orbited, resetCamera);
    await input('depth').fill('140');
    await page.waitForTimeout(300);
    assert.deepEqual(await camera(), orbited);
    await input('depth').fill('24');
    await section.locator('.arch-preview-area .home').click();

    await chooseFamily(section, 'round');
    await section.locator('#arch-generation-mode').selectOption('sectors');
    for (const count of [3, 5, 9, 10, 25]) {
        await input('count').fill(String(count));
        assert.equal(await section.locator('.arch-joint').count(), count - 1);
        assert.ok(await section.locator('.arch-joint').evaluateAll(lines => lines.every(line =>
            getComputedStyle(line).stroke !== 'none' && (line.x1.baseVal.value !== line.x2.baseVal.value ||
                line.y1.baseVal.value !== line.y2.baseVal.value))));
        assert.equal(await section.locator('.arch-key-sector').count(), count % 2);
        assert.equal(await page.evaluate(() =>
            archPreview.children.filter(mesh => mesh.children[0]?.geometry.type === 'EdgesGeometry').length), count);
        await page.waitForFunction(archPreviewInFrame);
        await capture(page, size + '-conci-' + count);
    }
    await section.locator('[data-arch-layer=dimensions]').uncheck();
    await section.locator('[data-arch-layer=construction]').uncheck();
    await section.locator('[data-arch-side=glossary]').click();
    await section.locator('.arch-glossary button').first().click();
    assert.equal(await section.locator('.arch-dimensions text').count(), 0);
    assert.ok(await section.locator('[data-arch-highlight]').count() > 0);
    await capture(page, size + '-lessico-selezione');
    await section.locator('[data-arch-side=parameters]').click();
    await section.locator('[data-arch-cancel]').click();
    await waitWorkspaceClosed(page);
}

async function checkAnnotationCombinations(page, size) {
    await open(page);
    const section = page.locator('#arch-workspace');
    const options = ['dimensions', 'construction', 'names'];
    const outline = section.locator('.arch-outline');
    for (const [family, rise, thickness] of [
        ['round', null, '55'], ['segmental', '0,5', '0,2'], ['pointed', '160', '40'],
        ['horseshoe', '98', '45'], ['elliptic', '28', '14']
    ]) {
        await chooseFamily(section, family);
        if (rise !== null) await section.locator('[data-arch-input=rise]').fill(rise);
        await section.locator('[data-arch-input=thickness]').fill(thickness);
        assert.ok(await section.locator('[data-arch-confirm]').isEnabled());
        const profile = await outline.getAttribute('d');
        for (let mask = 0; mask < 8; mask++) {
            for (const [index, layer] of options.entries()) {
                await section.locator(`[data-arch-layer=${layer}]`).setChecked(Boolean(mask & (1 << index)));
            }
            assert.equal(await outline.getAttribute('d'), profile);
            assert.equal(await section.locator('.arch-construction').count(), Boolean(mask & 2) ? 1 : 0);
            assert.equal(await section.locator('.arch-name-key').count(), Boolean(mask & 4) ? 1 : 0);
            assert.equal(await section.locator('.arch-names text').count(), 0);
            assert.equal(await section.locator('.arch-construction-key').count(), Boolean(mask & 2) ? 1 : 0);
            assert.equal(await section.locator('.arch-dimension').count(), !(mask & 1) ? 0 : family === 'horseshoe' ? 4 : 3);
            assert.ok(await section.locator('.arch-front').evaluate(svg =>
                svg.querySelectorAll('path[d*="NaN"], line[x1="NaN"]').length === 0));
        }
        if (family === 'segmental') {
            await section.locator('.arch-fit-construction').click();
            assert.ok(await section.evaluate(el => {
                const {drawing} = angular.element(el).scope();
                const box = el.querySelector('.arch-front').viewBox.baseVal;
                return drawing.centers.every(point => point.x >= box.x && point.x <= box.x + box.width &&
                    point.y >= box.y && point.y <= box.y + box.height);
            }));
        }
        await capture(page, size + '-' + family + '-proporzioni-estreme');
        await section.locator('.arch-front-tools .home').click();
    }
    await section.locator('[data-arch-cancel]').click();
    await waitWorkspaceClosed(page);
}

async function semanticLegend(page, size) {
    await open(page);
    const section = page.locator('#arch-workspace');
    const layer = name => section.locator(`[data-arch-layer=${name}]`);
    const term = name => section.locator(`[data-arch-name=${name}]`);
    const highlight = section.locator('[data-arch-highlight]');
    const outline = () => section.locator('.arch-outline').getAttribute('d');
    const view = section.locator('.arch-front');
    const matchHighlight = async name => {
        assert.equal(await highlight.getAttribute('data-arch-highlight'), name);
        const expected = await section.evaluate((el, name) =>
            angular.element(el).scope().drawing.names.find(item => item.id === name).path, name);
        assert.equal(await highlight.getAttribute('d'), expected);
    };
    await section.locator('#arch-generation-mode').selectOption('sectors');
    await section.locator('[data-arch-input=thickness]').fill('55');
    await section.locator('[data-arch-input=count]').fill('3');
    for (const id of ['dimensions', 'construction', 'names']) await layer(id).check();
    assert.equal(await section.locator('.arch-name-item[aria-pressed=true]').count(), 0);
    assert.deepEqual(await section.locator('.arch-dimensions text').allTextContents(), ['L = 100 mm', 'f = 50 mm', 't = 55 mm']);
    await page.mouse.move(350, 20);
    await capture(page, size + '-dopo');
    await layer('dimensions').uncheck();
    await layer('construction').uncheck();
    const before = await outline();
    await term('intrados').click();
    await term('extrados').hover();
    await matchHighlight('extrados');
    assert.equal(await term('intrados').getAttribute('aria-pressed'), 'true');
    await page.mouse.move(350, 20);
    await matchHighlight('intrados');
    await section.locator('[data-arch-side=glossary]').click();
    assert.equal(await section.locator('[data-arch-glossary=intrados]').getAttribute('aria-pressed'), 'true');
    await section.locator('[data-arch-glossary=spring]').click();
    await matchHighlight('spring');
    await term('span').press('Enter');
    await matchHighlight('span');
    assert.equal(await section.locator('[data-arch-glossary=span]').getAttribute('aria-pressed'), 'true');
    assert.equal(await section.locator('.arch-dimensions text').count(), 0);
    await capture(page, size + '-nomenclatura-selezione');
    await term('span').press('Enter');
    await page.mouse.move(350, 20);
    assert.equal(await highlight.count(), 0);

    const hotPoint = await view.evaluate(el => {
        const path = el.querySelector('[data-arch-hit=intrados]');
        const point = path.getPointAtLength(path.getTotalLength() * .23).matrixTransform(el.getScreenCTM());
        return {x: point.x, y: point.y};
    });
    await page.mouse.move(hotPoint.x, hotPoint.y);
    await matchHighlight('intrados');
    await page.mouse.click(hotPoint.x, hotPoint.y);
    assert.equal(await term('intrados').getAttribute('aria-pressed'), 'true');
    const initial = await view.getAttribute('viewBox');
    await page.mouse.down();
    await page.mouse.move(hotPoint.x + 36, hotPoint.y + 24, {steps: 3});
    await page.mouse.up();
    assert.notEqual(await view.getAttribute('viewBox'), initial);
    assert.equal(await term('intrados').getAttribute('aria-pressed'), 'true');
    assert.equal(await outline(), before);
    await section.locator('.arch-front-tools .zoom-in').click();
    await section.locator('.arch-front-tools .home').click();
    assert.equal(await view.getAttribute('viewBox'), '0 0 440 300');
    const centerPiece = await view.evaluate(el => {
        const {drawing, model} = angular.element(el.closest('#arch-workspace')).scope();
        const y = drawing.y0 - (model.inner.apex + model.outer.apex) / 2 * drawing.scale;
        const point = new DOMPoint(drawing.x0, y).matrixTransform(el.getScreenCTM());
        return {x: point.x, y: point.y, shape: drawing.parts[1]};
    });
    await page.mouse.move(centerPiece.x, centerPiece.y);
    await matchHighlight('keySector');
    await page.mouse.click(centerPiece.x, centerPiece.y);
    assert.equal(await term('keySector').getAttribute('aria-pressed'), 'true');
    assert.equal(await highlight.getAttribute('d'), centerPiece.shape);
    await page.mouse.click(centerPiece.x, centerPiece.y);
    await page.mouse.move(350, 20);
    assert.equal(await term('keySector').getAttribute('aria-pressed'), 'false');

    await section.locator('[data-arch-side=parameters]').click();
    for (const count of [5, 9, 10, 25]) {
        await section.locator('[data-arch-input=count]').fill(String(count));
        const key = count % 2 ? 'keySector' : 'crownJoint';
        assert.equal(await section.locator('.arch-joint').count(), count - 1);
        assert.equal(await term(count % 2 ? 'crownJoint' : 'keySector').count(), 0);
        await term(key).click();
        await matchHighlight(key);
        if (count === 10) await capture(page, size + '-giunto-in-chiave');
        if (count !== 25) await term(key).click();
    }
    await section.locator('#arch-generation-mode').selectOption('opening');
    await page.mouse.move(350, 20);
    assert.equal(await section.locator('.arch-name-item[aria-pressed=true]').count(), 0);
    assert.equal(await highlight.count(), 0);
    for (const name of ['thickness', 'extrados', 'voussoir', 'joints']) assert.equal(await term(name).count(), 0);
    await section.locator('[data-arch-input=leg]').fill('24');
    await term('leg').click();
    await matchHighlight('leg');
    await page.mouse.move(350, 20);
    await capture(page, size + '-vano-tratto-rettilineo');
    await section.locator('#arch-generation-mode').selectOption('body');
    for (const family of ['segmental', 'pointed', 'horseshoe', 'elliptic']) {
        await chooseFamily(section, family);
        await term('intrados').click();
        await matchHighlight('intrados');
        await term('thickness').click();
        await matchHighlight('thickness');
        await page.mouse.move(350, 20);
        await capture(page, size + '-' + family + '-spessore');
    }
    await section.locator('[ng-model="layers.comparison"]').check();
    assert.match(await section.locator('.arch-construction-key').innerText(), /ribassato circolare/);
    await section.locator('[data-arch-side=math]').click();
    await page.mouse.move(900, 20);
    await section.locator('[data-arch-property=foci]').click();
    assert.equal(await section.locator('.arch-construction .arch-center.arch-focus-point').count(), 2);
    assert.equal(await layer('construction').isChecked(), false);
    await capture(page, size + '-ellittico-fuochi');
    await section.locator('[data-arch-cancel]').click();
    await waitWorkspaceClosed(page);
}

async function spanScale(page) {
    await open(page);
    const section = page.locator('#arch-workspace');
    const input = id => section.locator(`[data-arch-input=${id}]`);
    const slider = id => input(id).locator('../..').locator('input[type=range]');
    const range = slider('span');
    const bounds = (id = 'span') => slider(id).evaluate(el => [+el.min, +el.max]);
    await chooseFamily(section, 'ogee');
    const initial = await bounds();
    assert.deepEqual(initial, [89.9, 121.5]);
    assert.deepEqual(await bounds('rise'), [27.5, 39.2]);
    assert.deepEqual(await bounds('thickness'), [0.1, 18.9]);
    assert.deepEqual(await bounds('junction'), [69.8, 84.7]);
    assert.deepEqual(await bounds('depth'), [0.1, 200]);
    assert.equal(await slider('rise').inputValue(), '34');
    await slider('rise').press('ArrowRight');
    assert.equal(await input('rise').inputValue(), '34,1');
    assert.deepEqual(await bounds(), initial);
    await slider('rise').press('ArrowLeft');
    await input('junction').scrollIntoViewIfNeeded();
    const box = await input('junction').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 45, box.y + box.height / 2, {steps: 4});
    assert.notEqual(await input('junction').inputValue(), '80');
    assert.deepEqual(await bounds(), initial);
    await page.mouse.up();
    // The release schedules an Angular digest after the pointer event.
    await page.waitForFunction(([slider, min]) => Number(slider.min) < min,
        [await range.elementHandle(), initial[0]], {timeout: 5000});
    assert.equal(await input('span').inputValue(), '100');
    await input('junction').fill('80');
    await input('junction').press('Enter');
    assert.deepEqual(await bounds(), initial);
    await input('thickness').fill('30');
    await input('thickness').blur();
    assert.deepEqual(await bounds(), initial);
    assert.ok(await section.locator('[data-arch-confirm]').isDisabled());
    await input('thickness').fill('14');
    await input('span').fill('250');
    await input('span').blur();
    assert.equal(await input('span').inputValue(), '250');
    assert.equal(await range.inputValue(), '250');
    await input('span').fill('40');
    await input('span').press('Enter');
    assert.equal(await range.inputValue(), '40');
    await input('span').fill('100');
    await input('span').blur();
    assert.deepEqual(await bounds(), initial);
    assert.ok(await section.locator('[data-arch-confirm]').isEnabled());
    for (const key of ['Home', 'End']) {
        await range.press(key);
        assert.deepEqual(await bounds(), initial);
        assert.ok(await section.locator('[data-arch-confirm]').isDisabled());
    }
    await input('span').fill('100');
    const mode = section.locator('#arch-generation-mode');
    await mode.selectOption('opening');
    assert.ok((await bounds())[0] < 57.1);
    await mode.selectOption('body');
    assert.deepEqual(await bounds(), initial);
    await input('span').fill('197');
    await input('rise').fill('105,6');
    await input('rise').blur();
    assert.deepEqual(await bounds('rise'), [51, 105.6]);
    assert.equal(await range.inputValue(), '197');
    assert.equal(await slider('rise').inputValue(), '105.6');
    assert.ok(await section.locator('[data-arch-confirm]').isDisabled());
    await input('rise').fill('95');
    await input('rise').blur();
    assert.ok(await section.locator('[data-arch-confirm]').isEnabled());
    assert.equal(await input('span').inputValue(), '197');
    await chooseFamily(section, 'round');
    assert.deepEqual(await bounds(), [0.1, 200]);
    await section.locator('[data-arch-cancel]').click();
    await waitWorkspaceClosed(page);
}

async function polycentricWorkspace(page, size) {
    for (const [family, junction] of [['tricentric', '46'], ['ogee', '79'], ['tudor', '51']]) {
        await open(page);
        const section = page.locator('#arch-workspace');
        const input = id => section.locator(`[data-arch-input=${id}]`);
        await chooseFamily(section, family);
        await input('thickness').fill('8');
        await input('junction').fill(junction);
        const confirm = section.locator('[data-arch-confirm]');
        assert.ok(await confirm.isEnabled());
        const layers = ['dimensions', 'construction', 'names'].map(name =>
            section.locator(`[data-arch-layer=${name}]`));
        for (let mask = 0; mask < 8; mask++) {
            for (let i = 0; i < layers.length; i++) await layers[i].setChecked(Boolean(mask & 1 << i));
            assert.equal(await section.locator('.arch-construction').count(), Number(Boolean(mask & 2)));
            assert.equal(await section.locator('.arch-name-key').count(), Number(Boolean(mask & 4)));
        }
        if (family === 'tricentric') {
            await section.locator('[ng-model="layers.comparison"]').check();
            assert.equal(await section.locator('.arch-comparison').count(), 2);
        }
        if (process.env.SCHAD_ARCH_POLISH_POLYCENTRIC) {
            const view = section.locator('.arch-front');
            const viewBox = await view.getAttribute('viewBox');
            const immutable = () => page.evaluate(() => ({
                history: main.history.actualState,
                material: archPreview.material.color.getHex(),
                recipe: archPreview.geometry.parameters,
                vertices: archPreview.geometry.vertices.length
            }));
            const before = await immutable();
            await capture(page, size + '-' + family + '-ordinario');
            const term = id => section.locator(`[data-arch-name=${id}]`);
            for (const [id, count] of [['curvature', 2], ['curvatureSide', 1], ['curvatureUpper', 1]]) {
                await term(id).click();
                await page.mouse.move(350, 20);
                assert.equal(await view.locator('[data-arch-curvature]').count(), count);
                const skins = await page.evaluate(() => archPreview.getObjectByName('arch-preview-reference')
                    .children.filter(child => child.geometry.type === 'Geometry').map(child => child.geometry.vertices.length));
                assert.equal(skins.length, id === 'curvature' ? 3 : id === 'curvatureSide' ? 2 : 1);
                assert.ok(skins.every(vertices => vertices >= 4));
                assert.equal(await view.getAttribute('viewBox'), viewBox);
                await capture(page, size + '-' + family + '-' + id);
            }
            await term('tangentPoint').click();
            await page.mouse.move(350, 20);
            assert.equal(await view.locator('.arch-relation-square').count(), 0);
            await capture(page, size + '-' + family + '-punti');
            await section.locator('[data-arch-side=math]').click();
            for (const property of ['center', ...(family === 'tricentric' ? [] : ['polyCrown'])]) {
                await section.locator(`[data-arch-property=${property}]`).click();
                await capture(page, size + '-' + family + '-' + property);
            }
            assert.deepEqual(await immutable(), before);
            assert.equal(await view.getAttribute('viewBox'), viewBox);
        }
        await section.locator('[data-arch-side=math]').click();
        await section.locator('[data-arch-property=tangency]').click();
        if (process.env.SCHAD_ARCH_POLISH_POLYCENTRIC) {
            assert.equal(await section.locator('.arch-relation-square').count(), 2);
            assert.equal(await section.locator('.arch-relation-radius').count(), 4);
        }
        assert.equal(await page.evaluate(() => archPreview.getObjectByName('arch-preview-reference').userData.feature), 'tangency');
        await capture(page, size + '-' + family + '-corpo');
        if (process.env.SCHAD_ARCH_POLISH_POLYCENTRIC) {
            const view = section.locator('.arch-front');
            const original = await view.getAttribute('viewBox');
            await section.locator('.arch-front-tools .zoom-in').click();
            assert.notEqual(await view.getAttribute('viewBox'), original);
            await section.locator('.arch-front-tools .home').click();
            const fit = section.locator('.arch-fit-construction');
            if (await fit.isVisible()) {
                await fit.click();
                assert.notEqual(await view.getAttribute('viewBox'), original);
                await capture(page, size + '-' + family + '-centri-inquadrati');
                await section.locator('.arch-front-tools .home').click();
            }
            const originalCamera = await page.evaluate(() => archViewport.getCamera().position.toArray());
            const canvas = await section.locator('.arch-preview-3d canvas').boundingBox();
            const x = canvas.x + canvas.width / 2, y = canvas.y + canvas.height / 2;
            await page.mouse.move(x, y);
            await page.mouse.down();
            await page.mouse.move(x + 16, y - 40, {steps: 4});
            await page.mouse.up();
            assert.notDeepEqual(await page.evaluate(() => archViewport.getCamera().position.toArray()), originalCamera);
            await section.locator('[data-arch-property=curvatureUpper]').click();
            await capture(page, size + '-' + family + '-orbita');
            await section.locator('.arch-preview-area .home').click();
        }
        await section.locator('[data-arch-open-catalog]').click();
        const photo = section.locator('.arch-photo-target img');
        await photo.waitFor();
        await photo.evaluate(image => image.decode());
        await capture(page, size + '-' + family + '-catalogo');
        if (process.env.SCHAD_ARCH_POLISH_POLYCENTRIC) {
            const works = section.locator('[data-arch-work-option]');
            assert.equal(await works.count(), 3);
            for (let i = 1; i < await works.count(); i++) {
                await works.nth(i).click();
                await photo.evaluate(image => image.decode());
                await section.locator('.arch-photo-modes button').last().click();
                await photo.evaluate(image => image.decode());
                await capture(page, size + '-' + family + '-catalogo-' + i);
            }
        }
        await page.keyboard.press('Escape');
        await section.locator('[data-arch-side=parameters]').click();
        assert.equal(await input('junction').inputValue(), junction);
        if (process.env.SCHAD_ARCH_POLISH_POLYCENTRIC) {
            for (const thickness of ['0,1', family === 'ogee' ? '14' : '30']) {
                await input('thickness').fill(thickness);
                assert.ok(await confirm.isEnabled());
                await capture(page, size + '-' + family + '-spessore-' + thickness.replace(',', '-'));
            }
        }
        await section.locator('#arch-generation-mode').selectOption('opening');
        await input('leg').fill('24');
        assert.ok(await confirm.isEnabled());
        await section.locator('[data-arch-side=glossary]').click();
        await section.locator(process.env.SCHAD_ARCH_POLISH_POLYCENTRIC
            ? '[data-arch-name=curvature]' : '[data-arch-name=intrados]').click();
        if (process.env.SCHAD_ARCH_POLISH_POLYCENTRIC) {
            assert.equal(await section.locator('[data-arch-curvature]').count(), 2);
        }
        await capture(page, size + '-' + family + '-vano');
        await confirm.click();
        await waitWorkspaceClosed(page);
        const spj = await dump(page);
        await reopen(page, spj);
        const name = await page.evaluate(id => main.sceneObjects.find(mesh => mesh.geometry.parameters.family === id).name, family);
        await edit(page, name);
        assert.equal(await input('junction').inputValue(), junction);
        await section.locator('[data-arch-cancel]').click();
        await waitWorkspaceClosed(page);
        await page.locator('#mesh-properties-box .pyramid-inspector-v2-back').click();
    }
    if (size === '1366x768') {
        for (const [family, rise, title, spacing] of [
            ['tricentric', 19.2, 'ponte-tricentrico', 86],
            ['ogee', 21.76, 'loggia-inflessa', 82],
            ['tudor', 20.8, 'galleria-tudor', 84]
        ]) {
            await loadExample(page, {
                arches: [-spacing, 0, spacing].map(x => [family, 64, rise, 6, 22, x, 20, 0, 0x5ca7b7]),
                blocks: [-1.5, -0.5, 0.5, 1.5].map(i => [14, 20, 24, i * spacing, 10, 0, 0xc7a181])
            });
            await saveExample(page, title, await dump(page));
        }
    }
}

async function sectorOverlapBadges(page, size) {
    await open(page);
    const section = page.locator('#arch-workspace');
    await section.locator('#arch-generation-mode').selectOption('sectors');
    await section.locator('[data-arch-input=count]').fill('11');
    await section.locator('[data-arch-confirm]').click();
    await waitWorkspaceClosed(page);
    const badges = () => page.evaluate(() => {
        main.overlapBadges.update(main.sceneObjects, true);
        return [...document.querySelectorAll('#overlap-badges > [data-overlap-key]')].map(badge => badge.textContent);
    });
    const first = await page.evaluate(() => main.sceneObjects.find(mesh => mesh.geometry.parameters.sector === 0).name);
    assert.deepEqual(await badges(), [], 'touching sectors and mirror pairs do not coincide');
    await capture(page, size + '-conci-senza-bollini');
    await select(page, first);
    await page.evaluate(() => main.$apply(() => main.duplicateObjects()));
    assert.deepEqual(await badges(), ['2'], 'duplicate sector shares its full position');
    await capture(page, size + '-concio-sovrapposto');

    await page.evaluate(name => {
        const original = main.sceneObjects.find(mesh => mesh.name === name);
        const duplicate = main.sceneObjects.find(mesh => mesh !== original && mesh.geometry.parameters.sector === 0);
        main.deleteObject(duplicate);
        for (let index = 0; index < 2; index++) {
            const box = new THREE.Mesh(new THREE.BoxGeometry(16, 16, 16),
                new THREE.MeshLambertMaterial({color: 0x5ca7b7}));
            box.position.set(0, 8, 42);
            main.addObject(box);
        }
        main.render();
    }, first);
    assert.deepEqual(await badges(), ['2'], 'coincident ordinary solids still show a badge');
    await capture(page, size + '-solidi-sovrapposti');
}

async function previewReferences(page, size) {
    await open(page);
    const section = page.locator('#arch-workspace');
    const side = id => section.locator(`[data-arch-side=${id}]`);
    const term = id => section.locator(`[data-arch-name=${id}]`);
    const panel = section.locator('.arch-preview-3d');
    const info = () => panel.evaluate(() => {
        const overlay = archPreview.getObjectByName('arch-preview-reference');
        return {
            feature: overlay?.userData.feature,
            parts: overlay?.children.length,
            geometry: overlay?.children[0]?.geometry.vertices?.length,
            pose: archPreview.matrix.elements,
            material: archPreview.material.color.getHex(),
            history: main.history.states.length
        };
    });
    await side('glossary').click();
    const before = await info();
    await term('intrados').click();
    await page.mouse.move(350, 20);
    const intrados = await info();
    assert.equal(intrados.feature, 'intrados');
    assert.equal(intrados.parts, 5);
    assert.ok(intrados.geometry > 10);
    assert.deepEqual(intrados.pose, before.pose);
    assert.equal(intrados.material, before.material);
    assert.equal(intrados.history, before.history);
    await capture(page, size + '-3d-intradosso');
    const camera = () => panel.evaluate(() => archViewport.getCamera().position.toArray());
    const initialCamera = await camera();
    const canvas = await panel.locator('canvas').boundingBox();
    const center = {x: canvas.x + canvas.width / 2, y: canvas.y + canvas.height / 2};
    await page.mouse.move(center.x, center.y);
    await page.mouse.down();
    await page.mouse.move(center.x + 20, center.y - 44, {steps: 4});
    await page.mouse.up();
    assert.notDeepEqual(await camera(), initialCamera);
    assert.deepEqual(await info(), intrados);
    await capture(page, size + '-3d-intradosso-orbita');
    await section.locator('.arch-preview-area .home').click();
    await term('extrados').hover();
    assert.equal((await info()).feature, 'extrados');
    await capture(page, size + '-3d-estradosso');
    await page.mouse.move(350, 20);
    assert.equal((await info()).feature, 'intrados');
    await term('intrados').click();
    await page.mouse.move(350, 20);
    assert.equal((await info()).feature, undefined);
    await term('thickness').click();
    assert.equal((await info()).parts, 6);
    await capture(page, size + '-3d-spessore');
    await side('parameters').click();
    await section.locator('#arch-generation-mode').selectOption('sectors');
    await section.locator('[data-arch-input=count]').fill('5');
    await term('voussoir').click();
    assert.equal((await info()).parts, 1);
    assert.ok(await panel.evaluate(() => {
        const overlay = archPreview.getObjectByName('arch-preview-reference');
        return overlay.children[0].geometry === archPreview.children[1].geometry;
    }));
    await capture(page, size + '-3d-concio');
    await term('keySector').click();
    assert.equal((await info()).parts, 1);
    await capture(page, size + '-3d-chiave');
    await term('joints').click();
    assert.equal((await info()).parts, 16);
    await capture(page, size + '-3d-giunti');
    await section.locator('[data-arch-input=count]').fill('6');
    await term('crownJoint').click();
    assert.equal((await info()).parts, 4);
    await section.locator('#arch-generation-mode').selectOption('opening');
    await page.mouse.move(350, 20);
    assert.equal((await info()).feature, undefined);
    await term('intrados').click();
    assert.equal((await info()).feature, 'intrados');
    await section.locator('#arch-generation-mode').selectOption('body');
    await chooseFamily(section, 'elliptic');
    await side('math').click();
    await section.locator('[data-arch-property=foci]').click();
    assert.equal((await info()).parts, 4);
    await capture(page, size + '-3d-fuochi');
    await section.locator('[data-arch-cancel]').click();
    await waitWorkspaceClosed(page);
}

async function referenceComparisons(page, size) {
    await open(page);
    const section = page.locator('#arch-workspace');
    const side = id => section.locator(`[data-arch-side=${id}]`);
    const layer = id => section.locator(`[data-arch-layer=${id}]`);
    const dimensions = section.locator('.arch-dimensions');
    const measure = dimensions.locator('.arch-focus-measure');
    const view = section.locator('.arch-front');
    const snapshot = () => view.evaluate(element => ({
        viewBox: element.getAttribute('viewBox'),
        outline: element.querySelector('.arch-outline').getAttribute('d')
    }));
    const clearHover = () => page.mouse.move(350, 20);

    await layer('dimensions').uncheck();
    await layer('construction').uncheck();
    await side('glossary').click();
    async function compare(id, selector, expected, count = 1) {
        const button = section.locator(`[data-arch-${selector}=${id}]`);
        await button.scrollIntoViewIfNeeded();
        await clearHover();
        const original = await snapshot();
        const ref = section.locator(expected);
        assert.equal(await ref.count(), 0, id);
        await capture(page, `${size}-${id}-no`);
        await button.click();
        await clearHover();
        assert.equal(await ref.count(), count, id);
        assert.deepEqual(await snapshot(), original, id);
        if (selector === 'glossary') assert.equal(await dimensions.locator('text').count(), 0, id);
        await capture(page, `${size}-${id}-si`);
        await button.click();
        await clearHover();
        assert.equal(await ref.count(), 0, id);
    }
    for (const id of ['thickness', 'span', 'rise']) {
        await compare(id, 'glossary', '.arch-focus-measure .arch-focus-point', 2);
    }
    for (const id of ['intrados', 'extrados', 'spring']) {
        await compare(id, 'glossary', `[data-arch-highlight=${id}]`);
    }
    await side('math').click();
    await compare('radius', 'property', '.arch-construction .arch-radius.arch-highlight', 3);
    await compare('angle', 'property', '.arch-construction .arch-angle-side', 2);
    await side('parameters').click();
    await chooseFamily(section, 'elliptic');
    await side('math').click();
    await compare('foci', 'property', '.arch-construction .arch-center.arch-focus-point', 2);
    await side('parameters').click();
    await chooseFamily(section, 'round');
    await section.locator('#arch-generation-mode').selectOption('sectors');
    await side('glossary').click();
    for (const id of ['keySector', 'joints']) {
        await compare(id, 'glossary', `[data-arch-highlight=${id}]`);
    }

    for (const id of ['dimensions', 'construction']) await layer(id).check();
    await section.locator('[data-arch-name=thickness]').click();
    await clearHover();
    assert.equal(await measure.count(), 1);
    assert.equal(await measure.locator('text').count(), 1);
    await capture(page, `${size}-tutti-livelli-spessore`);
    await section.locator('[data-arch-cancel]').click();
    await waitWorkspaceClosed(page);
}

async function semanticTouch(browser) {
    const page = await boot(browser, 1024, 600, {hasTouch: true});
    try {
        await open(page);
        await page.locator('[data-arch-layer=names]').tap();
        const term = page.locator('[data-arch-name=intrados]');
        await term.tap();
        assert.equal(await term.getAttribute('aria-pressed'), 'true');
        await term.tap();
        assert.equal(await term.getAttribute('aria-pressed'), 'false');
        assert.equal(await page.locator('[data-arch-highlight]').count(), 0);
        assert.deepEqual(page.errors, []);
    } finally { await page.close(); }
}

async function newProjects(page) {
    for (const file of Object.keys(examples)) {
        const fixture = path.resolve(root, '../scholasticad-engineering/.test-driven/evidence/geometry-arches', file + '.spj');
        await reopen(page, await fs.readFile(fixture));
        assert.ok(await page.evaluate(() => main.sceneObjects.length > 0), file);
    }
    await loadExample(page, {arches: []});
    await open(page);
    const section = page.locator('#arch-workspace');
    const history = (await scene(page)).history;
    await section.locator('[ng-model=generationMode]').selectOption('sectors');
    const countField = section.locator('[data-arch-input=count]');
    await countField.fill('5');
    assert.ok(await countField.evaluate(input => input.getBoundingClientRect().right <=
        input.closest('.arch-controls').getBoundingClientRect().right));
    assert.equal(await section.locator('.arch-joint').count(), 4);
    await section.locator('[data-arch-layer=names]').check();
    assert.ok(await section.locator('.arch-key-sector').isVisible());
    await capture(page, 'tutto-sesto-conci');
    await section.locator('[data-arch-confirm]').click();
    await waitWorkspaceClosed(page);
    assert.equal((await scene(page)).history, history + 1);
    const onlyParts = await dump(page);
    await reopen(page, onlyParts);
    assert.deepEqual(await page.evaluate(() => main.sceneObjects.map(mesh => mesh.geometry.parameters.sector).sort()), [0, 1, 2, 3, 4]);
    const parts = () => page.evaluate(() => main.sceneObjects.map(mesh => ({
        name: mesh.name, color: mesh.originalHex.getHex(), position: mesh.position.toArray(),
        ...mesh.geometry.parameters
    })).sort((a, b) => a.sector - b.sector));
    const originalParts = await parts();
    assert.equal(new Set(originalParts.map(part => part.color)).size, 1, 'preview colors stay out of the model');
    await edit(page, originalParts[2].name);
    assert.ok(await section.locator('[ng-model=generationMode]').isDisabled());
    assert.equal(await section.locator('[ng-model=generationMode]').inputValue(), 'sectors');
    assert.equal(await countField.count(), 0);
    await section.locator('[data-arch-input=depth]').fill('29');
    await section.locator('[data-arch-confirm]').click();
    await waitWorkspaceClosed(page);
    const editedParts = originalParts.map(part => part.sector === 2 ? {...part, depth: 29} : part);
    assert.deepEqual(await parts(), editedParts);
    await page.locator('#pyramid-settings-exit-area button').click();
    await reopen(page, await dump(page));
    assert.deepEqual((await parts()).map(part => part.depth), [24, 24, 29, 24, 24]);
    const faces = await page.evaluate(() => main.sceneObjects.reduce((sum, mesh) => sum + mesh.geometry.faces.length, 0));
    await exportFiles(page, faces, 'conci');
    await page.evaluate(() => main.$apply(() => {
        const former = new THREE.Mesh(new THREE.ArchGeometry(1, 'round', 100, null, null, 18, 'opening', 25),
            new THREE.MeshLambertMaterial({color: 0xc49b62}));
        main.sceneObjects.forEach(mesh => { mesh.position.y += 25; });
        former.position.y = 25;
        main.addObject(former);
        for (const x of [-57, 57]) {
            const support = new THREE.Mesh(new THREE.BoxGeometry(14, 25, 24),
                new THREE.MeshLambertMaterial({color: 0xb9a894}));
            support.position.set(x, 12.5, 0);
            main.addObject(support);
        }
        main.initHistory(undefined, undefined, {commitImmediately: true});
        main.render();
    }));
    await saveExample(page, 'conci-centina', await dump(page));
    await loadExample(page, {arches: [
        ['segmental', 90, 27, 8, 24, -77, 0, 0, 0x5ca7b7],
        ['elliptic', 90, 27, 8, 24, 77, 0, 0, 0xbf7a55]
    ]});
    const comparison = await dump(page);
    await reopen(page, comparison);
    await saveExample(page, 'confronto-ellittico-ribassato', comparison);

    await loadExample(page, {arches: [], blocks: [[160, 120, 22, 0, 60, 0, 0xc7a181]]});
    await open(page);
    await chooseFamily(section, 'elliptic');
    await section.locator('[ng-model=generationMode]').selectOption('opening');
    await section.locator('[data-arch-input=leg]').fill('45');
    await section.locator('[data-arch-confirm]').click();
    await waitWorkspaceClosed(page);
    const name = await page.evaluate(() => main.sceneObjects.find(mesh => mesh.geometry.type === 'ArchGeometry').name);
    await edit(page, name);
    const pose = await page.evaluate(name => main.sceneObjects.find(mesh => mesh.name === name).position.toArray(), name);
    await section.locator('[data-arch-input=leg]').fill('48');
    await section.locator('[data-arch-confirm]').click();
    await waitWorkspaceClosed(page);
    assert.deepEqual(await page.evaluate(name => main.sceneObjects.find(mesh => mesh.name === name).position.toArray(), name), pose);
    await page.locator('#pyramid-settings-exit-area button').click();
    const opening = await dump(page);
    await reopen(page, opening);
    assert.equal(await page.evaluate(() => main.sceneObjects.find(mesh => mesh.geometry.type === 'ArchGeometry').geometry.parameters.leg), 48);
    await select(page);
    await page.locator('button.sc-empty').click();
    await page.evaluate(() => main.$apply(() => {
        const cut = main.sceneObjects.find(mesh => mesh.geometry.type === 'ArchGeometry');
        cut.position.set(0, cut.geometry.parameters.leg - 1, 0);
        main.deselectAll();
        main.selectedObjects = [...main.sceneObjects];
        main.selectObjects();
    }));
    await page.locator('button.sc-union').click();
    await page.waitForFunction(() => main.sceneObjects.some(mesh => mesh.visible && mesh.geometry.type === 'BooledGeometry'));
    await page.waitForFunction(() => !main.booling);
    assert.ok(await page.evaluate(() => main.sceneObjects.some(mesh => mesh.geometry.type === 'BooledGeometry' &&
        THREE.BooleanGeometryUtils.inspectBoundaryIncidence(mesh.geometry).ok)));
    await saveExample(page, 'parete-vano-ellittico', await dump(page));
    for (const [file, wall, cutters] of [
        ['porta-archivoltata', [135, 125, 22], [['round', 56, null, 55, 0, 54]]],
        ['finestre-archivoltate', [220, 100, 22], [-65, 0, 65].map(x => ['segmental', 42, 13, 30, x, 55])]
    ]) {
        const [width, height, depth] = wall;
        await loadExample(page, {arches: [], blocks: [[width, height, depth, 0, height / 2, 0, 0xc7a181]]});
        await page.evaluate(cutters => main.$apply(() => {
            for (const [family, span, rise, leg, x, y] of cutters) {
                const solid = new THREE.Mesh(new THREE.ArchGeometry(1, family, span, rise, null, 34, 'opening', leg),
                    new THREE.MeshLambertMaterial({color: 0x5ca7b7}));
                solid.position.set(x, y, 0);
                main.addObject(solid);
                main.deselectAll();
                main.selectedObjects = [solid];
                main.selectObjects();
                main.holeObject();
            }
            main.deselectAll();
            main.selectedObjects = [...main.sceneObjects];
            main.selectObjects();
        }), cutters);
        await page.locator('button.sc-union').click();
        await page.waitForFunction(() => main.sceneObjects.some(mesh => mesh.visible && mesh.geometry.type === 'BooledGeometry'));
        await page.waitForFunction(() => !main.booling);
        const project = await dump(page);
        await reopen(page, project);
        assert.ok(await page.evaluate(() => main.sceneObjects.some(mesh => mesh.geometry.type === 'BooledGeometry' &&
            THREE.BooleanGeometryUtils.inspectBoundaryIncidence(mesh.geometry).ok)));
        await saveExample(page, file, project);
    }
    console.log('Archi fase 2: ricette storiche, conci, esportazioni, vano ellittico, posa, SPJ e sottrazione verificati');
}

async function alignment(page) {
    await loadExample(page, {arches: [
        ['round', 64, null, 8, 24, -45, 0, 0, 0x5ca7b7],
        ['round', 64, null, 8, 24, 45, 0, 30, 0xb78551]
    ]});
    await page.evaluate(() => main.$apply(() => {
        main.selectedObjects = [...main.sceneObjects];
        main.selectObjects();
    }));
    const history = (await scene(page)).history;
    await page.locator('button.sc-align').click();
    const panel = page.locator('#align-panel');
    await panel.locator('[data-axis=x][data-side=center] label').click();
    await panel.locator('[ng-click="ok()"]').click();
    await page.waitForFunction(() => !main.showAlignPanelFlag && !document.querySelector('#align-panel').classList.contains('on'));
    const centers = await page.evaluate(() => main.sceneObjects.map(mesh =>
        new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3()).x));
    assert.equal(centers.length, 2);
    assert.ok(Math.abs(centers[0] - centers[1]) < 1e-8);
    await page.waitForFunction(index => main.history.actualState === index, history + 1);
    console.log('Archi: allineamento al centro e aggiornamento History verificati');
}

async function run() {
    if (evidence) await fs.mkdir(evidence, {recursive: true});
    const browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    try {
        for (const [width, height] of [[1366, 768], [1024, 600], [1920, 1080]]) {
            const page = await boot(browser, width, height);
            try {
                const size = `${width}x${height}`;
                if (process.env.SCHAD_ARCH_LOCALIZATION_ONLY) {
                    await localization(page);
                    assert.deepEqual(page.errors, []);
                    break;
                }
                if (process.env.SCHAD_ARCH_LAYOUT_ONLY) {
                    await open(page);
                    await capture(page, size + '-iniziale');
                    await page.locator('#arch-workspace [data-arch-confirm]').click();
                    await waitWorkspaceClosed(page);
                    await compareEditors(page, size);
                    await phaseTwo(page, size);
                    await productionPanels(page, size);
                    assert.deepEqual(page.errors, []);
                    console.log('M14 UI', size, 'PASS');
                    continue;
                }
                if (process.env.SCHAD_ARCH_POLYCENTRIC_CAD && width === 1366) {
                    await loadExample(page, {arches: [['tricentric', 100, 30, 8, 24, 0, 0, 0, 0x5ca7b7]]});
                    await lifecycle(page);
                    await loadExample(page, {arches: [['tudor', 100, 32.5, 8, 24, 0, 0, 0, 0x5ca7b7]]});
                    await reflection(page);
                    await solidBooleans(page, 'tricentric', 18);
                    assert.deepEqual(page.errors, []);
                    console.log('Operazioni CAD policentriche PASS');
                    break;
                }
                if (process.env.SCHAD_ARCH_SPAN_ONLY) {
                    await spanScale(page);
                    assert.deepEqual(page.errors, []);
                    console.log('Luce', size, 'PASS');
                    continue;
                }
                if (process.env.SCHAD_ARCH_POLYCENTRIC_ONLY) {
                    await spanScale(page);
                    await polycentricWorkspace(page, size);
                    assert.deepEqual(page.errors, []);
                    console.log('Policentrici', size, 'PASS');
                    continue;
                }
                if (process.env.SCHAD_ARCH_OVERLAP_ONLY) {
                    await sectorOverlapBadges(page, size);
                    assert.deepEqual(page.errors, []);
                    console.log('Sovrapposizioni', size, 'PASS');
                    continue;
                }
                if (process.env.SCHAD_ARCH_PREVIEW_REFERENCES_ONLY) {
                    await previewReferences(page, size);
                    assert.deepEqual(page.errors, []);
                    console.log('Riferimenti 3D', size, 'PASS');
                    continue;
                }
                if (process.env.SCHAD_ARCH_SEMANTIC_ONLY) {
                    await previewReferences(page, size);
                    await referenceComparisons(page, size);
                    await semanticLegend(page, size);
                    await checkAnnotationCombinations(page, size);
                    assert.deepEqual(page.errors, []);
                    console.log('Nomenclatura', size, 'PASS');
                    continue;
                }
                if (process.env.SCHAD_ARCH_POLISH_ONLY) {
                    await polishViews(page, size);
                    await open(page);
                    const section = page.locator('#arch-workspace');
                    await catalog(page, section, size);
                    await section.locator('[data-arch-cancel]').click();
                    await waitWorkspaceClosed(page);
                    await checkAnnotationCombinations(page, size);
                    assert.deepEqual(page.errors, []);
                    console.log('Rifinitura', size, 'PASS');
                    continue;
                }
                if (width === 1366) await localization(page);
                await spanScale(page);
                await basic(page, size);
                await semanticLegend(page, size);
                await polishViews(page, size);
                await sharedPreviewControls(page, `${width}x${height}`);
                await phaseTwo(page, `${width}x${height}`);
                await productionPanels(page, size);
                await checkAnnotationCombinations(page, `${width}x${height}`);
                await compareEditors(page, `${width}x${height}`);
                console.log(`Archi ${width}×${height}: browser checks passed`);
                if (width === 1366 && !process.env.SCHAD_ARCH_PHASE2_ONLY) {
                    await lifecycle(page);
                    await reflection(page);
                    await booleansAndExamples(page);
                    await solidBooleans(page);
                    await schematic(page);
                }
                if (width === 1366) {
                    await newProjects(page);
                    await alignment(page);
                }
                assert.deepEqual(page.errors, []);
            } catch (error) {
                console.error(page.errors);
                await capture(page, `failure-${width}`);
                throw error;
            } finally {
                await page.close();
            }
        }
        await semanticTouch(browser);
        console.log('Nomenclatura touch PASS');
    } finally {
        await browser.close();
    }
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
