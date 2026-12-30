'use strict';

const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {after, before, test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';
// Two pictures of 4 by 3 pixels.
const [red, blue] = ['EElEQVR4nGN4x8AARww4OQDk2wspUKhTGAAAAABJRU5ErkJggg==', 'D0lEQVR4nGNgYHiHhHBxAM6LCyk1ySz2AAAAAElFTkSuQmCC']
    .map(data => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAA' + data);
let browser, html, page, plain;

before(async () => {
    html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    page = await boot();
    // A project of the current version with a cube and no background.
    plain = await page.evaluate(() => new Promise(resolve => {
        main.$apply(() => main.addCube());
        setTimeout(() => {
            resolve({...JSON.parse(JSON.stringify(main.buildSPJData(false))), backgrounds: null});
            main.$apply(() => main.deleteObject(main.sceneObjects[0]));
        }, 40);
    }));
});
after(() => browser?.close());

// "served" holds the projects of the server, "stored" what the browser remembers.
async function boot({served = {}, stored = {}} = {}) {
    const page = await browser.newPage({viewport: {width: 1366, height: 768}, locale: 'it-IT'});
    page.setDefaultTimeout(10_000);
    page.errors = [];
    page.messages = [];
    page.answer = 'accept';
    page.on('pageerror', error => page.errors.push(error.message));
    page.on('dialog', dialog => {
        page.messages.push(dialog.message());
        return dialog[page.answer]();
    });
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        if (served[url.pathname]) return route.fulfill({body: served[url.pathname]});
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        const found = file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
        return route.fulfill(found ? {path: file} : {status: 404});
    });
    await page.addInitScript(stored => Object.entries(stored).forEach(entry => localStorage.setItem(...entry)), stored);
    await page.goto(host + '/index.php', {timeout: 40_000});
    await page.waitForFunction(() => {
        window.main = window.angular?.element(document.getElementById('main')).scope();
        return !!main?.renderer?.domElement?.clientWidth && main.history.states.length && main.loadedFonts?.['lato-regular'] &&
            !document.querySelector('.total')?.classList.contains('hided');
    }, null, {timeout: 40_000});
    await page.addStyleTag({content: '* {transition: none !important; animation: none !important}'});
    await page.evaluate(() => {
        // Nobody looks at the scene here.
        main.renderer.render = (scene, camera) => {
            scene.updateMatrixWorld();
            camera.updateMatrixWorld();
        };
        window.files = [];
        window.saveAs = (blob, name) => blob.text().then(text => files.push({name, text}));
    });
    return page;
}

const confirm = () => page.locator('.modal-footer [data-sch-i18n-text="import.confirm"]');
const notice = () => page.locator('.modal-body [role="status"] .cad-notice');
const label = async button => (await button.textContent()).trim();
const closed = () => page.locator('.modal-dialog').waitFor({state: 'detached'});

// A failed test does not leave its window or its panel to the next one.
const release = () => page.evaluate(() => {
    angular.element(document.body).injector().get('$uibModalStack').dismissAll();
    document.querySelector('#mesh-properties-box.open .pyramid-inspector-v2-back')?.click();
});

async function choose(name, content) {
    await page.locator('[ng-click="importProject()"]:visible').first().click();
    await page.locator('#importInput').setInputFiles({name, mimeType: 'text/plain',
        buffer: Buffer.from(typeof content === 'string' ? content : JSON.stringify(content))});
    await page.locator('.modal-body').getByText(name).waitFor();
}

// The pictures arrive shortly after the scene. One that should not come gets its time too.
async function pictured(tab = page) {
    await tab.waitForTimeout(200);
    await tab.waitForFunction(() => {
        const {horizontal, vertical} = main.backgroundImages || {};
        return window.arriving || (!horizontal || main.imagePlane) && (!vertical || main.verticalImagePlane);
    });
}

async function open(name, content) {
    await choose(name, content);
    await page.evaluate(() => { window.replaced = main.history; });
    await confirm().click();
    await page.waitForFunction(() => main.history !== replaced && !main.importingSPJ);
    await closed();
    await pictured();
}

// The command asks first. Returns its question.
async function startNew(answer = 'accept') {
    page.answer = answer;
    await page.locator('[ng-click="newProject()"]:visible').first().click().finally(() => { page.answer = 'accept'; });
    assert.equal(page.messages.length, 1);
    return page.messages.pop();
}

async function openBackgrounds() {
    await page.evaluate(() => main.$apply(() => main.openBackgroundImageModal()));
    await page.locator('#background-image-horizontal').waitFor({state: 'attached'});
}

// What is on the plane and what the next file would hold.
const state = (tab = page) => tab.evaluate(() => {
    const backgrounds = JSON.parse(JSON.stringify(main.buildSPJData(false).backgrounds)) || {};
    return {
        planes: main.scene.children.filter(child => child.name.startsWith('backgroundImagePlane')).map(plane => ({
            side: plane.name.endsWith('Vertical') ? 'vertical' : 'horizontal',
            picture: plane.material.map.image.src,
            width: +plane.geometry.parameters.width.toFixed(3),
            opacity: plane.material.opacity
        })),
        saved: ['horizontal', 'vertical'].filter(side => backgrounds[side]).map(side => ({side, picture: backgrounds[side]})),
        solids: main.sceneObjects.map(object => object.geometry.type),
        journal: main.projectJournalEntries.map(entry => entry.text),
        name: main.modelerSettings.projectName
    };
});

