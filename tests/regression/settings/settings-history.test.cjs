'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';

async function boot(browser) {
    const html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    const page = await browser.newPage({viewport: {width: 1200, height: 800}, locale: 'it-IT'});
    page.setDefaultTimeout(10_000);
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') {
            return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        }
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
            return route.fulfill({status: 404});
        }
        return route.fulfill({path: file});
    });
    await page.goto(host + '/index.php', {timeout: 40_000});
    await page.waitForFunction(() => {
        window.main = window.angular?.element(document.getElementById('main')).scope();
        const canvas = main?.renderer?.domElement;
        if (!canvas || !main.transformer || !main.history || !main.loadedFonts?.['lato-regular']) return false;
        const {x, y, width, height} = canvas.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2) === canvas;
    });
    // The panel is in its place at once. To reach a field still on its way in, the browser would scroll the whole page,
    // and the solids would no longer be where the next case measures them.
    await page.addStyleTag({content: '#mesh-properties-box {transition: none !important}'});
    await page.evaluate(async () => {
        const {createObject} = await import('/js/helpers/srelief-cad.mjs');
        // Nobody looks at the scene here. Without drawing it, or moving the camera, everything is quicker.
        main.renderer.render = (scene, camera) => {
            scene.updateMatrixWorld();
            camera.updateMatrixWorld();
        };
        main.startAnimation = () => {};
        // The handles bring a solid larger than the workplane to its edge. Here there is room for every solid.
        main.gridSize = {w: 3000, h: 3000};
        const add = name => () => main['add' + name]();
        const put = (geometry, y) => {
            const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({color: 0xe74c3c}));
            mesh.position.set(3, y, -4);
            main.addObject(mesh);
        };
        // Only vertices and faces, without a recipe.
        const final = Type => {
            const geometry = new Type(), box = new THREE.BoxGeometry(12.3, 7.8, 9.1);
            geometry.vertices = box.vertices;
            geometry.faces = box.faces;
            geometry.computeFaceNormals();
            return geometry;
        };
        window.solids = {
            cube: add('Cube'), cylinder: add('Cylinder'), prism: add('Prismapoligonale'), cone: add('Cone'),
            sphere: add('Sphere'), pyramid: add('Pyramid'), hemisphere: add('Halfsphere'), tube: add('Tubesegment'),
            torus: add('Torus'), roof: add('Roof'), 'rounded roof': add('Roundedroof'), star: add('Star'),
            heart: add('Heart'), logo: add('ScholafabraLogo'), text: add('Text'), ruler: add('Ruler'),
            'set square': add('SetSquare'),
            // No longer in the sidebar, they still come from older projects.
            tetrahedron: add('Tetrahedron'), octahedron: add('Octahedron'),
            dodecahedron: add('Dodecahedron'), icosahedron: add('Icosahedron'),
            'imported solid': () => main.doImportSTL(final(THREE.ImportedGeometry)),
            'hammered solid': () => put(final(THREE.HammeredGeometry), 3.9),
            'solid without a recipe': () => put(final(THREE.Geometry), 3.9),
            'code solid': () => put(new THREE.BlocklyGeometry(final(THREE.Geometry), {geometryId: 1,
                geometryColor: '#ff0000', geometryName: 'x', blocks: '<xml></xml>', visibility: 0,
                center_on_plane: true}), 3.9),
            union: () => {
                const cube = main.addCube(), cylinder = main.addCylinder();
                cube.position.set(30, 10, 0);
                cylinder.position.set(41.3, 10, 0);
                main.selectedObjects = [cube, cylinder];
                main.selectObjects();
                main.boolObjects('union');
            },
            lathe: () => {
                const geometry = new THREE.LatheGeometry([[0, 0], [5, 0], [8, 12], [5, 20], [0, 20]]
                    .map(point => new THREE.Vector2(...point)), 17);
                geometry.scale(-1, 1, 1);
                geometry.slicesSources = JSON.stringify([{data: {role: 'line'},
                    attrs: {path: [['M', 0, 0], ['L', 5, 20]]}}]);
                put(geometry, 12);
            },
            arch: () => put(new THREE.ArchGeometry(1, 'round', 50, null, 8, 12), 20),
            line: () => put(new THREE.LineSolidGeometry({version: 1, plane: 'XY', a: [0, 0], b: [30, 10],
                width: 4, height: 6, elevation: 0}), 5),
            relief: () => main.addObject(createObject(THREE, {provenance: {source: 'sample', view: 'global'},
                mesh: {w: 4, h: 3, width: 40, depth: 30, base: 2, relief: 5,
                    map: Float32Array.from({length: 12}, (_, i) => i / 11)}})),
            // Beyond what their fields accept: more sides, a larger size.
            'cylinder of 120 sides': () => put(new THREE.CylinderGeometry(10, 10, 20, 120), 10),
            'heart of size 300': () => put(new THREE.HeartGeometry(300, 10, 10, false, 0, 0, 0, 1), 5)
        };
        // History may change the order of the keys of a recipe.
        const rounded = (key, value) => typeof value === 'number' ? +value.toFixed(6) || 0 :
            value?.constructor === Object ? Object.fromEntries(Object.entries(value).sort()) : value;
        // The solid as anyone can see or measure it, and the recipe it will be saved with.
        window.read = name => {
            const mesh = main.scene.getObjectByName(name), {geometry, material} = mesh;
            mesh.updateMatrixWorld(true);
            return {
                shape: JSON.stringify([geometry.faces.length, geometry.vertices.map(vertex =>
                    vertex.clone().applyMatrix4(mesh.matrixWorld))], rounded),
                recipe: JSON.stringify([geometry.textParams || geometry.parameters, mesh.userData,
                    mesh.transformations], rounded),
                look: [material.color.getHexString(), material.opacity].join()
            };
        };
        window.steps = () => ({step: main.history.actualState, steps: main.history.states.length, unsaved: main.notSaved});
        window.pause = time => new Promise(resolve => setTimeout(resolve, time));
        window.until = async check => {
            for (const end = Date.now() + 10_000; !check(); await pause(5)) {
                if (Date.now() > end) throw new Error('Still waiting for ' + check);
            }
        };
        window.select = name => {
            main.deselectAll();
            main.selectedObjects = [main.scene.getObjectByName(name)];
            main.selectObjects();
        };
        // The form is filled after a tenth of a second, then its fields settle.
        window.shown = async name => {
            const panel = angular.element(document.getElementById('mesh-properties-box')).scope();
            await until(() => panel.actualObject?.name === name && panel.meshProperties.type);
            await pause(20);
        };
        window.openSettings = async name => {
            main.$apply(() => select(name));
            [...document.querySelectorAll('button[data-tool="settings"]')].find(button => button.offsetParent).click();
            await shown(name);
        };
        // An edit has its step shortly after the panel is closed.
        window.closeSettings = async () => {
            (document.querySelector('#mesh-properties-box .pyramid-inspector-v2-back') ||
                [...document.querySelectorAll('button[data-tool="settings"]')].find(button => button.offsetParent)).click();
            await pause(20);
            main.$apply(() => main.deselectAll());
        };
        // The scene as it is becomes the first step of History, already saved.
        window.start = () => {
            main.deselectAll();
            main.history = {states: [], actualState: -1};
            main.initHistory(true, undefined, {commitImmediately: true});
            main.notSaved = false;
        };
        // Everything in the scene, and whether the panel works on one of those solids or on something else.
        window.scene = () => {
            const panel = angular.element(document.getElementById('mesh-properties-box')).scope();
            const open = main.activeContextualTool === 'settings';
            return {
                solids: main.sceneObjects.filter(object => !main.isChildOfBooled(object)).map(object => object.name).sort(),
                panel: !open ? null : panel.actualObject === main.settingsObject &&
                    main.sceneObjects.includes(panel.actualObject) ? panel.actualObject.name : 'a solid out of the scene'
            };
        };
        window.scale = (name, factors) => main.$apply(() => {
            select(name);
            main.selectionGroup.scale.set(...factors);
            main.selectionGroup.updateMatrixWorld(true);
            main.deselectAll();
        });
    });
    page.errors = [];
    page.on('pageerror', error => page.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') page.errors.push(message.text()); });
    return page;
}

