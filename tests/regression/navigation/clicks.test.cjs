'use strict';

// A click stays a click: while the view moves by itself, and when the hand trembles.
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
const plane = [200, 620]; // On the workplane, far from the solids and from the panels.

async function boot(browser) {
    const html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    const page = await browser.newPage({viewport: {width: 1366, height: 768}, locale: 'it-IT', hasTouch: true});
    page.setDefaultTimeout(10_000);
    page.errors = [];
    page.on('pageerror', error => page.errors.push(String(error)));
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
        if (!canvas || !main.transformer || !main.history || !main.cubeHelper) return false;
        const {x, y, width, height} = canvas.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2) === canvas;
    }, null, {timeout: 40_000});
    await page.evaluate(() => {
        // Nobody looks at the scene here.
        main.renderer.render = (scene, camera) => {
            scene.updateMatrixWorld();
            camera.updateMatrixWorld();
        };
        window.panel = angular.element(document.getElementById('mesh-properties-box')).scope();
        window.pause = time => new Promise(resolve => setTimeout(resolve, time));
        // The view moves only when the case says so: a slow computer changes nothing.
        const advance = TWEEN.update;
        let ahead = 0, due = 0;
        TWEEN.update = () => {
            const time = due;
            due = 0;
            if (time) move(time);
            return !!TWEEN.getAll().length;
        };
        // A computer that draws slowly: at the next press a step of the view is already due.
        window.lag = time => window.addEventListener('pointerdown', () => { due = time; }, {capture: true, once: true});
        window.move = time => {
            ahead += time;
            advance.call(TWEEN, performance.now() + ahead);
            main.render();
        };
        window.arrive = () => { while (TWEEN.getAll().length) move(500); ahead = 0; };
        window.tool = () => [...document.querySelectorAll('button[data-tool="settings"]')].find(button => button.offsetParent);
        window.choose = solid => main.$apply(() => {
            main.deselectAll();
            if (!solid) return;
            main.selectedObjects = [solid];
            main.selectObjects();
        });
        window.openSettings = async solid => {
            choose(solid);
            tool().click();
            while (panel.actualObject !== solid || !panel.meshProperties.type) await pause(5);
        };
        window.closeSettings = () => (document.querySelector('#mesh-properties-box .pyramid-inspector-v2-back') || tool()).click();
        // Two boxes off the grid, the view as at the start, nothing chosen.
        window.build = async () => {
            if (main.activeContextualTool) closeSettings();
            await pause(20);
            arrive();
            main.$apply(() => {
                main.deselectAll();
                [...main.sceneObjects].forEach(object => main.deleteObject(object));
                for (const x of [-25.3, 25.3]) {
                    const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 30, 20), new THREE.MeshLambertMaterial({color: 0xe74c3c}));
                    mesh.position.set(x, 15, 0.4);
                    mesh.rawTransform = {translation: mesh.position.clone(), rotation: mesh.rotation.clone(), scale: mesh.scale.clone()};
                    main.addObject(mesh, mesh.rawTransform);
                }
                main.history = {states: [], actualState: -1};
                main.initHistory(true, undefined, {commitImmediately: true});
            });
            main.orbit.target.set(0, 0, 0);
            main.camera.position.set(0, 200, 225);
            for (let i = 0; i < 5; i++) main.render();
        };
        window.drawn = (point, renderer = main.renderer, camera = main.camera) => {
            const box = renderer.domElement.getBoundingClientRect();
            const {x, y} = point.clone().project(camera);
            return [box.x + (x + 1) * box.width / 2, box.y + (1 - y) * box.height / 2];
        };
        const centre = solid => solid.getWorldPosition(new THREE.Vector3());
        // From left to right: the scene puts last the one that was chosen.
        window.solids = () => [...main.sceneObjects].sort((one, other) => centre(one).x - centre(other).x);
        // The middle of the upper face: the pointer is above the height at which the solid slides.
        window.upper = index => drawn(centre(solids()[index]).add(new THREE.Vector3(0, 15, 0)));
        window.face = name => drawn(centre(main.cubeHelper.intersectables.find(face => face.name === name)), main.rendererCube, main.cameraCube);
        window.look = async () => {
            await pause(30); // History is written ten milliseconds after a gesture.
            return {
                places: solids().map(solid => centre(solid).toArray().map(value => +value.toFixed(3))),
                chosen: main.selectedObjects.map(solid => solids().indexOf(solid)),
                open: main.activeContextualTool === 'settings' ? solids().indexOf(panel.actualObject) : null,
                view: main.camera.position.toArray().map(value => +value.toFixed(3) || 0),
                step: main.history.actualState
            };
        };
    });
    return page;
}

