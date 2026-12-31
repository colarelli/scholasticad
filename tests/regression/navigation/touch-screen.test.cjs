'use strict';

// On a computer with a touch screen the same person uses the mouse and the finger, one after the other.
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
const plane = [250, 620]; // On the workplane, far from the solids and from the panels.

async function boot(browser, hasTouch) {
    const html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    const page = await browser.newPage({viewport: {width: 1366, height: 768}, locale: 'it-IT', hasTouch});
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
        if (!canvas || !main.transformer || !main.history) return false;
        const {x, y, width, height} = canvas.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2) === canvas;
    }, null, {timeout: 40_000});
    assert.equal(await page.evaluate(() => 'ontouchstart' in document.documentElement), hasTouch);
    await page.evaluate(() => {
        // Nobody looks at the scene here.
        main.renderer.render = (scene, camera) => {
            scene.updateMatrixWorld();
            camera.updateMatrixWorld();
        };
        window.view = main.camera.position.clone();
        // The scene listens as at the start, whatever the case before has left.
        window.listen = () => {
            for (const [type, listener] of Object.entries({keydown: 'onKeyDown', keyup: 'onKeyUp', mousedown: 'onWindowMouseDown',
                mouseup: 'onWindowMouseUp', touchstart: 'onWindowMouseDown', touchend: 'onWindowMouseUp'})) window.addEventListener(type, main[listener]);
            main.touchDown = false;
        };
        // Two cubes, the only solids of the project.
        window.build = () => main.$apply(() => {
            main.deselectAll();
            [...main.sceneObjects].forEach(object => main.deleteObject(object));
            for (const x of [-40, 40]) {
                const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshLambertMaterial({color: 0xe74c3c}));
                mesh.position.set(x, 10, 0);
                mesh.rawTransform = {
                    translation: mesh.position.clone(), rotation: mesh.rotation.clone(), scale: mesh.scale.clone()
                };
                main.addObject(mesh, mesh.rawTransform);
            }
            main.history = {states: [], actualState: -1};
            main.initHistory(true, undefined, {commitImmediately: true});
        });
        const centre = solid => solid.getWorldPosition(new THREE.Vector3());
        // From left to right. The project opened again has other names.
        window.solids = () => [...main.sceneObjects].sort((one, other) => centre(one).x - centre(other).x);
        window.drawn = point => {
            const box = main.renderer.domElement.getBoundingClientRect();
            point.project(main.camera);
            return [box.x + (point.x + 1) * box.width / 2, box.y + (1 - point.y) * box.height / 2];
        };
        window.look = () => {
            main.scene.updateMatrixWorld(true);
            return {
                places: solids().map(solid => centre(solid).toArray().map(value => +value.toFixed(3) || 0)),
                chosen: main.selectedObjects.map(solid => solids().indexOf(solid)),
                camera: main.camera.position.toArray().map(value => +value.toFixed(3) || 0),
                step: main.history.actualState
            };
        };
    });
    return page;
}

// History is written ten milliseconds after a gesture: a later timer of the page always finds it.
const look = page => page.evaluate(() => new Promise(resolve => setTimeout(() => resolve(look()), 20)));
const spot = (page, index) => page.evaluate(index => drawn(solids()[index].getWorldPosition(new THREE.Vector3())), index);
const handle = (page, axis) => page.evaluate(axis => {
    const picker = main.transformer.getGizmos().translate.pickers.children.find(child => child.name === axis);
    picker.geometry.computeBoundingBox();
    const {min, max} = picker.geometry.boundingBox;
    picker.updateMatrixWorld(true);
    return drawn(min.clone().add(max).multiplyScalar(0.5).applyMatrix4(picker.matrixWorld));
}, axis);

async function devices(page) {
    const session = await page.context().newCDPSession(page);
    const touch = (type, ...points) =>
        session.send('Input.dispatchTouchEvent', {type, touchPoints: points.map(([x, y], id) => ({x, y, id}))});
    const mouse = {
        name: 'mouse',
        tap: point => page.mouse.click(...point),
        press: async point => { await page.mouse.move(...point); await page.mouse.down(); },
        move: point => page.mouse.move(...point),
        leave: () => page.mouse.up()
    };
    const finger = {
        name: 'finger',
        touch,
        tap: point => page.touchscreen.tap(...point),
        press: point => touch('touchStart', point),
        move: point => touch('touchMove', point),
        leave: () => touch('touchEnd')
    };
    for (const device of [mouse, finger]) {
        device.drag = async ([x, y], [right, down]) => {
            await device.press([x, y]);
            await page.waitForTimeout(100); // A solid follows the pointer only a moment after the press.
            for (const part of [0.25, 0.5, 0.75, 1]) await device.move([x + right * part, y + down * part]);
            await device.leave();
        };
    }
    return {mouse, finger};
}

