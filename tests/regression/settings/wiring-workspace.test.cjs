'use strict';

// Hi-Storia in Chrome: the drawing on a side of a solid, the hole it leaves in the scene and its way back to the drawing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {after, before, beforeEach, test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const {chromium, expect} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';
let browser, html, page;

async function boot({viewport = {width: 1366, height: 768}, hasTouch = false, script = () => {}} = {}) {
    const context = await browser.newContext({viewport, hasTouch, locale: 'it-IT', reducedMotion: 'reduce'}), page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.errors = [];
    page.questions = [];
    page.answer = true;
    page.on('pageerror', error => page.errors.push(error.message));
    page.on('console', message => message.type() === 'error' && !/Failed to load resource|Permissions policy/.test(message.text()) && page.errors.push(message.text()));
    page.on('dialog', dialog => { page.questions.push(dialog.message()); return page.answer ? dialog.accept() : dialog.dismiss(); });
    await page.addInitScript(script);
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        const found = file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
        return route.fulfill(found ? {path: file} : {status: 404});
    });
    await page.goto(host + '/index.php', {timeout: 40_000});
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
        window.until = async check => {
            for (const end = Date.now() + 15_000; !check(); await new Promise(done => setTimeout(done, 5))) {
                if (Date.now() > end) throw new Error('Still waiting for ' + check);
            }
        };
        window.whole = () => main.sceneObjects.filter(solid => !main.isChildOfBooled(solid));
        window.choose = solids => main.$apply(() => {
            main.deselectAll();
            main.selectedObjects = solids;
            main.selectObjects();
        });
        window.addSolid = ({size = [120, 16, 80], at = [0, size[1] / 2, 0], hole = false, chosen = true, geometry}) => {
            const solid = new THREE.Mesh(geometry || new THREE.BoxGeometry(...size), new THREE.MeshLambertMaterial({color: 0xf1c40f}));
            solid.originalHex = new THREE.Color(0xf1c40f);
            solid.position.set(...at);
            solid.hole = hole;
            main.$apply(() => { main.addObject(solid); });
            choose(chosen ? [solid] : []);
            main.initHistory(undefined, undefined, {commitImmediately: true});
            return solid;
        };
        // What the handles do.
        window.handle = (solid, {turn = [0, 0, 0], scale = [1, 1, 1], by = [0, 0, 0]}) => {
            choose([solid]);
            main.$apply(() => {
                main.selectionGroup.position.add(new THREE.Vector3(...by));
                main.selectionGroup.rotation.set(...turn.map(THREE.Math.degToRad));
                main.selectionGroup.scale.set(...scale);
                main.selectionGroup.updateMatrixWorld(true);
                main.deselectAll();
            });
            main.initHistory(undefined, undefined, {commitImmediately: true});
        };
        window.clear = () => {
            if (main.showWiringPanelFlag) main.$apply(() => wiring().closeWiring(true));
            document.querySelector('#mesh-properties-box.open .pyramid-inspector-v2-back')?.click();
            document.querySelector('.remodal-is-opened .remodal-close')?.click();
            toastr.remove();
            main.$apply(() => {
                main.deselectAll();
                [...main.sceneObjects].forEach(solid => main.deleteObject(solid));
            });
            main.history = {states: [], actualState: -1};
            main.initHistory(true, undefined, {commitImmediately: true});
        };
        window.wiring = () => angular.element(document.getElementById('wiring-workspace')).scope();
        // The solid in three dimensions, to know where its points are on the page.
        const {place} = THREE.SidePreview.prototype;
        THREE.SidePreview.prototype.place = function (...given) {
            window.solidView = this;
            return place.apply(this, given);
        };
        window.dug = () => whole().find(solid => solid.userData.wiring);
        const round = value => +value.toFixed(2) || 0;
        // Where the drawing of a hole lies, read from the points of its solid as the CAD does, and the box of the solid.
        window.look = (solid = dug()) => {
            solid.updateWorldMatrix(true, false);
            const {wiring} = solid.userData, {matches, move} = THREE.WiringPlan.place(wiring, solid.geometry);
            const place = matches && solid.matrixWorld.clone().multiply(move), box = new THREE.Box3().setFromPoints(solid.geometry.vertices).applyMatrix4(solid.matrixWorld);
            return {matches, hole: solid.hole, pieces: wiring.pieces, side: matches && THREE.WiringPlan.sideOf(place), min: box.min.toArray().map(round), max: box.max.toArray().map(round),
                centre: matches && new THREE.Vector3().setFromMatrixPosition(place).toArray().map(round)};
        };
        window.volume = ({geometry: {vertices, faces}}) => faces.reduce((sum, {a, b, c}) =>
            sum + vertices[a].dot(vertices[b].clone().cross(vertices[c])) / 6, 0);
        window.saved = () => JSON.stringify(main.buildSPJData(false));
        window.unite = async () => {
            choose(whole());
            main.$apply(() => { main.requestBoolean('union'); });
            await until(() => !main.booling && whole().length === 1 && whole()[0].geometry.type === 'BooledGeometry');
            return whole()[0];
        };
    });
    return page;
}

before(async () => {
    html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    page = await boot();
});
after(() => browser?.close());
beforeEach(async () => {
    await page.evaluate(() => clear());
    page.errors.length = page.questions.length = 0;
    page.answer = true;
});

const workspace = (on = page) => on.locator('#wiring-workspace');
const add = (name, on = page) => on.locator(`[data-wiring-add="${name}"]`).click();
const field = name => page.locator('#wiring-' + name);
const command = name => page.locator(`[data-wiring-${name}]`).click();
const sideButton = name => page.locator(`[data-wiring-side="${name}"]`);
const row = index => workspace().locator('.wiring-pieces li').nth(index).locator('button'); // The piece, and the bin beside it.
const pieces = (on = page) => on.evaluate(() => JSON.parse(angular.toJson(wiring().pieces)));
const steps = () => page.evaluate(() => main.history.actualState);
const look = () => page.evaluate(() => look());
const plate = options => page.evaluate(options => { addSolid(options); }, options || {});

async function open(on = page) {
    await on.locator('[data-open-wiring]').click();
    await workspace(on).locator('.line-projection canvas').waitFor();
}

// The less used measures are in sections that are closed at first.
async function write(name, value) {
    const section = workspace().locator('details:not([open])', {has: field(name)}).locator('summary');
    if (await section.count()) await section.click();
    await field(name).fill(String(value));
    await field(name).press('Enter');
}

// The solid has been tried with the drawing in view.
async function tried() {
    await page.waitForFunction(() => !wiring().checking);
    return page.evaluate(() => ({...wiring().check, hole: !!wiring().check?.hole, notices: wiring().notices()}));
}

async function insert() {
    await page.locator('[data-wiring-confirm]').click();
    await expect(workspace()).toBeHidden();
}

async function reopen() {
    if (!await page.locator('#mesh-properties-box.open').count()) {
        await page.evaluate(() => choose([dug()]));
        await page.locator('button[data-tool="settings"]:visible').first().click();
    }
    await page.locator('#mesh-properties-box.open [data-edit-wiring]').click();
    await workspace().locator('.line-projection canvas').waitFor();
}

