'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {after, before, beforeEach, test} = require('node:test');
const {leaves, byTitle, assertSame, recover, openFile, saveFile, shapes, ...solids} = require('../solids-page.cjs');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
// Cubes of 20 mm, and a plate of 120 x 10 x 40 mm. Those that are not plates have two replicas, 4 mm apart: the three
// together are 28 mm long, and they share 12 mm. Each case says the volume and the corners of what comes out.
const plate = ['plate', [0, 60, 0]], hole = ['hole', [-30, 60, 3]], tooth = ['tooth', [-30, 70, 3]];
const cases = [
    {name: 'hole', pieces: [plate, hole], volume: 42400, corners: [[-60, 55, -20], [60, 65, 20]]},
    {name: 'solid', pieces: [plate, tooth], volume: 56400, corners: [[-60, 55, -20], [60, 80, 20]]},
    {name: 'both', pieces: [plate, hole, ['tooth', [30, 70, -3]]], volume: 50800, corners: [[-60, 55, -20], [60, 80, 20]]},
    {name: 'chosen one by one', all: true, pieces: [plate, hole], volume: 42400, corners: [[-60, 55, -20], [60, 65, 20]]},
    {name: 'intersection', mode: 'intersect', pieces: [plate, tooth], volume: 1200, corners: [[-32, 60, -7], [-20, 65, 13]]},
    {name: 'envelope', mode: 'envelope', pieces: [['cube', [-30, 60, 0], true], ['tooth', [0, 60, 0]]], volume: 23200,
        corners: [[-40, 50, -10], [18, 70, 10]]}
];
let page;

before(async () => {
    page = await solids.start(chromium);
    await page.evaluate(() => {
        window.build = async ({name, pieces}, z = 0) => {
            for (const [title, at, alone] of pieces) {
                const solid = await create('Cube', `${name}, ${title}`);
                if (title === 'plate') handle(solid, [[[0, 0, 0], [6, 0.5, 2]]]);
                solid.position.set(at[0], at[1], at[2] + z);
                solid.hole = title === 'hole';
                solid.updateMatrixWorld(true);
                if (title !== 'plate' && !alone) replicate(solid, {gap: 4});
            }
        };
        // The solids of a case. Those who click on a replica choose its original, but with Shift they choose the replica too.
        window.solidsOf = ({name, all}) => whole().filter(solid => solid.userData.title.startsWith(name + ',') && (all || !solid.replicaOf));
        window.combine = async (solids, mode = 'union') => {
            main.$apply(() => {
                choose(solids);
                main.boolObjects(mode);
            });
            await until(() => !main.booling);
            const [result] = main.selectedObjects;
            main.$apply(() => main.deselectAll());
            return result;
        };
    });
});
beforeEach(() => page.evaluate(() => clear()));
after(() => solids.stop());

test('the replicas of a solid go in where they are, and come out there', {timeout: 120_000}, async () => {
    const apart = await page.evaluate(async cases => {
        for (const [i, one] of cases.entries()) await build(one, 100 * i);
        return step();
    }, cases);
    const pieces = byTitle(await shapes());
    assert.equal(pieces.length, 27);
    const together = await page.evaluate(async cases => {
        for (const one of cases) (await combine(solidsOf(one), one.mode)).userData.title = one.name;
        return step();
    }, cases);
    const expected = cases.map(({name, volume, corners}, i) => ({name, volume, corners: corners.map(([x, y, z]) => [x, y, z + 100 * i])}));
    const measure = ({title, volume, points}) => ({name: title, volume: Math.round(volume / 10) * 10,
        corners: [Math.min, Math.max].map(end => [0, 1, 2].map(axis => Math.round(end(...points.map(point => point[axis])))))});
    const check = async when => {
        const now = await shapes();
        assert.deepEqual(now.map(measure), expected, when);
        assertSame(byTitle(leaves(now)), pieces, when + ', the pieces inside');
    };
    await check('together');
    const file = await saveFile();

    // Separa writes its step a moment later.
    const separated = await page.evaluate(() => {
        separate();
        return step();
    });
    assertSame(byTitle(await shapes()), pieces, 'separated');
    for (let state = separated; state > apart; state--) await recover('-', state - 1);
    assertSame(byTitle(await shapes()), pieces, 'Undo');
    for (let state = apart; state < together; state++) await recover('+', state + 1);
    await check('Redo');

    await openFile(file);
    await check('opened again');
    await page.evaluate(() => separate());
    assertSame(byTitle(await shapes()), pieces, 'opened again and separated');
    assert.deepEqual(page.errors, []);
});

test('they stay where they are when there is no union', {timeout: 60_000}, async () => {
    const seen = await page.evaluate(async scene => {
        await build(scene);
        const solids = solidsOf(scene), seen = {before: shapes()}, told = [];
        const {runBooleanPair, notifyBoolean} = main;
        main.notifyBoolean = key => told.push(key);
        main.runBooleanPair = () => Promise.reject(Object.assign(new Error('refused'), {code: 'BOOLEAN_RESULT_INVALID', details: {}}));
        await combine(solids);
        seen.refused = shapes();
        main.runBooleanPair = runBooleanPair;
        main.$apply(() => {
            choose(solids);
            main.boolObjects('union');
            main.cancelBooling();
        });
        await pause(50);
        main.$apply(() => main.deselectAll());
        seen.cancelled = shapes();
        await combine(solids.slice(1));
        seen['only holes'] = shapes();
        main.notifyBoolean = notifyBoolean;
        return {...seen, told};
    }, cases[0]);
    assert.deepEqual(seen.told, ['boolean.error.invalidResult', 'boolean.notice.cancelledBody', 'boolean.error.noSolids']);
    for (const when of ['refused', 'cancelled', 'only holes']) assertSame(byTitle(seen[when]), byTitle(seen.before), when);
});

