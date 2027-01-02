'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {before, test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const THREE = global.THREE = require('../../../lib/threejs/three.js');
global.ClipperLib = require('../../../js/libs/clipper.js');
for (const file of ['ImportedGeometry', 'BoardRoom', 'WiringPlan', 'SidePreview', 'MeasurementCalibration']) require(`../../../js/helpers/${file}.js`);
const {BoardRoom: Room, WiringPlan: Plan, SidePreview: Side} = THREE;
const copy = value => JSON.parse(JSON.stringify(value));
const yours = value => ({value, from: 'yours'});
const quiet = {log() {}, warn() {}, error() {}};
const near = (actual, expected, tolerance, name) =>
    assert.ok(Math.abs(actual - expected) <= tolerance, `${name}: ${actual} instead of ${expected} ± ${tolerance}`);

// Runs scripts of the app, one after the other, with the names they expect around them.
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const load = (files, names) => new Function(...Object.keys(names), files.map(read).join('\n'))(...Object.values(names));
load(['js/helpers/BooledGeometry.js'], {THREE});

// The engine of the unions and its worker, on the kernel the app ships.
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
                importScripts: (...files) => load(files.map(file => path.join('js/workers', file.split('?')[0])), names)
            };
            load(['js/workers/manifold-boolean-worker.js'], names);
        }
        postMessage(data) { setImmediate(() => this.scope.onmessage({data})); }
        terminate() {}
    }
    const window = {THREE, Worker, setTimeout, clearTimeout, console: quiet};
    for (const file of ['boolean-engine', 'boolean-design-tolerance', 'manifold-engine']) {
        load([`js/helpers/booleans/${file}.js`], {window, self: window, THREE, Worker, console: quiet});
    }
    engine = THREE.BooleanBackends.manifold({});
});

// Every edge must be walked once in each direction, and no triangle may be flat. Points a tenth of a micrometre apart are one.
function measure({vertices, faces}) {
    const names = vertices.map(point => point.toArray().map(value => Math.round(value * 1e4) + 0).join()), edges = new Map();
    let volume = 0, thinnest = Infinity;
    for (const {a, b, c} of faces) {
        const [p, q, r] = [a, b, c].map(index => vertices[index]);
        volume += p.dot(q.clone().cross(r)) / 6;
        thinnest = Math.min(thinnest, q.clone().sub(p).cross(r.clone().sub(p)).length() / Math.max(p.distanceTo(q), q.distanceTo(r), r.distanceTo(p)));
        for (const [from, to] of [[a, b], [b, c], [c, a]].map(edge => edge.map(index => names[index]))) {
            const key = from < to ? from + ' ' + to : to + ' ' + from;
            if (from !== to) edges.set(key, (edges.get(key) || 0) + (from < to ? 1 : -1));
        }
    }
    return {volume, open: [...edges.values()].filter(Boolean).length, thinnest};
}

const volumeOf = geometry => measure(geometry).volume;
const box = (size, at, turn = [0, 0, 0]) => {
    const solid = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial());
    solid.position.set(...at);
    solid.rotation.set(...turn.map(THREE.Math.degToRad));
    solid.updateMatrixWorld(true);
    return solid;
};

// What Hi-Storia does: joins the pieces, puts the hole on a side of the solid and tries the union.
async function dig(pieces, base, side = 'top', attempts = 4) {
    const move = Plan.pose(side, Plan.opening(base, side)), solid = Plan.seen(base, move);
    for (let attempt = 0; ; attempt++) {
        const {hole, wiring, floors, walls} = await Plan.join(engine, {pieces, reach: solid.reach}, {move, solid, wall: .8}, attempt);
        const tool = new THREE.Mesh(hole.clone(), new THREE.MeshBasicMaterial());
        tool.geometry.type = 'ImportedGeometry';
        tool.geometry.applyMatrix(move);
        tool.hole = true;
        tool.userData.wiring = wiring;
        tool.updateMatrixWorld(true);
        try {
            const {geometry} = await engine.run('subtract', base, tool, {});
            return {hole, tool, result: geometry, attempt, move, floors, walls};
        } catch (error) {
            if (attempt + 1 === attempts) return {hole, tool, error, move};
        }
    }
}

const nano = (at = [0, 0], turn = 0) => ({...Plan.board('nano-r4', at), turn});
const mini = (at = [0, 0], turn = 0) => ({...Plan.board('breadboard-mini', at), turn});
const wire = (points, changes) => ({...Plan.channel(points), ...changes});

