'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {after, before, beforeEach, test} = require('node:test');
const {both, assertSame, compare, openFile, saveFile, shapes, ...solids} = require('../solids-page.cjs');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const twist = {twisted: true, twistAngle: 20};
const taper = {taped: true, taperForce: 0.4};
const bend = {bended: true, bendForce: 0.2};
const seeThrough = {opacity: 0.5};
// One gesture for each angle: degrees and sizes.
const turn = (...angles) => angles.map(degrees => [degrees, [1, 1, 1]]);
let page;

before(async () => { page = await solids.start(chromium); });
beforeEach(() => page.evaluate(() => clear()));
after(() => solids.stop());

test('a solid without a recipe is deformed only when it is asked', {timeout: 90_000}, async () => {
    await page.evaluate(async ({twist, taper, bend}) => {
        const {createObject} = await import('/js/helpers/srelief-cad.mjs');
        const parts = [await create('Cube'), await create('Cylinder')];
        parts.forEach((part, i) => part.position.set(9 * i, 60, 500));
        await edit(await join(...parts), twist);
        await edit(await create('Imported'), taper);
        await edit(await create('Hammered'), bend);
        const relief = main.addObject(createObject(THREE, {provenance: {source: 'sample', view: 'global'},
            mesh: {w: 4, h: 3, width: 40, depth: 30, base: 2, relief: 5, map: Float32Array.from({length: 12}, (_, i) => i / 11)}}));
        relief.position.set(0, 60, 900);
        relief.userData.title = 'Relief';
        await edit(relief, twist);
    }, {twist, taper, bend});
    const now = await shapes();
    assert.deepEqual(now.map(({title}) => title), ['union', 'Imported', 'Hammered', 'Relief']);
    // Its shape is the one it has: the panel does not say how it came to it.
    const asked = await page.evaluate(async () => {
        const asked = [];
        for (const solid of whole()) {
            await openPanel(solid);
            const {twisted, taped, bended} = panel().meshProperties;
            asked.push(twisted || taped || bended);
            await type({opacity: 0.5});
            await closePanel();
        }
        return asked;
    });
    assert.deepEqual(asked, [false, false, false, false]);
    assertSame(await shapes(), now, 'see-through');
    await openFile(await saveFile());
    assertSame(await shapes(), now, 'the file opened again');

    // Another one is made on it, and while the panel is open the last values are the only ones.
    const [once, twice] = await page.evaluate(async () => {
        const [union] = whole(), before = main.cloneGeometry(union.geometry);
        await edit(union, {taped: true, taperForce: 0.4});
        const once = shapes([union]);
        union.geometry = before;
        await edit(union, {taped: true, taperForce: 0.2}, {taperForce: 0.4}, {opacity: 1});
        return [once, shapes([union])];
    });
    assertSame(twice, once, 'typed again');
});

test('the angles typed in one visit turn the solid once', {timeout: 120_000}, async () => {
    const wrong = {}, tilted = {rotation: {x: 30}}, both = {rotation: {y: 40}};
    const check = async (title, kind, one, other) => {
        const told = await compare(kind, one, other);
        if (told) wrong[kind + ' ' + title] = told;
    };
    for (const kind of ['Text', 'Dodecahedron', 'Points', 'Freehand', 'Revolution']) {
        await check('turned twice', kind, [[tilted, both]], [turn([30, 0, 0], [0, 40, 0])]);
        await check('and then deformed', kind, [[tilted, both], twist], [turn([30, 0, 0], [0, 40, 0]), twist]);
        await check('deformed in between', kind, [[tilted, twist, both, seeThrough]], [turn([30, 0, 0]), twist, turn([0, 40, 0])]);
    }
    assert.deepEqual(wrong, {});

    await page.evaluate(() => clear());
    await page.evaluate(async () => {
        for (const kind of ['Text', 'Dodecahedron', 'Points']) {
            await edit(await create(kind), {rotation: {x: 30}}, {rotation: {y: 40}}, {rotation: {z: 50}});
        }
    });
    const now = await shapes(), file = await saveFile();
    assert.deepEqual(JSON.parse(file).objects.map(solid => solid.transformations.length), [1, 1, 1]);
    await openFile(file);
    assertSame(await shapes(), now, 'the file opened again');
});

