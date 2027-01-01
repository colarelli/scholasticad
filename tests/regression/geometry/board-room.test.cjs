'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');

const THREE = global.THREE = require('../../../lib/threejs/three.js');
require('../../../js/helpers/BoardRoom.js');
const Room = THREE.BoardRoom;
const copy = value => JSON.parse(JSON.stringify(value));
const yours = value => ({value, from: 'yours'});

// Every edge must be walked once in each direction, and no triangle may be flat.
function measure(shape) {
    const edges = new Map();
    let volume = 0;
    let thinnest = Infinity;
    for (const [a, b, c] of shape.faces) {
        const [p, q, r] = [a, b, c].map(index => shape.vertices[index]);
        volume += p.dot(q.clone().cross(r)) / 6;
        const longest = Math.max(p.distanceTo(q), q.distanceTo(r), r.distanceTo(p));
        thinnest = Math.min(thinnest, q.clone().sub(p).cross(r.clone().sub(p)).length() / longest);
        for (const edge of [[a, b], [b, c], [c, a]]) {
            edges.set(edge.join('>'), (edges.get(edge.join('>')) || 0) + 1);
        }
    }
    const open = [...edges].filter(([edge, count]) => count !== 1 || edges.get(edge.split('>').reverse().join('>')) !== 1);
    return {volume, open: open.length, thinnest};
}

// The same count made by hand: the box, plus the outlets, less the posts and the pins.
function expectedVolume(recipe) {
    const [length, width, depth, clearance] = ['length', 'width', 'depth', 'clearance'].map(key => recipe[key].value);
    const round = radius => 16 * radius * radius * Math.sin(Math.PI / 16);
    const [x, y] = [length / 2 + clearance, width / 2 + clearance];
    let volume = 4 * x * y * depth;
    for (const outlet of recipe.outlets) volume += outlet.width * Math.min(outlet.height, depth) * outlet.length;
    const {at = [], diameter, height, post, postHeight} = recipe.pins || {};
    at.forEach(([px, py], index) => {
        // The narrowest passage beside the post must keep 0.4 mm.
        const others = at.filter((_, other) => other !== index).map(([ox, oy]) => (Math.hypot(ox - px, oy - py) - 0.4) / 2);
        const wide = Math.min(post / 2, x - Math.abs(px - length / 2) - 0.4, y - Math.abs(py - width / 2) - 0.4, ...others);
        const thin = Math.min(diameter / 2, wide - 0.15);
        const low = Math.min(postHeight, depth - 0.8);
        volume -= round(wide) * low + round(thin) * Math.min(height, depth - 0.4 - low);
    });
    return volume;
}

function assertRoom(recipe, name) {
    assert.equal(Room.problem(recipe), null, name + ': ' + JSON.stringify(recipe));
    const {volume, open, thinnest} = measure(Room.shape(recipe));
    const expected = expectedVolume(recipe);
    assert.equal(open, 0, name + ' is open: ' + JSON.stringify(recipe));
    assert.ok(thinnest > 1e-7, name + ' has a flat triangle: ' + JSON.stringify(recipe));
    assert.ok(Math.abs(volume - expected) < 1e-6 * expected, name + ': ' + volume + ' ≠ ' + expected + ' ' + JSON.stringify(recipe));
}

// A longer look at rare recipes: SCHAD_ROOM_RECIPES=5000 SCHAD_ROOM_SEED=11
const many = Number(process.env.SCHAD_ROOM_RECIPES) || 250;
let seed = Number(process.env.SCHAD_ROOM_SEED) || 7;
const any = (low, high) => low + (high - low) * ((seed = seed * 16807 % 2147483647) / 2147483647);
// Fields give round numbers, and their ends are where shapes go wrong.
const within = ({min, max}) => {
    const kind = any(0, 4);
    return kind < 1 ? min : kind < 2 ? max : Math.round(any(min, max) * 100) / 100;
};
const pick = list => list[Math.floor(any(0, list.length))];