// Plans drawn at random, always the same ones. A longer look: SCHAD_WIRING_PLANS=1000 SCHAD_WIRING_SEED=5000
const many = Number(process.env.SCHAD_WIRING_PLANS) || 60, first = Number(process.env.SCHAD_WIRING_SEED) || 1;
// These failed at every attempt: contours with sides of a few thousandths, and points in a line between the pins of a Nano R4.
const hard = [96, 238, 3429, 6195, 80052, 100305, 100341, 101048, 101402, 102192];
function randomFrom(seed) {
    return () => {
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

function anyPlan(random) {
    const pick = list => list[Math.floor(random() * list.length)], grid = random() < .7 ? 1 : .01;
    const snap = value => Math.round(value / grid) * grid, place = (w, h) => [snap((random() - .5) * w), snap((random() - .5) * h)];
    const turn = () => random() < .7 ? pick([0, 90, 180, 270]) : Math.round(random() * 359), pieces = [];
    for (let count = random() < .25 ? 2 : 1; count; count--) {
        const board = nano(place(80, 40), turn()), [outlet] = board.outlets;
        outlet.side = pick(Room.sides);
        outlet.length = pick([5, 15, 30, 41]);
        if (Room.along(outlet.side) === 'length') outlet.centre = 21.59;
        pieces.push(board);
    }
    for (let count = pick([0, 1, 1, 2]); count; count--) pieces.push(mini(place(80, 30), turn()));
    for (let count = 1 + Math.floor(random() * 10); count; count--) {
        const points = [(pick(pieces).at || place(120, 70)).slice()];
        for (let more = 1 + Math.floor(random() * 4); more; more--) {
            const last = points[points.length - 1], next = place(120, 70);
            if (random() < .5) next[Math.floor(random() * 2)] = last[random() < .5 ? 0 : 1];
            if (Math.hypot(next[0] - last[0], next[1] - last[1]) > 1) points.push(next);
        }
        if (points.length > 1) pieces.push(wire(points, {
            width: pick([2, 2.5, 2.5, 3, 4.4, 8]), depth: pick([2.5, 2.5, 3, 4, 8, 9, 10]), through: [random() < .2, random() < .4]
        }));
    }
    return pieces;
}

// What a plan digs, counted point by point with nothing but distances. The pins are not in the count.
function countedVolume(pieces, [width, height], random, step = .5) {
    const areas = pieces.map(piece => piece.kind === 'channel' ? [{piece, depth: piece.depth}] :
        Plan.outline(piece).areas.map(({rings: [ring], depth}) => ({ring, depth})));
    const holds = ({piece, ring}, [x, y]) => piece ? Plan.holds(piece, [x, y]) : ring.every(([ax, ay], index) => {
        const [bx, by] = ring[(index + 1) % 4];
        return (bx - ax) * (y - ay) >= (by - ay) * (x - ax);
    });
    let sum = 0;
    for (let x = -width / 2; x < width / 2; x += step) for (let y = -height / 2; y < height / 2; y += step) {
        const point = [x + random() * step, y + random() * step];
        sum += Math.max(0, ...areas.flat().filter(area => holds(area, point)).map(({depth}) => depth));
    }
    return sum * step * step;
}

test('any plan makes one closed hole, and its union digs just that', {timeout: 600_000}, async () => {
    const sizes = {top: [130, 14, 80], bottom: [130, 14, 80], front: [130, 80, 14], back: [130, 80, 14], left: [14, 80, 130], right: [14, 80, 130]};
    const names = Object.keys(sizes), refused = [];
    let again = 0;
    for (const seed of [...hard, ...Array.from({length: many}, (_, index) => first + index)]) {
        const random = randomFrom(seed), pieces = anyPlan(random), side = names[seed % 6];
        const base = box(sizes[side], [0, 0, 0].map(() => Math.round((random() - .5) * 2e4) / 100));
        const {hole, tool, result, attempt, error} = await dig(pieces, base, side);
        const {open, volume} = measure(hole);
        assert.equal(open, 0, `plan ${seed} is open`);
        if (error) { refused.push(seed); continue; }
        again += attempt > 0;
        const left = measure(result);
        assert.equal(left.open, 0, `the solid dug by plan ${seed} is open`);
        assert.deepEqual(new THREE.Box3().setFromPoints(result.vertices).min.toArray().map(Math.round),
            new THREE.Box3().setFromObject(base).min.toArray().map(Math.round), `plan ${seed} moved the base`);
        const dug = 130 * 80 * 14 - left.volume, drawn = countedVolume(pieces, [130, 80], random);
        const pins = pieces.filter(({pins}) => pins).length * 50, through = pieces.flatMap(({through = []}) => through).filter(Boolean).length * 700;
        assert.ok(dug > drawn * .99 - pins - 20 && dug < drawn * 1.01 + through + 20, `plan ${seed} digs ${dug} instead of ${drawn}`);
        assert.ok(tool.userData.wiring);
    }
    if (many > 60) console.log(`${many} plans, ${again} at a further attempt`);
    assert.deepEqual(refused, []);
});

// Several closed solids in one, as a base with a building on it.
function together(...solids) {
    const geometry = new THREE.Geometry();
    for (const solid of solids) { solid.updateMatrixWorld(true); geometry.merge(solid.geometry, solid.matrixWorld); }
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    mesh.updateMatrixWorld(true);
    return mesh;
}

const list = vector => vector.toArray().map(value => Math.round(value * 1e6) / 1e6 + 0);

test('a plan opens in the middle of the side that was chosen, and is seen from outside', () => {
    const base = box([60, 20, 40], [5, 30, -7]);
    const faces = {top: [5, 40, -7], bottom: [5, 20, -7], front: [5, 30, 13], back: [5, 30, -27], left: [-25, 30, -7], right: [35, 30, -7]};
    const reaches = {top: 21, bottom: 21, front: 41, back: 41, left: 61, right: 61};
    assert.deepEqual(Object.keys(faces), Object.keys(Plan.sides));
    for (const side of Object.keys(faces)) {
        const centre = Plan.opening(base, side), move = Plan.pose(side, centre);
        assert.deepEqual(list(centre), faces[side], side);
        near(Plan.seen(base, move).reach, reaches[side], 1e-5, side);
        assert.equal(Plan.sideOf(move), side);
        near(move.determinant(), 1, 1e-12, side);
        // Who looks at that side from outside sees the plan as it was drawn.
        const [right, up] = Plan.sides[side], at = (x, height, y) => list(new THREE.Vector3(x, height, -y).applyMatrix4(move).sub(centre));
        assert.deepEqual([at(1, 0, 0), at(0, 0, 1)], [right, up], side);
        const out = new THREE.Vector3(...faces[side]).sub(base.position).normalize();
        assert.deepEqual(at(0, 1, 0), list(out), side);
    }
    // A solid that was tilted a little keeps its side.
    const tilted = new THREE.Matrix4().makeRotationX(.3).multiply(Plan.pose('bottom', new THREE.Vector3()));
    assert.equal(Plan.sideOf(tilted), 'bottom');
});

test('the opening lies on the widest flat face, not on a building that rises from it', () => {
    const plate = box([100, 10, 60], [0, 5, 0]), house = box([20, 30, 20], [-30, 25, 10]);
    const model = together(plate, house);
    const reachOf = side => Plan.seen(model, Plan.pose(side, Plan.opening(model, side))).reach;
    assert.deepEqual(list(Plan.opening(model, 'top')), [0, 10, 0]);
    assert.deepEqual(list(Plan.opening(model, 'bottom')), [0, 0, 0]);
    near(reachOf('bottom'), 41, 1e-5, 'from the bottom to the roof');
    near(reachOf('top'), 11, 1e-5, 'from the plate to the bottom');
    // Where nothing is flat the plan starts from the farthest point.
    const ball = new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial());
    ball.position.set(1, 2, 3);
    ball.rotation.z = .2;
    near(Plan.opening(ball, 'front').z, 23, .5, 'the front of the ball');
    // A turned solid is measured where it is.
    assert.deepEqual(list(Plan.opening(box([60, 20, 40], [0, 0, 0], [0, 0, 90]), 'top')), [0, 30, 0]);
    // A face that leans by less than a degree is a flat one: nothing of it is over the plan, which would leave the hole covered there.
    for (const lean of [.1, .4, .8]) {
        const plate = box([100, 10, 60], [0, 5, 0], [0, 0, lean]), high = new THREE.Box3().setFromObject(plate).max.y, {x, y, z} = Plan.opening(plate, 'top');
        near(y, high, 1e-6, 'leaning by ' + lean);
        assert.ok(Math.abs(x) < .2 && Math.abs(z) < 1e-6);
    }
});

test('a hole that was moved or turned finds its plan, and a changed one is noticed', async () => {
    const pieces = [nano([-20, 5], 90), mini([22, 3]), wire([[-20, 5], [0, -18], [22, 3]])];
    const {hole} = await dig(pieces, box([130, 14, 80], [0, 0, 0]));
    const recipe = Plan.recipe({pieces, reach: 15}, hole);
    assert.deepEqual(Plan.read(copy(recipe)), recipe);
    const place = {move: Plan.pose('top', new THREE.Vector3(0, 20, 0)), solid: null, wall: .8};
    const [again, aside] = await Promise.all([0, 1].map(async attempt => (await Plan.join(engine, {pieces, reach: 15}, place, attempt)).hole));
    // To the eye, and to a printer, a further attempt is the same plan.
    const [drawn, other] = [again, aside].map(({vertices}) => new THREE.Box3().setFromPoints(vertices));
    assert.ok(Math.max(drawn.min.distanceTo(other.min), drawn.max.distanceTo(other.max)) < .05);
    const random = randomFrom(5), any = (low, high) => low + (high - low) * random();
    for (let count = 0; count < 20; count++) {
        const move = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(any(-3, 3), any(-3, 3), any(-3, 3)))
            .setPosition(new THREE.Vector3(any(-90, 90), any(-90, 90), any(0, 90)));
        const moved = hole.clone().applyMatrix(move), found = Plan.place(recipe, moved);
        assert.ok(found.matches);
        for (const point of [[0, 0, 0], [60, 0, 0], [0, 0, 40], [0, -10, 0]].map(point => new THREE.Vector3(...point))) {
            near(point.clone().applyMatrix4(found.move).distanceTo(point.clone().applyMatrix4(move)), 0, .01, 'the plan');
        }
        // Made again from its plan it is the same hole. A further attempt, or a deeper hole, is not.
        assert.deepEqual([again, aside].map(other => Plan.isSame(other, moved, found.move)), [true, false]);
        for (const scale of [[1.01, 1, 1], [1, 1.1, 1], [1, 1, 1.01], [-1, 1, 1]]) {
            const changed = hole.clone().applyMatrix(new THREE.Matrix4().makeScale(...scale)).applyMatrix(move);
            assert.equal(Plan.place(recipe, changed).matches, false, 'scale ' + scale);
        }
    }
    const cut = hole.clone();
    cut.vertices.pop();
    assert.equal(Plan.place(recipe, cut).matches, false);
    assert.equal(Plan.place(recipe, new THREE.Geometry()).matches, false);
    assert.equal(Plan.place({...recipe, marks: recipe.marks.map(([, ...point]) => [99999, ...point])}, hole).matches, false);
});

