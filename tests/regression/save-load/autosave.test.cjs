'use strict';

// The copy of the work kept by the browser: every change goes there, what has not changed is not written again.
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
// A picture of 4 by 3 pixels.
const picture = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAEElEQVR4nGN4x8AARww4OQDk2wspUKhTGAAAAABJRU5ErkJggg==', 'base64');
let browser, html;

before(async () => {
    html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
});
after(() => browser?.close());

// A person's browser: its tabs share one copy.
async function person(t) {
    const context = await browser.newContext({viewport: {width: 1366, height: 768}, locale: 'it-IT'});
    t.after(() => context.close());
    await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        const found = file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
        return route.fulfill(found ? {path: file} : {status: 404});
    });
    await context.addInitScript(() => {
        // The project is written in localStorage or, when it is large, in IndexedDB.
        window.writes = 0;
        const {setItem} = Storage.prototype, {put} = IDBObjectStore.prototype;
        Storage.prototype.setItem = function (key, value) {
            if (key === 'scholasticad_autosave' && value.startsWith('{')) writes++;
            return setItem.apply(this, arguments);
        };
        IDBObjectStore.prototype.put = function () {
            writes++;
            return put.apply(this, arguments);
        };
        Object.defineProperty(document, 'hidden', {get: () => !!window.away});
        document.hasFocus = () => !window.away && !window.aside; // Aside: in sight, next to the window in use.
        // The tab goes out of sight or comes back.
        window.show = visible => {
            window.away = !visible;
            document.dispatchEvent(new Event('visibilitychange'));
        };
    });
    return context;
}

const goRound = (page, seconds) => page.evaluate(seconds => {
    main.minAutoSaveInterval = 0;
    main.modelerSettings.autoSaveInterval = seconds;
    main.setupAutoSave();
}, seconds);

// Opens the CAD in a new tab. The timer goes round every 50 milliseconds, or at the interval given, in seconds.
async function tab(context, {answer = 'accept', every = .05} = {}) {
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.errors = [];
    page.on('pageerror', error => page.errors.push(error.message));
    page.on('dialog', dialog => dialog[answer]().catch(() => {}));
    await page.goto(host + '/index.php', {timeout: 40_000});
    await ready(page, every);
    return page;
}

async function ready(page, every = .05) {
    await page.waitForFunction(() => {
        window.main = window.angular?.element(document.getElementById('main')).scope();
        return !!main?.renderer?.domElement?.clientWidth && main.history.states.length && main.loadedFonts?.['lato-regular'] &&
            !document.querySelector('.total')?.classList.contains('hided');
    }, null, {timeout: 40_000});
    await page.addStyleTag({content: '* {transition: none !important; animation: none !important}'});
    await page.evaluate(() => {
        // Nobody looks at the scene here.
        main.renderer.render = (scene, camera) => {
            scene.updateMatrixWorld();
            camera.updateMatrixWorld();
        };
    });
    await page.waitForTimeout(800); // The CAD looks for a copy half a second after it starts.
    await goRound(page, every);
}

// Waits until ten rounds of the timer pass without a write. Returns how many there have been since the last call.
const settled = page => page.evaluate(() => new Promise((resolve, reject) => {
    let seen = writes, calm = 0, checks = 0;
    const check = setInterval(() => {
        calm = writes === seen ? calm + 1 : 0;
        seen = writes;
        if (calm < 10 && ++checks < 100) return;
        clearInterval(check);
        writes = 0;
        if (calm < 10) reject(Error('The same work is written again and again.'));
        else resolve(seen);
    }, 60);
}));

// What the CAD would find when it starts, without the identifiers drawn at random and the glow of the selected solid.
const copy = page => page.evaluate(() => new Promise((resolve, reject) => scholasticadStorage.load((error, saved) => {
    if (error) return reject(error);
    saved = JSON.parse(JSON.stringify(saved, (key, value) => ['uuid', 'geometry', 'material', 'emissive', 'timestamp'].includes(key) ? undefined :
        typeof value === 'number' ? +value.toFixed(6) || 0 : value));
    saved.objects.sort((a, b) => a.object.name < b.object.name ? -1 : 1);
    resolve(saved);
})));
const act = (page, action) => page.evaluate(action => { main.$apply(() => new Function(action)()); }, action);
const force = page => page.evaluate(() => new Promise((resolve, reject) =>
    main.saveToLocalStorage(false, true, error => error ? reject(error) : resolve())));