const settings = (scale, opacity, size) => ({maintainAspectRatio: true, anchor: 'top-left', opacity, scale, originalGridSize: {w: size, h: size}});
const pictures = (horizontal, vertical, imageSettings) => ({...plain, backgrounds: {horizontal, vertical, imageSettings}});
const first = () => pictures(red, red, {horizontal: settings(40, 90, 100), vertical: settings(40, 90, 100)});

test('a project brings its own backgrounds and its own name', {timeout: 60_000}, async t => {
    t.afterEach(release);
    const width = await page.evaluate(() => main.gridSize.w);
    const horizontal = {side: 'horizontal', picture: blue, width: 40, opacity: .2}, vertical = {...horizontal, side: 'vertical'};
    const small = settings(50, 20, 80);
    const files = {
        'no background': [plain, []],
        'the first format, a list of solids': [plain.objects, []],
        'pictures taken away by hand': [pictures(null, null, {horizontal: small, vertical: small}), []],
        'one picture, on the horizontal plane': [pictures(blue, null, {horizontal: small}), [horizontal]],
        'one picture, on the vertical plane': [pictures(null, blue, {vertical: small}), [vertical]],
        'a picture without settings': [pictures(blue), [{...horizontal, width, opacity: .5}]],
        'two pictures': [pictures(blue, blue, {horizontal: settings(100, 30, 60), vertical: small}), [{...horizontal, width: 60, opacity: .3}, vertical]]
    };
    for (const [name, [content, planes]] of Object.entries(files)) {
        await t.test(name, async () => {
            await open('Prima.spj', first());
            assert.deepEqual((await state()).planes.map(plane => plane.picture), [red, red], 'the open project has two pictures');
            await open('Piazza v1.2.SPJ', content);
            assert.deepEqual(await state(), {planes, saved: planes.map(({side, picture}) => ({side, picture})),
                solids: ['BoxGeometry'], journal: [], name: 'Piazza v1.2'});
            assert.ok(!JSON.stringify(await page.evaluate(() => main.buildSPJData(false))).includes(red), 'nothing of the project before');
        });
    }

    await t.test('the name is in its field and in the next file', async () => {
        assert.equal(await page.locator('input.prname:visible').first().inputValue(), 'Piazza v1.2');
        await page.evaluate(() => main.exportSPJ(false));
        await page.waitForFunction(() => files.length);
        assert.equal(await page.evaluate(() => files.pop().name), 'Piazza v1.2.spj');
    });

    await t.test('the background window does not show the picture of the project before', async () => {
        await open('Prima.spj', first());
        await page.evaluate(red => { main.imagePreviews = {horizontal: red, vertical: red}; }, red);
        await open('Piazza.spj', files['two pictures'][0]);
        await openBackgrounds();
        assert.ok(!(await page.locator('.modal-dialog').innerHTML()).includes(red.slice(-30)));
    });

    await t.test('a picture that arrives late does not come back', async () => {
        await page.evaluate(() => {
            const load = THREE.TextureLoader.prototype.load;
            window.arriving = [];
            THREE.TextureLoader.prototype.load = function(url, done, ...rest) {
                return load.call(this, url, texture => arriving.push(() => done(texture)), ...rest);
            };
            window.arrive = () => arriving.splice(0).reverse().forEach(done => done());
            window.restore = () => {
                THREE.TextureLoader.prototype.load = load;
                delete window.arriving;
            };
        });
        try {
            await open('Prima.spj', first());
            assert.equal(await page.evaluate(() => arriving.length), 2);
            await open('Vuoto.spj', plain);
            await page.evaluate(() => arrive());
            assert.deepEqual((await state()).planes, []);

            await open('Prima.spj', first());
            await startNew();
            await page.evaluate(() => arrive());
            assert.deepEqual((await state()).planes, []);

            // A larger plane asks for the same picture twice.
            await open('Prima.spj', first());
            await open('Grande.spj', {...files['one picture, on the horizontal plane'][0], gridSize: {w: width + 50, h: width + 50}});
            assert.equal(page.messages.splice(0).length, 1, 'a larger plane asks first');
            assert.ok(await page.evaluate(() => arriving.length) > 3);
            await page.evaluate(() => arrive());
            assert.deepEqual((await state()).planes, [horizontal]);
        } finally {
            await page.evaluate(() => restore());
        }
    });
    assert.deepEqual(page.errors, []);
});