test('a damaged or a newer recipe is refused, and the good one is not changed', async () => {
    const pieces = [nano(), wire([[0, 0], [30, 10]])];
    const good = Plan.recipe({pieces, reach: 15}, (await dig(pieces, box([130, 14, 80], [0, 0, 0]))).hole), text = JSON.stringify(good);
    const [board, channel] = good.pieces, with_ = (...changed) => ({...good, pieces: changed});
    assert.notEqual(Plan.read(good).pieces[0], board);
    // A board known only to a later version keeps its name.
    assert.equal(Plan.read(with_({...board, model: 'later-board'})).pieces[0].model, 'later-board');
    const broken = {
        nothing: null, text: 'nano-r4', list: [], empty: {}, newer: {...good, version: 2}, inches: {...good, units: 'in'},
        noPieces: with_(), notPieces: {...good, pieces: 'board'}, crowd: {...good, pieces: Array(500).fill(channel)},
        kind: with_({...board, kind: 'later'}), model: with_({...board, model: {html: '<b>'}}), long: with_({...board, model: 'x'.repeat(200)}),
        place: with_({...board, at: [1]}), far: with_({...board, at: [1e9, 0]}), turn: with_({...board, turn: 'left'}),
        plain: with_({...board, length: 43.18}), words: with_({...board, width: {value: '17.78', from: 'maker'}}),
        endless: with_({...board, depth: yours(Infinity)}), origin: with_({...board, length: {value: 43.18, from: '<img src=x>'}}),
        side: with_({...board, outlets: [{...board.outlets[0], side: 'up'}]}), hole: with_({...board, pins: {...board.pins, at: [[1.27]]}}),
        wire: with_({...channel, wire: 1.5}), thin: with_({...channel, width: 0}), deep: with_({...channel, depth: 1e5}),
        point: with_({...channel, points: [[0, 0]]}), still: with_({...channel, points: [[0, 0], [0, 0]]}), lost: with_({...channel, points: [[0, 0], [NaN, 1]]}),
        ends: with_({...channel, through: [true]}), flags: with_({...channel, through: ['yes', false]}),
        cut: {...good, cut: 3}, up: {...good, cut: {up: [0, 1], level: 0}}, level: {...good, cut: {up: [0, 0, 1], level: null}},
        reach: {...good, reach: -4}, marks: {...good, marks: good.marks.slice(1)}, mark: {...good, marks: good.marks.map(() => [.5, 0, 0, 0])}, points: {...good, points: '12'}
    };
    for (const [name, recipe] of Object.entries(broken)) assert.equal(Plan.read(recipe), null, name);
    assert.equal(JSON.stringify(good), text);
});