// The solids given become the whole scene, at the first step of History.
function create(page, names) {
    return page.evaluate(async names => {
        // A failed test does not leave its panel to the next one.
        if (main.activeContextualTool) await closeSettings();
        main.$apply(() => {
            main.deselectAll();
            [...main.sceneObjects].forEach(object => main.deleteObject(object));
            main.orbit.center.set(0, 0, 0);
        });
        const created = {};
        for (const name of names) {
            const others = new Set(main.sceneObjects);
            main.$apply(() => { solids[name](); });
            await until(() => {
                const mesh = main.sceneObjects.find(object => !others.has(object) && !main.isChildOfBooled(object));
                created[name] = mesh?.name;
                return mesh?.geometry.vertices.length && !main.booling &&
                    (name !== 'union' || mesh.geometry.type === 'BooledGeometry');
            });
        }
        await pause(40);
        main.$apply(start);
        return created;
    }, names);
}

const open = (page, solid) => page.evaluate(solid => openSettings(solid), solid);
const close = page => page.evaluate(() => closeSettings());
const read = (page, solid) => page.evaluate(solid => read(solid), solid);
const steps = page => page.evaluate(() => steps());

// Opens and closes the panel of every solid, or clicks them in turn with the panel open. Tells what that has changed.
function look(page, created, inTurn) {
    return page.evaluate(async ([created, inTurn]) => {
        const changed = {}, solids = Object.entries(created);
        const before = {}, note = name => { before[name] = {...read(created[name]), ...steps()}; };
        const compare = name => {
            const after = {...read(created[name]), ...steps()};
            const keys = Object.keys(after).filter(key => before[name][key] !== after[key]);
            if (keys.length) changed[name] = keys.join(', ');
        };
        if (inTurn) solids.forEach(([name]) => note(name));
        for (const [name, solid] of solids) {
            if (!inTurn) note(name);
            if (!inTurn || main.activeContextualTool !== 'settings') await openSettings(solid);
            else {
                // What a click on the solid does.
                main.$root.$broadcast('pointToMesh', {mesh: solid});
                await shown(solid);
            }
            if (inTurn) continue;
            await closeSettings();
            compare(name);
        }
        if (inTurn) {
            await closeSettings();
            solids.forEach(([name]) => compare(name));
        }
        return changed;
    }, [created, inTurn]);
}

