'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {after, before, beforeEach, test} = require('node:test');
const {both, assertSame, compare, ...solids} = require('../solids-page.cjs');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const twist = {twisted: true, twistAngle: 20};
const seeThrough = {opacity: 0.5};
let page;

before(async () => { page = await solids.start(chromium); });
beforeEach(() => page.evaluate(() => clear()));
after(() => solids.stop());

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
