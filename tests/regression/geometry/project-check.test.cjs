'use strict';

const assert = require('node:assert/strict');
const {readFileSync, readdirSync} = require('node:fs');
const path = require('node:path');
const {before, test} = require('node:test');
const {pathToFileURL} = require('node:url');
const vm = require('node:vm');
const THREE = require('../../../lib/threejs/three.js');

const root = path.resolve(__dirname, '../../..');
const workers = path.join(root, 'js/workers');
const read = file => readFileSync(file, 'utf8');
const nozzle = .4, line = nozzle, detail = 1.5 * nozzle, wall = 2 * nozzle, layer = nozzle / 2, bed = [200, 200, 200], angle = 45;
let kernel, checkProject, compareStrokes, supportsOf;

before(async () => {
    const {default: factory} = await import(pathToFileURL(path.join(root, 'lib/manifold/manifold.js')));
    kernel = await factory();
    kernel.setup();
    ({checkProject, compareStrokes, supportsOf} = vm.runInNewContext(['print-check.js', 'print-support.js', 'project-check.js']
        .map(name => read(path.join(workers, name))).join('\n') + '\n({checkProject, compareStrokes, supportsOf});'));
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
    const {pieces, notices, bed: place, ...result} = checkProject(kernel, objects, {nozzle, bed, angle, ...options});
    return {...result, pieces, notices, bed: place, count: pieces.length, types: Array.from(notices, ({type}) => type).join(' '),
        places: type => notices.filter(notice => notice.type === type).flatMap(({places}) => [...places])};
}
const area = (...points) => kernel.CrossSection.ofPolygons([points]);
const fonts = new Map();
function font(name) {
    if (!fonts.has(name)) fonts.set(name, new THREE.Font(JSON.parse(read(path.join(root, `fonts/modeler/${name}.json`)))));
    return fonts.get(name);
}
// A text 3 mm high as the workspace makes it, before lying down.
const textOf = (name, text, size, other) =>
    new THREE.TextGeometry(text, {font: font(name), size, height: 3, curveSegments: 3, bevelEnabled: false, ...other});
const drawn = ({vertices, faces}, extra) => ({
    positions: Float64Array.from(vertices.flatMap(({x, y, z}) => [x, y, z])), indices: Uint32Array.from(faces.flatMap(({a, b, c}) => [a, b, c])), ...extra
});
// Lying on a base 10 mm high.
const lying = (name, text, size, height = 3, x = 0) => drawn(textOf(name, text, size).scale(1, 1, height / 3).center()
    .rotateX(-Math.PI / 2).translate(x, 10 + height / 2, 0), {letters: true});
// The posts under a face in the air: X, Z and the two ends of each one.
const postsOf = ({posts}) => Array.from({length: posts.length / 4}, (_, index) => [...posts.slice(index * 4, index * 4 + 4)]);
// Drawn on a cube 20 mm wide: lying on its top, or standing on its front.
const onTop = (width, height, length = 8) => [solid(union(block(20, 20, 20), block(width, length, height).translate([0, 0, 20])))];
const onFront = (width, height, depth) => [solid(union(block(20, 20, 20), block(width, depth, height).translate([0, -10 - depth / 2, 5])))];
const block = (width, depth, height) => kernel.Manifold.cube([width, depth, height], true).translate([0, 0, height / 2]);
const union = (...shapes) => upright(kernel.Manifold.union(shapes));
const standing = shape => solid(upright(shape.translate([0, 0, -shape.boundingBox().min[2]])));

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

    // A short leg is one gap; a top that touches no leg is in the air, and goes down once.
    const short = check(table(30, 30, 30, 30, 29.4));
    assert.deepEqual([short.count, short.types], [2, 'near']);
    assert.deepEqual([...short.places('near')[0].objects], [4]);
    assert.equal(check(table(30, 30, 30, 30, 30)).count, 1);
    const loose = check(table(30.6, 30, 30, 30, 30));
    assert.deepEqual([loose.count, loose.types, loose.places('floating').length], [5, 'floating', 1]);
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
    // Two letters that meet only at a corner come apart, and that is nothing to report.
    const corner = solid(kernel.Manifold.compose([[0, 0, 0], [5, 0, 5]].map(place => kernel.Manifold.cube([5, 5, 5]).translate(place))));
    assert.deepEqual([check([{...corner, letters: true}]).count, check([{...corner, letters: true}]).types], [2, '']);
    const union = check([{...pair(.4), assembled: true}]);
    assert.deepEqual([union.count, union.types], [2, 'near']);
});

test('the lowest point rests on the printer', () => {
    assert.equal(check([cube(0, 10)]).types, '');
    // A ball closed in a cavity comes out loose.
    const shell = solid(kernel.Manifold.cube([20, 20, 20], true).subtract(kernel.Manifold.sphere(6, 32)).translate([0, 10, 0]));
    assert.deepEqual([check([shell]).count, check([shell]).types], [1, '']);
    assert.equal(check([shell, solid(kernel.Manifold.sphere(3, 32).translate([0, 10, 0]))]).types, 'floating');

    const [alone] = check([cube(0, -5)]).places('below'), [among] = check([cube(0, -5), cube(50)]).places('below');
    assert.deepEqual([alone.depth, alone.lifts, among.lifts], [5, false, true]);
    assert.ok(alone.box.max[1] <= 1e-6 && alone.mesh.indices.length >= 36);
});

