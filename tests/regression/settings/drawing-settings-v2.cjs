'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {isDeepStrictEqual} = require('node:util');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';
const html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
const contentTypes = {'.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
    '.svg': 'image/svg+xml', '.wasm': 'application/wasm'};

async function boot(browser, hasTouch = false) {
    const page = await browser.newPage({viewport: {width: 1460, height: 1000}, hasTouch});
    page.on('dialog', dialog => dialog.dismiss());
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') {
            return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        }
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
            return route.fulfill({status: 404});
        }
        return route.fulfill({path: file, contentType: contentTypes[path.extname(file)]});
    });
    await page.goto(host + '/index.php');
    await page.waitForFunction(() => {
        window.main = window.angular && angular.element(document.getElementById('main')).scope();
        return main?.renderer && main.history.states.length && !document.querySelector('.total')?.classList.contains('hided');
    });
    return page;
}

async function create(page, family, centered = false, count = 1) {
    await page.evaluate(({family, centered}) => {
        if (family === 'ruler' || family === 'square') {
            main[family === 'ruler' ? 'addRuler' : 'addSetSquare']();
        } else {
            let geometry;
            if (family === 'spline') {
                const source = angular.element(document.getElementById('spline-geometry-panel')).scope();
                source.vertices = [{x: 4, y: 1, type: 'linear'}, {x: 5, y: 1, type: 'linear'},
                    {x: 5, y: 2, type: 'linear'}, {x: 4, y: 2, type: 'linear'}];
                source.closedPath = true;
                source.params.extrudeLength = 10;
                source.params.autoCenter = centered;
                geometry = source.createGeometryFromPath();
                geometry.splineVertices = angular.copy(source.vertices);
                geometry.splineClosedPath = true;
            } else if (family === 'freehand' || family === 'junction') {
                const points = [[10, 20, 0], [20, 29, 0], [33, 23, 0]].map(p => new THREE.Vector3(...p));
                geometry = new THREE.FreehandGeometry(new THREE.CatmullRomCurve3(points), 20, 2, 3);
                const curves = [{points, precision: 20, width: 2, height: 3, smoothness: 0}];
                if (family === 'junction') {
                    const junction = [[15, 21, 0], [16, 24, 0], [17, 26, 0]].map(p => new THREE.Vector3(...p));
                    const tube = new THREE.FreehandGeometry(new THREE.CatmullRomCurve3(junction), 20, 2, 3);
                    tube.computeBoundingBox();
                    geometry.computeBoundingBox();
                    tube.translate(0, 0, geometry.boundingBox.max.z - tube.boundingBox.getSize(new THREE.Vector3()).z / 2);
                    geometry.merge(tube);
                    curves.push({points: junction, precision: 20, width: 2, height: 3, role: 'junction'});
                }
                geometry.rotateX(Math.PI / 2);
                geometry.curvePoints = curves;
            } else {
                const points = [[0, 0], [5, 0], [8, 12], [5, 20], [0, 20]].map(p => new THREE.Vector2(...p));
                geometry = new THREE.LatheGeometry(points, 17);
                geometry.scale(-1, 1, 1);
                if (family === 'repaired') {
                    const repaired = new THREE.Geometry().copy(geometry);
                    repaired.latheRecipe = geometry.parameters;
                    repaired._handDrawnLathe = true;
                    repaired.latheSource = {
                        version: 1, coordinates: 'workplane-cm-axis-x0',
                        profiles: [[{x:-1,y:0}, {x:-2,y:3}]], offset: [0,0,0],
                        settings: {segments:17, drawSmoothness:0, wallThickness:1, solidFill:false}
                    };
                    geometry = repaired;
                } else {
                    geometry.slicesSources = JSON.stringify([{data: {role: 'line'},
                        attrs: {path: [['M', 0, 0], ['L', 5, 20]]}}]);
                }
            }
            if (centered) {
                geometry.computeBoundingBox();
                const center = geometry.boundingBox.getCenter(new THREE.Vector3());
                geometry.translate(-center.x, family === 'freehand' ? 0 : -center.y, -center.z);
            }
            const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({opacity: 0.7, transparent: true}));
            mesh.position.set(family === 'freehand' ? 80 : 7, 12, -9);
            mesh.userData = {fixture: {family, centered}};
            main.addObject(mesh);
        }
        main.history = {states: [], actualState: -1};
        main.initHistory(true, undefined, {commitImmediately: true});
        main.notSaved = false;
    }, {family, centered});
    await page.waitForFunction(count => main.sceneObjects.length === count &&
        main.sceneObjects.every(mesh => mesh.geometry.vertices.length > 0), count);
}

async function state(page, index = 0) {
    return page.evaluate(index => {
        main.scene.updateMatrixWorld(true);
        const mesh = main.sceneObjects[index], geometry = mesh.geometry;
        const vector = v => v.toArray().map(value => +value.toFixed(8) || 0);
        return JSON.parse(JSON.stringify({
            history: main.history.actualState, length: main.history.states.length, dirty: main.notSaved,
            geometry: {
                local: geometry.vertices.map(vector),
                world: geometry.vertices.map(v => vector(v.clone().applyMatrix4(mesh.matrixWorld))),
                matrix: vector(mesh.matrixWorld), transformations: mesh.transformations.map(vector),
                faces: geometry.faces.map(f => [f.a, f.b, f.c, f.materialIndex, vector(f.normal), f.vertexNormals.map(vector)]),
                uv: geometry.faceVertexUvs
            },
            recipe: [geometry.splineVertices, geometry.splineClosedPath, geometry.curvePoints,
                geometry.latheRecipe, geometry.slicesSources, geometry.shapeCenter, geometry.parameters?.segments,
                geometry.parameters?.options?.depth, geometry.splineRecipe, geometry.freehandRecipe, geometry.latheSource],
            metadata: [mesh.userData, mesh.originalHex.getHex(), mesh.material.opacity, mesh.material.transparent]
        }));
    }, index);
}

async function select(page) {
    await page.evaluate(() => main.$apply(() => {
        main.selectedObjects = [main.sceneObjects[0]];
        main.selectObjects();
    }));
}

async function openSettings(page) {
    await page.locator('button[data-tool="settings"]').first().click();
    await page.locator('#mesh-properties-box .pyramid-inspector-v2').waitFor();
    await page.waitForTimeout(180);
}

async function closeSettings(page) {
    await page.locator('#mesh-properties-box .pyramid-inspector-v2-back').click();
    await page.waitForTimeout(180);
}

async function noEdit(page, count) {
    const before = await state(page);
    await select(page);
    assert.deepEqual(await state(page), before, 'selection is read-only');
    for (let i = 0; i < count; i++) {
        await openSettings(page);
        assert.deepEqual(await state(page), before, 'opening Settings is read-only');
        await closeSettings(page);
        assert.deepEqual(await state(page), before, 'closing Settings is read-only');
    }
}

async function assertThumbnailFits(page, width, height) {
    const thumbnail = page.locator('#mesh-properties-box .drawing-thumbnail');
    await thumbnail.locator('svg path').waitFor();
    const metrics = await thumbnail.evaluate(container => {
        const svg = container.querySelector('svg');
        const path = svg.querySelector('path');
        const frame = svg.getBoundingClientRect();
        const bounds = path.getBBox();
        const matrix = path.getScreenCTM();
        const topLeft = new DOMPoint(bounds.x, bounds.y).matrixTransform(matrix);
        const bottomRight = new DOMPoint(bounds.x + bounds.width, bounds.y + bounds.height).matrixTransform(matrix);
        const style = getComputedStyle(container);
        return {
            width: parseFloat(style.width),
            height: parseFloat(style.height),
            fits: topLeft.x > frame.left && topLeft.y > frame.top &&
                bottomRight.x < frame.right && bottomRight.y < frame.bottom,
            sameScale: Math.abs(matrix.a - matrix.d) < 1e-6
        };
    });
    assert.ok(metrics.width > 0 && metrics.width <= width);
    assert.equal(metrics.height, height);
    assert.ok(metrics.fits, 'the entire path fits with padding');
    assert.ok(metrics.sameScale, 'the thumbnail preserves proportions');
}

async function setNumber(page, model, value) {
    const input = page.locator(`#mesh-properties-box input:is(.inspector-thumb-value-number, [type=number])[ng-model="${model}"]`).first();
    await input.waitFor();
    await input.fill(String(value));
    await input.press('Enter');
    await page.waitForTimeout(300);
}

async function recover(page, direction, index) {
    await page.evaluate(dir => main.$apply(() => main.recoverHistory(dir)), direction);
    await page.waitForFunction(index => main.history.actualState === index, index);
}

async function reopen(page, file) {
    await page.evaluate(() => {
        window.oldHistory = main.history;
        main.$apply(() => main.importProject());
    });
    await page.locator('#importInput').setInputFiles(file);
    await page.locator('.modal-dialog [ng-click="upload()"]').click();
    await page.waitForFunction(() => main.history !== oldHistory && main.history.states.length === 1);
}

async function roundTrip(page) {
    const spj = await page.evaluate(() => JSON.stringify({objects: main.getMeshesForSave()}));
    await reopen(page, {name: 'settings-regression.spj', mimeType: 'application/json', buffer: Buffer.from(spj)});
}

const models = {spline: ['meshProperties.parameters.options.depth', 12, 13],
    freehand: ['meshProperties.manualWidth', 3, 4], lathe: ['meshProperties.parameters.segments', 20, 21]};

