'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';

async function boot(browser) {
    const html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    const page = await browser.newPage({viewport: {width: 1200, height: 800}});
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
    await page.goto(host + '/index.php');
    await page.waitForFunction(() => {
        window.main = window.angular?.element(document.getElementById('main')).scope();
        const canvas = main?.renderer?.domElement;
        if (!canvas || !main.cubeHelper || !main.history) return false;
        const {width, height} = canvas.getBoundingClientRect();
        return width > 0 && height > 0;
    });
    await page.evaluate(() => {
        const worldVertices = mesh => mesh.geometry.vertices.map(v => v.clone().applyMatrix4(mesh.matrixWorld));
        const outlineError = mesh => {
            const outline = main.outlines[mesh.name];
            if (!outline?.visible || outline.object !== mesh) return null;
            const {instanceStart, instanceEnd} = outline.geometry.attributes;
            const isBox = mesh.geometry.type === 'BoxGeometry';
            if (!instanceStart.count || instanceStart.count !== instanceEnd.count ||
                (isBox && instanceStart.count !== 12)) return Infinity;
            const vertices = worldVertices(mesh);
            const edges = new Map();
            for (const {a, b, c, normal} of mesh.geometry.faces) {
                for (const [u, v] of [[a, b], [b, c], [c, a]]) {
                    const key = [Math.min(u, v), Math.max(u, v)].join(':');
                    const edge = edges.get(key);
                    if (!edge) edges.set(key, {u, v, normal, sharp: false});
                    else if (normal.dot(edge.normal) < 0.9) edge.sharp = true;
                }
            }
            const candidates = [...edges.values()].filter(edge => !isBox || edge.sharp);
            const matched = new Set();
            const a = new THREE.Vector3(), b = new THREE.Vector3();
            let error = 0;
            for (let i = 0; i < instanceStart.count; i++) {
                a.fromBufferAttribute(instanceStart, i).applyMatrix4(outline.matrixWorld);
                b.fromBufferAttribute(instanceEnd, i).applyMatrix4(outline.matrixWorld);
                let nearest, distance = Infinity;
                for (const edge of candidates) {
                    const u = vertices[edge.u], v = vertices[edge.v];
                    const delta = Math.min(Math.max(a.distanceTo(u), b.distanceTo(v)),
                        Math.max(a.distanceTo(v), b.distanceTo(u)));
                    if (delta < distance) {
                        nearest = edge;
                        distance = delta;
                    }
                }
                matched.add(nearest);
                error = Math.max(error, distance);
            }
            return isBox && matched.size !== 12 ? Infinity : error;
        };
        window.outlineError = outlineError;
        window.worldVertices = worldVertices;
    });
    return page;
}