test('a cavity belongs to the solid around it, not to a piece that goes around both', () => {
    const {Manifold} = kernel, ball = radius => Manifold.sphere(radius, 32).translate([0, 0, 20]), bead = ball(4).subtract(ball(2));
    const hollow = block(40, 40, 40).subtract(block(10, 10, 10).translate([0, 0, 15]));
    // 15 mm away from the cube, and as high as its cavity.
    const frame = (base, inside = 70) => block(inside + 10, inside + 10, 30).subtract(block(inside, inside, 30)).translate([0, 0, base]);
    for (const [name, shapes, expected, types, ...air] of [
        ['a frame on the bed', [hollow, frame(0)], ['0', '1'], ''],
        ['a frame so close that the slicer joins it', [hollow, frame(0, 40.02)], ['0,1'], ''],
        ['a frame in the air', [hollow, frame(5)], ['0', '1'], 'floating', [[1], 5, -1]],
        ['a frame that stands, with the cube in the air', [hollow.translate([0, 0, 20]), frame(0).rotate([90, 0, 0]).translate([0, 15, 40])], ['0', '1'], 'floating', [[0], 15, 1]],
        ['a hollow ball loose in the cavity', [hollow, bead, frame(0)], ['0', '1', '2'], 'floating', [[1], 1, 0]],
        ['all of them in one union', [Manifold.compose([hollow, bead, frame(0)])], ['0', '0', '0'], 'hanging', [[0], 1, 0]]
    ]) {
        const work = check(shapes.map(shape => solid(upright(shape), {assembled: true}))), sources = Array.from(work.pieces, ({objects}) => [...objects].join());
        assert.deepEqual([sources.sort(), work.types], [expected, types], name);
        assert.deepEqual(['floating', 'hanging'].flatMap(type => Array.from(work.places(type), ({objects, drop, onto}) => [[...objects], Math.round(drop * 100) / 100, onto])), air, name);
    }
    // As wide as the cavity, a ball has the same box around it, and touches the walls.
    const {types, places} = check([hollow, ball(5)].map(shape => solid(upright(shape))));
    assert.deepEqual([types, [...places('touch')[0].objects]], ['touch', [1]]);
    // Cut flush with a turned face, a cavity can keep a wall as thin as nothing, and some of its faces do not tell.
    for (const angles of [[20, 75, 15], [20, 10, 30]]) {
        const [cube, cut, around] = [block(40, 40, 40), block(10, 10, 10).translate([15, 0, 15]), frame(0)].map(shape => shape.rotate(angles));
        const {pieces} = check([cube.subtract(cut), around].map(shape => solid(shape)));
        assert.deepEqual(Array.from(pieces, ({objects}) => [...objects].join()).sort(), ['0', '1'], angles.join());
    }
});

test('a piece in the air knows how much empty space is under it, and what comes next', () => {
    const {Manifold} = kernel, ball = base => solid(Manifold.sphere(5, 64).translate([0, base + 5, 0]));
    const marked = solid(union(block(40, 20, 3), ...[-3, 0, 3].map(x => block(1, 6, .4).translate([x, 0, 3]))));
    for (const [name, objects, expected] of [
        ['down to the bed', [cube(), cube(40, 10)], [[1], 10, -1]],
        ['down to the bed, wherever that is', [cube(0, 30), cube(40, 40)], [[1], 10, -1]],
        ['a hair above another one', [cube(), cube(0, 20.5)], [[1], .5, 0]],
        ['far above another one', [cube(), cube(5, 35, 5)], [[1], 15, 0]],
        ['round, until it touches', [cube(), ball(22)], [[1], 2, 0]],
        ['flat, past some marks', [marked, box(0, 3.9, 0, 12, 2, 12)], [[1], .9, 0]],
        ['two of them together', [cube(), cube(0, 21), box(0, 41, 0, 10, 10, 10)], [[1, 2], 1, 0]]
    ]) {
        const {types, places, bed: {floor}} = check(objects), [place] = places('floating');
        assert.equal(types, 'floating', name);
        assert.deepEqual([[...place.objects], place.onto, place.beside], [expected[0], expected[2], undefined], name);
        near(place.drop, expected[1], .02);
        // The posts fill the empty space, and nothing else.
        const posts = postsOf(place);
        assert.ok(posts.length > 4, name);
        for (const [x, z, from, to] of posts) {
            assert.ok(from >= floor && from < to && to >= place.box.min[1] - .01 && x > place.box.min[0] && x < place.box.max[0] && z > place.box.min[2] && z < place.box.max[2], name);
        }
    }
    // Under a wide piece the empty space shows only from the outline, so some of them are there.
    const posts = postsOf(check([cube(), cube(0, 20.5)]).places('floating')[0]);
    assert.ok(posts.every(([, , from, to]) => Math.abs(from - 20) < .001 && Math.abs(to - 20.5) < .001));
    for (const axis of [0, 1]) for (const side of [-1, 1]) assert.ok(Math.max(...posts.map(post => post[axis] * side)) > 9.8);
    // Slicers put what is alone on the bed, and close a gap of a few hundredths.
    for (const objects of [[cube(0, 30)], [cube(), cube(0, 20.02)]]) {
        const {types, supports} = check(objects);
        assert.deepEqual([types, supports.area], ['', 0]);
    }

    // It could also reach the solid at its side, but not another one that is in the air too.
    const [{beside, drop, onto}] = check([cube(), box(15.6, 10, 0, 10, 5, 20)]).places('floating');
    near(beside.gap, .6, .01);
    assert.deepEqual([[...beside.objects], drop, onto], [[0], 10, -1]);
    const both = check([box(0, 0, 0, 20, 5, 20), box(0, 10, 0, 5, 5, 5), box(5.5, 10, 0, 5, 5, 5)]);
    assert.deepEqual([both.types, Array.from(both.places('floating'), place => place.beside)], ['floating', [undefined, undefined]]);
});