test('a file that cannot be opened and a model that is added leave the project as it is', {timeout: 40_000}, async t => {
    t.afterEach(release);
    await open('Prima.spj', first());
    const held = await state();
    assert.equal(held.planes.length, 2);

    const damaged = structuredClone(plain);
    damaged.objects.push(structuredClone(plain.objects[0]));
    damaged.objects[1].object.matrix = null;
    const lost = structuredClone(plain), [{uuid}] = lost.objects[0].geometries;
    lost.objects[0].geometries = [{uuid, type: 'BooledGeometry', booled: true, mode: 'union'}];
    for (const [name, content] of Object.entries({'not a text': '{"objects": [', 'not a project': {name: 'x'},
        'a damaged solid': damaged, 'a union without its mesh': lost})) {
        await t.test(name, async () => {
            const history = await page.evaluateHandle(() => main.history);
            await choose('Rovinato.spj', content);
            await Promise.all([page.waitForEvent('dialog'), confirm().click()]);
            await page.waitForTimeout(200);
            assert.equal(page.messages.splice(0).length, 1);
            assert.deepEqual(await state(), held);
            assert.ok(await page.evaluate(history => history === main.history, history));
        });
    }

    await t.test('an STL', async () => {
        const corners = [[0, 0, 0], [10, 0, 0], [0, 10, 0], [0, 0, 10]];
        const stl = 'solid x\n' + [[0, 2, 1], [0, 1, 3], [1, 2, 3], [0, 3, 2]].map(face => 'facet normal 0 0 0\nouter loop\n' +
            face.map(corner => `vertex ${corners[corner].join(' ')}\n`).join('') + 'endloop\nendfacet\n').join('') + 'endsolid x\n';
        await page.evaluate(() => main.$apply(() => { main.addCylinder(); }));
        await choose('piramide.stl', stl);
        assert.equal(await notice().count(), 0, 'nothing is lost');
        assert.equal(await label(confirm()), 'Importa e chiudi');
        await confirm().click();
        await page.waitForFunction(() => main.sceneObjects.length === 3 && !main.importing);
        const {solids, ...rest} = await state(), {solids: cube, ...kept} = held;
        assert.deepEqual(rest, kept);
    });
    assert.deepEqual(page.errors, []);
});

test('a new project has nothing of the one before', {timeout: 40_000}, async t => {
    t.afterEach(release);
    await open('Prima.spj', first());
    const held = await state();
    assert.equal(held.planes.length, 2);

    await t.test('refused', async () => {
        await startNew('dismiss');
        await pictured();
        assert.deepEqual(await state(), held);
    });

    await t.test('accepted', async () => {
        await startNew();
        await pictured();
        assert.deepEqual(await state(), {planes: [], saved: [], solids: [], journal: [], name: ''});
        assert.ok(!JSON.stringify(await page.evaluate(() => main.buildSPJData(false))).includes(red), 'nothing in the next file');
        await openBackgrounds();
        assert.ok(!(await page.locator('.modal-dialog').innerHTML()).includes(red.slice(-30)), 'nothing in the background window');
    });
    assert.deepEqual(page.errors, []);
});