async function verifyEdit(page, family) {
    const [model, first, last] = models[family];
    const before = await state(page);
    await select(page);
    await openSettings(page);
    assert.equal(await page.locator('#mesh-properties-box #accordion').count(), 0);
    assert.equal(await page.locator('#mesh-properties-box input[ng-model="meshProperties.opacity"]').count(), 0);
    assert.equal(await page.locator('#mesh-properties-box [data-pyramid-modifier]').count(), 3);
    assert.equal(await page.locator('#drawing-edge-overlay').count(), 1);
    assert.equal(await page.locator('#drawing-inspector-shape').count(), 1);
    assert.equal(await page.locator('#mesh-properties-box .slice-preview-svg svg').count(), 1);
    if (family === 'freehand') {
        for (const id of ['smoothness', 'stroke-width', 'stroke-height', 'junction-width', 'junction-height']) {
            assert.equal(await page.locator('#drawing-' + id).count(), 1);
        }
    }
    assert.equal(await page.locator(`#mesh-properties-box input.inspector-thumb-value-number[ng-model="${model}"]`).count(), 1);
    await setNumber(page, model, first);
    await setNumber(page, model, last);
    const live = await state(page);
    assert.equal(live.length, before.length, 'slider movements must not commit');
    assert.notDeepEqual(live.geometry.local, before.geometry.local);
    assert.deepEqual(live.geometry.matrix, before.geometry.matrix, 'construction edit retains world pose');
    await closeSettings(page);
    assert.equal((await state(page)).length, before.length + 1);
    await recover(page, '-', before.history);
    assert.deepEqual((await state(page)).geometry, before.geometry, 'Undo restores every geometric attribute and world pose');
    await recover(page, '+', before.history + 1);
    const redone = await state(page);
    assert.deepEqual(redone.geometry, live.geometry);
    assert.deepEqual(redone.recipe, live.recipe);
    for (let i = 0; i < 2; i++) {
        await roundTrip(page);
        assert.deepEqual((await state(page)).geometry, redone.geometry);
        await noEdit(page, 1);
    }
    await openSettings(page);
    const count = await page.locator(`#mesh-properties-box input.inspector-thumb-value-number[ng-model="${model}"]`).count();
    const legacySpline = family === 'spline'; // These fixtures predate versioned drawing sources.
    assert.equal(count, legacySpline ? 0 : 1, 'reopened editing capabilities');
    if (legacySpline) assert.equal(await page.locator('.slice-preview-svg svg path').count(), 1);
    if (family === 'lathe') assert.ok(await page.locator('[data-edit-lathe-source]').isDisabled());
    if (count) {
        await setNumber(page, model, last + 1);
        assert.notDeepEqual((await state(page)).geometry.local, redone.geometry.local);
    }
    await closeSettings(page);
}

async function pendingTransform(page) {
    await select(page);
    await page.evaluate(() => {
        main.selectionGroup.scale.set(1.4, 1, 1);
        main.selectionGroup.position.x += 10;
        main.selectionGroup.updateMatrixWorld(true);
    });
    const pending = await state(page);
    await openSettings(page);
    const applied = await state(page);
    assert.deepEqual(applied.geometry.world, pending.geometry.world);
    assert.equal(applied.geometry.transformations.length, 1);
    await closeSettings(page);
}

async function revertedPosition(page) {
    const before = await state(page);
    await select(page);
    await openSettings(page);
    await page.locator('#pyramid-inspector-other-settings').click();
    await page.locator('#pyramid-inspector-transform').click();
    const x = before.geometry.matrix[12];
    await setNumber(page, 'meshProperties.position.x', x + 5);
    assert.equal((await state(page)).geometry.matrix[12], x + 5);
    await setNumber(page, 'meshProperties.position.x', x);
    await closeSettings(page);
    assert.deepEqual(await state(page), before, 'a reverted edit adds no snapshot');
}

async function editRotation(page) {
    const before = await state(page);
    await select(page);
    await openSettings(page);
    await page.locator('#pyramid-inspector-other-settings').click();
    await page.locator('#pyramid-inspector-transform').click();
    assert.equal(await page.locator('input[ng-model="meshProperties.rotation[axis]"]').count(), 3);
    await setNumber(page, 'meshProperties.rotation[axis]', 15);
    const live = await state(page);
    assert.notDeepEqual(live.geometry.world, before.geometry.world);
    assert.equal(live.length, before.length);
    await closeSettings(page);
    assert.equal((await state(page)).length, before.length + 1);
    await recover(page, '-', before.history);
    assert.deepEqual((await state(page)).geometry, before.geometry);
}

async function changeTargetWithoutEditing(page) {
    const before = [await state(page), await state(page, 1)];
    await select(page);
    await openSettings(page);
    await page.evaluate(() => main.$apply(() => {
        const target = main.sceneObjects.find(mesh => mesh.userData.fixture.family === 'freehand');
        main.$root.$broadcast('pointToMesh', {mesh: target.name});
    }));
    await page.locator('#drawing-stroke-width').waitFor();
    await closeSettings(page);
    const after = [await state(page), await state(page, 1)];
    const byFamily = (a, b) => a.metadata[0].fixture.family.localeCompare(b.metadata[0].fixture.family);
    assert.deepEqual(after.sort(byFamily), before.sort(byFamily));
}

function assertPointPathRoundTrip(actual, expected) {
    const topology = faces => faces.map(face => face.slice(0, 4));
    assert.deepEqual({...actual, faces: topology(actual.faces)}, {...expected, faces: topology(expected.faces)});
    // The existing SPJ codec quantizes normal vectors. Vertices and pose are checked separately.
    for (const [index, face] of actual.faces.entries()) {
        const normals = face.slice(4).flat(2);
        const reference = expected.faces[index].slice(4).flat(2);
        assert.equal(normals.length, reference.length);
        normals.forEach((value, i) => assert.ok(Math.abs(value - reference[i]) <= 1e-6));
    }
}