test('a part of a solid that nothing holds is in the air as well', () => {
    const {Manifold} = kernel, base = Manifold.cube([20, 10, 20]), loose = (x, base) => Manifold.cube([5, 3, 5]).translate([x, base, 0]);
    const hanging = (object, ...others) => {
        const {types, places} = check([...others, object]);
        return [types, ...Array.from(places('hanging'), ({objects, text, drop, onto}) => [[...objects], text, Math.round(drop * 100) / 100, onto])];
    };
    assert.deepEqual(hanging(solid(Manifold.compose([base, loose(25, 8)]), {assembled: true})), ['hanging', [[0], undefined, 8, -1]]);
    // Far from the rest of the solid, even if inside the box around it.
    const corner = Manifold.union([base, Manifold.cube([3, 30, 20])]);
    for (const kind of ['drawing', 'assembled', 'letters']) {
        assert.deepEqual(hanging(solid(Manifold.compose([corner, loose(10, 18)]), {[kind]: true})), ['hanging', [[0], undefined, 8, 0]], kind);
    }
    // The parts of the same text go together, and each text has its own place.
    const texts = [[24, 36], [49, 56]].map(([left, right]) => ({min: [left, 7, -1], max: [right, 12, 6]}));
    const written = solid(Manifold.compose([base, loose(25, 8), loose(31, 8), loose(50, 8)]), {assembled: true, texts});
    assert.deepEqual(hanging(written), ['hanging', [[0], 0, 8, -1], [[0], 1, 8, -1]]);
    // In the air together with its base, a text still has its own empty space: going down, the base takes it along.
    const lifted = solid(Manifold.compose([base, loose(3, 10.3), loose(12, 10.3)]).translate([0, 30, 0]),
        {assembled: true, texts: [{min: [3, 40.3, 0], max: [17, 43.3, 5]}]});
    const {types, places} = check([box(10, 0, 10, 20, 25, 20), lifted]), [below] = places('floating');
    assert.deepEqual([types, [...below.objects], below.drop, below.onto], ['floating hanging', [1], 5, 0]);
    assert.deepEqual(hanging(lifted, box(10, 0, 10, 20, 25, 20)), ['floating hanging', [[1], 0, .3, 1]]);
    // A text that leans out of its base: the last letter hangs, the first one does not.
    const text = solid(Manifold.compose([loose(0, 20), loose(16, 20)]), {letters: true});
    assert.deepEqual(hanging(text, box(0, 0, 0, 12, 20, 12)), ['hanging', [[1], undefined, 20, -1]]);
    assert.deepEqual(hanging(text, box(9, 0, 0, 30, 20, 12)), ['']);
});

test('the whole work is compared with the bed, turned when that makes room', () => {
    const inside = ({pieces, bed: {turn, center: [x, z]}}, [width, , depth]) => pieces.every(({mesh: {positions}}) => {
        const angle = turn * Math.PI / 180;
        for (let index = 0; index < positions.length; index += 3) {
            const right = positions[index] - x, front = positions[index + 2] - z;
            if (Math.abs(right * Math.cos(angle) - front * Math.sin(angle)) > width / 2 + .02 ||
                Math.abs(right * Math.sin(angle) + front * Math.cos(angle)) > depth / 2 + .02) return false;
        }
        return true;
    });
    const plain = check([cube()]);
    assert.deepEqual([[...plain.size], plain.bed.turn, [...plain.bed.center], plain.bed.floor, plain.bed.fits], [[20, 20, 20], 0, [0, 0], 0, true]);

    // A long ruler goes along the diagonal, and what is wider than deep takes a quarter turn.
    const wide = [250, 200, 190], cases = [[262, 20, bed, true], [283, 20, bed, false], [180, 240, wide, true], [200, 200, bed, true], [201, 201, bed, false]];
    for (const [width, depth, size, fits] of cases) {
        const work = check([box(30, 0, -10, width, 8, depth)], {bed: size});
        assert.deepEqual([work.bed.fits, work.types], [fits, fits ? '' : 'large'], `${width} × ${depth}`);
        if (fits) assert.ok(inside(work, size), `${width} × ${depth} off the bed`);
    }
    const [{size}] = check([box(0, 0, 0, 300, 20, 25)]).places('large');
    assert.deepEqual([...size], [300, 20, 25]);
    assert.deepEqual([check([box(0, 0, 0, 20, 200, 20)]).types, check([box(0, 0, 0, 20, 201, 20)]).types], ['', 'large']);

    // Only the diameter counts on a round one.
    for (const [side, types] of [[141, ''], [143, 'large']]) assert.equal(check([box(80, 0, 0, side, 10, side)], {round: true}).types, types, `${side} mm`);
    // Slicers put the whole file in the middle: where it is on the workplane does not matter.
    const away = check([cube(400), cube(500)]), apart = check([cube(), cube(300)]);
    assert.deepEqual([away.types, inside(away, bed)], ['', true]);
    assert.deepEqual([apart.types, [...apart.places('spread')[0].size]], ['spread', [320, 20, 20]]);
    assert.deepEqual([check([cube(0, 30)]).bed.floor, check([cube(0, -5), cube(50)]).bed.floor], [30, 0]);
});