// Where a point of the plan is on the page, with the whole side of the solid in view. Around it there is room for the buttons and the names.
async function spot(x, y, {size = [120, 80], on = page} = {}) {
    const box = await workspace(on).locator('.line-viewport').boundingBox(), [above, after, below, before] = [44, 34, 64, 76];
    const scale = Math.min((box.width - before - after) / Math.max(80, size[0] + 24), (box.height - above - below) / Math.max(58, size[1] + 24), 64);
    return [box.x + (box.width + before - after) / 2 + x * scale, box.y + (box.height + above - below) / 2 - y * scale];
}

// And where it is on the solid: z is how far it comes out of the side.
async function solidSpot(...point) {
    const box = await workspace().locator('.wiring-solid').boundingBox(), [x, y] = await page.evaluate(point => solidView.toView(new THREE.Vector3(...point)), point);
    return [box.x + x, box.y + y];
}

// The colours of these points of the page, as they are seen.
async function colours(spots) {
    const picture = await page.screenshot();
    return page.evaluate(async ([source, spots]) => {
        const image = Object.assign(new Image(), {src: 'data:image/png;base64,' + source});
        await image.decode();
        const context = Object.assign(document.createElement('canvas'), {width: image.width, height: image.height}).getContext('2d');
        context.drawImage(image, 0, 0);
        return spots.map(([x, y]) => [...context.getImageData(Math.round(x), Math.round(y), 1, 1).data].slice(0, 3));
    }, [picture.toString('base64'), spots]);
}

const click = async (x, y) => page.mouse.click(...await spot(x, y));
async function drag(from, to, {steps = 5} = {}) {
    await page.mouse.move(...await spot(...from));
    await page.mouse.down();
    await page.mouse.move(...await spot(...to), {steps});
    await page.mouse.up();
}

test('the workspace opens on the chosen solid, or on the only one there is', async () => {
    const message = page.locator('[data-remodal-id="wiring-modal"]');
    await page.locator('[data-open-wiring]').click();
    await expect(message).toBeVisible();
    await message.locator('.remodal-confirm').click();
    await expect(message).toBeHidden();

    await plate({chosen: false});
    await page.evaluate(() => { addSolid({size: [10, 10, 10], at: [0, 40, 0], hole: true, chosen: false}); });
    await open();
    await expect(workspace().locator('h2')).toBeFocused();
    await expect(workspace()).toContainText('Aggiungi una scheda');
    await page.keyboard.press('Escape');
    await expect(workspace()).toBeHidden();
    await expect(page.locator('[data-open-wiring]')).toBeFocused();

    // With two solids, and none of them chosen, it does not guess.
    await page.evaluate(() => { addSolid({size: [50, 20, 60], at: [90, 10, 0], chosen: false}); });
    await page.locator('[data-open-wiring]').click();
    await expect(message).toBeVisible();
    await message.locator('.remodal-close').click();
    await page.evaluate(() => choose([whole()[2]]));
    await open();
    await add('board');
    await tried();
    await insert();
    assert.deepEqual((await look()).centre, [90, 20, 0]);
    assert.deepEqual(page.errors, []);
});

test('the chosen solid fills the view, with the edges of what is already dug in it', async () => {
    await page.evaluate(async () => {
        addSolid({});
        addSolid({size: [30, 10, 40], at: [-28, 14, 0], hole: true});
        addSolid({size: [30, 10, 40], at: [27, 2, 0], hole: true});
        const plate = await unite();
        addSolid({size: [10, 10, 10], at: [500, 5, 0]});
        choose([plate]);
    });
    await open();
    // Where a row of the picture gets dark or pink, in millimetres from the middle.
    const edges = async () => {
        const [[x, y], [right]] = [await spot(-65, 10), await spot(65, 10)].map(point => point.map(Math.round));
        const picture = await page.screenshot({clip: {x, y, width: right - x, height: 1}});
        return page.evaluate(async source => {
            const image = Object.assign(new Image(), {src: 'data:image/png;base64,' + source});
            await image.decode();
            const context = Object.assign(document.createElement('canvas'), {width: image.width, height: 1}).getContext('2d');
            context.drawImage(image, 0, 0);
            const {data} = context.getImageData(0, 0, image.width, 1), places = new Set();
            for (let i = 0; i < image.width; i++) if (data[4 * i + 1] < 200) places.add(Math.round(130 * i / image.width - 65) || 0);
            return [...places].filter(place => place); // In the middle there is the axis of the drawing.
        }, picture.toString('base64'));
    };
    assert.deepEqual(await edges(), [-60, -43, -13, 60], 'from above, the hollow dug from above');
    await sideButton('bottom').click();
    assert.deepEqual(await edges(), [-60, 12, 42, 60], 'from below, the other one');
    assert.deepEqual(page.errors, []);
});

test('a board is added, dragged, turned and taken away, and only Inserisci changes the project', async () => {
    await plate();
    const history = await steps();
    await open();
    await add('board');
    assert.deepEqual((await pieces()).map(({model, at}) => [model, at]), [['nano-r4', [0, 0]]]);
    await drag([5, 3], [-29, 17]);
    assert.deepEqual((await pieces())[0].at, [-34, 14]);
    await expect(field('x')).toHaveValue('-34');
    await expect(field('y')).toHaveValue('14');
    // Seen from above, a turn is counted the other way round from the clock.
    await page.locator('[data-wiring-turn]').click();
    await expect(field('turn')).toHaveValue('90');
    // The next one goes where there is room for it.
    await add('breadboard');
    const [nano, breadboard] = await pieces();
    assert.equal(breadboard.model, 'breadboard-mini');
    const gap = Math.max(...[0, 1].map(axis => Math.abs(breadboard.at[axis] - nano.at[axis])));
    assert.ok(gap > 30, 'the breadboard does not cover the board');
    assert.deepEqual((await tried()).floors.map(floor => Math.round(floor)), [7, 6]);
    await page.locator('[data-wiring-remove]').click();
    assert.equal((await pieces()).length, 1);
    await command('undo');
    assert.deepEqual(await pieces(), [nano, breadboard]);
    for (let count = 0; count < 4; count++) await command('undo');
    assert.deepEqual(await pieces(), []);
    for (let count = 0; count < 4; count++) await command('redo');
    assert.deepEqual(await pieces(), [nano, breadboard]);
    assert.equal(await steps(), history);
    await insert();
    await expect(page.locator('.toast')).toContainText('Lo scavo è un Vuoto');
    assert.equal(await steps(), history + 1);
    assert.deepEqual((await look()).pieces, [nano, breadboard]);
    await page.locator('.undo-icon').first().click();
    await page.waitForFunction(() => whole().length === 1);
    assert.deepEqual(page.errors, []);
});

