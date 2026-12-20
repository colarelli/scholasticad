'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const THREE = require('../../../lib/threejs/three.js');
const arch = require('../../../js/helpers/ArchGeometry.js');
vm.runInNewContext(fs.readFileSync(require.resolve('../../../js/helpers/booleans/boolean-engine.js'), 'utf8'),
    {THREE, window: {THREE}, console});

const dims = (family, rise, span = 100, thickness = 12, depth = 22) =>
    ({version: 1, family, span, rise, thickness, depth});
const close = (actual, expected, tolerance = 1e-8) =>
    assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);

function assertCurve(points, arc) {
    points.forEach(({x, y}, i) => {
        close(Math.hypot(Math.abs(x) + arc.cx, y - arc.cy), arc.radius, 4e-9);
        const reflected = points[points.length - 1 - i];
        close(x, -reflected.x);
        close(y, reflected.y);
    });
    close(points[0].y, 0);
    close(points.at(-1).y, 0);
    close(points[(points.length - 1) / 2].y, arc.apex);
    close(Math.max(...points.map(p => p.y)), arc.apex);
}

function assertSimple(points) {
    const side = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 1e-10);
        for (let j = i + 2; j < points.length; j++) {
            if (i === 0 && j === points.length - 1) continue;
            const c = points[j], d = points[(j + 1) % points.length];
            const intersects = side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
            assert.equal(intersects, false, `edges ${i} and ${j} cross`);
        }
    }
}

function assertMesh(model) {
    const mesh = arch.geometryFromProfile(model);
    assert.equal(THREE.BooleanGeometryUtils.inspectBoundaryIncidence(mesh).ok, true);
    assert.equal(THREE.BooleanGeometryUtils.validateBooleanResultGeometry(mesh).ok, true);
    const n = model.profile.length;
    assert.equal(mesh.faces.length, 4 * n - 4);
    assert.equal(mesh.vertices.length, 2 * n);
    const profileSet = new Set(model.profile.map(({x, y}) => `${x},${y}`));
    mesh.vertices.forEach(({x, y, z}) => {
        assert.ok(profileSet.has(`${x},${y}`));
        close(Math.abs(z), model.recipe.depth / 2);
    });
    const directed = new Map();
    let volume = 0;
    for (const {a, b, c} of mesh.faces) {
        for (const [from, to] of [[a, b], [b, c], [c, a]]) {
            const key = `${from},${to}`;
            assert.ok(!directed.has(key));
            directed.set(key, `${to},${from}`);
        }
        volume += mesh.vertices[a].dot(mesh.vertices[b].clone().cross(mesh.vertices[c])) / 6;
    }
    directed.forEach(reverse => assert.ok(directed.has(reverse)));
    const area = Math.abs(THREE.ShapeUtils.area(model.profile));
    close(volume, area * model.recipe.depth, Math.max(1e-10, area * model.recipe.depth * 1e-9));
    assert.ok(volume > 0);
    close(mesh.boundingBox.min.y, -model.leg);
    close(mesh.boundingBox.max.y, model.outer.apex);
    close(mesh.boundingBox.max.x * 2, model.outerWidth);
    const copy = mesh.clone();
    assert.deepEqual(copy.parameters, model.recipe);
    assert.deepEqual(copy.vertices, mesh.vertices);
    assert.notEqual(copy.parameters, mesh.parameters);
    assert.equal(copy.toJSON().family, model.recipe.family);
}