test('opening a project and starting a new one say when work is lost', {timeout: 90_000}, async t => {
    t.afterEach(release);
    const [plainly, losing, saving] = ['Importa e chiudi', 'Apri senza salvare', 'Salva ed esporta progetto'];
    const project = 'Questo progetto prenderà il posto di quello aperto, che ha modifiche non salvate in un file.';
    const draft = "Nel Diario c'è una bozza non salvata: andrà persa.";
    const [leaving, warning] = ['Vuoi abbandonare il progetto attuale e crearne uno nuovo?',
        'ATTENZIONE: creando un nuovo progetto perderai le modifiche non salvate. Vuoi creare veramente un nuovo progetto?'];
    // The window agrees in its sentences, in the name of its command and in the offer to save. A new project asks accordingly.
    const says = async sentences => {
        await choose('Altro.spj', plain);
        assert.deepEqual(await notice().locator('p').allInnerTexts(), sentences);
        assert.equal(await label(confirm()), sentences.length ? losing : plainly);
        assert.equal(await notice().getByRole('button').count(), sentences.includes(project) ? 1 : 0);
        await page.locator('.modal-footer [data-sch-i18n-text="import.cancel"]').click();
        await closed();
        assert.equal(await startNew('dismiss'), sentences.length ? warning : leaving);
    };
    const edit = action => page.evaluate(action => new Promise(resolve => {
        main.$apply(() => new Function(action)());
        setTimeout(resolve, 60);
    }), action);
    // The button of a solid also writes History, as the methods of the scene alone do not.
    const add = async () => {
        const index = await page.evaluate(() => main.history.actualState);
        await page.locator('[ng-addgeometry-on-click="cylinder"]:visible').first().click();
        await reaches(index + 1);
    };
    const reaches = index => page.waitForFunction(index => main.history.actualState === index, index);
    const step = async (keys, index) => {
        await page.keyboard.press(keys);
        await reaches(index);
    };

    const paint = async () => {
        await openBackgrounds();
        await page.locator('#background-image-horizontal').setInputFiles({name: 'sfondo.png', mimeType: 'image/png', buffer: Buffer.from(red.split(',')[1], 'base64')});
        await page.locator('.preview-container').first().waitFor();
        await page.locator('[data-sch-i18n-text="background.apply"]').click();
        await closed();
    };

    await t.test('silent on an empty plane', async () => {
        await open('Vuoto.spj', {...plain, objects: []});
        await add();
        await page.keyboard.press('Delete');
        await page.waitForFunction(() => !main.sceneObjects.length);
        page.messages.length = 0; // Deleting a solid asks first.
        await says([]);
    });

    await t.test('silent on a project just opened', async () => {
        // A worker makes the set square, and the settings receive the size of the plane with the picture.
        await edit('main.addText(); main.addSetSquare(); main.addRuler()');
        await page.waitForFunction(() => main.sceneObjects.length === 3);
        const solids = await page.evaluate(() => JSON.parse(JSON.stringify(main.buildSPJData(false).objects)));
        await open('Prima.spj', {...pictures(red, red), objects: solids});
        await page.waitForTimeout(1000);
        assert.equal((await state()).solids.length, 3);
        await says([]);
    });

    await t.test('an edit, undone and repeated', async () => {
        await open('Prima.spj', plain);
        await add();
        await says([project]);
        assert.equal((await state()).solids.length, 2, 'Cancel leaves the work alone');
        await step('Control+z', 0);
        await says([]);
        await step('Control+Shift+Z', 1);
        await says([project]);
    });

    await t.test('only a whole project in a file counts as saved', async () => {
        await edit('main.exportSPJ(true); main.saveToLocalStorage(false, true)');
        await says([project]);
        await edit('main.exportSPJ(false)');
        await says([]);
    });

    await t.test('a background and the Journal are work too', async () => {
        await paint();
        await says([project]);
        await edit('main.exportSPJ(false)');
        await says([]);

        await edit('Object.assign(main.journalDraft, {text: "Il ponte regge", authors: ["Ada"]})');
        await says([draft]);
        await edit('main.saveJournalEntry()');
        await page.waitForFunction(() => main.projectJournalEntries.length === 1 && !main.journalSaving);
        await says([project]);
        await edit('main.journalDraft.text = "Il ponte"');
        await says([project, draft]);
        await edit('main.journalDraft.text = ""');
    });

    await t.test('saving from the window, with the keyboard only', async () => {
        await page.evaluate(() => { files.length = 0; });
        await page.locator('[ng-click="importProject()"]:visible').first().click();
        await page.locator('.modal-body > [role="status"]').waitFor({state: 'attached'}); // There before its text.
        await page.locator('#importInput').setInputFiles({name: 'Altro.spj', mimeType: 'text/plain', buffer: Buffer.from(JSON.stringify(plain))});
        await notice().getByRole('button', {name: saving}).focus();
        await page.keyboard.press('Enter');
        await notice().waitFor({state: 'detached'});
        await page.waitForFunction(() => files.length === 1);
        const {name, text} = await page.evaluate(() => files[0]), saved = JSON.parse(text);
        assert.deepEqual([name, saved.objects.length, saved.backgrounds.horizontal, saved.journalEntries.length], ['Prima.spj', 2, red, 1]);

        // The button leaves with the notice, and the focus moves on to the next step.
        assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), plainly);
        await page.keyboard.press('Enter');
        await closed();
        await page.waitForFunction(() => main.modelerSettings.projectName === 'Altro' && !main.importingSPJ);
        const {planes, solids, journal} = await state();
        assert.deepEqual({planes, solids, journal}, {planes: [], solids: ['BoxGeometry'], journal: []});
        await says([]);
    });

    await t.test('opening without saving', async () => {
        await add();
        await open('Senza salvare.spj', plain);
        assert.equal((await state()).solids.length, 1);
        await says([]);
    });

    await t.test('an edit still open in Proprietà', async () => {
        await edit('main.selectedObjects = [main.sceneObjects[0]]; main.selectObjects()');
        await page.locator('button[data-tool="settings"]:visible').first().click();
        // The number arrives when the field is left, here to press the command.
        await page.locator('#pyramid-width-value-v1').fill('33');
        const question = await startNew('dismiss');
        const [width, step] = await page.evaluate(() => {
            const {geometry} = main.sceneObjects[0];
            geometry.computeBoundingBox();
            return [Math.round(geometry.boundingBox.max.x - geometry.boundingBox.min.x), main.history.actualState];
        });
        await page.locator('#mesh-properties-box .pyramid-inspector-v2-back').click();
        await reaches(1);
        assert.deepEqual({question, width, step}, {question: warning, width: 33, step: 0});
    });

    await t.test('a new project closes Proprietà and does not take its solid', async () => {
        await open('Cubo.spj', plain);
        await edit('main.sceneObjects[0].position.x = 60; main.selectedObjects = [main.sceneObjects[0]]; main.selectObjects()');
        await page.locator('button[data-tool="settings"]:visible').first().click();
        await page.locator('#pyramid-width-value-v1').fill('33');
        await startNew();
        const now = () => page.evaluate(() => ({solids: main.sceneObjects.length, selected: main.selectedObjects.length,
            tool: main.activeContextualTool, solid: main.settingsObject, steps: main.history.states.length,
            open: !!document.querySelector('#mesh-properties-box.open')}));
        const empty = {solids: 0, selected: 0, tool: '', solid: null, steps: 1, open: false};
        await page.waitForFunction(() => main.history.states.length === 1);
        assert.deepEqual(await now(), empty);
        await says([]);
        // The camera leaves the solid of the panel for the place where every new project starts.
        await page.waitForFunction(() => main.camera.position.distanceTo(new THREE.Vector3(0, 200, 400)) < .01 &&
            main.orbit.center.length() < .01, null, {timeout: 4000});
        await add();
        assert.deepEqual(await now(), {...empty, solids: 1, selected: 1, steps: 2});
    });

    await t.test('a new project is in no file, even when its picture is', async () => {
        await paint();
        await edit('main.exportSPJ(false)');
        await startNew();
        await says([]);
        await paint();
        await says([project]);
    });

    await t.test('looking at Proprietà alone does not put a saved project at risk', async () => {
        await open('Cubo.spj', plain);
        await edit('main.selectedObjects = [main.sceneObjects[0]]; main.selectObjects()');
        await page.locator('button[data-tool="settings"]:visible').first().click();
        await page.locator('#pyramid-width-value-v1').waitFor();
        const question = await startNew('dismiss');
        await page.locator('#mesh-properties-box .pyramid-inspector-v2-back').click();
        assert.equal(question, leaving);
        await says([]);
    });

    await t.test('deleting the last saved solid counts until Undo or a full save', async () => {
        await open('Cubo.spj', plain);
        await edit('main.selectedObjects = [main.sceneObjects[0]]; main.selectObjects()');
        await page.keyboard.press('Delete');
        await page.waitForFunction(() => !main.sceneObjects.length);
        page.messages.length = 0;
        await reaches(1);
        await says([project]);
        await step('Control+z', 0);
        await says([]);
        await step('Control+Shift+Z', 1);
        await says([project]);
        await edit('main.exportSPJ(false)');
        await says([]);
    });

    await t.test('changing only the workplane dimensions calls for a new save', async () => {
        await open('Cubo.spj', plain);
        await page.locator('[ng-click="openPreferencesModal()"]:visible').first().click();
        await page.locator('#preferences-workspace-preset').selectOption('2');
        await page.locator('[data-sch-i18n-text="preferences.save"]:visible').click();
        await closed();
        const grid = await page.evaluate(() => main.buildSPJData(false).gridSize);
        assert.notDeepEqual(grid, plain.gridSize);
        await says([project]);
        await edit('main.exportSPJ(false)');
        await says([]);
    });

    await t.test('accepting a larger workplane on open sets the baseline, including height', async () => {
        const gridSize = {w: 350, h: 320};
        await open('Grande.spj', {...plain, gridSize, maxPlaneHeight: 380});
        assert.equal(page.messages.length, 1, 'accepted the workplane adjustment');
        page.messages.pop();
        assert.deepEqual(await page.evaluate(() => main.buildSPJData(false).gridSize), gridSize);
        assert.equal(await page.evaluate(() => main.maxPlaneHeight), 380);
        await says([]);
        await edit('main.maxPlaneHeight = 390');
        await says([project]);
        await edit('main.maxPlaneHeight = 380');
        await says([]);
    });
    assert.deepEqual(page.messages, [], 'no other question');
    assert.deepEqual(page.errors, []);
});

