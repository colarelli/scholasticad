'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const app = path.resolve(__dirname, '../../..');
const { chromium } = require(require.resolve('@playwright/test', {
    paths: [app, path.resolve(app, '../scholasticad-engineering')]
}));
const origin = 'http://127.0.0.1:8143';

async function open(browser, html) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (url.pathname === '/index.php') return route.fulfill({ contentType: 'text/html', body: html });
        if (url.pathname.endsWith('.php')) return route.fulfill({ json: {} });
        const file = path.resolve(app, '.' + decodeURIComponent(url.pathname));
        if (!file.startsWith(app + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
            return route.fulfill({ status: 404 });
        }
        return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('sugarcad.kidInterface', 'false'));
    await page.goto(origin + '/index.php');
    await page.waitForFunction(() => window.angular &&
        angular.element(document.body).scope()?.buildSPJData &&
        !document.querySelector('.total')?.classList.contains('hided'));
    await page.evaluate(() => {
        window.main = angular.element(document.body).scope();
        main.modelerSettings.autosave = false;
        window.choose = objects => {
            main.selectedObjects = objects;
            main.selectObjects();
        };
        window.snapshot = object => {
            main.scene.updateMatrixWorld(true);
            return {
                matrix: object.matrixWorld.toArray(),
                vertices: object.geometry.vertices.map(v => v.toArray()),
                transforms: JSON.stringify(object.transformations),
                history: main.history.actualState, count: main.history.states.length, dirty: main.notSaved
            };
        };
        window.tickDistance = object => {
            main.scene.updateMatrixWorld(true);
            const geometry = object.geometry;
            geometry.computeBoundingBox();
            const start = geometry.boundingBox.min.x + 5 - geometry.parameters.tickWidth / 2;
            const first = geometry.vertices.filter(v => Math.abs(v.x - start) < 1e-5);
            for (const vertex of first) {
                const next = geometry.vertices.find(v => Math.abs(v.x - vertex.x - 10) < 1e-5 &&
                    Math.abs(v.y - vertex.y) < 1e-5 && Math.abs(v.z - vertex.z) < 1e-5);
                if (next) return vertex.clone().applyMatrix4(object.matrixWorld)
                    .distanceTo(next.clone().applyMatrix4(object.matrixWorld));
            }
            throw Error('Could not locate equivalent graduation edges');
        };
    });
    return page;
}

async function load(page, document) {
    await page.evaluate(() => { main.importProject(); });
    await page.locator('#importInput').setInputFiles({
        name: 'measurement.spj', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(document))
    });
    await page.locator('.modal-dialog [ng-click="upload()"]').click();
    await page.waitForFunction(() => main.sceneObjects.length && !main.importing && !main.importingOBJ);
}

async function settings(page) {
    await page.locator('button[data-tool="settings"]').first().click();
    await page.locator('#mesh-properties-box .pyramid-inspector-v2').waitFor();
}