function anyRecipe() {
    const {limits} = Room;
    const recipe = Room.recipe(pick(Object.keys(Room.boards)));
    for (const key of ['length', 'width', 'depth', 'clearance']) recipe[key] = yours(within(limits[key]));
    recipe.pins = null;
    recipe.outlets = [];
    for (let count = Math.floor(any(0, 7)); count > 0; count--) {
        const outlet = {from: 'yours', side: pick(Room.sides)};
        for (const key of ['width', 'height', 'length']) outlet[key] = within(limits.outlets[key]);
        outlet.centre = within({min: 0, max: recipe[Room.along(outlet.side)].value});
        recipe.outlets.push(outlet);
        if (Room.problem(recipe)) recipe.outlets.pop();
    }
    if (any(0, 1) > 0.3) {
        recipe.pins = {from: 'yours', at: []};
        for (const key of ['diameter', 'height', 'post', 'postHeight']) recipe.pins[key] = within(limits.pins[key]);
        for (let count = Math.floor(any(1, 9)); count > 0; count--) {
            recipe.pins.at.push(['length', 'width'].map(key => within({min: 1, max: recipe[key].value - 1})));
            // A pin in line with the edge of an outlet is a hard case for the triangles.
            const outlet = recipe.outlets[0];
            if (outlet && any(0, 1) > 0.5) {
                const axis = Room.along(outlet.side) === 'length' ? 0 : 1;
                recipe.pins.at[recipe.pins.at.length - 1][axis] = outlet.centre - outlet.width / 2;
            }
            if (Room.problem(recipe)) recipe.pins.at.pop();
        }
        if (!recipe.pins.at.length) recipe.pins = null;
    }
    return recipe;
}

test('every board starts with a closed room of the right volume', () => {
    assert.ok(Object.keys(Room.boards).length > 0);
    for (const model of Object.keys(Room.boards)) {
        const recipe = Room.recipe(model);
        assertRoom(recipe, model);
        const size = new THREE.Box3().setFromPoints(Room.shape(recipe).vertices);
        assert.ok(Math.abs(size.max.y) < 1e-12 && Math.abs(size.min.y + recipe.depth.value) < 1e-9, 'the opening is at the origin');
    }
    const nano = Room.recipe('nano-r4');
    assert.deepEqual([nano.length, nano.width], [{value: 43.18, from: 'maker'}, {value: 17.78, from: 'maker'}]);
    assert.ok(Math.abs(measure(Room.shape(nano)).volume - 12260.022) < 0.001);
    // Changing one recipe must not change the next one.
    nano.pins.at[0][0] = 9;
    nano.outlets[0].width = 3;
    assert.notDeepEqual(Room.recipe('nano-r4'), nano);
});

test('every value admitted by the fields makes a closed room of the right volume', () => {
    let pins = 0;
    let outlets = 0;
    for (let count = 0; count < many; count++) {
        const recipe = anyRecipe();
        assertRoom(recipe, 'recipe ' + count);
        pins += recipe.pins ? recipe.pins.at.length : 0;
        outlets += recipe.outlets.length;
    }
    assert.ok(pins > many && outlets > many, 'the recipes are varied: ' + pins + ' pins, ' + outlets + ' outlets');
});

test('an outlet lies on its side and goes out of the board', () => {
    const ends = {front: ['z', 1], back: ['z', -1], right: ['x', 1], left: ['x', -1]};
    for (const side of Room.sides) {
        const recipe = Room.recipe('nano-r4');
        recipe.outlets = [{from: 'yours', side, centre: 5, width: 6, height: 4, length: 20}];
        const [axis, sign] = ends[side];
        const across = axis === 'x' ? 'z' : 'x';
        const half = recipe[axis === 'x' ? 'length' : 'width'].value / 2 + 1;
        const tip = Room.shape(recipe).vertices.filter(vertex => vertex[axis] * sign > half + 1);
        assert.ok(tip.length && tip.every(vertex => Math.abs(vertex[axis] * sign - half - 20) < 1e-9), side);
        // The centre is counted from the lower left corner of the board, seen from above.
        const middle = across === 'x' ? 5 - recipe.length.value / 2 : recipe.width.value / 2 - 5;
        for (const vertex of tip) assert.ok(Math.abs(Math.abs(vertex[across] - middle) - 3) < 1e-9, side);
    }
});

test('a post next to a wall gets narrower instead of touching it', () => {
    const recipe = Room.recipe('nano-r4');
    recipe.clearance = yours(0);
    recipe.pins = {from: 'yours', diameter: 3, height: 2, post: 12, postHeight: 2, at: [[1, 1], [42.18, 16.78], [20, 8]]};
    const {vertices} = Room.shape(recipe);
    const [x, z] = [recipe.length.value / 2, recipe.width.value / 2];
    const posts = vertices.filter(vertex => Math.abs(vertex.y + 7) < 1e-9);
    assert.equal(posts.length, 3 * 64);
    for (const vertex of posts) {
        assert.ok(x - Math.abs(vertex.x) > 0.399 && z - Math.abs(vertex.z) > 0.399, JSON.stringify(vertex));
    }
});