test('placed solid edges follow the mesh from the first confirmed render through replay', {timeout: 90_000}, async () => {
    const browser = await chromium.launch({channel: 'chrome', headless: true,
        args: ['--enable-unsafe-swiftshader']});
    try {
        const page = await boot(browser);
        const results = await page.evaluate(async () => {
            const {outlineError, worldVertices} = window;
            const canvas = main.renderer.domElement;
            const fire = (type, x, y) => canvas.dispatchEvent(new MouseEvent(type, {
                bubbles: true, clientX: x, clientY: y
            }));
            const waitFrames = () => new Promise(resolve =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)));
            // A scalene tetrahedron detects pose errors that a symmetric primitive can hide.
            main.addScalenetetrahedron = () => {
                const geometry = new THREE.Geometry();
                geometry.vertices = [[0, 0, 0], [14, 0, 0], [3, 0, 9], [4, 11, 2]]
                    .map(coords => new THREE.Vector3(...coords));
                geometry.faces = [[0, 1, 2], [0, 3, 1], [0, 2, 3], [1, 3, 2]]
                    .map(indices => new THREE.Face3(...indices));
                geometry.center();
                geometry.computeFaceNormals();
                return main.addObject(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial()));
            };
            const cases = [
                ['ground', null, [[0, 0, 0]]],
                ['top', new THREE.BoxGeometry(40, 40, 40), [[0, 20, 0]]],
                ['vertical', new THREE.BoxGeometry(40, 40, 40), [[20, 0, 0]]],
                ['inclined', new THREE.BoxGeometry(40, 40, 40).rotateZ(-0.4), [[8, 18.42, 0]]],
                ['cylinder', new THREE.CylinderGeometry(20, 20, 40, 24), [[20, 0, 0], [17.32, 0, 10]]],
                ['inclined', new THREE.BoxGeometry(40, 40, 40).rotateZ(-0.4), [[8, 18.42, 0]], 'cylinder'],
                ['vertical', new THREE.BoxGeometry(40, 40, 40), [[20, 0, 0]], 'pyramid'],
                ['cylinder', new THREE.CylinderGeometry(20, 20, 40, 24), [[17.32, 0, 10]], 'scalenetetrahedron'],
                ['sphere', new THREE.SphereGeometry(20, 24, 16), [[20, 0, 0], [17.32, 10, 0]]]
            ];
            main.camera.position.set(105, 75, 90);
            main.orbit.target.set(0, 24, 0);
            main.orbit.update();
            const results = [];
            for (const [label, geometry, points, solid = 'cube'] of cases) {
                main.selectedObjects = [];
                main.selectObjects();
                main.sceneObjects.slice().forEach(object => main.deleteObject(object));
                let target;
                if (geometry) {
                    target = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial());
                    target.position.y = 25;
                    main.addObject(target);
                }
                const repetitions = solid === 'cube' ? 3 : 1;
                for (let repetition = 0; repetition < repetitions; repetition++) {
                    main.addGeometry(solid, new MouseEvent('mousedown'));
                    const mesh = main.newMesh;
                    const outline = main.outlines[mesh.name];
                    const {x, y, width, height} = document.getElementById('draw-area').getBoundingClientRect();
                    const report = {label, solid, repetition, normals: [], preview: [], confirm: []};
                    let previewVertices;
                    let checkingDeselection = false;
                    const historyIndex = main.history.actualState;
                    const render = main.renderer.render;
                    main.renderer.render = function(scene, camera) {
                        const result = render.apply(this, arguments);
                        if (scene !== main.scene) return result;
                        if (main.insertMode) {
                            previewVertices = worldVertices(mesh);
                            report.preview.push(outline.visible);
                        } else if (checkingDeselection) {
                            if (mesh.parent !== main.scene || main.selectedObjects.includes(mesh)) {
                                throw new Error('Deselect render must show the mesh outside the selection group');
                            }
                            report.deselected = outlineError(mesh);
                        } else {
                            if (!report.confirm.length) {
                                report.poseError = Math.max(...worldVertices(mesh).map((vertex, i) =>
                                    vertex.distanceTo(previewVertices[i])));
                            }
                            report.confirm.push(outlineError(mesh));
                        }
                        return result;
                    };
                    try {
                        for (const coords of points) {
                            const projected = new THREE.Vector3(...coords);
                            if (target) projected.add(target.position);
                            projected.project(main.camera);
                            const px = x + (1 + projected.x) * width / 2;
                            const py = y + (1 - projected.y) * height / 2;
                            fire('mousemove', px, py);
                            report.normals.push(new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion).toArray());
                            main.render();
                            if (coords === points.at(-1)) {
                                fire('mouseup', px, py);
                            }
                        }
                        report.confirmed = !main.insertMode && main.selectedObjects.includes(mesh);
                        await waitFrames();
                        for (let frame = 0; frame < 30 && main.history.actualState === historyIndex; frame++) {
                            await waitFrames();
                        }
                        report.recorded = main.history.actualState > historyIndex;
                        main.render();
                        main.selectedObjects = [];
                        main.selectObjects();
                        // selectObjects also renders before it flushes the selection group.
                        checkingDeselection = true;
                        main.render();
                    } finally {
                        main.renderer.render = render;
                    }
                    results.push(report);
                    if (label === 'sphere' && repetition === 2) {
                        window.placedBoxName = mesh.name;
                    } else {
                        main.deleteObject(mesh);
                    }
                }
            }
            return results;
        });
        if (process.env.SCHAD_TRACE_OUTLINE) {
            console.table(results.map(({label, solid, repetition, confirm, poseError, deselected}) =>
                ({label, solid, repetition, first: confirm[0], max: Math.max(...confirm), poseError, deselected})));
        }
        for (const result of results) {
            assert.ok(result.confirmed, JSON.stringify(result));
            assert.ok(result.recorded, JSON.stringify(result));
            const expected = {
                ground: [0, 1, 0], top: [0, 1, 0], vertical: [1, 0, 0],
                inclined: [0.3894, 0.9211, 0], cylinder: [0.7934, 0, 0.6088],
                sphere: [0.8760, 0.4683, 0.1153]
            }[result.label];
            assert.ok(result.normals.at(-1).every((value, i) => Math.abs(value - expected[i]) < 0.01),
                JSON.stringify(result));
            if (result.normals.length > 1) assert.notDeepEqual(...result.normals);
            assert.ok(result.preview.length && result.preview.every(visible => !visible), JSON.stringify(result));
            assert.ok(result.poseError < 1e-4, JSON.stringify(result));
            assert.ok(result.confirm.length && result.confirm.every(error => error !== null && error < 1e-4),
                JSON.stringify(result));
            assert.ok(Number.isFinite(result.deselected) && result.deselected < 1e-4, JSON.stringify(result));
        }

        const checkOutline = async (name, action) => {
            const error = await page.evaluate(name => {
                main.render();
                return outlineError(main.scene.getObjectByName(name));
            }, name);
            assert.ok(error !== null && error < 1e-4, JSON.stringify({name, action, error}));
        };
        const boxPoses = () => {
            main.scene.updateMatrixWorld(true);
            return main.sceneObjects.filter(mesh => mesh.geometry.type === 'BoxGeometry')
                .map(mesh => mesh.geometry.vertices.map(v => v.clone().applyMatrix4(mesh.matrixWorld).toArray()));
        };
        function checkPoses(actual, expected) {
            const close = (a, b) => a.every((value, i) => Math.abs(value - b[i]) < 1e-4);
            const sameVertices = (vertices, reference) => vertices.length === reference.length &&
                vertices.every(point => reference.some(candidate => close(point, candidate)));
            assert.equal(actual.length, expected.length);
            const unmatched = expected.slice();
            for (const vertices of actual) {
                const match = unmatched.findIndex(reference => sameVertices(vertices, reference));
                assert.notEqual(match, -1, 'Expected the same box poses in world space');
                unmatched.splice(match, 1);
            }
        }
        const name = await page.evaluate(() => placedBoxName);
        const placedPose = await page.evaluate(boxPoses);
        const historyIndex = await page.evaluate(() => {
            main.recoverHistory('-');
            return main.history.actualState;
        });
        await page.waitForFunction(index => main.history.actualState === index - 1, historyIndex);
        assert.equal(await page.evaluate(name => !!main.scene.getObjectByName(name), name), false);
        await page.evaluate(() => main.recoverHistory('+'));
        await page.waitForFunction(index => main.history.actualState === index, historyIndex);
        await checkOutline(name, 'redo');
        checkPoses(await page.evaluate(boxPoses), placedPose);
        await page.evaluate(() => main.toggleCameraProjection());
        await checkOutline(name, 'camera projection');

        await page.evaluate(name => {
            main.selectedObjects = [main.scene.getObjectByName(name)];
            main.selectObjects();
        }, name);
        await checkOutline(name, 'selection');
        for (const mode of ['translate', 'rotate', 'scale']) {
            await page.evaluate(mode => {
                main.switchTransformerMode(mode);
                const group = main.selectionGroup;
                if (mode === 'translate') group.position.x += 4;
                if (mode === 'rotate') group.rotation.y += 0.25;
                if (mode === 'scale') group.scale.set(1.05, 0.9, 1.1);
                group.updateMatrixWorld(true);
                main.onObjectTransformationRunning();
            }, mode);
            await checkOutline(name, mode);
        }
        await page.evaluate(() => main.duplicateObjects());
        const duplicate = await page.evaluate(name =>
            main.sceneObjects.find(mesh => mesh.geometry.type === 'BoxGeometry' && mesh.name !== name)?.name, name);
        assert.ok(duplicate);
        await checkOutline(duplicate, 'duplicate');

        const savedPoses = await page.evaluate(boxPoses);
        await page.locator('.export-icon').click();
        const downloading = page.waitForEvent('download');
        await page.locator('.modal-dialog [data-format="spj"]').click();
        const download = await downloading;
        const file = await download.path();
        assert.ok(file);
        const originalUUIDs = await page.evaluate(() => main.sceneObjects.map(mesh => mesh.uuid));
        await page.locator('[ng-click="importProject()"]:visible').click();
        await page.locator('#importInput').setInputFiles({
            name: 'surface-placement.spj', mimeType: 'text/plain', buffer: fs.readFileSync(file)
        });
        await page.locator('.modal-dialog [ng-click="upload()"]').click();
        await page.waitForFunction(ids => main.sceneObjects.length === ids.length &&
            main.sceneObjects.every(mesh => !ids.includes(mesh.uuid)) && !main.importingSPJ, originalUUIDs);
        const reopened = await page.evaluate(() => main.sceneObjects
            .filter(mesh => mesh.geometry.type === 'BoxGeometry').map(mesh => mesh.name));
        assert.equal(reopened.length, 2);
        for (const reopenedName of reopened) await checkOutline(reopenedName, 'SPJ reopen');
        checkPoses(await page.evaluate(boxPoses), savedPoses);

        const prepareOperands = () => {
            const boxes = main.sceneObjects.filter(mesh => mesh.geometry.type === 'BoxGeometry');
            // Guarantee volumetric overlap between independently placed copies.
            boxes[1].position.copy(boxes[0].position).add(new THREE.Vector3(3, 0, 0));
            main.render();
            main.selectedObjects = boxes;
            main.selectObjects();
        };
        for (const mode of ['envelope', 'union']) {
            const index = await page.evaluate(() => main.history.actualState);
            await page.evaluate(prepareOperands);
            await page.evaluate(mode => { main.requestBoolean(mode); }, mode);
            await page.waitForFunction(mode => !main.booling && main.sceneObjects.some(mesh =>
                mesh.geometry.type === 'BooledGeometry' && mesh.geometry.mode === mode && mesh.children.length === 2), mode);
            const result = await page.evaluate(mode =>
                main.sceneObjects.find(mesh => mesh.geometry.type === 'BooledGeometry' && mesh.geometry.mode === mode).name, mode);
            await checkOutline(result, mode);
            await page.waitForFunction(index => main.history.actualState > index, index);
            await page.evaluate(() => main.recoverHistory('-'));
            await page.waitForFunction(index => main.history.actualState === index, index);
        }
    } finally {
        await browser.close();
    }
});

