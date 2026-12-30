'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {before, describe, test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const THREE = require('../../../lib/threejs/three.js');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const quiet = {log() {}, warn() {}, error() {}};

// Runs a script of the app with the names it expects around it.
const load = (file, names) => new Function(...Object.keys(names), read(file))(...Object.values(names));
load('js/helpers/BooledGeometry.js', {THREE});

// The engine of the app and its worker, on the kernel the app ships.
async function engine() {
    const {default: factory} = await import(pathToFileURL(path.join(root, 'lib/manifold/manifold.js')));
    const kernel = await factory({locateFile: name => path.join(root, 'lib/manifold', name)});
    kernel.setup();
    class Worker {
        constructor() {
            this.scope = {Manifold: kernel, location: {search: ''}};
            const names = {
                self: this.scope, console: quiet,
                postMessage: data => setImmediate(() => this.onmessage({data})),
                importScripts: file => load(path.join('js/workers', file.split('?')[0]), names)
            };
            load('js/workers/manifold-boolean-worker.js', names);
        }
        postMessage(data) { setImmediate(() => this.scope.onmessage({data})); }
        terminate() {}
    }
    const window = {THREE, Worker, setTimeout, clearTimeout, console: quiet};
    for (const file of ['boolean-engine', 'boolean-design-tolerance', 'manifold-engine']) {
        load(`js/helpers/booleans/${file}.js`, {window, self: window, THREE, Worker, console: quiet});
    }
    const backend = THREE.BooleanBackends.manifold({});
    return (...operation) => backend.run(...operation);
}

// The panel of Dividi without the page around it. It cuts at the given degrees and distance from the centre.
function panel(geometry, runBooleanPair) {
    let controller;
    load('js/split-controllers.js', {
        sugarcadApp: {controller: (name, body) => { controller = body; }},
        ScholastiCADI18n: {t: key => key, onLocaleChanged: () => () => {}},
        THREE, _: {extend: Object.assign}, $: () => ({on() {}, off() {}}), document: {}, console: quiet
    });
    const scope = {
        $parent: {
            runBooleanPair,
            cloneGeometry: source => Object.assign(source.clone(), {type: source.type}),
            safeCloneGeometry: source => source.clone()
        },
        $evalAsync: action => action(), $watch() {}, $on() {}
    };
    controller(scope, {}, Object.assign((...timer) => setTimeout(...timer), {cancel: clearTimeout}));
    Object.assign(scope, {
        scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: {render: scene => scene.updateMatrixWorld()},
        selectedObject: new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()), planeHelper: new THREE.Object3D()
    });
    scope.scene.add(scope.selectedObject, scope.planeHelper);
    return async (x, y, z, offset) => {
        scope.planeRotation = {x, y, z};
        scope.planeOffset.value = offset;
        scope.updatePlane();
        scope.selectSplitType('plane');
        while (scope.showPreviewLoader()) await new Promise(resolve => setTimeout(resolve, 5));
        const cache = scope.previewGeometryCache;
        return {confirm: scope.canConfirm(), status: scope.statusMessage, parts: cache ? [cache.partA, cache.partB] : []};
    };
}

// Sides that do not join exactly two faces, turned the same way. Measured here, not with the check of the app.
function openSides({vertices, faces}) {
    const sides = new Map(), name = index => vertices[index].toArray().join();
    for (const {a, b, c} of faces) for (const [from, to] of [[a, b], [b, c], [c, a]].map(side => side.map(name))) {
        const key = from < to ? `${from} ${to}` : `${to} ${from}`, side = sides.get(key) || [0, 0];
        side[from < to ? 0 : 1]++;
        sides.set(key, side);
    }
    return [...sides.values()].filter(([one, other]) => one !== 1 || other !== 1).length;
}

const volumeOf = ({vertices, faces}) => faces.reduce((sum, {a, b, c}) =>
    sum + vertices[a].dot(new THREE.Vector3().crossVectors(vertices[b], vertices[c])) / 6, 0);

const flatFaces = ({vertices, faces}) => faces.filter(({a, b, c}) => new THREE.Vector3().crossVectors(
    vertices[b].clone().sub(vertices[a]), vertices[c].clone().sub(vertices[a])).lengthSq() === 0).length;

// A cube with two more vertices on one side. Two flat faces join them to the rest, as the engine can leave them.
function cubeWithFlatFaces() {
    const geometry = new THREE.BoxGeometry(10, 10, 10), {vertices, faces} = geometry, {a, b, c} = faces[0];
    const [quarter, half] = [.25, .5].map(share => vertices.push(vertices[a].clone().lerp(vertices[b], share)) - 1);
    faces.splice(0, 1, ...[[a, quarter, c], [quarter, half, c], [half, b, c], [a, b, half], [a, half, quarter]]
        .map(corners => new THREE.Face3(...corners)));
    return geometry;
}

