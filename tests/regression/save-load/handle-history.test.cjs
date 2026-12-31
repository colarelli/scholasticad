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
let held = 0; // For how long a handle or a key stays pressed, in milliseconds.

async function boot(browser) {
    const html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    const page = await browser.newPage({viewport: {width: 1200, height: 800}, hasTouch: true});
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
    await page.goto(host + '/index.php');
    await page.waitForFunction(() => {
        window.main = window.angular?.element(document.getElementById('main')).scope();
        const canvas = main?.renderer?.domElement;
        if (!canvas || !main.transformer || !main.history) return false;
        const {x, y, width, height} = canvas.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2) === canvas;
    });
    await page.evaluate(() => {
        window.box = (width, height, depth, x = 0) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth),
                new THREE.MeshLambertMaterial({color: 0xe74c3c}));
            mesh.position.set(x, height / 2, 0);
            mesh.rawTransform = {
                translation: mesh.position.clone(), rotation: mesh.rotation.clone(), scale: mesh.scale.clone()
            };
            main.addObject(mesh, mesh.rawTransform);
        };
        // The solids given become the whole scene, at the first step of History.
        window.build = make => {
            main.deselectAll();
            [...main.sceneObjects].forEach(object => main.deleteObject(object));
            main.modelerSettings.lockProportions = false;
            make();
            main.history = {states: [], actualState: -1};
            main.initHistory(true, undefined, {commitImmediately: true});
            main.camera.position.set(170, 140, 230);
            main.render();
        };
        window.selectAll = objects => main.$apply(() => {
            main.selectedObjects = [...objects];
            main.selectObjects();
        });
    });
    return page;
}

async function select(page) {
    const point = await page.evaluate(() => {
        const point = main.sceneObjects[0].getWorldPosition().project(main.camera);
        const box = main.renderer.domElement.getBoundingClientRect();
        return [box.x + (point.x + 1) * box.width / 2, box.y + (1 - point.y) * box.height / 2];
    });
    await page.mouse.click(...point);
    await page.waitForFunction(() => main.selectedObjects.includes(main.sceneObjects[0]));
}

// Where a handle is drawn.
async function handle(page, mode, axis) {
    return page.evaluate(({mode, axis}) => {
        const picker = main.transformer.getGizmos()[mode].pickers.children.find(child => child.name === axis);
        picker.geometry.computeBoundingBox();
        const {min, max} = picker.geometry.boundingBox;
        const point = min.clone().add(max).multiplyScalar(0.5);
        picker.updateMatrixWorld(true);
        point.applyMatrix4(picker.matrixWorld).project(main.camera);
        const box = main.renderer.domElement.getBoundingClientRect();
        return [box.x + (point.x + 1) * box.width / 2, box.y + (1 - point.y) * box.height / 2];
    }, {mode, axis});
}

// Presses a handle and drags it by the given pixels.
async function drag(page, mode, axis, x = 0, y = 0) {
    const point = await handle(page, mode, axis);
    await page.mouse.move(...point);
    await page.mouse.down();
    assert.deepEqual(await page.evaluate(() => [main.transforming, main.transformer.getMode(), main.transformer.axis]),
        [true, mode, axis]);
    if (x || y) await page.mouse.move(point[0] + x, point[1] + y, {steps: 5});
    await page.waitForTimeout(held);
    await page.mouse.up();
}

// Confirms the open editor of a handle, after writing a number in it or as it is.
async function type(page, mode, axis, key, value) {
    const field = page.locator(`#${mode}-label-${axis}.show .input-number`);
    if (value !== undefined) await field.fill(value);
    await field.press(key);
}

// History is written shortly after a gesture. The solids are listed from left to right.
async function state(page) {
    return page.evaluate(() => new Promise(resolve => setTimeout(() => {
        const round = vector => vector.toArray().map(value => +value.toFixed(3) || 0);
        main.scene.updateMatrixWorld(true);
        const boxes = main.sceneObjects.map(({geometry, matrixWorld}) =>
            new THREE.Box3().setFromPoints(geometry.vertices.map(vertex => vertex.clone().applyMatrix4(matrixWorld))));
        boxes.sort((a, b) => a.min.x - b.min.x);
        resolve({
            step: main.history.actualState,
            steps: main.history.states.length,
            centres: boxes.map(box => round(box.getCenter(new THREE.Vector3()))),
            sizes: boxes.map(box => round(box.getSize(new THREE.Vector3())))
        });
    }, 20)));
}