test('every solid comes back as it was', {timeout: 60_000}, async t => {
    t.afterEach(release);
    await startNew();
    // Where the handles would not leave them, as a program, a mirror or a larger workplane can: below the ground, beyond
    // the edge, above the top, larger than the plane. A union is selected twice while it loads.
    const content = await page.evaluate(async () => {
        const place = (add, x, y, z) => main.$apply(() => {
            add();
            main.deselectAll();
            main.sceneObjects.at(-1).position.set(x, y, z);
        });
        const change = (turn, height) => main.$apply(() => {
            main.selectedObjects = main.sceneObjects.slice(-1);
            main.selectObjects();
            main.selectionGroup.rotation.y = turn;
            main.selectionGroup.scale.y = height;
            main.selectionGroup.updateMatrixWorld(true);
            main.deselectAll();
        });
        place(() => main.addCube(), -60, 4, 0);
        place(() => main.addCone(), 20, -3, 0);
        place(() => main.addText(), 60, -1, 40);
        place(() => main.addCylinder(), 170, 10, 0);
        place(() => main.addSphere(), 0, 400, 60);
        place(() => main.addObject(new THREE.Mesh(new THREE.BoxGeometry(400, 10, 300), new THREE.MeshLambertMaterial({color: 0xe74c3c}))), 3, 5, -4);
        // A plate from a program, turned and made twice as tall. Its file keeps the corners and the turns they already have.
        place(() => main.addObject(new THREE.Mesh(new THREE.BlocklyGeometry(new THREE.BoxGeometry(40, 10, 20),
            {center_on_plane: true, blocks: '<xml></xml>'}), new THREE.MeshPhongMaterial({color: 0xe74c3c}))), 60, 10, -60);
        change(Math.PI / 6, 2);
        // Turned and turned again by the same angle, made twice as tall and twice again: each change counts.
        place(() => main.addCube(), 100, 10, -60);
        [[Math.PI / 6, 1], [Math.PI / 6, 1], [0, 2], [0, 2]].forEach(([turn, height]) => change(turn, height));
        place(() => main.addCube(), -60, 10, -60);
        place(() => main.addCylinder(), -52, 10, -60);
        main.$apply(() => {
            main.selectedObjects = main.sceneObjects.slice(-2);
            main.selectObjects();
            main.boolObjects('union');
        });
        const union = () => main.sceneObjects.find(object => object.geometry.type === 'BooledGeometry');
        while (!union() || main.booling) await new Promise(resolve => setTimeout(resolve, 20));
        main.$apply(() => {
            main.deselectAll();
            union().position.y -= 13;
            main.initHistory(undefined, undefined, {commitImmediately: true});
        });
        return JSON.parse(JSON.stringify(main.buildSPJData(false)));
    });
    const where = (tab = page) => tab.evaluate(() => main.sceneObjects.filter(object => !main.isChildOfBooled(object)).map(object => {
        object.updateMatrixWorld(true);
        const {min, max} = new THREE.Box3().setFromObject(object);
        return object.geometry.type + ' ' + [...min.toArray(), ...max.toArray()].map(value => value.toFixed(2)).join(' ');
    }).sort());
    const before = await where();
    assert.equal(before.length, 9);

    await t.test('after Undo and Redo', async () => {
        const step = await page.evaluate(() => main.history.actualState);
        for (const [command, reached] of [['[ng-addgeometry-on-click="cylinder"]', step + 1], ['.undo-icon', step], ['.redo-icon', step + 1]]) {
            await page.locator(command + ':visible').first().click();
            await page.waitForFunction(reached => main.history.actualState === reached, reached);
            assert.deepEqual((await where()).filter(solid => before.includes(solid)), before, command);
        }
    });

    // The mesh of a union is written in a long form and in a compact one. A later version may leave out the first:
    // here every solid comes back both ways.
    const compact = structuredClone(content.objects), twice = before.flatMap(solid => [solid, solid]);
    assert.ok(JSON.stringify(compact).includes('customGeometryAttributes'));
    compact.forEach(({geometries, object}) => {
        object.uuid += '-2';
        geometries.forEach(geometry => { delete geometry.customGeometryAttributes; });
    });
    content.objects.push(...compact);

    await t.test('when its file is opened', async () => {
        await open('Ponte.spj', content);
        assert.deepEqual(await where(), twice);
    });

    await t.test('when the browser gives the work back', async () => {
        const {gridSize, maxPlaneHeight, objects} = content;
        const modelerSettings = await page.evaluate(() => JSON.parse(JSON.stringify(main.modelerSettings)));
        const tab = await boot({stored: {scholasticad_autosave: JSON.stringify({objects, backgrounds: null, journalEntries: [],
            timestamp: Date.now(), appState: {gridSize, maxPlaneHeight, meshesIndex: 20, replicas: {}, modelerSettings}})}});
        await tab.waitForFunction(() => main.sceneObjects.length);
        assert.deepEqual(await where(tab), twice);
        assert.deepEqual(tab.errors, []);
        await tab.close();
    });
    assert.deepEqual(page.errors, []);
});

