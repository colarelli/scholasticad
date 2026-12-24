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

async function boot(missing) {
    const page = await browser.newPage({viewport: {width: 1366, height: 768}, locale: 'it-IT'});
    page.setDefaultTimeout(30_000);
    page.requested = [];
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        page.requested.push(url.pathname);
        if (missing && url.pathname.endsWith(missing)) return route.fulfill({status: 404});
        if (url.pathname === '/index.php') return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        const found = file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
        return route.fulfill(found ? {path: file} : {status: 404});
    });
    await page.goto(host + '/index.php');
    await page.waitForFunction(() => {
        window.main = window.angular?.element(document.getElementById('main')).scope();
        return !!main?.renderer?.domElement?.clientWidth && !!main.history;
    });
    return page;
}

// 400 × 240 px on 100 mm: a square, a stroke of half a millimetre, a dot, and a red strip.
async function openRelief(page) {
    const png = await page.evaluate(() => {
        const canvas = Object.assign(document.createElement('canvas'), {width: 400, height: 240});
        const paint = canvas.getContext('2d');
        const box = (color, ...bounds) => { paint.fillStyle = color; paint.fillRect(...bounds); };
        box('white', 0, 0, 400, 240);
        box('black', 40, 40, 120, 120);
        box('black', 200, 40, 2, 120);
        box('black', 240, 60, 2, 2);
        box('#c02020', 300, 40, 60, 120);
        return canvas.toDataURL().split(',')[1];
    });
    await page.locator('#open-vector-relief').click();
    const panel = page.locator('#vector-relief-panel');
    await panel.locator('#relief-file').setInputFiles({name: 'tratti.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64')});
    return panel;
}

const inspect = page => page.evaluate(() => {
    const panel = document.getElementById('vector-relief-panel');
    const scope = angular.element(panel).scope();
    let marker = false;
    scope.reliefPreviewScene?.traverse(({material}) => { marker ||= material?.color?.getHexString() === 'ff6a13'; });
    return {marker, status: panel.querySelector('.relief-thin-status').innerText.trim(),
        legend: panel.querySelector('.relief-thin-legend')?.innerText.trim() ?? null,
        overlay: !!panel.querySelector('.relief-thin-part')?.getAttribute('d'),
        areas: scope.paths.map(({path}) => path).join(' ')};
});

async function settled(page) {
    await page.waitForTimeout(30);
    await page.waitForFunction(() => {
        const scope = angular.element(document.getElementById('vector-relief-panel')).scope();
        return scope.hasRelief && !scope.busy && scope.reliefCheck && !scope.reliefCheckStale;
    });
    return inspect(page);
}

async function enter(page, id, value) {
    await page.locator(id).fill(String(value));
    await page.locator(id).press('Enter');
}

const readRelief = page => page.evaluate(() => {
    const [mesh] = main.sceneObjects;
    const {parameters, constructionRegions, regions} = mesh.userData.vectorRelief;
    const size = new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3());
    return JSON.parse(JSON.stringify({parameters, constructionRegions, regions,
        faces: mesh.geometry.faces.length, size: size.toArray().map(value => Math.round(value * 100) / 100)}));
});

async function openProperties(page) {
    await page.evaluate(() => main.$apply(() => {
        main.selectedObjects = [main.sceneObjects[0]];
        main.selectObjects();
    }));
    await page.locator('button[data-tool="settings"]:visible').click();
    await page.getByRole('button', {name: 'Applica al rilievo'}).waitFor();
}

async function applyProperty(page, id, value) {
    await enter(page, id, value);
    await page.getByRole('button', {name: 'Applica al rilievo'}).click();
    await page.waitForFunction(() => {
        const {reliefSettings} = angular.element(document.querySelector('[vector-relief-settings]')).scope();
        return reliefSettings && !reliefSettings.busy;
    });
    assert.equal(await page.locator('[vector-relief-settings] [role=alert]').count(), 0);
}

