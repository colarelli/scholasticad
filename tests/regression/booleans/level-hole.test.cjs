'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {before, test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const THREE = require('../../../lib/threejs/three.js');
const quiet = {log() {}, warn() {}, error() {}};

// Runs a script of the app with the names it expects around it.
const load = (file, names) => new Function(...Object.keys(names), fs.readFileSync(path.join(root, file), 'utf8'))(...Object.values(names));
load('js/helpers/BooledGeometry.js', {THREE});

// The engine of the app and its worker, on the kernel the app ships.
let engine;
before(async () => {
    const {default: factory} = await import(pathToFileURL(path.join(root, 'lib/manifold/manifold.js')));
    const kernel = await factory({locateFile: name => path.join(root, 'lib/manifold', name)});
    kernel.setup();
    class Worker {
        constructor() {
            this.scope = {Manifold: kernel, location: {search: ''}};
            const names = {
                self: this.scope, console: quiet, postMessage: data => setImmediate(() => this.onmessage({data})),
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
    engine = THREE.BooleanBackends.manifold({});
});

const solid = (geometry, ...at) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({side: THREE.DoubleSide}));
    mesh.position.set(...at);
    mesh.updateMatrixWorld(true);
    return mesh;
};

test('a hole standing on the workplane leaves no film in a solid that was turned', async () => {
    // A turn leaves the corners of the bottom a few 1e-15 above or below zero: here in every way.
    for (let corners = 0; corners < 16; corners++) {
        const geometry = new THREE.BoxGeometry(60, 20, 40).translate(0, 10, 0);
        geometry.vertices.filter(({y}) => y < 1).forEach((point, index) => { point.y = corners >> index & 1 ? 3.6e-15 : -3.6e-15; });
        // A floor thinner than a hundredth is opened on purpose, as in a solid that was never turned. A thicker one stays.
        for (const [gap, floor] of [[0, []], [0.001, []], [0.02, [0, 0.02]]]) {
            const {geometry: result} = await engine.run('subtract', solid(geometry, 0, 0, 0), solid(new THREE.CylinderGeometry(4, 4, 120, 32), 5, 60 + gap, 3), {});
            const up = new THREE.Raycaster(new THREE.Vector3(5.3, -5, 3.2), new THREE.Vector3(0, 1, 0));
            assert.deepEqual(up.intersectObject(solid(result, 0, 0, 0)).map(({point}) => Math.abs(+point.y.toFixed(5))), floor, `corners ${corners}, gap ${gap}`);
        }
    }
});

test('two holes side by side dig together even if one of them was turned', async () => {
    const cube = (...at) => solid(new THREE.BoxGeometry(20, 20, 20), ...at);
    // Their common side lies on x = 0, where a turn of 90° leaves a few 1e-16. Elsewhere a Float32 loses them.
    for (const drop of [0, 2, 5]) for (const slide of [0, 1, 5]) {
        const still = cube(-10, 20, 0), turned = cube(10, 20 - drop, slide);
        turned.rotation.y = Math.PI / 2;
        turned.updateMatrixWorld(true);
        const {geometry: holes} = await engine.run('union', still, turned, {});
        const {geometry: {vertices, faces}} = await engine.run('subtract', solid(new THREE.BoxGeometry(60, 20, 60), 0, 10, 0), solid(holes, 0, 0, 0), {});
        const volume = faces.reduce((sum, {a, b, c}) => sum + vertices[a].dot(vertices[b].clone().cross(vertices[c])) / 6, 0);
        assert.equal(Math.round(volume), 72000 - 400 * (20 + drop), `drop ${drop}, slide ${slide}`);
    }
});