test('the nozzle counts on the plane, the layer counts upwards', () => {
    // Narrower than the nozzle a stroke disappears, but the same measure is enough for its height.
    const [thin] = check(onTop(.38, .8)).places('thin');
    assert.deepEqual([thin.limit, thin.lost], [detail, true]);
    near(thin.width, .38, .01);
    for (const work of [onTop(detail, .8), onTop(8, .4), onFront(8, .38, .8), onFront(.7, 8, .8)]) assert.equal(check(work).types, '');
    for (const depth of [.8, 1.3, 3]) assert.equal(check(onFront(.38, 8, depth)).types, 'thin', `${depth} mm`);

    // One pass alone is enough for a low stroke, and breaks when it is five times higher than wide.
    assert.equal(check(onTop(.6, 1.5)).types, '');
    const [weak] = check(onTop(.6, 5)).places('thin');
    assert.deepEqual([weak.limit, weak.lost], [wall, false]);
    near(weak.width, .6, .01);
    assert.equal(check(onTop(wall, 5)).types, '');

    // Another nozzle has other limits.
    assert.equal(check(onTop(.38, .8), {nozzle: .2}).types, '');
    near(check(onTop(.5, .8), {nozzle: .6}).places('thin')[0].limit, .9, 1e-6);
    // A relief lower than a layer may not come out, and a sheet as low as that may not hold.
    const shallow = check(onTop(8, .1));
    assert.equal(shallow.types, 'shallow');
    near(shallow.places('shallow')[0].height, .1, .001);
    assert.deepEqual([check(onTop(8, layer)).types, check([box(0, 0, 0, 30, .4, 20)]).types], ['', '']);
    const low = check([box(0, 0, 0, 30, .1, 20)]);
    assert.equal(low.types, 'low');
    near(low.places('low')[0].height, .1, .001);
});

test('raised marks come out uneven up to one pass and a half, and engraved ones do not', () => {
    const plate = block(60, 20, 3), marks = (width, height, base = 3) => Array.from({length: 12}, (_, index) => block(width, 6, height).translate([index * 4 - 22, 0, base]));
    const engraved = upright(plate.subtract(kernel.Manifold.union(marks(line, 1, 2.6))));
    for (const work of [union(plate, ...marks(detail, line)), engraved]) assert.equal(check([solid(work)]).types, '');
    for (const width of [line, .5]) {
        const {notices} = check([solid(union(plate, ...marks(width, line)))]), [{type, wrong, places: [place]}, ...others] = notices;
        // Twelve marks are one notice.
        assert.deepEqual([type, wrong, place.lost, place.fine, place.apart, place.limit, others.length], ['thin', false, false, true, true, detail, 0]);
        near(place.width, width, .01);
        near(place.box.max[0] - place.box.min[0], 44 + width, .01);
    }
    // The ones that go missing come first, and do not hide the others.
    const mixed = check([solid(union(plate, ...marks(.3, line).slice(0, 6), ...marks(.5, line).slice(6)))]).notices;
    assert.deepEqual(Array.from(mixed, ({type, wrong, places: [{fine}]}) => [type, wrong, fine]), [['thin', true, false], ['thin', false, true]]);
    // A high one needs two passes, and that is the only thing to say.
    assert.deepEqual(Array.from(check([solid(union(plate, ...marks(.5, 4)))]).notices, ({places: [{limit, fine}]}) => [limit, fine]), [[wall, false]]);
});

test('what comes out wrong goes before what is only worth a look', () => {
    const drawn = (width, height, x) => solid(union(block(20, 20, 20), block(width, 8, height).translate([0, 0, 20])).translate([x, 0, 0]));
    const levels = objects => Array.from(check(objects).notices, ({type, wrong}) => (wrong ? '!' : '') + type);
    assert.deepEqual(levels([drawn(.6, 5, 0), drawn(.3, .8, 40), cube(80), cube(100.6), cube(140, 10)]), ['!floating', '!thin', 'near', 'thin']);
    // A pin as wide as a pass still comes out, a narrower one does not.
    assert.deepEqual([levels([box(0, 0, 0, .5, 10, .5)]), levels([box(0, 0, 0, .3, 10, .3)])], [['small'], ['!small']]);
    // A solid under the plane matters when it lifts the others.
    assert.deepEqual([levels([cube(0, -5)]), levels([cube(0, -5), cube(50)])], [['below'], ['!below']]);
    assert.deepEqual([levels([cube(), box(0, 5, 0, 4, 30, 4, {hole: true})]), levels([box(0, 0, 0, 300, 20, 25)]), levels([cube(), cube(300)])], [['!hole'], ['!large'], ['spread']]);
    assert.deepEqual([levels(onTop(8, .1)), levels([box(0, 0, 0, 30, .1, 20)]), levels([cube(), cube(20, 0, 20)])], [['!shallow'], ['!low'], ['touch']]);
});

