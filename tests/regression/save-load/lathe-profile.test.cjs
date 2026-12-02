'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../../..');
const THREE = require(path.join(root, 'lib/threejs/three.js'));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const context = vm.createContext({THREE, window: {THREE}, console,
    simplify: require(path.join(root, 'lib/simplify.js'))});
vm.runInContext(read('js/helpers/booleans/boolean-engine.js'), context);
const controller = read('js/lathe-controllers.js');
vm.runInContext(controller.slice(controller.indexOf('var LATHE_DEFAULT_SEGMENTS')), context);

function buildBoth(points, segments, solidFill, smoothness = 0) {
    const source = points.map(([x, y]) => ({x, y}));
    const original = JSON.stringify(source);
    const build = profile => context.LatheDrawing.create([profile], segments, smoothness, 1, solidFill);
    const first = build(source);
    const second = build(source.slice().reverse());
    assert.equal(JSON.stringify(source), original);
    assert.deepEqual(second.vertices, first.vertices);
    assert.deepEqual(second.faces, first.faces);
    first.computeBoundingBox();
    second.computeBoundingBox();
    assert.deepEqual(second.boundingBox, first.boundingBox);
    return first;
}

function verifyMesh(mesh) {
    assert.equal(mesh.type, 'LatheGeometry');
    const utils = THREE.BooleanGeometryUtils;
    assert.equal(utils.validateBooleanResultGeometry(mesh).ok, true);
    const incidence = utils.inspectBoundaryIncidence(mesh);
    assert.equal(incidence.ok, true, incidence.reason);
    const triangles = new Set();
    let volume = 0;
    for (const face of mesh.faces) {
        const indices = [face.a, face.b, face.c];
        const key = indices.slice().sort((a, b) => a - b).join(',');
        assert.ok(!triangles.has(key), 'duplicate triangle');
        triangles.add(key);
        const [a, b, c] = indices.map(index => mesh.vertices[index]);
        assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).normalize().dot(face.normal) > 0.999999);
        volume += a.dot(b.clone().cross(c)) / 6;
    }
    assert.ok(volume > 0, 'outward winding and positive volume');
    return volume;
}

test('radial cylinder ends generate the expected solid from either stroke direction', () => {
    for (const [radius, height, segments] of [[20, 40, 24], [8, 17, 12], [31, 73, 36]]) {
        for (const endpoint of [0, 0.1, 0.2]) {
            for (const solidFill of [true, false]) {
                const mesh = buildBoth([
                    [endpoint / 10, 1], [radius / 10, 1],
                    [radius / 10, 1 + height / 10], [endpoint / 10, 1 + height / 10]
                ], segments, solidFill, 0.1);
                // Solid fill intentionally caps both ends at radius zero, even
                // when the drawn end points have a small positive radius.
                const inner = solidFill ? 0 : radius - 1;
                const expectedVolume = segments / 2 * Math.sin(2 * Math.PI / segments) *
                    (radius ** 2 - inner ** 2) * height;
                assert.ok(Math.abs(verifyMesh(mesh) - expectedVolume) / expectedVolume < 1e-6);
                // Each annular strip contributes two triangles per sector.
                // A cap reaching the axis contributes just one per sector.
                const facesPerSector = solidFill ? (endpoint === 0 ? 4 : 8) : (endpoint <= 0.1 ? 12 : 16);
                assert.equal(mesh.faces.length, segments * facesPerSector);
                const {min, max} = mesh.boundingBox;
                const axisHeights = mesh.vertices
                    .filter(vertex => Math.hypot(vertex.x, vertex.z) < 1e-7)
                    .map(vertex => vertex.y).sort((a, b) => a - b);
                assert.deepEqual(axisHeights, solidFill ? [min.y, max.y] : []);
                const dimensions = max.clone().sub(min);
                assert.ok(Math.abs(dimensions.x - 2 * radius) < 1e-6);
                assert.ok(Math.abs(dimensions.y - height) < 1e-6);
                assert.ok(Math.abs(dimensions.z - 2 * radius) < 1e-6);
                const caps = mesh.faces.filter(face => Math.abs(face.normal.y) > 0.999999);
                assert.ok(caps.some(face => face.normal.y > 0 && mesh.vertices[face.a].y === max.y));
                assert.ok(caps.some(face => face.normal.y < 0 && mesh.vertices[face.a].y === min.y));
                assert.ok(mesh.faces.some(face => Math.abs(face.normal.y) < 1e-6));
            }
        }
    }
});

const profiles = {
    cylinder: [[2, 1], [2, 5]],
    vase: [[1.5, 1], [2.7, 2], [2.3, 3.3], [1.7, 4.5], [2, 5]],
    bottle: [[2, 1], [2, 4], [0.8, 4], [0.8, 6]],
    goblet: [[2, 1], [2, 1.2], [0.5, 1.2], [0.5, 3], [2, 4], [2, 5]],
    concave: [[2.5, 1], [1.2, 2], [1, 3], [2.4, 4]],
    wall: [[2, 1], [2.2, 2.5], [2.6, 4], [3, 5]],
    shelves: [[2, 1], [2, 3], [1.8, 3], [1.5, 3], [1, 3], [1, 5]],
    nearAxisSlope: [[0.02, 1], [2, 1.25], [2, 4.75], [0.02, 5]]
};
for (const [name, points] of Object.entries(profiles)) {
    test(`reversing a ${name} preserves the drawn contour`, () => {
        for (const solidFill of [true, false]) {
            const mesh = buildBoth(points, 24, solidFill);
            verifyMesh(mesh);
            const expected = points.slice().reverse().map(([radius, height]) => [
                name === 'cylinder' ? 20.1 : Math.max(solidFill ? 0 : 0.1, radius * 10), -height * 10
            ]);
            const outer = mesh.parameters.points.slice(solidFill ? 1 : 0, expected.length + (solidFill ? 1 : 0));
            assert.deepEqual(Array.from(outer, point => point.toArray()), expected);
        }
    });
}

test('a backtracking stroke retains the legacy height ordering', () => {
    const profile = [[2, 1], [2, 2.5], [3, 3], [4, 2.75], [5, 4], [4, 5]];
    const heightOrdered = profile.slice().sort((a, b) => a[1] - b[1]);
    for (const solidFill of [true, false]) {
        const mesh = buildBoth(profile, 24, solidFill);
        const legacy = buildBoth(heightOrdered, 24, solidFill);
        verifyMesh(mesh);
        assert.deepEqual(mesh.vertices, legacy.vertices);
        assert.deepEqual(mesh.faces, legacy.faces);
    }
});

test('a small rise at the end of a shelf is preserved', () => {
    const raised = profiles.shelves.map(([radius, height]) => [radius, height]);
    raised[4][1] += 0.02;
    for (const solidFill of [true, false]) {
        const original = buildBoth(profiles.shelves, 24, solidFill);
        const changed = buildBoth(raised, 24, solidFill);
        assert.notDeepEqual(changed.vertices, original.vertices);
        assert.ok(Math.abs(verifyMesh(changed) - verifyMesh(original)) > 1);
    }
});