async function checkBoolean(browser, html) {
    const first = await open(browser, html);
    const addBox = (page, x) => page.evaluate(x => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(12, 10, 12), new THREE.MeshLambertMaterial());
        mesh.position.set(x, 5, 0);
        main.addObject(mesh);
    }, x);
    const union = async page => {
        await page.evaluate(() => {
            choose(main.sceneObjects.filter(o => !main.isChildOfBooled(o)));
            main.$digest();
        });
        await page.locator('.sc-union').click();
        await page.waitForFunction(() => !main.booling && main.selectedObjects.length === 1 &&
            main.selectedObjects[0].geometry.type === 'BooledGeometry');
        assert.equal(await page.evaluate(() => main.canScaleSelection()), false);
    };
    await first.evaluate(() => {
        const geometry = new THREE.SimpleRulerGeometry(60, 25, 2.5, 'centimeters');
        const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial());
        mesh.position.set(0, 5, 0);
        mesh.hole = true;
        mesh.userData.measurementCalibrated = true;
        main.addObject(mesh);
    });
    await addBox(first, 4);
    await union(first);
    await addBox(first, 10);
    await union(first);
    let saved = await first.evaluate(() => main.buildSPJData(false));
    await first.context().close();
    for (let cycle = 0; cycle < 2; cycle++) {
        const page = await open(browser, html);
        await load(page, saved);
        await page.evaluate(() => { choose(main.sceneObjects.slice()); main.$digest(); });
        assert.equal(await page.evaluate(() => main.canScaleSelection()), false);
        assert.equal(await page.evaluate(() => main.canConvertMeasurementTool(main.selectedObjects[0])), false);
        await settings(page);
        assert.match(await page.locator('[data-measurement-status="operands"]').innerText(),
            /graduazioni protette|protected markings/i);
        assert.equal(await page.locator('[ng-click="measurementConversion.confirm = true"]').count(), 0);
        await page.locator('.pyramid-inspector-v2-back').click();
        saved = await page.evaluate(() => main.buildSPJData(false));
        if (cycle === 1) {
            await page.locator('.sc-ungroup').click();
            await page.waitForFunction(() => main.history.actualState > 0);
            const protectedRoot = () => page.evaluate(() =>
                main.sceneObjects.some(o => THREE.MeasurementCalibration.protects(o)));
            assert.equal(await protectedRoot(), true);
            await page.locator('.undo-icon').click();
            await page.waitForFunction(() => main.history.actualState === 0);
            assert.equal(await protectedRoot(), true);
            await page.locator('.redo-icon').click();
            await page.waitForFunction(() => main.history.actualState > 0);
            assert.equal(await protectedRoot(), true);
            const hasInner = await page.evaluate(() => {
                const inner = main.sceneObjects.find(o => o.geometry.type === 'BooledGeometry' &&
                    THREE.MeasurementCalibration.protects(o));
                if (inner) { choose([inner]); main.$digest(); }
                return !!inner;
            });
            if (hasInner) {
                await page.locator('.sc-ungroup').click();
                await page.waitForFunction(() => main.history.actualState > 1);
            }
            assert.equal(await page.evaluate(() => main.sceneObjects.some(o =>
                !main.isChildOfBooled(o) && o.hole && main.measurementState(o) === 'calibrated')), true);
        }
        await page.context().close();
    }
}

async function checkFreePanel(page) {
    await page.evaluate(() => {
        choose([main.sceneObjects.find(o => o.userData.freeMeasurementSolid)]);
        main.$digest();
    });
    await settings(page);
    assert.match(await page.locator('[data-measurement-status="free"]').innerText(), /Solido libero|Free solid/i);
    assert.equal(await page.locator('#ruler-length-v2, #ss-legA-v2, [ng-click="measurementConversion.confirm = true"]').count(), 0);
    await page.locator('.pyramid-inspector-v2-back').click();
}

async function checkRigidControls(browser, html, document) {
    const page = await open(browser, html);
    try {
        await load(page, document);
        const result = await page.evaluate(() => {
            return main.sceneObjects.filter(o => main.measurementState(o) === 'calibrated').map(mesh => {
                choose([mesh]);
                const group = main.selectionGroup;
                main.switchTransformerMode('translate');
                const initial = group.position.clone();
                main.moveWithArrows(39);
                const moved = !initial.equals(group.position);
                main.onObjectTransformationEnd(null);
                main.arrowTransforming = false;
                main.switchTransformerMode('rotate');
                const rotation = group.quaternion.clone();
                main.moveWithArrows(39);
                return {moved, rotated: !rotation.equals(group.quaternion), spacing: tickDistance(mesh)};
            });
        });
        assert.equal(result.length, 2);
        for (const {moved, rotated, spacing} of result) {
            assert.ok(moved && rotated);
            assert.ok(Math.abs(spacing - 10) < 1e-5);
        }
    } finally {
        await page.context().close();
    }
}

