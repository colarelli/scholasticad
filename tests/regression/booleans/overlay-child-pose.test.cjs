'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';

async function openCAD(browser, html) {
    const page = await browser.newPage({viewport: {width: 1366, height: 768}});
    page.setDefaultTimeout(15000);
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') {
            return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        }
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        if (!file.startsWith(root + path.sep)) return route.fulfill({status: 404});
        try {
            if ((await fs.stat(file)).isFile()) return route.fulfill({path: file});
        } catch (error) {
            if (error.code !== 'ENOENT') throw error;
        }
        return route.fulfill({status: 404});
    });
    await page.goto(host + '/index.php', {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => {
        window.main = window.angular?.element(document.getElementById('main')).scope();
        return main?.renderer && main.history.states.length && !document.querySelector('.total')?.classList.contains('hided');
    });
    return page;
}

function renderCAD() {
    return execFileSync(php, ['-r',
        '$_SERVER["HTTP_HOST"]="127.0.0.1"; $_SERVER["REMOTE_ADDR"]="127.0.0.1"; require "index.php";'
    ], {cwd: root, maxBuffer: 5e6});
}

async function createUnion(page, needsReference, roofOffset = 0) {
    await page.evaluate(roofOffset => main.$apply(() => {
        const box = main.addCube();
        const roof = main.addRoundedroof();
        box.position.set(-56, 10, -22);
        roof.position.set(-56 + roofOffset, 25, -22);
        main.selectedObjects = [box, roof];
        main.selectObjects();
        main.boolObjects('union');
    }), roofOffset);
    await page.waitForFunction(() => !main.booling && main.selectedObjects[0]?.geometry.type === 'BooledGeometry');
    await page.evaluate(needsReference => main.$apply(() => {
        main.selectionGroup.position.set(1, 15, -86);
        main.selectionGroup.updateMatrixWorld(true);
        const union = main.selectedObjects[0];
        main.deselectAll();
        main.selectedObjects = [union];
        if (needsReference) {
            const reference = main.addCube();
            reference.position.set(1, 15, -86);
            main.selectedObjects.push(reference);
        }
        main.selectObjects();
    }), needsReference);
}

async function measureUnion(page) {
    return page.evaluate(() => {
        main.scene.updateMatrixWorld(true);
        const union = main.sceneObjects.find(mesh => mesh.geometry.type === 'BooledGeometry');
        const round = values => values.map(value => Math.round(value * 1e7) / 1e7 || 0);
        return {
            matrix: round(union.matrixWorld.toArray()),
            children: union.children.map(child => ({
                local: round(child.matrix.toArray()),
                world: round(child.matrixWorld.toArray()),
                vertices: child.geometry.vertices.map(vertex => round(vertex.toArray())),
                visible: child.visible
            }))
        };
    });
}

async function verifyRoundTrip(page) {
    const data = await page.evaluate(() => main.$apply(() => {
        const [union, reference] = main.selectedObjects;
        main.deselectAll();
        if (reference) main.deleteObject(reference);
        main.selectedObjects = [union];
        main.selectObjects();
        main.selectionGroup.rotation.y = -Math.PI / 2;
        main.selectionGroup.updateMatrixWorld(true);
        main.deselectAll();
        return main.buildSPJData(false);
    }));
    const worldPositions = [[1, 10, -86], [1, 25, -86]];
    const sortedPositions = positions => positions.map(position =>
        position.map(value => Math.round(value * 1e7) / 1e7 || 0)).sort((a, b) => a[1] - b[1]);
    assert.deepEqual(sortedPositions(data.objects[0].object.children.map(child => child.matrix.slice(12, 15))),
        [[0, -5, 0], [0, 10, 0]], 'SPJ stores the expected local child positions');

    await reopenProject(page, data);
    const reloaded = await measureUnion(page);
    assert.deepEqual(sortedPositions(reloaded.children.map(child => child.world.slice(12, 15))), worldPositions);

    const separated = await page.evaluate(() => main.$apply(() => {
        main.selectedObjects = [main.sceneObjects[0]];
        main.selectObjects();
        main.unBoolObjects();
        main.deselectAll();
        return main.sceneObjects.map(mesh => ({
            position: mesh.getWorldPosition(new THREE.Vector3()).toArray(),
            parent: mesh.parent.type,
            type: mesh.geometry.type,
            visible: mesh.visible
        }));
    }));
    assert.deepEqual(separated.map(mesh => mesh.type).sort(), ['BoxGeometry', 'RoundedroofGeometry']);
    assert.ok(separated.every(mesh => mesh.parent === 'Scene' && mesh.visible));
    assert.deepEqual(sortedPositions(separated.map(mesh => mesh.position)), worldPositions);
}

