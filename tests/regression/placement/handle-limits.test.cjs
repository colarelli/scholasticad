'use strict';

// The handles keep a solid on the workplane, and no larger than it. A project can bring a workplane of another size.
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
// Width, height and depth. The CAD starts with 250 for all three.
const large = [500, 400, 600], small = [120, 80, 100];
// A cube of 20 mm near the farthest corner: on the large workplane it is far outside the usual one.
const corner = ([width, height, depth]) => [width / 2 - 30, height - 30, depth / 2 - 30];
const project = plane => JSON.stringify({
    objects: [{
        metadata: {version: 4.5, type: 'Object', generator: 'Object3D.toJSON'},
        geometries: [{uuid: 'cube', type: 'BoxGeometry', width: 20, height: 20, depth: 20}],
        materials: [{uuid: 'red', type: 'MeshLambertMaterial', color: 0xe74c3c, vertexColors: 1}],
        object: {uuid: 'solid', type: 'Mesh', name: 'mesh1', geometry: 'cube', material: 'red',
            matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...corner(plane), 1]},
        transformations: []
    }],
    backgrounds: null, gridSize: {w: plane[0], h: plane[2]}, maxPlaneHeight: plane[1], journalEntries: []
});
let browser, html;

before(async () => {
    html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
});
after(() => browser?.close());

// "served" holds the files of the server, "stored" what the browser remembers.
async function boot(t, {served = {}, stored = {}, hash = ''} = {}) {
    const context = await browser.newContext({viewport: {width: 1366, height: 768}, locale: 'it-IT'});
    t.after(() => context.close());
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.errors = [];
    page.on('pageerror', error => page.errors.push(error.message));
    page.on('dialog', dialog => dialog.accept().catch(() => {}));
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        if (served[url.pathname]) {
            if (hash) await started(page); // A shared link waits for the scene only a few seconds.
            return route.fulfill({body: served[url.pathname]});
        }
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        const found = file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
        return route.fulfill(found ? {path: file} : {status: 404});
    });
    await page.addInitScript(stored => Object.entries(stored).forEach(entry => localStorage.setItem(...entry)), stored);
    await page.goto(host + '/index.php' + hash, {timeout: 40_000});
    await ready(page);
    return page;
}

const started = page => page.waitForFunction(() => {
    window.main = window.angular?.element(document.getElementById('main')).scope();
    return !!main?.renderer?.domElement?.clientWidth && main.history.states.length && main.loadedFonts?.['lato-regular'] &&
        !document.querySelector('.total')?.classList.contains('hided');
}, null, {timeout: 40_000});

async function ready(page) {
    await started(page);
    await page.addStyleTag({content: '* {transition: none !important; animation: none !important}'});
    await page.evaluate(() => {
        // Nobody looks at the scene here.
        main.renderer.render = (scene, camera) => {
            scene.updateMatrixWorld();
            camera.updateMatrixWorld();
        };
        // Where a point of the scene is drawn on the page.
        window.drawn = point => {
            const box = main.renderer.domElement.getBoundingClientRect();
            point.project(main.camera);
            return [box.x + (point.x + 1) * box.width / 2, box.y + (1 - point.y) * box.height / 2];
        };
        window.solidBox = () => {
            const [{geometry, matrixWorld}] = main.sceneObjects;
            main.scene.updateMatrixWorld(true);
            return new THREE.Box3().setFromPoints(geometry.vertices.map(vertex => vertex.clone().applyMatrix4(matrixWorld)));
        };
        // One solid of the given size, and nothing else.
        window.put = (size, centre) => {
            main.deselectAll();
            [...main.sceneObjects].forEach(object => main.deleteObject(object));
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshLambertMaterial({color: 0xe74c3c}));
            mesh.position.set(...centre);
            mesh.rawTransform = {translation: mesh.position.clone(), rotation: mesh.rotation.clone(), scale: mesh.scale.clone()};
            main.addObject(mesh, mesh.rawTransform);
            main.history = {states: [], actualState: -1};
            main.initHistory(true, undefined, {commitImmediately: true});
        };
    });
}

