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
// The panel calls y the depth of the workplane and z the height.
const axes = ['x', 'y', 'z'], models = {x: 'x', y: 'z', z: 'y'};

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
    await page.evaluate(() => {
        // Nobody looks at the scene here. Without drawing it every key is quicker.
        main.renderer.render = (scene, camera) => {
            scene.updateMatrixWorld();
            camera.updateMatrixWorld();
        };
        // Every way the panel has of reading a position, limiting it and writing it.
        const solids = {
            cube: () => main.addCube(),
            // A position with more decimals than the field shows.
            'third of a cube': () => { main.addCube().position.x = 100 / 3; },
            // The letters give decimal limits.
            text: () => main.addText(),
            // The limits carry binary dust: 5.000000000000002.
            hemisphere: () => main.addHalfsphere(),
            // Built again at every key, on the same support level.
            ruler: () => main.addRuler(),
            // Rebuilt by a worker, which writes History on its own.
            'set square': () => main.addSetSquare(),
            // A final mesh.
            union: () => {
                const cube = main.addCube(), cylinder = main.addCylinder();
                cube.position.set(30, 10, 0);
                cylinder.position.set(41.3, 10, 0);
                main.selectedObjects = [cube, cylinder];
                main.selectObjects();
                main.boolObjects('union');
            },
            // A drawing, with a form of its own.
            lathe: () => {
                const geometry = new THREE.LatheGeometry([[0, 0], [5, 0], [8, 12], [5, 20], [0, 20]]
                    .map(point => new THREE.Vector2(...point)), 17);
                geometry.scale(-1, 1, 1);
                geometry.slicesSources = JSON.stringify([{data: {role: 'line'},
                    attrs: {path: [['M', 0, 0], ['L', 5, 20]]}}]);
                const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({color: 0xe74c3c}));
                mesh.position.set(7, 12, -9);
                main.addObject(mesh);
            },
            // Still in the old panel, with sliders.
            octahedron: () => main.addOctahedron()
        };
        window.build = name => main.$apply(() => {
            main.deselectAll();
            [...main.sceneObjects].forEach(object => main.deleteObject(object));
            main.orbit.center.set(0, 0, 0);
            solids[name]();
        });
    });
    return page;
}

// The solid given becomes the whole scene, at the first step of History.
async function create(page, name) {
    if (await page.evaluate(() => main.activeContextualTool === 'settings')) await close(page);
    await page.evaluate(name => build(name), name);
    await page.waitForFunction(name => {
        const mesh = name === 'union' ? main.selectedObjects[0] : main.sceneObjects[0];
        window.solid = mesh?.name;
        return mesh && !main.booling && (name !== 'union' || mesh.geometry.type === 'BooledGeometry');
    }, name);
    await page.evaluate(() => {
        main.deselectAll();
        main.history = {states: [], actualState: -1};
        main.initHistory(true, undefined, {commitImmediately: true});
    });
    return state(page);
}

async function select(page) {
    await page.evaluate(() => main.$apply(() => {
        main.selectedObjects = [main.scene.getObjectByName(solid)];
        main.selectObjects();
    }));
}

function field(page, axis) {
    return page.locator(`#mesh-properties-box input[type=number][ng-model="meshProperties.position.${models[axis]}"]`);
}

// Opens the panel of the solid, down to its position.
async function open(page) {
    await select(page);
    await page.locator('button[data-tool="settings"]:visible').first().click();
    await field(page, 'x').waitFor({state: 'attached'});
    const groups = page.locator('#mesh-properties-box').locator(
        'details:not([open]):has(input[ng-model="meshProperties.position.x"]) > summary, a.collapsed[href="#position"]');
    while (await groups.count()) await groups.first().click();
    await field(page, 'x').waitFor();
}

async function close(page) {
    const back = page.locator('#mesh-properties-box .pyramid-inspector-v2-back:visible');
    await (await back.count() ? back : page.locator('button[data-tool="settings"]:visible')).first().click();
    await page.waitForFunction(() => main.activeContextualTool !== 'settings');
}