test('hundredth scale step preserves a 2.98 mm cylinder diameter', {timeout: 60000}, async () => {
    const browser = await chromium.launch({channel: 'chrome', headless: true,
        args: ['--enable-unsafe-swiftshader']});
    try {
        const page = await boot(browser);
        const step = page.locator('#preferences-scale-step');
        await page.evaluate(() => main.$apply(() => main.openPreferencesModal()));
        const save = page.locator('button[data-sch-i18n-text="preferences.save"]');
        const hint = page.locator('#preferences-scale-help');
        await hint.waitFor();
        assert.equal(await step.getAttribute('aria-describedby'), 'preferences-scale-help');
        const values = await hint.locator('strong').allTextContents();
        assert.deepEqual(values.map(v => v.replace(',', '.')), ['0.01 mm', '0.1 mm']);
        assert.match(await hint.innerText(), /CAD[\s\S]*3D/);
        for (const width of [390, 1200]) {
            await page.setViewportSize({width, height: 800});
            assert.ok(await hint.evaluate(el => {
                const rect = el.getBoundingClientRect();
                return rect.width > 0 && rect.left >= 0 && rect.right <= innerWidth &&
                    el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight;
            }));
        }
        await step.fill('0.001');
        assert.ok(await save.isDisabled());
        await step.fill('0.01');
        await step.blur();
        assert.equal(await step.evaluate(el => el.checkValidity()), true);
        await save.click();
        await step.waitFor({state: 'detached'});
        assert.equal(await page.evaluate(() => main.transformer.scaleSnap), 0.01);
        await page.evaluate(() => main.$apply(() => {
            main.addCylinder();
            main.selectedObjects = [main.sceneObjects[0]];
            main.selectObjects();
        }));
        await page.waitForFunction(() => main.transformer.object === main.selectionGroup);
        for (const axis of ['X', 'Z']) {
            const field = page.locator('#scale-label-' + axis + ' input');
            assert.equal(await field.getAttribute('step'), '0.01');
            await page.evaluate(axis => {
                main.transformer.setMode('scale');
                document.getElementById('scale-label-' + axis).classList.add('show', 'active');
            }, axis);
            await field.fill('2.98');
            await field.press('Enter');
            await page.waitForTimeout(650);
        }
        const sizes = await page.evaluate(() => {
            main.scene.updateMatrixWorld(true);
            const vertices = window.worldVertices(main.sceneObjects[0]);
            return ['x', 'z'].map(axis => {
                const coords = vertices.map(v => v[axis]);
                return Math.max(...coords) - Math.min(...coords);
            });
        });
        for (const size of sizes) assert.ok(Math.abs(size - 2.98) < 1e-4, String(size));
        await page.mouse.click(10, 10);
        for (const axis of ['X', 'Z']) {
            assert.equal(await page.locator('#scale-label-' + axis + ' input').inputValue(), '2.98');
        }
    } finally {
        await browser.close();
    }
});