// Centre and size of the solid, when the gesture is over: History is written shortly after it.
async function state(page) {
    await page.waitForTimeout(40);
    return page.evaluate(() => {
        const round = vector => vector.toArray().map(value => +value.toFixed(3) || 0), box = solidBox();
        return {centre: round(box.getCenter(new THREE.Vector3())), size: round(box.getSize(new THREE.Vector3()))};
    });
}

// Looks at the solid from a distance that leaves room for its handles, and clicks it. A new choice shows them all.
async function select(page) {
    const point = await page.evaluate(() => {
        const box = solidBox(), centre = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length();
        main.deselectAll();
        main.cancelCameraMotion();
        main.orbit.center.copy(centre);
        main.camera.position.set(1, 1, 1.3).setLength(150 + 1.6 * size).add(centre);
        main.camera.lookAt(centre);
        main.render();
        return drawn(centre);
    });
    // After a window closes, the scene takes a second to listen to the mouse again.
    for (const end = Date.now() + 10_000; !await page.evaluate(() => main.selectedObjects.length); await page.waitForTimeout(50)) {
        assert.ok(Date.now() < end, 'the solid is not selected');
        await page.mouse.click(...point);
    }
}

// Presses a handle of the solid and drags it by the given millimetres.
async function drag(page, mode, axis, distance = 0) {
    await select(page);
    const [from, to] = await page.evaluate(({mode, axis, distance}) => {
        const picker = main.transformer.getGizmos()[mode].pickers.children.find(child => child.name === axis);
        picker.geometry.computeBoundingBox();
        picker.updateMatrixWorld(true);
        const point = picker.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(picker.matrixWorld);
        const moved = point.clone();
        moved[axis.toLowerCase()] += distance;
        return [drawn(point), drawn(moved)];
    }, {mode, axis, distance});
    await page.mouse.move(...from);
    await page.mouse.down();
    assert.deepEqual(await page.evaluate(() => [main.transforming, main.transformer.getMode(), main.transformer.axis]), [true, mode, axis]);
    if (distance) await page.mouse.move(...to, {steps: 5});
    await page.mouse.up();
    return state(page);
}

// Writes a length in the open field of a handle, then presses the given keys.
async function type(page, axis, value, ...keys) {
    const field = page.locator(`#scale-label-${axis}.show .input-number`);
    await field.fill(String(value));
    for (const key of keys) await field.press(key);
    return field;
}

// What the handles do on a workplane. The solid is the cube near the corner.
async function check(t, page, plane) {
    const [width] = plane, [, ...others] = corner(plane), centre = [0, plane[1] / 2, 0];
    assert.deepEqual(await page.evaluate(() => [main.gridSize.w, main.maxPlaneHeight, main.gridSize.h]), plane);
    assert.deepEqual((await state(page)).centre, corner(plane));

    await t.test('a solid follows the arrow as far as the edge', async () => {
        const edge = width / 2 - 10;
        assert.deepEqual((await drag(page, 'translate', 'X', 60)).centre, [edge, ...others]);
        const {centre: [x, ...rest]} = await drag(page, 'translate', 'X', -20);
        assert.ok(edge - x > 10 && edge - x < 30, `it moved by ${edge - x} mm instead of 20`);
        assert.deepEqual(rest, others);
    });

    await t.test('a solid grows until it is as large as the workplane', async () => {
        for (const missing of [50, 0]) {
            const size = plane.map(side => side - missing);
            await page.evaluate(([size, centre]) => put(size, centre), [size, centre]);
            for (const [index, axis] of ['X', 'Y', 'Z'].entries()) {
                const {size: {[index]: side}} = await drag(page, 'scale', axis, 20);
                if (missing) assert.ok(side > size[index] + 5, `${axis} went from ${size[index]} to ${side} mm`);
                else assert.equal(side, size[index], axis);
            }
        }
    });

    await t.test('a typed length is no larger than the workplane', async () => {
        await page.evaluate(centre => put([20, 20, 20], centre), centre);
        await drag(page, 'scale', 'X');
        const field = await type(page, 'X', width - 1, 'ArrowUp', 'ArrowUp');
        assert.equal(await field.inputValue(), String(width), 'the arrow keys stop there too');
        await type(page, 'X', 9999, 'Tab');
        await type(page, 'Y', 9999, 'Tab');
        await type(page, 'Z', 9999, 'Enter');
        assert.deepEqual((await state(page)).size, plane);
    });
    assert.deepEqual(page.errors, []);
}

