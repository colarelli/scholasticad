'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {test} = require('node:test');
const {gunzipSync} = require('node:zlib');
const root = path.resolve(__dirname, '../../..');
const {chromium, expect} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';
const html = execFileSync(php, ['-r',
    '$_SERVER["HTTP_HOST"]="127.0.0.1"; $_SERVER["REMOTE_ADDR"]="127.0.0.1"; require "index.php";'
], {cwd: root, maxBuffer: 5e6});
const mime = {'.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
    '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png'};
const evidence = process.env.SCHAD_LINE_EVIDENCE;
const lineType = 'LineSolidGeometry';
const lineState = page => page.locator('#line-workspace').evaluate(element => {
    const scope = angular.element(element).scope();
    return {draft: scope.draft, points: scope.points, length: scope.length, ready: scope.canInsert,
        grid: getComputedStyle(element.querySelector('.line-viewport')).getPropertyValue('--line-grid-position')};
});

async function boot(browser, width, height) {
    const page = await browser.newPage({viewport: {width, height}, locale: 'it-IT', acceptDownloads: true, reducedMotion: 'reduce'});
    const errors = [];
    page.errors = errors;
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
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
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
    return page;
}

async function capture(page, name) {
    if (evidence) await page.screenshot({path: path.join(evidence, name + '.png'), animations: 'disabled'});
}

async function sidebar(page) {
    const line = page.locator('[data-open-line]');
    await page.locator('[data-sch-i18n-text="sidebar.section.drawing"]').scrollIntoViewIfNeeded();
    await line.scrollIntoViewIfNeeded();
    assert.deepEqual(await line.evaluate(element => {
        const keys = [];
        for (let item = element; item.matches('a.but'); item = item.previousElementSibling) {
            const label = item.querySelector('.mesh-button-label span');
            keys.unshift(label.getAttribute('data-sch-i18n-text'));
            if (!label.getClientRects().length) throw new Error('Drawing tool label is hidden');
        }
        return keys;
    }), ['sidebar.item.pointPath', 'sidebar.item.solidOfRevolution', 'sidebar.item.freehand', 'line.title']);
    await expect(line).toHaveText('Linea');
    assert.ok((await line.locator('.mesh-button-image').evaluate(icon => getComputedStyle(icon).backgroundImage))
        .includes('line-solid.svg'));
}

async function open(page) {
    await page.locator('[data-open-line]').click();
    await page.locator('#line-workspace .line-projection canvas').waitFor();
    const layout = await page.locator('#line-workspace').evaluate(dialog => {
        const rect = selector => dialog.querySelector(selector).getBoundingClientRect();
        return {
            board: rect('.line-viewport').width, height: rect('.line-viewport').height,
            side: rect('.line-controls').width, footer: rect('.line-footer').bottom,
            horizontalOverflow: dialog.scrollWidth > dialog.clientWidth,
            verticalOverflow: dialog.querySelector('.line-controls').scrollHeight > dialog.querySelector('.line-controls').clientHeight
        };
    });
    assert.ok(layout.board > layout.side * 2 && layout.height > 400);
    assert.ok(layout.footer <= page.viewportSize().height && !layout.horizontalOverflow && !layout.verticalOverflow);
}

async function at(page, xf, yf) {
    const box = await page.locator('#line-workspace .line-viewport').boundingBox();
    return [box.x + box.width * xf, box.y + box.height * yf];
}

async function drag(page, from, to, button = 'left') {
    await page.mouse.move(...from);
    await page.mouse.down({button});
    await page.mouse.move(...to, {steps: 6});
    await page.mouse.up({button});
}

async function insert(page) {
    await page.locator('[data-line-confirm]').click();
    await expect(page.locator('#line-workspace')).toBeHidden();
}

async function state(page, name) {
    return page.evaluate(({name, lineType}) => {
        main.scene.updateMatrixWorld(true);
        const mesh = main.sceneObjects.find(object => object.geometry.type === lineType && (!name || object.name === name));
        if (!mesh) return null;
        const {parameters, faces, vertices} = mesh.geometry;
        const round = n => Math.round(n * 1e6) / 1e6 || 0;
        const points = vertices.map(vertex => vertex.clone().applyMatrix4(mesh.matrixWorld));
        return {
            name: mesh.name, recipe: parameters, points: points.map(point => point.toArray().map(round)),
            volume: round(faces.reduce((sum, {a, b, c}) => sum + points[a].dot(points[b].clone().cross(points[c])) / 6, 0)),
            closed: THREE.BooleanGeometryUtils.inspectBoundaryIncidence(mesh.geometry).ok
        };
    }, {name, lineType});
}