async function editPointPath(page, browser, centered = false) {
    await page.locator('[ng-addgeometry-on-click="spline"]').click();
    page.on('pageerror', error => console.error(error));
    const panel = page.locator('#spline-geometry-panel');
    const canvas = panel.locator('#spline-canvas');
    await canvas.waitFor();
    if (centered) await panel.locator('input[ng-model="params.autoCenter"]').check();
    const box = await canvas.boundingBox();
    const points = [[0.48, 0.39], [0.70, 0.38], [0.70, 0.68], [0.49, 0.69]]
        .map(([x, y]) => [Math.round(box.width * x), Math.round(box.height * y)]);
    const tap = async ([x, y]) => {
        if (await page.evaluate(() => navigator.maxTouchPoints > 0)) {
            const bounds = await canvas.boundingBox();
            await page.touchscreen.tap(bounds.x + x, bounds.y + y);
        } else {
            await canvas.click({position: {x, y}});
        }
    };
    for (const point of [...points, points[0]]) await tap(point);
    await canvas.dblclick({position: {x: points[1][0], y: points[1][1]}});
    await panel.locator('[data-sch-i18n-text="geometryEditors.editor.insert"]').click();
    await page.locator('#spline-geometry-panel.on').waitFor({state: 'hidden'});
    await page.waitForFunction(() => main.sceneObjects.length === 1 && main.history.states.length > 1);
    await page.evaluate(() => main.$apply(() => {
        const mesh = main.sceneObjects[0];
        const transform = new THREE.Matrix4().compose(new THREE.Vector3(),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.6, 0.3)), new THREE.Vector3(1.2, 0.8, 1.6));
        mesh.geometry.applyMatrix(transform);
        mesh.transformations.push(transform);
        mesh.position.set(31, 22, -19);
        main.initHistory(undefined, undefined, {commitImmediately: true});
        main.notSaved = false;
        window.editedSpline = mesh;
    }));
    await select(page);
    await openSettings(page);
    const before = await state(page);
    const edit = page.locator('[data-edit-spline-source]');
    assert.equal(await page.locator('#drawing-depth').inputValue(), '10');
    await assertThumbnailFits(page, 136, 88);
    assert.match(await page.locator('.slice-preview-svg svg path').getAttribute('d'), /^M.*Q.*Z$/i);
    const confirm = panel.locator('[data-sch-i18n-text="geometryEditors.spline.applyEdit"]');
    const draft = () => page.evaluate(() => {
        const editor = angular.element(document.getElementById('spline-geometry-panel')).scope();
        return {points: editor.vertices, closed: editor.closedPath};
    });
    const open = async () => {
        await edit.click();
        await confirm.waitFor();
        await canvas.waitFor();
        await page.waitForFunction(() => {
            const editor = angular.element(document.getElementById('spline-geometry-panel')).scope();
            return !!editor.toInsertMesh || editor.editError;
        });
        const status = await page.evaluate(() => {
            const editor = angular.element(document.getElementById('spline-geometry-panel')).scope();
            return {error: editor.editError, ready: !!editor.toInsertMesh, points: editor.vertices, closed: editor.closedPath};
        });
        assert.ok(status.ready, JSON.stringify(status));
    };
    await open();
    assert.deepEqual(await draft(), {points: before.recipe[0], closed: before.recipe[1]});
    const depth = panel.locator('#cad-spline-extrudeLength');
    const initialDepth = await depth.inputValue();
    await depth.fill(String(Number(initialDepth.replace(',', '.')) + 1));
    await depth.press('Enter');
    await depth.fill(initialDepth);
    await depth.press('Enter');
    await confirm.click();
    assert.deepEqual(await state(page), before, 'restored draft preserves History and dirty flag');

    await open();
    await panel.locator('[data-tool="eraser"]').click();
    assert.equal((await draft()).closed, false);
    await panel.locator('[data-tool="pen"]').click();
    await tap([Math.round(box.width * 0.42), Math.round(box.height * 0.55)]);
    assert.equal((await draft()).points.length, 5);
    await tap(points[0]);
    assert.equal((await draft()).closed, true);
    await panel.locator('[data-tool="rubber"]').click();
    await tap([Math.round(box.width * 0.42), Math.round(box.height * 0.55)]);
    assert.equal((await draft()).points.length, 4);
    await panel.locator('[data-sch-i18n-text="overlay.cancel"]').click();
    assert.deepEqual(await state(page), before, 'cancel leaves live state untouched');

    await open();
    for (let i = 0; i < 5; i++) await panel.locator('[data-tool="eraser"]').click();
    await panel.locator('[data-tool="pen"]').click();
    for (const x of [0.42, 0.52, 0.64]) {
        await tap([Math.round(box.width * x), Math.round(box.height * 0.55)]);
    }
    await page.waitForFunction(() => !angular.element(document.getElementById('spline-geometry-panel')).scope().toInsertMesh);
    assert.equal((await draft()).points.length, 3);
    assert.ok(await panel.locator('[role=alert]').isVisible());
    assert.deepEqual(await state(page), before, 'invalid draft never reaches the scene');
    await panel.locator('[data-sch-i18n-text="overlay.cancel"]').click();

    await open();
    const drag = async (point, dx, dy) => {
        const screen = await page.evaluate(point => {
            const editor = angular.element(document.getElementById('spline-geometry-panel')).scope();
            const local = editor.canvas2D.worldToScreen(point.x, point.y);
            const rect = document.getElementById('spline-canvas').getBoundingClientRect();
            return {x: rect.x + local.x, y: rect.y + local.y};
        }, point);
        await page.mouse.move(screen.x, screen.y);
        await page.mouse.down();
        await page.mouse.move(screen.x + dx, screen.y + dy, {steps: 4});
        await page.mouse.up();
    };
    const bezier = (await draft()).points.find(p => p.type === 'bezier');
    assert.ok(bezier);
    await drag(bezier.cp2, 12, 10);
    await drag((await draft()).points[2], 20, 8);
    const afterDraft = await draft();
    assert.notDeepEqual(afterDraft.points.find(p => p.type === 'bezier').cp2, bezier.cp2, 'Bézier handle drag');
    assert.notDeepEqual(afterDraft.points[2], before.recipe[0][2], 'point drag');
    assert.deepEqual(await state(page), before, 'preview uses a temporary copy');
    await confirm.click();
    await page.locator('#spline-geometry-panel.on').waitFor({state: 'hidden'});
    const after = await state(page);
    assert.equal(after.length, before.length + 1);
    assert.deepEqual(after.geometry.matrix, before.geometry.matrix);
    assert.deepEqual(after.geometry.transformations, before.geometry.transformations);
    assert.deepEqual(after.recipe[0], afterDraft.points);
    assert.deepEqual(after.recipe[8], before.recipe[8]);
    assert.notDeepEqual(after.geometry.local, before.geometry.local);
    assert.ok(await page.evaluate(() => main.sceneObjects.length === 1 && main.sceneObjects[0] === editedSpline));
    await closeSettings(page);
    await recover(page, '-', before.history);
    assert.deepEqual((await state(page)).geometry, before.geometry);
    assert.deepEqual((await state(page)).recipe, before.recipe);
    await recover(page, '+', after.history);
    assert.deepEqual((await state(page)).geometry, after.geometry);
    assert.deepEqual((await state(page)).recipe, after.recipe);

    await select(page);
    await openSettings(page);
    const editedPath = await page.locator('.slice-preview-svg svg path').getAttribute('d');
    await closeSettings(page);
    const saved = await page.evaluate(() => JSON.stringify(main.buildSPJData(false)));
    const fresh = await boot(browser);
    try {
        const saveFile = content => ({name: 'point-path.spj', mimeType: 'application/json', buffer: Buffer.from(content)});
        await reopen(fresh, saveFile(saved));
        assertPointPathRoundTrip((await state(fresh)).geometry, after.geometry);
        await select(fresh);
        await openSettings(fresh);
        assert.equal(await fresh.locator('.slice-preview-svg svg path').getAttribute('d'), editedPath);
        assert.equal(await fresh.locator('#drawing-depth').inputValue(), String(after.recipe[8].depth));
        assert.ok(await fresh.locator('[data-edit-spline-source]').isEnabled());
        await setNumber(fresh, 'meshProperties.parameters.options.depth', 15);
        const second = await state(fresh);
        assert.equal(second.recipe[8].depth, 15);
        assert.deepEqual(second.recipe[8].offset, after.recipe[8].offset);
        assert.deepEqual(second.geometry.matrix, after.geometry.matrix);
        assert.deepEqual(second.geometry.transformations, after.geometry.transformations);
        assert.notDeepEqual(second.geometry.local, after.geometry.local);
        const expectedVertices = await fresh.evaluate(() => {
            const mesh = main.sceneObjects[0];
            const {splineVertices, splineClosedPath, splineRecipe} = mesh.geometry;
            const expected = main.rebuildSplineGeometry(splineVertices, splineClosedPath, 15);
            main.applySplineLocalFrame(expected, splineRecipe, mesh.transformations);
            const vertices = expected.vertices.map(v => v.toArray().map(n => +n.toFixed(8) || 0));
            expected.dispose();
            return vertices;
        });
        assert.deepEqual(second.geometry.local, expectedVertices);
        await closeSettings(fresh);
        await recover(fresh, '-', 0);
        assertPointPathRoundTrip((await state(fresh)).geometry, after.geometry);
        await select(fresh);
        await openSettings(fresh);
        assert.equal(await fresh.locator('#drawing-depth').inputValue(), String(after.recipe[8].depth));
        await closeSettings(fresh);
        await recover(fresh, '+', 1);
        assert.deepEqual((await state(fresh)).geometry, second.geometry);
        const resaved = await fresh.evaluate(() => JSON.stringify(main.buildSPJData(false)));
        await fresh.reload();
        await fresh.waitForFunction(() => {
            window.main = window.angular && angular.element(document.getElementById('main')).scope();
            return main?.renderer && main.history.states.length && !document.querySelector('.total')?.classList.contains('hided');
        });
        await reopen(fresh, saveFile(resaved));
        assertPointPathRoundTrip((await state(fresh)).geometry, second.geometry);
        assert.deepEqual((await state(fresh)).recipe[8], second.recipe[8]);
        await select(fresh);
        await openSettings(fresh);
        assert.ok(await fresh.locator('[data-edit-spline-source]').isEnabled());
        assert.equal(await fresh.locator('#drawing-depth').inputValue(), '15');
        assert.equal(await fresh.locator('.slice-preview-svg svg path').getAttribute('d'), editedPath);
        await closeSettings(fresh);
        for (const recipe of [undefined, {...after.recipe[8], offset: undefined}, {...after.recipe[8], depth: 80}]) {
            const historical = JSON.parse(saved);
            historical.objects[0].object.splineRecipe = recipe;
            await reopen(fresh, saveFile(JSON.stringify(historical)));
            assertPointPathRoundTrip((await state(fresh)).geometry, after.geometry);
            await select(fresh);
            await openSettings(fresh);
            assert.equal(await fresh.locator('.slice-preview-svg svg path').getAttribute('d'), editedPath);
            assert.equal(await fresh.locator('#drawing-depth').count(), 0);
            assert.ok(await fresh.locator('[data-edit-spline-source]').isDisabled());
            await closeSettings(fresh);
        }
    } finally {
        await fresh.close();
    }
}