test('what is left under each piece is measured, whatever is below', async () => {
    const plate = () => box([130, 14, 80], [0, 0, 0]), pieces = [nano([-35, 0]), wire([[-35, 0], [40, 0]]), mini([35, 20])];
    const floorsOf = async (base, own = pieces) => (await dig(own, base)).floors;
    const expect = (floors, values, name) => floors.forEach((floor, index) =>
        values[index] === null ? assert.equal(floor, null, name) : near(floor, values[index], .02, name + ' ' + index));
    expect(await floorsOf(plate()), [5, 11.5, 4], 'a full plate');
    // A hollow plate: under its ceiling there is nothing.
    const hollow = plate();
    hollow.geometry.merge(new THREE.BoxGeometry(120, 4, 70).applyMatrix(new THREE.Matrix4().makeScale(1, -1, 1)), new THREE.Matrix4().makeTranslation(0, -2.5, 0));
    expect(await floorsOf(hollow, [wire([[-35, 0], [40, 0]])]), [5], 'a hollow plate');
    expect(await floorsOf(box([130, 9, 80], [0, 0, 0])), [0, 6.5, 0], 'a plate as thick as the room');
    expect(await floorsOf(box([130, 10.3, 80], [0, 0, 0])), [1.3, 7.8, .3], 'a thin floor');
    expect(await floorsOf(plate(), [...pieces, nano([0, 200])]), [5, 11.5, 4, null], 'a piece out of the solid');
    // A channel that comes out of a side has the same floor everywhere.
    expect(await floorsOf(plate(), [wire([[0, 0], [90, 0]])]), [11.5], 'out of a side');
});

test('another hole in the same solid counts in what is left, and only where it is', async () => {
    const left = async (height, pieces, others, side = 'bottom') => {
        const plate = box([130, height, 80], [0, 0, 0]), move = Plan.pose(side, Plan.opening(plate, side)), solid = Plan.seen(plate, move), tools = [];
        for (const other of others) tools.push(other.pieces ? (await dig(other.pieces, plate, other.side)).tool : other);
        return Plan.join(engine, {pieces, reach: solid.reach}, {move, solid, wall: .8, others: tools.map(tool => Plan.seen(tool, move))});
    };
    const expect = ({floors}, values, name) => floors.forEach((floor, index) => near(floor, values[index], .02, name + ' ' + index));
    const above = {pieces: [nano()], side: 'top'}, apart = wire([[-50, 30], [50, 30]]);
    expect(await left(24, [mini(), apart], []), [14, 21.5], 'alone');
    expect(await left(24, [mini(), apart], [above]), [5, 21.5], 'a board on the other side');
    expect(await left(18, [mini(), apart], [above]), [0, 15.5], 'where the two meet');
    expect(await left(19, [mini(), apart], [above]), [0, 16.5], 'where the two just touch');
    // On the same side: a channel that starts in the room of a board already there, one that stays inside it, and the same board again.
    const beside = {pieces: [nano()], side: 'bottom'};
    expect(await left(24, [wire([[0, 0], [0, 30]]), wire([[-10, 0], [10, 0]]), nano()], [beside]), [21.5, 21.5, 15], 'on the same side');
    assert.ok((await left(24, [wire([[-40, 11.6], [40, 11.6]])], [beside])).walls.length > 0, 'a thin wall between two drawings');
    // A hole with a defect is left out, and one that takes the whole solid away leaves nothing to measure.
    const open = box([20, 60, 20], [0, 0, 0]);
    open.geometry.faces.pop();
    expect(await left(24, [mini()], [open]), [14], 'a hole with a defect');
    expect(await left(24, [mini()], [box([300, 300, 300], [0, 0, 0])]), [14], 'a hole as big as the solid');
});

test('a piece on a curved or on a slanted side is measured where it digs', async () => {
    const shaped = (geometry, turn = [0, 0, 0]) => {
        const solid = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
        solid.rotation.set(...turn.map(THREE.Math.degToRad));
        solid.updateMatrixWorld(true);
        return solid;
    };
    const roof = new THREE.BoxGeometry(120, 50, 90);
    roof.vertices.filter(({y}) => y > 0).forEach(point => { point.z = 0; });
    roof.mergeVertices();
    const solids = {
        'a ball': [shaped(new THREE.SphereGeometry(40, 24, 16)), 'front'],
        'a cylinder': [shaped(new THREE.CylinderGeometry(40, 40, 100, 24)), 'front'],
        'a cylinder that lies': [shaped(new THREE.CylinderGeometry(30, 30, 120, 16), [0, 0, 90]), 'top'],
        'a plate that leans': [box([130, 16, 90], [0, 0, 0], [0, 0, 5]), 'top'],
        'a roof': [shaped(roof), 'top'],
        'the foot of a cone': [shaped(new THREE.CylinderGeometry(0, 50, 80, 32)), 'front', [0, -30]]
    };
    for (const [name, [solid, side, at]] of Object.entries(solids)) {
        const board = {...nano(at), pins: null, outlets: []};
        const {floors: [floor, out], move, result, error} = await dig([board, nano([0, 300])], solid, side);
        assert.ifError(error);
        assert.equal(out, null, name);
        // How far it is from the floor of the room, nine millimetres down, to the other side, in many points of it.
        const back = new THREE.Matrix4().getInverse(move), heights = [];
        for (let index = 0; index < 21 * 9; index++) {
            const [x, y] = [(index % 21 - 10) * 2.199 + .013, board.at[1] + (Math.floor(index / 21) - 4) * 2.322 + .017];
            const met = through(result, [[x, 60, -y], [x, -200, -y]], move).map(point => new THREE.Vector3(...point).applyMatrix4(back).y);
            if (Math.abs(met[0] + 9) < .01) heights.push(met[0] - met[met.length - 1]);
        }
        assert.ok(heights.length > 60, name);
        near(floor, Math.min(...heights), .1, name);
    }
});