async function recover(page, direction, index) {
    await page.evaluate(dir => main.$apply(() => main.recoverHistory(dir)), direction);
    await page.waitForFunction(expected => main.history.actualState === expected, index);
}

async function reopen(page, spj) {
    await page.evaluate(() => {
        window.previousHistory = main.history;
        main.$apply(() => main.importProject());
    });
    await page.locator('#importInput').setInputFiles({
        name: 'linea.spj', mimeType: 'application/json', buffer: Buffer.from(spj)
    });
    await page.locator('.modal-dialog [ng-click="upload()"]').click();
    await page.waitForFunction(() => main.history !== previousHistory && main.history.states.length === 1);
}

async function select(page, names) {
    await page.evaluate(names => main.$apply(() => {
        main.deselectAll();
        main.selectedObjects = names.map(name => main.sceneObjects.find(mesh => mesh.name === name));
        main.selectObjects();
    }), names);
}

async function emptyDrawing(page, size) {
    await sidebar(page);
    await capture(page, size + '-sidebar');
    await open(page);
    await capture(page, size + '-scena-vuota');
    const history = await page.evaluate(() => main.history.actualState);
    const a = await at(page, 0.34, 0.66);
    const b = await at(page, 0.63, 0.43);
    await drag(page, a, b);
    assert.equal((await lineState(page)).draft.a, null);
    await page.mouse.click(...a);
    await page.mouse.click(...a);
    assert.equal((await lineState(page)).draft.b, null);
    await expect(page.locator('[data-line-confirm]')).toBeDisabled();
    await page.mouse.move(...b);
    const oblique = await lineState(page);
    assert.ok(oblique.points.b[0] !== oblique.points.a[0] && oblique.points.b[1] !== oblique.points.a[1]);
    assert.ok(oblique.points.a.every(Number.isInteger) && oblique.points.b.every(Number.isInteger));
    await page.keyboard.down('Shift');
    const constrained = await lineState(page);
    assert.equal(constrained.points.b[1], constrained.points.a[1]);
    await page.keyboard.up('Shift');
    assert.deepEqual((await lineState(page)).points.b, oblique.points.b);
    await page.mouse.click(...b);
    const before = await lineState(page);
    await page.locator('#line-width').fill('0');
    await expect(page.locator('[data-line-confirm]')).toBeDisabled();
    await page.locator('#line-width').fill('8');
    await page.locator('#line-height').fill('5.5');
    await page.locator('#line-elevation').fill('7');
    const after = await lineState(page);
    assert.deepEqual(after.points, before.points);
    assert.equal(after.grid, before.grid);
    await drag(page, b, await at(page, 0.70, 0.48));
    assert.notDeepEqual((await lineState(page)).draft.b, before.draft.b);
    await drag(page, a, await at(page, 0.29, 0.63));
    const adjusted = await lineState(page);
    assert.notDeepEqual(adjusted.draft.a, before.draft.a);
    await drag(page, await at(page, 0.5, 0.5), await at(page, 0.54, 0.54), 'middle');
    assert.deepEqual((await lineState(page)).draft, adjusted.draft);
    assert.notEqual((await lineState(page)).grid, adjusted.grid);
    await page.mouse.wheel(0, -100);
    await expect(page.locator('[data-line-confirm]')).toBeEnabled();
    await capture(page, size + '-obliqua');
    await insert(page);
    assert.equal(await page.evaluate(() => main.history.actualState), history + 1);
    const created = await state(page);
    assert.ok(created.closed);
    assert.ok(Math.abs(created.volume - adjusted.length * 8 * 5.5) < 1e-5,
        JSON.stringify({volume: created.volume, recipe: created.recipe, draft: adjusted.draft}));
    assert.deepEqual([...new Set(created.points.map(point => point[1]))].sort((a, b) => a - b), [7, 12.5]);
    await recover(page, '-', history);
    assert.equal(await state(page), null);
    await recover(page, '+', history + 1);
    assert.deepEqual(await state(page), created);
    return created;
}