test('supports are expected under wide ledges, long bridges and steep slopes', () => {
    const {Manifold} = kernel, needed = (objects, angle) => check(objects, angle && {angle}).supports;
    const ledge = out => [box(0, 0, 0, 10, 20, 20), box(5 + out / 2, 15, 0, out, 5, 20)];
    const bridge = reach => [box(0, 0, 0, 5, 15, 20), box(5 + reach, 0, 0, 5, 15, 20), box((5 + reach) / 2, 15, 0, 10 + reach, 5, 20)];
    const run = degrees => 20 * Math.tan(degrees * Math.PI / 180), slope = degrees => [solid(area([0, 0], [10, 0], [10 + run(degrees), 20], [run(degrees), 20]).extrude(20))];
    const tunnel = width => [solid(Manifold.cube([40, 40, 10]).subtract(Manifold.cylinder(10, width / 2, width / 2, 64).translate([20, 20, 0])))];
    const ball = [solid(Manifold.sphere(10, 64).translate([0, 10, 0]))];
    const firm = {
        'a cube': [cube()], 'a cube alone in the air': [cube(0, 30)], 'a cube on an edge': [standing(block(20, 20, 20).rotate([45, 0, 0]))],
        'a short ledge': ledge(.8), 'a short bridge': bridge(9.5), 'an easy slope': slope(44), 'a small tunnel': tunnel(14),
        'a crumb': [box(0, 0, 0, 10, 20, 20), box(6, 15, 0, 2, 5, .8)]
    };
    for (const [name, objects] of Object.entries(firm)) assert.equal(needed(objects).area, 0, name);
    // What is close to a wall holds by itself, so it is left out.
    for (const [name, objects, expected] of [['ledge', ledge(5), 4.1 * 20], ['bridge', bridge(11), 9.2 * 20], ['long bridge', bridge(20), 18.2 * 20], ['slope', slope(60), (run(60) - .9) * 20], ['tunnel', tunnel(22), 13.6 * 10]]) {
        const {area: found} = needed(objects);
        assert.ok(Math.abs(found - expected) < expected * .04, `${name}: ${found} instead of ${expected}`);
    }
    // The angle decides, and another one does not need the solids again.
    const areas = [45, 60, 80].map(angle => needed(ball, angle).area);
    assert.ok(areas[0] > areas[1] && areas[1] > 0 && areas[2] === 0, areas.join());
    const {columns} = check(ball);
    assert.deepEqual([45, 60, 80].map(angle => supportsOf(columns, angle).area), areas);
    assert.deepEqual([30, 50].map(angle => needed(slope(40), angle).area > 0), [true, false]);

    // Every post goes from what is under the face to the face, and the solids with a face to hold are named.
    const under = needed([...ledge(5), box(20, 0, 0, 30, 3, 40)]), posts = postsOf(under);
    assert.deepEqual([[...under.objects], posts.length > 10], [[1], true]);
    for (const [x, z, from, to] of posts) {
        assert.ok(x > 5 && x < 10 && Math.abs(z) < 10, `${x}, ${z}`);
        near(from, 3, .001);
        near(to, 15, .001);
    }
    assert.deepEqual([...needed([cube(), cube(40, 10)]).objects], [1]);
});

test('a relief is low only when the face under it goes on around it', () => {
    const base = block(20, 20, 20), low = (width, depth, x = 0, y = 0, height = .1) => block(width, depth, height).translate([x, y, 20]);
    const reliefs = {'in the middle': low(8, 6), 'a line': low(.8, 10), 'from side to side': low(20, 4), 'against one side': low(8, 6, 0, 7), 'in a corner': low(8, 6, 6, 7),
        'a frame on the edge': low(20, 20).subtract(block(16, 16, 9).translate([0, 0, 18])), 'very low': low(8, 6, 0, 0, .05)};
    for (const [name, relief] of Object.entries(reliefs)) assert.equal(check([solid(union(base, relief))]).types, 'shallow', name);
    // Two blocks side by side, or two posts, can end at slightly different heights.
    const blocks = [cube(), box(20, 0, 0, 20, 20.1, 20)], posts = [box(0, 0, 0, 40, 4, 20), box(-15, 4, 0, 6, 20, 6), box(15, 4, 0, 6, 20.1, 6)];
    for (const objects of [blocks, posts]) assert.equal(check(objects).types, '');
    // So do the strokes of a standing letter.
    for (const [name, letters] of [['lato/lato-regular', 'mnprt'], ['lato/lato-bold', 'w'], ['roboto/roboto-regular', 'gmq'], ['optimer/optimer-regular', 'dhuAIWX'], ['gentilis/gentilis-regular', 'zYZ']]) {
        for (const letter of letters) for (const size of [10, 20, 50]) {
            const geometry = textOf(name, letter, size);
            geometry.computeBoundingBox();
            const {types} = check([drawn(geometry.translate(0, -geometry.boundingBox.min.y, 0), {letters: true})]);
            assert.doesNotMatch(types, /shallow/, `${name} ${letter} ${size}`);
        }
    }
});

test('points, curves and slopes are not strokes', () => {
    const {Manifold, CrossSection} = kernel, cone = (height, low, high) => Manifold.cylinder(height, low, high, 64);
    const starOf = (points, outer, inner) => area(...Array.from({length: points * 2}, (_, index) => {
        const radius = index % 2 ? inner : outer, angle = index * Math.PI / points;
        return [radius * Math.cos(angle), radius * Math.sin(angle)];
    })).extrude(5);
    const star = starOf(5, 15, 6);
    const roof = height => area([-5, 0], [5, 0], [0, height]).extrude(30).rotate([90, 0, 0]);
    const fine = {
        cone: cone(20, 6, 0), 'wide cone': cone(60, 60, 0), 'lying cone': cone(20, 6, 0).rotate([90, 0, 0]), ball: Manifold.sphere(10, 64),
        'small ball': Manifold.sphere(1.5, 48), 'lying rod': cone(30, 1, 1).rotate([90, 0, 0]), ring: Manifold.revolve(CrossSection.circle(2, 32).translate([10, 0]), 64).rotate([90, 0, 0]),
        roof: roof(10), 'steep roof': roof(18), 'cube on an edge': block(20, 20, 20).rotate([45, 0, 0]), 'cube on a corner': block(20, 20, 20).rotate([45, 35.26, 0]),
        star, 'sharp star': starOf(8, 20, 8), 'standing star': star.rotate([90, 0, 0]),
        'low ridge': block(20, 20, 20).add(area([-.3, -.1], [.3, -.1], [.3, 0], [0, .3], [-.3, 0]).extrude(8).rotate([90, 0, 0]).translate([0, 4, 20])),
        fin: block(20, 20, 20).add(block(.6, 3, 7).translate([0, -11, 5])), hourglass: cone(10, 5, 1).add(cone(10, 1, 5).translate([0, 0, 10])),
        snowman: Manifold.union([[10, 0], [7, 15], [4, 24]].map(([radius, up]) => Manifold.sphere(radius, 48).translate([0, 0, up])))
    };
    for (const [name, shape] of Object.entries(fine)) assert.equal(check([standing(shape)]).types, '', name);

    const weak = {
        needle: cone(20, 1, 0), wedge: roof(100).scale([.2, 1, .2]), 'narrow neck': cone(10, 5, .15).add(cone(10, .15, 5).translate([0, 0, 10])),
        bridge: block(10, 10, 10).translate([-10, 0, 0]).add(block(10, 10, 10).translate([10, 0, 0])).add(block(12, .6, .6).translate([0, 0, 4]))
    };
    for (const [name, shape] of Object.entries(weak)) assert.equal(check([standing(shape)]).types, 'thin', name);
});