test('four families preserve analytical dimensions, centers and circular arcs', () => {
    for (const recipe of [
        dims('round', null), dims('segmental', 30), dims('horseshoe', 75),
        ...Object.values(arch.pointedPresets).map(ratio => dims('pointed', 100 * ratio))
    ]) {
        const model = arch.resolve(recipe);
        const a = recipe.span / 2;
        const f = recipe.rise ?? a;
        const pointed = recipe.family === 'pointed';
        const expectedRadius = pointed ? (f * f + a * a) / (2 * a) : a * a / (2 * f) + f / 2;
        assert.deepEqual(model.recipe, recipe);
        close(model.intrados.at(-1).x - model.intrados[0].x, recipe.span);
        close(model.f, f);
        close(model.inner.radius, expectedRadius);
        close(model.inner.cx, pointed ? (f * f - a * a) / (2 * a) : 0);
        close(model.inner.cy, pointed ? 0 : f - expectedRadius);
        close(model.angle, pointed ? Math.atan2(f, model.inner.cx) : 4 * Math.atan2(f, a));
        close(model.outer.radius - model.inner.radius, recipe.thickness);
        close(model.outer.cx, model.inner.cx);
        close(model.outer.cy, model.inner.cy);
        assert.ok(model.outer.foot > a);
        close(model.innerWidth, recipe.family === 'horseshoe' ? 2 * expectedRadius : recipe.span);
        assertCurve(model.intrados, model.inner);
        assertCurve(model.extrados, model.outer);
        assertSimple(model.profile);
        assertMesh(model);
    }
});

test('equilateral and reduced pointed presets stay distinct from the circular segment', () => {
    const equilateral = arch.resolve(dims('pointed', 100 * arch.pointedPresets.equilateral));
    close(equilateral.inner.cx, 50);
    close(equilateral.inner.radius, 100);
    close(equilateral.angle, Math.PI / 3);
    const reduced = arch.resolve(dims('pointed', 100 * arch.pointedPresets.low));
    assert.ok(reduced.f > 50 && reduced.f < equilateral.f);
    assert.ok(reduced.outer.apex - reduced.f > reduced.recipe.thickness);
    assert.ok(arch.resolve(dims('segmental', reduced.f)).error);
});

test('domains, grazing proportions and extreme admissible dimensions', () => {
    for (const recipe of [
        dims('segmental', 0), dims('segmental', 50), dims('pointed', 50), dims('pointed', 30),
        dims('horseshoe', 50), dims('horseshoe', 1000, 100, 1000), dims('round', null, 0),
        dims('round', null, 100, 12, Infinity), dims('unknown', 12), {...dims('round', null), version: 2},
        dims('segmental', null), dims('pointed', '80'), dims('horseshoe', 0.099)
    ]) assert.ok(arch.resolve(recipe).error, JSON.stringify(recipe));
    for (const recipe of [
        dims('round', null, 0.1, 0.1, 0.1), dims('segmental', 0.1, 1000, 0.1, 0.1),
        dims('segmental', 49.9999), dims('pointed', 50.0001), dims('horseshoe', 50.0001),
        dims('horseshoe', 50 + 1e-12),
        dims('horseshoe', 500, 300, 200, 1), dims('pointed', 333, 100, 0.1, 0.1)
    ]) {
        const model = arch.resolve(recipe);
        assert.ok(!model.error, JSON.stringify(recipe));
        assertSimple(model.profile);
        assertMesh(model);
    }
});

test('a reflected local frame reconstructs the same outward-oriented vertices', () => {
    const recipe = dims('pointed', 83);
    const model = arch.resolve(recipe);
    const source = arch.geometryFromProfile(model);
    const orientation = new THREE.Matrix4().makeRotationY(0.65);
    const reflection = new THREE.Matrix4().makeScale(-1.3, 0.9, 1.1);
    const direct = source.clone().applyMatrix(orientation).applyMatrix(reflection);
    const record = JSON.parse(JSON.stringify(direct));
    const reloaded = arch.geometryFromProfile(model).applyArchFrame(record.archFrame);
    assert.deepEqual(reloaded.parameters, recipe);
    assert.deepEqual(reloaded.faces.map(({a,b,c}) => [a,b,c]), direct.faces.map(({a,b,c}) => [a,b,c]));
    reloaded.vertices.forEach((v, i) => assert.ok(v.distanceTo(direct.vertices[i]) < 1e-10));
    assert.equal(THREE.BooleanGeometryUtils.inspectBoundaryIncidence(reloaded).ok, true);
    const volume = reloaded.faces.reduce((sum, {a, b, c}) =>
        sum + reloaded.vertices[a].dot(reloaded.vertices[b].clone().cross(reloaded.vertices[c])) / 6, 0);
    assert.ok(volume > 0);
    assert.throws(() => arch.geometryFromProfile(model).applyArchFrame([Infinity]), RangeError);
});