test('the side where one works is in sight, and is chosen on the solid or with a button', async () => {
    await plate();
    await open();
    const place = workspace().locator('.wiring-place'), help = page.locator('#wiring-status');
    const isOn = async (side, name) => {
        await expect(sideButton(side)).toHaveAttribute('aria-pressed', 'true');
        await expect(workspace().locator('.wiring-sides [aria-pressed="true"]')).toHaveCount(1);
        await expect(place).toContainText(name);
    };
    await isOn('top', 'Sopra');
    // In the drawing and on the solid that side has the same light colour. The rest of the solid keeps its own, a yellow.
    const isLight = ([red, green, blue]) => blue > red && red > green && green > 180;
    const [drawn, onTop, onFront] = await colours([await spot(40, 25), await solidSpot(40, -25, 0), await solidSpot(0, -40, -8)]);
    assert.deepEqual([drawn, onTop, onFront].map(isLight), [true, true, false], JSON.stringify([drawn, onTop, onFront]));

    await page.mouse.click(...await solidSpot(0, -40, -8));
    await isOn('front', 'Fronte');
    await expect(help).not.toContainText('Ora il disegno'); // There is none yet.
    assert.ok(isLight((await colours([await solidSpot(50, 0, 0)]))[0]));
    // Turning the solid does not choose anything. Home brings it back.
    const from = () => page.evaluate(() => solidView.view.camera.position.toArray().map(Math.round)), before = await from();
    const [x, y] = await solidSpot(0, 0, 0);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 90, y + 20, {steps: 4});
    await page.mouse.up();
    await isOn('front', 'Fronte');
    assert.notDeepEqual(await from(), before);
    await command('home');
    assert.deepEqual(await from(), before);

    // The whole drawing goes to the other side, and it is told. Undo brings it back.
    await add('board');
    await sideButton('left').click();
    await isOn('left', 'Sinistra');
    await expect(help).toContainText('Ora il disegno è sul lato Sinistra.');
    await command('undo');
    await isOn('front', 'Fronte');
    await expect(help).not.toContainText('Ora il disegno');
    // On the solid, a click chooses what is drawn there, or nothing.
    const chosen = () => page.evaluate(() => wiring().chosen);
    await page.mouse.click(...await solidSpot(-50, 0, 0));
    assert.equal(await chosen(), -1);
    await page.mouse.click(...await solidSpot(0, 0, 0));
    assert.equal(await chosen(), 0);
    assert.deepEqual(page.errors, []);
});

test('what was drawn is deleted beside it, in the list or with a key, and comes back with Annulla', async () => {
    await plate();
    await open();
    for (const name of ['board', 'breadboard', 'board']) await add(name);
    const all = await pieces(), left = async () => [(await pieces()).map(piece => all.findIndex(({at}) => String(at) === String(piece.at))), await page.evaluate(() => wiring().chosen)];
    assert.deepEqual(await left(), [[0, 1, 2], 2]);
    // The bin of another row leaves the choice where it was.
    await expect(row(0).last()).toHaveAccessibleName('Elimina Nano R4');
    await row(0).last().click();
    assert.deepEqual(await left(), [[1, 2], 1]);
    await page.locator('[data-wiring-remove]').click();
    assert.deepEqual(await left(), [[1], -1]);
    await expect(page.locator('[data-wiring-remove]')).toBeHidden();
    await command('undo');
    await command('undo');
    assert.deepEqual((await left())[0], [0, 1, 2]);
    await row(1).first().click();
    await expect(page.locator('#wiring-status')).toContainText('Canc');
    await page.keyboard.press('Delete');
    assert.deepEqual(await left(), [[0, 2], -1]);

    // A channel that is being drawn leaves nothing behind.
    await add('channel');
    await click(-50, 35);
    await click(50, 35);
    await page.locator('[data-wiring-stop]').click();
    await expect(page.locator('[data-wiring-stop]')).toHaveCount(0);
    assert.deepEqual(await left(), [[0, 2], -1]);
    // On a slow computer the buttons of a piece must not take a click before they are in their place.
    const buttons = workspace().locator('.wiring-tools');
    assert.equal(await page.evaluate(() => {
        main.$apply(() => wiring().choose(0));
        return getComputedStyle(document.querySelector('.wiring-tools')).visibility;
    }), 'hidden');
    await expect(buttons).toBeVisible();
    const [{y, height}, [, top]] = [await buttons.boundingBox(), await spot(0, 10)];
    assert.ok(y + height < top, `${y + height} is not above ${top}`);
    assert.deepEqual(page.errors, []);
});

test('the list is whole when nothing is chosen, and with the measures below it shows the chosen piece', async () => {
    await plate();
    await open();
    await page.evaluate(() => wiring().$apply(s => {
        for (const place of [[-30, 20], [30, 20], [-30, -20], [30, -20]]) {
            s.addBoard('nano-r4');
            s.form.at = place;
            s.measure();
        }
    }));
    for (const [from, to] of [[-50, -10], [10, 50]]) {
        await add('channel');
        await click(from, 0);
        await click(to, 0);
        await page.keyboard.press('Enter');
    }
    const list = workspace().locator('.wiring-pieces'), cut = () => list.evaluate(({scrollHeight, clientHeight}) => scrollHeight > clientHeight);
    const shown = async () => {
        const seen = await list.boundingBox(), rows = await Promise.all([0, 5].map(index => row(index).first().boundingBox()));
        return rows.map(({y, height}) => y >= seen.y - 1 && y + height <= seen.y + seen.height + 1);
    };
    assert.equal(await cut(), true);
    await expect.poll(shown).toEqual([false, true]);
    await click(-44, 24); // On the first board.
    await expect(row(0).first()).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(shown).toEqual([true, false]);
    // A piece that is only under the pointer does not look like the chosen one.
    const look = index => row(index).first().evaluate(button => getComputedStyle(button).backgroundColor), chosen = await look(0);
    await row(1).first().hover();
    assert.notEqual(await look(1), chosen);
    await click(0, -37);
    await expect(workspace().locator('.wiring-tools')).toBeHidden();
    await expect.poll(shown).toEqual([true, true]);
    assert.equal(await cut(), false);
});

test('the holes that are already in the solid are seen in the drawing, also from the other side', async () => {
    await plate();
    await open();
    await sideButton('bottom').click();
    await add('board');
    await insert();
    const reminder = page.locator('#toast-container .toast-info');
    await page.waitForTimeout(2_500); // The other messages of the CAD last one second: too short to read what is left to do.
    await expect(reminder).toHaveCount(1);
    await page.evaluate(() => choose(whole().filter(solid => !solid.hole)));
    await open();
    await expect(reminder).toHaveCount(0, {timeout: 2_500}); // It would cover the solid, just when another side is to be chosen.
    const greens = async () => (await colours([await spot(8, 4), await spot(8, 27)])).map(([, green]) => green); // Away from the lines of the grid.
    let [hollow, full] = await greens();
    assert.ok(hollow < full - 30, `${hollow} over the board below, ${full} beside it`);
    await workspace().getByLabel('Mostra scena').uncheck();
    [hollow, full] = await greens();
    assert.ok(Math.abs(hollow - full) < 3, `${hollow} and ${full} without the scene`);
    assert.deepEqual(page.errors, []);
});