// Replaces the content of a field with real keys.
async function type(page, target, text) {
    await target.focus();
    await page.keyboard.press('Control+A');
    if (text) await page.keyboard.type(text);
    else await page.keyboard.press('Delete');
}

// Writes a coordinate and leaves the field.
async function write(page, axis, text) {
    await type(page, field(page, axis), text);
    await page.keyboard.press('Tab');
}

// The solid and the fields must agree on where it is.
async function check(page, place, message) {
    const found = await page.evaluate(models => models.map(axis => [
        main.scene.getObjectByName(solid).position[axis],
        document.querySelector(`#mesh-properties-box input[type=number][ng-model="meshProperties.position.${axis}"]`).value
    ].map(value => value === '' ? value : +Number(value).toFixed(4) || 0)), Object.values(models));
    assert.deepEqual(found, place.map(value => [value, value]), message);
}

// Where the solid is in the scene. History is written shortly after an edit.
async function state(page) {
    return page.evaluate(() => new Promise(resolve => setTimeout(() => {
        main.scene.updateMatrixWorld(true);
        const {x, y, z} = new THREE.Vector3().setFromMatrixPosition(main.scene.getObjectByName(solid).matrixWorld);
        resolve({
            place: [x, z, y].map(value => +value.toFixed(4) || 0),
            step: main.history.actualState,
            steps: main.history.states.length
        });
    }, 40)));
}

async function recover(page, keys, step) {
    await page.keyboard.press(keys);
    await page.waitForFunction(step => main.history.actualState === step, step);
}