async function recover(page, keys, step) {
    await page.keyboard.press(keys);
    await page.waitForFunction(step => main.history.actualState === step, step);
}

// Goes back over the given states with Undo, then forward with Redo.
async function retrace(page, states) {
    const {steps} = states.at(-1);
    for (const expected of states.slice(0, -1).reverse()) {
        await recover(page, 'Control+z', expected.step);
        assert.deepEqual(await state(page), {...expected, steps});
    }
    for (const expected of states.slice(1)) {
        await recover(page, 'Control+Shift+Z', expected.step);
        assert.deepEqual(await state(page), {...expected, steps});
    }
}

test('Undo and Redo after using the handles in Chrome', async t => {
    const browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    t.after(() => browser.close());
    const page = await boot(browser);
    const cube = async () => {
        await page.evaluate(() => build(() => box(20, 20, 20)));
        await select(page);
        return state(page);
    };

    await t.test('a click that moves nothing adds no step and keeps Redo', async () => {
        const created = await cube();
        await drag(page, 'translate', 'X', 60, 10);
        const moved = await state(page);
        assert.equal(moved.step, created.step + 1);
        assert.notDeepEqual(moved.centres, created.centres);
        await drag(page, 'scale', 'XYZ', 60, 10);
        const enlarged = await state(page);
        assert.equal(enlarged.step, moved.step + 1);
        assert.notDeepEqual(enlarged.sizes, moved.sizes);

        await recover(page, 'Control+z', moved.step);
        await recover(page, 'Control+z', created.step);
        await select(page);
        for (const mode of ['translate', 'rotate', 'scale']) {
            for (const axis of ['X', 'Y', 'Z']) await drag(page, mode, axis);
        }
        await drag(page, 'scale', 'XYZ');
        assert.deepEqual(await state(page), {...created, steps: enlarged.steps});

        await recover(page, 'Control+Shift+Z', moved.step);
        assert.deepEqual(await state(page), {...moved, steps: enlarged.steps});
        await recover(page, 'Control+Shift+Z', enlarged.step);
        assert.deepEqual(await state(page), enlarged);
    });

    await t.test('every typed length is a step of its own', async () => {
        const created = await cube();
        await drag(page, 'scale', 'X');
        await type(page, 'scale', 'X', 'Enter', '50');
        const wide = await state(page);
        assert.deepEqual([wide.step, wide.sizes], [created.step + 1, [[50, 20, 20]]]);
        await drag(page, 'scale', 'Y');
        await type(page, 'scale', 'Y', 'Tab', '35');
        const high = await state(page);
        assert.deepEqual([high.step, high.sizes], [wide.step + 1, [[50, 35, 20]]]);
        await type(page, 'scale', 'Z', 'Enter', '10');
        const thin = await state(page);
        assert.deepEqual([thin.step, thin.sizes], [high.step + 1, [[50, 35, 10]]]);
        await retrace(page, [created, wide, high, thin]);
    });

    await t.test('the same change made twice counts twice', async () => {
        const states = [await cube()];
        // Twice as wide and twice again, a quarter turn and another one.
        for (const [mode, axis, value] of [['scale', 'X', '40'], ['scale', 'X', '80'], ['rotate', 'Y', '90'], ['rotate', 'Y', '90']]) {
            await drag(page, mode, axis);
            await type(page, mode, axis, 'Enter', value);
            states.push(await state(page));
        }
        assert.deepEqual(states.map(({sizes: [size]}) => size), [[20, 20, 20], [40, 20, 20], [80, 20, 20], [20, 20, 80], [80, 20, 20]]);
        await retrace(page, states);
    });

    await t.test('Undo leaves the editor that Tab has opened, but not a number being written', async () => {
        const created = await cube();
        await drag(page, 'scale', 'X');
        await type(page, 'scale', 'X', 'Tab', '50');
        const next = page.locator('#scale-label-Y .input-number');
        await next.pressSequentially('7');
        await next.press('Control+z');
        assert.equal(await next.inputValue(), '20.00');
        assert.deepEqual((await state(page)).sizes, [[50, 20, 20]]);
        await recover(page, 'Control+z', created.step);
        assert.deepEqual((await state(page)).sizes, created.sizes);
        assert.equal(await page.locator('.transform-label:visible').count(), 0);
    });

    await t.test('with locked proportions the next axis shows and keeps the new length', async () => {
        const created = await cube();
        await page.evaluate(() => main.$apply(() => { main.modelerSettings.lockProportions = true; }));
        await drag(page, 'scale', 'X');
        await type(page, 'scale', 'X', 'Tab', '50');
        const large = await state(page);
        assert.deepEqual([large.step, large.sizes], [created.step + 1, [[50, 50, 50]]]);
        assert.equal(await page.locator('#scale-label-Y.show .input-number').inputValue(), '50.00');
        await type(page, 'scale', 'Y', 'Enter');
        assert.deepEqual(await state(page), large);
        await retrace(page, [created, large]);
    });

    const leaveMeasures = async () => {
        await page.evaluate(() => build(() => box(100 / 3, 20, 20)));
        await select(page);
        const created = await state(page);
        await drag(page, 'translate', 'X', 60, 10);
        const moved = await state(page);
        await recover(page, 'Control+z', created.step);
        await select(page);
        await drag(page, 'scale', 'X');
        await type(page, 'scale', 'X', 'Tab');
        await type(page, 'scale', 'Y', 'Enter');
        await drag(page, 'scale', 'X');
        await type(page, 'scale', 'X', 'Enter', '33.33');
        await drag(page, 'rotate', 'Y');
        await type(page, 'rotate', 'Y', 'Tab');
        await type(page, 'rotate', 'Z', 'Enter', '360');
        assert.deepEqual(await state(page), {...created, steps: moved.steps});
        await recover(page, 'Control+Shift+Z', moved.step);
        assert.deepEqual(await state(page), moved);
    };
    await t.test('a measure left as it is adds no step, keeps Redo and is not rounded', leaveMeasures);

    await t.test('every typed angle is a step of its own', async () => {
        const created = await cube();
        await drag(page, 'rotate', 'X');
        await type(page, 'rotate', 'X', 'Enter', '30');
        const first = await state(page);
        assert.deepEqual([first.step, first.sizes], [created.step + 1, [[20, 27.321, 27.321]]]);
        // The same editor shows 30: from there 40 is not 40 more, and the cube still rests on the workplane.
        await type(page, 'rotate', 'X', 'Enter', '40');
        const second = await state(page);
        assert.deepEqual([second.step, second.sizes, second.centres],
            [first.step + 1, [[20, 28.177, 28.177]], [[0, 14.088, 0]]]);
        await type(page, 'rotate', 'X', 'Tab', '40');
        assert.deepEqual(await state(page), second);
        await type(page, 'rotate', 'Y', 'Enter', '30');
        const third = await state(page);
        assert.deepEqual([third.step, third.sizes], [second.step + 1, [[27.321, 32.882, 33.784]]]);
        await drag(page, 'rotate', 'Z');
        await type(page, 'rotate', 'Z', 'Enter', '90');
        const fourth = await state(page);
        assert.deepEqual([fourth.step, fourth.sizes], [third.step + 1, [[32.882, 27.321, 33.784]]]);
        await retrace(page, [created, first, second, third, fourth]);
    });

    await t.test('an angle corrected in the same editor turns the solid back to its place', async () => {
        await page.evaluate(() => build(() => main.addCone()));
        await select(page);
        const created = await state(page);
        await drag(page, 'rotate', 'X');
        await type(page, 'rotate', 'X', 'Enter', '45');
        assert.notDeepEqual((await state(page)).sizes, created.sizes);
        await type(page, 'rotate', 'X', 'Enter', '0');
        const corrected = await state(page);
        assert.deepEqual(corrected.sizes, created.sizes);
        const [[x, , z]] = corrected.centres;
        assert.deepEqual([x, z], [0, 0]);
    });

    await t.test('the measures of several solids are undone and redone together', async () => {
        await page.evaluate(() => build(() => { box(20, 20, 20, -30); box(10, 30, 10, 30); }));
        await page.evaluate(() => selectAll(main.sceneObjects));
        const created = await state(page);
        await drag(page, 'scale', 'X');
        await type(page, 'scale', 'X', 'Enter', '150');
        const wide = await state(page);
        assert.deepEqual([wide.step, wide.sizes], [created.step + 1, [[40, 20, 20], [20, 30, 10]]]);
        await drag(page, 'rotate', 'Y');
        await type(page, 'rotate', 'Y', 'Enter', '90');
        const turned = await state(page);
        assert.deepEqual([turned.step, turned.sizes], [wide.step + 1, [[20, 20, 40], [10, 30, 20]]]);
        await retrace(page, [created, wide, turned]);
    });

    await t.test('an angle typed for vertices just selected turns them', async () => {
        const created = await cube();
        await page.evaluate(() => { main.$root.$broadcast('toggleHammer'); });
        await page.waitForFunction(() => main.hammeredObjects[main.sceneObjects[0].name]);
        await page.evaluate(() => selectAll(main.hammeredObjects[main.sceneObjects[0].name]
            .filter(vertex => vertex.position.y > 0)));
        await drag(page, 'rotate', 'Y');
        await type(page, 'rotate', 'Y', 'Enter', '45');
        const twisted = await state(page);
        assert.deepEqual([twisted.step, twisted.sizes], [created.step + 1, [[28.284, 20, 28.284]]]);
        await retrace(page, [created, twisted]);
    });

    await t.test('after a typed length, a tap that moves nothing adds no step', async () => {
        const created = await cube();
        await page.touchscreen.tap(...await handle(page, 'scale', 'X'));
        await type(page, 'scale', 'X', 'Enter', '50');
        const wide = await state(page);
        assert.deepEqual([wide.step, wide.sizes], [created.step + 1, [[50, 20, 20]]]);
        await page.touchscreen.tap(250, 620);
        await page.waitForFunction(() => !main.selectedObjects.length);
        assert.deepEqual(await state(page), wide);
    });

    await t.test('a save does not come in the middle of a gesture', async t => {
        const gestures = {
            'a movement': () => drag(page, 'translate', 'X', 60, 10),
            'a turn': () => drag(page, 'rotate', 'Y', 60, 10),
            'a resize': () => drag(page, 'scale', 'X', 60, 10),
            // With the pointer on a handle that resizes, the arrow keys resize too.
            'the arrow keys': async () => {
                await page.mouse.move(...await handle(page, 'scale', 'X'));
                for (let times = 0; times < 3; times++) {
                    await page.keyboard.down('ArrowRight');
                    await page.waitForTimeout(held);
                }
                await page.keyboard.up('ArrowRight');
                await page.mouse.click(250, 620); // The scene does not hear the first click after the arrow keys.
            }
        };
        const undisturbed = {};
        for (const name of Object.keys(gestures)) {
            await cube();
            await gestures[name]();
            undisturbed[name] = await state(page);
        }
        // Every 50 milliseconds instead of every 30 seconds.
        await page.evaluate(() => {
            main.minAutoSaveInterval = 0;
            main.modelerSettings.autoSaveInterval = .05;
            main.setupAutoSave();
        });
        held = 200;
        for (const name of Object.keys(gestures)) {
            await t.test(name, async () => {
                const created = await cube();
                await gestures[name]();
                const done = await state(page);
                assert.equal(done.step, created.step + 1);
                assert.deepEqual(done, undisturbed[name]);
                await retrace(page, [created, done]);
            });
        }
        await t.test('a measure left as it is', leaveMeasures);
    });
});