const filled = page => page.waitForFunction(() => main.sceneObjects.length && !main.importingSPJ);
const near = (page, plane) => page.evaluate(centre => put([20, 20, 20], centre), corner(plane));

test('the handles know the workplane of the project', {timeout: 180_000}, async t => {
    const page = await boot(t);
    const resume = async () => {
        await page.evaluate(() => new Promise((resolve, reject) =>
            main.saveToLocalStorage(false, true, error => error ? reject(error) : resolve())));
        await page.reload({timeout: 40_000});
        await ready(page);
        await filled(page);
    };
    const settings = async (fill, button) => {
        await page.locator('[ng-click="openPreferencesModal()"]:visible').first().click();
        await fill();
        await page.locator(`.modal-footer [data-sch-i18n-text="preferences.${button}"]`).click();
        await page.locator('.modal-dialog').waitFor({state: 'detached'});
    };

    await page.locator('[ng-click="importProject()"]:visible').first().click();
    await page.locator('#importInput').setInputFiles({name: 'Piano.spj', mimeType: 'text/plain', buffer: Buffer.from(project(large))});
    await page.locator('.modal-body').getByText('Piano.spj').waitFor();
    await page.locator('.modal-footer [data-sch-i18n-text="import.confirm"]').click();
    await page.locator('.modal-dialog').waitFor({state: 'detached'});
    await filled(page);
    await t.test('opened from a file', t => check(t, page, large));

    await near(page, large);
    await resume();
    await t.test('resumed from the browser', t => check(t, page, large));

    await settings(async () => {
        await page.locator('#preferences-workspace-preset').selectOption('1');
        for (const [index, field] of ['workplane-width', 'maximum-height', 'workplane-depth'].entries()) {
            await page.locator('#preferences-' + field).fill(String(small[index]));
        }
    }, 'save');
    await near(page, small);
    await t.test('made smaller in Settings', t => check(t, page, small));

    await near(page, small);
    await resume();
    await t.test('resumed on the smaller one', t => check(t, page, small));

    // An emptied field leaves the workplane without a width, even if the window is then cancelled.
    await settings(() => page.locator('#preferences-workplane-width').fill(''), 'cancel');
    await t.test('left without a width in Settings', async () => {
        assert.equal(await page.evaluate(() => main.gridSize.w), null);
        // The scene brings any solid here as soon as it is chosen, with its handles.
        await page.evaluate(() => put([20, 20, 20], [10, 10, 0]));
        assert.ok((await drag(page, 'scale', 'X', 20)).size[0] > 25, 'a solid still grows');
        await drag(page, 'scale', 'X');
        await type(page, 'X', 30, 'Enter');
        assert.equal((await state(page)).size[0], 30, 'and takes the typed length');
    });

    // The workplane changes as soon as a printer is chosen, even if the window is then cancelled.
    await settings(() => page.locator('#preferences-workspace-preset').selectOption('7'), 'cancel');
    const shown = await page.evaluate(() => [main.gridSize.w, main.maxPlaneHeight, main.gridSize.h]);
    await near(page, shown);
    await t.test('of a printer looked at in Settings', t => check(t, page, shown));
});

test('and that of a project opened at startup', {timeout: 90_000}, async t => {
    const page = await boot(t, {served: {'/progetti/Piano.spj': project(large)}, stored: {openInSugracad: '/progetti/Piano.spj'}});
    await filled(page);
    await check(t, page, large);
});

test('and that of a shared link', {timeout: 90_000}, async t => {
    const key = await crypto.subtle.generateKey({name: 'AES-GCM', length: 128}, true, ['encrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, Buffer.from(project(large)));
    const {k} = await crypto.subtle.exportKey('jwk', key);
    const page = await boot(t, {served: {'/index.php/api/share.php': Buffer.concat([iv, Buffer.from(sealed)])},
        hash: `#share=${'a'.repeat(32)},${k}`});
    await filled(page);
    await check(t, page, large);
});