const add = (page, solid) => page.locator(`[ng-addgeometry-on-click="${solid}"]:visible`).first().click();
const select = (page, index) => act(page, `main.selectedObjects = [main.sceneObjects[${index}]]; main.selectObjects();`);
const openSettings = async page => {
    await page.locator('button[data-tool="settings"]:visible').first().click();
    await page.waitForFunction(() => {
        window.panel = angular.element(document.getElementById('mesh-properties-box')).scope();
        return main.settingsObject && panel.actualObject === main.settingsObject && panel.meshProperties.type;
    });
    await page.waitForTimeout(100); // Its fields settle.
};
const closeSettings = async page => {
    await page.locator('button[data-tool="settings"]:visible, #mesh-properties-box.open .pyramid-inspector-v2-back').first().click();
    await page.waitForFunction(() => main.activeContextualTool !== 'settings');
};
const preferences = async (page, field, value) => {
    await page.locator('[ng-click="openPreferencesModal()"]:visible').first().click();
    await page.locator(field).fill(value);
    await page.locator('[data-sch-i18n-text="preferences.save"]:visible').click();
    await page.locator('.modal-dialog').waitFor({state: 'detached'});
    await goRound(page, .05); // The window has at least five seconds.
};
const backgrounds = async (page, change) => {
    await act(page, 'main.openBackgroundImageModal()');
    await page.locator('#background-image-horizontal').waitFor({state: 'attached'});
    await change();
    await page.locator('[data-sch-i18n-text="background.apply"]').click();
    await page.locator('.modal-dialog').waitFor({state: 'detached'});
};

// The project as anyone can see it.
const work = page => page.evaluate(() => {
    main.scene.updateMatrixWorld();
    return {
        solids: main.sceneObjects.map(({geometry, hole, material, matrixWorld, originalHex}) => ({
            hole: !!hole, colour: originalHex.getHexString(), opacity: material.opacity,
            points: geometry.vertices.map(vertex => vertex.clone().applyMatrix4(matrixWorld).toArray().map(value => +value.toFixed(4) || 0))
        })),
        pictures: ['horizontal', 'vertical'].filter(side => main.backgroundImages?.[side]),
        opacity: main.imageSettings?.horizontal.opacity,
        plane: [main.gridSize.w, main.gridSize.h, main.maxPlaneHeight],
        journal: main.projectJournalEntries.map(entry => entry.text),
        name: main.modelerSettings.projectName,
        step: main.modelerSettings.translationSnap
    };
});

// Beyond 4 MB the copy is in IndexedDB.
const enlarge = (page, size = 4.5e6) => act(page, `main.sceneObjects[0].userData.note = "x".repeat(${size})`);

test('what has not changed is not written again', {timeout: 90_000}, async t => {
    const page = await tab(await person(t));
    await add(page, 'cube');
    await add(page, 'cylinder');
    await act(page, `main.holeObject();
        main.deselectAll();
        main.sceneObjects[0].position.set(12.34, 10, 5.6);
        main.sceneObjects[1].position.set(-7.89, 10, .12)`);
    assert.ok(await settled(page), 'the new solids are written');

    for (const [name, look] of Object.entries({
        waiting: () => {},
        'selecting the solids': async () => {
            for (const index of [0, 1, 0]) await select(page, index);
            // Together they move by a few billionths.
            await act(page, 'main.selectedObjects = main.sceneObjects.slice(); main.selectObjects()');
            await act(page, 'main.deselectAll()');
        },
        'moving the view': () => act(page, 'main.camera.position.set(120, 90, 300); main.render()'),
        'changing tool': async () => {
            await act(page, 'main.switchTool("marquee")');
            await act(page, 'main.switchTool("pointer")');
        },
        'looking at the solids in Proprietà': async () => {
            for (const index of [0, 1]) {
                await select(page, index);
                await openSettings(page);
                await settled(page).then(count => assert.equal(count, 0, 'with the panel open'));
                await closeSettings(page);
            }
        },
        // Alt+Tab, on the way to another window.
        'holding Alt': async () => {
            await page.keyboard.down('Alt');
            assert.equal(await settled(page), 0, 'while it is held');
            await page.keyboard.up('Alt');
        },
        'going to another tab and back': async () => {
            await page.evaluate(() => { show(false); show(true); });
        }
    })) {
        await t.test(name, async () => {
            // The view counts only when the page is left. This is where it is now.
            if (name.startsWith('going')) {
                await page.evaluate(() => show(false));
                assert.ok(await settled(page), 'the view has moved');
                await page.evaluate(() => show(true));
            }
            await settled(page);
            await look();
            assert.equal(await settled(page), 0);
        });
    }

    await t.test('the button writes anyway', async () => {
        await page.locator('.save-local-icon:visible').click();
        assert.equal(await settled(page), 1);
    });
    assert.deepEqual(page.errors, []);
});

