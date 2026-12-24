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
    page.setDefaultTimeout(20_000);
    page.errors = [];
    page.on('pageerror', error => page.errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (missing && url.pathname.endsWith(missing)) return route.fulfill({status: 404});
        if (url.pathname === '/index.php') return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        const found = file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
        return route.fulfill(found ? {path: file} : {status: 404});
    });
    await page.goto(host + '/index.php');
    await page.waitForFunction(() => {
        window.main = window.angular?.element(document.getElementById('main')).scope();
        return !!main?.renderer?.domElement?.clientWidth && main.history.states.length &&
            !document.querySelector('.total')?.classList.contains('hided') && main.loadedFonts?.['lato-regular'];
    });
    await page.evaluate(() => {
        // Sizes and places a solid through the selection, as the handles do.
        window.place = (mesh, x, base, z, ...size) => {
            const hold = () => {
                main.deselectAll();
                main.selectedObjects = [mesh];
                main.selectObjects();
                return main.selectionGroup;
            };
            const group = hold(), box = new THREE.Box3().setFromObject(mesh), now = box.getSize(new THREE.Vector3()).toArray();
            group.scale.fromArray(now.map((value, axis) => (size[axis] ?? value) / value));
            group.updateMatrixWorld(true);
            box.setFromObject(mesh);
            group.position.add(new THREE.Vector3(x - (box.min.x + box.max.x) / 2, base - box.min.y, z - (box.min.z + box.max.z) / 2));
            group.updateMatrixWorld(true);
            group.rawTransform.scale.copy(group.scale);
            main.deselectAll();
            return mesh;
        };
        window.cut = mesh => {
            main.selectedObjects = [mesh];
            main.selectObjects();
            main.holeObject();
            main.deselectAll();
        };
        window.build = make => {
            main.$apply(() => {
                make();
                main.deselectAll();
                main.initHistory(undefined, undefined, {commitImmediately: true});
            });
            // Some steps enter the history a moment later.
            return new Promise(done => setTimeout(done, 100));
        };
        window.files = [];
        window.saveAs = blob => files.push(blob.text());
    });
    return page;
}

// A table with a short leg, a plate with a small text, and a cube with a hole still to be applied.
const buildWork = page => page.evaluate(() => build(() => {
    place(main.addCube(), -34, 30, -18, 60, 4, 40);
    for (const x of [-60, -8]) for (const z of [-34, -2]) place(main.addCube(), x, 0, z, 5, x === -8 && z === -2 ? 29.4 : 30, 5);
    place(main.addCube(), 6, 0, 38, 52, 3, 14);
    const text = main.addText();
    place(text, 6, 3, 38, ...new THREE.Box3().setFromObject(text).getSize(new THREE.Vector3()).multiplyScalar(.6).toArray());
    place(main.addCube(), 52, 0, -6, 24, 24, 24);
    cut(place(main.addCylinder(), 52, -3, -6, 12, 32, 12));
}));

const panel = page => page.locator('#print-check-panel');
const notice = (page, type) => page.locator(`#print-check-panel li[data-notice=${type}]`);

async function openCheck(page) {
    await page.locator('a.export-icon').click();
    await page.getByRole('button', {name: 'Controlla prima di stampare'}).click();
    return settled(page);
}

// Waits until the result speaks of the scene as it is now.
async function settled(page) {
    await page.waitForTimeout(700);
    await page.waitForFunction(() => {
        const {check} = angular.element(document.getElementById('print-check-panel')).scope();
        return check.open && !check.pending && (check.pieces || check.failed);
    });
    return page.evaluate(() => {
        const node = document.getElementById('print-check-panel');
        return {status: node.querySelector('[role=status]').innerText.trim().split('\n')[0],
            notices: [...node.querySelectorAll('li')].map(item => item.dataset.notice),
            texts: Object.fromEntries([...node.querySelectorAll('li')].map(item => [item.dataset.notice, item.innerText.replace(/\s*\n+\s*/g, ' | ')]))};
    });
}

// The size in bold arrives later, after its font.
async function withBold(page) {
    await settled(page);
    await notice(page, 'thin').getByText('in grassetto').waitFor();
    return settled(page);
}

const canvas = (page, options) => page.evaluate(value => {
    main.render(value);
    return main.renderer.domElement.toDataURL();
}, options);

const triangles = text => [...text.matchAll(/outer loop([\s\S]*?)endloop/g)].map(([, loop]) =>
    [...loop.matchAll(/vertex ([^\n]+)/g)].map(([, point]) => point.trim().split(/\s+/).map(value => Number(value).toFixed(4)).join(' ')).join(' | ')).sort();