test('openings keep the shared intrados and add straight walls below springing', () => {
    for (const [family, rise] of [['round', null], ['segmental', 30], ['pointed', 80], ['horseshoe', 75]]) {
        for (const leg of [0, 40]) {
            const model = arch.resolve({...dims(family, rise), mode: 'opening', leg});
            assert.equal(model.extrados.length, 0);
            assertCurve(model.intrados, model.inner);
            assertSimple(model.profile);
            assertMesh(model);
            assert.equal(model.recipe.leg, leg);
        }
    }
});

test('round voussoirs share interfaces, preserve area and alternate crown parity', () => {
    const drawing = require('../../../js/helpers/ArchDrawing.js');
    for (const count of [3, 4, 25]) {
        const input = {...dims('round', null), count};
        const full = arch.resolve(input);
        const front = drawing.references(full);
        assert.equal(front.parts.length, count);
        assert.equal(front.joints.length, count - 1);
        assert.equal(front.names.some(term => term.id === 'keySector'), count % 2 === 1);
        assert.equal(front.names.some(term => term.id === 'crownJoint'), count % 2 === 0);
        const thickness = front.dimensions.find(dimension => dimension.key === 'thickness');
        close(thickness.y1, thickness.y2);
        close((thickness.x2 - thickness.x1) / front.scale, input.thickness);
        const parts = Array.from({length: count}, (_, sector) => arch.resolve({...input, sector}));
        let sum = 0;
        for (const [index, part] of parts.entries()) {
            assertSimple(part.profile);
            const mesh = arch.geometryFromProfile(part);
            assert.equal(THREE.BooleanGeometryUtils.inspectBoundaryIncidence(mesh).ok, true);
            assert.equal(THREE.BooleanGeometryUtils.validateBooleanResultGeometry(mesh).ok, true);
            const left = part.intrados[0];
            const right = part.intrados.at(-1);
            close(Math.atan2(right.y, -right.x) - Math.atan2(left.y, -left.x), Math.PI / count);
            if (index > 0) {
                assert.deepEqual(parts[index - 1].intrados.at(-1), left);
                assert.deepEqual(parts[index - 1].extrados.at(-1), part.extrados[0]);
            }
            sum += Math.abs(THREE.ShapeUtils.area(part.profile));
            assert.equal(mesh.toJSON().sector, index);
        }
        close(sum, Math.abs(THREE.ShapeUtils.area(full.profile)));
        assert.equal(parts.some(part => part.intrados[0].x === 0), count % 2 === 0);
    }
});