async function reopenProject(page, data) {
    await page.evaluate(() => {
        window.previousHistory = main.history;
        main.$apply(() => main.importProject());
    });
    await page.locator('#importInput').setInputFiles({
        name: 'overlay-round-trip.spj', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data))
    });
    await page.locator('.modal-dialog [ng-click="upload()"]').click();
    await page.waitForFunction(() => main.history !== previousHistory && main.history.states.length === 1);
}

async function measureOperands(page) {
    return page.evaluate(() => {
        main.scene.updateMatrixWorld(true);
        const union = main.sceneObjects.find(mesh => mesh.geometry.type === 'BooledGeometry');
        const round = vector => vector.toArray().map(value => Math.round(value * 1e6) / 1e6 || 0);
        const meshes = union ? union.children : main.sceneObjects;
        return meshes.map(mesh => {
            const vertices = mesh.geometry.vertices.map(vertex => vertex.clone().applyMatrix4(mesh.matrixWorld));
            const bounds = new THREE.Box3().setFromPoints(vertices);
            return {
                type: mesh.geometry.type,
                position: round(mesh.getWorldPosition(new THREE.Vector3())),
                size: round(bounds.getSize(new THREE.Vector3())),
                vertices: vertices.map(round),
                faces: mesh.geometry.faces.map(({a, b, c}) => [a, b, c]),
                color: mesh.originalHex.getHex(),
                hole: mesh.hole
            };
        }).sort((a, b) => a.type.localeCompare(b.type));
    });
}

async function verifyOperandGeometry(page, mode) {
    const offset = mode === 'scale and rotation together' ? 3 : 0;
    await createUnion(page, false, offset);
    const original = await measureOperands(page);
    const scale = mode === 'rotation only' ? 1 : 2.35;
    await page.evaluate(({mode, scale}) => main.$apply(() => {
        const union = main.selectedObjects[0];
        const group = main.selectionGroup;
        group.scale.x = scale;
        if (mode === 'scale then rotation') {
            group.updateMatrixWorld(true);
            main.deselectAll();
            main.selectedObjects = [union];
            main.selectObjects();
        }
        group.position.set(-72, 15, 12);
        group.rotation.y = -Math.PI / 2;
        group.updateMatrixWorld(true);
        main.deselectAll();
    }), {mode, scale});

    // Scale along X around the original selection centre, then rotate -90° about Y.
    const round = value => Math.round(value * 1e6) / 1e6 || 0;
    const transform = ([x, y, z]) => [-72 - (z + 86), y, 12 + scale * (x - 1)].map(round);
    const expected = original.map(operand => ({
        ...operand,
        position: transform(operand.position),
        size: [operand.size[2], operand.size[1], round(operand.size[0] * scale)],
        vertices: operand.vertices.map(transform)
    }));
    const beforeSave = await measureOperands(page);
    assert.deepEqual(beforeSave.map(({position}) => position), expected.map(({position}) => position), 'centres follow the parent transform');
    assert.deepEqual(beforeSave.map(({size}) => size), expected.map(({size}) => size), 'operands retain their intended dimensions');
    for (const [index, operand] of beforeSave.entries()) {
        const vertexError = Math.max(...operand.vertices.flatMap((vertex, i) =>
            vertex.map((value, axis) => Math.abs(value - expected[index].vertices[i][axis]))));
        assert.ok(vertexError < 1e-5, `${operand.type} follows the intended world rotation`);
    }

    const save = () => page.evaluate(() => main.buildSPJData(false));
    await reopenProject(page, await save());
    const reloaded = await measureOperands(page);
    assert.deepEqual(reloaded.map(({size}) => size), beforeSave.map(({size}) => size), 'SPJ preserves the dimensions');
    assert.deepEqual(reloaded, beforeSave, 'SPJ preserves operand vertices, orientation, topology and colour');
    await page.evaluate(() => main.$apply(() => {
        main.selectedObjects = [main.sceneObjects[0]];
        main.selectObjects();
    }));
    await page.locator('button.sc-ungroup:visible').click();
    await page.waitForFunction(() => main.sceneObjects.length === 2);
    assert.deepEqual(await measureOperands(page), beforeSave, 'Separate preserves the recovered operands');
    await reopenProject(page, await save());
    assert.deepEqual(await measureOperands(page), beforeSave, 'saving the separated parts still preserves their geometry');
}