test('Enter closes the scale editor and shows the confirmed axis after Tab', {timeout: 60000}, async () => {
    const browser = await chromium.launch({channel: 'chrome', headless: true,
        args: ['--enable-unsafe-swiftshader']});
    try {
        const page = await boot(browser);
        await page.waitForTimeout(1800);
        await page.evaluate(() => main.$apply(() => {
            main.addCylinder();
            main.selectedObjects = [main.sceneObjects[0]];
            main.selectObjects();
        }));
        await page.waitForFunction(() => main.transformer.object === main.selectionGroup);
        await page.waitForTimeout(700); // Let selection settle before picking the handle.
        const point = await page.evaluate(() => {
            const controls = main.transformer;
            const picker = controls.getGizmos().scale.pickers.children.find(o => o.name === 'X');
            picker.geometry.computeBoundingSphere();
            const p = controls.getScreenXY(picker.geometry.boundingSphere.center.clone().applyMatrix4(picker.matrixWorld));
            const rect = main.renderer.domElement.getBoundingClientRect();
            return {x: p.x + rect.left, y: p.y + rect.top};
        });
        await page.mouse.click(point.x, point.y);
        const x = page.locator('#scale-label-X.show input');
        await x.waitFor({timeout: 4000});
        await page.waitForTimeout(600);
        await x.fill('12');
        await x.press('Tab');
        const y = page.locator('#scale-label-Y.show input');
        await y.fill('3.9');
        await y.press('Enter');
        const quotas = () => page.evaluate(() => {
            const axes = [];
            main.transformer.getGizmos().scale.traverseVisible(o => {
                if (o.gizmoType === 'quota' && o.material.opacity > 0) axes.push(o.axis);
            });
            return axes;
        });
        assert.equal(await page.locator('.axis-label.show, .axis-label input:focus').count(), 0);
        assert.deepEqual(await quotas(), ['Y']);
        assert.ok(await page.evaluate(() => main.selectedObjects[0] === main.sceneObjects[0] &&
            Math.abs(main.transformer.computeMeshSizes(main.transformer.object).y - 3.9) < 1e-4));
        await page.mouse.move(point.x + 100, point.y + 120);
        assert.deepEqual(await quotas(), []);
    } finally {
        await browser.close();
    }
});