test('thin parts are shown, thickened, saved and rebuilt', {timeout: 110_000}, async () => {
    const page = await boot();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const panel = await openRelief(page);
    const first = await settled(page);
    assert.equal(first.status.split('\n')[0], 'Parti sotto 0,8 mm: 2. La più sottile misura circa 0,5 mm.');
    assert.equal(first.legend, 'Sotto 0,8 mm: 2');
    assert.ok(first.marker);

    await panel.getByRole('button', {name: 'Campiture', exact: true}).click();
    assert.ok((await inspect(page)).overlay);
    // The orange layer covers the map exactly, and the map still holds one outline for each area.
    assert.ok(await panel.evaluate(node => {
        const [map, thin] = ['.relief-map', '.relief-thin-map'].map(name => node.querySelector(name));
        const box = element => JSON.stringify([element.getAttribute('viewBox'), element.getBoundingClientRect()]);
        return box(map) === box(thin) && map.querySelectorAll('path').length === angular.element(node).scope().paths.length;
    }));
    await panel.getByRole('checkbox', {name: 'Evidenzia nell’anteprima'}).uncheck();
    const hidden = await inspect(page);
    assert.deepEqual([hidden.overlay, hidden.legend, hidden.status], [false, null, first.status]);
    await panel.getByRole('checkbox', {name: 'Evidenzia nell’anteprima'}).check();

    // A new minimum measures the same solid again, without building it.
    await enter(page, '#relief-print-minimum', '0,3');
    const lower = await settled(page);
    assert.equal(lower.status, 'Nessuna parte sotto 0,3 mm.');
    assert.equal(lower.areas, first.areas);
    await enter(page, '#relief-print-minimum', '0,8');
    assert.equal((await settled(page)).status, first.status);

    await panel.getByRole('checkbox', {name: 'Ispessisci le parti sottili'}).check();
    const thick = await settled(page);
    assert.equal(thick.status, 'Nessuna parte sotto 0,8 mm.');
    assert.equal(thick.overlay, false);
    assert.notEqual(thick.areas, first.areas);
    await panel.getByRole('checkbox', {name: 'Ispessisci le parti sottili'}).uncheck();
    assert.equal((await settled(page)).areas, first.areas);
    await panel.getByRole('checkbox', {name: 'Ispessisci le parti sottili'}).check();
    await settled(page);

    // The note closes first, and the panel stays open.
    await panel.locator('#relief-info-print-minimum').press('Enter');
    await panel.locator('#relief-help-print-minimum').waitFor();
    await page.keyboard.press('Escape');
    await panel.locator('#relief-help-print-minimum').waitFor({state: 'hidden'});
    assert.ok(await panel.isVisible());

    await panel.getByRole('button', {name: 'Inserisci', exact: true}).click();
    const inserted = await readRelief(page);
    assert.equal(inserted.parameters.minWidth, .8);
    assert.ok(inserted.constructionRegions.length);
    await openProperties(page);
    await applyProperty(page, '#saved-relief-height-0', 5);
    const taller = await readRelief(page);
    assert.deepEqual(taller.constructionRegions, inserted.constructionRegions);
    assert.deepEqual(taller.size, [100, 7, 60]);
    await applyProperty(page, '#saved-relief-width', 50);
    const smaller = await readRelief(page);
    assert.deepEqual(smaller.regions, inserted.regions);
    assert.notDeepEqual(smaller.constructionRegions, inserted.constructionRegions);
    assert.deepEqual(smaller.size, [50, 7, 30]);
    await page.locator('#pyramid-settings-exit-area button').click();
    await page.locator('.undo-icon').click();
    await page.waitForFunction(() => main.sceneObjects[0].userData.vectorRelief.parameters.width === 100);
    assert.deepEqual(await readRelief(page), taller);
    await page.locator('.redo-icon').click();
    await page.waitForFunction(() => main.sceneObjects[0].userData.vectorRelief.parameters.width === 50);

    const saved = await page.evaluate(() => JSON.stringify(main.buildSPJData(false)));
    const previous = await page.evaluate(() => main.sceneObjects[0].uuid);
    page.on('dialog', dialog => dialog.accept());
    await page.locator('[ng-click="importProject()"]:visible').click();
    await page.locator('#importInput').setInputFiles({name: 'rilievo.spj', mimeType: 'text/plain', buffer: Buffer.from(saved)});
    await page.locator('.modal-dialog [ng-click="upload()"]').click();
    await page.waitForFunction(uuid => main.sceneObjects.length === 1 && main.sceneObjects[0].uuid !== uuid && !main.importingSPJ, previous);
    assert.deepEqual(await readRelief(page), smaller);
    await openProperties(page);
    await applyProperty(page, '#saved-relief-base', 1);
    assert.deepEqual((await readRelief(page)).constructionRegions, smaller.constructionRegions);
    assert.deepEqual(errors.filter(message => /relief|check/i.test(message)), []);
    await page.close();
});

test('colour reliefs are checked, thickening stays in black and white', {timeout: 60_000}, async () => {
    const page = await boot();
    const panel = await openRelief(page);
    await settled(page);
    await panel.locator('#relief-print-thicken').check();
    await settled(page);
    await panel.locator('#relief-info-print-thicken').click();
    await panel.locator('#relief-mode').selectOption('color');
    await page.waitForFunction(() => angular.element(document.getElementById('vector-relief-panel')).scope().palette.some(({color}) => color !== '#000000' && color !== '#ffffff'));
    assert.equal(await panel.locator('#relief-print-thicken').count(), 0);
    const colours = await panel.evaluate(node => angular.element(node).scope().palette.length);
    for (let index = 0; index < colours; index++) await enter(page, '#relief-height-' + index, index + 1);
    const checked = await settled(page);
    assert.match(checked.status, /sotto 0,8 mm/);
    assert.equal(await panel.evaluate(node => 'minWidth' in JSON.parse(angular.element(node).scope().reliefDiagnostic()).parametri), true);
    await panel.locator('#relief-type').selectOption('parts');
    await settled(page);
    await panel.getByRole('button', {name: 'Inserisci', exact: true}).click();
    assert.ok(await page.evaluate(() => main.sceneObjects.length > 1 &&
        main.sceneObjects.every(mesh => !mesh.userData.vectorRelief.parameters.minWidth)));
    // The open note belonged to a control that is gone: Escape closes the panel.
    const again = await openRelief(page);
    await settled(page);
    await again.locator('#relief-info-print-thicken').click();
    await again.locator('#relief-mode').selectOption('color');
    await settled(page);
    await page.keyboard.press('Escape');
    await again.waitFor({state: 'hidden'});
    await page.close();
});

test('a check that cannot run says so once and leaves the relief usable', {timeout: 60_000}, async () => {
    const page = await boot('/print-check.js');
    const panel = await openRelief(page);
    const {status, legend, marker} = await settled(page);
    assert.equal(status, 'Controllo non riuscito. Guarda le parti sottili nello slicer.');
    assert.deepEqual([legend, marker], [null, false]);
    await page.waitForTimeout(500);
    assert.equal(page.requested.filter(url => url.endsWith('/print-check.js')).length, 1);
    await panel.getByRole('button', {name: 'Inserisci', exact: true}).click();
    assert.equal(await page.evaluate(() => main.sceneObjects.length), 1);
    await page.close();
});
