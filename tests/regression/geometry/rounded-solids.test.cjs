'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {after, before, beforeEach, test} = require('node:test');
const {turned, stretched, both, leaves, byTitle, assertSame, compare, recover, openFile, saveFile, shapes, resume, ...solids} =
    require('../solids-page.cjs');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const kinds = ['Cube', 'Cylinder', 'Cone', 'Pyramid', 'Roof', 'Roundedroof',
    'Tetrahedron', 'Octahedron', 'Dodecahedron', 'Icosahedron'];
let page;

before(async () => { page = await solids.start(chromium); });
beforeEach(() => page.evaluate(() => clear()));
after(() => solids.stop());

test('a rounded solid that is then turned, stretched or both keeps its shape', {timeout: 180_000}, async () => {
    const steps = await page.evaluate(async ({kinds, turned, stretched, both}) => {
        const make = async (title, kind, gestures, change) => {
            const solid = await create(kind, title);
            await edit(solid, {roundSize: 2, ...change});
            handle(solid, gestures);
        };
        await make('turned', 'Cube', turned);
        await make('stretched', 'Cube', stretched);
        await make('smooth', 'Cube', both, {roundPrecision: 8});
        await make('twisted', 'Cube', both, {twisted: true, twistAngle: 40});
        for (const kind of kinds) await make(kind, kind, both);
        return step();
    }, {kinds, turned, stretched, both});
    const now = await shapes();
    // The next step has nothing to do with them.
    await page.evaluate(async () => {
        await create('Cube', 'another');
        await step();
    });
    await recover('-', steps);
    assertSame(await shapes(), now, 'Undo');
    await recover('+', steps + 1);
    assertSame((await shapes()).slice(0, -1), now, 'Redo');
    await recover('-', steps);

    const file = await saveFile();
    await resume(now.length);
    assertSame(await shapes(), now, 'the copy in the browser');

    await openFile(file);
    assertSame(await shapes(), now, 'the file opened again');
    // The file says when each solid was rounded: before the first gesture.
    assert.deepEqual([...new Set(JSON.parse(file).objects.map(solid => solid.roundAfterTransformations))], [0]);
});

test('the pieces of a union keep their shape too, together and apart', {timeout: 90_000}, async () => {
    const steps = await page.evaluate(async ({turned, both}) => {
        const parts = [];
        for (const kind of ['Cube', 'Cylinder', 'Pyramid']) parts.push(await create(kind));
        for (const part of parts) await edit(part, {roundSize: 2});
        // One before, one after and one between two gestures.
        handle(parts[0], turned);
        handle(parts[1], [[[0, 0, 0], [1, 1.5, 1]]]);
        await edit(parts[1], {roundSize: 3});
        handle(parts[1], [[[40, 0, 0], [1, 1, 1]]]);
        parts.forEach((part, i) => part.position.set(9 * i, 60, 0));
        const union = await join(await join(parts[0], parts[1]), parts[2]);
        handle(union, both);
        return step();
    }, {turned, both});
    const now = await shapes(), pieces = leaves(now);
    assert.deepEqual(pieces.map(({title}) => title).sort(), ['Cube', 'Cylinder', 'Pyramid']);
    await page.evaluate(async () => {
        await create('Cube', 'another');
        await step();
    });
    await recover('-', steps);
    assertSame(leaves(await shapes()), pieces, 'Undo');
    await openFile(await saveFile());
    assertSame(await shapes(), now, 'the union opened again');
    assertSame(leaves(await shapes()), pieces, 'its pieces in the file opened again');

    await page.evaluate(() => separate());
    assertSame(byTitle(await shapes()), byTitle(pieces), 'the pieces, separated');
    await openFile(await saveFile());
    assertSame(byTitle(await shapes()), byTitle(pieces), 'the pieces, separated and opened again');
});

test('the replicas of a rounded solid are rounded in the file opened again', {timeout: 60_000}, async () => {
    await page.evaluate(async turned => {
        const solid = await create('Cube');
        await edit(solid, {roundSize: 2});
        handle(solid, turned);
        replicate(solid);
    }, turned);
    const now = await shapes();
    assert.equal(now.length, 3);
    await openFile(await saveFile());
    assertSame(byTitle(await shapes()), byTitle(now), 'the file opened again');
});