test('small letters lose their strokes on a top and keep them on a front', () => {
    // A text raised from a plate, lying as the kernel draws it.
    const write = (name, text, size, raised) => {
        const letters = kernel.CrossSection.ofPolygons(font(`${name}-regular`).generateShapes(text, size).flatMap(shape => {
            const {shape: outline, holes} = shape.extractPoints(12);
            return [outline, ...holes].map(ring => ring.map(({x, y}) => [x, y]));
        }), 'EvenOdd');
        const {min, max} = letters.bounds();
        return kernel.Manifold.cube([max[0] - min[0] + 4, max[1] - min[1] + 4, 10]).translate([min[0] - 2, min[1] - 2, -10])
            .add(letters.extrude(raised + .5).translate([0, 0, -.5]));
    };
    const onFace = (...text) => check([standing(write(...text).rotate([90, 0, 0]))]).types;
    const onPlate = (...text) => check([standing(write(...text))]);
    const [{limit, lost, growth}] = onPlate('lato/lato', 'Scuola', 6, 1.3).places('thin');
    assert.deepEqual([limit, lost, onFace('lato/lato', 'Scuola', 6, 1.3)], [detail, true, '']);
    assert.equal(onPlate('lato/lato', 'Scuola', Math.ceil(6 * growth), 1.3).types, '');
    // Joints between strokes leave slivers along strokes that are wide enough.
    for (const [letter, size] of [['K', 14], ['g', 8]]) assert.ok(onPlate('optimer/optimer', letter, size, 1.3).places('thin').every(({lost}) => !lost), `${letter} ${size}`);
    // Round bottoms, short links and tips beside a stem, seen from the side.
    for (const [letters, size] of [['u', 10], ['b', 10], ['c', 6], ['c', 8]]) assert.equal(onFace('gentilis/gentilis', letters, size, 3), '', `${letters} ${size}`);
    // Upright strokes still need the nozzle, and two passes when they stand far out.
    assert.deepEqual([onFace('lato/lato', 'l', 3, 1.3), onFace('gentilis/gentilis', 'c', 7, 3), onFace('gentilis/gentilis', 'c', 7, 1.3)], ['thin', 'thin', '']);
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
    const small = {'a pin': box(0, 0, 0, .5, 10, .5), 'a sheet on its edge': box(0, 0, 0, 30, 20, .5), 'a low sheet on its edge': box(0, 0, 0, 30, 3, .5)};
    for (const [name, object] of Object.entries(small)) {
        const [{width, limit}] = check([object]).places('small');
        near(width, .5, .03);
        assert.equal(limit, wall, name);
        assert.equal(check([object], {nozzle: .2}).types, '', name);
    }
    assert.equal(check([cube(), box(0, 20, 0, .5, 20, .5)]).types, 'small');
    for (const frame of [upright(ring.extrude(3)), ring.extrude(3).translate([0, 15, 0])]) {
        const {types, places} = check([solid(frame)]);
        assert.equal(types, 'thin');
        near(places('thin')[0].width, .5, .01);
    }
    // A sheet against a cube is thick enough.
    assert.equal(check([cube(), box(0, 0, 10.25, 20, 20, .5)]).types, '');
});

test('each drawing has its own line, with the growth it needs', () => {
    const cross = (x, scale = 1, stroke = .3) => solid(upright(kernel.CrossSection.square([20 * scale, stroke * scale], true)
        .add(kernel.CrossSection.square([stroke * scale, 20 * scale], true)).translate([x, 0]).extrude(3)));
    const {notices, places} = check([cross(0), cross(40), cross(80, 1, wall)]);
    assert.deepEqual(Array.from(notices, ({type, places: [place]}) => type + place.objects[0]), ['thin0', 'thin1']);
    const [{width, limit, growth, lost, span}] = places('thin');
    assert.equal(lost, true);
    near(width, .3, .01);
    near(span, 20, .01);
    // At the size it asks for the notice goes away, and just below it stays.
    assert.ok(growth >= limit / width - .1);
    assert.deepEqual([check([cross(0, growth)]).types, check([cross(0, growth * .97)]).types], ['', 'thin']);

    const outline = width => [[[0, 0], [10, 0], [10, width], [0, width]]];
    const [regular, bold] = compareStrokes(kernel, [outline(.6), outline(.9)], 5);
    near(bold / regular, 1.5, .01);
});

