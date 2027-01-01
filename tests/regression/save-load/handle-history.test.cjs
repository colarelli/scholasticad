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
            window.names = main.sceneObjects.map(({name}) => name);
            main.history = {states: [], actualState: -1};
            main.initHistory(true, undefined, {commitImmediately: true});
            main.camera.position.set(170, 140, 230);
            main.render();
        };
        // The solids in the order they were made in. Selecting one changes the order of the scene.
        window.solid = index => main.sceneObjects.find(({name}) => name === names[index]);
        // Where a point of the scene is drawn on the page.
        window.drawn = point => {
            const box = main.renderer.domElement.getBoundingClientRect();
            point.project(main.camera);
            return [box.x + (point.x + 1) * box.width / 2, box.y + (1 - point.y) * box.height / 2];
        };
        window.selectAll = objects => main.$apply(() => {
            main.selectedObjects = [...objects];
            main.selectObjects();
        });
    });
    return page;
}

// Where a solid is drawn: its centre, or the point at the given distance from it.
async function spot(page, index, from = [0, 0, 0]) {
    return page.evaluate(({index, from}) =>
        drawn(solid(index).getWorldPosition().add(new THREE.Vector3(...from))), {index, from});
}

async function select(page) {
    await page.mouse.click(...await spot(page, 0));
    await page.waitForFunction(() => main.selectedObjects.includes(solid(0)));
}

// Which solids are selected. One selected twice appears twice.
async function selected(page) {
    return page.evaluate(() => main.selectedObjects.map(({name}) => names.indexOf(name)));
}