test('the automatic saving stays as the person set it', {timeout: 60_000}, async t => {
    t.afterEach(release);
    // What the window of the preferences shows, and what the CAD does once it is confirmed with or without a change.
    const confirmed = async (tab, change) => {
        await tab.locator('[ng-click="openPreferencesModal()"]:visible').first().click();
        const box = tab.locator('#preferences-autosave'), every = tab.locator('#preferences-autosave-interval');
        await every.waitFor();
        const shown = [await box.isChecked(), Number(await every.inputValue())];
        await change?.(box, every);
        await tab.locator('[data-sch-i18n-text="preferences.save"]:visible').click();
        await tab.locator('.modal-dialog').waitFor({state: 'detached'});
        return {shown, saving: await tab.evaluate(() => main.autoSaveEnabled && !!main.autoSaveTimer && main.autoSaveInterval / 1000)};
    };

    await t.test('after a new project', async () => {
        await startNew();
        assert.deepEqual(await confirmed(page), {shown: [true, 30], saving: 30});
        await confirmed(page, (box, every) => every.fill('75'));
        await startNew();
        assert.deepEqual(await confirmed(page), {shown: [true, 75], saving: 75});
        await confirmed(page, box => box.uncheck());
        await startNew();
        assert.deepEqual(await confirmed(page), {shown: [false, 75], saving: false});
        await confirmed(page, async (box, every) => { await box.check(); await every.fill('30'); });
    });

    // Up to 2.6.1 a new project marked it as off in the copy of the work, without the interval that the window always adds.
    for (const [name, saved, shown] of [
        ['with a copy left by an earlier version after a new project', {autosave: false}, [true, 30]],
        ['with a copy left by who had switched it off', {autosave: false, autoSaveInterval: 45}, [false, 45]]
    ]) {
        await t.test(name, async () => {
            const {gridSize, maxPlaneHeight, objects} = plain;
            const tab = await boot({stored: {scholasticad_autosave: JSON.stringify({objects, backgrounds: null, journalEntries: [],
                timestamp: Date.now(), appState: {gridSize, maxPlaneHeight, meshesIndex: 1, replicas: {},
                    modelerSettings: {...await page.evaluate(() => JSON.parse(JSON.stringify(main.modelerSettings))),
                        autoSaveInterval: undefined, ...saved}}})}});
            await tab.waitForFunction(() => main.sceneObjects.length === 1);
            assert.equal(tab.messages.length, 1, 'asks before restoring');
            assert.deepEqual(await confirmed(tab), {shown, saving: shown[0] && shown[1]});
            assert.deepEqual(tab.errors, []);
            await tab.close();
        });
    }
    assert.deepEqual(page.messages, []);
    assert.deepEqual(page.errors, []);
});

