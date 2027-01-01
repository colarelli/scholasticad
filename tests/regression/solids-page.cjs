'use strict';

// A page with the CAD, and what the tests on the shape of the solids do in it: they make solids, turn them with the
// handles, change them in Proprietà, join them, go back with Undo and open the saved file again.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const root = path.resolve(__dirname, '../..');
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';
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
        return !!main?.renderer?.domElement?.clientWidth && main.history.states.length && main.loadedFonts?.['lato-regular'] &&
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

        // The solids that the sidebar does not add with a click.
        const put = geometry => main.addObject(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({color: 0xe74c3c})));
        const bare = geometry => {
            const box = new THREE.BoxGeometry(12, 20, 9, 2, 6, 2);
            geometry.vertices = box.vertices;
            geometry.faces = box.faces;
            geometry.computeFaceNormals();
            return geometry;
        };
        const pieces = [Array.from({length: 13}, (_, i) => ({x: i / 4, y: 2 + Math.sin(i / 2)}))];
        const settings = {drawWidth: 2, drawHeight: 3, drawSmoothness: 0.08, enableJunctions: false, junctorWidth: 1.5, junctorHeight: 2};
        const others = {
            Imported: () => put(bare(new THREE.ImportedGeometry())),
            Hammered: () => put(bare(new THREE.HammeredGeometry())),
            Freehand: () => put(Object.assign(buildFreehandDrawing(pieces, settings).geometry,
                {freehandRecipe: {version: 1, coordinates: 'workplane-cm', settings, pieces, offset: [0, 0, 0]}})),
            Points: () => put(Object.assign(main.rebuildSplineGeometry([[2, 3], [5, 3], [3, 6]].map(([x, y]) =>
                ({x, y, type: 'linear', cp1: {x, y}, cp2: {x, y}})), true, 8),
                {splineRecipe: {version: 1, coordinates: 'workplane-cm-xz', depth: 8, offset: [0, 0, 0]}})),
            Revolution: () => put(LatheDrawing.buildSource({version: 1, coordinates: 'workplane-cm-axis-x0',
                profiles: [[{x: -1, y: 0}, {x: -2, y: 3}]], offset: [0, 0, 0],
                settings: {segments: 17, drawSmoothness: 0, wallThickness: 1, solidFill: false}}, []))
        };
        // Far from the plane and from the others: nobody has to move it.
        window.create = async (kind, title = kind) => {
            const before = whole(), place = before.length;
            main.$apply(() => { others[kind] ? others[kind]() : main['add' + kind](); });
            const added = () => whole().find(solid => !before.includes(solid));
            await until(() => added()?.geometry.vertices.length);
            const solid = added();
            main.$apply(() => main.deselectAll());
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
        // Separa, first the last union and then those inside it.
        window.separate = () => {
            for (let union; (union = whole().find(solid => solid.geometry.type === 'BooledGeometry'));) {
                main.$apply(() => {
                    choose([union]);
                    main.unBoolObjects();
                });
                main.$apply(() => main.deselectAll());
            }
        };
        // Two copies, in a row or around a circle that turns them. The tool that made them is no longer in the page, but older
        // projects have them.
        window.replicate = (solid, {gap = 10, circle} = {}) => main.$apply(() => {
            solid.replicaMaster = true;
            main.replicas[solid.name] = {replicas: [], model: {selected: circle ? 'circle' : 'grid', rotation: {x: 0, y: 0, z: 0},
                transformations: [], types: {grid: {params: {num: {x: 3, y: 1, z: 1}, gap: {x: gap, y: 0, z: 0}}},
                    circle: {params: {num: 3, arc: 360, radius: 12, levels: 1, gap: {x: 0, y: 0, z: 0}, keepRotation: true}}},
                link: true, follow: false}};
            main.placeReplicas(solid.name);
        });
        window.panel = () => angular.element(document.getElementById('mesh-properties-box')).scope();
        const tool = () => [...document.querySelectorAll('button[data-tool="settings"]')].find(button => button.offsetParent);
        window.openPanel = async solid => {
            main.$apply(() => choose([solid]));
            tool().click();
            await until(() => panel().actualObject === solid && panel().meshProperties.type);
            // The form listens to what is typed only when it has filled itself, with one timer after the other.
            for (let i = 0; i < 3; i++) await pause(20);
        };
        window.type = async change => {
            panel().$apply(() => {
                panel().noteDrawingSettingsEdit();
                _.merge(panel().meshProperties, change);
            });
            await pause(20);
        };
        window.closePanel = async () => {
            (document.querySelector('#mesh-properties-box .pyramid-inspector-v2-back') || tool()).click();
            await pause(20);
            main.$apply(() => main.deselectAll());
        };
        // Each change is typed after the other, with the panel open.
        window.edit = async (solid, ...changes) => {
            await openPanel(solid);
            for (const change of changes) await type(change);
            await closePanel();
        };
        window.step = async () => {
            // Closing Proprietà may still have to write its own.
            await pause(30);
            main.$apply(() => main.initHistory(undefined, undefined, {commitImmediately: true}));
            return main.history.actualState;
        };
        // Where every point of a solid is, and of its parts.
        const shape = solid => ({title: solid.userData.title,
            points: solid.geometry.vertices.map(vertex => vertex.clone().applyMatrix4(solid.matrixWorld).toArray()),
            volume: solid.geometry.faces.reduce((sum, face) => {
                const [a, b, c] = [face.a, face.b, face.c].map(i => solid.geometry.vertices[i]);
                return sum + a.dot(b.clone().cross(c)) / 6;
            }, 0),
            parts: solid.children.map(shape)});
        window.shapes = (solids = whole()) => {
            main.scene.updateMatrixWorld(true);
            return solids.map(shape);
        };
    });
}

