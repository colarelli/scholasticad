'use strict';

const assert = require('node:assert/strict');
const {readFileSync, readdirSync} = require('node:fs');
const path = require('node:path');
const {before, test} = require('node:test');
const {pathToFileURL} = require('node:url');
const vm = require('node:vm');

const root = path.resolve(__dirname, '../../..');
const workers = path.join(root, 'js/workers');
const read = file => readFileSync(file, 'utf8');
const minimum = .8;
let kernel, checkProject, compareStrokes;

before(async () => {
    const {default: factory} = await import(pathToFileURL(path.join(root, 'lib/manifold/manifold.js')));
    kernel = await factory();
    kernel.setup();
    ({checkProject, compareStrokes} = vm.runInNewContext(['print-check.js', 'project-check.js']
        .map(name => read(path.join(workers, name))).join('\n') + '\n({checkProject, compareStrokes});'));
});

// Y points up, as in the workspace, and every solid stands on its base.
function solid(shape, extra) {
    const {vertProperties, triVerts} = shape.getMesh();
    return {positions: Float64Array.from(vertProperties), indices: triVerts, ...extra};
}
const box = (x, base, z, width, height, depth, extra) =>
    solid(kernel.Manifold.cube([width, height, depth]).translate([x - width / 2, base, z - depth / 2]), extra);
const cube = (x = 0, base = 0, z = 0, extra) => box(x, base, z, 20, 20, 20, extra);
const upright = shape => shape.rotate([-90, 0, 0]);