test('a channel is drawn with clicks, bent by its middle and moved by its points', async () => {
    await plate();
    await open();
    await add('channel');
    await click(-40, 0);
    await click(-40, 20);
    await page.mouse.move(...await spot(10, 20));
    await click(10, 20);
    await click(10, 20); // The last point again ends it.
    let [channel] = await pieces();
    assert.deepEqual(channel.points, [[-40, 0], [-40, 20], [10, 20]]);
    assert.deepEqual([channel.wire, channel.width, channel.depth, channel.through], [{value: 1.5, from: 'start'}, 2.5, 2.5, [false, false]]);
    await drag([10, 20], [30, 25]);
    await drag([-40, 10], [-50, 10]);
    [channel] = await pieces();
    assert.deepEqual(channel.points, [[-40, 0], [-50, 10], [-40, 20], [30, 25]]);
    // Held by a stretch it moves whole.
    await drag([-48, 12], [-43, 7]);
    assert.deepEqual((await pieces())[0].points, [[-35, -5], [-45, 5], [-35, 15], [35, 20]]);

    // The next one starts with the same wire. Shift keeps a stretch level, Undo takes back a point, Enter ends.
    await write('wire', 2);
    assert.deepEqual((({wire, width, depth}) => [wire, width, depth])((await pieces())[0]), [{value: 2, from: 'yours'}, 3, 3]);
    await write('channel-depth', 4);
    await add('channel');
    await click(0, -10);
    await page.keyboard.down('Shift');
    await click(40, -13);
    await page.keyboard.up('Shift');
    await click(40, -30);
    await page.keyboard.press('Control+z');
    await click(20, -30);
    await page.keyboard.press('Enter');
    const [, next] = await pieces();
    assert.deepEqual(next.points, [[0, -10], [40, -10], [20, -30]]);
    assert.deepEqual([next.wire.value, next.width, next.depth], [2, 3, 4]);

    // Esc leaves the one being drawn, and then the tool. A single point is not a channel.
    await add('channel');
    await click(0, 30);
    await page.keyboard.press('Escape');
    await expect(workspace().locator('[data-wiring-add="channel"]')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(workspace().locator('[data-wiring-add="channel"]')).toHaveAttribute('aria-pressed', 'false');
    await add('channel');
    await click(0, 30);
    await expect(page.locator('[data-wiring-finish]')).toBeDisabled();
    await click(20, 30);
    await page.locator('[data-wiring-finish]').click();
    assert.equal((await pieces()).length, 3);
    // Inserisci keeps the channel still being drawn.
    await add('channel');
    await click(-50, -30);
    await click(-20, -30);
    await insert();
    assert.deepEqual((await look()).pieces.map(({points}) => points.length), [4, 3, 2, 2]);
    assert.deepEqual(page.errors, []);
});

test('the keyboard is enough to draw', async () => {
    await plate();
    await page.locator('[data-open-wiring]').focus();
    await page.keyboard.press('Enter');
    await workspace().locator('.line-projection canvas').waitFor();
    const press = async (...keys) => { for (const key of keys) await page.keyboard.press(key); };
    await workspace().locator('[data-wiring-add="board"]').focus();
    await press('Enter');
    await workspace().locator('.line-viewport').focus();
    await press('ArrowLeft', 'ArrowLeft', 'Shift+ArrowUp');
    assert.deepEqual((await pieces())[0].at, [-2, 10]);
    // The arrows are a single step of Undo.
    await press('Control+z');
    assert.deepEqual((await pieces())[0].at, [0, 0]);
    await press('Control+y');
    assert.deepEqual((await pieces())[0].at, [-2, 10]);

    await workspace().locator('[data-wiring-add="channel"]').focus();
    await press('Enter');
    await expect(workspace().locator('.line-viewport')).toBeFocused();
    await press('ArrowDown', 'Space', 'Shift+ArrowDown', 'Shift+ArrowDown', 'Space', 'Shift+ArrowRight', 'Space', 'Enter');
    assert.deepEqual((await pieces())[1].points, [[0, -1], [0, -21], [10, -21]]);
    await press('Delete');
    assert.equal((await pieces()).length, 1);
    // Before any arrow the point is in the middle. The buttons that go away, or off, leave the keys to the drawing.
    await workspace().locator('[data-wiring-add="channel"]').focus();
    await press('Enter', 'Space', 'Shift+ArrowUp', 'Space');
    const inDrawing = () => expect(workspace().locator('.line-viewport')).toBeFocused();
    await page.locator('[data-wiring-finish]').press('Enter');
    await inDrawing();
    assert.deepEqual((await pieces())[1].points, [[0, 0], [0, 10]]);
    await page.locator('[data-wiring-remove]').press('Enter');
    await inDrawing();
    assert.equal((await pieces()).length, 1);
    // The arrows of another piece are another step.
    await workspace().locator('[data-wiring-add="breadboard"]').focus();
    await press('Enter');
    const [first, second] = (await pieces()).map(({at}) => at), choose = index => row(index).first().press('Enter');
    for (const [index, key] of [[0, 'ArrowUp'], [1, 'ArrowDown']]) {
        await choose(index);
        await workspace().locator('.line-viewport').focus();
        await press(key, key);
    }
    const places = async () => (await pieces()).map(({at}) => at);
    assert.deepEqual(await places(), [[first[0], first[1] + 2], [second[0], second[1] - 2]]);
    await press('Control+z');
    assert.deepEqual(await places(), [[first[0], first[1] + 2], second]);
    const undo = page.locator('[data-wiring-undo]');
    while (await undo.isEnabled()) await undo.press('Enter');
    await inDrawing();
    assert.equal((await pieces()).length, 0);
    await press('Control+y', 'Control+y');
    assert.deepEqual(await places(), [[-2, 10]]);
    // Tab goes round inside the workspace.
    await workspace().locator('[data-wiring-confirm]').focus();
    await press('Tab');
    await expect(workspace().locator('[data-wiring-add="board"]')).toBeFocused();
    await press('Shift+Tab');
    await expect(workspace().locator('[data-wiring-confirm]')).toBeFocused();
    await press('Enter');
    await expect(workspace()).toBeHidden();
    assert.deepEqual((await look()).pieces[0].at, [-2, 10]);
    assert.deepEqual(page.errors, []);
});

test('on every side the hole opens level with it, and Unione digs just that', async () => {
    const box = {size: [120, 90, 100], at: [15, 65, -20]};
    const sides = {
        top: ['Sopra', 90, [15, 110, -20]], bottom: ['Sotto', 90, [15, 20, -20]], front: ['Fronte', 100, [15, 65, 30]], back: ['Retro', 100, [15, 65, -70]],
        left: ['Sinistra', 120, [-45, 65, -20]], right: ['Destra', 120, [75, 65, -20]]
    };
    // The union that was tried while drawing is the one of the CAD, also on a solid far from the middle that is still chosen.
    await page.evaluate(() => {
        const engine = main.getBooleanEngine().backends.manifold, {run} = engine;
        engine.run = async (...given) => { const result = await run.apply(engine, given); window.lastRun = volume(result); return result; };
    });
    for (const [side, [name, thickness, centre]] of Object.entries(sides)) {
        await page.evaluate(() => clear());
        await plate(box);
        await open();
        await sideButton(side).click();
        await expect(workspace().locator('.wiring-place')).toContainText(name);
        await add('board');
        await write('x', -16);
        const {floors, notices} = await tried();
        assert.deepEqual([floors.map(Math.round), notices], [[thickness - 9], []], name);
        await insert();
        const seen = await look();
        assert.deepEqual([seen.centre, seen.side, seen.hole, seen.matches], [centre, side, true, true]);
        const {dug, volume, trial, min, max} = await page.evaluate(async () => {
            const hole = volume(dug()), trial = 120 * 90 * 100 - lastRun, solid = await unite();
            const {min, max} = new THREE.Box3().setFromPoints(solid.geometry.vertices).applyMatrix4(solid.matrixWorld);
            return {dug: 120 * 90 * 100 - volume(solid), volume: hole, trial, min: min.toArray().map(Math.round), max: max.toArray().map(Math.round)};
        });
        assert.deepEqual([min, max], [[-45, 20, -70], [75, 110, 30]], name);
        for (const other of [volume, trial]) assert.ok(Math.abs(dug - other) < 1, `${name}: ${dug} instead of ${other}`);
    }
    await page.evaluate(() => { delete main.getBooleanEngine().backends.manifold.run; });
    assert.deepEqual(page.errors, []);
});

// A box of 120 × 80 × 16 that stands on its third axis, as the files for a printer do. Before a union the CAD moves such a solid a little, towards the back.
async function importBox() {
    const corner = index => ['vertex', index & 1 ? 120 : 0, index & 2 ? 80 : 0, index & 4 ? 16 : 0].join(' ');
    const faces = [[0, 2, 3], [0, 3, 1], [4, 5, 7], [4, 7, 6], [0, 1, 5], [0, 5, 4], [2, 6, 7], [2, 7, 3], [0, 4, 6], [0, 6, 2], [1, 3, 7], [1, 7, 5]];
    const file = `solid box\n${faces.map(face => `facet normal 0 0 0\nouter loop\n${face.map(corner).join('\n')}\nendloop\nendfacet\n`).join('')}endsolid box\n`;
    await page.evaluate(() => { clear(); main.$apply(() => main.importProject()); });
    await page.locator('#importInput').setInputFiles({name: 'Pezzo.stl', mimeType: 'model/stl', buffer: Buffer.from(file)});
    await page.locator('.modal-dialog [ng-click="upload()"]').click();
    await page.waitForFunction(() => whole().length === 1 && whole()[0].geometry.type === 'ImportedGeometry');
    await page.evaluate(() => choose(whole()));
}

test('an imported file is dug from below and from the back, and Unione leaves no film on the hole', async () => {
    for (const [side, size, middle, thickness] of [['bottom', [120, 80], [0, 0, 0], 16], ['back', [120, 16], [0, 8, -40], 80]]) {
        await importBox();
        await open();
        await sideButton(side).click();
        await add('channel');
        for (const x of [-20, 20]) await page.mouse.click(...await spot(x, 0, {size}));
        await page.keyboard.press('Enter');
        await page.locator('#wiring-through-1').check();
        await insert();
        const placed = await look();
        assert.deepEqual([placed.side, placed.centre], [side, middle]);
        // From outside the eye goes into the channel, and through the hole at its end.
        assert.deepEqual(await page.evaluate(async () => {
            const hole = dug(), place = hole.matrixWorld.clone().multiply(THREE.WiringPlan.place(hole.userData.wiring, hole.geometry).move);
            const back = new THREE.Matrix4().getInverse(place), down = new THREE.Vector3(0, -1, 0).transformDirection(place);
            const solid = await unite(), {material} = solid;
            solid.updateWorldMatrix(true, false);
            solid.material = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
            const seen = [0.1, 20.1].map(x => new THREE.Raycaster(new THREE.Vector3(x, 5, 0.1).applyMatrix4(place), down).intersectObject(solid)
                .map(({point}) => Math.round(-10 * point.applyMatrix4(back).y)));
            solid.material = material;
            return seen;
        }), [[25, 10 * thickness], []], side);
    }
    assert.deepEqual(page.errors, []);
});

test('two drawings on two sides of an imported file, joined at once, are both open', async () => {
    await importBox();
    for (const [side, y] of [['top', 20], ['bottom', 20], ['back', 0]]) {
        await page.evaluate(() => choose(whole().filter(solid => !solid.hole)));
        await open();
        await sideButton(side).click();
        await add('channel');
        for (const x of [-20, 20]) await page.mouse.click(...await spot(x, y, {size: side === 'back' ? [120, 16] : [120, 80]}));
        await page.keyboard.press('Enter');
        await insert();
    }
    // From outside the eye goes down to the floor of each channel, and not further.
    assert.deepEqual(await page.evaluate(async () => {
        const places = whole().filter(solid => solid.hole).map(hole => {
            hole.updateWorldMatrix(true, false);
            return hole.matrixWorld.clone().multiply(THREE.WiringPlan.place(hole.userData.wiring, hole.geometry).move);
        }).sort((a, b) => b.elements[13] - a.elements[13]), heights = places.map(place => place.elements[13]), solid = await unite(), {material} = solid;
        solid.updateWorldMatrix(true, false);
        solid.material = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
        const seen = places.map(place => {
            const back = new THREE.Matrix4().getInverse(place), down = new THREE.Vector3(0, -1, 0).transformDirection(place), y = Math.abs(down.y) > 0.5 ? -20 : 0;
            return new THREE.Raycaster(new THREE.Vector3(0.1, 5, y).applyMatrix4(place), down).intersectObject(solid).map(({point}) => Math.round(-10 * point.applyMatrix4(back).y))[0];
        });
        solid.material = material;
        return {heights: heights.map(Math.round), seen};
    }), {heights: [16, 8, 0], seen: [25, 25, 25]});
    assert.deepEqual(page.errors, []);
});

test('the drawing opens again from Proprietà, wherever the hole has gone', async () => {
    await plate({size: [120, 80, 100]});
    await open();
    await sideButton('bottom').click();
    await add('board');
    await write('x', -20);
    await insert();
    const first = await look(), history = await steps();
    assert.deepEqual([first.side, first.centre], ['bottom', [0, 0, 0]]);

    // Nothing changed: nothing is written.
    await reopen();
    await expect(sideButton('bottom')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('[data-wiring-confirm]').click();
    await expect(workspace()).toBeHidden();
    await expect(page.locator('[data-edit-wiring]')).toBeFocused();
    assert.equal(await steps(), history);

    // A change is one step, and the hole stays where it was.
    await reopen();
    await row(0).first().click();
    await write('depth', 12);
    await insert();
    assert.equal(await steps(), history + 1);
    const second = await look();
    assert.deepEqual([second.side, second.centre, second.max[1], first.max[1]], ['bottom', [0, 0, 0], 12, 9]);
    assert.deepEqual([second.pieces[0].depth, second.hole], [{value: 12, from: 'yours'}, true]);
    await expect(page.locator('#mesh-properties-box.open [data-edit-wiring]')).toBeVisible();

    // On another side and back to the first one, in the same place.
    await reopen();
    await sideButton('right').click();
    await sideButton('bottom').click();
    await page.locator('[data-wiring-confirm]').click();
    await expect(workspace()).toBeHidden();
    assert.equal(await steps(), history + 1);
    await reopen();
    await sideButton('right').click();
    await insert();
    const third = await look();
    assert.deepEqual([third.side, third.centre, third.pieces], ['right', [60, 40, 0], second.pieces]);

    // Undo and Redo, from the bar of the CAD.
    await page.locator('#mesh-properties-box.open .pyramid-inspector-v2-back').click();
    const turn = async name => { await page.locator(name).first().click(); await page.waitForTimeout(200); return look(); };
    assert.deepEqual(await turn('.undo-icon'), second);
    assert.deepEqual(await turn('.redo-icon'), third);

    // Moved and turned with the handles, duplicated, saved and opened again.
    await page.evaluate(() => handle(dug(), {by: [5, 0, -7], turn: [0, 0, 20]}));
    const turned = await look();
    assert.ok(turned.matches);
    const text = await page.evaluate(() => saved());
    await page.evaluate(() => clear());
    await page.evaluate(text => {
        window.before = main.history;
        main.$apply(() => main.importProject());
    }, text);
    await page.locator('#importInput').setInputFiles({name: 'scavo.spj', mimeType: 'application/json', buffer: Buffer.from(text)});
    await page.locator('.modal-dialog [ng-click="upload()"]').click();
    await page.waitForFunction(() => main.history !== before && main.history.states.length === 1);
    assert.deepEqual(await look(), turned);
    await reopen();
    assert.deepEqual(await pieces(), turned.pieces);
    await page.locator('[data-wiring-cancel]').click();
    await page.locator('#mesh-properties-box.open .pyramid-inspector-v2-back').click();
    const copies = await page.evaluate(() => {
        choose([dug()]);
        main.$apply(() => main.duplicateObjects());
        return whole().filter(solid => solid.userData.wiring).map(solid => look(solid).matches);
    });
    assert.deepEqual(copies, [true, true]);
    assert.deepEqual(page.errors, []);
});

test('with the same drawing, Applica digs as deep as its solid is now', async () => {
    await plate({at: [0, 28, 0]});
    await open();
    await add('channel');
    await click(-20, 0);
    await click(20, 0);
    await page.keyboard.press('Enter');
    await page.locator('#wiring-through-1').check();
    await insert();
    const first = await look();
    assert.deepEqual([first.min[1], first.max[1]], [19, 36]);
    // The plate becomes thicker downwards.
    await page.evaluate(() => {
        const solid = whole().find(solid => !solid.hole);
        choose([]);
        main.$apply(() => main.deleteObject(solid));
        addSolid({size: [120, 30, 80], at: [0, 21, 0]});
    });
    const history = await steps();
    for (let count = 0; count < 2; count++) {
        await reopen();
        await insert();
        const {min, max, pieces} = await look();
        assert.deepEqual([min[1], max[1], pieces], [5, 36, first.pieces]);
        assert.equal(await steps(), history + 1, 'the second time there is nothing to write');
    }
    assert.deepEqual(page.errors, []);
});

test('a hole that was stretched, or a drawing that cannot be read, stays as it is', async () => {
    await plate();
    await open();
    await add('board');
    await insert();
    const section = page.locator('#mesh-properties-box.open [wiring-settings]');
    const settings = async change => {
        await page.evaluate(change);
        await page.evaluate(() => choose([dug()]));
        await page.locator('button[data-tool="settings"]:visible').first().click();
        await section.waitFor();
    };
    const back = () => page.locator('#mesh-properties-box.open .pyramid-inspector-v2-back').click();
    const shape = () => page.evaluate(() => JSON.stringify(dug().geometry.vertices));
    await settings(() => {});
    await expect(section).toContainText('Schede e breadboard: 1. Canaline: 0.');
    await expect(section.locator('.cad-notice')).toHaveCount(0);
    await back();

    await settings(() => {
        dug().geometry.scale(1.2, 1, 1);
        main.initHistory(undefined, undefined, {commitImmediately: true});
    });
    await expect(section).toContainText('La forma non corrisponde più al disegno');
    await expect(page.locator('[data-edit-wiring]')).toBeDisabled();
    await back();
    const before = await shape();
    await settings(() => { dug().userData.wiring.version = 2; });
    await expect(section).toContainText('Questo disegno non si può leggere');
    await expect(page.locator('[data-edit-wiring]')).toBeDisabled();
    await page.evaluate(() => main.addWiring(dug()));
    await expect(workspace()).toBeHidden();
    assert.equal(await shape(), before);
    assert.equal(await page.evaluate(() => dug().userData.wiring.version), 2);
    assert.deepEqual(page.errors, []);
});

test('the handles and the scale of a union do not stretch what was drawn for a board', async () => {
    await plate();
    await open();
    await add('board');
    await insert();
    const locked = () => page.evaluate(() => [main.selectedObjects.length, THREE.MeasurementCalibration.protects(main.selectedObjects[0])]);
    assert.deepEqual(await locked(), [1, true]);
    await page.evaluate(async () => { choose([await unite()]); });
    assert.deepEqual(await locked(), [1, true]);
    await page.locator('button[data-tool="settings"]:visible').first().click();
    await expect(page.locator('#mesh-properties-box.open')).toContainText('Il pezzo contiene uno scavo di Hi-Storia');
    assert.deepEqual(page.errors, []);
});

test('a hole that comes out on the other side keeps its place when it is moved, and the union opens it', async () => {
    await plate();
    await open();
    await add('channel');
    await click(-20, 0);
    await click(20, 0);
    await page.keyboard.press('Enter');
    await page.locator('#wiring-through-1').check();
    await insert();
    // It ends at the workplane, where the CAD lifts whatever goes further down.
    const {min: [start, ...low], max} = await look();
    assert.deepEqual([low[0], max[1]], [0, 16]);
    const pressed = async (key, x) => {
        await page.keyboard.press(key);
        await page.waitForFunction(x => Math.abs(look().min[0] - x) < 0.02, x);
        const {min, max} = await look();
        assert.deepEqual([min[1], max[1]], [0, 16], key);
    };
    await pressed('ArrowRight', start + 1);
    await page.evaluate(() => choose(whole()));
    await pressed('ArrowLeft', start);
    assert.equal(await page.evaluate(() => new THREE.Box3().setFromObject(whole().find(solid => !solid.hole)).min.y), 0);
    // From below, the eye goes through the hole but not through the channel.
    assert.deepEqual(await page.evaluate(async () => {
        const solid = await unite(), material = solid.material;
        solid.updateWorldMatrix(true, false);
        solid.material = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
        const seen = [20.1, 0.1].map(x => new THREE.Raycaster(new THREE.Vector3(x, -5, 0.1), new THREE.Vector3(0, 1, 0)).intersectObject(solid).map(({point}) => +point.y.toFixed(2)));
        solid.material = material;
        return seen;
    }), [[], [0, 13.5]]);
    assert.deepEqual(page.errors, []);
});

test('measures are written in their fields, and what does not fit goes back with its reason', async () => {
    await plate();
    await open();
    await add('board');
    const own = async () => (await pieces())[0];
    await write('depth', 200);
    await expect(workspace()).toContainText('Questa misura non va bene');
    await expect(field('depth')).toHaveValue('9');
    await write('depth', '');
    await expect(field('depth')).toHaveValue('9');
    assert.equal((await own()).depth.value, 9);
    await write('length', 30);
    await expect(workspace()).toContainText('Un foro è troppo vicino al bordo');
    await expect(field('length')).toHaveValue('43.18');
    await write('depth', 10.5);
    await expect(workspace()).not.toContainText('Un foro è troppo vicino');
    await expect(field('depth').locator('xpath=ancestor::*[contains(@class, "line-field")]')).toContainText('misura tua');

    // Another board starts from these measures, without pins. On a narrower one the outlet gets narrower.
    await page.locator('#wiring-model').selectOption({label: 'Altra scheda'});
    await write('width', 12);
    let board = await own();
    assert.deepEqual([board.model, board.pins, board.width, board.outlets[0].width], ['other', null, {value: 12, from: 'yours'}, 13]);
    await write('clearance', 0.5);
    assert.equal((await own()).outlets[0].width, 12.2);
    const section = name => workspace().locator('summary', {hasText: name}).click();
    await section('Perni');
    await add('pin');
    await add('pin');
    await write('hole-1-x', 20);
    await write('pin-diameter', 2);
    await section('Uscite');
    await page.locator('#wiring-outlet-0-side').selectOption({label: 'In alto'});
    await write('outlet-0-centre', 15);
    board = await own();
    assert.deepEqual([board.pins.at, board.pins.diameter, board.pins.from], [[[2.5, 2.5], [20, 2.5]], 2, 'yours']);
    assert.deepEqual([board.outlets[0].side, board.outlets[0].centre, board.outlets[0].from], ['back', 15, 'yours']);
    await workspace().locator('[aria-label="Togli il perno 1"]').click();
    await workspace().locator('[aria-label="Togli l’uscita 1"]').click();
    board = await own();
    assert.deepEqual([board.pins.at, board.outlets], [[[20, 2.5]], []]);
    await page.locator('#wiring-model').selectOption({label: 'Nano R4'});
    assert.deepEqual((await own()).pins.at.length, 4);

    await add('channel');
    await click(-50, -20);
    await click(-50, -35);
    await click(50, -35);
    await page.keyboard.press('Enter');
    await write('wire', 1);
    await page.locator('#wiring-through-1').check();
    await section('Punti');
    await write('point-2-x', 45);
    await workspace().locator('[aria-label="Togli il punto 2"]').click();
    const [, channel] = await pieces();
    assert.deepEqual(channel, {kind: 'channel', wire: {value: 1, from: 'yours'}, width: 2, depth: 2, points: [[-50, -20], [45, -35]], through: [false, true]});
    await expect(workspace().locator('[aria-label="Togli il punto 1"]')).toBeDisabled();
    assert.deepEqual((await tried()).floors.map(Math.round), [7, 14]);
    await insert();
    // The hole at its end comes out below.
    assert.equal((await look()).min[1], 0);
    assert.deepEqual(page.errors, []);
});

test('what would be wrong in the print is told, and nothing stops the insertion', async () => {
    const small = {size: [120, 10.3, 80]};
    await page.evaluate(() => localStorage.setItem('sugarcad.printer', JSON.stringify({nozzle: .6})));
    await plate(small);
    await open();
    const words = workspace().locator('.line-controls');
    await add('board');
    assert.deepEqual((await tried()).floors.map(floor => +floor.toFixed(2)), [1.3]);
    await expect(words).toContainText('Resta uno spessore di 1,3 mm.');
    await add('breadboard');
    await tried();
    await expect(words).toContainText('Resta uno spessore di soli 0,3 mm: ne servono almeno 1,2.');
    await write('depth', 12);
    await tried();
    await expect(words).toContainText('Esce dall’altra parte del pezzo.');
    await write('y', 300);
    await tried();
    await expect(words).toContainText('È fuori dal pezzo.');
    await expect(workspace().locator('.wiring-pieces')).toContainText('fuori');
    await page.locator('[data-wiring-remove]').click();
    await add('channel');
    await click(-50, 38);
    await click(50, 38);
    await page.keyboard.press('Enter');
    const {walls, wall} = await tried();
    assert.ok(walls.length > 0 && wall === 1.2);
    await expect(words).toContainText('pareti più sottili di 1,2 mm');
    await insert();
    assert.equal((await look()).pieces.length, 2);
    await page.evaluate(() => localStorage.removeItem('sugarcad.printer'));
    assert.deepEqual(page.errors, []);
});

test('a floor of just the least thickness is enough', async () => {
    await plate({size: [120, 10.2, 80]}); // For a computer 10.2 less 9 is a hair under 1.2.
    await open();
    const words = workspace().locator('.wiring-floor'), state = workspace().locator('.wiring-pieces small');
    await add('board');
    assert.ok(Math.abs((await tried()).floors[0] - 1.2) < 1e-4);
    await expect(words).toHaveText('Resta uno spessore di 1,2 mm.');
    await expect(state).toHaveCount(0);
    await write('depth', 9.01);
    await tried();
    await expect(words).toHaveText('Resta uno spessore di soli 1,19 mm: ne servono almeno 1,2.');
    await expect(state).toHaveText('fondo sottile');
    assert.deepEqual(page.errors, []);
});

test('two drawings on two sides of a solid know about each other before the union', async () => {
    await plate({size: [120, 24, 80]});
    await open();
    await add('board');
    assert.deepEqual((await tried()).floors.map(Math.round), [15]);
    await insert();
    await page.evaluate(() => choose(main.sceneObjects.filter(object => !object.hole)));
    await open();
    await sideButton('bottom').click();
    await add('breadboard');
    assert.deepEqual((await tried()).floors.map(Math.round), [5]);
    await expect(workspace().locator('.line-controls')).toContainText('Resta uno spessore di 5 mm.');
    await write('depth', 16);
    await tried();
    await expect(workspace().locator('.line-controls')).toContainText('Esce dall’altra parte del pezzo.');
    await write('depth', 10);
    await tried();
    await insert();
    // The first one, opened again, knows about the second. Its own hole does not count.
    await page.evaluate(() => { main.$apply(() => { main.$root.$broadcast('openWiring', whole().find(({userData: {wiring}}) => wiring?.pieces[0].model === 'nano-r4')); }); });
    await expect(workspace().locator('.line-projection canvas')).toBeVisible();
    await page.waitForFunction(() => wiring().check && !wiring().checking);
    assert.deepEqual((await tried()).floors.map(Math.round), [5]);
    assert.deepEqual(page.errors, []);
});

test('a solid with a defect is told apart from a drawing that cannot be dug', async () => {
    await page.evaluate(() => {
        // Two boxes one inside the other: the walls of the inner one cross those of the outer one.
        const geometry = new THREE.BoxGeometry(120, 16, 80);
        geometry.merge(new THREE.BoxGeometry(40, 30, 20));
        addSolid({geometry, at: [0, 8, 0]});
    });
    await open();
    await add('board');
    await write('y', 25);
    const {broken, failed, hole} = await tried();
    assert.deepEqual([broken, failed, hole], ['solid', null, true]);
    await expect(workspace()).toContainText('Questo pezzo ha già un difetto');
    await expect(page.locator('.toast')).toHaveCount(0); // The check is silent: nobody has asked for a union yet.
    await insert();
    assert.ok((await look()).matches);
    assert.deepEqual(page.errors, []);
});

test('where the union fails there is a mark, and the drawing can be inserted all the same', async () => {
    await plate();
    await open();
    await page.evaluate(() => {
        window.engine = main.getBooleanEngine().backends.manifold;
        window.tries = 0;
        engine.run = async () => {
            tries++;
            throw Object.assign(new Error('BOOLEAN_RESULT_INVALID'), {
                code: 'BOOLEAN_RESULT_INVALID', details: {witnesses: [{points: [['-20/2', '16', '-5/1'], ['0', '16', '0']]}], inputOutcome: 'VALID'}
            });
        };
    });
    await add('board');
    const {failed, broken, hole} = await tried();
    assert.deepEqual([failed, broken, hole], [[[-10, 5]], null, true]);
    assert.equal(await page.evaluate(() => tries), 4);
    await expect(workspace()).toContainText('Dove vedi il cerchio rosso l’Unione non riesce');
    // A slow computer does not try again what has taken too long.
    for (const [code, details] of [['BOOLEAN_RESULT_VALIDATION_FAILED', {reason: 'RESOURCE_BUDGET'}], [undefined, undefined]]) {
        await page.evaluate(([code, details]) => {
            tries = 0;
            engine.run = async () => { tries++; throw Object.assign(new Error(code || 'MANIFOLD_WORKER_TIMEOUT'), {code, details}); };
        }, [code, details]);
        await write('x', code ? -10 : -15);
        const {failed, broken} = await tried();
        assert.deepEqual([failed, broken, await page.evaluate(() => tries)], [null, 'calculation', 1]);
        await expect(workspace()).toContainText('Il calcolo non è riuscito');
    }
    // A change that works takes the mark away.
    await page.evaluate(() => { delete engine.run; });
    await write('x', -20);
    await expect(workspace()).not.toContainText('cerchio rosso');
    assert.equal((await tried()).failed, null);
    // At a further attempt the plan is drawn a little deeper. What is told is what the drawing leaves.
    await page.evaluate(() => {
        tries = 0;
        engine.run = async () => {
            tries++;
            delete engine.run;
            throw Object.assign(new Error('BOOLEAN_RESULT_INVALID'), {code: 'BOOLEAN_RESULT_INVALID'});
        };
    });
    await write('x', -25);
    const {floors, failed: still, broken: wrong} = await tried();
    assert.deepEqual([floors.map(floor => +floor.toFixed(3)), still, wrong, await page.evaluate(() => tries)], [[7], null, null, 1]);
    await insert();
    assert.deepEqual(page.errors, []);
});

test('leaving a drawing that has changed asks first', async () => {
    await plate();
    await open();
    await add('board');
    page.answer = false;
    await page.keyboard.press('Escape');
    await expect(workspace()).toBeVisible();
    assert.equal(page.questions.length, 1);
    await command('undo');
    await page.locator('[data-wiring-cancel]').click();
    await expect(workspace()).toBeHidden();
    assert.equal(page.questions.length, 1, 'with nothing in it, it just closes');
    await open();
    await add('board');
    page.answer = true;
    await page.locator('[data-wiring-cancel]').click();
    await expect(workspace()).toBeHidden();
    assert.equal(page.questions.length, 2);
    assert.equal(await page.evaluate(() => whole().length), 1);
    // The mouse and the keys are again of the scene.
    await page.evaluate(() => choose(whole()));
    await page.keyboard.press('Delete');
    await page.waitForFunction(() => whole().length === 0);
    assert.deepEqual(page.errors, []);
});

test('it can be used with a finger, also on a small screen', async () => {
    const phone = await boot({viewport: {width: 1024, height: 600}, hasTouch: true});
    try {
        await phone.evaluate(() => { addSolid({}); });
        await open(phone);
        const fits = await workspace(phone).evaluate(dialog => [dialog.scrollWidth <= dialog.clientWidth, dialog.querySelector('.line-footer').getBoundingClientRect().bottom <= innerHeight,
            dialog.querySelector('.line-viewport').clientWidth > 500]);
        assert.deepEqual(fits, [true, true, true]);
        const tap = async (x, y) => phone.touchscreen.tap(...await spot(x, y, {on: phone}));
        await add('channel', phone);
        await tap(-40, 0);
        await tap(0, 0);
        await tap(0, 20);
        await tap(0, 20);
        assert.deepEqual((await pieces(phone))[0].points, [[-40, 0], [0, 0], [0, 20]]);
        // A finger drags the end of the channel.
        const [from, to] = [await spot(0, 20, {on: phone}), await spot(30, 25, {on: phone})], client = await phone.context().newCDPSession(phone);
        const touch = (type, points) => client.send('Input.dispatchTouchEvent', {type, touchPoints: points.map(([x, y]) => ({x, y}))});
        await touch('touchStart', [from]);
        for (let step = 1; step <= 5; step++) await touch('touchMove', [from.map((value, axis) => value + (to[axis] - value) * step / 5)]);
        await touch('touchEnd', []);
        assert.deepEqual((await pieces(phone))[0].points, [[-40, 0], [0, 0], [30, 25]]);
        assert.deepEqual(phone.errors, []);
    } finally {
        await phone.context().close();
    }
});

test('without a drawing surface it says so, and closes', async () => {
    const poor = await boot({script: () => {
        const context = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return window.noDrawing && /webgl/.test(kind) ? null : context.call(this, kind, ...rest); };
    }});
    try {
        await poor.evaluate(() => { addSolid({}); window.noDrawing = true; });
        await poor.locator('[data-open-wiring]').click();
        await expect(workspace(poor)).toContainText('L’anteprima ortogonale non è disponibile');
        for (const name of ['board', 'channel']) await expect(workspace(poor).locator(`[data-wiring-add="${name}"]`)).toBeDisabled();
        await expect(poor.locator('[data-wiring-confirm]')).toBeDisabled();
        await poor.keyboard.press('Escape');
        await expect(workspace(poor)).toBeHidden();
    } finally {
        await poor.context().close();
    }
});