test('a union tells which of its texts has narrow strokes', () => {
    const stroke = (x, width) => block(width, 8, 1).translate([x, 0, 20]);
    const around = x => ({min: [x - 1, 20, -4], max: [x + 1, 21, 4]});
    const texts = [around(-6), around(0), around(6)];
    const work = solid(union(block(20, 20, 20), stroke(-6, .3), stroke(0, 1), stroke(6, .35)), {assembled: true, texts});
    const {notices} = check([work]);
    assert.deepEqual(Array.from(notices, ({type, places: [{text}]}) => [type, text]), [['thin', 0], ['thin', 2]]);
    notices.forEach(({places: [{width}]}, index) => near(width, [.3, .35][index], .01));
    // What is not one of its texts belongs to the union itself.
    const [place] = check([{...work, texts: []}]).places('thin');
    assert.deepEqual([[...place.objects], place.text], [[0], undefined]);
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

test('slits along straight sides are closed, wider openings are declared', () => {
    // A box with a point in the middle of every upper side of its walls, while the top goes straight.
    const corners = [[-10, 10], [10, 10], [10, -10], [-10, -10]], faces = [0, 3, 2, 0, 2, 1, 4, 5, 6, 4, 6, 7];
    corners.forEach((_, index) => {
        const next = (index + 1) % 4, middle = 8 + index;
        faces.push(index, next, middle, next, 4 + next, middle, index, middle, 4 + index);
    });
    const lowered = drop => ({indices: Uint32Array.from(faces), positions: Float64Array.from([
        ...corners.flatMap(([x, z]) => [x, 0, z]), ...corners.flatMap(([x, z]) => [x, 20, z]),
        ...corners.flatMap(([x, z], index) => [(x + corners[(index + 1) % 4][0]) / 2, 20 - drop, (z + corners[(index + 1) % 4][1]) / 2])
    ])});
    for (const [drop, count, types] of [[0, 1, ''], [.5, 1, ''], [3, 0, 'unchecked']]) {
        const box = check([lowered(drop)]);
        assert.deepEqual([box.count, box.types], [count, types], `${drop} mm`);
    }
    // The same box twice in one file.
    const {positions, indices} = lowered(0), twice = {positions, indices: Uint32Array.of(...indices, ...indices)};
    assert.deepEqual([check([twice]).count, check([twice]).types], [1, '']);
    // The workspace writes “#” like that with most fonts, and a few letters too.
    for (const [name, sign] of [['lato/lato-regular', '#'], ['optimer/optimer-bold', 'f'], ['orbitron/orbitron-medium', '4']]) {
        const {count, types} = check([drawn(textOf(name, sign, 20).rotateX(-Math.PI / 2), {letters: true})]);
        assert.deepEqual([count, types], [1, ''], `${name} ${sign}`);
    }
});

test('texts keep every part on their base, even when an outline crosses itself', () => {
    const volume = ({positions, indices}) => {
        let sum = 0;
        for (let index = 0; index < indices.length; index += 3) {
            const [a, b, c] = [0, 1, 2].map(corner => new THREE.Vector3().fromArray(positions, indices[index + corner] * 3));
            sum += a.dot(b.cross(c)) / 6;
        }
        return sum;
    };
    const lying = new THREE.Matrix4().makeRotationX(-Math.PI / 2), tilted = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.3, .7, -.4));
    const stretched = new THREE.Matrix4().makeScale(1, 1.5, 1).multiply(tilted);
    for (const [name, text] of [['lato/lato-regular', 'Bea'], ['roboto/roboto-regular', '&'], ['cadbengali/cadbengali-bold', 'না'], ['notosansbengali/NotoSansBengali_Regular', 'ক']]) {
        const shapes = font(name).generateShapes(text, 20).map(shape => {
            const {shape: outline, holes} = shape.extractPoints(3);
            return kernel.CrossSection.ofPolygons([outline, ...holes].map(ring => ring.map(({x, y}) => [x, y])), 'NonZero');
        });
        const section = kernel.CrossSection.union(shapes), {min, max} = section.bounds();
        // A plate that takes in the lowest 0.2 mm of the text.
        const size = [max[0] - min[0] + 4, max[1] - min[1] + 4, 10], expected = size[0] * size[1] * size[2] + section.area() * 2.8;
        for (const [turn, growth] of [[lying, 1], [tilted, 1], [stretched, 1.5]].slice(0, name.startsWith('lato') ? 3 : 2)) {
            const plate = new THREE.BoxGeometry(...size).translate((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, -4.8).applyMatrix(turn);
            const letters = textOf(name, text, 20).applyMatrix(turn);
            const {pieces: [piece, ...others]} = check([drawn(plate), drawn(letters, {letters: true})]);
            assert.equal(others.length, 0);
            near(volume(piece.mesh) / growth, expected, section.area() * .005);
            const around = new THREE.Box3().setFromPoints([...plate.vertices, ...letters.vertices]);
            [...around.min.toArray(), ...around.max.toArray()].forEach((value, index) => near([...piece.box.min, ...piece.box.max][index], value, .01));
        }
    }
    // Rounded edges have more than two flat faces, so nothing is drawn again.
    const rounded = drawn(textOf('lato/lato-regular', 'l', 20, {bevelEnabled: true, bevelThickness: 1, bevelSize: .5, bevelSegments: 2}), {letters: true});
    near(volume(check([rounded]).pieces[0].mesh), volume(rounded), .1);
});

test('a text that only touches a turned solid stays with it', () => {
    const onFront = (text, size, turn) => {
        const front = new THREE.BoxGeometry(60, 20, 10).translate(20, 10, -5), letters = textOf('lato/lato-regular', text, size).translate(0, 5, 0);
        const {count, types} = check([drawn(front.applyMatrix(turn)), drawn(letters.applyMatrix(turn), {letters: true})]);
        return [count, types];
    };
    for (const angle of [0, .15, .3, .45, 1.2]) {
        const turn = new THREE.Matrix4().makeRotationY(angle);
        assert.deepEqual([onFront('il', 12, turn), onFront('Kg', 5, turn)], [[1, ''], [1, 'thin']], `${angle}`);
    }
    // Tilted and then stretched it is not drawn again, and only the contact tells.
    for (const angle of [.3, 1.05, 1.65]) {
        const turn = new THREE.Matrix4().makeScale(1, 1.3, 1).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(angle, .7, -.4)));
        assert.equal(onFront('il', 12, turn)[0], 1, `${angle}`);
    }
});