async function run() {
    const html = execFileSync(process.env.SCHAD_PHP || 'C:/xampp/php/php.exe', ['index.php'], { cwd: app, encoding: 'utf8' });
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
        const page = await open(browser, html);
        const state = await page.evaluate(async () => {
            window.ruler = main.addRuler();
            window.square = await main.addSetSquare();
            window.box = main.addCube();
            main.initHistory(undefined, undefined, {commitImmediately: true});
            const states = [ruler, square].map(main.measurementState);
            choose([box]);
            main.switchTransformerMode('scale');
            main.moveWithArrows(39);
            choose([ruler, box]);
            const canceled = main.selectionGroup.scale.toArray();
            const mixed = main.canScaleSelection();
            choose([square, ruler]);
            const twoTools = main.canScaleSelection();
            choose([ruler]);
            main.$digest();
            return { states, canceled, mixed, twoTools, marks: [tickDistance(ruler), tickDistance(square)] };
        });
        assert.deepEqual(state.states, ['calibrated', 'calibrated']);
        assert.deepEqual(state.canceled, [1, 1, 1]);
        assert.equal(state.mixed, false);
        assert.equal(state.twoTools, false);
        state.marks.forEach(distance => assert.ok(Math.abs(distance - 10) < 1e-5));
        assert.equal(await page.evaluate(() =>
            main.transformer.children.find(gizmo => gizmo instanceof THREE.TransformGizmoScale).visible), false);
        let before = await page.evaluate(() => { main.notSaved = false; return snapshot(ruler); });
        await page.keyboard.press('r');
        await page.evaluate(() => {
            main.transformer.setMode('scale');
            const mode = main.transformer.getMode;
            main.transformer.getMode = () => 'scale';
            try { main.moveWithArrows(39); } finally { main.transformer.getMode = mode; }
        });
        // A stale keyboard event on a hidden label must be harmless as well.
        await page.evaluate(() => {
            const input = $('#scale-label-X .input-number');
            input.val('175').trigger($.Event('keydown', {which: 13, keyCode: 13}));
            input.trigger($.Event('keydown', {which: 9, keyCode: 9}));
        });
        assert.equal(await page.evaluate(() => main.transformer.getMode()), 'translate');
        assert.deepEqual(await page.evaluate(() => snapshot(ruler)), before);

        const legacySource = await page.evaluate(() => main.buildSPJData(false));
        for (const [selector, object, field] of [
            ['#ruler-length-v2', 'ruler', 'length'],
            ['#ss-legA-v2', 'square', 'legA']
        ]) {
            await page.evaluate(name => { choose([window[name]]); main.$digest(); }, object);
            await settings(page);
            const input = page.locator(selector);
            await input.fill('120');
            await input.blur();
            await page.waitForFunction(({object, field}) => window[object].geometry.parameters[field] === 120, {object, field});
            assert.ok(Math.abs(await page.evaluate(name => tickDistance(window[name]), object) - 10) < 1e-5);
            await page.locator('.pyramid-inspector-v2-back').click();
        }
        await page.evaluate(() => {
            choose([ruler]);
            main.duplicateObjects();
            const duplicate = main.sceneObjects.find(o => o !== ruler && o.geometry.type === 'SimpleRulerGeometry');
            if (main.measurementState(duplicate) !== 'calibrated') throw Error('Duplicate lost calibration');
            main.deleteObject(duplicate);
            choose([ruler]);
            main.initHistory(undefined, undefined, {commitImmediately: true});
            main.$digest();
        });
        before = await page.evaluate(() => snapshot(ruler));
        await settings(page);
        const modifierAttempt = await page.evaluate(() => {
            const inspector = angular.element(document.querySelector('#mesh-properties-box')).scope();
            const original = ruler.geometry;
            const originalFlags = [inspector.meshProperties.twisted, inspector.meshProperties.taped, inspector.meshProperties.bended];
            inspector.meshProperties.twisted = inspector.meshProperties.taped = inspector.meshProperties.bended = true;
            try { inspector.twistBendTape(); } finally {
                [inspector.meshProperties.twisted, inspector.meshProperties.taped, inspector.meshProperties.bended] = originalFlags;
            }
            return ruler.geometry === original && !original.twist && !original.taper && !original.bend;
        });
        assert.equal(modifierAttempt, true);
        const confirm = page.locator('[ng-click="measurementConversion.confirm = true"]');
        await confirm.click();
        const conversionStart = await page.evaluate(() => main.history.actualState);
        await page.locator('[ng-click="convertMeasurementTool()"]').click();
        await page.waitForFunction(() => ruler.geometry.type === 'ImportedGeometry');
        const converted = await page.evaluate(() => ({
            world: snapshot(ruler).matrix, vertices: snapshot(ruler).vertices,
            state: main.measurementState(ruler), parameters: ruler.geometry.parameters, history: main.history.actualState
        }));
        assert.equal(converted.state, 'free');
        assert.equal(converted.parameters, undefined);
        assert.deepEqual(converted.world, before.matrix);
        assert.deepEqual(converted.vertices, before.vertices);
        assert.equal(converted.history, conversionStart + 1);

        await page.locator('.undo-icon').click();
        await page.waitForFunction(() => main.sceneObjects.some(o => o.geometry.type === 'SimpleRulerGeometry'));
        assert.equal(await page.evaluate(() => main.measurementState(main.sceneObjects.find(o => o.geometry.type === 'SimpleRulerGeometry'))), 'calibrated');
        await page.locator('.redo-icon').click();
        await page.waitForFunction(() => main.sceneObjects.some(o => o.geometry.type === 'ImportedGeometry'));
        await checkFreePanel(page);
        const resized = await page.evaluate(() => {
            const mesh = main.sceneObjects.find(o => o.userData.freeMeasurementSolid);
            choose([mesh]);
            main.switchTransformerMode('scale');
            const width = () => {
                main.scene.updateMatrixWorld(true);
                return new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()).x;
            };
            const original = width();
            main.moveWithArrows(39);
            main.onObjectTransformationEnd(null);
            main.deselectAll();
            const current = width();
            choose([mesh]);
            main.duplicateObjects();
            const duplicate = main.sceneObjects.find(o => o !== mesh && o.userData.freeMeasurementSolid);
            if (!duplicate || THREE.MeasurementCalibration.protects(duplicate) || duplicate.geometry.parameters) {
                throw Error('Free-solid duplicate did not preserve its state');
            }
            if (Math.abs(new THREE.Box3().setFromObject(duplicate).getSize(new THREE.Vector3()).x - current) > 1e-8) {
                throw Error('Free-solid duplicate changed its scaled geometry');
            }
            main.deselectAll();
            main.deleteObject(duplicate);
            return current > original && current;
        });
        assert.ok(resized, 'converted tool can really be scaled');
        let document = await page.evaluate(() => main.buildSPJData(false));
        await page.context().close();
        for (let cycle = 0; cycle < 2; cycle++) {
            const fresh = await open(browser, html);
            await load(fresh, document);
            assert.deepEqual(await fresh.evaluate(() => main.sceneObjects.map(o => main.measurementState(o)).sort()),
                ['calibrated', 'free', 'free']);
            const restoredWidth = await fresh.evaluate(() => {
                const mesh = main.sceneObjects.find(o => o.userData.freeMeasurementSolid);
                main.scene.updateMatrixWorld(true);
                return new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()).x;
            });
            assert.ok(Math.abs(restoredWidth - resized) < 1e-8);
            await checkFreePanel(fresh);
            document = await fresh.evaluate(() => main.buildSPJData(false));
            await fresh.context().close();
        }
        const legacy = structuredClone(legacySource);
        const entry = legacy.objects.find(o => o.geometries.find(g =>
            g.uuid === o.object.geometry).type === 'SimpleRulerGeometry');
        legacy.objects = [entry];
        delete entry.object.userData.measurementCalibrated;
        entry.transformations = [];
        const meshData = entry.geometries.find(g => g.uuid === entry.object.geometry).data;
        meshData.vertices = meshData.vertices.map((value, i) => i % 3 === 0 ? value * 1.5 : value);
        const historical = await open(browser, html);
        await load(historical, legacy);
        assert.equal(await historical.evaluate(() => main.measurementState(main.sceneObjects[0])), 'unverified');
        assert.deepEqual(await historical.evaluate(() => main.sceneObjects[0].geometry.vertices.flatMap(v => v.toArray())),
            meshData.vertices);
        await historical.context().close();
        await checkRigidControls(browser, html, legacySource);
        await checkBoolean(browser, html);
        console.log('PASS measurement calibration, rejected scale, conversion, History and double SPJ round-trip');
    } finally {
        await browser.close();
    }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