test('the side where one works is told apart from the rest of its solid, also once it is dug', async () => {
    // How much of the rest, of the side, of the boards and of the channels there is, all of it and seen straight on, and how long the lines are.
    const shares = ({geometry, edges, border}) => {
        const {array} = geometry.attributes.position, all = [0, 0, 0, 0], ahead = [0, 0, 0, 0], [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
        for (const {start, count, materialIndex} of geometry.groups) for (let corner = start; corner < start + count; corner += 3) {
            [a, b, c].forEach((point, index) => point.fromArray(array, 3 * (corner + index)));
            const normal = b.sub(a).cross(c.sub(a)).divideScalar(2);
            all[materialIndex] += normal.length();
            ahead[materialIndex] += Math.max(0, normal.z);
        }
        const long = points => { let sum = 0; for (let i = 0; i < points.length; i += 6) sum += Math.hypot(...[0, 1, 2].map(part => points[i + part] - points[i + 3 + part])); return sum; };
        return {all, ahead, edges: long(edges), border: long(border)};
    };
    const look = (solid, side) => {
        const move = Plan.pose(side, Plan.opening(solid, side));
        return Side.sort(Plan.seen(solid, move));
    };
    const expect = (found, {rest, side, edges, border}, name) => [[found.all[0], rest], [found.all[1], side], [found.edges, edges], [found.border, border]]
        .forEach(([value, expected], index) => near(value, expected, .5, `${name} ${index}`));
    const plate = box([120, 16, 80], [0, 0, 0]), solidOf = geometry => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    expect(shares(look(plate, 'top')), {rest: 16000, side: 9600, edges: 464, border: 400}, 'a box from above');
    expect(shares(look(plate, 'left')), {rest: 25600 - 1280, side: 1280, edges: 864 - 192, border: 192}, 'a box from the left');
    // A round side goes on until it looks more elsewhere than here.
    const slice = 2 * 40 * Math.sin(Math.PI / 72), disc = 36 * 1600 * Math.sin(Math.PI / 36), drum = solidOf(new THREE.CylinderGeometry(40, 40, 30, 72));
    expect(shares(look(drum, 'front')), {rest: 2 * disc + 54 * 30 * slice, side: 18 * 30 * slice, edges: 2 * 54 * slice, border: 2 * 30 + 2 * 18 * slice}, 'a drum from the front');
    expect(shares(look(drum, 'top')), {rest: disc + 72 * 30 * slice, side: disc, edges: 72 * slice, border: 72 * slice}, 'a drum from above');
    // Of a stair, only the step that is dug.
    const stair = new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [120, 0], [120, 10], [40, 10], [40, 40], [0, 40]].map(at => new THREE.Vector2(...at))), {depth: 60, bevelEnabled: false});
    near(shares(look(solidOf(stair), 'top')).all[1], 80 * 60, .5, 'a stair');

    // Seen straight on, what was the side is now side, floors of the boards and floors of the channels.
    const pieces = [nano([-20, 15]), wire([[-50, -25], [50, -25]])], {result, move} = await dig(pieces, plate), {range} = look(plate, 'top');
    const {ahead: [rest, side, board, channel], border} = shares(Side.sort(Plan.seen(solidOf(result), move), {zones: Side.zonesOf(pieces), range}));
    near(rest, 0, .5, 'nothing else looks up');
    near(channel, 2.5 * 100 + Math.PI * 1.25 ** 2, .5, 'the channel');
    near(side + board + channel, 9600, .5, 'all of them');
    near(border, 400, .5, 'the line goes around the side, not around the pieces');
    assert.ok(board > 45 * 19, `${board} of the board`);
});

test('the walls a printer cannot make are found beside the pieces', async () => {
    const plate = box([130, 14, 80], [0, 0, 0]), wallsOf = async (...pieces) => (await dig(pieces, plate)).walls;
    assert.deepEqual(await wallsOf(wire([[-40, 0], [40, 0]])), []);
    // Two channels half a millimetre from each other, then one as close to the edge of the plate.
    for (const walls of [await wallsOf(wire([[-40, 0], [40, 0]]), wire([[-40, 3], [40, 3]])), await wallsOf(wire([[-40, 38.25], [40, 38.25]]))]) {
        assert.ok(walls.length > 0);
        for (const [x, y] of walls.flat(2)) assert.ok(Math.abs(x) < 46 && (y > 1 && y < 2 || y > 39 && y < 40.1), 'a wall at ' + [x, y]);
    }
    assert.deepEqual(await wallsOf(wire([[-40, 0], [40, 0]]), wire([[-40, 3.6], [40, 3.6]])), []);
});

test('a hole at the end of a channel comes out on the other side, a little narrower than the channel', async () => {
    const plate = box([130, 14, 80], [0, 0, 0]), points = [[-30, 0], [30, 0]];
    const volumeWith = async through => { const {result, error} = await dig([wire(points, {through})], plate); assert.ifError(error); return 130 * 14 * 80 - volumeOf(result); };
    const closed = await volumeWith([false, false]), disc = Math.PI * 1.2 ** 2 * 11.5;
    near(closed, 2.5 * (60 * 2.5 + Math.PI * 1.25 ** 2), 1, 'the channel');
    near(await volumeWith([true, false]) - closed, disc, 2, 'one hole');
    near(await volumeWith([true, true]) - closed, 2 * disc, 4, 'two holes');
});