// Writes in a field with real keys, after opening the part of the panel that holds it.
async function write(page, field, text) {
    const panel = page.locator('#mesh-properties-box');
    const groups = panel.locator(`details:not([open]):has(${field}) > summary, a.collapsed[href="#position"]`);
    while (await groups.count()) await groups.first().click();
    await panel.locator(field).first().focus();
    await page.keyboard.press('Control+A');
    await page.keyboard.type(text);
    await page.keyboard.press('Tab');
}

// The commands of the bar, with the panel open. Undo is off at the first step: there the keys do the same.
async function recoverInPanel(page, command, step) {
    const icon = page.locator(`.${command}-icon`), solids = await page.evaluateHandle(() => main.sceneObjects);
    if (await icon.evaluate(icon => icon.classList.contains('disabled'))) {
        await page.evaluate(() => document.activeElement.blur());
        await page.keyboard.press(command === 'undo' ? 'Control+z' : 'Control+Shift+Z');
    } else await icon.click();
    // The step may be the same as before the open edit: the solids are not.
    await page.waitForFunction(([solids, step]) => main.sceneObjects !== solids && main.history.actualState === step, [solids, step]);
    await page.evaluate(() => main.settingsObject ? shown(main.settingsObject.name) : pause(20));
}
const scene = page => page.evaluate(() => scene());

async function recover(page, keys, step) {
    await page.keyboard.press(keys);
    await page.waitForFunction(step => main.history.actualState === step, step);
    await page.evaluate(() => pause(10));
}

