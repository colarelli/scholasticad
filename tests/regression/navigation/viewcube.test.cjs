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

async function boot(browser, hasTouch = false) {
    const html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    const page = await browser.newPage({viewport: {width: 1200, height: 800}, hasTouch});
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
        const canvas = main?.rendererCube?.domElement;
        if (!canvas || !main.cubeHelper || !main.history) return false;
        const {x, y, width, height} = canvas.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2) === canvas;
    });
    return page;
}

function cameraState() {
    return {
        position: main.camera.position.toArray(),
        rotation: main.camera.quaternion.toArray(),
        target: main.orbit.target.toArray(),
        zoom: main.camera.zoom,
        projection: main.cameraProjection,
        matrix: main.camera.projectionMatrix.elements.slice(),
        moving: main.cubeHelper.rotating
    };
}

function modelState() {
    return {
        selection: main.selectedObjects.map(object => object.uuid),
        objects: main.sceneObjects.map(object => ({
            id: object.uuid,
            position: object.getWorldPosition().toArray(),
            vertices: object.geometry.vertices.map(vertex => vertex.toArray()),
            faces: object.geometry.faces.map(face => [face.a, face.b, face.c])
        })),
        history: JSON.stringify(main.history.states),
        historyIndex: main.history.actualState
    };
}

async function screenPoint(page, faceName) {
    return page.evaluate(name => {
        const renderer = name ? main.rendererCube : main.renderer;
        const camera = name ? main.cameraCube : main.camera;
        const object = name ? main.cubeHelper.intersectables.find(face => face.name === name) : main.sceneObjects[0];
        const point = object.getWorldPosition().project(camera);
        const box = renderer.domElement.getBoundingClientRect();
        return [box.x + (point.x + 1) * box.width / 2, box.y + (1 - point.y) * box.height / 2];
    }, faceName);
}

async function setView(page, position, projection) {
    await page.evaluate(({position, projection}) => {
        main.setCameraProjection(projection);
        main.orbit.target.set(0, 0, 0);
        main.camera.position.set(...position);
        main.render();
    }, {position, projection});
}

async function settle(page) {
    await page.waitForFunction(() => !main.cubeHelper.rotating && !TWEEN.getAll().length);
}

// Stops the clock of the ViewCube, so that a slow computer cannot end the turn before the next gesture.
async function holdTurn(page, held) {
    await page.evaluate(held => {
        window.advanceTurn = window.advanceTurn || TWEEN.update;
        TWEEN.update = held ? () => true : window.advanceTurn;
    }, held);
}

function near(actual, expected) {
    assert.equal(actual.length, expected.length);
    assert.ok(actual.every((value, i) => Math.abs(value - expected[i]) < 1e-5),
        JSON.stringify({actual, expected}));
}

async function drag(page, point, button) {
    await page.mouse.move(...point);
    await page.mouse.down({button});
    await page.waitForTimeout(70);
    await page.mouse.move(point[0] + 35, point[1] + 25, {steps: 5});
    await page.mouse.up({button});
}