test('numeric rotation keeps all edges aligned across Settings and deselection', {timeout: 90000}, async () => {
    const browser = await chromium.launch({channel: 'chrome', headless: true,
        args: ['--enable-unsafe-swiftshader']});
    try {
        const page = await boot(browser);
        await page.waitForTimeout(1800); // Let the initial camera animation finish.
        await page.evaluate(() => main.$apply(() => {
            main.addCube();
            main.selectedObjects = [main.sceneObjects[0]];
            main.selectObjects();
        }));
        const field = page.locator('#rotate-label-Z.show input');
        async function rotate() {
            const {x, y} = await page.evaluate(() => {
                const controls = main.transformer;
                const picker = controls.getGizmos().rotate.pickers.children.find(o => o.name === 'Z');
                picker.geometry.computeBoundingSphere();
                const center = picker.geometry.boundingSphere.center.clone().applyMatrix4(picker.matrixWorld);
                const point = controls.getScreenXY(center);
                const rect = main.renderer.domElement.getBoundingClientRect();
                return {x: point.x + rect.left, y: point.y + rect.top};
            });
            await page.mouse.move(x, y);
            await page.mouse.down();
            await page.mouse.move(x + 30, y + 22, {steps: 6});
            await page.mouse.up();
            await field.waitFor({timeout: 4000});
            await page.waitForTimeout(500); // History can reattach the controls after mouseup.
        }
        async function check(stage) {
            const error = await page.evaluate(() => window.outlineError(main.sceneObjects[0]));
            assert.ok(Number.isFinite(error) && error < 1e-4, stage + ' error ' + error);
        }
        async function commit(value, key) {
            const vertices = () => page.evaluate(() => window.worldVertices(main.sceneObjects[0]).map(v => v.toArray()));
            const before = await vertices();
            await field.fill(value);
            await field.press(key);
            assert.notDeepEqual(await vertices(), before);
            await check(key);
        }
        await page.waitForFunction(() => main.transformer.object && main.sceneObjects[0].parent === main.selectionGroup);
        await page.waitForTimeout(700);
        await rotate();
        await check('drag');
        await commit('32', 'Enter');
        await page.locator('.contextual-properties-button').click();
        const back = page.locator('.pyramid-inspector-v2-back:visible');
        await back.waitFor();
        assert.equal(await page.locator('.transform-label:visible').count(), 0);
        await page.waitForTimeout(1600);
        await back.click();
        await page.waitForFunction(() => !main.activeContextualTool && main.transformer.object);
        await page.waitForTimeout(1700); // Camera return includes a delayed tween.
        assert.equal(await page.locator('.transform-label:visible').count(), 0);
        await check('back');
        const pose = () => page.evaluate(() => window.worldVertices(main.sceneObjects[0]).map(v => v.toArray()));
        const restored = await pose();
        await page.locator('#rotate-label-Z input').evaluate(input => {
            input.value = '48';
            input.dispatchEvent(new KeyboardEvent('keydown', {keyCode: 13, bubbles: true}));
        });
        assert.deepEqual(await pose(), restored);
        await rotate();
        await commit('-27', 'Enter');
        await commit('16', 'Tab');
        await page.locator('.rotation-label.show input').press('Enter');
        await check('Enter after Tab');
        await page.mouse.click(220, 320);
        await page.waitForFunction(() => !main.selectedObjects.length);
        await check('deselected');
    } finally {
        await browser.close();
    }
});