// The scene listens: a tap chooses a solid and one on the workplane lets it go, a drag moves it and nothing else.
async function assertListens(page, device, when) {
    const told = `${device.name}, ${when}`;
    const {step} = await look(page);
    await device.tap(plane);
    assert.deepEqual((await look(page)).chosen, [], `${told}: a tap on the workplane`);
    await device.tap(await spot(page, 1));
    assert.deepEqual((await look(page)).chosen, [1], `${told}: a tap on a solid`);
    await device.tap(plane);
    assert.equal((await look(page)).step, step, `${told}: a tap changes nothing`);
    await assertDrags(page, device, when);
}

// An arrow moves the chosen solid when it goes down and writes the step when it comes up, then Undo takes it back.
async function assertKeys(page, when) {
    const before = await look(page);
    await page.keyboard.press('ArrowRight');
    const moved = await look(page);
    assert.notDeepEqual(moved.places, before.places, `an arrow, ${when}`);
    assert.equal(moved.step, before.step + 1, `the step of an arrow, ${when}`);
    await page.keyboard.press('Control+z');
    await assert.doesNotReject(page.waitForFunction(step => main.history.actualState === step, before.step, {timeout: 3000}), `Undo, ${when}`);
    assert.deepEqual((await look(page)).places, before.places, `Undo, ${when}`);
}

async function assertDrags(page, device, when, index = 0) {
    const told = `${device.name}, ${when}: a solid dragged`;
    const before = await look(page);
    await device.drag(await spot(page, index), [30, 25]);
    const after = await look(page);
    assert.notDeepEqual(after.places[index], before.places[index], told);
    assert.deepEqual(after, {...before, places: before.places.with(index, after.places[index]), chosen: [index], step: before.step + 1}, told);
}

const windows = {
    'Impostazioni': {
        open: page => page.evaluate(() => main.$apply(() => main.openPreferencesModal())),
        confirm: page => page.locator('.modal [ng-click="ok()"]:visible').click()
    },
    'Salva ed esporta progetto': {
        open: page => page.evaluate(() => main.$apply(() => main.exportProject())),
        confirm: page => page.locator('.modal [data-format=spj]').click()
    },
    'Salva ed esporta selezione': {
        open: page => page.evaluate(() => main.$apply(() => main.exportSelected())),
        confirm: page => page.locator('.modal [data-format=spj]').click()
    },
    'Immagine di sfondo': {
        open: page => page.evaluate(() => main.$apply(() => main.openBackgroundImageModal())),
        confirm: page => page.locator('.modal [ng-click="applyBackgroundImages()"]').click()
    },
    'Condividi': {
        open: page => page.evaluate(() => main.$apply(() => {
            main.shareAccess = {enabled: true, unlocked: true, sessionPassword: 'prova'};
            main.shareProjectUrl();
        }))
    },
    'Apri / importa': {
        open: page => page.evaluate(() => main.$apply(() => main.importProject())),
        confirm: async page => {
            const project = await page.evaluate(() => JSON.stringify(main.buildSPJData(false)));
            await page.locator('#importInput').setInputFiles({name: 'Prova.spj', mimeType: 'application/json', buffer: Buffer.from(project)});
            await page.evaluate(() => { window.replaced = main.history; });
            await page.locator('.modal [ng-click="upload()"]').click();
            await page.waitForFunction(() => main.history !== replaced && main.history.states.length === 1);
        }
    }
};