test('ellipse axes, circular limit and outward normal offset share one profile', () => {
    const drawing = require('../../../js/helpers/ArchDrawing.js');
    for (const b of [12, 50, 80]) {
        const a = 50;
        const model = arch.resolve(dims('elliptic', b));
        const projection = drawing.references(model);
        assert.equal(Boolean(projection.comparison), b < a);
        assert.equal(projection.centers.length, b === a ? 1 : 3);
        const t = projection.dimensions.find(dimension => dimension.key === 'thickness');
        const x = (t.x1 - projection.x0) / projection.scale;
        const y = (projection.y0 - t.y1) / projection.scale;
        const dx = (t.x2 - t.x1) / projection.scale;
        const dy = (t.y1 - t.y2) / projection.scale;
        close(Math.hypot(dx, dy), model.recipe.thickness);
        close(dx * y / (b * b) - dy * x / (a * a), 0);
        assert.equal(projection.names.find(term => term.id === 'thickness').path,
            `M${t.x1},${t.y1} L${t.x2},${t.y2}`);
        assertSimple(model.profile);
        assertMesh(model);
        assertMesh(arch.resolve({...model.recipe, mode: 'opening', leg: 30}));
        model.intrados.forEach((point, index) => {
            const outside = model.extrados[index];
            close((point.x / a) ** 2 + (point.y / b) ** 2, 1);
            close(Math.hypot(outside.x - point.x, outside.y - point.y), model.recipe.thickness);
            close((outside.x - point.x) * point.y / (b * b) -
                (outside.y - point.y) * point.x / (a * a), 0);
        });
    }
});

test('compound span bounds bracket the valid tenths of a millimetre', () => {
    for (const [family, rise, junction, thickness, first, last] of [
        ['ogee', 34, 80, 14, 93.7, 117.7], ['ogee', 34, 78, 14, 89.4, 113.1],
        ['ogee', 34, 80, 0, 57.1, 117.7], ['ogee', 28, 80, 14, 83.6, 96.9],
        ['tricentric', 30, 45, 14, 60.1, 144.8], ['tudor', 32.5, 50, 14, 52.7, 133.2]
    ]) {
        const bounds = arch.compoundBounds({family, rise, span: 100, thickness, junction}).span;
        assert.ok(bounds.min < first && bounds.min >= first - 0.100001);
        assert.ok(bounds.max > last && bounds.max <= last + 0.100001);
        for (const span of [first - 0.1, first, last, last + 0.1]) {
            const model = arch.resolve({...dims(family, rise, span, thickness), junction,
                mode: thickness ? 'body' : 'opening', leg: 0});
            assert.equal(!model.error, span === first || span === last);
        }
    }
    assert.equal(arch.compoundBounds({...dims('ogee', 34, 100, 30), junction: 80}).span, null);
    for (const [family, junction] of [['ogee', 40], ['tudor', 80]]) {
        const bounds = arch.compoundBounds({...dims(family, 34), junction});
        assert.equal(bounds.span, null);
        assert.ok(bounds.junction);
    }
});

test('inverse slider limits follow the solver, including erroneous drafts and openings', () => {
    for (const [family, rise, span, junction, mode] of [
        ['ogee', 34, 100, 80], ['ogee', 105.6, 197, 80], ['ogee', 34, 100, 80, 'opening'],
        ['tricentric', 30, 100, 45], ['tudor', 32.5, 100, 50]
    ]) {
        const recipe = {...dims(family, rise, span, 14), junction, mode, leg: 0};
        const bounds = arch.compoundBounds(recipe);
        for (const field of ['rise', 'junction', 'thickness']) {
            if (field === 'thickness' && (family !== 'ogee' || mode === 'opening')) {
                assert.equal(bounds[field], undefined);
                continue;
            }
            const interval = bounds[field];
            for (let i = 1; i <= (field === 'junction' ? 850 : 1300); i++) {
                const value = i / 10;
                if (interval && [interval.min, interval.max].some(x => Math.abs(x - value) < 1e-7)) continue;
                const valid = !arch.resolve({...recipe, [field]: value}).error;
                assert.equal(valid, !!interval && value > interval.min && value < interval.max,
                    `${family} ${field}=${value}`);
            }
        }
    }
});

