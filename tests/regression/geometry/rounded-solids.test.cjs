'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {after, before, beforeEach, test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';
const kinds = ['Cube', 'Cylinder', 'Cone', 'Pyramid', 'Roof', 'Roundedroof',
    'Tetrahedron', 'Octahedron', 'Dodecahedron', 'Icosahedron'];
// What the handles do, one gesture after the other: degrees and sizes.
const turned = [[[0, 30, 0], [1, 1, 1]]];
const stretched = [[[0, 0, 0], [1.5, 1, 1]]];
const both = [[[20, 30, 10], [1, 1.5, 0.8]], [[0, 50, 0], [1, 1, 1]]];
let browser, page;

async function openPage() {
    const html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    const page = await browser.newPage({viewport: {width: 1366, height: 768}});
    page.setDefaultTimeout(30_000);
    page.errors = [];
    page.on('pageerror', error => page.errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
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
    return page;
}

async function ready() {
    await page.waitForFunction(() => {
        window.main = window.angular?.element(document.getElementById('main')).scope();
        return !!main?.renderer?.domElement?.clientWidth && main.history.states.length &&
            !document.querySelector('.total')?.classList.contains('hided');
    }, null, {timeout: 40_000});
    await page.evaluate(() => {
        // Nobody looks at the scene here.
        main.renderer.render = (scene, camera) => {
            scene.updateMatrixWorld();
            camera.updateMatrixWorld();
        };
        main.startAnimation = () => {};
        main.gridSize = {w: 3000, h: 3000};
        // The automatic save has its own tests: on a slow computer it would come while a solid is being changed.
        main.modelerSettings.autosave = false;
        main.setupAutoSave();
        window.pause = time => new Promise(resolve => setTimeout(resolve, time));
        window.until = async check => {
            for (const end = Date.now() + 10_000; !check(); await pause(5)) {
                if (Date.now() > end) throw new Error('Still waiting for ' + check);
            }
        };
        window.whole = () => main.sceneObjects.filter(object => !main.isChildOfBooled(object));
        window.choose = solids => {
            main.deselectAll();
            main.selectedObjects = solids;
            main.selectObjects();
        };
        window.clear = () => main.$apply(() => {
            main.deselectAll();
            [...main.sceneObjects].forEach(object => main.deleteObject(object));
        });
        // Far from the plane and from the others: nobody has to move it.
        window.create = (kind, title = kind) => {
            const place = whole().length, others = whole();
            main.$apply(() => { main['add' + kind](); });
            main.$apply(() => main.deselectAll());
            const solid = whole().find(solid => !others.includes(solid));
            solid.position.set(80 * (place % 8), 60, 80 * Math.floor(place / 8));
            solid.userData.title = title;
            return solid;
        };
        window.handle = (solid, gestures) => gestures.forEach(([degrees, sizes]) => {
            choose([solid]);
            main.selectionGroup.rotation.set(...degrees.map(THREE.Math.degToRad));
            main.selectionGroup.scale.set(...sizes);
            main.selectionGroup.updateMatrixWorld(true);
            main.deselectAll();
        });
        window.join = async (...solids) => {
            main.$apply(() => {
                choose(solids);
                main.boolObjects('union');
            });
            await until(() => !main.booling && main.selectedObjects[0]?.geometry.type === 'BooledGeometry');
            const [union] = main.selectedObjects;
            main.$apply(() => main.deselectAll());
            union.userData.title = 'union';
            return union;
        };
        window.panel = () => angular.element(document.getElementById('mesh-properties-box')).scope();
        const settings = () => [...document.querySelectorAll('button[data-tool="settings"]')].find(button => button.offsetParent);
        // Each change is typed after the other, with the panel open.
        window.edit = async (solid, ...changes) => {
            main.$apply(() => choose([solid]));
            settings().click();
            await until(() => panel().actualObject === solid && panel().meshProperties.type);
            await pause(60);
            for (const change of changes) {
                panel().$apply(() => { _.merge(panel().meshProperties, change); });
                await pause(20);
            }
            (document.querySelector('#mesh-properties-box .pyramid-inspector-v2-back') || settings()).click();
            await pause(20);
            main.$apply(() => main.deselectAll());
        };
        window.step = async () => {
            // Closing Proprietà may still have to write its own.
            await pause(30);
            main.$apply(() => main.initHistory(undefined, undefined, {commitImmediately: true}));
            return main.history.actualState;
        };
        // Where every point of a solid is, and of its parts.
        const shape = solid => ({title: solid.userData.title, type: solid.geometry.type,
            points: solid.geometry.vertices.map(vertex => vertex.clone().applyMatrix4(solid.matrixWorld).toArray()),
            volume: solid.geometry.faces.reduce((sum, face) => {
                const [a, b, c] = [face.a, face.b, face.c].map(i => solid.geometry.vertices[i]);
                return sum + a.dot(b.clone().cross(c)) / 6;
            }, 0),
            parts: solid.children.map(shape)});
        window.shapes = () => {
            main.scene.updateMatrixWorld(true);
            return whole().map(shape);
        };
    });
}

before(async () => {
    browser = await chromium.launch({channel: 'chrome', headless: true,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    page = await openPage();
    await ready();
});
beforeEach(() => page.evaluate(() => clear()));
after(() => browser?.close());

// How far the points of a solid are from the nearest ones of the other, both ways. Their order does not matter.
function distance(one, other) {
    const farthest = (from, to) => Math.max(...from.map(([x, y, z]) =>
        Math.min(...to.map(([a, b, c]) => Math.hypot(x - a, y - b, z - c)))));
    return Math.max(farthest(one.points, other.points), farthest(other.points, one.points));
}

const leaves = shapes => shapes.flatMap(shape => shape.parts.length ? leaves(shape.parts) : [shape]);

function assertSame(now, before, when) {
    assert.deepEqual(now.map(({title, type}) => [title, type]), before.map(({title, type}) => [title, type]), when);
    const wrong = now.map((shape, i) => [shape, before[i]]).filter(([one, other]) => !(distance(one, other) < 1e-6))
        .map(([one, other]) => `${one.title || one.type}: ${distance(one, other).toFixed(3)} mm, ` +
            `${other.volume.toFixed(0)} mm³ become ${one.volume.toFixed(0)}`);
    assert.deepEqual(wrong, [], when);
}

async function recover(command, reached) {
    await page.evaluate(command => main.$apply(() => main.recoverHistory(command)), command);
    await page.waitForFunction(reached => main.history.actualState === reached, reached);
    await page.evaluate(() => main.$apply(() => main.deselectAll()));
}

async function openFile(file) {
    await page.evaluate(() => {
        window.replaced = main.history;
        main.$apply(() => main.importProject());
    });
    await page.locator('#importInput').setInputFiles({name: 'Arrotondati.spj', mimeType: 'application/json', buffer: Buffer.from(file)});
    await page.locator('.modal-dialog [ng-click="upload()"]').click();
    await page.waitForFunction(() => main.history !== replaced && main.history.states.length === 1);
}

const saveFile = () => page.evaluate(() => JSON.stringify(main.buildSPJData(false)));
const shapes = () => page.evaluate(() => shapes());

test('a rounded solid that is then turned, stretched or both keeps its shape', {timeout: 180_000}, async () => {
    const steps = await page.evaluate(async ({kinds, turned, stretched, both}) => {
        const make = async (title, kind, gestures, change) => {
            const solid = create(kind, title);
            await edit(solid, {roundSize: 2, ...change});
            handle(solid, gestures);
        };
        await make('turned', 'Cube', turned);
        await make('stretched', 'Cube', stretched);
        await make('smooth', 'Cube', both, {roundPrecision: 8});
        await make('twisted', 'Cube', both, {twisted: true, twistAngle: 40});
        for (const kind of kinds) await make(kind, kind, both);
        return step();
    }, {kinds, turned, stretched, both});
    const now = await shapes();
    // The next step has nothing to do with them.
    await page.evaluate(async () => {
        create('Cube', 'another');
        await step();
    });
    await recover('-', steps);
    assertSame(await shapes(), now, 'Undo');
    await recover('+', steps + 1);
    assertSame((await shapes()).slice(0, -1), now, 'Redo');
    await recover('-', steps);

    const file = await saveFile();
    await page.evaluate(() => new Promise((resolve, reject) =>
        main.saveToLocalStorage(false, true, error => error ? reject(error) : resolve())));
    await page.reload();
    await ready();
    await page.waitForFunction(count => whole().length === count, now.length);
    assertSame(await shapes(), now, 'the copy in the browser');

    await openFile(file);
    assertSame(await shapes(), now, 'the file opened again');
    // The file says when each solid was rounded: before the first gesture.
    assert.deepEqual([...new Set(JSON.parse(file).objects.map(solid => solid.roundAfterTransformations))], [0]);
});

test('the pieces of a union keep their shape too, together and apart', {timeout: 90_000}, async () => {
    const steps = await page.evaluate(async ({turned, both}) => {
        const parts = ['Cube', 'Cylinder', 'Pyramid'].map(kind => create(kind));
        for (const part of parts) await edit(part, {roundSize: 2});
        // One before, one after and one between two gestures.
        handle(parts[0], turned);
        handle(parts[1], [[[0, 0, 0], [1, 1.5, 1]]]);
        await edit(parts[1], {roundSize: 3});
        handle(parts[1], [[[40, 0, 0], [1, 1, 1]]]);
        parts.forEach((part, i) => part.position.set(9 * i, 60, 0));
        const union = await join(await join(parts[0], parts[1]), parts[2]);
        handle(union, both);
        return step();
    }, {turned, both});
    const now = await shapes(), pieces = leaves(now);
    assert.deepEqual(pieces.map(({title}) => title).sort(), ['Cube', 'Cylinder', 'Pyramid']);
    await page.evaluate(async () => {
        create('Cube', 'another');
        await step();
    });
    await recover('-', steps);
    assertSame(leaves(await shapes()), pieces, 'Undo');
    await openFile(await saveFile());
    assertSame(await shapes(), now, 'the union opened again');
    assertSame(leaves(await shapes()), pieces, 'its pieces in the file opened again');

    // Separa, first the last union and then the one inside it.
    await page.evaluate(() => {
        for (let union; (union = whole().find(solid => solid.geometry.type === 'BooledGeometry'));) {
            main.$apply(() => {
                choose([union]);
                main.unBoolObjects();
            });
            main.$apply(() => main.deselectAll());
        }
    });
    const byTitle = shapes => [...shapes].sort((a, b) => a.title.localeCompare(b.title));
    assertSame(byTitle(await shapes()), byTitle(pieces), 'the pieces, separated');
    await openFile(await saveFile());
    assertSame(byTitle(await shapes()), byTitle(pieces), 'the pieces, separated and opened again');
});

test('the replicas of a rounded solid are rounded in the file opened again', {timeout: 60_000}, async () => {
    await page.evaluate(async turned => {
        const solid = create('Cube');
        await edit(solid, {roundSize: 2});
        handle(solid, turned);
        main.$apply(() => {
            solid.replicaMaster = true;
            main.replicas[solid.name] = {replicas: [], model: {selected: 'grid', rotation: {x: 0, y: 0, z: 0}, transformations: [],
                types: {grid: {params: {num: {x: 3, y: 1, z: 1}, gap: {x: 10, y: 0, z: 0}}}}, link: true, follow: false}};
            main.placeReplicas(solid.name);
        });
    }, turned);
    const inOrder = shapes => [...shapes].sort((a, b) => a.points[0][0] - b.points[0][0]);
    const now = await shapes();
    assert.equal(now.length, 3);
    await openFile(await saveFile());
    assertSame(inOrder(await shapes()), inOrder(now), 'the file opened again');
});

test('Proprietà rounds a solid as it was before it was turned', {timeout: 180_000}, async () => {
    const compare = async (kind, one, other) => {
        await page.evaluate(() => clear());
        const [first, second] = await page.evaluate(async ({kind, steps}) => {
            for (const list of steps) {
                const solid = create(kind);
                for (const step of list) await (Array.isArray(step) ? handle(solid, step) : edit(solid, step));
                solid.position.set(0, 60, 0);
            }
            return shapes();
        }, {kind, steps: [one, other]});
        return distance(first, second) < 1e-6 ? null : `${distance(first, second).toFixed(3)} mm, ` +
            `${first.volume.toFixed(0)} mm³ instead of ${second.volume.toFixed(0)}`;
    };
    const wrong = {};
    const check = async (title, kind, one, other) => {
        const told = await compare(kind, one, other);
        if (told) wrong[title] = told;
    };
    const round = {roundSize: 2};
    for (const kind of ['Cube', 'Cone', 'Icosahedron']) await check(kind + ' turned and then rounded', kind, [turned, round], [round, turned]);
    await check('stretched, turned and then rounded', 'Cube', [stretched, turned, round], [{parameters: {width: 30}}, round, turned]);
    await check('turned, then another size', 'Cube', [round, turned, {parameters: {width: 30}}], [{parameters: {width: 30}}, round, turned]);
    await check('turned and stretched, then see-through', 'Cube', [round, both, {opacity: 0.5}], [round, both]);
    await check('turned and stretched, then smoother', 'Cube', [round, both, {roundPrecision: 8}], [{roundSize: 2, roundPrecision: 8}, both]);
    await check('turned in Proprietà', 'Cube', [round, {rotation: {y: 30}}, {opacity: 0.5}], [round, turned]);
    await check('no longer rounded', 'Cube', [round, both, {roundSize: 0}], [both]);
    // The radius is the one written in the panel also on a solid already stretched.
    await check('stretched and then rounded', 'Cube', [stretched, round], [{parameters: {width: 30}}, round]);
    await check('rounded, stretched and rounded again', 'Cube', [round, stretched, {roundSize: 3}], [{parameters: {width: 30}}, {roundSize: 3}]);
    assert.deepEqual(wrong, {});
});

test('a change that does nothing is not counted', {timeout: 60_000}, async () => {
    const [now, count] = await page.evaluate(async ({turned, stretched}) => {
        const solid = create('Cube');
        // Turned in Proprietà and turned back: it stays in the list, the file leaves it out.
        await edit(solid, {rotation: {y: 30}}, {rotation: {y: 0}});
        handle(solid, stretched);
        await edit(solid, {roundSize: 2});
        handle(solid, turned);
        return [shapes(), solid.transformations.length];
    }, {turned, stretched});
    const file = await saveFile(), [saved] = JSON.parse(file).objects;
    assert.deepEqual([count, saved.transformations.length, saved.roundAfterTransformations], [3, 2, 1]);
    await openFile(file);
    assertSame(await shapes(), now, 'the file opened again');
});

test('an older project opens as it did, and stays as it is', {timeout: 60_000}, async () => {
    // Saved by 2.7.1, which rounded last. The volumes are those it showed when it opened the file.
    const older = fs.readFileSync(path.join(__dirname, 'fixtures', 'rounded-before-2.7.2.spj'), 'utf8');
    const volumes = shapes => leaves(shapes).map(({title, volume}) => [title, Math.round(volume)]);
    await openFile(older);
    const now = await shapes();
    assert.deepEqual(volumes(now), [['turned', 8097], ['stretched', 11483], ['stretched and turned', 12274],
        ['piece turned', 8097], ['piece', 7563]]);
    // From now on nothing changes, even turning it again.
    await page.evaluate(gestures => whole().forEach(solid => handle(solid, gestures)), both);
    const later = await shapes();
    await openFile(await saveFile());
    assertSame(leaves(await shapes()), leaves(later), 'turned again, saved and opened');

    // The way to put right a solid that was only turned: another radius in Proprietà, and then its own again.
    await openFile(older);
    await page.evaluate(() => edit(whole()[0], {roundSize: 3}, {roundSize: 2}));
    assert.deepEqual(volumes(await shapes()).find(([title]) => title === 'turned'), ['turned', 7563]);

    // A number that cannot be true is as none.
    const spoiled = JSON.parse(older);
    [-1, 1.5, 'x', 99].forEach((number, i) => {
        const solid = spoiled.objects[Math.min(i, 3)];
        (solid.object.children?.[0] || solid).roundAfterTransformations = number;
    });
    await openFile(JSON.stringify(spoiled));
    assertSame(leaves(await shapes()), leaves(now), 'a wrong number');
    assert.deepEqual(page.errors, []);
});