// What a line through a solid meets, from one point to another.
const crossed = (solid, from, to) => {
    const mesh = new THREE.Mesh(solid, new THREE.MeshBasicMaterial({side: THREE.DoubleSide})), [start, end] = [from, to].map(point => new THREE.Vector3(...point));
    return new THREE.Raycaster(start, end.clone().sub(start).normalize(), 0, start.distanceTo(end)).intersectObject(mesh).map(({point}) => point.toArray());
};
// The same, from one point of the plan to another.
const through = (geometry, way, move) => crossed(geometry, ...way.map(point => new THREE.Vector3(...point).applyMatrix4(move).toArray()));

test('a hole ends at the workplane, where the CAD would lift it, or lower if its solid goes further down', async () => {
    const pierced = [wire([[-30, 0], [30, 0]], {through: [false, true]})], out = [wire([[0, -20], [0, -50]])];
    const lowest = async (pieces, base, side) => {
        const {tool, error} = await dig(pieces, base, side);
        assert.ifError(error);
        return new THREE.Box3().setFromPoints(tool.geometry.vertices).min.y;
    };
    near(await lowest(pierced, box([130, 14, 80], [0, 7, 0])), 0, 3e-5, 'a plate on the workplane');
    near(await lowest(out, box([130, 80, 14], [0, 40, 0]), 'front'), 0, 3e-5, 'a channel that goes out below');
    near(await lowest(pierced, box([130, 14, 80], [0, 30, 0])), 22, 3e-5, 'a plate above it');
    near(await lowest(pierced, box([130, 14, 80], [0, 0, 0])), -7, 3e-5, 'a plate that goes under it');
    // Lifted and put down again, the hole still comes out on the other side.
    for (const side of ['top', 'bottom']) for (const height of [14, 14.3, 9.7, 33.35, 200.1]) {
        const plate = box([130, height, 80], [0, height / 2, 0]), {tool} = await dig(pierced, plate, side);
        const low = Math.min(...tool.geometry.vertices.map(({y}) => y));
        for (const lift of [-low, .1 + .2 - .3 - low, 1 / 3 + 1 / 3 - 2 / 3 - low]) {
            tool.position.y = lift;
            tool.updateMatrixWorld(true);
            const {geometry} = await engine.run('subtract', plate, tool, {});
            assert.deepEqual(crossed(geometry, [30.2, -5, .1], [30.2, height + 5, .1]), [], `${side}, height ${height}, lifted by ${lift}`);
        }
    }
});

test('only what lies on the workplane goes beyond it, not the side of a pin that ends just before', async () => {
    const wall = box([130, 80, 24], [0, 40, 0]), {hole, tool} = await dig([nano([25, -20], 270)], wall, 'front');
    const {cut} = tool.userData.wiring, beyond = ({z}) => z + cut.level, longer = hole.clone(); // In the plan, here, down is z.
    assert.ok(hole.vertices.some(point => Math.abs(beyond(point) + .01) < 1e-3), 'a pin ends a hundredth of a millimetre before');
    Plan.lengthen(longer, tool.userData.wiring);
    const added = longer.vertices.slice(hole.vertices.length).map(beyond).filter(height => height > .01);
    assert.ok(added.length > 4);
    added.forEach(height => near(height, .1, 1e-4, 'a new point'));
    // With another hole beside it, the CAD joins the two before digging.
    const other = box([6, 6, 60], [-40, 60, 0]);
    other.hole = true;
    await engine.run('union', tool, other, {});
});

test('dug from below, a solid that was turned is left with no film on the opening', async () => {
    // A turn leaves the corners of the bottom a few 1e-15 above or below zero: here in every way.
    for (let corners = 0; corners < 16; corners++) {
        const plate = box([130, 14, 80], [0, 0, 0]);
        plate.geometry.translate(0, 7, 0);
        plate.geometry.vertices.filter(({y}) => y < 1).forEach((point, index) => { point.y = corners >> index & 1 ? 3.6e-15 : -3.6e-15; });
        const {result, error} = await dig([wire([[-30, 0], [30, 0]])], plate, 'bottom');
        assert.ifError(error);
        assert.deepEqual(crossed(result, [3, -5, .1], [3, 2, .1]), [], 'corners ' + corners);
    }
});

