'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = fs.readFileSync(path.resolve(__dirname, '../../../js/helpers/booleans/boolean-output-safety.js'), 'utf8');
const screen = 'if (settled(a, b)) return;';

function gate(text) {
    const worker = {};
    new Function('self', text)(worker);
    return worker.BooleanOutputSafetyGate.inspect;
}
const inspect = gate(source);
// The same gate without its double precision screen: every pair meets the exact predicates.
const inspectExactly = gate(source.replace(screen, ''));

function mesh(points, triangles) {
    return {positions: Float32Array.from(points.flat()), triVerts: Uint32Array.from(triangles.flat())};
}

function random(seed) {
    return () => {
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

// The Float32 value `steps` places away from v.
function nudge(v, steps) {
    const value = new Float32Array([v]), bits = new Int32Array(value.buffer);
    const place = (bits[0] < 0 ? -2147483648 - bits[0] : bits[0]) + steps;
    bits[0] = place < 0 ? -2147483648 - place : place;
    return value[0];
}

function verdict({outcome, reason, witnesses, ambiguousPairs, ambiguousWitnesses, metrics}) {
    return {outcome, reason, witnesses, ambiguousPairs, ambiguousWitnesses, candidatePairs: metrics.candidatePairs};
}

test('contacts, crossings and gaps of a single Float32 step keep their verdict', () => {
    const base = [[0, 0, 0], [8, 0, 0], [0, 8, 0]];
    const cases = [
        ['shared edge', [[8, 8, 1]], [1, 2, 3], 'NO_DEFINITE_DEFECT_FOUND'],
        ['shared edge, folded back on the same plane', [[1, 1, 0]], [1, 2, 3], 'DEFINITE_INVALID'],
        ['the same face twice', [], [0, 2, 1], 'DEFINITE_INVALID'],
        ['shared corner', [[-3, -1, 2], [-1, -3, 2]], [0, 3, 4], 'NO_DEFINITE_DEFECT_FOUND'],
        ['shared corner by coordinates only', [[0, 0, 0], [-3, -1, 2], [-1, -3, 2]], [3, 4, 5], 'NO_DEFINITE_DEFECT_FOUND'],
        ['shared corner and crossing', [[2, 1, 2], [2, 3, -2]], [0, 3, 4], 'DEFINITE_INVALID'],
        ['corner resting inside the face', [[2, 2, 0], [2, 2, 3], [3, 2, 3]], [3, 4, 5], 'INDETERMINATE'],
        ['corner one step above the face', [[2, 2, nudge(0, 1)], [2, 2, 3], [3, 2, 3]], [3, 4, 5], 'NO_DEFINITE_DEFECT_FOUND'],
        ['corner one step below the face', [[2, 2, nudge(0, -1)], [2, 2, 3], [3, 2, 3]], [3, 4, 5], 'DEFINITE_INVALID'],
        ['one step beyond the edge, same plane', [[nudge(8, 1), 0, 0], [9, 0, 0], [9, 1, 0]], [3, 4, 5], 'NO_DEFINITE_DEFECT_FOUND'],
        ['one step before the edge, same plane', [[nudge(8, -1), 0, 0], [9, 0, 0], [9, 1, 0]], [3, 4, 5], 'DEFINITE_INVALID'],
        ['corner resting on the edge, same plane', [[4, 4, 0], [9, 9, 0], [9, 4, 0]], [3, 4, 5], 'INDETERMINATE'],
        ['edges meeting halfway', [[4, 4, -2], [4, 4, 2], [9, 9, 0]], [3, 4, 5], 'INDETERMINATE'],
        ['edges one step apart', [[nudge(4, 1), 4, -2], [nudge(4, 1), 4, 2], [9, 9, 0]], [3, 4, 5], 'NO_DEFINITE_DEFECT_FOUND'],
        ['edges one step into each other', [[nudge(4, -1), 4, -2], [nudge(4, -1), 4, 2], [9, 9, 0]], [3, 4, 5], 'DEFINITE_INVALID']
    ];
    for (const [name, points, triangle, outcome] of cases) {
        const raw = mesh([...base, ...points], [[0, 1, 2], triangle]);
        assert.equal(inspect(raw).outcome, outcome, name);
        assert.equal(inspectExactly(raw).outcome, outcome, name + ', exact predicates only');
    }
});

test('the double precision screen spares exact predicates and never changes a verdict', () => {
    assert.equal(source.split(screen).length, 2, 'the screen is where this test removes it');
    const next = random(20261224);
    const whole = (low, high) => low + Math.floor(next() * (high - low + 1));
    const families = [
        // Four triangles on a tiny lattice: overlaps, contacts and shared corners abound,
        // exact or a few Float32 steps off, at any size and distance from the origin.
        function lattice() {
            const scale = [1, 0.1, 1 / 3, 1e-30][whole(0, 3)], shift = whole(0, 1) * 57.3;
            const tilt = next() < 0.3 ? next() : 0, flat = next() < 0.4, steps = Math.max(0, whole(-2, 2));
            const points = Array.from({length: 8}, () => {
                const [x, y, z] = [whole(0, 3), whole(0, 3), flat ? 0 : whole(0, 3)];
                return [x, y, z + tilt * x].map(v => nudge(Math.fround(v * scale + shift), whole(-steps, steps)));
            });
            return mesh(points, Array.from({length: 4}, () => {
                const corners = points.map((_, index) => index);
                return [0, 1, 2].map(() => corners.splice(whole(0, corners.length - 1), 1)[0]);
            }));
        },
        // A sliver a few Float32 steps high and three triangles that leave its tip, often across the long edge.
        function sliver() {
            const place = () => [next() * 100, next() * 100, next() * 100];
            const p = place(), q = place(), t = next();
            const tip = p.map((v, k) => nudge(Math.fround(v + (q[k] - v) * t), whole(-3, 3)));
            const near = () => tip.map(v => v + (next() - 0.5) / 100);
            return mesh([p, q, tip, near(), near(), near(), near(), near(), near()], [[0, 1, 2], [2, 3, 4], [5, 2, 6], [7, 8, 2]]);
        }
    ];
    const pairs = {candidate: 0, exact: 0, invalid: 0, ambiguous: 0};
    for (let round = 0; round < 600; round++) {
        const family = families[round % 3 ? 0 : 1], raw = family();
        const exact = inspectExactly(raw, {collectAll: true}), screened = inspect(raw, {collectAll: true});
        assert.deepEqual(verdict(screened), verdict(exact), `${family.name}, round ${round}`);
        if (exact.witnesses?.length) assert.deepEqual(verdict(inspect(raw)), verdict(inspectExactly(raw)), `${family.name}, first witness, round ${round}`);
        pairs.candidate += exact.metrics.candidatePairs;
        pairs.exact += screened.metrics.integerPredicates;
        pairs.invalid += exact.witnesses?.length || 0;
        pairs.ambiguous += exact.ambiguousPairs || 0;
    }
    assert(pairs.invalid > 100 && pairs.ambiguous > 10, 'the meshes hold defects to lose: ' + JSON.stringify(pairs));
    assert(pairs.exact < pairs.candidate / 2, 'the screen settles most pairs: ' + JSON.stringify(pairs));
});
