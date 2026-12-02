const assert = require('node:assert/strict');
const test = require('node:test');
const THREE = require('../../../lib/threejs/three.js');
const {prepareRoundoffContact} = require('../../../js/helpers/booleans/boolean-design-tolerance.js');

function box(depth, scale, low, high = low) {
    const geometry = new THREE.BoxGeometry(20 * scale, depth * scale, 20 * scale);
    const positions = geometry.vertices.flatMap(vertex => [
        vertex.x,
        vertex.y < 0 ? (vertex.x < 0 ? low : high) : vertex.y + depth * scale / 2,
        vertex.z
    ]);
    return {
        positions: new Float32Array(positions),
        triVerts: new Uint32Array(geometry.faces.flatMap(face => [face.a, face.b, face.c]))
    };
}

function contactWitness(y) {
    return {outcome: 'DEFINITE_INVALID', witnesses: [{
        relation: 'transverse', points: [['0/1', y, '0/1'], ['1/1', y, '0/1']]
    }]};
}

test('roundoff recovery scopes a retry to the implicated supporting plane across scales', () => {
    for (const scale of [0.01, 1, 100]) {
        const residual = Number.EPSILON * 2 * scale;
        const positive = box(10, scale, -residual, residual);
        const cutter = box(20, scale, 0);
        const original = positive.positions.slice();
        const result = prepareRoundoffContact(positive, cutter, contactWitness('0/1'));
        assert.ok(result);
        assert.deepEqual(positive.positions, original);
        assert.equal(result.triVerts, positive.triVerts);
        for (const [index, value] of original.entries()) {
            const expected = index % 3 === 1 && Math.abs(value) < 1e-10 ? 0 : value;
            assert.equal(result.positions[index], expected);
        }
        assert.equal(prepareRoundoffContact(positive, cutter, contactWitness('1/1')), null);
    }
});

test('one-sided gaps, exact alignment and oblique support are left to the original solver', () => {
    const residual = Number.EPSILON * 2;
    const cutter = box(20, 1, 0);
    for (const level of [-0.001, -residual, 0, residual, 0.001]) {
        assert.equal(prepareRoundoffContact(box(10, 1, level), cutter, contactWitness('0/1')), null);
    }
    const rotate = payload => {
        const matrix = new THREE.Matrix4().makeRotationX(0.35);
        for (let i = 0; i < payload.positions.length; i += 3) {
            const p = new THREE.Vector3(...payload.positions.slice(i, i + 3)).applyMatrix4(matrix);
            payload.positions.set(p.toArray(), i);
        }
        return payload;
    };
    assert.equal(prepareRoundoffContact(
        rotate(box(10, 1, -residual, residual)), rotate(cutter), contactWitness('0/1')
    ), null);
});