test('every change is written, and the work comes back after reloading', {timeout: 180_000}, async t => {
    const page = await tab(await person(t));
    await add(page, 'cube');
    await settled(page);

    const changes = {
        'a new solid': () => add(page, 'cylinder'),
        'a movement': () => page.keyboard.press('ArrowRight'),
        // History knows nothing yet of the changes that follow.
        'a drag still going on': () => act(page, 'main.selectionGroup.position.x += 17; main.selectionGroup.updateMatrixWorld()'),
        'a rotation still going on': () => act(page, 'main.selectionGroup.rotation.y = .5; main.selectionGroup.updateMatrixWorld()'),
        'a solid put there by a program': () => act(page, `const solid = new THREE.Mesh(new THREE.OctahedronGeometry(12), new THREE.MeshLambertMaterial({color: 0xe74c3c}));
            solid.position.set(-40, 12, 30);
            main.addObject(solid)`),
        'a measure, with Proprietà open': async () => {
            await select(page, 0);
            await openSettings(page);
            await page.locator('#pyramid-width-value-v1').fill('33');
            await page.keyboard.press('Tab');
        },
        'a colour, with Proprietà open': () => act(page, 'panel.updateColor(null, "#2e86de")'),
        'the end of those edits': () => closeSettings(page),
        'a see-through solid, with Proprietà open': async () => {
            await select(page, 2);
            await openSettings(page);
            await act(page, 'panel.meshProperties.opacity = .6');
        },
        'the end of that edit': () => closeSettings(page),
        'a hole': async () => {
            await select(page, 1);
            await act(page, 'main.holeObject()');
        },
        'a solid less': () => page.keyboard.press('Delete'),
        Undo: () => page.keyboard.press('Control+z'),
        Redo: () => page.keyboard.press('Control+Shift+Z'),
        'a background': () => backgrounds(page, async () => {
            await page.locator('#background-image-horizontal').setInputFiles({name: 'sfondo.png', mimeType: 'image/png', buffer: picture});
            await page.locator('.preview-container').first().waitFor();
        }),
        'its opacity': () => backgrounds(page, () => page.locator('#cad-background-horizontal-opacity').fill('80')),
        'the plane': () => preferences(page, '#preferences-workplane-width', '310'),
        'a step of the grid': () => preferences(page, '#preferences-translation-step', '2'),
        // Holding Alt does the same, but only for a moment.
        'the lock of the proportions': () => page.locator('.lock-proportions:visible').click(),
        'a page of the Diario': async () => {
            await act(page, 'Object.assign(main.journalDraft, {text: "Il ponte regge", authors: ["Ada"]}); main.saveJournalEntry()');
            await page.waitForFunction(() => main.projectJournalEntries.length === 1 && !main.journalSaving);
        },
        'the name': () => page.locator('input.prname:visible').first().fill('Ponte')
    };
    for (const [name, change] of Object.entries(changes)) {
        await t.test(name, async () => {
            const held = await copy(page);
            await change();
            const count = await settled(page);
            assert.ok(count, 'written');
            if (name.includes('Diario')) assert.equal(count, 1, 'the Diario writes it by itself');
            const written = await copy(page);
            assert.notDeepEqual(written, held);
            // The view is not a change of the work: the copy takes it when the page is left.
            await force(page);
            const {appState: {cameraPosition, cameraZoom, ...appState}, ...whole} = await copy(page);
            delete written.appState.cameraPosition;
            delete written.appState.cameraZoom;
            assert.deepEqual(written, {...whole, appState}, 'nothing is missing');
            await settled(page);
        });
    }

    await t.test('after reloading', async () => {
        const left = await work(page);
        assert.deepEqual([left.solids.length, left.pictures, left.plane[0], left.journal, left.name],
            [2, ['horizontal'], 310, ['Il ponte regge'], 'Ponte']);
        await page.reload();
        await ready(page);
        assert.deepEqual(await work(page), left);
        await settled(page);
        await page.waitForTimeout(3500); // The save that follows a change comes three seconds later.
        assert.equal(await settled(page), 0, 'calm again');
    });
    assert.deepEqual(page.errors, []);
});