test('chosen with their solids, the replicas move with them and only once', {timeout: 60_000}, async () => {
    const seen = await page.evaluate(async scene => {
        await build(scene);
        const seen = {before: shapes()};
        const move = () => {
            main.$apply(() => {
                main.selectionGroup.position.x += 7;
                main.selectionGroup.updateMatrixWorld(true);
                main.onObjectTransformationRunning();
            });
            main.$apply(() => main.deselectAll());
            return shapes();
        };
        main.$apply(() => choose(whole()));
        seen.chosen = shapes();
        seen.moved = move();
        const union = await combine(solidsOf(scene));
        // Separa leaves all the pieces chosen.
        main.$apply(() => {
            choose([union]);
            main.unBoolObjects();
        });
        seen.separated = shapes();
        seen['separated and moved'] = move();
        return seen;
    }, cases.find(({name}) => name === 'both'));
    const shifted = length => byTitle(seen.before).map(shape => ({...shape, points: shape.points.map(([x, y, z]) => [x + length, y, z])}));
    for (const [when, length] of Object.entries({chosen: 0, moved: 7, separated: 7, 'separated and moved': 14}))
        assertSame(byTitle(seen[when]), shifted(length), when);
});

test('in a union they keep what was done to their solid', {timeout: 120_000}, async () => {
    const {pieces, last} = await page.evaluate(async () => {
        const unions = [];
        // A project with a text or a drawing among them did not open any more.
        const scenes = [['row', 'Cube', 12], ['circle', 'Cube', 12, true], ['text', 'Text', -36], ['drawing', 'Freehand', -36]];
        for (const [i, [title, kind, x, circle]] of scenes.entries()) {
            const plate = await create('Cube', title + ', plate'), solid = await create(kind, title);
            handle(plate, [[[0, 0, 0], [6, 0.5, 2]]]);
            handle(solid, [[[0, 0, 0], [0.4, 1.2, 0.6]]]);
            plate.position.set(0, 60, 100 * i);
            solid.position.set(x, 66, 100 * i);
            for (const one of [plate, solid]) one.updateMatrixWorld(true);
            replicate(solid, {gap: 14, circle});
            main.replicas[solid.name].replicas.forEach((replica, n) => { replica.userData.title += ', ' + n; });
            unions.push([plate, solid]);
        }
        const pieces = shapes();
        for (const solids of unions) await combine(solids);
        return {pieces, last: await step()};
    });
    const file = await saveFile();
    await recover('-', last - 1);
    await recover('+', last);
    await page.evaluate(() => separate());
    assertSame(byTitle(await shapes()), byTitle(pieces), 'Redo');
    await openFile(file);
    await page.evaluate(() => separate());
    assertSame(byTitle(await shapes()), byTitle(pieces), 'opened again');
    assert.deepEqual(page.errors, []);
});

test('a copy of a replica keeps it too, whatever changed the solid', {timeout: 120_000}, async () => {
    const copies = await page.evaluate(async () => {
        window.copies = () => whole().filter(solid => solid.userData.title.includes(','));
        for (const kind of ['Cube', 'Freehand']) {
            const solid = await create(kind);
            handle(solid, [[[0, 0, 0], [0.4, 1.2, 0.6]]]);
            replicate(solid, {circle: true});
            const copy = title => {
                main.$apply(() => {
                    choose([main.replicas[solid.name].replicas[0]]);
                    main.duplicateObjects();
                });
                main.selectedObjects[0].userData.title = `${kind}, ${title}`;
                main.$apply(() => main.deselectAll());
            };
            copy('as it was made');
            handle(main.replicas[solid.name].replicas[0], [[[0, 30, 0], [1, 1, 1]]]);
            copy('turned by itself');
            await edit(solid);
            copy('as its solid again');
            await edit(solid, {rotation: {y: 25}});
            copy('after the panel');
            main.$apply(() => {
                choose([solid]);
                main.selectionGroup.rotation.set(0, 0.5, 0);
                main.selectionGroup.scale.setScalar(0.8);
                main.selectionGroup.updateMatrixWorld(true);
                main.onObjectTransformationRunning();
                main.onObjectTransformationEnd({});
                main.deselectAll();
            });
            copy('after the handles');
        }
        await step();
        return shapes(copies());
    });
    assert.equal(copies.length, 10);
    await openFile(await saveFile());
    assertSame(byTitle(await page.evaluate(() => shapes(copies()))), byTitle(copies), 'opened again');
    // Turned in the panel, and back: each time it starts again from the first shape.
    const turned = await page.evaluate(async () => {
        for (const solid of copies()) {
            await openPanel(solid);
            const {y} = panel().meshProperties.rotation;
            for (const angle of [y + 20, y]) await type({rotation: {y: angle}});
            await closePanel();
        }
        return shapes(copies());
    });
    assertSame(byTitle(turned), byTitle(copies), 'turned and back');
    assert.deepEqual(page.errors, []);
});

test('a solid chosen with a replica of its own counts for two', {timeout: 30_000}, async () => {
    const seen = await page.evaluate(async scene => {
        await build(scene);
        const [hole, replica] = solidsOf({...scene, all: true}).filter(solid => solid.hole);
        const tools = angular.element(document.querySelector('button[data-tool="settings"]')).scope();
        return [[hole], [hole, replica]].map(solids => {
            main.$apply(() => choose(solids));
            return [tools.checkSettable(), tools.checkHammerable()];
        });
    }, cases[0]);
    // The panel of the shape and the points to drag are for one solid.
    assert.deepEqual(seen, [[true, true], [false, false]]);
});