for (const hasTouch of [true, false]) {
    test(`Choosing and dragging solids in Chrome, ${hasTouch ? 'with' : 'without'} a touch screen`, async t => {
        const browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
            args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
        t.after(() => browser.close());
        const page = await boot(browser, hasTouch);
        const {mouse, finger} = await devices(page);
        const used = hasTouch ? [mouse, finger] : [mouse];

        await t.test('at the start', async () => {
            await page.evaluate(() => build());
            for (const device of used) await assertListens(page, device, 'at the start');
            await assertKeys(page, 'at the start');
        });
        for (const [name, {open, confirm}] of Object.entries(windows)) {
            for (const [way, close] of [['closed', async () => page.locator('.modal [ng-click="cancel()"]:visible').last().click()], ['confirmed', confirm]]) {
                if (!close) continue;
                await t.test(`${name}, ${way}`, async () => {
                    await page.evaluate(() => { listen(); build(); });
                    await mouse.tap(await spot(page, 1));
                    const before = await look(page);
                    assert.deepEqual(before.chosen, [1]);
                    await open(page);
                    const title = page.locator('.modal .modal-title:visible').first();
                    await title.click();
                    await page.waitForTimeout(350); // The window comes down.
                    await page.keyboard.press('ArrowRight');
                    assert.deepEqual(await look(page), before, 'a click or a key on the window does not reach the scene');
                    await close(page);
                    await page.locator('.modal').first().waitFor({state: 'detached'});
                    for (const device of used) await assertListens(page, device, `after «${name}» ${way}`);
                    await assertKeys(page, `after «${name}» ${way}`);
                });
            }
        }

        // A press is a new one whatever became of the last: with the finger, and then with the mouse.
        const endings = {
            'the finger has turned the view': async () => {
                const {camera} = await look(page);
                await finger.drag(plane, [60, 20]);
                assert.notDeepEqual((await look(page)).camera, camera);
            },
            'the finger has moved a handle': async () => {
                await finger.tap(await spot(page, 1));
                const {step} = await look(page);
                await finger.drag(await handle(page, 'X'), [40, 0]);
                assert.equal((await look(page)).step, step + 1);
            },
            'the finger has moved the guides': async () => {
                const guides = () => main.scene.getObjectByName('ruler-control').getWorldPosition(new THREE.Vector3());
                await page.evaluate(() => main.$apply(() => main.ruler.toggle()));
                const before = await page.evaluate(`(${guides})().toArray()`);
                await finger.drag(await page.evaluate(`drawn((${guides})())`), [40, 20]);
                assert.notDeepEqual(await page.evaluate(`(${guides})().toArray()`), before);
                await page.evaluate(() => main.$apply(() => main.ruler.toggle()));
            },
            'the finger has drawn a selection box': async () => {
                await page.locator('button.marquee').tap();
                const [x, y] = await spot(page, 1);
                await finger.drag([x - 60, y - 60], [120, 120]);
                assert.deepEqual((await look(page)).chosen, [1]);
                await page.locator('button.pointer').tap();
            },
            'the device has taken the finger away': async () => {
                await finger.press(plane);
                await finger.move([plane[0] + 30, plane[1]]);
                await finger.touch('touchCancel');
            }
        };
        for (const [name, end] of hasTouch ? Object.entries(endings) : []) {
            await t.test(`a solid is dragged after ${name}`, async () => {
                await page.evaluate(() => { listen(); build(); });
                for (const device of used) {
                    await end();
                    await assertDrags(page, device, `after ${name}`);
                    await device.tap(plane);
                }
            });
        }
        if (hasTouch) await t.test('a second finger does not take the solid that is under the first one', async () => {
            await page.evaluate(() => {
                listen();
                build();
                main.camera.position.copy(view);
                main.orbit.update();
                main.camera.updateMatrixWorld();
            });
            await finger.tap(await spot(page, 0));
            const {places, chosen, step} = await look(page);
            assert.deepEqual(chosen, [0]);
            const [x, y] = await spot(page, 1);
            // The first finger turns the view and stops over the other solid.
            await finger.press([x, y + 60]);
            for (const far of [40, 20, 0]) await finger.move([x, y + far]);
            const now = await spot(page, 1);
            assert.ok(Math.hypot(now[0] - x, now[1] - y) < 20, 'over the solid');
            await finger.touch('touchStart', [x, y], plane);
            await page.waitForTimeout(100);
            assert.deepEqual((await look(page)).chosen, chosen, 'with two fingers');
            await finger.touch('touchEnd', [x, y]);
            for (const far of [10, 20, 30]) await finger.move([x + far, y]);
            await finger.leave();
            const after = await look(page);
            assert.deepEqual([after.places, after.step], [places, step]);
            await assertDrags(page, finger, 'after two fingers', 1);
        });
        assert.deepEqual(page.errors, []);
    });
}