test('the project opened at startup has its background too', {timeout: 40_000}, async () => {
    const content = JSON.stringify(pictures(blue, null, {horizontal: settings(50, 20, 80)}));
    const page = await boot({served: {'/progetti/Piazza.spj': content}, stored: {openInSugracad: '/progetti/Piazza.spj'}});
    await page.waitForFunction(() => main.modelerSettings.projectName === 'Piazza' && !main.importingSPJ);
    await pictured(page);
    assert.deepEqual(await state(page), {planes: [{side: 'horizontal', picture: blue, width: 40, opacity: .2}],
        saved: [{side: 'horizontal', picture: blue}], solids: ['BoxGeometry'], journal: [], name: 'Piazza'});
    assert.deepEqual(page.errors, []);
    await page.close();
});

// Where the camera is and what it looks at.
const view = () => page.evaluate(() => [main.camera.position, main.orbit.center]
    .map(point => point.toArray().map(value => Math.round(value) + 0)));

test('the view arrives whatever is done on the way', {timeout: 60_000}, async t => {
    t.afterEach(async () => {
        await release();
        // Nor its movement.
        await page.evaluate(() => { TWEEN.getAll().slice().forEach(tween => tween.stop()); main.stopAnimation(); });
    });
    const settings = page.locator('button[data-tool="settings"]:visible').first();
    const back = page.locator('#mesh-properties-box .pyramid-inspector-v2-back');
    const empty = await page.locator('#draw-area canvas').first().evaluate(canvas => {
        const {x, y, width, height} = canvas.getBoundingClientRect();
        return [x + width * .84, y + height * .76];
    });
    await open('Cubo.spj', plain);
    // A solid away from the middle: Proprietà moves the centre of the view too.
    await page.evaluate(() => { main.sceneObjects[0].position.x = 60; });
    await page.waitForTimeout(1100); // After a second the window of the files gives the mouse back to the scene.
    // The movements follow the clock of the test: a slow computer cannot end one before the next gesture.
    await page.evaluate(() => {
        let now = performance.now();
        performance.now = () => now;
        window.pass = async ms => {
            for (const end = now + ms; now < end;) {
                now += 50;
                await new Promise(requestAnimationFrame);
            }
        };
    });
    t.after(() => page.evaluate(() => { delete performance.now; }));
    const pass = ms => page.evaluate(ms => pass(ms), ms);
    // From a view chosen by the person to Proprietà.
    const chosen = [[90, 160, 210], [0, 0, 0]];
    const start = async () => {
        await page.evaluate(([camera, center]) => main.$apply(() => {
            main.camera.position.set(...camera);
            main.orbit.center.set(...center);
            main.deselectAll();
            main.selectedObjects = [main.sceneObjects[0]];
            main.selectObjects();
            main.render();
        }), chosen);
        await settings.click();
    };
    // The camera waits 650 ms and travels for 800.
    const halfway = async () => {
        await pass(1000);
        const [, [x]] = await view();
        assert.ok(x > 5 && x < 55, `${x} is not halfway`);
    };

    await t.test('a click on the scene', async () => {
        await start();
        await pass(2000);
        await back.click();
        await halfway();
        await page.mouse.click(...empty);
        await pass(1000);
        assert.deepEqual(await view(), chosen);
    });

    await t.test('Proprietà closed before the view has reached the solid', async () => {
        await start();
        await halfway();
        await back.click();
        await pass(2000);
        assert.deepEqual(await view(), chosen);
    });

    await t.test('Proprietà opened again on the way back', async () => {
        await start();
        await pass(2000);
        await back.click();
        await halfway();
        await settings.click();
        await pass(2000);
        await back.click();
        await pass(2000);
        assert.deepEqual(await view(), chosen);
    });

    await t.test('the view turned by hand', async () => {
        await start();
        await pass(2000);
        await back.click();
        await halfway();
        await page.mouse.move(...empty);
        await page.mouse.down();
        await page.mouse.move(empty[0] + 80, empty[1] - 30, {steps: 4});
        await page.mouse.up();
        const [camera, center] = await view();
        assert.deepEqual(center, chosen[1]);
        assert.ok(Math.abs(Math.hypot(...camera) - Math.hypot(...chosen[0])) < 2, 'turned from where the view was going');
        assert.notDeepEqual(camera, chosen[0]);
        await page.mouse.click(...empty);
        await pass(2000);
        assert.deepEqual(await view(), [camera, center], 'the hand has the last word');
    });

    await t.test('a new project', async () => {
        await start();
        await halfway();
        await startNew();
        await pass(2000);
        assert.deepEqual(await view(), [[0, 200, 400], [0, 0, 0]]);
    });
    assert.deepEqual(page.errors, []);
});