test('an imported solid, which the CAD moves a little before cutting it, is left with no film where the hole comes out', async () => {
    const flat = [130, 16, 90], sizes = {top: flat, bottom: flat, front: [130, 90, 16], back: [130, 90, 16], left: [16, 90, 130], right: [16, 90, 130]};
    // From out of the solid to the channel: by its opening, by the hole at its end, by the edge of the solid and, on a side that stands, by the workplane.
    const ways = [[[-20.1, 9, .1], [-20.1, -2, .1]], [[20.1, -20, .1], [20.1, 9, .1]], [[80, -1.1, -20.1], [0, -1.1, -20.1]], [[-40.1, -1.1, 50], [-40.1, -1.1, 21]]];
    const pieces = [wire([[-30, 0], [20, 0]], {through: [false, true]}), wire([[-5, 20], [90, 20]]), wire([[-40, -20], [-40, -60]])];
    // Each way a file can lie: the CAD moves its solid along the third axis of the file.
    for (const turn of [[0, 0, 0], [180, 0, 0], [90, 0, 0], [-90, 0, 0], [0, 90, 0], [0, -90, 0], [-45, 0, 0]]) for (const [side, size] of Object.entries(sizes)) {
        const plate = box(size, [3, size[1] / 2, -4], turn), other = box([10, 10, 10], [3, size[1] + 5, -4]), name = `${side}, turned by ${turn}`;
        plate.geometry.applyMatrix(new THREE.Matrix4().getInverse(new THREE.Matrix4().makeRotationFromEuler(plate.rotation)));
        plate.geometry.type = 'ImportedGeometry';
        const {result, tool, move, error} = await dig(pieces, plate, side);
        assert.ifError(error);
        // The same hole when the solid is first joined to another one.
        const {geometry: joined} = await engine.run('union', plate, other, {}), two = await engine.run('subtract', new THREE.Mesh(joined), tool, {});
        for (const solid of [result, side === 'top' ? result : two.geometry]) for (const way of side === 'top' || side === 'bottom' ? ways.slice(0, 3) : ways) {
            assert.deepEqual(through(solid, way, move), [], name + ', from ' + way[0]);
        }
    }
    // Mirrored with Isometrie, a hole is no longer the one that was drawn, but it opens the solid all the same.
    const lying = box([130, 16, 90], [0, 8, 0], [-90, 0, 0]);
    lying.geometry.applyMatrix(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    lying.geometry.type = 'ImportedGeometry';
    const {tool: mirrored} = await dig(pieces, lying, 'bottom');
    mirrored.geometry.applyMatrix(new THREE.Matrix4().makeScale(-1, 1, 1));
    mirrored.geometry.faces.forEach(face => { [face.a, face.b] = [face.b, face.a]; });
    assert.equal(Plan.place(mirrored.userData.wiring, mirrored.geometry).matches, false);
    const {geometry: opened} = await engine.run('subtract', lying, mirrored, {}), up = Plan.pose('bottom', new THREE.Vector3());
    const seen = new THREE.Matrix4().makeScale(-1, 1, 1).multiply(up);
    for (const way of ways.slice(0, 3)) assert.deepEqual(through(opened, way, seen), [], 'mirrored, from ' + way[0]);
});

// A solid as it comes from a file. Its third axis, along which the CAD moves it before cutting it, looks that way.
const axes = [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]];
function imported(solid, axis) {
    const way = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...axis)), turn = new THREE.Matrix4().makeRotationFromQuaternion(way);
    const mesh = new THREE.Mesh(solid.geometry.clone().applyMatrix(new THREE.Matrix4().getInverse(turn).multiply(solid.matrixWorld)), new THREE.MeshBasicMaterial());
    mesh.geometry.type = 'ImportedGeometry';
    mesh.applyMatrix(turn);
    mesh.updateMatrixWorld(true);
    return mesh;
}

const room = (at, depth, outlets = []) => ({...mini(at), model: 'other', length: yours(30), width: yours(20), depth: yours(depth), outlets});

test('a piece that ends level with its solid is open there', async () => {
    const plate = box([130, 16, 80], [0, 8, 0]), down = [[-30.1, 9, .1], [-30.1, -40, .1]];
    const outlet = {from: 'yours', side: 'back', centre: 15, width: 8, height: 4, length: 10};
    // A ceiling of four millimetres on two walls.
    let hollow = box([130, 4, 80], [0, 18, 0]);
    for (const z of [38, -38]) hollow = new THREE.Mesh((await engine.run('union', hollow, box([130, 18, 4], [0, 9, z]), {})).geometry);
    const cases = {
        'a room as deep as the solid': [plate, [room([-30, 0], 16)], down],
        'a room deeper than the solid': [plate, [room([-30, 0], 20)], down],
        'a room as deep as a ceiling': [hollow, [room([-30, 0], 4)], down],
        'a hole at the end of a channel': [plate, [wire([[-70, 0], [-30, 0]], {through: [false, true]})], down],
        'an outlet as long as the way to the edge': [plate, [room([0, 19], 6, [outlet])], [[.1, -1.9, -50], [.1, -1.9, -20]]]
    };
    for (const [name, [solid, pieces, way]] of Object.entries(cases)) for (const axis of axes) {
        const {result, move, error} = await dig(pieces, imported(solid, axis)), words = `${name}, moved along ${axis}`;
        assert.equal(error, undefined, words);
        assert.deepEqual(through(result, way, move), [], words);
    }
});

test('turned together with its hole, a solid is open where the hole was as deep as it', async () => {
    const standing = box([130, 80, 16], [0, 40, 0]), {tool, move} = await dig([room([-30, 0], 16)], standing, 'front');
    for (let angle = 5; angle < 180; angle += 25) { // A turn takes the corners of both a rounding away from where they were.
        const turn = new THREE.Matrix4().makeRotationY(THREE.Math.degToRad(angle)), [solid, hole] = [standing, tool].map(mesh => mesh.clone());
        for (const mesh of [solid, hole]) {
            mesh.applyMatrix(turn);
            mesh.updateMatrixWorld(true);
        }
        hole.hole = true;
        const {geometry} = await engine.run('subtract', solid, hole, {});
        assert.deepEqual(through(geometry, [[-30.1, 9, .1], [-30.1, -40, .1]], turn.clone().multiply(move)), [], 'turned by ' + angle);
    }
});

test('a drawing on a solid that was stood on another edge is open where the workplane cuts it', async () => {
    // How much the solid was turned, and the channel that goes out of the edge it stands on.
    for (const [turn, end] of [[0, [0, -60]], [90, [-90, 0]], [180, [0, 60]], [-90, [90, 0]]]) {
        const plate = box([130, 80, 16], [0, turn % 180 ? 65 : 40, 0], [0, 0, turn]);
        const move = plate.matrixWorld.clone().multiply(Plan.pose('front', new THREE.Vector3(0, 0, 8))), solid = Plan.seen(plate, move);
        const {hole, wiring} = await Plan.join(engine, {pieces: [wire([[0, 0], end])], reach: solid.reach}, {move, solid, wall: .8});
        const tool = new THREE.Mesh(hole, new THREE.MeshBasicMaterial()), [x, y] = end;
        Object.assign(tool, {hole: true, userData: {wiring}});
        tool.applyMatrix(move);
        tool.updateMatrixWorld(true);
        near(new THREE.Box3().setFromObject(tool).min.y, 0, 3e-5, 'the workplane');
        for (const axis of axes) {
            const {geometry} = await engine.run('subtract', imported(plate, axis), tool, {});
            assert.deepEqual(through(geometry, [[x + .1, -1.1, .1 - y], [0, -1.1, 0]], move), [], `turned by ${turn}, moved along ${axis}`);
        }
    }
});