const near = (actual, expected, tolerance) =>
    assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} instead of ${expected} ± ${tolerance}`);

function check(objects, options) {
    const {pieces, notices} = checkProject(kernel, objects, {minWidth: minimum, bed: [250, 200, 190], ...options});
    return {pieces, notices, count: pieces.length, types: Array.from(notices, ({type}) => type).join(' '),
        places: type => notices.filter(notice => notice.type === type).flatMap(({places}) => [...places])};
}

const table = (top, ...legs) => [box(0, top, 0, 60, 4, 40),
    ...legs.map((height, index) => box(index % 2 ? 25 : -25, 0, index < 2 ? -15 : 15, 6, height, 6))];

test('pieces are what the printer will leave on its bed, not the solids of the project', () => {
    assert.deepEqual([check([]).count, check([cube()]).count, check([cube(), cube(50)]).count], [0, 1, 2]);
    // Side by side, one inside the other, or so close that the slicer joins them.
    for (const x of [20, 15, 0, 20.01, 20.02]) {
        const {count, types} = check([cube(), cube(x)]);
        assert.deepEqual([count, types], [1, ''], `${x} mm`);
    }
    // Six pawns are six pieces and nothing to report.
    const pawns = Array.from({length: 6}, (_, index) => solid(upright(kernel.Manifold.cylinder(15, 6, 3, 32)).translate([index * 20, 0, 0])));
    assert.deepEqual([check(pawns).count, check(pawns).types], [6, '']);
    const [first, second] = check([cube(), cube(50)]).pieces;
    assert.deepEqual([...first.objects, ...second.objects].sort(), [0, 1]);
    assert.equal(first.mesh.indices.length, 36);
});

test('a gap is reported once, with its measure and the smaller piece to move', () => {
    for (const gap of [.05, .2, .6, .99]) {
        const {count, places, types} = check([cube(), box(10 + gap + 5, 0, 0, 10, 20, 20)]);
        assert.deepEqual([count, types], [2, 'near'], `${gap} mm`);
        const [place, ...others] = places('near');
        assert.equal(others.length, 0);
        near(place.gap, gap, .01);
        near(place.point[0], 10 + gap / 2, .02);
        near(Math.abs(place.direction[0]), 1, .01);
        assert.deepEqual([...place.objects], [1]);
    }
    assert.equal(check([cube(), cube(21.01)]).types, '');

    // A short leg is one gap; a top that touches no leg is one gap for each leg.
    const short = check(table(30, 30, 30, 30, 29.4));
    assert.deepEqual([short.count, short.types], [2, 'near']);
    assert.deepEqual([...short.places('near')[0].objects], [4]);
    assert.equal(check(table(30, 30, 30, 30, 30)).count, 1);
    const loose = check(table(30.6, 30, 30, 30, 30));
    assert.deepEqual([loose.count, loose.types, loose.places('near').length], [5, 'near', 4]);
});

test('an edge or a point does not hold two pieces together', () => {
    const ball = solid(kernel.Manifold.sphere(10, 64).translate([0, 30, 0]));
    for (const other of [cube(20, 0, 20), cube(20, 20, 20), cube(20.02, 0, 20.02), ball]) {
        const {count, types, places} = check([cube(), other]);
        assert.deepEqual([count, types], [2, 'touch']);
        assert.ok(places('touch')[0].gap <= .03);
    }
    // Turned together, two solids that share a face still share it.
    for (const angle of [7, 33, 61]) {
        const turned = [-10, 10].map(x => solid(kernel.Manifold.cube([20, 20, 20]).translate([x - 10, 0, 0]).rotate([0, angle, 0])));
        assert.deepEqual([check(turned).count, check(turned).types], [1, ''], `${angle}°`);
    }
});

test('letters keep their gaps, while a union that leaves one is reported', () => {
    const pair = gap => solid(kernel.Manifold.compose([kernel.Manifold.cube([5, 5, 5]),
        kernel.Manifold.cube([5, 5, 5]).translate([5 + gap, 0, 0])]));
    assert.deepEqual([check([pair(.4)]).count, check([pair(.4)]).types], [2, '']);
    assert.equal(check([{...pair(.4), letters: true}]).types, '');
    const union = check([{...pair(.4), assembled: true}]);
    assert.deepEqual([union.count, union.types], [2, 'near']);
});

test('the lowest point rests on the printer', () => {
    assert.equal(check([cube(0, 10)]).types, '');
    const high = check([cube(), cube(40, 10)]);
    assert.deepEqual([high.types, high.places('floating')[0].height], ['floating', 10]);
    // What hangs by a hair is reported as a gap only.
    assert.equal(check([cube(), cube(0, 20.5)]).types, 'near');
    // A ball closed in a cavity comes out loose.
    const shell = solid(kernel.Manifold.cube([20, 20, 20], true).subtract(kernel.Manifold.sphere(6, 32)).translate([0, 10, 0]));
    assert.deepEqual([check([shell]).count, check([shell]).types], [1, '']);
    assert.equal(check([shell, solid(kernel.Manifold.sphere(3, 32).translate([0, 10, 0]))]).types, 'floating');

    const [alone] = check([cube(0, -5)]).places('below'), [among] = check([cube(0, -5), cube(50)]).places('below');
    assert.deepEqual([alone.depth, alone.lifts, among.lifts], [5, false, true]);
    assert.ok(alone.box.max[1] <= 1e-6 && alone.mesh.indices.length >= 36);
});

test('the bed can be turned by a quarter, and nothing stays off it', () => {
    const long = check([box(0, 0, 0, 300, 20, 20)]);
    assert.deepEqual([long.types, [...long.places('large')[0].size]], ['large', [300, 20, 20]]);
    assert.equal(check([box(0, 0, 0, 20, 201, 20)]).types, 'large');
    assert.equal(check([box(0, 0, 0, 180, 20, 240)]).types, 'outside');
    assert.equal(check([box(0, 0, 0, 180, 20, 240)], {bed: [180, 200, 250]}).types, '');
    const {types, places} = check([cube(), cube(130)]);
    assert.deepEqual([types, [...places('outside')[0].objects]], ['outside', [1]]);
});

test('holes that cut the same solid wait for one union', () => {
    const hole = (x, extra = 0) => box(x, 5, 0, 4, 30 + extra, 4, {hole: true});
    const {count, places, types} = check([cube(), hole(-5), hole(5), cube(60), hole(60), hole(-80)]);
    assert.deepEqual([count, types], [2, 'hole loose']);
    const [pair, single] = places('hole');
    assert.deepEqual([pair.holes, [...pair.objects].sort()], [2, [0, 1, 2]]);
    assert.deepEqual([single.holes, [...single.objects].sort()], [1, [3, 4]]);
    assert.deepEqual([...places('loose')[0].objects], [5]);
    const only = check([hole(0)]);
    assert.deepEqual([only.count, only.types], [0, 'loose']);
});

test('small solids are measured across, and strokes one by one', () => {
    const ring = kernel.CrossSection.square([30, 30], true).subtract(kernel.CrossSection.square([29, 29], true));
    const sheet = kernel.Manifold.cube([30, 20, .5], true);
    const thin = {
        'a grain': box(0, 0, 0, .5, .5, .5), 'a sheet on its edge': box(0, 0, 0, 30, 20, .5),
        'a slanted sheet': solid(sheet.rotate([0, 25, 0]).rotate([20, 0, 0]).translate([0, 20, 0]))
    };
    for (const [name, object] of Object.entries(thin)) {
        const {types, places} = check([object]);
        assert.equal(types, 'small', name);
        near(places('small')[0].width, .5, .03);
        assert.equal(check([object], {minWidth: .3}).types, '', name);
    }
    assert.equal(check([cube(), box(0, 20, 0, .5, 20, .5)]).types, 'small');
    for (const frame of [upright(ring.extrude(3)), ring.extrude(3).translate([0, 15, 0]), upright(ring.extrude(3)).rotate([10, 40, 0]).translate([0, 40, 0])]) {
        const {types, places} = check([solid(frame)]);
        assert.equal(types, 'thin');
        near(places('thin')[0].width, .5, .01);
    }
    // A cone ends in a point, a low sheet is wide, and a sheet against a cube is thick enough.
    for (const objects of [[solid(upright(kernel.Manifold.cylinder(20, 6, 0, 64)))], [box(0, 0, 0, 30, .4, 20)], [cube(), box(0, 0, 10.25, 20, 20, .5)]]) {
        assert.equal(check(objects).types, '');
    }
    const low = check([box(0, 0, 0, 30, .1, 20)]);
    assert.equal(low.types, 'low');
    near(low.places('low')[0].height, .1, .001);
});

test('each drawing has its own line, with the growth it needs', () => {
    const bar = (x, width) => solid(upright(kernel.CrossSection.square([20, width]).translate([x, 0]).extrude(3)));
    const cross = x => solid(upright(kernel.CrossSection.square([20, .4], true).add(kernel.CrossSection.square([.4, 20], true)).translate([x, 0]).extrude(3)));
    const {notices} = check([cross(0), cross(40), bar(80, .8)]);
    assert.deepEqual(Array.from(notices, ({type, places}) => type + places[0].objects[0]), ['thin0', 'thin1']);
    const [{enough, stroke, span}] = notices[0].places;
    near(stroke, .4, .01);
    near(span, 20, .01);
    const wider = kernel.CrossSection.square([20 * minimum / enough, .4 * minimum / enough], true)
        .add(kernel.CrossSection.square([.4 * minimum / enough, 20 * minimum / enough], true));
    assert.equal(check([solid(upright(wider.extrude(3)))]).types, '');

    const outline = width => [[[0, 0], [10, 0], [10, width], [0, width]]];
    const [regular, bold] = compareStrokes(kernel, [outline(.6), outline(.9)], 5);
    near(bold / regular, 1.5, .01);
});

test('open surfaces are declared, inverted and badly closed ones are read', () => {
    const {positions, indices} = cube(), closed = Uint32Array.from(indices);
    const open = {positions, indices: closed.slice(3)};
    const one = check([open, cube(50)]);
    assert.deepEqual([one.count, one.types, [...one.places('unchecked')[0].objects]], [1, 'unchecked', [0]]);
    const inside = closed.slice();
    for (let index = 0; index < inside.length; index += 3) inside.subarray(index, index + 2).reverse();
    assert.deepEqual([check([{positions, indices: inside}]).count, check([{positions, indices: inside}]).types], [1, '']);
    // Three corners for each face, a hair apart, as in many STL files.
    const seams = Float64Array.from(Array.from(closed).flatMap((corner, index) => [0, 1, 2]
        .map(axis => positions[corner * 3 + axis] + (index % 3 - 1) * 1e-3)));
    assert.deepEqual([check([{positions: seams, indices: closed.map((_, index) => index)}]).count], [1]);
});

test('all languages have the same texts and values', () => {
    const catalogs = path.join(root, 'js/i18n/locales/catalogs');
    const texts = file => Object.fromEntries([...read(path.join(catalogs, file)).matchAll(/"((?:printCheck|context|toolbar)\.[\w.]+)":\s*("(?:[^"\\]|\\.)*")/g)]
        .map(([, key, text]) => [key, JSON.parse(text)]));
    const values = entries => Object.entries(entries).filter(([key]) => key.startsWith('printCheck.'))
        .map(([key, text]) => [key, [...text.matchAll(/\{\{(\w+)\}\}/g)].map(([, name]) => name).sort()]);
    const expected = values(texts('it.js'));
    assert.equal(expected.length, 58);
    const files = readdirSync(catalogs).filter(file => file.endsWith('.js'));
    assert.equal(files.length, 11);
    for (const file of files) {
        const entries = texts(file);
        assert.deepEqual(values(entries), expected, file);
        // The remedies name the commands as the reader sees them.
        for (const [key, command] of [['hole.text', 'context.union'], ['hole.text', 'printCheck.show'], ['below.text', 'context.split']]) {
            const text = entries['printCheck.' + key].toLocaleLowerCase(), word = entries[command].toLocaleLowerCase();
            assert.ok(text.includes(word.slice(0, 5)), `${file}: ${key} without ${word}`);
        }
    }
});