async function verifyBooleanRoundoff(page, browser) {
    const file = path.join(root, 'tests/regression/booleans/fixtures/point-path-hole-roundoff.spj');
    const input = fs.readFileSync(file);
    const subtract = async (variant, buffer = input) => {
        if (buffer) await reopen(page, {name: 'point-path-hole-roundoff.spj', mimeType: 'application/json', buffer});
        const before = await page.evaluate(variant => main.$apply(() => {
            const box = main.sceneObjects.find(mesh => mesh.visible && mesh.hole);
            const path = main.sceneObjects.find(mesh => mesh.visible && !mesh.hole);
            if (variant === 'exact') {
                box.position.y = 10;
                path.position.y = 0;
                path.geometry.vertices.forEach(vertex => {
                    if (Math.abs(vertex.y) < 1e-12) vertex.y = 0;
                });
                path.geometry.computeBoundingBox();
            }
            if (variant === 'down') box.position.y -= 1;
            if (variant === 'gap') box.position.y += 0.02; // A floor thinner than 0.01 is opened on purpose: see boolean-design-tolerance.js.
            if (variant === 'union') box.hole = false;
            if (variant === 'transformed') {
                const scale = new THREE.Vector3(1.5, 2, 0.75);
                const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
                for (const mesh of [path, box]) {
                    const transform = new THREE.Matrix4().compose(new THREE.Vector3(17, 2, -8), rotation, scale);
                    mesh.updateMatrix();
                    mesh.geometry = main.cloneGeometry(mesh.geometry);
                    mesh.geometry.applyMatrix(transform.multiply(mesh.matrix));
                    mesh.geometry.computeBoundingBox();
                    mesh.position.set(0, 0, 0);
                    mesh.quaternion.set(0, 0, 0, 1);
                    mesh.scale.set(1, 1, 1);
                }
            }
            main.scene.updateMatrixWorld(true);
            window.booleanOperands = [path, box];
            window.snapshotBooleanOperands = () => JSON.stringify(booleanOperands.map(mesh => [
                mesh.geometry.vertices, mesh.geometry.faces.map(f => [f.a, f.b, f.c]),
                mesh.position, mesh.quaternion, mesh.scale
            ]));
            main.selectedObjects = [path, box];
            const snapshot = snapshotBooleanOperands();
            main.boolObjects('union');
            return snapshot;
        }), variant);
        await page.waitForFunction(() => !main.booling);
        const result = await page.evaluate(() => {
            const mesh = main.sceneObjects.find(object => object.visible && object.geometry.type === 'BooledGeometry');
            const geometry = mesh && mesh.geometry;
            if (!geometry || booleanOperands.includes(mesh)) return {operands: snapshotBooleanOperands()};
            mesh.updateMatrixWorld(true);
            const vertices = geometry.vertices.map(vertex => vertex.clone().applyMatrix4(mesh.matrixWorld));
            const volume = geometry.faces.reduce((total, face) => {
                const [a, b, c] = [face.a, face.b, face.c].map(i => vertices[i]);
                return total + a.dot(b.clone().cross(c)) / 6;
            }, 0);
            geometry.computeBoundingBox();
            return {
                operands: snapshotBooleanOperands(), volume,
                geometry: THREE.BooleanGeometryUtils.validateBooleanResultGeometry(geometry),
                topology: THREE.BooleanGeometryUtils.inspectBoundaryIncidence(geometry)
            };
        });
        if (!result.geometry) {
            assert.equal(result.operands, before, 'rejected geometry and poses stay intact');
            if (variant === 'gap') return;
        }
        assert.ok(result.geometry?.ok, variant + ' has valid finite nondegenerate triangles');
        assert.ok(result.topology.ok, variant + ' has a closed oriented boundary');
        assert.ok(result.volume > 0);
        return result.volume;
    };
    // The exact fixture in the original placement failed at Manifold output admission.
    const originalVolume = await subtract('original');
    const original = (await page.evaluate(() => main.sceneObjects.find(m => m.visible).geometry.faces.length));
    assert.equal(original, 86);
    await recover(page, '-', 0);
    assert.equal(await page.evaluate(() => main.sceneObjects.filter(m => m.visible).length), 2);
    await recover(page, '+', 1);
    await roundTrip(page);
    assert.equal(await page.evaluate(() => main.sceneObjects.find(m => m.visible).geometry.faces.length), original);
    await page.evaluate(() => main.$apply(() => {
        const cutter = main.addCube();
        cutter.hole = true;
        cutter.scale.set(0.1, 0.1, 0.1);
        cutter.position.set(70, 5, -95);
        cutter.updateMatrixWorld(true);
    }));
    const subsequent = await subtract('subsequent', null);
    assert.ok(Math.abs(originalVolume - subsequent - 8) < 1e-5, 'second subtraction removes an enclosed 2 mm cube');
    for (const variant of ['exact', 'down']) {
        const volume = await subtract(variant);
        assert.ok(Math.abs(volume - originalVolume) < 1e-5, variant + ' volume agrees with original');
    }
    const gapVolume = await subtract('gap');
    if (gapVolume !== undefined) assert.ok(gapVolume - originalVolume > 0.1, 'actual floor remains');
    assert.ok(await subtract('union') > originalVolume);
    const transformed = await subtract('transformed');
    assert.ok(Math.abs(transformed / (1.5 * 2 * 0.75) / originalVolume - 1) < 2e-6,
        'world volume after the common transform: ' + JSON.stringify({transformed, originalVolume}));

    page = await boot(browser);
    try {
        await reopen(page, {name: 'point-path-hole-roundoff.spj', mimeType: 'application/json', buffer: input});
        const source = await page.evaluate(() => {
            const mesh = main.sceneObjects.find(mesh => !mesh.hole);
            return {name: mesh.name, vertices: mesh.geometry.splineVertices,
                closed: mesh.geometry.splineClosedPath, position: mesh.position.toArray()};
        });
        await page.locator('[ng-addgeometry-on-click="spline"]').click();
        await page.locator('#spline-canvas').waitFor();
        await page.evaluate(source => {
            const editor = angular.element(document.getElementById('spline-geometry-panel')).scope();
            editor.$apply(() => {
                editor.vertices = source.vertices;
                editor.closedPath = source.closed;
                editor.params.extrudeLength = 10;
                editor.preview();
                editor.ok();
            });
            main.$apply(() => {
                main.deleteObject(main.scene.getObjectByName(source.name));
                main.newMesh.position.fromArray(source.position);
                main.newMesh.updateMatrixWorld(true);
                main.selectedObjects = [main.newMesh];
                main.selectObjects();
            });
        }, source);
        const fresh = await page.evaluate(() => JSON.stringify({objects: main.getMeshesForSave()}));
        await subtract('fresh', null);

        await reopen(page, {name: 'point-path-hole-roundoff.spj', mimeType: 'application/json', buffer: Buffer.from(fresh)});
        await page.evaluate(() => main.$apply(() => {
            main.selectedObjects = main.sceneObjects.filter(mesh => !mesh.hole);
            main.selectObjects();
        }));
        await openSettings(page);
        await page.locator('[data-edit-spline-source]').click();
        await page.waitForFunction(() => angular.element(document.getElementById('spline-geometry-panel')).scope().toInsertMesh);
        await page.evaluate(() => {
            const editor = angular.element(document.getElementById('spline-geometry-panel')).scope();
            editor.$apply(() => {
                const vertex = editor.vertices[0];
                for (const point of [vertex, vertex.cp1, vertex.cp2]) point.x += 0.01;
                editor.preview();
                editor.ok();
            });
        });
        await closeSettings(page);
        const edited = await page.evaluate(() => ({
            x: main.sceneObjects.find(mesh => !mesh.hole).geometry.splineVertices[0].x,
            spj: JSON.stringify({objects: main.getMeshesForSave()})
        }));
        assert.equal(edited.x, source.vertices[0].x + 0.01);
        const editedVolume = await subtract('edited', null);
        assert.ok(Math.abs(await subtract('edited round-trip', Buffer.from(edited.spj)) - editedVolume) < 1e-5);
    } finally {
        await page.close();
    }
}

async function measurePointPathBooleans(page, offset = null, fixtureOnly = false) {
    return page.evaluate(async ({offset, fixtureOnly}) => {
        const source = main.sceneObjects.find(mesh => mesh.visible && !mesh.hole);
        main.scene.updateMatrixWorld(true);
        const backend = THREE.BooleanBackends.manifold();
        const post = backend._postRequest;
        const payload = data => [Array.from(data.positions), Array.from(data.triVerts)];
        const inspect = geometry => {
            geometry.computeBoundingBox();
            const volume = geometry.faces.reduce((sum, face) => {
                const [a, b, c] = [face.a, face.b, face.c].map(index => geometry.vertices[index]);
                return sum + a.dot(b.clone().cross(c)) / 6;
            }, 0);
            return {vertices: geometry.vertices.map(v => v.toArray()),
                faces: geometry.faces.map(f => [f.a, f.b, f.c]), volume,
                box: [geometry.boundingBox.min.toArray(), geometry.boundingBox.max.toArray()],
                topology: THREE.BooleanGeometryUtils.inspectBoundaryIncidence(geometry),
                validation: THREE.BooleanGeometryUtils.validateBooleanResultGeometry(geometry)};
        };
        const run = async (mesh, tool) => {
            const operations = {};
            for (const operation of ['union', 'subtract', 'intersect']) {
                const requests = [];
                const replies = [];
                backend._postRequest = function(message, transfer) {
                    requests.push([payload(message.a), payload(message.b)]);
                    return post.call(this, message, transfer).then(response => {
                        replies.push({mesh: payload(response.result), roundoffRecovered: !!response.stats?.roundoffContactRecovered});
                        return response;
                    });
                };
                try {
                    const response = await backend.run(operation, mesh, tool, {useWorldMatrix: true});
                    const geometry = response.geometry || response;
                    operations[operation] = {requests, replies, result: inspect(geometry)};
                    geometry.dispose();
                } catch (error) {
                    operations[operation] = {requests, replies, error: error.code || error.message,
                        category: error.details?.category};
                }
            }
            return operations;
        };

        const result = {};
        try {
            const fixturePath = source.clone();
            fixturePath.geometry = main.cloneGeometry(source.geometry);
            if (offset !== null) fixturePath.geometry.booleanEmbedZ = offset;
            // Settings can temporarily parent the path to the selection group.
            fixturePath.matrixAutoUpdate = false;
            fixturePath.matrix.copy(source.matrixWorld);
            const fixtureTool = main.sceneObjects.find(mesh => mesh.visible && mesh.hole).clone();
            result['quasi coplanar'] = await run(fixturePath, fixtureTool);
            fixtureTool.position.y -= 1;
            result['through cut'] = await run(fixturePath, fixtureTool);
            if (fixtureOnly) return result;
            // An exact rectangular point path. The mesh is represented with the
            // same type and recipe as the live object or the SPJ-restored object.
            const rectangular = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20));
            rectangular.position.y = 5;
            rectangular.geometry.type = source.geometry.type;
            rectangular.geometry.splineVertices = [
                {x:-1,y:-1,type:'linear'}, {x:1,y:-1,type:'linear'},
                {x:1,y:1,type:'linear'}, {x:-1,y:1,type:'linear'}
            ];
            rectangular.geometry.splineClosedPath = true;
            if (offset !== null) rectangular.geometry.booleanEmbedZ = offset;
            for (const [name, position] of [
                ['exact flush', [0, 5, 0]], ['face contact', [20, 5, 0]],
                ['edge contact', [20, 5, 20]], ['small gap', [0, 5, -20.02]],
                ['small overlap', [0, 5, 19.98]], ['transformed', [4, 5, 3]]
            ]) {
                const tool = new THREE.Mesh(new THREE.BoxGeometry(name === 'exact flush' ? 8 : 20, 10, name === 'exact flush' ? 8 : 20));
                tool.position.set(...position);
                if (name === 'transformed') {
                    rectangular.position.set(2, 6, -5);
                    rectangular.rotation.y = 0.35;
                    rectangular.scale.set(1.2, 0.8, 1.4);
                }
                result[name] = await run(rectangular, tool);
                tool.geometry.dispose();
            }
            rectangular.geometry.dispose();
        } finally {
            backend.abort();
        }
        return result;
    }, {offset, fixtureOnly});
}

