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
    await ready(page);
    return page;
}

async function ready(page) {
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
        // Turned forwards, a text that lies on the workplane stands up.
        window.raise = mesh => {
            main.selectedObjects = [mesh];
            main.selectObjects();
            main.selectionGroup.rotation.x = Math.PI / 2;
            main.selectionGroup.updateMatrixWorld(true);
            main.deselectAll();
            return mesh;
        };
        window.shrink = (mesh, scale) => new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()).multiplyScalar(scale).toArray();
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
}

// A table with a short leg, a plate with a small text, and a cube with a hole still to be applied.
const buildWork = page => page.evaluate(() => build(() => {
    place(main.addCube(), -34, 30, -18, 60, 4, 40);
    for (const x of [-60, -8]) for (const z of [-34, -2]) place(main.addCube(), x, 0, z, 5, x === -8 && z === -2 ? 29.4 : 30, 5);
    place(main.addCube(), 6, 0, 38, 52, 3, 14);
    const text = main.addText();
    place(text, 6, 3, 38, ...shrink(text, .6));
    place(main.addCube(), 52, 0, -6, 24, 24, 24);
    cut(place(main.addCylinder(), 52, -3, -6, 12, 32, 12));
}));

const panel = page => page.locator('#print-check-panel');
const printer = page => panel(page).locator('.print-check-printer');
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
        const [status, room] = node.querySelector('[role=status]').innerText.trim().split(/\s*\n+\s*/);
        return {status, room,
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
    assert.match(first.texts.thin, /^“Testo” ha tratti sottili \| Mostra \| Circa 0,33 mm: meno di una passata dell’ugello\. Possono sparire\. Arrivano a 0,4 mm con dimensione \d+, oppure \d+ in grassetto\.$/);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'print-check-title');
    assert.equal(await page.evaluate(() => innerWidth - document.getElementById('draw-area').getBoundingClientRect().right), 360);

    // The bed and the colours of the pieces belong to the screen: pictures of the model never hold them.
    await panel(page).getByRole('button', {name: 'Mostra: pezzi separati'}).click();
    await page.waitForTimeout(900);
    const coloured = await canvas(page), picture = await canvas(page, {omitLessonReference: true});
    await panel(page).getByRole('button', {name: 'Nascondi: pezzi separati'}).click();
    const onBed = await canvas(page);
    const plain = await page.evaluate(() => {
        ScholastiCADPrintCheckView.setBed(null);
        main.render();
        return main.renderer.domElement.toDataURL();
    });
    assert.equal(new Set([coloured, onBed, plain]).size, 3);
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
    // High letters need two passes, so below the suggested size the notice is still there.
    await page.evaluate(() => build(() => place(main.addText(), 0, 0, 0, undefined, 10)));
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
    assert.deepEqual(await write(13), ['thin']);
    assert.deepEqual(await write(15), []);
    assert.deepEqual(await write(8, 'bold'), ['thin']);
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

test('a union says which of its texts is too thin, and how to reach it', {timeout: 60_000}, async () => {
    const page = await boot();
    // The same letters stand on the front, where they print well, and lie on the top, where they are half as big.
    await page.evaluate(() => build(() => {
        place(main.addCube(), 0, 0, 0, 40, 20, 20);
        place(raise(main.addText()), 0, 6, 10);
        const small = main.addText();
        place(small, 0, 19.5, 0, ...shrink(small, .5));
    }));
    await page.evaluate(() => main.$apply(() => {
        main.selectedObjects = [...main.sceneObjects];
        main.selectObjects();
    }));
    await page.locator('#contextual-tools-area button.sc-union').click();
    await page.waitForFunction(() => main.sceneObjects.some(({geometry}) => geometry.type === 'BooledGeometry'));
    await openCheck(page);
    const {status, notices, texts} = await withBold(page);
    assert.deepEqual([status, notices], ['Uscirà un pezzo unico.', ['thin']]);
    assert.match(texts.thin, /^“Testo” in Unione ha tratti sottili \| Mostra \| Circa 0,2\d mm: meno di una passata dell’ugello\. Possono sparire\. Arrivano a 0,4 mm con dimensione 15, oppure 11 in grassetto\. Per cambiarla premi prima Separa\.$/);
    assert.deepEqual(page.errors, []);
    await page.close();
});