async function start(chromium) {
    browser = await chromium.launch({channel: 'chrome', headless: true,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    page = await openPage();
    await ready();
    return page;
}

const stop = () => browser?.close();

// How far the points of a solid are from the nearest ones of the other, both ways. Their order does not matter, but a
// solid turned inside out, with the same points, is another one.
function distance(one, other) {
    if (one.volume * other.volume < 0) return Infinity;
    const apart = ([x, y, z], [a, b, c]) => Math.hypot(x - a, y - b, z - c);
    if (one.points.length === other.points.length) {
        const inOrder = Math.max(...one.points.map((point, i) => apart(point, other.points[i])));
        if (inOrder < 1e-6) return inOrder;
    }
    const farthest = (from, to) => Math.max(...from.map(point => Math.min(...to.map(other => apart(point, other)))));
    return Math.max(farthest(one.points, other.points), farthest(other.points, one.points));
}

const leaves = shapes => shapes.flatMap(shape => shape.parts.length ? leaves(shape.parts) : [shape]);
// Undo and Separa can put them in another order. Those with the same title stay side by side.
const byTitle = shapes => [...shapes].sort((a, b) => a.title.localeCompare(b.title) || a.points[0][0] - b.points[0][0]);

function assertSame(now, before, when) {
    assert.deepEqual(now.map(({title}) => title), before.map(({title}) => title), when);
    const wrong = now.map((shape, i) => [shape, before[i]]).filter(([one, other]) => !(distance(one, other) < 1e-6))
        .map(([one, other]) => `${one.title}: ${distance(one, other).toFixed(3)} mm, ` +
            `${other.volume.toFixed(0)} mm³ become ${one.volume.toFixed(0)}`);
    assert.deepEqual(wrong, [], when);
}

// Two ways to the same solid, each a list of steps: gestures of the handles, a change in Proprietà or a list of changes
// typed there one after the other. Says how they differ.
async function compare(kind, one, other) {
    await page.evaluate(() => clear());
    const [first, second] = await page.evaluate(async ({kind, steps}) => {
        for (const list of steps) {
            const solid = await create(kind);
            for (const step of list) await (Array.isArray(step[0]) ? handle(solid, step) : edit(solid, ...[step].flat()));
            solid.position.set(0, 60, 0);
        }
        return shapes();
    }, {kind, steps: [one, other]});
    return distance(first, second) < 1e-6 ? null : `${distance(first, second).toFixed(3)} mm, ` +
        `${first.volume.toFixed(0)} mm³ instead of ${second.volume.toFixed(0)}`;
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
    await page.locator('#importInput').setInputFiles({name: 'Prova.spj', mimeType: 'application/json', buffer: Buffer.from(file)});
    await page.locator('.modal-dialog [ng-click="upload()"]').click();
    await page.waitForFunction(() => main.history !== replaced && main.history.states.length === 1);
}

const saveFile = () => page.evaluate(() => JSON.stringify(main.buildSPJData(false)));
const shapes = () => page.evaluate(() => shapes());

// The copy kept by the browser, opened again with the page.
async function resume(count) {
    await page.evaluate(() => new Promise((resolve, reject) =>
        main.saveToLocalStorage(false, true, error => error ? reject(error) : resolve())));
    await page.reload();
    await ready();
    await page.waitForFunction(count => whole().length === count, count);
}

module.exports = {start, stop, turned, stretched, both, distance, leaves, byTitle, assertSame, compare, recover, openFile,
    saveFile, shapes, resume};