test('the work is checked from the export window and every notice leads to its remedy', {timeout: 60_000}, async () => {
    const page = await boot();
    await buildWork(page);
    // Every reading gives new identifiers. A selection changes the order of the solids and lights them up.
    const project = () => page.evaluate(() => {
        main.deselectAll();
        const {objects, ...rest} = main.buildSPJData(false);
        for (const {object} of objects) delete object.uuid;
        const solids = objects.map(object => JSON.stringify(object)).sort();
        return JSON.parse(JSON.stringify([solids.map(solid => JSON.parse(solid)), rest.backgrounds, rest.gridSize, main.history.states.length]));
    });
    const saved = await project();
    await openCheck(page);
    const first = await withBold(page);
    assert.equal(first.status, 'Usciranno 4 pezzi separati.');
    assert.deepEqual(first.notices, ['hole', 'near', 'thin']);
    assert.match(first.texts.hole, /^Un vuoto non è applicato \| Mostra \| .*Unione\. \| Cilindro \(Vuoto\), Cubo$/);
    assert.match(first.texts.near, /Tra loro ci sono 0,6 mm/);
    assert.match(first.texts.thin, /^“Testo” ha tratti sottili \| Mostra \| Circa 0,33 mm\. Arrivano a 0,8 mm con dimensione 24, oppure 18 in grassetto\.$/);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'print-check-title');
    assert.equal(await page.evaluate(() => innerWidth - document.getElementById('draw-area').getBoundingClientRect().right), 360);

    // The colours of the pieces belong to the screen: pictures of the model never hold them.
    await panel(page).getByRole('button', {name: 'Mostra: pezzi separati'}).click();
    await page.waitForTimeout(900);
    const coloured = await canvas(page), picture = await canvas(page, {omitLessonReference: true});
    await panel(page).getByRole('button', {name: 'Nascondi: pezzi separati'}).click();
    const plain = await canvas(page);
    assert.notEqual(coloured, plain);
    assert.equal(picture, plain);
    assert.deepEqual(await project(), saved);

    // Of two pieces that almost touch, the selected one is the leg to move.
    await notice(page, 'near').getByRole('button').click();
    assert.deepEqual(await page.evaluate(() => main.selectedObjects.map(object =>
        Math.round(new THREE.Box3().setFromObject(object).max.y * 10) / 10)), [29.4]);
    assert.equal(await notice(page, 'near').getByRole('button').innerText(), 'Nascondi');
    assert.deepEqual(await project(), saved);

    await notice(page, 'hole').getByRole('button').click();
    assert.equal(await page.evaluate(() => main.selectedObjects.length), 2);
    await page.locator('#contextual-tools-area button.sc-union').click();
    await notice(page, 'hole').waitFor({state: 'detached'});
    assert.deepEqual((await settled(page)).notices, ['near', 'thin']);
    await page.locator('a.undo-icon').click();
    await notice(page, 'hole').waitFor();
    assert.deepEqual((await withBold(page)).texts, first.texts);
    assert.deepEqual(page.errors, []);
    await page.close();
});

test('the suggested sizes are the ones that work', {timeout: 60_000}, async () => {
    const page = await boot();
    await page.evaluate(() => build(() => place(main.addText(), 0, 0, 0)));
    await openCheck(page);
    const first = await withBold(page);
    assert.equal(first.status, 'Usciranno 5 pezzi separati.');
    assert.match(await panel(page).innerText(), /Le lettere di “Testo” non si toccano e usciranno staccate\./);
    assert.match(first.texts.thin, /con dimensione 15, oppure 11 in grassetto\./);
    const write = async (size, weight) => {
        await page.evaluate(() => main.$apply(() => {
            main.selectedObjects = [main.sceneObjects[0]];
            main.selectObjects();
        }));
        await page.locator('button[data-tool="settings"]:visible').click();
        if (weight) await page.locator('#text-fontWeight-v2').selectOption(weight);
        await page.locator('#text-size-v2').fill(String(size));
        await page.locator('#text-size-v2').press('Enter');
        await page.waitForFunction(value => main.sceneObjects[0].geometry.textParams.size === value, size);
        await page.locator('.pyramid-inspector-v2-back').click();
        return (await settled(page)).notices;
    };
    assert.deepEqual(await write(14), ['thin']);
    assert.deepEqual(await write(15), []);
    assert.deepEqual(await write(10, 'bold'), ['thin']);
    assert.deepEqual(await write(11), []);
    assert.deepEqual(page.errors, []);
    await page.close();
});

