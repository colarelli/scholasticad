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
    await page.waitForFunction(bindMain);
    return page;
}

async function bindMain() {
    window.main = window.angular?.element(document.getElementById('main')).scope();
    return !!main?.renderer?.domElement?.clientWidth && !!main.history;
}

async function checkOutline(page, name, size, action) {
    const actual = await page.evaluate(name => {
        main.render();
        const mesh = main.scene.getObjectByName(name);
        const outline = main.outlines[name];
        const helpers = main.scene.children.filter(child =>
            child.type === 'EdgesWireframe' && child.object === mesh);
        const vertices = mesh.geometry.vertices.map(v => v.clone().applyMatrix4(mesh.matrixWorld));
        const edges = outline?.geometry.attributes;
        const endpoint = new THREE.Vector3();
        const aligned = attr => {
            if (!attr?.count) return false;
            for (let i = 0; i < attr.count; i++) {
                endpoint.fromBufferAttribute(attr, i).applyMatrix4(outline.matrixWorld);
                if (!vertices.some(v => endpoint.distanceTo(v) < 1e-4)) return false;
            }
            return true;
        };
        return {
            size: Number(mesh.geometry.roundSize || 0),
            registered: !!outline,
            count: helpers.length,
            visible: !!outline?.visible,
            aligned: aligned(edges?.instanceStart) && aligned(edges?.instanceEnd)
        };
    }, name);
    const sharp = size === 0;
    assert.deepEqual(actual, {
        size, registered: sharp, count: Number(sharp), visible: sharp, aligned: sharp
    }, action + ' (' + name + ')');
}

async function select(page, name) {
    await page.evaluate(name => main.$apply(() => {
        main.selectedObjects = [main.scene.getObjectByName(name)];
        main.selectObjects();
    }), name);
}

async function roundInSettings(page, name, size) {
    await select(page, name);
    await page.locator('button[data-tool="settings"]:visible').click();
    const input = page.locator('#pyramid-round-size-v1');
    await input.fill(String(size));
    await input.press('Enter');
    await page.waitForFunction(([name, size]) =>
        Number(main.scene.getObjectByName(name)?.geometry.roundSize || 0) === size, [name, size]);
    await page.locator('#mesh-properties-box .pyramid-inspector-v2-back').click();
}

async function openSPJ(page, data) {
    const ids = await page.evaluate(() => main.sceneObjects.map(mesh => mesh.uuid));
    await page.locator('[ng-click="importProject()"]:visible').click();
    await page.locator('#importInput').setInputFiles({
        name: 'rounded-outline.spj', mimeType: 'text/plain', buffer: data
    });
    await page.locator('.modal-dialog [ng-click="upload()"]').click();
    await page.waitForFunction(ids => main.sceneObjects.length > 0 &&
        main.sceneObjects.every(mesh => !ids.includes(mesh.uuid)) && !main.importingSPJ, ids);
}

async function checkScene(page, expected, action) {
    const meshes = await page.evaluate(() => main.sceneObjects.map(mesh => ({
        name: mesh.name, type: mesh.geometry.type, size: Number(mesh.geometry.roundSize || 0)
    })));
    assert.deepEqual(meshes.map(({type, size}) => [type, size]).sort(), expected.slice().sort(), action);
    for (const {name, size} of meshes) await checkOutline(page, name, size, action);
}

test('edge rounding controls the outline across Settings, History, duplication, SPJ and session restore',
    {timeout: 120_000}, async () => {
    const browser = await chromium.launch({channel: 'chrome', headless: true,
        args: ['--enable-unsafe-swiftshader']});
    try {
        const page = await boot(browser);
        page.on('dialog', dialog => dialog.accept());
        // Exported by the pre-fix app at adf02b7, with one sharp box and one rounded pyramid.
        await openSPJ(page, fs.readFileSync(path.join(__dirname, 'fixtures', 'rounded-outline-before-fix.spj')));
        await checkScene(page, [['BoxGeometry', 0], ['PyramidGeometry', 2]], 'legacy SPJ reopen');
        await page.evaluate(() => main.$apply(() => main.loadProject()));

        const expected = [];
        for (const add of ['addCube', 'addPyramid']) {
            const name = await page.evaluate(add => main.$apply(() => {
                const mesh = main[add]();
                main.initHistory(undefined, undefined, {commitImmediately: true});
                return mesh.name;
            }), add);
            await checkOutline(page, name, 0, 'creation');
            for (const size of [1, 2, 0]) {
                const index = await page.evaluate(() => main.history.actualState);
                await roundInSettings(page, name, size);
                await page.waitForFunction(index => main.history.actualState > index, index);
                await checkOutline(page, name, size, 'Settings');
            }
            const index = await page.evaluate(() => main.history.actualState);
            for (const [direction, offset, size] of [['-', -1, 2], ['+', 0, 0], ['-', -1, 2]]) {
                await page.evaluate(dir => main.$apply(() => main.recoverHistory(dir)), direction);
                await page.waitForFunction(index => main.history.actualState === index, index + offset);
                await checkOutline(page, name, size, direction === '-' ? 'undo' : 'redo');
            }
            await select(page, name);
            await checkOutline(page, name, 2, 'selected');
            for (const mode of ['translate', 'rotate', 'scale']) {
                await page.evaluate(mode => main.$apply(() => {
                    main.switchTransformerMode(mode);
                    const group = main.selectionGroup;
                    if (mode === 'translate') group.position.x += 4;
                    if (mode === 'rotate') group.rotation.y += 0.25;
                    if (mode === 'scale') group.scale.set(1.05, 0.9, 1.1);
                    group.updateMatrixWorld(true);
                    main.onObjectTransformationRunning();
                }), mode);
                await checkOutline(page, name, 2, mode);
            }
            await page.evaluate(name => main.$apply(() => {
                main.deselectObject(main.scene.getObjectByName(name));
            }), name);
            await checkOutline(page, name, 2, 'deselected');
            await select(page, name);
            const duplicate = await page.evaluate(() => main.$apply(() => {
                main.duplicateObjects();
                return main.selectedObjects[0].name;
            }));
            assert.notEqual(duplicate, name);
            await checkOutline(page, duplicate, 2, 'duplicate');
            await roundInSettings(page, duplicate, 0);
            await checkOutline(page, duplicate, 0, 'duplicate with rounding removed');
            const type = await page.evaluate(name => main.scene.getObjectByName(name).geometry.type, name);
            expected.push([type, 2], [type, 0]);
        }

        await page.locator('.export-icon').click();
        const downloading = page.waitForEvent('download');
        await page.locator('.modal-dialog [data-format="spj"]').click();
        await openSPJ(page, fs.readFileSync(await (await downloading).path()));
        await checkScene(page, expected, 'SPJ reopen');

        await page.evaluate(() => new Promise((resolve, reject) => {
            main.saveToLocalStorage(false, true, error => error ? reject(error) : resolve());
        }));
        await page.reload();
        await page.waitForFunction(bindMain);
        await page.waitForFunction(count => main.sceneObjects.length === count, expected.length);
        await checkScene(page, expected, 'browser reload');
    } finally {
        await browser.close();
    }
});