async function verifyPointPathOffset(page) {
    const input = fs.readFileSync(path.join(root, 'tests/regression/booleans/fixtures/point-path-hole-roundoff.spj'));
    await reopen(page, {name: 'point-path-hole-roundoff.spj', mimeType: 'application/json', buffer: input});
    await page.evaluate(() => main.$apply(() => {
        const mesh = main.sceneObjects.find(mesh => !mesh.hole);
        const editor = angular.element(document.getElementById('spline-geometry-panel')).scope();
        editor.vertices = angular.copy(mesh.geometry.splineVertices);
        editor.closedPath = mesh.geometry.splineClosedPath;
        editor.params.extrudeLength = mesh.geometry.splineRecipe.depth;
        editor.params.autoCenter = false;
        const geometry = editor.createGeometryFromPath();
        editor.storeSplineSource(geometry, [0, 0, 0]);
        assertSameVertices();
        mesh.geometry = geometry;
        main.initHistory(undefined, undefined, {commitImmediately: true});
        function assertSameVertices() {
            if (JSON.stringify(geometry.vertices) !== JSON.stringify(mesh.geometry.vertices)) {
                throw new Error('The recreated fixture must have identical vertices');
            }
        }
    }));

    const live = await measurePointPathBooleans(page);
    await roundTrip(page);
    const reopened = await measurePointPathBooleans(page);
    for (const [variant, operations] of Object.entries(live)) {
        for (const [operation, result] of Object.entries(operations)) {
            assert.ok(isDeepStrictEqual(reopened[variant][operation], result),
                'SPJ changed ' + variant + ' ' + operation);
        }
    }

    for (const [name, operations] of Object.entries(live)) {
        for (const [operation, sample] of Object.entries(operations)) {
            const label = name + ' ' + operation;
            assert.ok(sample.requests.length, label + ' reached Manifold');
            if (name === 'edge contact' && operation === 'union') {
                assert.equal(sample.error, 'BOOLEAN_RESULT_INVALID', label);
                continue;
            }
            assert.ok(sample.result?.validation.ok, label + ': ' + sample.error);
            assert.ok(sample.result.topology.ok, label + ' boundary incidence');
            const empty = ['small gap', 'face contact', 'edge contact'].includes(name) && operation === 'intersect';
            if (empty) assert.equal(sample.result.faces.length, 0, label);
            else assert.ok(sample.result.volume > 0, label + ' signed volume');
        }
    }
    // This roundoff is around zero and no longer reaches the kernel: nothing has to be recovered.
    assert.ok(live['quasi coplanar'].subtract.replies.every(reply => !reply.roundoffRecovered));
    assert.ok(Math.abs(live['small overlap'].intersect.result.volume - 4) < 0.001);
    assert.equal(live['small gap'].subtract.result.volume, 4000);
    assert.ok(Math.abs(live['exact flush'].subtract.result.volume - 3360) < 1e-6);

    await page.evaluate(() => main.$apply(() => {
        main.selectedObjects = main.sceneObjects.filter(mesh => !mesh.hole);
        main.selectObjects();
    }));
    await openSettings(page);
    await page.locator('[data-edit-spline-source]').click();
    await page.waitForFunction(() => angular.element(document.getElementById('spline-geometry-panel')).scope().toInsertMesh);
    await page.evaluate(() => {
        const editor = angular.element(document.getElementById('spline-geometry-panel')).scope();
        editor.$apply(() => {
            const vertex = editor.vertices[0];
            for (const point of [vertex, vertex.cp1, vertex.cp2]) point.x += 0.01;
            editor.preview();
            editor.ok();
        });
    });
    await closeSettings(page);
    const edited = await measurePointPathBooleans(page, null, true);
    const editedWithOverride = await measurePointPathBooleans(page, -0.05, true);
    assert.notDeepEqual(editedWithOverride['through cut'].subtract.requests, edited['through cut'].subtract.requests,
        'explicit embedding overrides the point path default');
    const fixtureResults = results => ({
        'quasi coplanar': results['quasi coplanar'], 'through cut': results['through cut']
    });
    assert.notDeepEqual(edited, fixtureResults(live));
    await recover(page, '-', 0);
    assert.ok(isDeepStrictEqual(await measurePointPathBooleans(page, null, true), fixtureResults(live)), 'Undo restores the original boolean input and result');
    await recover(page, '+', 1);
    assert.ok(isDeepStrictEqual(await measurePointPathBooleans(page, null, true), edited), 'Redo restores the edited boolean input and result');
    await roundTrip(page);
    assert.ok(isDeepStrictEqual(await measurePointPathBooleans(page, null, true), edited), 'second SPJ round-trip preserves the edited boolean input and result');
    assert.deepEqual(await measurePointPathBooleans(page, -0.05, true), editedWithOverride);
}

async function editFreehand(page, browser, touch = false) {
    const panel = page.locator('#freehand-geometry-panel');
    const canvas = panel.locator('#freehand-canvas');
    const edit = page.locator('[data-edit-freehand-source]');
    const confirm = panel.locator('[data-freehand-confirm]');
    const cancel = panel.locator('[data-sch-i18n-text="overlay.cancel"]');
    const editorState = () => page.evaluate(() => {
        const editor = angular.element(document.getElementById('freehand-geometry-panel')).scope();
        return {pieces: editor.pathPieces, connections: editor.connections, verified: editor.freehandEdit?.verified};
    });
    const cdp = touch ? await page.context().newCDPSession(page) : null;
    async function stroke(relative) {
        const box = await canvas.boundingBox();
        const points = relative.map(([x, y]) => ({x: Math.round(box.x + x * box.width), y: Math.round(box.y + y * box.height)}));
        if (cdp) {
            await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [points[0]]});
            for (const point of points.slice(1)) {
                await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [point]});
            }
            await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
        } else {
            await page.mouse.move(points[0].x, points[0].y);
            await page.mouse.down();
            for (const point of points.slice(1)) await page.mouse.move(point.x, point.y, {steps: 2});
            await page.mouse.up();
        }
    }
    const strokes = [
        [[0.38, 0.37], [0.43, 0.42], [0.48, 0.38], [0.52, 0.43], [0.58, 0.40]],
        [[0.40, 0.54], [0.45, 0.59], [0.50, 0.54], [0.55, 0.60], [0.61, 0.55]],
        [[0.42, 0.69], [0.47, 0.74], [0.52, 0.70], [0.56, 0.75], [0.61, 0.69]]
    ];
    await page.locator('[ng-addgeometry-on-click="freehand"]').click();
    await canvas.waitFor();
    await panel.locator('input[ng-model="params.enableJunctions"]').check();
    if (touch) await panel.locator('input[ng-model="params.autoCenter"]').check();
    for (const points of strokes.slice(0, 2)) await stroke(points);
    const initial = await editorState();
    assert.equal(initial.pieces.length, 2);
    assert.ok(initial.connections.length > 0, JSON.stringify(initial.pieces.map(piece => piece.length)));
    await panel.locator('[data-sch-i18n-text="geometryEditors.editor.insert"]').click();
    await page.locator('#freehand-geometry-panel.on').waitFor({state: 'hidden'});
    await page.waitForFunction(() => main.sceneObjects.length === 1 && main.history.states.length > 1);
    await page.evaluate(() => main.$apply(() => {
        const mesh = main.sceneObjects[0];
        const matrix = new THREE.Matrix4().compose(new THREE.Vector3(),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.4, 0.25)), new THREE.Vector3(1.25, 0.8, 1.4));
        mesh.geometry.applyMatrix(matrix);
        mesh.transformations.push(matrix);
        mesh.position.set(32, 26, -20);
        mesh.material.color.setHex(0x28789a);
        mesh.originalHex.copy(mesh.material.color);
        window.freehandTarget = mesh;
        window.freehandMaterial = mesh.material;
        main.initHistory(undefined, undefined, {commitImmediately: true});
        main.notSaved = false;
    }));
    await select(page);
    await openSettings(page);
    const before = await state(page);
    const open = async () => {
        await edit.click();
        await confirm.waitFor();
        await canvas.waitFor();
        await page.waitForFunction(() => document.querySelector('[data-freehand-confirm]')?.disabled === false);
    };
    await open();
    assert.deepEqual((await editorState()).pieces, initial.pieces);
    assert.deepEqual((await editorState()).connections, initial.connections);
    await confirm.click();
    assert.deepEqual(await state(page), before);

    await open();
    const smoothness = panel.locator('input[ng-model*="params.drawSmoothness"]');
    const original = await smoothness.inputValue();
    await smoothness.fill('0.15');
    await smoothness.fill(original);
    await confirm.click();
    assert.deepEqual(await state(page), before, 'restoring the settings is a no-op');

    await open();
    await stroke(strokes[2]);
    const eraser = panel.locator('[data-tool="eraser"]');
    await eraser.click();
    assert.ok((await editorState()).pieces[2].length > 0, 'eraser shortens the tail');
    await cancel.click();
    assert.deepEqual(await state(page), before, 'cancel leaves the live object unchanged');

    await open();
    await stroke(strokes[2]);
    const withStroke = await editorState();
    assert.equal(withStroke.pieces.length, 3);
    assert.ok(withStroke.connections.length >= initial.connections.length);
    assert.deepEqual(await state(page), before, 'editing strokes does not record History');
    await confirm.click();
    await page.locator('#freehand-geometry-panel.on').waitFor({state: 'hidden'});
    const after = await state(page);
    assert.equal(after.length, before.length + 1);
    assert.deepEqual(after.geometry.matrix, before.geometry.matrix);
    assert.deepEqual(after.geometry.transformations, before.geometry.transformations);
    assert.deepEqual(after.metadata, before.metadata);
    assert.deepEqual(after.recipe[9].offset, before.recipe[9].offset);
    assert.deepEqual(after.recipe[9].pieces, withStroke.pieces);
    assert.notDeepEqual(after.geometry.local, before.geometry.local);
    assert.ok(await page.evaluate(() => main.sceneObjects.length === 1 &&
        main.sceneObjects[0] === freehandTarget && freehandTarget.material === freehandMaterial));
    await closeSettings(page);
    await recover(page, '-', before.history);
    assert.deepEqual((await state(page)).geometry, before.geometry);
    assert.deepEqual((await state(page)).recipe, before.recipe);
    await recover(page, '+', after.history);
    assert.deepEqual((await state(page)).geometry, after.geometry);
    assert.deepEqual((await state(page)).recipe, after.recipe);

    const saved = await page.evaluate(() => JSON.stringify({objects: main.getMeshesForSave()}));
    const fresh = await boot(browser);
    try {
        await reopen(fresh, {name: 'freehand.spj', mimeType: 'application/json', buffer: Buffer.from(saved)});
        const restored = await state(fresh);
        assertPointPathRoundTrip(restored.geometry, after.geometry);
        assert.deepEqual(restored.recipe, after.recipe);
        await select(fresh);
        await openSettings(fresh);
        await fresh.locator('[data-edit-freehand-source]').click();
        const freshConfirm = fresh.locator('[data-freehand-confirm]');
        await fresh.waitForFunction(() => document.querySelector('[data-freehand-confirm]')?.disabled === false);
        await fresh.locator('#freehand-geometry-panel input[ng-model="params.enableJunctions"]').uncheck();
        await freshConfirm.click();
        await fresh.locator('#freehand-geometry-panel.on').waitFor({state: 'hidden'});
        const second = await state(fresh);
        assert.equal(second.recipe[9].settings.enableJunctions, false);
        assert.ok(second.recipe[2].every(curve => curve.role !== 'junctor'));
        assert.deepEqual(second.geometry.matrix, restored.geometry.matrix);
        await closeSettings(fresh);
        await roundTrip(fresh);
        assertPointPathRoundTrip((await state(fresh)).geometry, second.geometry);
        assert.deepEqual((await state(fresh)).recipe, second.recipe);
        await select(fresh);
        await openSettings(fresh);
        assert.ok(await fresh.locator('[data-edit-freehand-source]').isEnabled());
        assert.ok(await fresh.evaluate(() => {
            const mesh = main.sceneObjects[0];
            mesh.geometry.taper = {};
            const modifierBlocked = !main.canEditFreehandSource(mesh);
            delete mesh.geometry.taper;
            const parent = mesh.parent;
            const result = new THREE.Mesh(new THREE.BooledGeometry('union'), new THREE.MeshBasicMaterial());
            result.add(mesh);
            const operandBlocked = !main.canEditFreehandSource(mesh);
            parent.add(mesh);
            result.geometry.dispose();
            result.material.dispose();
            return modifierBlocked && operandBlocked;
        }));
        await fresh.evaluate(() => { delete main.sceneObjects[0].geometry.freehandRecipe; });
        await closeSettings(fresh);
        await select(fresh);
        await openSettings(fresh);
        assert.ok(await fresh.locator('[data-edit-freehand-source]').isDisabled());
    } finally {
        await fresh.close();
        if (cdp) await cdp.detach();
    }
}

