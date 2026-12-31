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
// Gentle: a union refuses a solid whose faces cross.
const twist = {twisted: true, twistAngle: 20};
const taper = {taped: true, taperForce: 0.4};
const bend = {bended: true, bendForce: 0.2};
// Rulers and set squares are measures: nobody can deform them.
const kinds = ['Cube', 'Prismapoligonale', 'Sphere', 'Tubesegment', 'Star', 'ScholafabraLogo', 'Text', 'Dodecahedron',
    'Points', 'Freehand', 'Revolution'];
let page;

before(async () => { page = await solids.start(chromium); });
beforeEach(() => page.evaluate(() => clear()));
after(() => solids.stop());

test('each kind of solid keeps its shape, deformed before and after it is turned and stretched', {timeout: 180_000}, async () => {
    const steps = await page.evaluate(async ({kinds, both, changes}) => {
        for (const [i, kind] of [...kinds, 'Points', 'Freehand'].entries()) {
            const solid = await create(kind);
            if (i >= kinds.length) {
                // As in older projects, which do not have the recipe of a drawing.
                delete solid.geometry.splineRecipe;
                delete solid.geometry.freehandRecipe;
                solid.geometry.center();
            }
            await edit(solid, changes[i % 3]);
            handle(solid, both);
            await edit(solid, changes[(i + 1) % 3]);
            handle(solid, both);
        }
        return step();
    }, {kinds, both, changes: [twist, taper, bend]});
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
    // The file says how many transformations come before each deformation.
    const [cube] = JSON.parse(file).objects;
    assert.deepEqual([cube.twistAfterTransformations, cube.taperAfterTransformations], [0, 2]);

    // Proprietà makes them again to change something that has nothing to do with their shape: the values of the
    // deformation that each of them does not have.
    await page.evaluate(async values => {
        for (const [i, solid] of whole().entries()) await edit(solid, {opacity: 0.5, ...values[(i + 2) % 3]});
    }, [{twistAngle: 30}, {taperForce: 0.7}, {bendForce: 0.7}]);
    assertSame(await shapes(), now, 'see-through');
});

test('Proprietà changes only what is asked', {timeout: 120_000}, async () => {
    const wrong = {}, tilted = [[[30, 0, 0], [1, 1, 1]]], round = {roundSize: 2};
    const check = async (title, one, other) => {
        const told = await compare('Cube', one, other);
        if (told) wrong[title] = told;
    };
    await check('tilted, then another angle', [twist, tilted, {twistAngle: 30}], [{...twist, twistAngle: 30}, tilted]);
    await check('tilted, then another size', [twist, tilted, {parameters: {width: 30}}], [{parameters: {width: 30}}, twist, tilted]);
    await check('tilted in Proprietà', [twist, {rotation: {x: 30}}, {opacity: 0.5}], [twist, tilted]);
    await check('no longer twisted', [twist, tilted, {twisted: false}], [tilted]);
    await check('no longer twisted, but bent', [twist, tilted, bend, tilted, {twisted: false}], [tilted, bend, tilted]);
    // A new deformation is made on the solid as it is seen.
    await check('stretched and then bent', [stretched, bend], [{parameters: {width: 30}}, bend]);
    // A rounding always follows the deformations that it finds or that come next to it.
    for (const change of [twist, taper, bend]) {
        await check('rounded, turned and then ' + Object.keys(change)[0], [round, turned, change], [change, round, turned]);
        await check(Object.keys(change)[0] + ' and then rounded', [turned, change, turned, round], [turned, change, round, turned]);
    }
    // A quarter turn around the axis of the twist can come before it or after.
    const quarter = [[[0, 90, 0], [1, 1, 1]]];
    await check('turned, twisted and then rounded', [quarter, twist, round], [twist, round, quarter]);
    assert.deepEqual(wrong, {});
});