async function otherPlanes(page) {
    for (const [plane, normalAxis, elevation, lower, upper] of [
        ['XZ', 2, -15, -15, -11], ['YZ', 0, 19, 19, 23]
    ]) {
        await open(page);
        await page.locator('#line-plane').selectOption(plane);
        await page.locator('#line-elevation').fill(String(elevation));
        await page.locator('#line-height').fill('4');
        await page.locator('#line-workspace').getByLabel('Aggancio alla griglia').uncheck();
        await page.locator('#line-workspace').getByLabel('Vincolo ortogonale (Shift)').check();
        const first = await at(page, 0.373, 0.65);
        const last = await at(page, 0.557, 0.34);
        await page.mouse.click(...first);
        await page.mouse.click(...last);
        const {draft} = await lineState(page);
        assert.ok(draft.a.some(value => Math.abs(value - Math.round(value)) > 1e-4));
        assert.equal(draft.a.filter((value, i) => value === draft.b[i]).length, 1);
        await insert(page);
        const name = await page.evaluate(() => main.sceneObjects.at(-1).name);
        const created = await state(page, name);
        assert.equal(created.recipe.plane, plane);
        assert.ok(created.closed && created.volume > 0);
        assert.deepEqual([...new Set(created.points.map(point => point[normalAxis]))].sort((a, b) => a - b), [lower, upper]);
    }
}

async function lifecycle(page, object) {
    await select(page, [object.name]);
    const beforeTransform = await page.evaluate(() => main.history.actualState);
    await page.evaluate(() => main.$apply(() => {
        const group = main.selectionGroup;
        group.position.add(new THREE.Vector3(5, 10, 4));
        group.rotation.y += 0.5;
        group.scale.set(1.25, 1.5, 0.8);
        group.updateMatrixWorld(true);
        main.onObjectTransformationEnd();
    }));
    await page.waitForFunction(index => main.history.actualState > index, beforeTransform);
    await page.locator('button[data-tool="settings"]:visible').first().click();
    await expect(page.locator('[data-edit-line]')).toBeEnabled();
    const moved = await state(page, object.name);
    assert.notDeepEqual(moved.points, object.points);
    assert.deepEqual(moved.recipe, object.recipe);
    await page.locator('[data-edit-line]').click();
    await page.locator('#line-workspace .line-projection canvas').waitFor();
    const before = await lineState(page);
    await page.locator('#line-width').fill('6');
    assert.deepEqual((await lineState(page)).points, before.points);
    await insert(page);
    const edited = await state(page, object.name);
    assert.equal(edited.recipe.width, 6);
    assert.ok(Math.abs(edited.volume - moved.volume * 6 / 8) < 0.0001);
    const nextHistory = await page.evaluate(() => main.history.actualState);
    await recover(page, '-', nextHistory - 1);
    assert.deepEqual(await state(page, object.name), moved);
    await recover(page, '+', nextHistory);
    assert.deepEqual(await state(page, object.name), edited);
    await select(page, [object.name]);
    await page.evaluate(() => main.$apply(() => main.duplicateObjects()));
    assert.equal(await page.evaluate(() => main.sceneObjects.filter(mesh => mesh.geometry.type === 'LineSolidGeometry').length), 4);
    const projectDownload = page.waitForEvent('download', {timeout: 20000});
    await page.evaluate(() => {
        main.deselectAll();
        main.exportSPJ(false);
    });
    const projectFile = await projectDownload;
    assert.ok(projectFile.suggestedFilename().endsWith('.spj'));
    const spj = await fs.readFile(await projectFile.path(), 'utf8');
    const records = JSON.parse(spj).objects.flatMap(object => object.geometries)
        .filter(geometry => geometry.type === lineType);
    assert.equal(records.length, 4);
    assert.ok(records.every(record => record.lineFrame.length === 16 && record.linePivot.length === 3));
    await reopen(page, spj);
    const names = await page.evaluate(type => main.sceneObjects.filter(mesh => mesh.geometry.type === type).map(mesh => mesh.name), lineType);
    assert.equal(names.length, 4);
    const reopened = await Promise.all(names.map(name => state(page, name)));
    const restored = reopened.find(mesh => JSON.stringify(mesh.points) === JSON.stringify(edited.points));
    assert.deepEqual(restored, {...edited, name: restored?.name});
    await select(page, [restored.name]);
    const assertSTL = bytes => assert.equal((bytes.toString().match(/facet normal/g) || []).length, 12);
    const assertOBJ = bytes => assert.equal((bytes.toString().match(/\nf\s/g) || []).length, 12);
    const assertPNG = bytes => assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    for (const [method, ext, check] of [
        ['exportSTL', 'stl', assertSTL], ['exportOBJ', 'obj', assertOBJ],
        ['export3MF', '3mf', null], ['exportPNG', 'png', assertPNG]
    ]) {
        const download = page.waitForEvent('download', {timeout: 20000});
        await page.evaluate(format => main[format](true), method);
        const file = await download;
        assert.ok(file.suggestedFilename().endsWith('.' + ext));
        const filePath = await file.path();
        if (check) check(await fs.readFile(filePath));
        else {
            const count = execFileSync(process.env.SCHAD_PYTHON || 'python', ['-c', [
                'import sys, zipfile, xml.etree.ElementTree as ET',
                'root = ET.fromstring(zipfile.ZipFile(sys.argv[1]).read("3D/3dmodel.model"))',
                'assert root.attrib["unit"] == "millimeter"',
                'print(len(root.findall(".//{*}triangle")))'
            ].join('\n'), filePath], {encoding: 'utf8'});
            assert.equal(Number(count), 12);
        }
    }
    await page.evaluate(() => main.$apply(() => main.exportProject()));
    const dialog = page.locator('.modal-dialog');
    await dialog.locator('[data-format="schematic"]').click();
    await page.waitForFunction(() => {
        const scope = angular.element(document.querySelector('.modal-dialog [data-format="schematic"]')).scope();
        return scope?.minedObjects?.length > 0 && !scope.miningMeshes;
    }, null, {timeout: 20000});
    const schematicDownload = page.waitForEvent('download', {timeout: 15000});
    await dialog.locator('[data-sch-i18n-text="export.downloadClose"]').click();
    const schematic = await schematicDownload;
    assert.ok(schematic.suggestedFilename().endsWith('.schematic'));
    const bytes = await fs.readFile(await schematic.path());
    const nbt = bytes[0] === 31 && bytes[1] === 139 ? gunzipSync(bytes) : bytes;
    const blocksKey = Buffer.from('Blocks');
    const index = nbt.indexOf(blocksKey);
    assert.ok(nbt[0] === 10 && index > 0);
    const offset = index + blocksKey.length;
    const count = nbt.readUInt32BE(offset);
    assert.ok(count > 0 && nbt.subarray(offset + 4, offset + 4 + count).some(value => value > 0));
}