test('closing modelling overlays preserves Boolean operands through SPJ and Separate', {timeout: 180_000}, async t => {
    const html = renderCAD();
    const browser = await chromium.launch({channel: 'chrome', headless: true,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    try {
        for (const [name, panel, openButton] of [
            ['Allinea', '#align-panel', '.sc-align:visible'],
            ['Isometrie', '#isometrie-panel', '[ng-mousedown="openIsometrieTool()"]']
        ]) {
            await t.test(name, async () => {
                const page = await openCAD(browser, html);
                try {
                    await createUnion(page, name === 'Allinea');
                    const before = await measureUnion(page);
                    assert.equal(before.children.length, 2);
                    for (let attempt = 0; attempt < 2; attempt++) {
                        await page.locator(openButton).click();
                        await page.locator(panel + ' .preview-area canvas').waitFor();
                        await page.locator(panel + ' [ng-click="cancel()"]:visible').click();
                        await page.locator(panel + '.on').waitFor({state: 'detached'});
                        assert.deepEqual(await measureUnion(page), before, 'closing the panel preserves child pose and geometry');
                    }
                    await verifyRoundTrip(page);
                } finally {
                    await page.close();
                }
            });
        }
        for (const mode of ['scale then rotation', 'rotation only', 'scale and rotation together']) {
            await t.test(mode, async () => {
                const page = await openCAD(browser, html);
                try {
                    await verifyOperandGeometry(page, mode);
                } finally {
                    await page.close();
                }
            });
        }
    } finally {
        await browser.close();
    }
});

test('what happens to a copied union never reaches the parts of the original', {timeout: 60_000}, async () => {
    const browser = await chromium.launch({channel: 'chrome', headless: true,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    try {
        const page = await openCAD(browser, renderCAD());
        await createUnion(page, false);
        const before = await measureOperands(page);
        const pieces = await page.evaluate(() => main.$apply(() => {
            const [original] = main.selectedObjects;
            main.duplicateObjects();
            const [copy] = main.selectedObjects;
            main.selectionGroup.scale.x = 2;
            main.selectionGroup.rotation.y = Math.PI / 6;
            main.selectionGroup.updateMatrixWorld(true);
            main.deselectAll();
            main.selectedObjects = [copy];
            main.selectObjects();
            main.unBoolObjects();
            main.deselectAll();
            const pieces = main.sceneObjects.filter(mesh => mesh !== original && !main.isChildOfBooled(mesh));
            // Proprietà changes the colour of a solid in place.
            pieces.forEach(piece => piece.originalHex.setHex(0xff0000));
            pieces.forEach(piece => main.deleteObject(piece));
            return pieces.length;
        }));
        assert.equal(pieces, 2, 'the copy comes apart in its own two pieces');
        assert.deepEqual(await measureOperands(page), before);
        // Undo and opening a file build the parts again from their list of changes.
        await reopenProject(page, await page.evaluate(() => main.buildSPJData(false)));
        assert.deepEqual(await measureOperands(page), before);
    } finally {
        await browser.close();
    }
});

test('holes refused together are dug one at a time', {timeout: 60_000}, async () => {
    const browser = await chromium.launch({channel: 'chrome', headless: true,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    try {
        const page = await openCAD(browser, renderCAD());
        // Each step to refuse comes with its error. The others are left to the engine.
        const join = (solids, refused = {}) => page.evaluate(async ({solids, refused}) => {
            const {runBooleanPair, notifyBoolean} = main, steps = [], told = [];
            const add = (size, at, hole = false) => {
                const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshLambertMaterial());
                mesh.originalHex = new THREE.Color();
                mesh.position.set(...at);
                mesh.hole = hole;
                main.addObject(mesh);
                return mesh;
            };
            main.runBooleanPair = (operation, ...rest) => {
                steps.push(operation);
                const error = refused[steps.length];
                return error ? Promise.reject(Object.assign(new Error(error.code), error)) : runBooleanPair(operation, ...rest);
            };
            main.notifyBoolean = key => told.push(key);
            main.$apply(() => {
                main.deselectAll();
                [...main.sceneObjects].forEach(mesh => main.deleteObject(mesh));
                main.selectedObjects = [...solids.map(solid => add(...solid)), add([6, 8, 30], [-3, 10, 0], true), add([10, 12, 7], [5, 15, 0], true)];
                main.selectObjects();
                main.boolObjects('union');
            });
            while (main.booling) await new Promise(done => setTimeout(done, 5));
            Object.assign(main, {runBooleanPair, notifyBoolean});
            const whole = main.sceneObjects.filter(mesh => !main.isChildOfBooled(mesh));
            return {steps, told, left: whole.map(({geometry: {type, vertices, faces}, children}) => type === 'BooledGeometry' ? [children.length,
                Math.round(faces.reduce((sum, {a, b, c}) => sum + vertices[a].dot(vertices[b].clone().cross(vertices[c])) / 6, 0) * 1e3) / 1e3] : type)};
        }, {solids, refused});
        const solid = [[40, 20, 40], [0, 10, 0]], left = [[3, 32000 - 6 * 8 * 30 - 10 * 11 * 7]];
        const wrong = category => ({code: 'BOOLEAN_RESULT_INVALID', details: {category}}), unsure = {code: 'BOOLEAN_RESULT_VALIDATION_FAILED', details: {}};

        assert.deepEqual(await join([solid]), {steps: ['union', 'subtract'], told: [], left});
        assert.deepEqual(await join([solid], {1: wrong('self-intersection')}), {
            steps: ['union', 'subtract', 'subtract'], told: [], left
        }, 'holes that do not join');
        assert.deepEqual(await join([solid], {2: unsure}), {
            steps: ['union', 'subtract', 'subtract', 'subtract'], told: [], left
        }, 'joined holes that do not dig');
        assert.deepEqual(await join([solid, [[10, 10, 10], [25, 5, 0]]], {1: wrong('self-intersection')}), {
            steps: ['union'], told: ['boolean.error.invalidResult'], left: Array(4).fill('BoxGeometry')
        }, 'solids that do not join are not dug');
        assert.deepEqual(await join([solid], {1: wrong('contact-only-union'), 2: unsure}), {
            steps: ['union', 'subtract'], told: ['boolean.error.contactOnlyUnion'], left: Array(3).fill('BoxGeometry')
        }, 'when nothing helps the first reason is told');
    } finally {
        await browser.close();
    }
});

async function verifyFusedIsometry(page, kind) {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
        if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
            errors.push(message.text());
        }
    });
    await createUnion(page, false);
    await page.evaluate(() => main.$apply(() => {
        const [union] = main.selectedObjects;
        main.selectionGroup.scale.z = 2.35;
        main.selectionGroup.updateMatrixWorld(true);
        main.deselectAll();
        main.selectedObjects = [union];
        main.selectObjects();
    }));

    await page.locator('[ng-mousedown="openIsometrieTool()"]').click();
    const panel = page.locator('#isometrie-panel');
    await panel.locator('.preview-area canvas').waitFor();
    await panel.locator('.dropdown-toggle').click();
    await panel.locator(`[ng-click^="selectIsometrieType('${kind}'"]`).click();
    const rotation = kind === 'rotation';
    await panel.locator(`input[name="${kind}-axis"][value="${rotation ? 'z' : 'y'}"]`).click();
    if (rotation) {
        for (const [field, value] of [['Elements', '2'], ['Distance', '5']]) {
            const input = panel.locator('#cad-rotation' + field);
            await input.fill(value);
            await input.press('Tab');
        }
    }
    await panel.locator('#isometrie-merge-checkbox' + (rotation ? '-rotation' : '')).check();
    await panel.locator('[ng-click="ok()"]').click();
    await page.waitForFunction(() => !main.showIsometriePanelFlag).catch(error => {
        throw new Error(errors.join('\n') || 'Isometry panel did not finish', {cause: error});
    });
    assert.deepEqual(errors, []);

    const save = () => page.evaluate(() => main.buildSPJData(false));
    const project = await save();
    assert.equal(project.objects.length, 1, 'fusion publishes one root');
    const [merged] = project.objects;
    assert.equal(merged._isometrieMerge, true, 'fusion produces a separable isometry');
    assert.equal(merged._isometriePartsSerialized.length, 2);
    const source = merged._isometriePartsSerialized.find(part => part.json.object.children?.length === 2);
    assert.ok(source, 'the original Boolean hierarchy is recoverable');
    assert.ok(source.json.object.children.every(child => child.transformations?.length), 'both parametric children retain their scale');

    await reopenProject(page, project);
    await page.evaluate(() => main.$apply(() => {
        main.selectedObjects = [main.sceneObjects.find(mesh => mesh._isometrieMerge)];
        main.selectObjects();
    }));
    await page.locator('button.sc-ungroup:visible').click();
    const parts = await save();
    assert.equal(parts.objects.length, 2, 'Separate recovers original and copy');
    const original = parts.objects.find(part => part.object.children?.length === 2);
    assert.ok(original, 'Separate recovers the original union with both operands');
    await page.evaluate(() => main.$apply(() => {
        main.deselectAll();
        main.selectedObjects = [main.sceneObjects.find(mesh => mesh.geometry.type === 'BooledGeometry')];
        main.selectObjects();
    }));
    await page.locator('button.sc-ungroup:visible').click();
    const solids = (await measureOperands(page)).filter(part => part.type === 'BoxGeometry' || part.type === 'RoundedroofGeometry');
    assert.deepEqual(solids.map(part => part.size), [[20, 20, 47], [20, 10, 47]]);
    assert.deepEqual(solids.map(part => part.position[1]), [10, 25]);
    assert.equal(solids[0].position[0], solids[1].position[0]);
    assert.equal(solids[0].position[2], solids[1].position[2]);
    assert.deepEqual(errors, []);
}

test('fused isometries of a Boolean union survive SPJ and Separate', {timeout: 120_000}, async t => {
    const html = renderCAD();
    const browser = await chromium.launch({channel: 'chrome', headless: true,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    try {
        for (const kind of ['reflection', 'rotation']) {
            await t.test(kind, async () => {
                const page = await openCAD(browser, html);
                try {
                    await verifyFusedIsometry(page, kind);
                } finally {
                    await page.close();
                }
            });
        }
    } finally {
        await browser.close();
    }
});