test('polycentric joins preserve tangent and offset, with valid body and opening meshes', () => {
    for (const [family, preset] of Object.entries(arch.polycentric)) {
        const input = {...dims(family, 100 * preset.rise, 100, 8), junction: preset.junction + 0.1};
        const body = arch.resolve(input);
        assert.equal(body.error, undefined);
        for (const curve of [body.inner, body.outer]) {
            const [p, q] = curve.segments;
            close(p.last.x, q.first.x);
            close(p.last.y, q.first.y);
            close(p.tangentEnd.x, q.tangentStart.x);
            close(p.tangentEnd.y, q.tangentStart.y);
            close(q.last.x, 0);
            assert.equal(q.curvature < 0, family === 'ogee');
            assert.equal(Math.abs(q.tangentEnd.y) < 1e-8, family === 'tricentric');
            for (const segment of curve.segments) for (const point of [segment.first, segment.last]) {
                close(Math.hypot(point.x - segment.cx, point.y - segment.cy), segment.radius);
            }
        }
        close(body.inner.apex, input.rise);
        body.outer.segments.forEach((segment, i) => close(segment.q - body.inner.segments[i].q, input.thickness));
        assertSimple(body.profile);
        assertMesh(body);
        const opening = arch.resolve({...input, mode: 'opening', leg: 18});
        assertSimple(opening.profile);
        assertMesh(opening);
        const restored = new THREE.ArchGeometry(input.version, family, input.span, input.rise, input.thickness,
            input.depth, undefined, undefined, undefined, undefined, input.junction);
        assert.equal(restored.parameters.junction, input.junction);
        assert.equal(arch.resolve({...input, junction: 1}).error, 'polycentric');
        assert.equal(arch.resolve({...input, count: 5}).error, 'profile');
    }
    assert.equal(arch.resolve(dims('ogee', 34, 100, 40)).error, 'polycentric');
    const u = 80 * Math.PI / 180, v = 40 * Math.PI / 180;
    const coincidentCenters = 50 * Math.sin(u) + 50 * Math.cos(u) /
        (Math.cos(u) - Math.cos(v)) * (Math.sin(v) - Math.sin(u));
    assert.equal(arch.resolve(dims('ogee', coincidentCenters, 100, 0.1)).error, 'polycentric');
});

test('valid variations stay simple near profile and offset limits', () => {
    for (const [family, preset] of Object.entries(arch.polycentric)) {
        let valid = 0, rejected = 0;
        for (const riseFactor of [0.85, 1, 1.15]) {
            for (const junction of [preset.junction - 4, preset.junction, preset.junction + 4]) {
                for (const thickness of [0.1, 4, 17]) {
                    const model = arch.resolve({...dims(family, 100 * preset.rise * riseFactor, 100, thickness), junction});
                    if (model.error) {
                        assert.equal(model.error, 'polycentric');
                        rejected++;
                        continue;
                    }
                    valid++;
                    assertSimple(model.profile);
                    assert.ok(model.outer.apex > model.inner.apex);
                    assert.ok(model.intrados.every((point, i, points) => !i || point.x > points[i - 1].x));
                    assert.ok(model.extrados.every((point, i, points) => !i || point.x > points[i - 1].x));
                }
            }
        }
        assert.ok(valid > 8, family);
        if (family === 'ogee') assert.ok(rejected > 0);
    }
});

test('curvature references share the meshed intrados vertices, including near a radius limit', () => {
    const drawing = require('../../../js/helpers/ArchDrawing.js');
    for (const [family, rise] of [['tricentric', 20.710679], ['ogee', 34], ['tudor', 32.5]]) {
        const model = arch.resolve(dims(family, rise, 100, 8));
        assert.equal(model.error, undefined);
        const [side, upper] = drawing.references(model).curvatureGroups;
        const [left, right] = side.pieces;
        const [middle] = upper.pieces;
        assert.ok(left.length >= 2 && right.length >= 2 && middle.length >= 2);
        assert.equal(left.at(-1), middle[0]);
        assert.equal(right[0], middle.at(-1));
        assert.deepEqual([...left, ...middle.slice(1), ...right.slice(1)], model.intrados);
        close(left.at(-1).x, model.inner.segments[0].last.x);
        close(left.at(-1).y, model.inner.segments[0].last.y);
    }
});