async function verifyFreehandSettingsSource(page) {
    await page.locator('[ng-addgeometry-on-click="freehand"]').click();
    await page.locator('#freehand-canvas').waitFor();
    await page.evaluate(() => {
        const editor = angular.element(document.getElementById('freehand-geometry-panel')).scope();
        editor.$apply(() => {
            editor.pathPieces = [0, 2].map(y => [[0, y], [1, y + 0.4], [2, y - 0.5], [3, y + 0.4], [4, y]]
                .map(([x, y]) => ({x, y})));
            editor.params.enableJunctions = true;
            editor.params.autoCenter = true;
            editor.preview();
            editor.ok();
        });
    });
    await page.locator('#freehand-geometry-panel.on').waitFor({state: 'hidden'});
    await page.waitForFunction(() => main.sceneObjects.length === 1 && main.history.states.length > 1);
    const command = page.locator('[data-edit-freehand-source]');
    const verifyEditor = async expected => {
        await command.click();
        await page.waitForFunction(() => document.querySelector('[data-freehand-confirm]')?.disabled === false);
        await page.locator('#freehand-geometry-panel [data-sch-i18n-text="overlay.cancel"]').click();
        assert.deepEqual(await state(page), expected);
    };
    const edits = [
        ['manualWidth', 'drawWidth', 2.2], ['manualHeight', 'drawHeight', 12],
        ['smoothness', 'drawSmoothness', 0.27], ['junctorWidth', 'junctorWidth', 2.1],
        ['junctorHeight', 'junctorHeight', 2.5]
    ];
    for (const [control, key, value] of edits) {
        await select(page);
        await openSettings(page);
        assert.ok(await command.isEnabled());
        assert.ok(await command.evaluate(button => {
            const bounds = button.getBoundingClientRect();
            const container = button.parentElement.getBoundingClientRect();
            return getComputedStyle(button).backgroundColor === 'rgb(0, 105, 92)' &&
                Math.abs(bounds.left + bounds.width / 2 - container.left - container.width / 2) < 1;
        }));
        const before = await state(page);
        await setNumber(page, 'meshProperties.' + control, value);
        const changed = await state(page);
        assert.deepEqual(changed.recipe[9].settings, {...before.recipe[9].settings, [key]: value});
        assert.deepEqual(changed.recipe[9].offset, before.recipe[9].offset);
        assert.deepEqual(changed.recipe[9].pieces, before.recipe[9].pieces);
        assert.deepEqual(changed.geometry.matrix, before.geometry.matrix);
        assert.ok(await command.isEnabled());
        // Opening the editor records the preceding V2 edit, not the preview.
        await command.click();
        await page.waitForFunction(() => document.querySelector('[data-freehand-confirm]')?.disabled === false);
        await page.locator('#freehand-geometry-panel [data-sch-i18n-text="overlay.cancel"]').click();
        const committed = await state(page);
        assert.deepEqual(committed.geometry, changed.geometry);
        assert.equal(committed.length, before.length + 1);
        await closeSettings(page);
        await recover(page, '-', before.history);
        assert.deepEqual((await state(page)).recipe, before.recipe);
        assert.deepEqual((await state(page)).geometry, before.geometry);
        await recover(page, '+', committed.history);
        assert.deepEqual((await state(page)).recipe, committed.recipe);
        assert.deepEqual((await state(page)).geometry, committed.geometry);
        await roundTrip(page);
        const restored = await state(page);
        assert.deepEqual(restored.recipe, committed.recipe);
        assertPointPathRoundTrip(restored.geometry, committed.geometry);
        await select(page);
        await openSettings(page);
        await verifyEditor(restored);
        await closeSettings(page);
    }
    const original = await state(page);
    const svg = page.locator('#mesh-properties-box .slice-preview-svg svg path');
    await select(page);
    await openSettings(page);
    const originalPath = await svg.getAttribute('d');
    await assertThumbnailFits(page, 108, 56);
    const shape = page.locator('[aria-labelledby="drawing-inspector-shape"]');
    await shape.evaluate(section => { section.style.width = '100px'; });
    await assertThumbnailFits(page, 80, 56);
    await shape.evaluate(section => { section.style.width = ''; });
    await closeSettings(page);
    await select(page);
    await page.locator('button[data-sch-i18n-tooltip="context.duplicate"]').click();
    await page.waitForFunction(() => main.sceneObjects.length === 2);
    const duplicate = await state(page, 1);
    assert.deepEqual(duplicate.recipe, original.recipe);
    await openSettings(page);
    assert.equal(await svg.getAttribute('d'), originalPath);
    await command.click();
    await page.waitForFunction(() => document.querySelector('[data-freehand-confirm]')?.disabled === false);
    assert.deepEqual(await page.evaluate(() =>
        angular.element(document.getElementById('freehand-geometry-panel')).scope().pathPieces), original.recipe[9].pieces);
    await page.locator('#freehand-geometry-panel [data-sch-i18n-text="overlay.cancel"]').click();
}