test('Settings and History in Chrome', {concurrency: 2}, async t => {
    const browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    t.after(() => browser.close());
    const [page, second] = await Promise.all([boot(browser), boot(browser)]);
    const names = await page.evaluate(() => Object.keys(solids));
    const x = 'input[type=number][ng-model="meshProperties.position.x"]';

    const edits = [
        ['hemisphere', '#sphere-radius-v2', '14'], ['tube', '#tube-outer-radius-v2', '14'],
        ['torus', '#torus-tube-v2', '4'], ['roof', '#pyramid-height-value-v1', '27'],
        ['rounded roof', '#pyramid-width-value-v1', '26'], ['star', '#star-peaks-v2', '7'],
        ['octahedron', 'input[type=number][ng-model="::meshProperties.parameters.detail"]', '1'],
        ['imported solid', x, '20'], ['hammered solid', x, '20'], ['solid without a recipe', x, '20'],
        ['code solid', x, '20'], ['cube', '#pyramid-width-value-v1', '33'], ['text', '#text-size-v2', '14'],
        ['union', x, '20'], ['lathe', x, '20'], ['relief', x, '20'],
        // A worker rebuilds it, with a step for every key.
        ['set square', x, '7']
    ];

    // Half of the work on a page of its own, at the same time.
    const looks = (async page => {
        for (const [title, prepare] of [
            ['looking at a solid changes neither the solid nor History, and keeps Redo', () => {}],
            ['nor when the solid has been scaled down', created => {
                // Rulers and set squares keep their real scale.
                for (const [name, solid] of Object.entries(created)) {
                    if (!/ruler|square/.test(name)) scale(solid, [0.173, 0.137, 0.219]);
                }
            }]
        ]) {
            await t.test(title, async () => {
                const created = await create(page, names);
                await page.evaluate(prepare, created);
                // One more step, taken back: Redo is there to be lost.
                const next = await page.evaluate(solid => {
                    start();
                    main.sceneObjects.forEach(object => { if (!main.isChildOfBooled(object)) object.position.x += 1; });
                    main.initHistory(true, undefined, {commitImmediately: true});
                    return read(solid);
                }, created.cube);
                await recover(page, 'Control+z', 0);
                assert.deepEqual(await look(page, created), {}, 'one at a time');
                assert.deepEqual(await look(page, created, true), {}, 'one after the other');
                assert.deepEqual(await steps(page), {step: 0, steps: 2, unsaved: false});
                await recover(page, 'Control+Shift+Z', 1);
                assert.deepEqual(await read(page, created.cube), next);
            });
        }

        await t.test('the other solids too are the same with the panel open or closed', async () => {
            const wrong = {};
            for (const name of names.filter(name => !edits.some(([edited]) => edited === name))) {
                const {[name]: solid} = await create(page, [name]);
                const told = await page.evaluate(async solid => {
                    const now = () => JSON.stringify([read(solid), scene().solids, steps()]);
                    const recover = async command => {
                        const solids = main.sceneObjects;
                        document.querySelector(`.${command}-icon`).click();
                        await until(() => main.sceneObjects !== solids);
                        if (main.settingsObject) await shown(solid);
                        return now();
                    };
                    main.$apply(() => {
                        main.scene.getObjectByName(solid).position.x += 5;
                        main.initHistory(true, undefined, {commitImmediately: true});
                    });
                    const undone = await recover('undo'), redone = await recover('redo');
                    await openSettings(solid);
                    const told = [];
                    if (await recover('undo') !== undone || scene().panel !== solid) told.push('Undo');
                    if (await recover('redo') !== redone || scene().panel !== solid) told.push('Redo');
                    await closeSettings();
                    if (now() !== redone || scene().panel) told.push('closing');
                    return told;
                }, solid);
                if (told.length) wrong[name] = told;
            }
            assert.deepEqual(wrong, {});
        });
        assert.deepEqual(page.errors, []);
    })(second);

    for (const [name, field, text] of edits) {
        await t.test(`an edit of the ${name} has one step, with its Undo and Redo`, async () => {
            const {[name]: solid} = await create(page, [name]);
            const before = await read(page, solid);
            await open(page, solid);
            await write(page, field, text);
            if (name === 'set square') await page.waitForFunction(() => main.history.actualState === 1);
            await close(page);
            const after = await read(page, solid);
            assert.notDeepEqual(after, before);
            assert.deepEqual(await steps(page), {step: 1, steps: 2, unsaved: true});
            await recover(page, 'Control+z', 0);
            assert.deepEqual(await read(page, solid), before, 'Undo');
            assert.deepEqual(await look(page, {[name]: solid}), {}, 'a look after Undo');
            await recover(page, 'Control+Shift+Z', 1);
            assert.deepEqual(await read(page, solid), after, 'Redo');

            // The same edit, taken back and repeated before the panel is closed.
            await recover(page, 'Control+z', 0);
            await open(page, solid);
            await write(page, field, text);
            if (name === 'set square') await page.waitForFunction(() => main.history.actualState === 1);
            await recoverInPanel(page, 'undo', 0);
            assert.deepEqual(await scene(page), {solids: [solid], panel: solid});
            assert.deepEqual(await read(page, solid), before, 'Undo in the panel');
            await recoverInPanel(page, 'redo', 1);
            assert.deepEqual(await scene(page), {solids: [solid], panel: solid});
            assert.deepEqual(await read(page, solid), after, 'Redo in the panel');
            await close(page);
            assert.deepEqual(await scene(page), {solids: [solid], panel: null});
            assert.deepEqual(await read(page, solid), after, 'nothing more on closing');
            assert.deepEqual(await steps(page), {step: 1, steps: 2, unsaved: true});
        });
    }

    await t.test('Undo in the panel takes back the open edit alone, and the panel shows it', async () => {
        const {cube, cylinder} = await create(page, ['cube', 'cylinder']);
        const width = '#pyramid-width-value-v1', shown = () => page.locator(width).inputValue();
        const position = () => page.evaluate(solid => main.scene.getObjectByName(solid).position.x, cube);
        await page.evaluate(solid => main.$apply(() => {
            main.scene.getObjectByName(solid).position.x = 30;
            main.initHistory(true, undefined, {commitImmediately: true});
        }), cube);
        await open(page, cube);
        const first = await shown();
        await write(page, width, '33');
        await recoverInPanel(page, 'undo', 1);
        assert.deepEqual([await shown(), await position()], [first, 30], 'the move made before is still there');
        await write(page, width, '41');
        await recoverInPanel(page, 'undo', 1);
        assert.equal(await shown(), first, 'an edit made after Undo is on the solid of the scene');
        await recoverInPanel(page, 'redo', 2);
        assert.equal(await shown(), '41');
        // A new edit leaves nothing to repeat, as everywhere: Redo must not cover it.
        await recoverInPanel(page, 'undo', 1);
        await write(page, width, '27');
        await page.locator('.redo-icon').click();
        await page.waitForFunction(() => main.history.actualState === 2);
        await page.evaluate(() => pause(150));
        assert.deepEqual([await shown(), await steps(page)], ['27', {step: 2, steps: 3, unsaved: true}]);
        await close(page);
        assert.deepEqual(await scene(page), {solids: [cube, cylinder].sort(), panel: null});
        assert.deepEqual(await steps(page), {step: 2, steps: 3, unsaved: true});
    });

    await t.test('the dimming around the open solid is saved nowhere', async () => {
        const {cube, ...others} = await create(page, ['cube', 'imported solid', 'union', 'logo']);
        const looks = () => page.evaluate(names => names.map(name => read(name).look), Object.values(others));
        // The same data make a file, the copy in the browser and a shared project.
        const saved = () => page.evaluate(() => JSON.parse(JSON.stringify(main.buildSPJData(false))).objects
            .map(({object, materials}) => [object.name, ...materials.map(({opacity}) => opacity)].join()).sort());
        const [usual, file] = [await looks(), await saved()];
        await open(page, cube);
        const dimmed = await looks();
        assert.ok(dimmed.every(look => look.endsWith(',0.3')), 'the others are dimmed');
        assert.deepEqual(await saved(), file);
        assert.deepEqual(await looks(), dimmed, 'and stay so on the screen');
        await write(page, '#pyramid-width-value-v1', '33');
        await recoverInPanel(page, 'undo', 0);
        await close(page);
        await recover(page, 'Control+Shift+Z', 1);
        assert.deepEqual(await looks(), usual, 'Redo');
    });

    await t.test('the axis of a twist goes away with the twist', async () => {
        const {prism} = await create(page, ['prism']);
        const twisted = () => page.evaluate(() => [!!main.sceneObjects[0].geometry.twist, !!main.scene.getObjectByName('twistNormal')]);
        await open(page, prism);
        await page.evaluate(() => {
            const panel = angular.element(document.getElementById('mesh-properties-box')).scope();
            panel.$apply(() => Object.assign(panel.meshProperties, {twisted: true, twistAngle: 40}));
        });
        assert.deepEqual(await twisted(), [true, true]);
        await recoverInPanel(page, 'undo', 0);
        assert.deepEqual(await twisted(), [false, false]);
        await close(page);
    });

    await t.test('the panel closes with a solid that Undo takes away', async () => {
        const {cube} = await create(page, ['cube']);
        await page.locator('[ng-addgeometry-on-click="cylinder"]:visible').first().click();
        await page.waitForFunction(() => main.history.actualState === 1);
        const cylinder = await page.evaluate(() => main.sceneObjects[1].name);
        await open(page, cylinder);
        await recoverInPanel(page, 'undo', 0);
        assert.deepEqual(await scene(page), {solids: [cube], panel: null});
        assert.equal(await page.locator('#mesh-properties-box.open').count(), 0);
        await recover(page, 'Control+Shift+Z', 1);
        assert.deepEqual(await scene(page), {solids: [cube, cylinder].sort(), panel: null});
        assert.deepEqual(await look(page, {cube, cylinder}), {}, 'the panel opens again');
    });

    await t.test('an edit keeps the values its fields refuse', async () => {
        const {tube} = await create(page, ['tube']);
        const radii = () => page.evaluate(solid => {
            const {innerRadius, outerRadius} = main.scene.getObjectByName(solid).geometry.parameters;
            return [innerRadius, outerRadius];
        }, tube);
        const before = await radii();
        // The wall is now thinner than the step between one radius and the other.
        await page.evaluate(solid => scale(solid, [0.15, 0.15, 0.15]), tube);
        await open(page, tube);
        await write(page, '#pyramid-height-value-v1', '5');
        await close(page);
        assert.deepEqual(await radii(), before);
    });

    for (const [first, second] of [['cube', 'hemisphere'], ['hemisphere', 'cube'], ['imported solid', 'lathe'],
        ['lathe', 'star'], ['cube', 'set square']]) {
        await t.test(`an edit of the ${first} has its step even if the ${second} is clicked before closing`, async () => {
            const {[first]: solid, [second]: other} = await create(page, [first, second]);
            const point = await page.evaluate(([solid, other]) => {
                main.scene.getObjectByName(solid).position.x = -40;
                const {position} = main.scene.getObjectByName(other);
                position.x = 0;
                start();
                const {x, y} = position.clone().project(main.camera);
                const box = main.renderer.domElement.getBoundingClientRect();
                return [box.x + (x + 1) * box.width / 2, box.y + (1 - y) * box.height / 2];
            }, [solid, other]);
            const before = await read(page, solid);
            await open(page, solid);
            await write(page, x, '-30');
            await page.mouse.click(...point);
            await page.evaluate(solid => shown(solid), other);
            await close(page);
            const after = await read(page, solid);
            assert.notDeepEqual(after, before);
            assert.deepEqual(await steps(page), {step: 1, steps: 2, unsaved: true});
            await recover(page, 'Control+z', 0);
            assert.deepEqual(await read(page, solid), before, 'Undo');
            await recover(page, 'Control+Shift+Z', 1);
            assert.deepEqual(await read(page, solid), after, 'Redo');
        });
    }

    await looks;
    assert.deepEqual(page.errors, []);
});