test('Positions written in Settings in Chrome', async t => {
    const browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    t.after(() => browser.close());
    const page = await boot(browser);

    for (const name of ['cube', 'text', 'hemisphere', 'ruler', 'set square', 'union', 'lathe', 'octahedron']) {
        await t.test(name, async () => {
            const created = await create(page, name);
            await open(page);
            for (const axis of axes) {
                await field(page, axis).focus();
                await page.keyboard.press('Tab');
            }
            await check(page, created.place, 'passing through the fields moves nothing');
            assert.deepEqual(await Promise.all(axes.map(axis => field(page, axis).inputValue())),
                created.place.map(String), 'the fields show no binary dust');

            const written = [...created.place];
            for (const [axis, text, value] of [
                ['x', '20', 20], ['y', '-30', -30], ['z', '30', 30],
                ['x', '-12,5', -12.5], ['y', '3.125', 3.125], ['z', '40,25', 40.25]
            ]) {
                await write(page, axis, text);
                written[axes.indexOf(axis)] = value;
                await check(page, written, `${axis} «${text}» stays`);
            }
            for (const [axis, text] of [
                ['x', ''], ['x', '-'], ['x', '500'], ['y', '-500'], ['z', '0'], ['z', '999'], ['z', '']
            ]) {
                await write(page, axis, text);
                await check(page, written, `${axis} «${text}» gives back the last good value`);
            }
            await close(page);
            const moved = await state(page);
            assert.deepEqual(moved.place, written);

            if (name !== 'set square') {
                assert.deepEqual([moved.step, moved.steps], [1, 2]);
                await recover(page, 'Control+z', 0);
                assert.deepEqual(await state(page), {...created, steps: 2});
                await recover(page, 'Control+Shift+Z', 1);
                assert.deepEqual(await state(page), moved);
            }

            await open(page);
            await check(page, written, 'the panel opens on the same position');
            await write(page, 'x', '');
            await check(page, written, 'the value found on entering a field is good too');
            await type(page, field(page, 'y'), '');
            await close(page);
            assert.deepEqual((await state(page)).place, written);
        });
    }

    await t.test('a refused number adds no step, keeps Redo and rounds nothing', async () => {
        const created = await create(page, 'third of a cube');
        await open(page);
        await write(page, 'x', '20');
        await close(page);
        const moved = await state(page);
        await recover(page, 'Control+z', 0);
        await open(page);
        for (const [axis, text] of [['x', ''], ['x', '-'], ['z', '5']]) await write(page, axis, text);
        assert.equal(await page.evaluate(() => main.scene.getObjectByName(solid).position.x), 100 / 3);
        await close(page);
        assert.deepEqual(await state(page), {...created, steps: 2});
        await recover(page, 'Control+Shift+Z', 1);
        assert.deepEqual(await state(page), moved);
    });

    await t.test('the arrows go up and down by the step, within the limits', async () => {
        const press = async (axis, key) => {
            await field(page, axis).focus();
            await page.keyboard.press(key);
        };
        await create(page, 'cube');
        await open(page);
        for (const [axis, key, place] of [
            ['x', 'ArrowUp', [1, 0, 10]], ['x', 'ArrowDown', [0, 0, 10]], ['x', 'ArrowDown', [-1, 0, 10]],
            ['z', 'ArrowDown', [-1, 0, 10]], ['z', 'ArrowUp', [-1, 0, 11]]
        ]) {
            await press(axis, key);
            await check(page, place, axis + ' ' + key);
        }
        const edge = await page.evaluate(() => main.modelerSettings.gridSize.w / 2 - 10);
        await write(page, 'x', String(edge - 1));
        for (let i = 0; i < 2; i++) await press('x', 'ArrowUp');
        await check(page, [edge, 0, 11], 'the cube stops at the edge of the workplane');

        // The lower limit is half the height of the letters, with its binary dust.
        const {place: [x, y, rest]} = await create(page, 'text');
        await open(page);
        for (const [key, height] of [['ArrowUp', rest + 1], ['ArrowDown', rest], ['ArrowDown', rest]]) {
            await press('z', key);
            await check(page, [x, y, height], 'text ' + key);
        }
    });

    await t.test('handles and sliders go on from the written position', async () => {
        await create(page, 'text');
        await open(page);
        await write(page, 'x', '20');
        await close(page);
        await select(page);
        // After the panel the view goes back by itself: on the way it would take the handle from under the pointer.
        await page.waitForFunction(() => main.getCameraDestination().equals(main.camera.position));
        const written = await state(page);
        const [x, y] = await page.evaluate(() => {
            const picker = main.transformer.getGizmos().translate.pickers.children.find(({name}) => name === 'X');
            picker.geometry.computeBoundingBox();
            const {min, max} = picker.geometry.boundingBox;
            picker.updateMatrixWorld(true);
            const point = min.clone().add(max).multiplyScalar(0.5).applyMatrix4(picker.matrixWorld).project(main.camera);
            const box = main.renderer.domElement.getBoundingClientRect();
            return [box.x + (point.x + 1) * box.width / 2, box.y + (1 - point.y) * box.height / 2];
        });
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 60, y, {steps: 5});
        await page.mouse.up();
        const dragged = await state(page);
        assert.equal(dragged.step, written.step + 1);
        assert.ok(dragged.place[0] > 20 && Number.isInteger(dragged.place[0]), 'whole steps from 20: ' + dragged.place);
        assert.deepEqual(dragged.place.slice(1), written.place.slice(1));
        await open(page);
        await check(page, dragged.place, 'the panel shows where the handle has left the text');

        await create(page, 'octahedron');
        await open(page);
        await write(page, 'x', '20');
        await page.locator('#mesh-properties-box input[type=range][ng-model="meshProperties.position.x"]').focus();
        await page.keyboard.press('ArrowRight');
        await check(page, [21, 0, 10], 'the slider of the old panel');
    });

    await t.test('the other fields go back to their last value too, and still follow their step', async () => {
        const leave = async (target, text, value) => {
            await type(page, target, text);
            await page.keyboard.press('Tab');
            assert.equal(await target.inputValue(), value, `«${text}»`);
        };
        await create(page, 'lathe');
        await open(page);
        const angle = page.locator('#mesh-properties-box input[type=number][ng-model="meshProperties.rotation[axis]"]').first();
        for (const [text, value] of [['', '0'], ['12', '0'], ['15', '15'], ['', '15'], ['400', '15']]) {
            await leave(angle, text, value);
        }
        await create(page, 'octahedron');
        await open(page);
        const detail = page.locator('#mesh-properties-box input[type=number][ng-model="::meshProperties.parameters.detail"]');
        for (const [text, value] of [['1', '1'], ['1,5', '1'], ['', '1']]) await leave(detail, text, value);
    });
});