async function editLathe(page, browser, touch = false) {
    const panel = page.locator('#lathe-geometry-panel');
    const canvas = panel.locator('#lathe-canvas');
    const command = page.locator('[data-edit-lathe-source]');
    const confirm = panel.locator('[data-lathe-confirm]');
    const cancel = panel.locator('[data-sch-i18n-text="overlay.cancel"]');
    const cdp = touch ? await page.context().newCDPSession(page) : null;
    const profile = () => page.evaluate(() => angular.element(document.getElementById('lathe-geometry-panel')).scope().profilePoints);
    async function gesture(points) {
        await canvas.hover();
        const box = await canvas.boundingBox();
        const screen = points.map(([x,y]) => ({x: Math.round(box.x + box.width * x), y: Math.round(box.y + box.height * y)}));
        if (cdp) {
            await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [screen[0]]});
            for (const point of screen.slice(1)) await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [point]});
            await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
        } else {
            await page.mouse.move(screen[0].x, screen[0].y);
            await page.mouse.down();
            for (const point of screen.slice(1)) await page.mouse.move(point.x, point.y, {steps: 2});
            await page.mouse.up();
        }
    }
    const draw = [[0.33, 0.25], [0.30, 0.36], [0.28, 0.46], [0.31, 0.58], [0.32, 0.68]];
    await page.locator('[ng-addgeometry-on-click="lathe"]').click();
    await canvas.waitFor();
    if (touch) await panel.locator('input[ng-model="params.solidFill"]').check();
    await gesture(draw);
    const originalProfile = await profile();
    assert.equal(originalProfile.length, 1);
    assert.ok(originalProfile[0].length >= 3);
    assert.ok(originalProfile[0].every(point => point.x < 0));
    await panel.locator('[data-sch-i18n-text="geometryEditors.editor.insert"]').click();
    await page.locator('#lathe-geometry-panel.on').waitFor({state:'hidden'});
    await page.waitForFunction(() => main.sceneObjects.length === 1 && main.history.states.length > 1);
    await page.evaluate(() => main.$apply(() => {
        const mesh = main.sceneObjects[0];
        const matrix = new THREE.Matrix4().compose(new THREE.Vector3(),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0.35, -0.2)), new THREE.Vector3(1.25, 0.8, 1.4));
        mesh.geometry.applyMatrix(matrix);
        mesh.transformations.push(matrix);
        mesh.position.set(34, 28, -18);
        window.latheTarget = mesh;
        window.latheMaterial = mesh.material;
        main.initHistory(undefined, undefined, {commitImmediately: true});
        main.notSaved = false;
    }));
    await select(page);
    await openSettings(page);
    const before = await state(page);
    const open = async () => {
        await command.click();
        await confirm.waitFor();
        await page.waitForFunction(() => document.querySelector('[data-lathe-confirm]')?.disabled === false);
    };
    await open();
    assert.deepEqual(await profile(), originalProfile);
    await gesture([[0.68, 0.4], [0.72, 0.48]]);
    assert.deepEqual(await profile(), originalProfile, 'the right side is the mirror of the work profile');
    await confirm.click();
    assert.deepEqual(await state(page), before);

    const segments = before.recipe[10].settings.segments + 4;
    await setNumber(page, 'meshProperties.parameters.segments', segments);
    const changed = await state(page);
    assert.equal(changed.recipe[10].settings.segments, segments);
    assert.deepEqual(changed.recipe[10].offset, before.recipe[10].offset);
    assert.deepEqual(changed.geometry.matrix, before.geometry.matrix);
    assert.notDeepEqual(changed.geometry.faces, before.geometry.faces);
    await open();
    assert.deepEqual(await profile(), originalProfile);
    await cancel.click();
    const baseline = await state(page);
    assert.equal(baseline.length, before.length + 1);
    assert.deepEqual(baseline.geometry, changed.geometry);

    await open();
    await gesture([draw.at(-1), [0.33, 0.74], [0.34, 0.80]]);
    assert.ok((await profile())[0].length > originalProfile[0].length, 'the pen can extend the saved profile');
    await cancel.click();
    assert.deepEqual(await state(page), baseline);

    await open();
    await panel.locator('[data-tool="eraser"]').click();
    assert.ok((await profile())[0].length < originalProfile[0].length);
    await cancel.click();
    assert.deepEqual(await state(page), baseline);

    await open();
    await page.evaluate(() => {
        const editor = angular.element(document.getElementById('lathe-geometry-panel')).scope();
        editor.$apply(() => { editor.profilePoints = [[{x:-1,y:1}]]; editor.preview(); });
    });
    assert.ok(await confirm.isDisabled());
    assert.deepEqual(await state(page), baseline);
    await cancel.click();

    await open();
    await panel.locator('[data-tool="drag"]').click();
    await gesture([[0.30, 0.40], [0.32, 0.43]]);
    const moved = await profile();
    assert.notDeepEqual(moved, originalProfile);
    assert.deepEqual(await state(page), baseline);
    await confirm.click();
    await page.locator('#lathe-geometry-panel.on').waitFor({state:'hidden'});
    const after = await state(page);
    assert.equal(after.length, baseline.length + 1);
    assert.deepEqual(after.geometry.matrix, baseline.geometry.matrix);
    assert.deepEqual(after.geometry.transformations, baseline.geometry.transformations);
    assert.deepEqual(after.recipe[10].profiles, moved);
    assert.deepEqual(after.recipe[10].offset, baseline.recipe[10].offset);
    assert.ok(await page.evaluate(() => main.sceneObjects.length === 1 &&
        main.sceneObjects[0] === latheTarget && latheTarget.material === latheMaterial));
    await closeSettings(page);
    await recover(page, '-', baseline.history);
    assert.deepEqual((await state(page)).geometry, baseline.geometry);
    assert.deepEqual((await state(page)).recipe, baseline.recipe);
    await recover(page, '+', after.history);
    assert.deepEqual((await state(page)).geometry, after.geometry);
    assert.deepEqual((await state(page)).recipe, after.recipe);

    const saved = await page.evaluate(() => JSON.stringify({objects: main.getMeshesForSave()}));
    const fresh = await boot(browser);
    try {
        await reopen(fresh, {name: 'lathe.spj', mimeType: 'application/json', buffer: Buffer.from(saved)});
        assertPointPathRoundTrip((await state(fresh)).geometry, after.geometry);
        assert.deepEqual((await state(fresh)).recipe, after.recipe);
        await select(fresh);
        await openSettings(fresh);
        await fresh.locator('[data-edit-lathe-source]').click();
        await fresh.waitForFunction(() => document.querySelector('[data-lathe-confirm]')?.disabled === false);
        await fresh.locator('#range-input-segmentsLathe').fill(String(segments + 3));
        await fresh.locator('[data-lathe-confirm]').click();
        await fresh.locator('#lathe-geometry-panel.on').waitFor({state:'hidden'});
        const second = await state(fresh);
        assert.equal(second.recipe[10].settings.segments, segments + 3);
        await closeSettings(fresh);
        await roundTrip(fresh);
        assertPointPathRoundTrip((await state(fresh)).geometry, second.geometry);
        assert.deepEqual((await state(fresh)).recipe, second.recipe);
        await select(fresh);
        await openSettings(fresh);
        assert.ok(await fresh.locator('[data-edit-lathe-source]').isEnabled());
        assert.ok(await fresh.evaluate(() => {
            const mesh = main.sceneObjects[0];
            const parent = mesh.parent;
            const result = new THREE.Mesh(new THREE.BooledGeometry('union'), new THREE.MeshBasicMaterial());
            result.add(mesh);
            const blocked = !main.canEditLatheSource(mesh);
            parent.add(mesh);
            result.geometry.dispose();
            result.material.dispose();
            return blocked;
        }));
    } finally {
        await fresh.close();
        if (cdp) await cdp.detach();
    }
}