const look = page => page.evaluate(() => look());
const upper = (page, index) => page.evaluate(index => upper(index), index);
const beside = ([x, y], [right, down]) => [x + right, y + down];
const far = ([x, y], [right, down]) => Math.hypot(x - right, y - down);

async function devices(page) {
    const session = await page.context().newCDPSession(page);
    const touch = (type, ...points) =>
        session.send('Input.dispatchTouchEvent', {type, touchPoints: points.map(([x, y], id) => ({x, y, id}))});
    return [{
        name: 'mouse',
        press: async point => { await page.mouse.move(...point); await page.mouse.down(); },
        move: point => page.mouse.move(...point),
        leave: () => page.mouse.up()
    }, {
        name: 'finger',
        press: point => touch('touchStart', point),
        move: point => touch('touchMove', point),
        leave: () => touch('touchEnd')
    }];
}

// A person holds the button for about a tenth of a second. Meanwhile the hand, or the view, may move.
async function click(page, device, point, {tremble, view = 0} = {}) {
    await device.press(point);
    await page.evaluate(async view => {
        if (view) move(view);
        await pause(100);
    }, view);
    if (tremble) await device.move(beside(point, tremble));
    await device.leave();
}

async function drag(page, device, [x, y], [right, down], steps) {
    await device.press([x, y]);
    await page.evaluate(() => pause(100));
    for (let step = 1; step <= steps; step++) await device.move([x + right * step / steps, y + down * step / steps]);
    await device.leave();
}