// Where a handle is drawn.
async function handle(page, mode, axis) {
    return page.evaluate(({mode, axis}) => {
        const picker = main.transformer.getGizmos()[mode].pickers.children.find(child => child.name === axis);
        picker.geometry.computeBoundingBox();
        const {min, max} = picker.geometry.boundingBox;
        const point = min.clone().add(max).multiplyScalar(0.5);
        picker.updateMatrixWorld(true);
        return drawn(point.applyMatrix4(picker.matrixWorld));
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
    const cube = async (x = 0) => {
        await page.evaluate(x => build(() => box(20, 20, 20, x)), x);
        await select(page);
        return state(page);
    };
    const touch = await page.context().newCDPSession(page);
    const finger = (type, ...points) => touch.send('Input.dispatchTouchEvent', {type, touchPoints: points.map(([x, y]) => ({x, y}))});
    const everyHandle = ['translate', 'rotate', 'scale'].flatMap(mode => ['X', 'Y', 'Z'].map(axis => [mode, axis]));
    everyHandle.push(['scale', 'XYZ']);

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
        for (const [mode, axis] of everyHandle) await drag(page, mode, axis);
        assert.deepEqual(await state(page), {...created, steps: enlarged.steps});

        await recover(page, 'Control+Shift+Z', moved.step);
        assert.deepEqual(await state(page), {...moved, steps: enlarged.steps});
        await recover(page, 'Control+Shift+Z', enlarged.step);
        assert.deepEqual(await state(page), enlarged);
    });

    await t.test('a gesture that changes nothing leaves every handle in its place', async t => {
        await page.evaluate(() => {
            // The handles that can be seen and what feels the pointer.
            window.handles = () => {
                const parts = [];
                main.transformer.traverseVisible(({name, gizmoType, guideAxis, parent: {parent}}) => {
                    if (guideAxis || ['handle', 'picker'].includes(gizmoType)) {
                        const mode = Object.entries(main.transformer.getGizmos()).find(([, gizmo]) => gizmo === parent)[0];
                        parts.push([mode, gizmoType || 'guide', name].join(' '));
                    }
                });
                return parts;
            };
            // The measures that can be seen: lines and numbers. An open editor stands in for its number.
            window.measures = () => {
                const parts = [...document.querySelectorAll('.transform-label.show')].map(({dataset}) => 'number ' + dataset.axis);
                main.transformer.traverseVisible(({name, gizmoType, material}) => {
                    if (gizmoType === 'quota' && material.opacity) parts.push('number ' + name);
                });
                return parts.concat(['X', 'Y', 'Z'].map(axis => 'line ' + axis)
                    .filter(name => main.scene.getObjectByName('quota-' + name.replace(' ', '-')).visible)).sort();
            };
            // The screen keeps what was drawn last.
            const {render} = main;
            main.render = (...options) => {
                render(...options);
                window.onScreen = {handles: handles(), measures: measures()};
            };
        });
        const shown = async () => {
            const [now, onScreen] = await page.evaluate(() => [handles(), onScreen.handles]);
            assert.deepEqual(onScreen, now, 'on the screen');
            return now;
        };
        // As it was before, for the eyes and for the next gesture.
        const check = async (before, created) => {
            assert.deepEqual(await shown(), before);
            assert.deepEqual(await state(page), created);
            await drag(page, 'translate', 'X', 60, 10);
            const moved = await state(page);
            assert.equal(moved.step, created.step + 1);
            assert.notDeepEqual(moved.centres, created.centres);
            assert.deepEqual(await shown(), before);
        };
        for (const [name, handles, press] of [
            ['when the mouse moves by a pixel', everyHandle, (mode, axis) => drag(page, mode, axis, 1)],
            ['when the finger moves by a pixel', [['translate', 'X'], ['rotate', 'Y'], ['scale', 'Y']], async (mode, axis) => {
                const [x, y] = await handle(page, mode, axis);
                await finger('touchStart', [x, y]);
                await finger('touchMove', [x + 1, y]);
                await finger('touchEnd');
            }]
        ]) {
            await t.test(name, async () => {
                const created = await cube(10);
                const before = await shown();
                assert.equal(before.filter(part => part.includes('picker')).length, everyHandle.length);
                for (const [mode, axis] of handles) {
                    await press(mode, axis);
                    assert.deepEqual(await shown(), before, `${mode} ${axis}`);
                }
                await check(before, created);
            });
        }
        await t.test('when the mouse stays still, with the measures of the handle under it', async () => {
            const measured = () => page.evaluate(() => onScreen.measures);
            for (const [mode, axis] of everyHandle) {
                const created = await cube(10);
                const before = await shown();
                await page.mouse.move(...await handle(page, mode, axis));
                const measures = await measured();
                assert.equal(measures.length, {translate: 0, rotate: 1, scale: 2 * axis.length}[mode], `${mode} ${axis}`);
                await drag(page, mode, axis);
                assert.deepEqual(await measured(), measures, `${mode} ${axis}`);
                assert.deepEqual(await shown(), before, `${mode} ${axis}`);
                assert.deepEqual(await state(page), created);
            }
        });
        await t.test('when the solid is already as long as the plane', async () => {
            await page.evaluate(() => build(() => box(main.gridSize.w, 20, 20)));
            await select(page);
            const [created, before] = [await state(page), await shown()];
            await drag(page, 'scale', 'X', 40, 10);
            assert.deepEqual(await shown(), before);
            assert.deepEqual(await state(page), created);
            await drag(page, 'translate', 'Z', -20, 20);
            assert.equal((await state(page)).step, created.step + 1);
        });
        await t.test('and a ruler still has none that resize', async () => {
            await page.evaluate(() => build(() => {
                box(60, 4, 20);
                const [ruler] = main.sceneObjects;
                ruler.geometry.type = 'SimpleRulerGeometry';
                ruler.userData.measurementCalibrated = true;
            }));
            await select(page);
            const [created, before] = [await state(page), await shown()];
            assert.deepEqual(before.filter(part => part.startsWith('scale')), []);
            await drag(page, 'translate', 'X', 1);
            await check(before, created);
        });
    });

    await t.test('a solid at the centre does not jump when a handle is pressed right in the middle', async () => {
        await cube(10);
        await drag(page, 'scale', 'Y', 0, -20);
        // The press falls between two triangles of the plane that measures the gesture, and finds no point to start from. The
        // one of the gesture before is not good.
        const created = await cube();
        await drag(page, 'scale', 'Y', 1);
        assert.deepEqual(await state(page), created);
        await drag(page, 'scale', 'Y', 0, -20);
        const {step, sizes: [[, height]]} = await state(page);
        assert.equal(step, created.step + 1);
        assert.ok(height > 22 && height < 32, `${height} mm`);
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

    await t.test('a length can be typed when the drag has ended over another handle', async () => {
        const created = await cube();
        const [from, to] = [await handle(page, 'scale', 'X'), await handle(page, 'translate', 'X')];
        await drag(page, 'scale', 'X', to[0] - from[0], to[1] - from[1]);
        const dragged = await state(page);
        assert.equal(dragged.step, created.step + 1);
        await type(page, 'scale', 'X', 'Enter', '33');
        const typed = await state(page);
        assert.deepEqual([typed.step, typed.sizes], [dragged.step + 1, [[33, 20, 20]]]);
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

    // A large cube and a small one on its right, far from the handles of the first.
    const cubes = () => page.evaluate(() => build(() => { box(40, 40, 40, -40); box(20, 20, 20, 40); }));
    const free = [18, 20, 18]; // On the first cube, where it has no handle.
    const plane = [250, 620];
    // Drags a solid by itself, without its handles: that starts a moment after the press.
    const carry = async (from, to) => {
        await page.mouse.move(...from);
        await page.mouse.down();
        await page.waitForTimeout(100);
        await page.mouse.move(...to, {steps: 5});
        await page.mouse.up();
    };

    await t.test('a hole level with a solid is taken before it', async () => {
        // Its top and that of the solid are at the same distance from the eye.
        await page.evaluate(() => build(() => {
            box(100, 20, 60);
            box(40, 10, 30);
            const [, hole] = main.sceneObjects;
            hole.position.y = 15;
            hole.hole = true;
        }));
        const free = () => page.evaluate(() => main.$apply(() => main.deselectAll()));
        const click = async (index, from) => {
            await free();
            await page.mouse.click(...await spot(page, index, from));
            assert.deepEqual(await selected(page), [index], from.join());
        };
        for (const x of [-17, -11, -5, 1, 7, 13]) for (const z of [-12, -3, 6]) await click(1, [x, 5, z]);
        for (const from of [[-40, 10, 0], [40, 10, 12], [0, 10, 24]]) await click(0, from);
        await free();
        await carry(await spot(page, 1, [-11, 5, 6]), await spot(page, 1, [9, 5, 6]));
        const [base, [x, y, z]] = await page.evaluate(() => [0, 1].map(index => solid(index).getWorldPosition().toArray()));
        assert.deepEqual(base, [0, 10, 0], 'the solid stays');
        assert.ok(Math.hypot(x, z) > 10 && y === 15, `the hole is moved: ${x}, ${y}, ${z}`);
    });

    await t.test('the first press after an arrow key counts', async t => {
        const nudge = async key => {
            await cubes();
            await select(page);
            const created = await state(page);
            await page.keyboard[key]('ArrowRight');
            return created;
        };
        const click = async (...solid) => page.mouse.click(...solid.length ? await spot(page, ...solid) : plane);
        const presses = {
            'on another solid': [() => click(1), [1]],
            'on the same solid': [() => click(0, free), [0]],
            'on the workplane': [() => click(), []],
            'on another solid with Shift': [async () => {
                await page.keyboard.down('Shift');
                await click(1);
                await page.keyboard.up('Shift');
            }, [0, 1]]
        };
        for (const [name, [press, expected]] of Object.entries(presses)) {
            await t.test(name, async () => {
                const created = await nudge('press');
                for (let times = 0; times < 2; times++) {
                    await press();
                    assert.deepEqual(await selected(page), expected);
                }
                assert.equal((await state(page)).step, created.step + 1);
            });
        }
        await t.test('that drags another solid', async () => {
            const created = await nudge('press');
            const moved = await state(page);
            const [x, y] = await spot(page, 1);
            await carry([x, y], [x + 60, y + 20]);
            assert.deepEqual(await selected(page), [1]);
            const dragged = await state(page);
            assert.equal(dragged.step, moved.step + 1);
            assert.deepEqual(dragged.centres[0], moved.centres[0]);
            assert.notDeepEqual(dragged.centres[1], moved.centres[1]);
            await retrace(page, [created, moved, dragged]);
        });
        await t.test('with the key still down', async () => {
            const created = await nudge('down');
            await click(1);
            assert.deepEqual(await selected(page), [1]);
            await page.keyboard.up('ArrowRight');
            const moved = await state(page);
            assert.equal(moved.step, created.step + 1);
            assert.notDeepEqual(moved.centres[0], created.centres[0]);
            await retrace(page, [created, moved]);
        });
        await t.test('that turns the view, with the key still down', async () => {
            const created = await nudge('down');
            const viewCube = () => page.evaluate(() => main.cameraCube.position.toArray());
            const before = await viewCube();
            await page.mouse.move(...plane);
            await page.mouse.down();
            await page.mouse.move(plane[0] + 80, plane[1], {steps: 5});
            assert.notDeepEqual(await viewCube(), before);
            await page.mouse.up();
            assert.deepEqual(await selected(page), [0]);
            await page.keyboard.up('ArrowRight');
            assert.equal((await state(page)).step, created.step + 1);
        });
        await t.test('but a handle in the hand is not let go', async () => {
            await cube();
            const [x, y] = await handle(page, 'translate', 'X');
            await page.mouse.move(x, y);
            await page.mouse.down();
            await page.keyboard.press('ArrowRight');
            await page.mouse.move(x + 60, y + 10, {steps: 5});
            await page.mouse.up();
            assert.deepEqual(await selected(page), [0]);
        });
    });

    const middle = async selector => {
        const {x, y, width, height} = await page.locator(selector + ':visible').first().boundingBox();
        return [x + width / 2, y + height / 2];
    };
    const button = 'button[data-tool="settings"]';

    await t.test('a solid let go over a button does not come along with the next one', async () => {
        await cubes();
        // Held by the bottom: the rest of the cube stays in sight above the button.
        for (const from of [[18, -18, 20], [0, 0, 0]]) await carry(await spot(page, 0, from), await middle(button));
        const centre = () => page.evaluate(() => solid(0).getWorldPosition().toArray());
        const before = await centre();
        const [x, y] = await spot(page, 1);
        await carry([x, y], [x + 60, y + 20]);
        assert.deepEqual(await selected(page), [1]);
        assert.deepEqual(await centre(), before);
    });

    await t.test('a handle can be let go anywhere', async t => {
        // The gesture is a single step, the solid stays there and the next press counts.
        const check = async (gesture, press) => {
            await cubes();
            await select(page);
            const created = await state(page);
            await gesture();
            const left = await state(page);
            assert.equal(left.step, created.step + 1);
            assert.notDeepEqual([left.centres, left.sizes], [created.centres, created.sizes]);
            await page.mouse.move(600, 500, {steps: 3});
            assert.deepEqual(await state(page), left);
            await press(...await spot(page, 1));
            assert.deepEqual(await selected(page), [1]);
            assert.deepEqual(await state(page), left);
            await retrace(page, [created, left]);
        };
        const mouse = async (mode, axis, reach) => {
            const [x, y] = await handle(page, mode, axis);
            await page.mouse.move(x, y);
            await page.mouse.down();
            await page.mouse.move(x + 30, y + 5, {steps: 3});
            await reach();
            await page.mouse.up();
        };
        const go = async point => page.mouse.move(...point, {steps: 3});
        const ruler = () => page.evaluate(() => main.$apply(() => main.ruler.toggle()));
        for (const [name, mode, axis, reach] of [
            ['a movement, over a button', 'translate', 'X', async () => go(await middle(button))],
            ['a turn, over the view cube', 'rotate', 'Y', async () => go(await middle('#cube-helper canvas'))],
            ['a resize, outside the window', 'scale', 'X', () => go([-40, 400])],
            // It keeps the release for itself. It also moves with the solid, and the mouse goes after it.
            ['a turn, over a measure of the guides', 'rotate', 'Y', async () => {
                await ruler();
                for (let times = 0; times < 5; times++) await go(await middle('.ruler-label'));
                assert.ok(await page.locator('.ruler-label:hover').count());
            }]
        ]) {
            await t.test(name, () => check(() => mouse(mode, axis, reach), (x, y) => page.mouse.click(x, y)));
        }
        await ruler();

        for (const [name, end] of [['with a finger, over a button', 'touchEnd'], ['when the device takes the finger away', 'touchCancel']]) {
            await t.test(name, () => check(async () => {
                const [x, y] = await handle(page, 'translate', 'X');
                await finger('touchStart', [x, y]);
                await finger('touchMove', [x + 30, y + 5]);
                await finger('touchMove', await middle(button));
                await finger(end);
            }, (x, y) => page.touchscreen.tap(x, y)));
        }

        await t.test('and so can the view, which leaves the handles free', async () => {
            const created = await cube();
            await page.mouse.move(...plane);
            await page.mouse.down();
            await page.mouse.move(plane[0] + 30, plane[1], {steps: 3});
            await go(await middle(button));
            await page.mouse.up();
            await drag(page, 'translate', 'X', 60, 10);
            assert.equal((await state(page)).step, created.step + 1);
        });
    });

    await t.test('what the arrow keys turn stays on the workplane, also without its limits', async t => {
        const errors = [];
        page.on('pageerror', ({message}) => errors.push(message));
        const limit = async on => {
            await page.locator('[ng-click="openPreferencesModal()"]:visible').first().click();
            await page.locator('#preferences-plane-bounds').setChecked(on);
            await page.locator('.modal [ng-click="ok()"]:visible').click();
            await page.locator('.modal').first().waitFor({state: 'detached'});
        };
        // Width, height and depth of every solid, where it is from left to right and how far above the workplane.
        const turn = async solids => {
            await page.evaluate(solids => build(() => solids.forEach(([width, height, depth, x = 0, raised = 0]) => {
                box(width, height, depth, x);
                main.sceneObjects.at(-1).position.y += raised;
            })), solids);
            await page.evaluate(() => selectAll(main.sceneObjects));
            // With the pointer on a handle that turns, the arrow keys turn too.
            await page.mouse.move(...await handle(page, 'rotate', 'Y'));
            const states = [await state(page)];
            for (const key of ['ArrowRight', 'ArrowUp', 'Control+ArrowUp']) {
                await page.keyboard.press(key);
                states.push(await state(page));
            }
            for (const {centres, sizes} of states) {
                const lowest = Math.min(...centres.map(([, y], index) => y - sizes[index][1] / 2));
                assert.ok(lowest > -0.001, `${lowest} mm`);
            }
            assert.deepEqual(errors.splice(0), []);
            return states;
        };
        const scenes = {
            'a solid': [[40, 20, 20]],
            'several together, one of them raised': [[20, 20, 20, -30], [10, 30, 10, 30, 40]]
        };
        const limited = {};
        for (const name of Object.keys(scenes)) limited[name] = await turn(scenes[name]);
        await limit(false);
        for (const name of Object.keys(scenes)) {
            await t.test(name, async () => {
                const states = await turn(scenes[name]);
                assert.deepEqual(states, limited[name]);
                await retrace(page, states);
            });
        }
        await t.test('a solid across the edge, which stays there', async () => {
            const states = await turn([[40, 20, 20, 125]]);
            assert.deepEqual(states.map(({centres: [[x, , z]]}) => [x, z]), states.map(() => [125, 0]));
        });
        await limit(true);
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
