'use strict';

const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const vm = require('node:vm');
const {after, before, describe, test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const THREE = require('../../../lib/threejs/three.js');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const quiet = {log() {}, warn() {}, error() {}};
const imported = [];

// The words the app proposes, the fonts with overlapping strokes and their bold weights.
const texts = [
    ['Arabic', 'notosansarabic/NotoSansArabic_Regular', 'نص'],
    ['Arabic bold', 'notosansarabic/NotoSansArabic_Bold', 'مرحبا بالعالم'],
    ['Bengali', 'notoserifbengali/NotoSerifBengali_Regular', 'টেক্সট'],
    ['Bengali bold', 'notoserifbengali/NotoSerifBengali_Bold', 'টেক্সট'],
    ['Bengali sans', 'notosansbengali/NotoSansBengali_Regular', 'বাংলা'],
    ['CAD Bengali Serif', 'cadbengali/cadbengali-regular', 'না'],
    ['Chinese', 'notosanssimpchinese/NotoSansSC_Regular', '文本'],
    ['Chinese bold', 'notosanssimpchinese/NotoSansSC_Bold', '文本'],
    // Accepted before, with the crossings counted twice.
    ['Chinese crossings', 'notosanssimpchinese/NotoSansSC_Regular', '中国'],
    ['CAD Script', 'cadscript/cadscript-regular', 'Testo'],
    ['CAD Humanist', 'roboto/roboto-regular', 'Testo'],
    ['CAD Humanist bold', 'roboto/roboto-bold', 'Testo'],
    ['CAD Humanist, one outline that crosses itself', 'roboto/roboto-regular', '&'],
    // Sound letters whose thinnest triangles are lost while the mesh is prepared.
    ['Helvetiker bold', 'helvetiker/helvetiker-bold', 'Testo']
];
const sound = [
    ['CAD Interface Sans', 'lato/lato-regular', 'Testo'],
    ['CAD Geometric', 'orbitron/orbitron-regular', 'Testo'],
    ['CAD Bengali Serif, Latin letters', 'cadbengali/cadbengali-regular', 'Testo']
];
const poses = {
    flat: {scale: [1, 1, 1], turn: 0},
    turned: {scale: [1, 1, 1], turn: .7},
    stretched: {scale: [1.7, 1, .6], turn: .7}
};
const size = 10, height = 3, curveSegments = 3;
const fonts = new Map();

function fontOf(file) {
    if (!fonts.has(file)) fonts.set(file, new THREE.Font(JSON.parse(read(`fonts/modeler/${file}.json`))));
    return fonts.get(file);
}

function textMesh(file, text, {scale, turn} = poses.flat) {
    const geometry = new THREE.TextGeometry(text, {font: fontOf(file), size, height, curveSegments, bevelEnabled: false});
    geometry.applyMatrix(new THREE.Matrix4().makeRotationX(Math.PI * 1.5));
    geometry.center();
    const mesh = new THREE.Mesh(geometry);
    mesh.scale.set(...scale);
    mesh.rotation.y = turn;
    mesh.position.y = 5;
    return mesh;
}

// The area a reader sees, overlaps counted once. It is measured on the outlines of the font by horizontal
// bands, so that it does not depend on the kernel.
function writtenArea(file, text) {
    const edges = fontOf(file).generateShapes(text, size).flatMap(shape => {
        const {shape: outline, holes} = shape.extractPoints(curveSegments);
        const turned = (ring, clockwise) => THREE.ShapeUtils.isClockWise(ring) === clockwise ? ring : ring.slice().reverse();
        return [turned(outline, false), ...holes.map(hole => turned(hole, true))];
    }).flatMap(ring => ring.map((from, index) => [from, ring[(index + 1) % ring.length]]))
        .filter(([from, to]) => from.y !== to.y)
        .map(([from, to]) => from.y < to.y ? {low: from, high: to, turn: -1} : {low: to, high: from, turn: 1});
    const at = ({low, high}, y) => low.x + (high.x - low.x) * (y - low.y) / (high.y - low.y);
    const levels = new Set(edges.flatMap(({low, high}) => [low.y, high.y]));
    edges.forEach((edge, index) => edges.slice(index + 1).forEach(other => {
        const low = Math.max(edge.low.y, other.low.y), high = Math.min(edge.high.y, other.high.y);
        if (low >= high) return;
        const below = at(edge, low) - at(other, low), above = at(edge, high) - at(other, high);
        if (below * above < 0) levels.add(low + (high - low) * below / (below - above));
    }));
    const sorted = [...levels].sort((a, b) => a - b);
    let area = 0;
    sorted.slice(1).forEach((high, index) => {
        const middle = (sorted[index] + high) / 2;
        let turns = 0, start;
        for (const [x, turn] of edges.filter(({low, high}) => low.y < middle && high.y > middle)
            .map(edge => [at(edge, middle), edge.turn]).sort((a, b) => a[0] - b[0])) {
            if (turns <= 0 && turns + turn > 0) start = x;
            if (turns > 0 && turns + turn <= 0) area += (x - start) * (high - sorted[index]);
            turns += turn;
        }
    });
    return area;
}

const volumeOf = ({vertices, faces}) => faces.reduce((sum, {a, b, c}) =>
    sum + vertices[a].dot(new THREE.Vector3().crossVectors(vertices[b], vertices[c])) / 6, 0);

function near(actual, expected, what) {
    assert.ok(Math.abs(actual - expected) < expected * 2e-4, `${what}: ${actual} instead of ${expected}`);
}

// The engine of the app and its worker, on the kernel the app ships.
async function engine({crashes = 0} = {}) {
    const {default: factory} = await import(pathToFileURL(path.join(root, 'lib/manifold/manifold.js')));
    const kernel = await factory({locateFile: name => path.join(root, 'lib/manifold', name)});
    kernel.setup();
    class Worker {
        constructor() {
            const scope = {
                Manifold: kernel, Float32Array, Uint32Array, performance, console: quiet, location: {search: '?v=test'},
                postMessage: data => setImmediate(() => this.onmessage({data})),
                importScripts: file => {
                    imported.push(file);
                    vm.runInContext(read(path.join('js/workers', file.split('?')[0])), context);
                }
            };
            scope.self = scope;
            const context = vm.createContext(scope);
            vm.runInContext(read('js/workers/manifold-boolean-worker.js'), context);
            this.scope = scope;
        }
        postMessage(data) {
            // A crashed worker reports it once and never answers again.
            if (this.crashed) return;
            this.crashed = crashes-- > 0;
            setImmediate(() => this.crashed ? this.onerror({message: 'crash'}) : this.scope.onmessage({data}));
        }
        terminate() {}
    }
    const window = {THREE, Worker, Float32Array, Uint32Array, performance, setTimeout, clearTimeout, console: quiet};
    window.window = window;
    const context = vm.createContext(window);
    for (const file of ['boolean-engine', 'boolean-design-tolerance', 'manifold-engine']) {
        vm.runInContext(read(`js/helpers/booleans/${file}.js`), context);
    }
    const backend = THREE.BooleanBackends.manifold({});
    return (operation, solid, text) => backend.run(operation, solid, text, {useWorldMatrix: true, autoRepair: true});
}

describe('texts and the Boolean engine', () => {
    let run;
    before(async () => { run = await engine(); });

    for (const [name, file, text] of texts) test(`${name}: joined and engraved without losing material`, async () => {
        const area = writtenArea(file, text);
        for (const [pose, {scale, turn}] of Object.entries(poses)) {
            const mesh = textMesh(file, text, {scale, turn}), before = JSON.stringify(mesh.geometry.vertices);
            const plate = new THREE.Mesh(new THREE.BoxGeometry(200, 10, 200));
            const half = area * scale[0] * scale[2] * height / 2;
            for (const operation of ['union', 'subtract']) {
                const {geometry} = await run(operation, plate, mesh);
                const incidence = THREE.BooleanGeometryUtils.inspectBoundaryIncidence(geometry);
                assert.ok(incidence.ok && THREE.BooleanGeometryUtils.validateBooleanResultGeometry(geometry).ok, `${pose} ${operation} is a closed solid`);
                near(Math.abs(volumeOf(geometry) - 400000), half, `${pose} ${operation}`);
            }
            assert.equal(JSON.stringify(mesh.geometry.vertices), before, 'the text itself does not change');
        }
    });

    test('tilted and stretched together, a text keeps its volume', async () => {
        for (const [name, file, text] of texts) {
            const mesh = textMesh(file, text);
            mesh.position.set(0, 0, 0);
            mesh.scale.set(1.3, 1, 1.1);
            mesh.rotation.set(.5, .4, .3);
            const {geometry} = await run('subtract', new THREE.Mesh(new THREE.BoxGeometry(200, 200, 200)), mesh);
            near(8e6 - volumeOf(geometry), writtenArea(file, text) * 1.3 * 1.1 * height, name);
        }
    });

    test('two texts join each other', async () => {
        const [, file, text] = texts[0], first = textMesh(file, text), second = textMesh(file, text);
        second.position.y += 1;
        const {geometry} = await run('union', first, second);
        near(volumeOf(geometry), writtenArea(file, text) * (height + 1), 'overlapping copies');
    });

    test('sound letters enter as they are', async () => {
        for (const [name, file, text] of sound) for (const operation of ['union', 'subtract']) {
            const plate = new THREE.Mesh(new THREE.BoxGeometry(200, 10, 200)), mesh = textMesh(file, text);
            const {geometry, meta} = await run(operation, plate, mesh);
            assert.ok(!meta.redrawnTexts, name);
            near(Math.abs(volumeOf(geometry) - 400000), writtenArea(file, text) * height / 2, name);
        }
    });

    test('a worker that crashes on the text does not leave the operation waiting', {timeout: 10_000}, async () => {
        const [, file, text] = sound[0], join = await engine({crashes: 1});
        const {geometry} = await join('union', new THREE.Mesh(new THREE.BoxGeometry(200, 10, 200)), textMesh(file, text));
        near(volumeOf(geometry) - 400000, writtenArea(file, text) * height / 2, text);
    });

    test('the parts of the worker follow its version', () => {
        assert.ok(imported.length && imported.every(file => file.endsWith('?v=test')), imported.join());
    });
});

describe('texts in the app', () => {
    const host = 'http://127.0.0.1';
    let browser, html;
    before(async () => {
        const {chromium} = require(require.resolve('@playwright/test', {
            paths: [root, path.resolve(root, '../scholasticad-engineering')]
        }));
        html = execFileSync(process.env.SCHAD_PHP || 'C:/xampp/php/php.exe', ['index.php'], {cwd: root, maxBuffer: 5e6});
        browser = await chromium.launch({channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader']});
    });
    after(() => browser?.close());

    async function boot() {
        const page = await browser.newPage({viewport: {width: 1366, height: 768}, locale: 'it-IT'});
        page.setDefaultTimeout(20_000);
        page.workerUrls = [];
        page.on('dialog', dialog => dialog.accept());
        page.on('worker', worker => page.workerUrls.push(worker.url()));
        await page.route('**/*', route => {
            const url = new URL(route.request().url());
            if (url.origin !== host) return route.abort();
            if (url.pathname === '/index.php') return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
            const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
            const found = file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile();
            return route.fulfill(found ? {path: file} : {status: 404});
        });
        await page.goto(host + '/index.php');
        await page.waitForFunction(() => {
            window.main = window.angular?.element(document.getElementById('main')).scope();
            return !!main?.renderer?.domElement?.clientWidth && main.history.states.length &&
                !document.querySelector('.total')?.classList.contains('hided') && main.loadedFonts?.['lato-regular'];
        });
        await page.evaluate(() => {
            window.select = (...meshes) => {
                main.deselectAll();
                main.selectedObjects = meshes;
                main.selectObjects();
            };
            window.volume = ({geometry}) => geometry.faces.reduce((sum, {a, b, c}) => sum + geometry.vertices[a].dot(
                new THREE.Vector3().crossVectors(geometry.vertices[b], geometry.vertices[c])) / 6, 0);
            // The parts of a union stay in the list of the scene, inside their result.
            window.solids = () => main.sceneObjects.filter(({parent}) => parent === main.scene || parent === main.selectionGroup);
            window.describe = () => solids().map(mesh => ({
                type: mesh.geometry.type, volume: Math.round(volume(mesh) * 100) / 100, hole: !!mesh.hole,
                text: mesh.geometry.textParams && {
                    text: mesh.geometry.textParams.text, font: mesh.geometry.textParams.font, size: mesh.geometry.textParams.size
                },
                vertices: mesh.geometry.type === 'TextGeometry' && mesh.geometry.vertices.map(vertex =>
                    vertex.clone().applyMatrix4(mesh.matrixWorld).toArray().map(value => Math.round(value * 1e4) / 1e4 || 0))
            })).sort((a, b) => a.type.localeCompare(b.type));
        });
        return page;
    }

    // The buttons of the app: a cube, a text through its top, then Unione.
    async function combine(page, command, hole) {
        await page.evaluate(command => {
            const cube = main.addCube();
            cube.name = 'cube';
            cube.position.set(0, 10, 0);
            main[command]();
        }, command);
        await page.waitForFunction(() => main.sceneObjects.some(mesh => mesh.geometry.type === 'TextGeometry'));
        // Moved through the selection, as the handles do.
        await page.evaluate(hole => main.$apply(() => {
            const text = main.sceneObjects.find(mesh => mesh.geometry.type === 'TextGeometry');
            text.hole = hole;
            select(text);
            main.selectionGroup.position.set(0, 20, 0);
            main.selectionGroup.updateMatrixWorld(true);
            main.deselectAll();
            // The release of the mouse writes this step.
            main.initHistory(undefined, undefined, {commitImmediately: true});
        }), hole);
        const before = await page.evaluate(() => describe());
        await page.evaluate(() => main.$apply(() => {
            select(...solids());
            main.boolObjects('union');
        }));
        await page.waitForFunction(() => !main.booling);
        await page.evaluate(() => main.$apply(() => main.deselectAll()));
        return before;
    }

    async function reopen(page) {
        const data = await page.evaluate(() => {
            main.deselectAll();
            window.previousHistory = main.history;
            const saved = main.buildSPJData(false);
            main.$apply(() => main.importProject());
            return saved;
        });
        await page.locator('#importInput').setInputFiles({
            name: 'text.spj', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data))
        });
        await page.locator('.modal-dialog [ng-click="upload()"]').click();
        await page.waitForFunction(() => main.history !== previousHistory && main.history.states.length === 1);
    }

    for (const [name, command, text] of [
        ['Arabic', 'addTextArabic', 'نص'], ['Bengali', 'addTextBengaliNoto', 'টেক্সট'], ['Chinese', 'addTextChinese', '文本']
    ]) for (const hole of [false, true]) test(`${name}: ${hole ? 'engraved' : 'joined'}, saved, separated and undone`, {timeout: 120_000}, async () => {
        const page = await boot();
        try {
            const before = await combine(page, command, hole), joined = await page.evaluate(() => describe());
            assert.deepEqual(joined.map(({type}) => type), ['BooledGeometry']);
            assert.ok(hole ? joined[0].volume < 7990 : joined[0].volume > 8010, `the text changes the cube: ${joined[0].volume}`);
            assert.ok(page.workerUrls.some(url => /manifold-boolean-worker\.js\?unions=\w{12}&v=\w+$/.test(url)), 'the worker follows the release and the content of its files');

            await page.evaluate(() => main.recoverHistory('-'));
            await page.waitForFunction(() => solids().length === 2);
            assert.deepEqual(await page.evaluate(() => describe()), before, 'Annulla');
            await page.evaluate(() => main.recoverHistory('+'));
            await page.waitForFunction(() => solids().length === 1);
            assert.deepEqual(await page.evaluate(() => describe()), joined, 'Ripeti');

            await reopen(page);
            assert.deepEqual(await page.evaluate(() => describe()), joined, 'SPJ');
            await page.evaluate(() => main.$apply(() => {
                select(...solids());
                main.unBoolObjects();
                main.deselectAll();
            }));
            const parts = await page.evaluate(() => describe());
            assert.deepEqual(parts, before, 'Separa');
            assert.equal(parts.find(({type}) => type === 'TextGeometry').text.text, text);

            // The separated text can still be written again, resized and given another weight.
            await page.evaluate(() => main.$apply(() => select(solids().find(({geometry}) => geometry.type === 'TextGeometry'))));
            await page.locator('button[data-tool="settings"]').first().click();
            await page.locator('#text-content-v2').fill(text + text);
            await page.locator('#text-size-v2').fill('12');
            await page.locator('#text-size-v2').press('Tab');
            await page.waitForFunction(text => describe().some(part => part.text?.text === text && part.text.size === 12), text + text);
            const font = parts.find(({type}) => type === 'TextGeometry').text.font;
            await page.locator('#text-fontWeight-v2').selectOption('bold');
            await page.waitForFunction(([text, font]) => describe().some(part => part.text?.text === text && part.text.font !== font), [text + text, font]);
        } finally {
            await page.close();
        }
    });

    // Blockly starts the engine from its own worker, whose requests do not pass through the page.
    test('Blockly: texts joined and engraved', {timeout: 60_000}, async () => {
        const scripts = new Set();
        const server = http.createServer((request, response) => {
            if (request.url.includes('.js') && !request.url.includes('.json')) scripts.add(request.url);
            const file = path.join(root, decodeURIComponent(new URL(request.url, host).pathname));
            if (request.url === '/') return response.setHeader('content-type', 'text/html').end('<html></html>');
            if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return response.writeHead(404).end();
            response.setHeader('content-type', file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
            fs.createReadStream(file).pipe(response);
        });
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
        const page = await browser.newPage();
        try {
            await page.goto(`${host}:${server.address().port}/`);
            const node = (tagName, attributes, ...childNodes) => ({nodeType: 1, tagName, attributes, childNodes});
            const field = (name, value) => ({...node('field', {name}), textContent: value});
            const number = (name, value) => node('value', {name}, node('block', {type: 'math_number'}, field('NUM', String(value))));
            for (const [font, file] of [['roboto', 'roboto/roboto-regular'], ['cadscript', 'cadscript/cadscript-regular'], ['lato', 'lato/lato-regular']]) {
                for (const meshFill of ['full', 'hole']) {
                    const letters = node('block', {type: 'shapes_text'}, field('text', 'Testo'), field('font', font), field('font_weight', 'regular'),
                        field('font_style', ' '), field('meshFill', meshFill), number('size', size), number('height', 30),
                        number('roundSize', 0), number('curveSegments', curveSegments));
                    const ast = node('xml', {}, node('block', {type: 'shapes_cube'}, field('meshFill', 'full'),
                        number('width', 80), number('height', 10), number('depth', 80), node('next', {}, letters)));
                    const {status, geometry} = await page.evaluate(ast => new Promise((resolve, reject) => {
                        const worker = new Worker('js/blockly-worker.js?v=release');
                        worker.onmessage = ({data}) => { worker.terminate(); resolve(data); };
                        worker.onerror = ({message}) => reject(new Error(message));
                        worker.postMessage({ast});
                    }), ast);
                    assert.equal(status, 'ok');
                    const solid = new THREE.JSONLoader().parse(geometry.data).geometry;
                    // The text is 30 mm high, centred in a plate of 10 mm: 20 mm stand out.
                    near(Math.abs(volumeOf(solid) - 64000), writtenArea(file, 'Testo') * (meshFill === 'hole' ? 10 : 20), `${font} ${meshFill}`);
                }
            }
            // The library of the kernel keeps its own address.
            const old = [...scripts].filter(url => !url.endsWith('?v=release') && !url.startsWith('/lib/manifold/'));
            assert.ok(scripts.size > 20 && !old.length, `without the version: ${old}`);
        } finally {
            await page.close();
            server.close();
        }
    });
});