test('notices follow the scene, whatever changes it', {timeout: 60_000}, async () => {
    const page = await boot();
    assert.equal((await openCheck(page)).status, 'Non c’è ancora nessun solido da stampare.');
    assert.ok(await panel(page).getByRole('button', {name: 'Esporta per stampa 3D (.stl)'}).isDisabled());
    await page.evaluate(() => build(() => {
        place(main.addCube(), 0, 0, 0, .3, 20, 20);
        place(main.addHalfsphere(), 60, 30, 0);
    }));
    const first = await settled(page);
    assert.deepEqual(first.notices, ['floating', 'small']);
    assert.match(first.texts.floating, /30 mm.* \| Semisfera$/);

    await notice(page, 'small').getByRole('button').click();
    await page.waitForTimeout(1500);

    // Like a drag in progress, this change is not in the history. An automatic save can fall in between.
    const widen = width => page.evaluate(width => {
        const {min, max} = new THREE.Box3().setFromObject(main.selectedObjects[0]);
        main.transformer.object.scale.x *= width / (max.x - min.x);
        main.render();
    }, width);
    await widen(2);
    await notice(page, 'small').waitFor({state: 'detached'});
    await page.evaluate(() => { main.saveToLocalStorage(false, true); });
    await widen(.3);
    await notice(page, 'small').waitFor();

    // A measure written on a handle.
    const point = await page.evaluate(() => {
        const {transformer} = main, picker = transformer.getGizmos().scale.pickers.children.find(({name}) => name === 'X');
        picker.geometry.computeBoundingSphere();
        const {x, y} = transformer.getScreenXY(picker.geometry.boundingSphere.center.clone().applyMatrix4(picker.matrixWorld));
        const {left, top} = main.renderer.domElement.getBoundingClientRect();
        return [x + left, y + top];
    });
    await page.mouse.click(...point);
    const field = page.locator('#scale-label-X.show input');
    await field.waitFor();
    await page.waitForTimeout(400);
    await field.fill('2');
    await field.press('Enter');
    await notice(page, 'small').waitFor({state: 'detached'});

    // From the panel the keys still reach the solid just shown.
    await notice(page, 'floating').getByRole('button').press('Enter');
    assert.equal(await notice(page, 'floating').getByRole('button').innerText(), 'Nascondi');
    await page.keyboard.press('Delete');
    await notice(page, 'floating').waitFor({state: 'detached'});
    const last = await settled(page);
    assert.deepEqual([last.status, last.notices], ['Uscirà un pezzo unico.', []]);
    assert.equal(await page.evaluate(() => main.sceneObjects.length), 1);
    assert.deepEqual(page.errors, []);
    await page.close();
});

test('minimum, language, file and closing', {timeout: 60_000}, async () => {
    const page = await boot();
    await buildWork(page);
    await page.locator('a.export-icon').click();
    await page.locator('[data-format=stl]').click();
    await page.waitForFunction(() => files.length === 1);
    await openCheck(page);
    await notice(page, 'near').getByRole('button').click();
    await panel(page).getByRole('button', {name: 'Esporta per stampa 3D (.stl)'}).click();
    await page.waitForFunction(() => files.length === 2);
    const [direct, checked] = (await page.evaluate(() => Promise.all(files))).map(triangles);
    assert.ok(direct.length > 1000);
    assert.deepEqual(checked, direct);

    const minimum = page.locator('#print-check-minimum');
    await minimum.fill('0,3');
    await minimum.press('Enter');
    assert.deepEqual((await settled(page)).notices, ['hole', 'near']);
    await minimum.fill('0,8');
    await minimum.press('Enter');
    assert.match((await withBold(page)).texts.thin, /dimensione 24/);
    await page.evaluate(() => ScholastiCADI18n.setLocale('en'));
    await page.waitForTimeout(300);
    const english = await settled(page);
    assert.equal(english.status, 'It will print as 4 separate pieces.');
    assert.match(english.texts.thin, /^“Testo” has thin strokes \| Show \| About 0\.33 mm\. They reach 0\.8 mm at size 24, or 18 in bold\.$/);

    // The note closes first. Then the panel closes and the scene takes its room back.
    await panel(page).locator('.ss-reference-info').press('Enter');
    await page.locator('#print-check-minimum-note').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#print-check-minimum-note').waitFor({state: 'hidden'});
    await page.keyboard.press('Escape');
    await panel(page).waitFor({state: 'detached'});
    assert.ok(await page.evaluate(() => document.activeElement.classList.contains('export-icon')));
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => document.body.classList.contains('print-check-open')), false);
    assert.ok(await page.evaluate(() => main.renderer.domElement.clientWidth === document.getElementById('draw-area').clientWidth));
    assert.deepEqual(page.errors, []);
    await page.close();
});

test('a check that cannot run says so and leaves the file at hand', {timeout: 60_000}, async () => {
    const page = await boot('/project-check.js');
    await page.evaluate(() => build(() => place(main.addCube(), 0, 0, 0)));
    const {status, notices} = await openCheck(page);
    assert.deepEqual([status, notices], ['Controllo non riuscito. Guarda l’anteprima nello slicer.', []]);
    await panel(page).getByRole('button', {name: 'Esporta per stampa 3D (.stl)'}).click();
    await page.waitForFunction(() => files.length === 1);
    assert.equal(triangles(await page.evaluate(() => files[0])).length, 12);
    await page.close();
});