test('Clicks in the scene in Chrome', async t => {
    const browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    t.after(() => browser.close());
    const page = await boot(browser);
    const both = await devices(page), [mouse] = both;

    // How the view starts to move by itself, and how long before it is on its way.
    const ways = {
        'goes home': async () => page.evaluate(() => {
            main.camera.position.set(90, 120, 160);
            for (let i = 0; i < 5; i++) main.render();
            main.goHome();
            move(100);
        }),
        'goes to a face of the ViewCube': async () => {
            await page.mouse.click(...await page.evaluate(() => face('center-top-center')));
            await page.evaluate(() => move(100));
        },
        'comes back from Properties': async () => page.evaluate(async () => {
            await openSettings(solids()[0]);
            arrive();
            closeSettings();
            await pause(20);
            for (const from = main.camera.position.clone(); main.camera.position.distanceTo(from) < 5;) move(50);
        })
    };
    for (const device of both) for (const [way, start] of Object.entries(ways)) {
        await t.test(`a click with the ${device.name} chooses a solid while the view ${way}`, async () => {
            await page.evaluate(() => build());
            const before = await look(page);
            await start();
            const {view} = await look(page);
            await click(page, device, await upper(page, 1), {view: 150});
            const after = await look(page);
            assert.notDeepEqual(after.view, view, 'the view has moved meanwhile');
            assert.deepEqual([after.chosen, after.places, after.step], [[1], before.places, before.step]);
        });
    }

    for (const device of both) await t.test(`a click with the ${device.name} chooses a solid when the computer draws slowly`, async () => {
        await page.evaluate(() => build());
        await ways['comes back from Properties']();
        const {view} = await look(page);
        await page.evaluate(() => lag(150));
        await click(page, device, await upper(page, 1));
        const after = await look(page);
        assert.notDeepEqual(after.view, view, 'the view has moved meanwhile');
        assert.deepEqual(after.chosen, [1]);
    });

    await t.test('with Shift held a click adds the solid that was under the pointer at the press', async () => {
        await page.evaluate(() => build());
        await ways['comes back from Properties']();
        const point = await upper(page, 1);
        await page.keyboard.down('Shift');
        await click(page, mouse, point, {view: 1000});
        await page.keyboard.up('Shift');
        assert.ok(far(await upper(page, 1), point) > 60, 'the solid is no longer under the pointer');
        assert.deepEqual((await look(page)).chosen, [0, 1]);
    });

    for (const device of both) await t.test(`a click with the ${device.name} on the empty plane leaves nothing chosen, even if a solid comes under the pointer`, async () => {
        await page.evaluate(() => build());
        const point = await upper(page, 1); // Where the solid will be again once the view has come back.
        await ways['comes back from Properties']();
        assert.ok(far(await upper(page, 1), point) > 60, 'the solid is elsewhere at the press');
        await click(page, device, point, {view: 1000});
        assert.ok(far(await upper(page, 1), point) < 5, 'the solid is under the pointer at the release');
        assert.deepEqual((await look(page)).chosen, []);
    });

    for (const device of both) await t.test(`Properties passes to the solid clicked with the ${device.name} while the view goes to the first`, async () => {
        await page.evaluate(async () => {
            await build();
            await openSettings(solids()[0]);
            for (const from = main.camera.position.clone(); main.camera.position.distanceTo(from) < 5;) move(50);
        });
        const point = await upper(page, 1);
        await click(page, device, point, {view: 400});
        assert.ok(far(await upper(page, 1), point) > 60, 'the solid is no longer under the pointer');
        assert.equal((await look(page)).open, 1);
    });

    for (const device of both) await t.test(`a click with a trembling ${device.name === 'mouse' ? 'hand' : 'finger'}`, async () => {
        await page.evaluate(() => build());
        const before = await look(page);
        await click(page, device, await upper(page, 1), {tremble: [2, 2]});
        assert.deepEqual(await look(page), {...before, chosen: [1]}, 'on a solid: chosen, and where it was');
        await click(page, device, plane, {tremble: [-2, 2]});
        assert.deepEqual(await look(page), before, 'on the workplane: nothing chosen, and the view still');
        await page.evaluate(async () => {
            await openSettings(solids()[0]);
            arrive();
        });
        await click(page, device, await upper(page, 1), {tremble: [0, -2]});
        assert.equal((await look(page)).open, 1, 'with Properties open');
    });

    await t.test('a face of the ViewCube clicked with a trembling hand', async () => {
        await page.evaluate(() => build());
        await click(page, mouse, await page.evaluate(() => face('center-top-center')), {tremble: [2, 1]});
        await page.evaluate(() => arrive());
        assert.deepEqual((await look(page)).view, [0, 200, 0.01]);
    });

    for (const device of both) await t.test(`a drag with the ${device.name} turns the view as much as the pointer moves, and leaves the choice`, async () => {
        const turned = [];
        for (const steps of [1, 40]) {
            await page.evaluate(async () => {
                await build();
                choose(solids()[0]);
            });
            const {view} = await look(page);
            await drag(page, device, plane, [40, 0], steps);
            const after = await look(page);
            assert.notDeepEqual(after.view, view);
            assert.deepEqual(after.chosen, [0]);
            turned.push(after.view);
        }
        assert.deepEqual(turned[1], turned[0], 'the first pixels are not lost');
    });

    for (const device of both) await t.test(`a solid dragged with the ${device.name} stays under the pointer`, async () => {
        await page.evaluate(async () => {
            await build();
            main.modelerSettings.snap = false;
        });
        const before = await look(page), point = await upper(page, 1), way = [31, 17];
        // Where the pointer meets the height at which the solid slides.
        const held = ([x, y]) => page.evaluate(([x, y]) => {
            const box = main.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster();
            ray.setFromCamera({x: 2 * (x - box.x) / box.width - 1, y: 1 - 2 * (y - box.y) / box.height}, main.camera);
            return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -15), new THREE.Vector3()).toArray();
        }, [x, y]);
        const [from, to] = [await held(point), await held(beside(point, way))];
        // Along the whole way: a jump at the first step would be seen even if the last one is right.
        await device.press(point);
        await page.evaluate(() => pause(100));
        const places = [];
        for (let step = 1; step <= 8; step++) {
            await device.move(beside(point, way.map(part => part * step / 8)));
            places.push((await look(page)).places[1]);
        }
        await device.leave();
        const after = await look(page);
        await page.evaluate(() => { main.modelerSettings.snap = true; });
        const moved = after.places[1].map((value, axis) => value - before.places[1][axis]);
        assert.ok(moved.every((value, axis) => Math.abs(value - (to[axis] - from[axis])) < 0.1), JSON.stringify({moved, from, to}));
        const first = Math.hypot(...places[0].map((value, axis) => value - before.places[1][axis]));
        assert.ok(first < Math.hypot(...moved) / 8 + 0.5, `the first step moves it by ${first} mm`);
        assert.deepEqual([after.chosen, after.step], [[1], before.step + 1]);
        assert.deepEqual(after.places[0], before.places[0]);
    });

    assert.deepEqual(page.errors, []);
});