async function twoSolids(page, size) {
    const names = await page.evaluate(() => main.$apply(() => {
        for (const [x, y, color] of [[-32, 7, 0x5ca7b7], [32, 12, 0x6bb18d]]) {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(18, 14, 24), new THREE.MeshLambertMaterial({color}));
            mesh.position.set(x, y, 0);
            main.addObject(mesh);
        }
        main.initHistory(undefined, undefined, {commitImmediately: true});
        return main.sceneObjects.map(mesh => mesh.name);
    }));
    const history = await page.evaluate(() => main.history.actualState);
    await open(page);
    await page.locator('#line-elevation').fill('8');
    await page.locator('#line-width').fill('8');
    await page.locator('#line-height').fill('4');
    const a = await at(page, 0.23, 0.5);
    const b = await at(page, 0.77, 0.5);
    await page.mouse.click(...a);
    await page.mouse.move(...b);
    await capture(page, size + '-connettore');
    const visible = await lineState(page);
    assert.ok(visible.points.a[0] < -23 && visible.points.b[0] > 23);
    await page.locator('#line-workspace').getByLabel('Mostra scena').uncheck();
    await page.locator('#line-workspace').getByLabel('Mostra scena').check();
    assert.deepEqual((await lineState(page)).draft.a, visible.draft.a);
    assert.equal((await lineState(page)).grid, visible.grid);
    await page.mouse.click(...b);
    await page.keyboard.press('Escape');
    await expect(page.locator('#line-workspace')).toBeHidden();
    assert.equal(await page.evaluate(() => main.history.actualState), history);
    assert.equal(await state(page), null);
    await open(page);
    await page.locator('#line-elevation').fill('8');
    await page.mouse.click(...a);
    await page.locator('[data-line-reset]').click();
    assert.equal((await lineState(page)).draft.a, null);
    await page.mouse.click(...a);
    await page.mouse.click(...b);
    await insert(page);
    const connector = await state(page);
    assert.equal(connector.recipe.elevation, 8);
    assert.deepEqual([...new Set(connector.points.map(point => point[1]))].sort((a, b) => a - b), [8, 11]);
    assert.deepEqual(await page.evaluate(() => main.sceneObjects.slice(0, 2).map(mesh => mesh.position.y)), [7, 12]);
    await select(page, [...names, connector.name]);
    await page.locator('button.sc-union').click();
    await page.waitForFunction(() => !main.booling && main.sceneObjects.some(mesh =>
        mesh.visible && mesh.geometry.type === 'BooledGeometry'), null, {timeout: 20000}).catch(error => {
        throw new Error('Connector union failed: ' + JSON.stringify(page.errors), {cause: error});
    });
    const result = await page.evaluate(() => {
        const mesh = main.sceneObjects.find(mesh => mesh.visible && mesh.geometry.type === 'BooledGeometry');
        return {closed: THREE.BooleanGeometryUtils.inspectBoundaryIncidence(mesh.geometry).ok, operands: mesh.children.length};
    });
    assert.deepEqual(result, {closed: true, operands: 3});
}