test('what does not fit is named', () => {
    const with_ = change => { const recipe = Room.recipe('nano-r4'); change(recipe); return Room.problem(recipe); };
    assert.equal(with_(() => {}), null);
    assert.equal(with_(recipe => { recipe.width = yours(12); recipe.pins = null; }), 'outletOutside');
    assert.equal(with_(recipe => recipe.outlets.push({...recipe.outlets[0]})), 'outletsTouch');
    assert.equal(with_(recipe => { recipe.length = yours(30); }), 'pinOutside');
    assert.equal(with_(recipe => recipe.pins.at.push([2, 2])), 'pinsTouch');
    assert.equal(with_(recipe => { recipe.depth = yours(null); }), 'invalid');
});

test('“Altra scheda” starts from the measures in view, without pins', () => {
    const nano = Room.recipe('nano-r4');
    nano.depth = yours(12);
    const other = Room.other(nano);
    assert.equal(Room.problem(other), null);
    assert.equal(other.model, 'other');
    assert.equal(other.pins, null);
    // The maker measured another board.
    assert.deepEqual([other.length, other.width], [{value: 43.18, from: 'start'}, {value: 17.78, from: 'start'}]);
    assert.deepEqual(other.depth, yours(12));
    assert.deepEqual(other.outlets, nano.outlets);
    assert.equal(nano.model, 'nano-r4');
    assert.ok(nano.pins);
});

test('pins and outlets are added where there is a place, and taken away', () => {
    const other = Room.other(Room.recipe('nano-r4'));
    let next = other;
    for (let count = 1; count <= Room.limits.pins.count; count++) {
        next = Room.withPin(next);
        assert.equal(next.pins.at.length, count);
        assertRoom(next, count + ' pins');
    }
    assert.deepEqual(next.pins.at.slice(0, 4), [[2.5, 2.5], [40.68, 2.5], [2.5, 15.280000000000001], [40.68, 15.280000000000001]]);
    assert.equal(next.pins.from, 'start');
    assert.equal(Room.withPin(next), null);
    assert.deepEqual(Room.withoutPin(Room.withPin(other), 0), other);
    assert.equal(Room.withoutPin(next, 1).pins.at.length, Room.limits.pins.count - 1);

    next = {...other, outlets: []};
    for (let count = 1; count <= 6; count++) {
        next = Room.withOutlet(next);
        assert.equal(next.outlets.length, count);
        assertRoom(next, count + ' outlets');
    }
    assert.deepEqual(next.outlets.slice(0, 4).map(outlet => outlet.side), ['right', 'left', 'front', 'back']);
    assert.deepEqual(Room.withoutOutlet(next, 5), Room.withoutOutlet(Room.withOutlet(Room.withoutOutlet(next, 5)), 5));
    const tiny = {...other, length: yours(10), width: yours(10), outlets: []};
    assertRoom(Room.withOutlet(Room.withPin(tiny)), 'the smallest board');
});

test('on a smaller board the outlets still fit', () => {
    const {limits} = Room, {min, max} = limits.length;
    for (const size of [min, 12, 17.78, max]) for (const clearance of [0, 1, 5]) for (const side of Room.sides) for (const centre of [-20, 3, 60]) {
        const next = Room.other(Room.recipe('nano-r4'));
        Object.assign(next, {length: yours(size), width: yours(size), clearance: yours(clearance)});
        next.outlets = [{from: 'yours', side, centre, width: 13, height: 8, length: 20}];
        assertRoom(Room.fitOutlets(next), [size, clearance, side, centre].join());
        assert.equal(next.outlets[0].width, Math.min(13, size + 2 * clearance - .8));
    }
    // What already fits is left as it is.
    const nano = Room.recipe('nano-r4');
    assert.deepEqual(Room.fitOutlets(copy(nano)), nano);
});

test('a measure changed by hand becomes the user’s own, the others keep their origin', () => {
    const before = Room.recipe('nano-r4');
    const next = Room.withOutlet(before);
    next.depth.value = 12;
    next.pins.at[2][0] = 1.5;
    next.outlets[0].side = 'left';
    Room.claim(next, before);
    assert.deepEqual([next.length.from, next.width.from, next.depth.from, next.clearance.from], ['maker', 'maker', 'yours', 'start']);
    assert.equal(next.pins.from, 'yours');
    assert.deepEqual(next.outlets.map(outlet => outlet.from), ['yours', 'start']);
    assert.deepEqual(Room.claim(copy(before), before), before);
    next.depth.value = before.depth.value;
    assert.equal(Room.claim(next, before).depth.from, 'start', 'put back as it was');
});