describe('the parts of Dividi', () => {
    let run;
    before(async () => { run = await engine(); });

    test('flat faces left by the engine do not open them', async () => {
        const left = cubeWithFlatFaces();
        assert.deepEqual([openSides(left), flatFaces(left)], [0, 2]);
        const cut = panel(new THREE.BoxGeometry(10, 10, 10), async () => ({geometry: cubeWithFlatFaces(), meta: {preservedRawTopology: true}}));
        const {confirm, parts} = await cut(0, 0, 0, 0);
        assert.ok(confirm);
        for (const part of parts) {
            assert.deepEqual([openSides(part), flatFaces(part)], [0, 0], 'open sides and flat faces');
            assert.ok(Math.abs(volumeOf(part) - 1000) < 1e-9, `${volumeOf(part)}`);
        }
    });

    test('an open part is refused', async () => {
        const open = new THREE.BoxGeometry(10, 10, 10);
        open.faces.pop();
        const answer = async () => ({geometry: open.clone(), meta: {}});
        const {confirm, status} = await panel(new THREE.BoxGeometry(10, 10, 10), answer)(0, 0, 0, 0);
        assert.deepEqual({confirm, status}, {confirm: false, status: 'split.status.calculationFailure'});
        // Here no other plane can help.
        assert.equal((await panel(open, answer)(0, 0, 0, 0)).status, 'split.status.invalidObject');
    });

    test('a refused cut is tried again, almost in the same place and last with wide cutters', async () => {
        const attempts = async refusal => {
            const tried = [];
            const {confirm, status} = await panel(new THREE.BoxGeometry(10, 10, 10), async (operation, solid, cutter) => {
                tried.push(new THREE.Box3().setFromObject(cutter));
                throw Object.assign(new Error('refused'), refusal);
            })(0, 0, 0, 2);
            assert.deepEqual({confirm, status}, {confirm: false, status: 'split.status.calculationFailure'});
            return tried;
        };
        const tried = await attempts({code: 'BOOLEAN_RESULT_INVALID'});
        assert.deepEqual(tried.map(({min}) => Math.round(min.z * 1e6) / 1e6), [2, 2.001, 1.999, 2, 2]);
        const widths = tried.map(({min, max}) => max.x - min.x);
        assert.ok(widths[0] > 10 && widths[0] < 13, `just larger than the solid: ${widths[0]}`);
        // The only cutters up to 2.7.0: what they cut then, they still cut.
        assert.equal(widths[4], 400);
        // The check can also be unable to tell. When it runs out of time, trying again would only take longer.
        const code = 'BOOLEAN_RESULT_VALIDATION_FAILED';
        assert.equal((await attempts({code, details: {ambiguousPairs: 6}})).length, 5);
        assert.equal((await attempts({code, details: {reason: 'RESOURCE_BUDGET'}})).length, 1);
    });

    test('a plane on an outer face leaves no invisible film', async () => {
        for (const [thickness, status] of [[.001, 'noIntersectionGuidance'], [.05, 'previewReady']]) {
            const {status: shown} = await panel(new THREE.BoxGeometry(10, 10, 10), async (operation, source, {position}) => ({
                geometry: new THREE.BoxGeometry(thickness, 10, 10).translate(position.x, 0, 0)
            }))(0, 90, 0, 5);
            assert.equal(shown, 'split.status.' + status, thickness + ' mm');
        }
    });

    test('a solid that crosses itself is not blamed on the plane', async () => {
        const crossed = new THREE.BoxGeometry(10, 10, 10);
        crossed.merge(new THREE.BoxGeometry(10, 10, 10).translate(4, 3, 2));
        assert.equal(openSides(crossed), 0);
        let calls = 0;
        const {confirm, status} = await panel(crossed, (...operation) => { calls++; return run(...operation); })(0, 90, 0, 0);
        assert.deepEqual({confirm, status, calls}, {confirm: false, status: 'split.status.invalidObject', calls: 2});
    });

    test('a plane through the middle of a hole is accepted, and each part can be cut again', async () => {
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(2.875, 2.875, 7.9, 16));
        hole.position.set(-6.6, -3.7, -10.2);
        hole.rotation.set(-1.5, .3, 0);
        const {geometry: solid} = await run('subtract', new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 34.4, 20)), hole, {autoRepair: true});
        let pieces = [solid];
        const middle = solid.boundingBox.getCenter(new THREE.Vector3());
        for (const plane of [[-90, 0, 0, -3.7 - middle.y], [0, 90, 0, 0], [-57, 17, 0, .4]]) {
            const cuts = await Promise.all(pieces.map(piece => panel(piece, run)(...plane)));
            assert.ok(cuts.every(({confirm}) => confirm), `${plane}: ${cuts.map(({status}) => status)}`);
            pieces = cuts.flatMap(({parts}) => parts);
            assert.equal(pieces.reduce((sum, piece) => sum + openSides(piece), 0), 0, `${plane}: open sides`);
        }
        const total = pieces.reduce((sum, piece) => sum + volumeOf(piece), 0);
        assert.ok(Math.abs(total / volumeOf(solid) - 1) < 1e-5, `${total} instead of ${volumeOf(solid)}`);
    });

    test('a text made of overlapping strokes is cut where it stands', async () => {
        const font = new THREE.Font(JSON.parse(read('fonts/modeler/notosansarabic/NotoSansArabic_Regular.json')));
        const text = new THREE.TextGeometry('نص', {font, size: 10, height: 3, curveSegments: 3, bevelEnabled: false});
        const {confirm, status, parts} = await panel(text, run)(0, 90, 0, 1);
        assert.ok(confirm, status);
        assert.deepEqual(parts.map(openSides), [0, 0]);
        text.computeBoundingBox();
        const box = new THREE.Box3().setFromPoints(parts.flatMap(({vertices}) => vertices));
        for (const corner of ['min', 'max']) {
            assert.ok(box[corner].distanceTo(text.boundingBox[corner]) < 1e-3, `${corner}: ${box[corner].toArray()} instead of ${text.boundingBox[corner].toArray()}`);
        }
    });
});