test('the pieces of a union keep their shape too, together and apart', {timeout: 120_000}, async () => {
    const steps = await page.evaluate(async ({turned, stretched, both, changes}) => {
        const kinds = ['Cube', 'Cylinder', 'Prismapoligonale', 'ScholafabraLogo'], parts = [];
        for (const [i, kind] of kinds.entries()) {
            const part = await create(kind);
            await edit(part, changes[i % 3]);
            handle(part, [turned, stretched, both][i % 3]);
            parts.push(part);
        }
        const others = parts.slice(1);
        let union = parts[0];
        union.position.set(0, 60, 500);
        for (const [i, part] of others.entries()) {
            part.position.set(9 * (i + 1), 60 + 3 * (i % 2), 500);
            union = await join(union, part);
        }
        handle(union, both);
        return step();
    }, {turned, stretched, both, changes: [twist, taper, bend]});
    const now = await shapes(), pieces = leaves(now);
    assert.equal(pieces.length, 4);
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

test('the replicas of a deformed solid are as it is', {timeout: 90_000}, async () => {
    const steps = await page.evaluate(async ({turned, twist, taper}) => {
        const solid = await create('Cube', 'cube');
        await edit(solid, twist);
        handle(solid, turned);
        replicate(solid);
        const parts = [await create('Cube'), await create('Cylinder')];
        parts.forEach((part, i) => part.position.set(9 * i, 60, 500));
        const union = await join(...parts);
        await edit(union, taper);
        replicate(union);
        return step();
    }, {turned, twist, taper});
    const volumes = shapes => [...new Set(shapes.map(({title, volume}) => title + ' ' + volume.toFixed(3)))].sort();
    const now = await shapes();
    assert.equal(now.length, 6);
    assert.equal(volumes(now).length, 2, 'a replica is another solid: ' + volumes(now));
    await page.evaluate(async () => {
        await create('Cube', 'another');
        await step();
    });
    await recover('-', steps);
    assert.deepEqual(volumes(await shapes()), volumes(now), 'Undo');
    await openFile(await saveFile());
    assert.deepEqual(volumes(await shapes()), volumes(now), 'the file opened again');
    // They follow it in Proprietà.
    await page.evaluate(twist => edit(whole().find(solid => solid.replicaMaster && !solid.children.length), {twistAngle: 10}), twist);
    const later = volumes(await shapes());
    assert.equal(later.length, 2, 'after Proprietà: ' + later);
    assert.notDeepEqual(later, volumes(now));
});

test('the dashed lines are the axes of the solid as it is now', {timeout: 60_000}, async () => {
    const lines = await page.evaluate(async change => {
        const solid = await create('Cube');
        await edit(solid, change);
        handle(solid, [[[0, 0, 90], [1, 1, 1]]]);
        await openPanel(solid);
        await type({opacity: 0.5});
        const seen = () => ['twistNormal', 'taperNormal', 'bendNormal'].map(name => main.scene.getObjectByName(name)?.geometry.vertices
            .map(end => end.clone().sub(solid.position).toArray().map(value => Math.round(value) + 0)));
        const lines = [seen()];
        await closePanel();
        return [...lines, seen()];
    }, {...twist, ...bend});
    assert.deepEqual(lines, [[[[-100, 0, 0], [100, 0, 0]], undefined, [[0, 0, 100], [0, 0, -100]]],
        [undefined, undefined, undefined]]);
});

test('an older project opens as it did, and stays as it is', {timeout: 90_000}, async () => {
    // Saved by 2.7.1, which deformed first. The volumes are those it showed when it opened the file.
    const older = fs.readFileSync(path.join(__dirname, 'fixtures', 'deformed-before-2.7.2.spj'), 'utf8');
    const volumes = shapes => leaves(shapes).map(({title, volume}) => [title, Math.round(volume)]);
    await openFile(older);
    const now = await shapes();
    assert.deepEqual(volumes(now), [['twisted and turned', 3070], ['turned and twisted', 3070],
        ['turned, tapered and turned', 13952], ['stretched, bent and rounded', 2088], ['drawing', 4528],
        ['piece twisted', 8000], ['piece', 8000], ['twisted, with copies', 2558], ['twisted, with copies', 2558],
        ['twisted, with copies', 2558]]);
    // From now on nothing changes, even turning it again. The replicas keep the distance of the solid as it was.
    await page.evaluate(gestures => whole().filter(solid => !solid.replicaMaster && !solid.replicaCoords)
        .forEach(solid => handle(solid, gestures)), both);
    const later = await shapes();
    await openFile(await saveFile());
    assertSame(byTitle(leaves(await shapes())), byTitle(leaves(later)), 'turned again, saved and opened');

    // The way to put right a solid that was turned first: no deformation in Proprietà, and then its own again.
    await openFile(older);
    await page.evaluate(() => edit(whole()[1], {twisted: false}, {twisted: true}));
    assert.deepEqual(volumes(await shapes()).find(([title]) => title === 'turned and twisted'), ['turned and twisted', 4586]);

    // A number that cannot be true is as none.
    const spoiled = JSON.parse(older);
    [-1, 1.5, 'x', 99].forEach((number, i) => {
        Object.assign(spoiled.objects[i], {twistAfterTransformations: number, taperAfterTransformations: number,
            bendAfterTransformations: number});
    });
    spoiled.objects[4].drawingCenter = 'x';
    await openFile(JSON.stringify(spoiled));
    assertSame(leaves(await shapes()), leaves(now), 'a wrong number');
    assert.deepEqual(page.errors, []);
});
