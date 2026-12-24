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
let kernel, checkSection, thickenSection;

before(async () => {
    const {default: factory} = await import(pathToFileURL(path.join(root, 'lib/manifold/manifold.js')));
    kernel = await factory();
    kernel.setup();
    ({checkSection, thickenSection} = vm.runInNewContext(
        read(path.join(workers, 'print-check.js')) + '\n({checkSection, thickenSection});'));
});

const rect = (x, y, width, height) => kernel.CrossSection.square([width, height]).translate([x, y]);
const join = (...sections) => kernel.CrossSection.union(sections);
const near = (actual, expected, tolerance) =>
    assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} instead of ${expected} ± ${tolerance}`);

// The real worker script, with its own lazy loading, on the kernel loaded above.
function startWorker() {
    const messages = [];
    const location = {search: '?v=test', toString: () => String(pathToFileURL(path.join(workers, 'vector-relief-worker.js')))};
    const context = vm.createContext({URL, performance, console, testKernel: kernel,
        self: {location, postMessage: message => messages.push(structuredClone(message))}});
    const load = name => vm.runInContext(read(path.join(workers, name.split('?')[0])), context, {filename: name});
    context.importScripts = load;
    load('vector-relief-worker.js');
    vm.runInContext('getKernel = async () => testKernel;', context);
    return async data => {
        await context.self.onmessage({data: structuredClone(data)});
        return messages.splice(0).at(-1);
    };
}

// 400 × 240 px, so a pixel is a quarter of a millimetre on a relief 100 mm wide.
function drawing() {
    const width = 400, height = 240;
    const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
    const paint = (x, y, w, h) => {
        for (let row = y; row < y + h; row++) for (let column = x; column < x + w; column++)
            rgba.set([0, 0, 0], (row * width + column) * 4);
    };
    paint(40, 40, 120, 120);
    paint(200, 40, 2, 120);
    paint(240, 60, 2, 2);
    paint(280, 238, 80, 2);
    return {width, height, rgba, mode: 'bw', count: 5, threshold: 128, minimum: 1, smoothing: 0,
        engine: 'grid', detail: .46, fitting: .5, rightAngle: true, type: 'trace', request: 1};
}
const bw = {width: 100, base: 2, heights: [3, 0], invert: false, type: 'build', request: 1};

test('strokes, dots and links below the minimum are measured, wide shapes and corners are not', () => {
    const star = kernel.CrossSection.ofPolygons([Array.from({length: 10}, (_, index) => {
        const radius = index % 2 ? 5 : 14, angle = index * Math.PI / 5;
        return [radius * Math.cos(angle), radius * Math.sin(angle)];
    })]);
    for (const wide of [rect(0, 0, 20, 20), rect(0, 0, 20, minimum), kernel.CrossSection.circle(2, 64), star]) {
        assert.equal(checkSection(wide, minimum).length, 0);
        assert.equal(thickenSection(kernel, wide, minimum), null);
    }
    for (const width of [.2, .4, .7]) {
        const [stroke, ...others] = checkSection(rect(0, 0, 20, width), minimum);
        assert.equal(others.length, 0);
        near(stroke.width, width, .01);
    }
    const ring = kernel.CrossSection.circle(8, 96).subtract(kernel.CrossSection.circle(7.5, 96));
    near(checkSection(ring, minimum)[0].width, .5, .02);
    assert.equal(checkSection(kernel.CrossSection.circle(.25, 24), minimum).length, 1);
    const tail = checkSection(join(rect(0, 0, 10, 10), rect(9, 5, 9, .4)), minimum);
    assert.equal(tail.length, 1);
    near(tail[0].width, .4, .02);
    assert.equal(checkSection(join(rect(0, 0, 8, 8), rect(7, 4, 3, .2), rect(9, 0, 8, 8)), minimum).length, 1);
    assert.equal(checkSection(rect(0, 0, 0, 0), minimum).length, 0);
});

test('a small dot counts however smooth its contour is', () => {
    for (const sides of [12, 32, 48, 96, 512]) {
        assert.equal(checkSection(kernel.CrossSection.circle(.42, sides), minimum).length, 0);
        for (const stretch of [1, .7, .4]) for (const size of [.15, .5, .75]) {
            const dot = kernel.CrossSection.circle(size / 2, sides).scale([1, stretch]);
            assert.equal(checkSection(dot, minimum).length, 1, `${sides} sides, ${size} × ${size * stretch} mm`);
            assert.equal(checkSection(thickenSection(kernel, dot, minimum), minimum).length, 0);
        }
    }
});

test('thickening reaches the minimum, keeps wide shapes and holes, and stays in the frame', () => {
    const body = rect(0, 0, 10, 10);
    const ring = kernel.CrossSection.circle(6, 96).subtract(kernel.CrossSection.circle(5.6, 96)).translate([30, 9]);
    const drawn = join(body, rect(9, 5, 9, .3), ring, rect(5, 20, 20, .1), kernel.CrossSection.circle(.2, 24).translate([40, 20]));
    const frame = rect(0, 0, 45, 20.1);
    const thick = thickenSection(kernel, drawn, minimum, frame);
    assert.equal(checkSection(thick, minimum).length, 0);
    assert.ok(thick.subtract(frame).area() < 1e-9);
    assert.ok(drawn.intersect(frame).subtract(thick).area() < 1e-3);
    assert.equal(thick.intersect(rect(23, 2, 14, 14)).numContour(), 2);
    // Away from the tail, the square is still the same square.
    near(thick.intersect(rect(-2, -2, 11, 6)).area(), body.intersect(rect(-2, -2, 11, 6)).area(), 1e-6);
    const [added] = thickenSection(kernel, rect(0, 0, 20, .3), minimum).toPolygons();
    const heights = added.map(({y}) => y);
    near(Math.max(...heights) - Math.min(...heights), .9, .1);
    // Strokes that grow into each other must not leave a new narrow link.
    const crossing = join(...Array.from({length: 12}, (_, index) => rect(0, 0, 9, .15).rotate(index * 7).translate([index * .7, 0])));
    assert.equal(checkSection(thickenSection(kernel, crossing, minimum), minimum).length, 0);
});

test('every height is checked and a stroke is counted once', async () => {
    const send = startWorker();
    await send({...drawing(), request: 0});
    const box = (x, y, w, h) => [[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]];
    const relief = {width: 100, base: 1, pixels: 100, height: 60, invert: false, heights: [0, 3, 5, 2], regions: [
        {id: 0, color: 1, rings: box(10, 10, 20, 20)}, {id: 1, color: 3, rings: box(30, 20, 15, .4)},
        {id: 2, color: 2, rings: box(60, 10, .5, 30)}, {id: 3, color: 0, rings: box(80, 10, .2, 30)}
    ]};
    const checkRelief = vm.runInNewContext(['vector-relief-worker.js', 'print-check.js'].map(name =>
        read(path.join(workers, name))).join('\n') + '\ncheckRelief;', {URL, performance,
        self: {location: String(pathToFileURL(path.join(workers, 'vector-relief-worker.js')))}});
    for (const split of [undefined, true]) {
        const {count, narrowest, positions, indices} = checkRelief(kernel, {...relief, split}, minimum);
        assert.equal(count, 2);
        near(narrowest, .4, .02);
        const tops = Array.from(positions).filter((_, index) => index % 3 === 2);
        assert.ok(Math.min(...tops) >= 1 && Math.max(...tops) <= 6.05);
        assert.ok(Array.from(indices).every(index => index < positions.length / 3));
    }
    assert.equal(checkRelief(kernel, relief, .3).count, 0);
});

test('the recipe rebuilds the same solid and thickens again only for another width', async () => {
    const send = startWorker();
    const failed = await send({type: 'check', request: 1, sequence: 9, minWidth: minimum});
    assert.ok(failed.error);
    assert.equal(failed.sequence, 9);
    const {trace} = await send(drawing());
    const check = async sequence => (await send({type: 'check', request: 1, sequence, minWidth: minimum})).check;

    const plain = (await send(bw)).mesh;
    assert.equal(plain.constructionRegions, undefined);
    assert.equal((await check(1)).count, 3);
    const thick = (await send({...bw, minWidth: minimum})).mesh;
    assert.equal((await check(2)).count, 0);
    const taller = (await send({...bw, minWidth: minimum, heights: [6, 0]})).mesh;
    assert.deepEqual(taller.constructionRegions, thick.constructionRegions);
    assert.ok(thick.constructionRegions.flatMap(region => region.rings.flat())
        .every(([x, y]) => x >= 0 && x <= 400 && y >= 0 && y <= 240));

    const recipe = JSON.parse(JSON.stringify({...trace, constructionRegions: thick.constructionRegions,
        parameters: {width: 100, base: 2, heights: [3, 0], invert: false, minWidth: minimum}}));
    const rebuild = async (values, renew) =>
        (await send({...recipe.parameters, ...values, recipe, type: 'rebuild', request: 2, renew, repair: !!renew})).mesh;
    const same = await rebuild({});
    assert.deepEqual(same.positions, thick.positions);
    assert.deepEqual(same.indices, thick.indices);
    assert.equal(same.constructionRegions, undefined);

    // Another width starts again from the drawing, as if it had been chosen before inserting.
    for (const [width, thickened] of [[50, true], [400, false]]) {
        const renewed = await rebuild({width}, true);
        const fresh = (await send({...bw, width, minWidth: minimum})).mesh;
        assert.deepEqual(renewed.positions, fresh.positions);
        assert.deepEqual(renewed.constructionRegions, fresh.constructionRegions);
        assert.equal(!!renewed.constructionRegions, thickened);
    }
    // Without a new width the saved regions are used as they are, whatever made them.
    recipe.constructionRegions = recipe.regions;
    assert.deepEqual((await rebuild({})).positions, plain.positions);
});

test('all languages have the same texts and values', () => {
    const catalogs = path.join(root, 'js/i18n/locales/catalogs');
    const entries = file => Object.fromEntries([...read(path.join(catalogs, file)).matchAll(/"(relief\.print\w+)":\s*("(?:[^"\\]|\\.)*")/g)]
        .map(([, key, text]) => [key, [...JSON.parse(text).matchAll(/\{\{(\w+)\}\}/g)].map(([, name]) => name).sort()]));
    const expected = entries('it.js');
    assert.equal(Object.keys(expected).length, 13);
    const files = readdirSync(catalogs).filter(file => file.endsWith('.js'));
    assert.equal(files.length, 11);
    for (const file of files) assert.deepEqual(entries(file), expected, file);
});