test('ViewCube and CAD navigation in Chrome', async t => {
    const browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    t.after(() => browser.close());
    const page = await boot(browser);
    const scenePoint = await page.locator('#draw-area canvas').evaluate(canvas => {
        const box = canvas.getBoundingClientRect();
        return [box.x + box.width * 0.84, box.y + box.height * 0.76];
    });
    await page.evaluate(() => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20),
            new THREE.MeshLambertMaterial({color: 0xe74c3c}));
        mesh.position.y = 10;
        mesh.rawTransform = {
            translation: mesh.position.clone(), rotation: mesh.rotation.clone(), scale: mesh.scale.clone()
        };
        main.addObject(mesh, mesh.rawTransform);
        main.initHistory(true);
    });
    await page.waitForFunction(() => main.history.actualState > 0);
    await setView(page, [170, 140, 230], 'perspective');
    await page.mouse.click(...await screenPoint(page));
    await page.waitForFunction(() => main.selectedObjects.includes(main.sceneObjects[0]));
    const original = await page.evaluate(modelState);

    await t.test('six face destinations with both projections and multiple camera poses and zoom levels', async () => {
        const [w, h] = await page.evaluate(() => [main.gridSize.w / 2 + 100, main.gridSize.h / 2 + 100]);
        const faces = [
            ['center-center-front', [170, 130, 270], [-85, -100, 145], [0, 0, h]],
            ['center-center-back', [170, 130, -270], [-85, -100, -145], [0, 0, -h]],
            ['right-center-center', [270, 130, 170], [145, -100, -85], [w, 0, 0.01]],
            ['left-center-center', [-270, 130, 170], [-145, -100, -85], [-w, 0, 0.01]],
            ['center-top-center', [130, 270, 170], [-100, 145, -85], [0, 200, 0.01]],
            ['center-bottom-center', [130, -270, 170], [-100, -145, -85], [0, -200, 0.01]]
        ];
        await page.evaluate(() => {
            window.cubeTweenStarts = 0;
            const add = TWEEN.add;
            TWEEN.add = function(tween) {
                window.cubeTweenStarts++;
                return add.call(this, tween);
            };
        });
        for (const [projection, pose, wheel] of [['perspective', 1, -120], ['orthographic', 2, 120]]) {
            await setView(page, faces[0][pose], projection);
            const beforeZoom = await page.evaluate(cameraState);
            await page.mouse.move(...scenePoint);
            await page.mouse.wheel(0, wheel);
            await page.waitForFunction(previous => main.camera.zoom !== previous, beforeZoom.zoom);
            for (const face of faces) {
                const [name, , , destination] = face;
                const results = [];
                for (const doubleClick of [false, true]) {
                    await setView(page, face[pose], projection);
                    const before = await page.evaluate(cameraState);
                    await page.evaluate(() => { window.cubeTweenStarts = 0; });
                    const point = await screenPoint(page, name);
                    if (doubleClick) await page.mouse.dblclick(...point, {delay: 80});
                    else await page.mouse.click(...point);
                    assert.equal(await page.evaluate(() => window.cubeTweenStarts), 1, name);
                    await settle(page);
                    const after = await page.evaluate(cameraState);
                    near(after.position, destination);
                    near(after.target, before.target);
                    assert.equal(after.zoom, before.zoom);
                    assert.equal(after.projection, projection);
                    assert.equal(after.matrix[11], projection === 'perspective' ? -1 : 0);
                    results.push(after);
                }
                near(results[0].rotation, results[1].rotation);
                near(results[0].matrix, results[1].matrix);
                await page.mouse.dblclick(...await screenPoint(page, name), {delay: 60});
                await settle(page);
                assert.equal(await page.evaluate(() => window.cubeTweenStarts), 1);
                near((await page.evaluate(cameraState)).position, destination);
            }
        }

        await setView(page, faces[0][1], 'perspective');
        await page.mouse.click(...await screenPoint(page, faces[0][0]));
        await page.mouse.click(...await screenPoint(page, faces[2][0]));
        await settle(page);
        near((await page.evaluate(cameraState)).position, faces[2][3]);

        for (const [name, destination] of [
            ['right-center-front', [w, 0, h]], ['right-top-front', [w, 200, h]]
        ]) {
            await setView(page, faces[0][1], 'perspective');
            await page.mouse.click(...await screenPoint(page, name));
            await settle(page);
            near((await page.evaluate(cameraState)).position, destination);
        }
        assert.deepEqual(await page.evaluate(modelState), original);
    });

    await t.test('mouse rotation, pan, wheel and selection', async () => {
        const cubePoint = await page.locator('#cube-helper canvas').evaluate(canvas => {
            const box = canvas.getBoundingClientRect();
            return [box.x + box.width * 0.45, box.y + box.height * 0.45];
        });
        for (const point of [cubePoint, scenePoint]) {
            await setView(page, [170, 140, 230], 'perspective');
            const before = await page.evaluate(cameraState);
            await drag(page, point, 'left');
            const after = await page.evaluate(cameraState);
            assert.notDeepEqual(after.rotation, before.rotation);
            near(after.target, before.target);
        }
        await setView(page, [170, 140, 230], 'perspective');
        await holdTurn(page, true);
        await page.mouse.click(...await screenPoint(page, 'center-center-front'));
        assert.equal((await page.evaluate(cameraState)).moving, true);
        await drag(page, cubePoint, 'left');
        await holdTurn(page, false);
        await settle(page);
        const interrupted = await page.evaluate(cameraState);
        assert.ok(Math.hypot(interrupted.position[0], interrupted.position[1]) > 1);

        // The turn ends with the button already pressed: the drag that follows must still be drawn.
        for (const point of [cubePoint, scenePoint]) {
            await setView(page, [170, 140, 230], 'perspective');
            await holdTurn(page, true);
            await page.mouse.click(...await screenPoint(page, 'center-center-front'));
            await page.mouse.move(...point);
            await page.mouse.down();
            await holdTurn(page, false);
            await settle(page);
            const turned = await page.evaluate(cameraState);
            await page.mouse.move(point[0] + 35, point[1] + 25, {steps: 5});
            const [drawn, redrawn] = await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => {
                const drawn = main.camera.quaternion.toArray();
                main.render();
                resolve([drawn, main.camera.quaternion.toArray()]);
            })));
            assert.notDeepEqual(drawn, turned.rotation);
            near(drawn, redrawn);
            await page.mouse.up();
            assert.equal(await page.evaluate(() => main.animationframe), undefined);
        }

        const beforePan = await page.evaluate(cameraState);
        await drag(page, scenePoint, 'right');
        const afterPan = await page.evaluate(cameraState);
        assert.notDeepEqual(afterPan.target, beforePan.target);
        near(afterPan.rotation, beforePan.rotation);
        await setView(page, [170, 140, 230], 'perspective');
        await page.mouse.click(...await screenPoint(page));
        await page.waitForFunction(() => main.selectedObjects.includes(main.sceneObjects[0]));
        // History is written shortly after a gesture: give an unwanted step the time to appear.
        await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 20)));
        assert.deepEqual(await page.evaluate(modelState), original);
    });

    await t.test('touch rotation, pinch zoom and three-finger pan', async () => {
        const touch = await boot(browser, true);
        const cdp = await touch.context().newCDPSession(touch);
        async function gesture(start, end) {
            for (const [type, points] of [['touchStart', start], ['touchMove', end], ['touchEnd', []]]) {
                await cdp.send('Input.dispatchTouchEvent', {
                    type, touchPoints: points.map(([x, y], id) => ({x, y, id}))
                });
            }
        }
        await setView(touch, [170, 140, 230], 'perspective');
        const before = await touch.evaluate(cameraState);
        await gesture([[680, 550]], [[725, 580]]);
        const rotated = await touch.evaluate(cameraState);
        assert.notDeepEqual(rotated.rotation, before.rotation);
        near(rotated.target, before.target);
        await gesture([[640, 550], [740, 550]], [[600, 550], [780, 550]]);
        const zoomed = await touch.evaluate(cameraState);
        assert.notEqual(zoomed.zoom, rotated.zoom);
        await gesture([[620, 550], [680, 550], [740, 550]], [[665, 580], [725, 580], [785, 580]]);
        assert.notDeepEqual((await touch.evaluate(cameraState)).target, zoomed.target);
    });
});