test('a drawing turned or deformed in Proprietà can still be drawn again', {timeout: 60_000}, async () => {
    const told = await page.evaluate(async twist => {
        const told = {};
        for (const [kind, can] of [['Freehand', 'canEditFreehandSource'], ['Revolution', 'matchesLatheSource']]) {
            const solid = await create(kind), before = shapes([solid]), editable = [];
            for (const change of [{rotation: {x: 30}}, {rotation: {x: -30}}, twist, {twisted: false}]) {
                await openPanel(solid);
                await type(change);
                editable.push(main[can](solid));
                await closePanel();
            }
            told[kind] = {editable, before, now: shapes([solid])};
        }
        return told;
    }, twist);
    for (const [kind, {editable, before, now}] of Object.entries(told)) {
        assert.deepEqual(editable, [true, true, false, true], kind + ': only a deformation prevents it, while there is one');
        assertSame(now, before, 'as it was');
    }
});

test('an angle already typed is not given again after the project is saved', {timeout: 120_000}, async () => {
    const wrong = {};
    for (const [saving, save] of Object.entries({
        'the automatic save': () => new Promise((resolve, reject) =>
            main.saveToLocalStorage(true, true, error => error ? reject(error) : resolve())),
        'the file': () => main.buildSPJData(false),
        'a step of the History': () => step()
    })) {
        for (const kind of ['Text', 'Dodecahedron', 'Points', 'Freehand', 'Revolution', 'Ruler']) {
            await page.evaluate(() => clear());
            const [before, later, again, expected] = await page.evaluate(async ({kind, save, seeThrough}) => {
                const solid = await create(kind), other = await create(kind);
                const shapeOf = solid => shapes([solid])[0];
                handle(other, [[[40, 0, 0], [1, 1, 1]]]);
                other.position.copy(solid.position);
                await openPanel(solid);
                await type({rotation: {x: 30}});
                const before = shapeOf(solid);
                await eval('(' + save + ')')();
                await type(seeThrough);
                const later = shapeOf(solid);
                await type({rotation: {x: 40}});
                const again = shapeOf(solid);
                await closePanel();
                return [before, later, again, shapeOf(other)];
            }, {kind, save: String(save), seeThrough: {opacity: 0.5, bendForce: 0.6}});
            const told = [solids.distance(before, later), solids.distance(again, expected)].map(far => far.toFixed(3));
            if (told.some(far => far !== '0.000')) wrong[kind + ' and ' + saving] = told;
        }
    }
    assert.deepEqual(wrong, {});
});

test('a resized solid keeps its sizes, unless another one is typed', {timeout: 90_000}, async () => {
    const wrong = {};
    // The panel shows them rounded.
    for (const kind of ['Torus', 'Halfsphere', 'Tubesegment', 'Roof', 'Roundedroof', 'Star', 'Dodecahedron']) {
        for (const sizes of [[0.7, 0.7, 0.7], [0.37, 1.3, 0.37]]) {
            const told = await compare(kind, [[[[0, 0, 0], sizes]], both, seeThrough, {opacity: 0.7}], [[[[0, 0, 0], sizes]], both]);
            if (told) wrong[kind + ' ' + sizes] = told;
        }
    }
    assert.deepEqual(wrong, {});
    const typed = await page.evaluate(async () => {
        const told = {};
        for (const [kind, name] of [['Torus', 'radius'], ['Halfsphere', 'radius'], ['Dodecahedron', 'radius'], ['Roof', 'width']]) {
            clear();
            const solid = await create(kind);
            handle(solid, [[[0, 0, 0], [0.5, 0.5, 0.5]]]);
            // One key after the other.
            await edit(solid, {parameters: {[name]: 1}}, {parameters: {[name]: 12}});
            told[kind] = solid.geometry.parameters[name];
        }
        return told;
    });
    assert.deepEqual(typed, {Torus: 24, Halfsphere: 24, Dodecahedron: 24, Roof: 24});
    assert.deepEqual(page.errors, []);
});