test('Proprietà rounds a solid as it was before it was turned', {timeout: 180_000}, async () => {
    const wrong = {};
    const check = async (title, kind, one, other) => {
        const told = await compare(kind, one, other);
        if (told) wrong[title] = told;
    };
    const round = {roundSize: 2};
    for (const kind of ['Cube', 'Cone', 'Icosahedron']) await check(kind + ' turned and then rounded', kind, [turned, round], [round, turned]);
    await check('stretched, turned and then rounded', 'Cube', [stretched, turned, round], [{parameters: {width: 30}}, round, turned]);
    await check('turned, then another size', 'Cube', [round, turned, {parameters: {width: 30}}], [{parameters: {width: 30}}, round, turned]);
    await check('turned and stretched, then see-through', 'Cube', [round, both, {opacity: 0.5}], [round, both]);
    await check('turned and stretched, then smoother', 'Cube', [round, both, {roundPrecision: 8}], [{roundSize: 2, roundPrecision: 8}, both]);
    await check('turned in Proprietà', 'Cube', [round, {rotation: {y: 30}}, {opacity: 0.5}], [round, turned]);
    await check('no longer rounded', 'Cube', [round, both, {roundSize: 0}], [both]);
    // The radius is the one written in the panel also on a solid already stretched.
    await check('stretched and then rounded', 'Cube', [stretched, round], [{parameters: {width: 30}}, round]);
    await check('rounded, stretched and rounded again', 'Cube', [round, stretched, {roundSize: 3}], [{parameters: {width: 30}}, {roundSize: 3}]);
    assert.deepEqual(wrong, {});
});

test('a change that does nothing is not counted', {timeout: 60_000}, async () => {
    const [now, count] = await page.evaluate(async ({turned, stretched}) => {
        const solid = await create('Cube');
        // Turned in Proprietà and turned back: it stays in the list, the file leaves it out.
        await edit(solid, {rotation: {y: 30}}, {rotation: {y: 0}});
        handle(solid, stretched);
        await edit(solid, {roundSize: 2});
        handle(solid, turned);
        return [shapes(), solid.transformations.length];
    }, {turned, stretched});
    const file = await saveFile(), [saved] = JSON.parse(file).objects;
    assert.deepEqual([count, saved.transformations.length, saved.roundAfterTransformations], [3, 2, 1]);
    await openFile(file);
    assertSame(await shapes(), now, 'the file opened again');
});

test('an older project opens as it did, and stays as it is', {timeout: 60_000}, async () => {
    // Saved by 2.7.1, which rounded last. The volumes are those it showed when it opened the file.
    const older = fs.readFileSync(path.join(__dirname, 'fixtures', 'rounded-before-2.7.2.spj'), 'utf8');
    const volumes = shapes => leaves(shapes).map(({title, volume}) => [title, Math.round(volume)]);
    await openFile(older);
    const now = await shapes();
    assert.deepEqual(volumes(now), [['turned', 8097], ['stretched', 11483], ['stretched and turned', 12274],
        ['piece turned', 8097], ['piece', 7563]]);
    // From now on nothing changes, even turning it again.
    await page.evaluate(gestures => whole().forEach(solid => handle(solid, gestures)), both);
    const later = await shapes();
    await openFile(await saveFile());
    assertSame(leaves(await shapes()), leaves(later), 'turned again, saved and opened');

    // The way to put right a solid that was only turned: another radius in Proprietà, and then its own again.
    await openFile(older);
    await page.evaluate(() => edit(whole()[0], {roundSize: 3}, {roundSize: 2}));
    assert.deepEqual(volumes(await shapes()).find(([title]) => title === 'turned'), ['turned', 7563]);

    // A number that cannot be true is as none.
    const spoiled = JSON.parse(older);
    [-1, 1.5, 'x', 99].forEach((number, i) => {
        const solid = spoiled.objects[Math.min(i, 3)];
        (solid.object.children?.[0] || solid).roundAfterTransformations = number;
    });
    await openFile(JSON.stringify(spoiled));
    assertSame(leaves(await shapes()), leaves(now), 'a wrong number');
    assert.deepEqual(page.errors, []);
});