test('a project on a larger plane is seen whole', {timeout: 60_000}, async t => {
    t.afterEach(release);
    const on = (w, h, maxPlaneHeight) => JSON.stringify({...plain, gridSize: {w, h}, maxPlaneHeight});
    // How far from the middle of the screen the corners of the plane fall: 1 is the edge.
    const reach = (tab = page) => tab.evaluate(() => {
        const {w, h} = main.gridSize;
        main.camera.updateMatrixWorld();
        return Math.max(...[[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, z]) => {
            const corner = new THREE.Vector3(x / 2, 0, z / 2).project(main.camera);
            return corner.z < 1 ? Math.max(Math.abs(corner.x), Math.abs(corner.y)) : Infinity;
        }));
    });
    const whole = async tab => {
        const edge = await reach(tab);
        assert.ok(edge > .6 && edge <= 1, `the farthest corner is at ${edge}`);
    };
    const home = async () => {
        await page.locator('[ng-click="goHome();"]:visible').first().click();
        await page.waitForFunction(() => !TWEEN.getAll().length);
    };
    const near = () => page.evaluate(() => {
        main.camera.position.set(0, 60, 90);
        main.updateMainCameraProjection();
        main.render();
    });
    const small = () => page.evaluate(() => main.$apply(() => {
        main.modelerSettings.selected_preset = main.presets.find(({x}) => x === 200);
    }));
    const asked = () => assert.equal(page.messages.splice(0).length, 1, 'a larger plane asks first');

    for (const [projection, side] of [['perspective', 800], ['orthographic', 1000]]) {
        await t.test(`${projection}, on opening and with Home`, async () => {
            await page.evaluate(projection => main.setCameraProjection(projection), projection);
            await open('Grande.spj', on(side, side + 50, 350));
            asked();
            await whole();
            await near();
            assert.ok(await reach() > 1);
            await home();
            await whole();
        });
    }

    await t.test('the view stays where it is on the same plane, and on one refused', async () => {
        await page.evaluate(() => {
            main.setCameraProjection('perspective');
            main.camera.position.set(120, 300, 500);
            main.render();
        });
        const before = await view();
        await open('Più alto.spj', on(1000, 1050, 490));
        asked();
        assert.deepEqual(await view(), before);
        page.answer = 'dismiss';
        await open('Più largo.spj', on(1200, 1200, 490)).finally(() => { page.answer = 'accept'; });
        asked();
        assert.deepEqual(await view(), before);
    });

    await t.test('Home does not come closer on a small plane', async () => {
        await small();
        await home();
        assert.deepEqual(await view(), [[0, 200, 225], [0, 0, 0]]);
    });

    await t.test('from a small plane to the usual one', async () => {
        await small();
        await near();
        await open('Cubo.spj', on(250, 250, 250));
        asked();
        await whole();
    });

    await t.test('at startup', async () => {
        const tab = await boot({served: {'/progetti/Grande.spj': on(760, 850, 350)}, stored: {openInSugracad: '/progetti/Grande.spj'}});
        await tab.waitForFunction(() => main.modelerSettings.projectName === 'Grande' && !main.importingSPJ && main.gridSize.w === 760);
        await whole(tab);
        assert.deepEqual(tab.errors, []);
        await tab.close();
    });
    assert.deepEqual(page.errors, []);
});

test('all languages have the notice', () => {
    const folder = path.join(root, 'js/i18n/locales/catalogs'), seen = new Set();
    const files = fs.readdirSync(folder).filter(file => file.endsWith('.js'));
    assert.equal(files.length, 11);
    for (const file of files) {
        const catalog = fs.readFileSync(path.join(folder, file), 'utf8');
        for (const key of ['import.unsaved', 'import.unsavedDraft', 'import.openWithoutSaving']) {
            const text = catalog.match(new RegExp(`"${key}": "((?:[^"\\\\]|\\\\.)+)"`))?.[1];
            assert.ok(text, `${file}: ${key}`);
            assert.ok(!seen.has(text), `${file}: ${key} is not translated`);
            seen.add(text);
        }
    }
});