test('a solid whose triangles look inwards is dug like the others, on the side that was chosen', async () => {
    const wrong = box([130, 14, 80], [0, 7, 0]);
    wrong.geometry.faces.forEach(face => { [face.a, face.b] = [face.b, face.a]; });
    assert.ok(volumeOf(wrong.geometry) < 0);
    for (const side of Object.keys(Plan.sides)) assert.deepEqual(list(Plan.opening(wrong, side)), list(Plan.opening(box([130, 14, 80], [0, 7, 0]), side)), side);
    for (const side of ['top', 'bottom']) {
        const pieces = [nano(), wire([[0, 0], [90, 0]])], {result, floors, error} = await dig(pieces, wrong, side), right = await dig(pieces, box([130, 14, 80], [0, 7, 0]), side);
        assert.ifError(error);
        near(volumeOf(result), volumeOf(right.result), .5, side);
        assert.deepEqual(floors, right.floors);
    }
});

test('a channel that goes back over its line keeps all its stretches', async () => {
    const plate = box([130, 14, 80], [0, 0, 0]);
    for (const points of [[[0, 0], [40, 0], [-40, 0]], [[0, 0], [40, 0], [-40, .5]], [[-40, 0], [40, 0], [-40, 0], [40, 0]]]) {
        const {result, hole, error} = await dig([wire(points)], plate);
        assert.ifError(error);
        assert.equal(measure(hole).open, 0);
        const {min, max} = new THREE.Box3().setFromPoints(hole.vertices);
        near(max.x - min.x, 82.5, .05, 'from end to end');
        assert.ok(130 * 14 * 80 - volumeOf(result) > 2.5 * 2.5 * 80);
    }
});

test('a solid with a defect is not measured, and the pieces are joined all the same', async () => {
    const plate = box([130, 14, 80], [0, 0, 0]), pieces = [nano()];
    const broken = Plan.seen(plate, Plan.pose('top', new THREE.Vector3(0, 7, 0)));
    broken.triVerts = broken.triVerts.slice(3);
    const {positions, floors, walls} = await engine.joinWiring({pieces: Plan.shapes({pieces, reach: 15}), base: broken, wall: .8});
    assert.ok(positions.length > 0);
    assert.deepEqual([floors, walls], [null, []]);
    const alone = await engine.joinWiring({pieces: Plan.shapes({pieces, reach: 15})});
    assert.equal(alone.positions.length, positions.length);
    // Something that is not a plan is refused, and the next plan works.
    await assert.rejects(engine.joinWiring({pieces: [{areas: [], solids: [{positions: new Float32Array([0, 0, 0, 5, 0, 0, 0, 5, 0]), triVerts: new Uint32Array([0, 1, 2])}]}]}));
    assert.ok((await engine.joinWiring({pieces: Plan.shapes({pieces, reach: 15})})).positions.length > 0);
});

test('the handles of a hole are locked, but it is not a measuring tool', () => {
    const {MeasurementCalibration: lock} = THREE, union = children => ({geometry: {type: 'BooledGeometry'}, children});
    const hole = {geometry: {type: 'ImportedGeometry'}, userData: {wiring: {version: 1}}, children: []};
    for (const solid of [hole, union([hole]), union([union([hole])])]) {
        assert.deepEqual([lock.protects(solid), lock.holdsWiring(solid), lock.holdsTool(solid)], [true, true, false]);
    }
    assert.equal(lock.state(hole), 'free');
    // A drawing that cannot be read still belongs to a hole.
    assert.equal(lock.protects({...hole, userData: {wiring: {version: 9}}}), true);
    for (const userData of [{}, undefined]) assert.equal(lock.protects({...hole, userData}), false);
    assert.equal(lock.protects(null), false);
});

test('every language has the texts of the workspace, with the same values inside, and none is left over', () => {
    const folder = 'js/i18n/locales/catalogs';
    const texts = file => [...read(path.join(folder, file)).matchAll(/"wiring\.([^"]+)": "((?:[^"\\]|\\.)*)"/g)].map(([, key, text]) => [key, text]);
    const values = list => list.map(([key, text]) => [key, (text.match(/\{\{\w+\}\}/g) || []).sort().join()]);
    const files = fs.readdirSync(path.join(root, folder)).filter(file => file.endsWith('.js')), italian = texts('it.js');
    assert.equal(files.length, 11);
    for (const file of files) {
        assert.deepEqual(values(texts(file)), values(italian), file);
        assert.ok(texts(file).every(([, text]) => text.trim()), file);
    }
    const asked = (file, pattern) => [...read(file).matchAll(pattern)].map(([, key]) => key);
    const known = new Set([
        ...asked('includes/wiring-workspace.php', /'wiring\.([\w.-]*\w)'/g), ...asked('index.php', /'wiring\.([\w.-]*\w)'/g),
        ...asked('js/wiring-controllers.js', /\btext\('([\w.-]*\w)'/g), ...asked('js/meshproperties-controllers.js', /"wiring\.(\w+)"/g),
        ...Object.keys(Plan.sides).map(side => 'side.' + side), ...Room.sides.map(side => 'edge.' + side),
        ...['maker', 'yours', 'start'].map(name => 'from.' + name), ...['diameter', 'height', 'post', 'postHeight'].map(name => 'pin.' + name),
        ...['invalid', 'outletOutside', 'outletsTouch', 'pinOutside', 'pinsTouch'].map(name => 'problem.' + name),
        ...['thin', 'pierces', 'outside'].flatMap(state => [state, 'short.' + state]), 'floor', 'broken.solid', 'broken.calculation',
        ...['start', 'pick', 'first', 'next', 'board', 'channel'].map(name => 'help.' + name), ...['side', 'add', 'insert'].map(name => 'step.' + name),
        'changed', 'unreadable', 'other', ...Object.keys(Room.boards).filter(model => !Room.boards[model].name)
    ]);
    assert.deepEqual([...known].sort(), italian.map(([key]) => key).sort());
});