test('leaving the page saves what the timer has not seen yet', {timeout: 90_000}, async t => {
    const context = await person(t);
    const page = await tab(context, {every: 30});
    await add(page, 'cube');
    await add(page, 'sphere');
    const left = await work(page);
    assert.equal(await page.evaluate(() => writes), 0);

    await t.test('for another tab', async () => {
        await page.evaluate(() => show(false));
        assert.equal((await copy(page)).objects.length, 2);
        assert.equal(await page.evaluate(() => writes), 1);
        await page.evaluate(() => show(true));
    });

    await t.test('with the view as it is', async () => {
        await act(page, 'main.camera.position.set(90, 80, 270); main.render()');
        const seen = await page.evaluate(() => main.camera.position.toArray().map(value => +value.toFixed(6)));
        await page.evaluate(() => show(false));
        assert.deepEqual((await copy(page)).appState.cameraPosition, seen);
        await page.evaluate(() => show(true));
    });

    await t.test('for good', async () => {
        await act(page, 'main.selectedObjects = [main.sceneObjects[1]]; main.selectObjects(); main.selectionGroup.position.x += 9; main.selectionGroup.updateMatrixWorld()');
        left.solids[1].points.forEach(point => { point[0] = +(point[0] + 9).toFixed(4) || 0; });
        await page.close({runBeforeUnload: true});
        const next = await tab(context, {every: 30});
        assert.deepEqual((await work(next)).solids, left.solids);
        assert.deepEqual(next.errors, []);
    });
    assert.deepEqual(page.errors, []);
});

test('a gesture is written when it ends', {timeout: 90_000}, async t => {
    const context = await person(t);
    const page = await tab(context);
    await add(page, 'cube');
    await settled(page);
    const reach = async (page, mode, axis) => {
        const point = await page.evaluate(({mode, axis}) => {
            const picker = main.transformer.getGizmos()[mode].pickers.children.find(child => child.name === axis);
            const {x, y, width, height} = main.renderer.domElement.getBoundingClientRect();
            picker.geometry.computeBoundingBox();
            const point = picker.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(picker.matrixWorld).project(main.camera);
            return [x + (1 + point.x) * width / 2, y + (1 - point.y) * height / 2];
        }, {mode, axis});
        await page.mouse.move(...point);
        return point;
    };
    // Presses a handle and drags it, without letting it go.
    const hold = async (page, mode, axis) => {
        const [x, y] = await reach(page, mode, axis);
        await page.mouse.down();
        await page.mouse.move(x + 40, y + 10, {steps: 4});
    };

    for (const [name, press, release] of [
        ['a movement', () => hold(page, 'translate', 'X'), () => page.mouse.up()],
        ['a turn', () => hold(page, 'rotate', 'Y'), () => page.mouse.up()],
        ['a resize', () => hold(page, 'scale', 'X'), () => page.mouse.up()],
        ['an arrow key held', async () => {
            await page.keyboard.press('Enter'); // Leaves the editor of the length.
            await page.keyboard.down('ArrowRight');
        }, () => page.keyboard.up('ArrowRight')]
    ]) {
        await t.test(name, async () => {
            const before = await work(page);
            await press();
            assert.notDeepEqual(await work(page), before);
            assert.equal(await settled(page), 0, 'not yet');
            await release();
            assert.ok(await settled(page), 'written');
            const {objects} = await copy(page);
            await force(page);
            assert.deepEqual(objects, (await copy(page)).objects);
            await settled(page);
        });
    }

    await t.test('or a minute later, if nobody hears the release', async () => {
        await hold(page, 'translate', 'Z');
        assert.equal(await settled(page), 0, 'not yet');
        await page.evaluate(() => {
            const {now} = Date;
            Date.now = () => now() + 61_000;
        });
        assert.ok(await settled(page), 'written');
        await page.mouse.up();
        await settled(page);
    });

    await t.test('or when the page is left', async () => {
        await hold(page, 'translate', 'X');
        assert.equal(await settled(page), 0, 'every gesture has its own minute');
        const left = await work(page);
        await page.close({runBeforeUnload: true});
        const next = await tab(context);
        assert.deepEqual((await work(next)).solids, left.solids);
        assert.deepEqual(next.errors, []);
    });
    assert.deepEqual(page.errors, []);
});