async function duplicateLathe(page, centered) {
    const panel = page.locator('#lathe-geometry-panel');
    await page.locator('[ng-addgeometry-on-click="lathe"]').click();
    await panel.locator('#lathe-canvas').waitFor();
    await page.evaluate(centered => {
        const editor = angular.element(document.getElementById('lathe-geometry-panel')).scope();
        editor.$apply(() => {
            editor.profilePoints = [[{x:-2.1,y:0.8}, {x:-3.4,y:1.7}, {x:-1.8,y:3.2}, {x:-2.7,y:4.9}]];
            editor.params.autoCenter = centered;
            editor.preview();
        });
    }, centered);
    await panel.locator('[data-sch-i18n-text="geometryEditors.editor.insert"]').click();
    await page.waitForFunction(() => main.sceneObjects.length === 1 && main.history.states.length > 1);
    const originalName = await page.evaluate(() => main.$apply(() => {
        const mesh = main.sceneObjects[0];
        const transform = new THREE.Matrix4().compose(new THREE.Vector3(),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.4, 0.2)), new THREE.Vector3(1.2, 0.9, 1.4));
        mesh.geometry.applyMatrix(transform);
        mesh.transformations.push(transform);
        mesh.position.set(38, 90, -24);
        mesh.material.opacity = 0.75;
        mesh.material.transparent = true;
        main.initHistory(undefined, undefined, {commitImmediately: true});
        return mesh.name;
    }));
    const byName = async name => {
        const index = await page.evaluate(name => main.sceneObjects.findIndex(mesh => mesh.name === name), name);
        assert.ok(index >= 0, name);
        return state(page, index);
    };
    const selectByName = async name => page.evaluate(name => main.$apply(() => {
        main.deselectAll();
        main.selectedObjects = [main.sceneObjects.find(mesh => mesh.name === name)];
        main.selectObjects();
    }), name);
    const original = await byName(originalName);
    assert.equal(original.recipe[10].offset.some(value => value !== 0), centered);
    await selectByName(originalName);
    await page.locator('button[data-sch-i18n-tooltip="context.duplicate"]').click();
    await page.waitForFunction(index => main.sceneObjects.length === 2 && main.history.actualState === index + 1, original.history);
    const copyName = await page.evaluate(name => main.sceneObjects.find(mesh => mesh.name !== name).name, originalName);
    const copy = await byName(copyName);
    assert.deepEqual(copy.geometry, original.geometry);
    assert.deepEqual(copy.recipe, original.recipe);
    assert.deepEqual(copy.metadata, original.metadata);
    assert.ok(await page.evaluate(([originalName, copyName]) => {
        const [a, b] = [originalName, copyName].map(name => main.sceneObjects.find(mesh => mesh.name === name));
        const first = a.geometry.latheSource, second = b.geometry.latheSource;
        return a.material !== b.material && a.transformations[0] !== b.transformations[0] &&
            a.geometry.parameters.points[0] !== b.geometry.parameters.points[0] &&
            first.settings !== second.settings && first.offset !== second.offset &&
            first.profiles[0][0] !== second.profiles[0][0] && main.matchesLatheSource(b);
    }, [originalName, copyName]));
    await recover(page, '-', original.history);
    assert.equal(await page.evaluate(() => main.sceneObjects.length), 1);
    await recover(page, '+', copy.history);
    assert.deepEqual((await byName(copyName)).geometry, copy.geometry);

    await selectByName(copyName);
    await openSettings(page);
    const svg = page.locator('#mesh-properties-box .drawing-thumbnail svg path');
    await assertThumbnailFits(page, 136, 88);
    const originalPath = await svg.getAttribute('d');
    assert.match(originalPath, /^M-2\.1,0\.8L-3\.4,1\.7/i);
    const thumbnailFirstIsAboveLast = await svg.evaluate(path =>
        path.getPointAtLength(0).y < path.getPointAtLength(path.getTotalLength()).y);
    await page.locator('[data-edit-lathe-source]').click();
    const confirm = panel.locator('[data-lathe-confirm]');
    await page.waitForFunction(() => document.querySelector('[data-lathe-confirm]')?.disabled === false);
    const editorFirstIsAboveLast = await page.evaluate(() => {
        const editor = angular.element(document.getElementById('lathe-geometry-panel')).scope();
        const profile = editor.profilePoints[0];
        const [first, last] = [profile[0], profile.at(-1)].map(point => editor.worldToScreen(point.x, point.y));
        return first.y < last.y;
    });
    assert.equal(thumbnailFirstIsAboveLast, editorFirstIsAboveLast);
    await page.evaluate(() => {
        const editor = angular.element(document.getElementById('lathe-geometry-panel')).scope();
        editor.$apply(() => {
            editor.profilePoints[0][1].x -= 0.25;
            editor.preview();
        });
    });
    await confirm.click();
    await panel.locator('[data-lathe-confirm]').waitFor({state:'hidden'});
    await page.waitForFunction(original => {
        const path = document.querySelector('#mesh-properties-box .drawing-thumbnail svg path')?.getAttribute('d');
        return path && path !== original;
    }, originalPath);
    await assertThumbnailFits(page, 136, 88);
    const profileEdit = await byName(copyName);
    assert.notDeepEqual(profileEdit.recipe[10].profiles, copy.recipe[10].profiles);
    assert.notDeepEqual(profileEdit.geometry.local, copy.geometry.local);
    assert.deepEqual(profileEdit.geometry.matrix, copy.geometry.matrix);
    assert.deepEqual((await byName(originalName)).recipe, original.recipe);
    await setNumber(page, 'meshProperties.parameters.segments', copy.recipe[10].settings.segments + 4);
    await closeSettings(page);
    const copyEdit = await byName(copyName);
    assert.equal(copyEdit.recipe[10].settings.segments, copy.recipe[10].settings.segments + 4);
    assert.notDeepEqual(copyEdit.geometry.faces, profileEdit.geometry.faces);
    await recover(page, '-', profileEdit.history);
    assert.deepEqual((await byName(copyName)).geometry, profileEdit.geometry);
    await recover(page, '-', copy.history);
    assert.deepEqual((await byName(copyName)).recipe, copy.recipe);
    await recover(page, '+', profileEdit.history);
    await recover(page, '+', copyEdit.history);
    assert.deepEqual((await byName(copyName)).geometry, copyEdit.geometry);

    await selectByName(originalName);
    await openSettings(page);
    await setNumber(page, 'meshProperties.parameters.segments', original.recipe[10].settings.segments + 2);
    await closeSettings(page);
    const originalEdit = await byName(originalName);
    assert.equal(originalEdit.recipe[10].settings.segments, original.recipe[10].settings.segments + 2);
    assert.deepEqual((await byName(copyName)).recipe, copyEdit.recipe);
    const project = await page.evaluate(() => JSON.stringify(main.buildSPJData(false)));
    await reopen(page, {name:'lathe-copies.spj', mimeType:'application/json', buffer:Buffer.from(project)});
    for (const expected of [originalEdit, copyEdit]) {
        const name = await page.evaluate(segments => main.sceneObjects.find(
            mesh => mesh.geometry.latheSource?.settings.segments === segments)?.name, expected.recipe[10].settings.segments);
        assert.ok(name, 'each imported Lathe retains its independently edited recipe');
        const loaded = await byName(name);
        assertPointPathRoundTrip(loaded.geometry, expected.geometry);
        assert.deepEqual(loaded.recipe, expected.recipe);
        await selectByName(name);
        await openSettings(page);
        await assertThumbnailFits(page, 136, 88);
        const profilePath = await svg.getAttribute('d');
        assert.equal(profilePath === originalPath, expected === originalEdit);
        assert.equal(await page.locator('#drawing-segments').inputValue(), String(expected.recipe[10].settings.segments));
        assert.ok(await page.locator('[data-edit-lathe-source]').isEnabled());
        await closeSettings(page);
    }
}

async function run() {
    const browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    const runCase = async (name, callback, hasTouch = false) => {
        if (process.env.SCHAD_SETTINGS_CASE && !new RegExp(process.env.SCHAD_SETTINGS_CASE).test(name)) return;
        const page = await boot(browser, hasTouch);
        try {
            await callback(page);
            console.log('PASS', name);
        } finally {
            await page.close();
        }
    };
    try {
        await runCase('boolean point path offset equivalence', verifyPointPathOffset);
        await runCase('boolean point path roundoff', page => verifyBooleanRoundoff(page, browser));
        await runCase('lathe source editing', page => editLathe(page, browser));
        await runCase('lathe duplicate off origin', page => duplicateLathe(page, false));
        await runCase('lathe duplicate centered', page => duplicateLathe(page, true));
        await runCase('lathe source editing with touch', page => editLathe(page, browser, true), true);
        await runCase('lathe radial caps remain editable after V2 and SPJ', async page => {
            const panel = page.locator('#lathe-geometry-panel');
            const command = page.locator('[data-edit-lathe-source]');
            await page.locator('[ng-addgeometry-on-click="lathe"]').click();
            await panel.locator('#lathe-canvas').waitFor();
            const profile = await page.evaluate(() => {
                const editor = angular.element(document.getElementById('lathe-geometry-panel')).scope();
                const points = [{x: 0, y: 1}, {x: -2, y: 1}, {x: -2, y: 5}, {x: 0, y: 5}];
                editor.$apply(() => {
                    editor.profilePoints = [points];
                    editor.preview();
                });
                return [points];
            });
            await panel.locator('[data-sch-i18n-text="geometryEditors.editor.insert"]').click();
            await page.waitForFunction(() => main.sceneObjects.length === 1);
            await select(page);
            await openSettings(page);
            await setNumber(page, 'meshProperties.parameters.segments', 36);
            const changed = await state(page);
            assert.equal(changed.recipe[10].settings.segments, 36);
            await closeSettings(page);
            for (let round = 0; round < 2; round++) {
                await roundTrip(page);
                await select(page);
                await openSettings(page);
                await command.click();
                await panel.locator('[data-lathe-confirm]').waitFor();
                await page.waitForFunction(() => document.querySelector('[data-lathe-confirm]')?.disabled === false);
                assert.deepEqual(await page.evaluate(() => angular.element(
                    document.getElementById('lathe-geometry-panel')).scope().profilePoints), profile);
                await panel.locator('[data-sch-i18n-text="overlay.cancel"]').click();
                assert.deepEqual((await state(page)).geometry, changed.geometry);
                await closeSettings(page);
            }
        });
        await runCase('freehand V2 parameters preserve editor source', verifyFreehandSettingsSource);
        await runCase('freehand source editing', page => editFreehand(page, browser));
        await runCase('freehand source editing with touch', page => editFreehand(page, browser, true), true);
        await runCase('point path source editing', page => editPointPath(page, browser));
        await runCase('point path source editing with touch', page => editPointPath(page, browser, true), true);
        for (const family of Object.keys(models)) {
            for (const centered of [false, true]) {
                await runCase(`${family} ${centered ? 'centered' : 'off origin'}`, async page => {
                    await create(page, family, centered);
                    await noEdit(page, 5);
                    await verifyEdit(page, family);
                });
            }
        }
        for (const family of ['ruler', 'square', 'repaired']) {
            await runCase(family, async page => {
                await create(page, family, true);
                await noEdit(page, 5);
                if (family === 'repaired') {
                    await roundTrip(page);
                    await noEdit(page, 5);
                    await openSettings(page);
                    assert.equal(await page.locator('input[ng-model="meshProperties.parameters.segments"]').count(), 0);
                    assert.ok(await page.locator('[data-edit-lathe-source]').isDisabled());
                    await closeSettings(page);
                }
            });
        }
        await runCase('pending real transformation', async page => {
            await create(page, 'spline');
            await pendingTransform(page);
        });
        await runCase('reverted live edit', async page => {
            await create(page, 'spline');
            await revertedPosition(page);
        });
        await runCase('live rotation control', async page => {
            await create(page, 'spline');
            await editRotation(page);
        });
        await runCase('freehand junction control', async page => {
            await create(page, 'junction');
            await select(page);
            await openSettings(page);
            const before = await state(page);
            await setNumber(page, 'meshProperties.junctorWidth', 3);
            const edited = await state(page);
            assert.notDeepEqual(edited.geometry.local, before.geometry.local);
            assert.equal(edited.recipe[2][1].width, 3);
            assert.equal(edited.length, before.length);
            await closeSettings(page);
            assert.equal((await state(page)).length, before.length + 1);
        });
        await runCase('change target without editing', async page => {
            await create(page, 'spline');
            await create(page, 'freehand', false, 2);
            await changeTargetWithoutEditing(page);
        });
        const historical = process.env.SCHAD_SETTINGS_HISTORICAL_SPJ;
        if (historical) {
            await runCase('historical point path', async page => {
                const project = JSON.parse(fs.readFileSync(historical));
                const spline = project.objects.find(record => record.splineVertices || record.object.splineVertices);
                assert.ok(spline);
                await reopen(page, {name: 'historical.spj', mimeType: 'application/json',
                    buffer: Buffer.from(JSON.stringify({objects: [spline]}))});
                await noEdit(page, 5);
            });
        } else {
            console.log('SKIP historical point path (set SCHAD_SETTINGS_HISTORICAL_SPJ)');
        }
    } finally {
        await browser.close();
    }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