test('the printer is asked once, and its bed and nozzle change the answer', {timeout: 60_000}, async () => {
    const page = await boot();
    const work = () => page.evaluate(() => build(() => {
        place(main.addCube(), 0, 0, 0, 215, 10, 20);
        place(main.addCube(), 0, 9.5, 0, .5, 1.5, 12);
    }));
    const line = async () => (await printer(page).innerText()).trim().split('\n')[0];
    const focused = () => page.evaluate(() => document.activeElement.id);
    await work();
    const first = await openCheck(page);
    assert.equal(await line(), 'La tua stampante ha un piatto da 200 × 200 × 200 mm e un ugello da 0,4 mm?');
    assert.deepEqual([first.room, first.notices], ['In tutto misura 215 × 20 × 11 mm: entra nel piatto se lo giri come nel disegno.', []]);
    await printer(page).getByRole('button', {name: 'Sì'}).click();
    assert.equal(await line(), 'Piatto 200 × 200 × 200 mm, ugello 0,4 mm.');

    await page.locator('#print-check-change').click();
    await page.waitForFunction(() => document.activeElement.id === 'print-check-model');
    await page.locator('#print-check-model').selectOption({label: 'Prusa MK4S'});
    assert.deepEqual(await page.evaluate(() => ['width', 'depth', 'height'].map(size => document.getElementById('print-check-' + size).value)), ['250', '210', '220']);
    assert.equal((await settled(page)).room, 'In tutto misura 215 × 20 × 11 mm ed entra nel piatto.');
    await page.locator('#print-check-nozzle').selectOption({label: '0,6'});
    const wide = await settled(page);
    assert.deepEqual(wide.notices, ['thin']);
    assert.match(wide.texts.thin, /Circa 0,5 mm: meno di una passata dell’ugello/);
    await page.locator('#print-check-nozzle').selectOption({label: '0,4'});

    // A size written by hand is no longer that of a model, and an empty one changes nothing.
    await page.locator('#print-check-width').fill('');
    assert.equal(await page.locator('#print-check-width').getAttribute('aria-invalid'), 'true');
    await page.locator('#print-check-width').fill('150');
    await page.locator('#print-check-round').check();
    assert.equal(await page.locator('#print-check-depth').count(), 0);
    assert.equal(await page.locator('#print-check-model option:checked').innerText(), 'Altra');
    const small = await settled(page);
    assert.deepEqual([small.room, small.notices], ['In tutto misura 215 × 20 × 11 mm.', ['large']]);
    assert.match(small.texts.large, /il piatto Ø 150 × 220 mm/);

    // The note closes first, then the form, then the panel.
    await printer(page).locator('.ss-reference-info').press('Enter');
    await page.locator('#print-check-nozzle-note').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#print-check-nozzle-note').waitFor({state: 'hidden'});
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement.id === 'print-check-change');
    assert.equal(await line(), 'Piatto Ø 150 × 220 mm, ugello 0,4 mm.');
    await page.keyboard.press('Escape');
    await panel(page).waitFor({state: 'detached'});

    // It belongs to the computer, not to the project.
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify(main.buildSPJData(false))), /nozzle/);
    await page.reload();
    await ready(page);
    await work();
    assert.deepEqual((await openCheck(page)).notices, ['large']);
    assert.equal(await line(), 'Piatto Ø 150 × 220 mm, ugello 0,4 mm.');
    assert.equal(await focused(), 'print-check-title');
    assert.deepEqual(page.errors, []);
    await page.close();
});

test('language, file and closing', {timeout: 60_000}, async () => {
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

    await withBold(page);
    await page.evaluate(() => ScholastiCADI18n.setLocale('en'));
    await page.waitForTimeout(300);
    const english = await settled(page);
    assert.equal(english.status, 'It will print as 4 separate pieces.');
    assert.match(english.texts.thin, /^“Testo” has thin strokes \| Show \| About 0\.33 mm: less than one pass of the nozzle\. They may disappear\. They reach 0\.4 mm at size \d+, or \d+ in bold\.$/);
    assert.match(await printer(page).innerText(), /^Does your printer have a 200 × 200 × 200 mm bed and a 0\.4 mm nozzle\?/);

    // The scene takes its room and its workplane back, also when a slow computer moves the panel late.
    await page.addStyleTag({content: '#draw-area { transition-duration: .8s !important; }'});
    await panel(page).locator('.print-check-close').click();
    await panel(page).waitFor({state: 'detached'});
    assert.ok(await page.evaluate(() => document.activeElement.classList.contains('export-icon')));
    assert.equal(await page.evaluate(() => document.body.classList.contains('print-check-open')), false);
    await page.waitForFunction(() => !document.getElementById('draw-area').getAnimations().length);
    assert.ok(await page.evaluate(() => main.renderer.domElement.clientWidth === document.getElementById('draw-area').clientWidth));
    assert.equal(await canvas(page), await canvas(page, {omitLessonReference: true}));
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