test('a large project follows the same rules', {timeout: 120_000}, async t => {
    const page = await tab(await person(t));
    const kept = () => page.evaluate(() => (localStorage.getItem('scholasticad_autosave') || '').startsWith('{') ? 'localStorage' : 'IndexedDB');
    await add(page, 'cube');
    await settled(page);
    assert.equal(await kept(), 'localStorage');
    await enlarge(page);
    await add(page, 'cylinder');
    assert.ok(await settled(page));
    assert.equal(await kept(), 'IndexedDB');
    assert.equal((await copy(page)).objects.length, 2);
    assert.equal(await settled(page), 0);

    await t.test('after reloading', async () => {
        await add(page, 'sphere');
        assert.ok(await settled(page));
        const left = await work(page);
        await page.reload();
        await ready(page);
        assert.deepEqual(await work(page), left);
        assert.ok(await settled(page), 'the first save takes the place of the copy just read');
        assert.equal(await settled(page), 0);
    });

    await t.test('reloading right after a change', async () => {
        await goRound(page, 30);
        await enlarge(page, 2e7);
        await force(page);
        await add(page, 'cone');
        await page.reload();
        await ready(page);
        assert.equal((await work(page)).solids.length, 4);
    });

    await t.test('when it becomes small again', async () => {
        await act(page, 'delete main.sceneObjects[0].userData.note');
        await add(page, 'cube');
        assert.ok(await settled(page));
        assert.equal(await kept(), 'localStorage');
        assert.equal((await copy(page)).objects.length, 5);
    });
    assert.deepEqual(page.errors, []);
});

