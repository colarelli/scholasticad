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

// A selected box of 20 mm at the centre of the workplane, after one step of History.
async function boot(browser) {
    const html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    const page = await browser.newPage({viewport: {width: 1200, height: 800}});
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
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20),
            new THREE.MeshLambertMaterial({color: 0xe74c3c}));
        mesh.position.y = 10;
        mesh.rawTransform = {
            translation: mesh.position.clone(), rotation: mesh.rotation.clone(), scale: mesh.scale.clone()
        };
        main.addObject(mesh, mesh.rawTransform);
        main.initHistory(true, undefined, {commitImmediately: true});
        main.camera.position.set(170, 140, 230);
        main.render();
    });
    await select(page);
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

// Presses a handle where it is drawn and drags it by the given pixels.
async function drag(page, mode, axis, x = 0, y = 0) {
    const point = await page.evaluate(({mode, axis}) => {
        const picker = main.transformer.getGizmos()[mode].pickers.children.find(child => child.name === axis);
        picker.geometry.computeBoundingBox();
        const {min, max} = picker.geometry.boundingBox;
        const point = min.clone().add(max).multiplyScalar(0.5);
        picker.updateMatrixWorld(true);
        point.applyMatrix4(picker.matrixWorld).project(main.camera);
        const box = main.renderer.domElement.getBoundingClientRect();
        return [box.x + (point.x + 1) * box.width / 2, box.y + (1 - point.y) * box.height / 2];
    }, {mode, axis});
    await page.mouse.move(...point);
    await page.mouse.down();
    assert.deepEqual(await page.evaluate(() => [main.transforming, main.transformer.getMode(), main.transformer.axis]),
        [true, mode, axis]);
    if (x || y) await page.mouse.move(point[0] + x, point[1] + y, {steps: 5});
    await page.mouse.up();
}

// History is written shortly after a gesture.
async function state(page) {
    return page.evaluate(() => new Promise(resolve => setTimeout(() => {
        const object = main.sceneObjects[0];
        object.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(object);
        resolve({
            step: main.history.actualState,
            steps: main.history.states.length,
            x: +((box.min.x + box.max.x) / 2).toFixed(3),
            width: +(box.max.x - box.min.x).toFixed(3)
        });
    }, 20)));
}

async function recover(page, keys, step) {
    await page.keyboard.press(keys);
    await page.waitForFunction(step => main.history.actualState === step, step);
}

test('Undo and Redo after using the handles in Chrome', async t => {
    const browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    t.after(() => browser.close());
    const page = await boot(browser);
    const created = await state(page);

    await t.test('a click that moves nothing adds no step and keeps Redo', async () => {
        await drag(page, 'translate', 'X', 60, 10);
        const moved = await state(page);
        assert.equal(moved.step, created.step + 1);
        assert.notEqual(moved.x, created.x);
        await drag(page, 'scale', 'XYZ', 60, 10);
        const enlarged = await state(page);
        assert.equal(enlarged.step, moved.step + 1);
        assert.notEqual(enlarged.width, moved.width);

        await recover(page, 'Control+z', moved.step);
        await recover(page, 'Control+z', created.step);
        await select(page);
        await drag(page, 'scale', 'XYZ');
        await drag(page, 'translate', 'X');
        assert.deepEqual(await state(page), {...created, steps: enlarged.steps});

        await recover(page, 'Control+Shift+Z', moved.step);
        assert.deepEqual(await state(page), {...moved, steps: enlarged.steps});
        await recover(page, 'Control+Shift+Z', enlarged.step);
        assert.deepEqual(await state(page), enlarged);
    });

    await t.test('a typed measure can still be undone and redone', async () => {
        await select(page);
        const {width} = await state(page);
        await drag(page, 'scale', 'X');
        const opened = await state(page);
        const field = page.locator('#scale-label-X .input-number');
        await field.fill('70');
        await field.press('Enter');
        await drag(page, 'scale', 'XYZ');
        const typed = await state(page);
        assert.equal(typed.width, 70);
        await recover(page, 'Control+z', opened.step);
        assert.equal((await state(page)).width, width);
        await recover(page, 'Control+Shift+Z', typed.step);
        assert.deepEqual(await state(page), typed);
    });
});
