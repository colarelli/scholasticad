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
let browser, html;

before(async () => {
    html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    browser = await chromium.launch({channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader']});
});
after(() => browser?.close());

async function boot() {
    const page = await browser.newPage({viewport: {width: 1366, height: 768}, locale: 'it-IT'});
    page.setDefaultTimeout(20_000);
    page.errors = [];
    page.on('pageerror', error => page.errors.push(error.message));
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        const found = file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
        return route.fulfill(found ? {path: file} : {status: 404});
    });
    await page.goto(host + '/index.php');
    await page.waitForFunction(() => {
        window.main = window.angular?.element(document.getElementById('main')).scope();
        return !!main?.renderer?.domElement?.clientWidth && main.history.states.length &&
            !document.querySelector('.total')?.classList.contains('hided');
    });
    await page.evaluate(() => {
        window.files = [];
        window.names = [];
        window.saveAs = (blob, name) => { files.push(blob.text()); names.push(name); };
    });
    return page;
}

// The corners of the file, in any order: a released selection can change the order of the solids.
const corners = text => [...text.matchAll(/^\s*(?:vertex|v)\s+(\S+)\s+(\S+)\s+(\S+)/gm)]
    .map(match => match.slice(1).map(value => (Math.round(value * 1e4) / 1e4 + 0).toFixed(4)).join(' ')).sort();

test('a selected solid is exported where it stands', {timeout: 60_000}, async () => {
    const page = await boot();
    await page.locator('button.marquee').click();
    await page.evaluate(() => main.$apply(() => {
        main.addCube();
        main.addPyramid();
        main.deselectAll();
        main.selectedObjects = [main.sceneObjects[1]];
        main.selectObjects();
        // Moved and turned, as with the handles, and still selected.
        main.selectionGroup.position.add(new THREE.Vector3(40, 12, -30));
        main.selectionGroup.rotation.y = .5;
        main.selectionGroup.updateMatrixWorld(true);
    }));
    const write = async (method, only) => {
        const count = await page.evaluate(() => files.length);
        await page.evaluate(([method, only]) => main[method](only), [method, only]);
        await page.waitForFunction(count => files.length > count, count);
        return corners(await page.evaluate(count => files[count], count));
    };
    const held = {
        stl: await write('exportSTL', false), obj: await write('exportOBJ', false),
        oneStl: await write('exportSTL', true), oneObj: await write('exportOBJ', true)
    };
    // The same through the export window, which leaves this selection alone.
    await page.locator('a.export-icon').click();
    await page.locator('[data-format=stl]').click();
    await page.waitForFunction(() => files.length === 5);
    assert.deepEqual(corners(await page.evaluate(() => files[4])), held.stl);
    assert.equal(await page.evaluate(() => main.selectedObjects.length), 1);

    await page.evaluate(() => main.$apply(() => main.deselectAll()));
    assert.deepEqual(held.stl, await write('exportSTL', false));
    assert.deepEqual(held.obj, await write('exportOBJ', false));
    const alone = new Set(held.oneStl);
    assert.ok(alone.size === 5 && held.stl.filter(corner => alone.has(corner)).length === held.oneStl.length);
    assert.ok(held.oneObj.every(corner => held.obj.includes(corner)));
    assert.deepEqual(page.errors, []);
    await page.close();
});

test('the block schematic of a project with a name has that name', {timeout: 60_000}, async () => {
    const page = await boot();
    const dialog = page.locator('.modal-dialog');
    for (const method of ['exportProject', 'exportSelected']) {
        await page.evaluate(method => main.$apply(() => {
            const [cube = main.addCube()] = main.sceneObjects;
            main.modelerSettings.projectName = 'Ponte della II B';
            main.deselectAll();
            main.selectedObjects = [cube];
            main.selectObjects();
            main[method]();
        }), method);
        await dialog.locator('[data-format=schematic]').click();
        // The button has no effect until the blocks are ready.
        await page.waitForFunction(() => {
            const scope = angular.element(document.querySelector('.modal-dialog [data-format=schematic]')).scope();
            return scope?.minedObjects.length && !scope.miningMeshes;
        });
        await dialog.locator('.modal-footer .btn-primary:visible').click();
        await dialog.waitFor({state: 'detached', timeout: 5000});
    }
    assert.deepEqual(await page.evaluate(() => names), Array(2).fill('Ponte della II B.schematic'));
    assert.deepEqual(page.errors, []);
    await page.close();
});
