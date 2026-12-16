'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
global.THREE = require('../../../lib/threejs/three.js');
require('../../../js/helpers/LineSolidGeometry.js');
const Line = THREE.LineSolidGeometry;
const recipe = {version: 1, plane: 'XY', a: [3, -2], b: [15, 3], width: 4, height: 7, elevation: -3};
const axis = {X: 0, Y: 2, Z: 1};
const coordinate = (point, name) => point.getComponent(axis[name]);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + ' ≠ ' + b);

function assertClosed(geometry, expectedVolume) {
    assert.equal(geometry.vertices.length, 8);
    assert.equal(geometry.faces.length, 12);
    const incidence = new Map();
    let volume = 0;
    for (const {a, b, c} of geometry.faces) {
        const [p, q, r] = [a, b, c].map(index => geometry.vertices[index]);
        volume += p.dot(q.clone().cross(r)) / 6;
        for (const [first, second] of [[a, b], [b, c], [c, a]]) {
            const key = [Math.min(first, second), Math.max(first, second)].join(',');
            const hits = incidence.get(key) || [];
            hits.push(Math.sign(second - first));
            incidence.set(key, hits);
        }
    }
    assert.ok([...incidence.values()].every(hits => hits.length === 2 && hits[0] + hits[1] === 0));
    near(volume, expectedVolume);
}

for (const plane of ['XY', 'XZ', 'YZ']) {
    for (const oblique of [true, false]) {
        test(plane + (oblique ? ' oblique' : ' axial') + ' segment has a closed positive volume and flat caps', () => {
            const [u, v] = plane;
            const normal = 'XYZ'.replace(u, '').replace(v, '');
            const a = recipe.a;
            const b = oblique ? recipe.b : [-10, -2];
            const geometry = new Line({...recipe, plane, a, b});
            const [du, dv] = b.map((value, i) => (value - a[i]) / 13);
            assertClosed(geometry, 13 * 4 * 7);
            const center = new THREE.Vector3().fromArray(geometry.linePivot);
            const corners = geometry.vertices.map(vertex => {
                const p = vertex.clone().add(center);
                const x = coordinate(p, u) - a[0];
                const y = coordinate(p, v) - a[1];
                const longitudinal = x * du + y * dv;
                const transverse = -x * dv + y * du;
                const depth = coordinate(p, normal);
                near(Math.abs(transverse), 2);
                near(longitudinal, longitudinal < 6 ? 0 : 13);
                near(depth, depth < 0 ? -3 : 4);
                return [Math.round(longitudinal), Math.round(transverse), Math.round(depth)].join(',');
            });
            assert.equal(new Set(corners).size, 8);
            geometry.dispose();
        });
    }
}

test('rejects invalid dimensions, endpoints, and frames', () => {
    for (const override of [{a: recipe.b}, {a: [3, Infinity]}, {plane: 'YX'}, {width: 0}, {height: -1}, {elevation: NaN}]) {
        assert.throws(() => new Line({...recipe, ...override}), RangeError);
    }
    assert.throws(() => new Line(recipe).applyLineFrame(new Array(16).fill(0)), RangeError);
});

test('Shift and grid constraints work independently and keep an off-grid anchor', () => {
    assert.deepEqual(Line.constrain([7.4, 3.6], [1.5, 1.5], 0, true), [7.4, 1.5]);
    assert.deepEqual(Line.constrain([7.4, 3.6], [1.5, 1.5], 1, false), [7, 4]);
    assert.deepEqual(Line.constrain([3.6, 7.4], [1.5, 1.5], 1, true), [1.5, 7]);
    assert.deepEqual(Line.constrain([3.6, 7.4], null, 1, true), [4, 7]);
});

test('recipe and affine frame reconstruct a mirrored line with outward faces', () => {
    const geometry = new Line(recipe);
    geometry.applyMatrix(new THREE.Matrix4().makeRotationY(0.37));
    geometry.applyMatrix(new THREE.Matrix4().makeScale(-2, 1.5, 0.6));
    const record = JSON.parse(JSON.stringify(geometry.toJSON()));
    const loaded = new Line(record, record.linePivot).applyLineFrame(record.lineFrame);
    geometry.vertices.forEach((point, index) => near(point.distanceTo(loaded.vertices[index]), 0));
    assertClosed(loaded, 13 * 4 * 7 * 1.8);
    const copy = loaded.clone();
    copy.parameters.a[0] = 100;
    copy.lineFrame[0] = 100;
    assert.deepEqual(loaded.parameters, recipe);
    assert.deepEqual(loaded.lineFrame, record.lineFrame);
});