test('a write that fails is tried again', {timeout: 90_000}, async t => {
    const page = await tab(await person(t));
    await add(page, 'cube');
    await settled(page);

    await t.test('in localStorage', async () => {
        await page.evaluate(() => {
            const {setItem} = Storage.prototype;
            window.refused = 0;
            Storage.prototype.setItem = function (key) {
                if (key === 'scholasticad_autosave' && refused++ < 3) throw Error('Refused');
                return setItem.apply(this, arguments);
            };
        });
        await add(page, 'cylinder');
        await page.waitForFunction(() => refused > 3);
        await settled(page);
        assert.equal((await copy(page)).objects.length, 2);
    });

    // A full disk refuses the data when they have already been accepted.
    await t.test('in IndexedDB, at the last moment', async () => {
        await enlarge(page);
        await add(page, 'sphere');
        await settled(page);
        await page.evaluate(() => {
            const {put} = IDBObjectStore.prototype, {commit} = IDBTransaction.prototype;
            window.refused = 0;
            IDBTransaction.prototype.commit = function () {
                if (refused > 3) commit.apply(this);
            };
            IDBObjectStore.prototype.put = function () {
                const request = put.apply(this, arguments);
                if (refused++ < 3) request.addEventListener('success', () => this.transaction.abort());
                return request;
            };
        });
        await add(page, 'cone');
        await page.waitForFunction(() => refused > 3);
        await settled(page);
        assert.equal((await copy(page)).objects.length, 4);
    });

    // A tab that saves a small project deletes the large one, and may come a moment late.
    await t.test('in IndexedDB, deleted by another tab', async () => {
        await page.evaluate(() => {
            const {put} = IDBObjectStore.prototype;
            window.deleted = 0;
            IDBObjectStore.prototype.put = function () {
                const request = put.apply(this, arguments), {db} = this.transaction;
                if (deleted++ < 3) db.transaction(this.name, 'readwrite').objectStore(this.name).delete('autosave');
                return request;
            };
        });
        await add(page, 'cone');
        await page.waitForFunction(() => deleted > 3);
        await settled(page);
        assert.equal((await copy(page)).objects.length, 5);
    });

    await t.test('when the answer never comes', async () => {
        await page.evaluate(() => {
            const {save} = scholasticadStorage;
            window.asked = 0;
            scholasticadStorage.save = function () {
                if (asked++) save.apply(this, arguments);
            };
        });
        await add(page, 'cube');
        await page.waitForFunction(() => asked === 1);
        await add(page, 'cylinder');
        await settled(page);
        assert.equal(await page.evaluate(() => asked), 1, 'one save at a time');
        await page.evaluate(() => {
            const {now} = Date;
            Date.now = () => now() + 61_000;
        });
        await page.waitForFunction(() => asked > 1);
        await settled(page);
        assert.equal((await copy(page)).objects.length, 7);
    });

    // A program can add a solid without the list of vertices.
    await t.test('and what cannot be compared is written anyway', async () => {
        await goRound(page, 30);
        await act(page, 'main.addObject(new THREE.Mesh(new THREE.BoxBufferGeometry(20, 20, 20), new THREE.MeshLambertMaterial()))');
        await force(page);
        assert.equal((await copy(page)).objects.length, 8);
    });
    assert.deepEqual(page.errors, []);
});

test('two tabs share the copy, and it belongs to the one in use', {timeout: 120_000}, async t => {
    const context = await person(t);
    const solids = async page => (await copy(page)).objects.length;
    const first = await tab(context);
    await add(first, 'cube');
    await settled(first);

    for (const [size, prepare] of [['small', () => {}], ['large', enlarge]]) {
        await t.test(size + ' projects', async () => {
            await prepare(first);
            await act(first, 'main.sceneObjects[0].position.x += 5');
            await settled(first);
            await first.evaluate(() => show(false));
            const second = await tab(context, {answer: 'dismiss'});
            for (const solid of ['cube', 'cylinder', 'sphere']) {
                await add(second, solid);
                if (solid === 'cube') await prepare(second);
            }
            await settled(second);
            assert.equal(await solids(second), 3);

            // Without changes it leaves the work of the other one alone: out of sight and next to it.
            await first.waitForTimeout(500);
            assert.equal(await solids(second), 3);
            await first.evaluate(() => { window.aside = true; show(true); });
            await first.waitForTimeout(500);
            assert.equal(await solids(second), 3);

            // In use again, or closed last, its own work has to be there.
            await second.evaluate(() => show(false));
            await first.evaluate(() => { window.aside = false; });
            await settled(first);
            assert.equal(await solids(first), 1);
            await first.evaluate(() => show(false));
            await second.evaluate(() => show(true));
            await settled(second);
            assert.equal(await solids(second), 3);
            await second.close();
            await first.evaluate(() => show(false));
            await settled(first);
            assert.equal(await solids(first), 1);
            await first.evaluate(() => show(true));
            assert.deepEqual(second.errors, []);
        });
    }

    await t.test('and a copy deleted by someone is written again', async () => {
        await first.evaluate(() => new Promise(resolve => scholasticadStorage.clear(resolve)));
        assert.ok(await settled(first));
        assert.equal(await solids(first), 1);
    });
    assert.deepEqual(first.errors, []);
});

test('switched off, it writes nothing', {timeout: 60_000}, async t => {
    const page = await tab(await person(t));
    await act(page, 'main.modelerSettings.autosave = false; main.setupAutoSave()');
    await add(page, 'cube');
    await page.waitForTimeout(3500);
    await page.evaluate(() => show(false));
    assert.equal(await settled(page), 0);
    assert.deepEqual(page.errors, []);
});
