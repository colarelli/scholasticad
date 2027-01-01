'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {after, before, test} = require('node:test');
const {byTitle, assertSame, recover, openFile, saveFile, shapes, ...solids} = require('../solids-page.cjs');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
// A plate of 120 x 10 x 40 mm and a cube of 20 mm changed by hand, in the order they are chosen in.
const cases = [
    {name: 'after the plate', pieces: ['plate', 'hammered']},
    {name: 'chosen first', pieces: ['hammered', 'plate']},
    {name: 'turned before', pieces: ['plate', 'hammered'], gestures: [[[0, 30, 0], [1, 1, 1]], [[0, 0, 0], [1.5, 1.2, 0.7]]]},
    {name: 'hole', pieces: ['plate', 'hammered']},
    {name: 'intersection', mode: 'intersect', pieces: ['plate', 'hammered']},
    {name: 'in another union', pieces: ['plate', 'hammered'], last: 'cube'}
];
let page;

before(async () => {
    page = await solids.start(chromium);
    await page.evaluate(() => {
        const place = {plate: [0, 60, 0], hammered: [10, 66, 3], cube: [-30, 70, 0]};
        // Modifica a mano shows the corners of the solid: two of those above go down. The origin of the solid is then no
        // longer in its middle, and centring it again would move it.
        const hammer = async solid => {
            const toggle = () => main.$apply(() => {
                choose([solid]);
                main.$root.$broadcast('toggleHammer');
            });
            toggle();
            await until(() => main.hammeredObjects[solid.name]?.length === 8);
            main.$apply(() => {
                choose(main.hammeredObjects[solid.name].filter(({position: {x, y}}) => x > 0 && y > 0));
                main.selectionGroup.position.y -= 6;
                main.selectionGroup.updateMatrixWorld(true);
                main.onObjectTransformationRunning();
                main.onObjectTransformationEnd({});
                main.deselectAll();
            });
            toggle();
            main.$apply(() => main.deselectAll());
        };
        const combine = async (solids, mode, title) => {
            main.$apply(() => {
                choose(solids);
                main.boolObjects(mode);
            });
            await until(() => !main.booling);
            const [result] = main.selectedObjects;
            main.$apply(() => main.deselectAll());
            result.userData.title = title;
            return result;
        };
        window.build = async ({name, pieces, gestures = [], mode = 'union', last}, z) => {
            const put = async title => {
                const solid = await create('Cube', `${name}, ${title}`);
                if (title === 'plate') handle(solid, [[[0, 0, 0], [6, 0.5, 2]]]);
                if (title === 'hammered') {
                    await hammer(solid);
                    handle(solid, gestures);
                    solid.hole = name === 'hole';
                }
                const [x, y, depth] = place[title];
                solid.position.set(x, y, depth + z);
                solid.updateMatrixWorld(true);
                return solid;
            };
            const solids = [];
            for (const title of pieces) solids.push(await put(title));
            const union = await combine(solids, mode, name);
            if (last) await combine([union, await put(last)], 'union', name + ', whole');
        };
        window.turn = () => {
            for (const union of whole()) handle(union, [[[0, 40, 0], [1, 1, 1]], [[0, 0, 0], [1.5, 0.8, 1.1]]]);
            return step();
        };
    });
});
after(() => solids.stop());

test('a solid modified by hand keeps its shape in a union', {timeout: 120_000}, async () => {
    const together = await page.evaluate(async cases => {
        for (const [i, one] of cases.entries()) await build(one, 100 * i);
        return step();
    }, cases);
    const joined = await shapes(), file = await saveFile();
    const records = JSON.parse(file).objects.flatMap(({geometries}) => geometries);
    assert.equal(records.filter(({type}) => type === 'HammeredGeometry').length, cases.length);
    // Two pieces that share their points would be turned twice, and so would a union that shares them with a piece.
    const turned = await page.evaluate(() => turn()), wide = await shapes();

    const all = list => list.flatMap(shape => [shape, ...all(shape.parts)]);
    const check = async (expected, when) => assertSame(byTitle(all(await shapes())), byTitle(all(expected)), when);
    await recover('-', together);
    await check(joined, 'Undo');
    await recover('+', turned);
    await check(wide, 'Redo');
    await openFile(file);
    await check(joined, 'opened again');
    await openFile(await saveFile());
    await check(joined, 'saved and opened once more');
    await page.evaluate(() => turn());
    await check(wide, 'opened again and turned');
    await page.evaluate(() => separate());
    await check(all(wide).filter(({parts}) => !parts.length), 'separated');
    assert.deepEqual(page.errors, []);
});