test('a small text asks for the same size, whatever its own is', () => {
    const base = box(0, 0, 0, 20, 10, 20);
    // The arm of this “K” meets its stem at a point, and this “S” is still slender when it is as wide as a pass.
    for (const [font, letter, expected, ...sizes] of [['lato/lato-regular', 'e', 14.5, 5, 6, 8], ['lato/lato-regular', 'r', 14.5, 5, 6, 8],
        ['lato/lato-regular', '8', 11.5, 4, 5, 6], ['gentilis/gentilis-regular', 'K', 12, 5, 6, 8], ['optimer/optimer-regular', 'S', 15.5, 5, 6, 8]]) {
        for (const size of sizes) {
            const [{growth, limit}] = check([base, lying(font, letter, size)]).places('thin');
            near(size * growth, expected, 1);
            assert.equal(limit, wall);
        }
    }
    // At size 8 every letter is narrower than two passes, and its average width would hide the thin strokes.
    for (const size of [7, 8, 9]) assert.equal(check([box(0, 0, 0, 50, 10, 20), lying('lato/lato-regular', 'Scuola', size)]).types, 'thin', `${size}`);
    // In a low relief one full pass is enough. The tail of the “e” is too short to count, and counts when the letter grows.
    for (const [font, letter, size] of [['gentilis/gentilis-regular', 'e', 4], ['lato/lato-regular', 't', 4]]) {
        const [{growth, limit}] = check([base, lying(font, letter, size, 1)]).places('thin');
        assert.equal(limit, detail);
        assert.equal(check([base, lying(font, letter, Math.ceil(size * growth), 1)]).types, '', `${letter} ${size * growth}`);
    }
    // Without a base that point is what keeps the letter in one piece.
    const meeting = lying('gentilis/gentilis-regular', 'K', 12), [{growth, limit, lost}] = check([meeting]).places('thin');
    assert.deepEqual([limit, lost, check([base, meeting]).types], [line, true, '']);
    assert.equal(check([lying('gentilis/gentilis-regular', 'K', Math.ceil(12 * growth))]).types, '', `${growth}`);
});

test('a text in the air is measured as if it were in its place', () => {
    const base = box(0, 0, 0, 20, 10, 20), letter = lying('lato/lato-regular', 'e', 6, 1), up = {...letter, positions: letter.positions.map((value, index) => index % 3 === 1 ? value + 2 : value)};
    const [there, above] = [letter, up].map(text => check([base, text])), measures = ({places}) => Array.from(places('thin'), ({width, limit, growth, lost, rests}) => [width, limit, growth, lost, rests]);
    assert.deepEqual([there.types, above.types], ['thin', 'floating thin']);
    assert.deepEqual(measures(above), measures(there));
    near(above.places('floating')[0].drop, 2, .01);
});

test('texts on the same base are measured one by one', () => {
    const base = box(0, 0, 0, 60, 10, 30), letters = [lying('lato/lato-regular', 'e', 6, 1, -15), lying('gentilis/gentilis-regular', 'e', 4, 1, 15)];
    const growths = Array.from(check([base, ...letters]).places('thin'), ({objects: [index], growth}) => [index, growth.toFixed(2)]);
    assert.deepEqual(growths.sort(), letters.map((letter, index) => [index + 1, check([base, letter]).places('thin')[0].growth.toFixed(2)]));
    // A frame goes around the letter, and only the letter is thin.
    const frame = solid(upright(kernel.CrossSection.square([20, 20], true).subtract(kernel.CrossSection.square([14, 14], true)).extrude(3).translate([-15, 0, 10])));
    assert.deepEqual(Array.from(check([base, frame, letters[0]]).places('thin'), ({objects}) => [...objects]), [[2]]);
});

test('all languages have the same texts and values', () => {
    const catalogs = path.join(root, 'js/i18n/locales/catalogs');
    const texts = file => Object.fromEntries([...read(path.join(catalogs, file)).matchAll(/"((?:printCheck|context|toolbar)\.[\w.]+)":\s*("(?:[^"\\]|\\.)*")/g)]
        .map(([, key, text]) => [key, JSON.parse(text)]));
    const values = entries => Object.entries(entries).filter(([key]) => key.startsWith('printCheck.'))
        .map(([key, text]) => [key, [...text.matchAll(/\{\{(\w+)\}\}/g)].map(([, name]) => name).sort()]);
    const expected = values(texts('it.js'));
    assert.equal(expected.length, 96);
    const files = readdirSync(catalogs).filter(file => file.endsWith('.js'));
    assert.equal(files.length, 11);
    for (const file of files) {
        const entries = texts(file);
        assert.deepEqual(values(entries), expected, file);
        // The remedies name the commands as the reader sees them.
        for (const [key, command] of [['hole.text', 'context.union'], ['hole.text', 'printCheck.show'], ['below.text', 'context.split'], ['thin.split', 'context.separate'], ['floating.keys', 'printCheck.show'],
            ['hanging.lower', 'printCheck.show'], ['hanging.lower', 'context.separate']]) {
            const text = entries['printCheck.' + key].toLocaleLowerCase(), word = entries[command].toLocaleLowerCase();
            assert.ok(text.includes(word.slice(0, 5)), `${file}: ${key} without ${word}`);
        }
    }
});