async function stencil(page, size) {
    const bounds = await page.evaluate(() => main.$apply(() => {
        const geometry = new THREE.TextGeometry('O', {
            font: main.loadedFonts['lato-regular'], size: 52, height: 4, curveSegments: 8, bevelEnabled: false
        });
        geometry.rotateX(-Math.PI / 2);
        geometry.center();
        const text = window.stencilLetter = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({color: 0x5ca7b7}));
        text.position.y = 2;
        main.addObject(text);
        main.initHistory(undefined, undefined, {commitImmediately: true});
        return {width: geometry.boundingBox.max.x - geometry.boundingBox.min.x,
            height: geometry.boundingBox.max.z - geometry.boundingBox.min.z};
    }));
    await open(page);
    await page.locator('#line-elevation').fill('1');
    const board = await page.locator('#line-workspace .line-viewport').boundingBox();
    const scale = Math.min((board.width - 2) / Math.max(80, bounds.width + 24),
        (board.height - 2) / Math.max(58, bounds.height + 24), 64);
    const origin = await at(page, 0.5, 0.5);
    const outside = [origin[0] + bounds.width * 0.58 * scale, origin[1]];
    await page.mouse.click(...origin);
    await page.mouse.move(...outside);
    await capture(page, size + '-stencil-o');
    await page.mouse.click(...outside);
    await insert(page);
    const connector = await state(page);
    assert.ok(connector.closed);
    const intersection = await page.evaluate(({a, b}) => {
        const intersects = ([x, z]) => new THREE.Raycaster(new THREE.Vector3(x, 100, z),
            new THREE.Vector3(0, -1, 0)).intersectObject(stencilLetter).length > 0;
        const insideStroke = a.map((value, i) => value + 0.8 * (b[i] - value));
        return [intersects(a), intersects(insideStroke), intersects(b)];
    }, connector.recipe);
    assert.deepEqual(intersection, [false, true, false]);
}

test('Linea in Chrome', async t => {
    if (evidence) await fs.mkdir(evidence, {recursive: true});
    const browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    try {
        for (const [width, height] of [[1366, 768], [1024, 600]]) {
            const size = width + 'x' + height;
            await t.test(size + ' empty scene and drawing lifecycle', async () => {
                const page = await boot(browser, width, height);
                try {
                    const object = await emptyDrawing(page, size);
                    if (width === 1366) {
                        await otherPlanes(page);
                        await lifecycle(page, object);
                    }
                    assert.deepEqual(page.errors, []);
                } finally {
                    await page.close();
                }
            });
            await t.test(size + ' connector and union', async () => {
                const page = await boot(browser, width, height);
                try {
                    await twoSolids(page, size);
                    assert.deepEqual(page.errors, []);
                } finally {
                    await page.close();
                }
            });
            if (width === 1366) {
                await t.test(size + ' stencil overlap', async () => {
                    const page = await boot(browser, width, height);
                    try {
                        await stencil(page, size);
                        assert.deepEqual(page.errors, []);
                    } finally {
                        await page.close();
                    }
                });
            }
        }
    } finally {
        await browser.close();
    }
});
