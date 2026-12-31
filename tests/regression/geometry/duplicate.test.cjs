'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {after, before, beforeEach, test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';
let browser, page;

async function boot() {
    const html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
    const page = await browser.newPage({viewport: {width: 1366, height: 768}, hasTouch: true});
    page.setDefaultTimeout(15_000);
    page.errors = [];
    page.on('pageerror', error => page.errors.push(error.message));
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') {
            return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        }
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
            return route.fulfill({status: 404});
        }
        return route.fulfill({path: file});
    });
    await page.goto(host + '/index.php', {timeout: 40_000});
    await page.waitForFunction(() => {
        window.main = window.angular?.element(document.getElementById('main')).scope();
        return !!main?.renderer?.domElement?.clientWidth && main.history.states.length && main.loadedFonts?.['lato-regular'] &&
            !document.querySelector('.total')?.classList.contains('hided');
    }, null, {timeout: 40_000});
    await page.evaluate(async () => {
        const {createObject} = await import('/js/helpers/srelief-cad.mjs');
        // Nobody looks at the scene here.
        main.renderer.render = (scene, camera) => {
            scene.updateMatrixWorld();
            camera.updateMatrixWorld();
        };
        main.startAnimation = () => {};
        main.gridSize = {w: 3000, h: 3000};
        const add = name => () => main['add' + name]();
        const put = (make, height) => () => {
            const mesh = new THREE.Mesh(make(), new THREE.MeshLambertMaterial({color: 0xe74c3c}));
            mesh.position.set(3, height, -4);
            return main.addObject(mesh);
        };
        // Only vertices and faces.
        const bare = Type => () => {
            const geometry = new Type(), box = new THREE.BoxGeometry(12, 8, 9, 2, 4, 2);
            geometry.vertices = box.vertices;
            geometry.faces = box.faces;
            geometry.computeFaceNormals();
            return geometry;
        };
        // The second operand is already turned and stretched.
        const joined = operation => () => {
            const parts = [main.addCube(), main.addPrismapoligonale()];
            parts.forEach((part, i) => part.position.set(30 + 11 * i, 10, 0));
            turn(parts[1], [0, 30, 0], [1, 1.5, 1]);
            main.selectedObjects = parts;
            main.selectObjects();
            main.boolObjects(operation);
        };
        const points = [[2, 3], [5, 3], [3, 6]].map(([x, y]) => ({x, y, type: 'linear', cp1: {x, y}, cp2: {x, y}}));
        window.solids = {
            cube: add('Cube'), cylinder: add('Cylinder'), prism: add('Prismapoligonale'), cone: add('Cone'),
            sphere: add('Sphere'), pyramid: add('Pyramid'), hemisphere: add('Halfsphere'), tube: add('Tubesegment'),
            torus: add('Torus'), roof: add('Roof'), 'rounded roof': add('Roundedroof'), star: add('Star'),
            heart: add('Heart'), logo: add('ScholafabraLogo'), text: add('Text'), ruler: add('Ruler'),
            'set square': add('SetSquare'),
            // No longer in the sidebar, they still come from older projects.
            tetrahedron: add('Tetrahedron'), octahedron: add('Octahedron'),
            dodecahedron: add('Dodecahedron'), icosahedron: add('Icosahedron'),
            'imported solid': put(bare(THREE.ImportedGeometry), 4),
            'hammered solid': put(bare(THREE.HammeredGeometry), 4),
            'solid without a recipe': put(bare(THREE.Geometry), 4),
            'code solid': put(() => new THREE.BlocklyGeometry(bare(THREE.Geometry)(), {geometryId: 1,
                geometryColor: '#ff0000', geometryName: 'x', blocks: '<xml></xml>', visibility: 0,
                center_on_plane: true}), 4),
            union: joined('union'), difference: joined('subtract'), intersection: joined('intersect'),
            'drawing by points': put(() => Object.assign(main.rebuildSplineGeometry(points, true, 8), {splineRecipe:
                {version: 1, coordinates: 'workplane-cm-xz', depth: 8, offset: [0, 0, 0]}}), 4),
            'older drawing by points': put(() => main.rebuildSplineGeometry(points, true, 8).center(), 4),
            'freehand drawing': put(() => {
                const pieces = [[{x: 0, y: 2}, {x: 1, y: 2}, {x: 2, y: 3}, {x: 3, y: 2}]];
                const settings = {drawWidth: 2, drawHeight: 3, drawSmoothness: 0, enableJunctions: false,
                    junctorWidth: 1.5, junctorHeight: 2};
                return Object.assign(buildFreehandDrawing(pieces, settings).geometry, {freehandRecipe:
                    {version: 1, coordinates: 'workplane-cm', settings, pieces, offset: [0, 0, 0]}});
            }, 4),
            'older freehand drawing': put(() => {
                const points = [[10, 20, 0], [20, 29, 0], [33, 23, 0]].map(point => new THREE.Vector3(...point));
                const geometry = new THREE.FreehandGeometry(new THREE.CatmullRomCurve3(points), 20, 2, 3);
                geometry.rotateX(Math.PI / 2);
                geometry.curvePoints = [{points, precision: 20, width: 2, height: 3, smoothness: 0}];
                return geometry;
            }, 4),
            'turned drawing': put(() => LatheDrawing.buildSource({version: 1, coordinates: 'workplane-cm-axis-x0',
                profiles: [[{x: -1, y: 0}, {x: -2, y: 3}]], offset: [0, 0, 0],
                settings: {segments: 17, drawSmoothness: 0, wallThickness: 1, solidFill: false}}, []), 20),
            'older turned drawing': put(() => {
                const geometry = new THREE.LatheGeometry([[0, 0], [5, 0], [8, 12], [5, 20], [0, 20]]
                    .map(point => new THREE.Vector2(...point)), 17);
                geometry.scale(-1, 1, 1);
                geometry.slicesSources = JSON.stringify([{data: {role: 'line'},
                    attrs: {path: [['M', 0, 0], ['L', 5, 20]]}}]);
                return geometry;
            }, 12),
            'older extrusion': put(() => {
                const corners = [[0, 0], [12, 0], [6, 9], [0, 0]];
                const line = (start, end) => ({role: 'line', attrs: {path: [['M', ...start], ['L', ...end]]}});
                const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x, y))),
                    {steps: 2, bevelEnabled: false, curveSegments: 4, extrudePath:
                        new THREE.LineCurve3(new THREE.Vector3(), new THREE.Vector3(0, 0, 10))});
                return Object.assign(geometry, {drawAreaSizes: {w: 501, h: 501}, curveType: '2d',
                    shapeSources: JSON.stringify(corners.slice(1).map((corner, i) => line(corners[i], corner))),
                    directionSources: JSON.stringify([[{type: 'line', points: [0, 0, 0, 0, 0, 0, 0, 0, 10, 0, 0, 10]}]])});
            }, 6),
            arch: put(() => new THREE.ArchGeometry(1, 'round', 50, null, 8, 12), 20),
            line: put(() => new THREE.LineSolidGeometry({version: 1, plane: 'XY', a: [0, 0], b: [30, 10],
                width: 4, height: 6, elevation: 0}), 5),
            relief: () => main.addObject(createObject(THREE, {provenance: {source: 'sample', view: 'global'},
                mesh: {w: 4, h: 3, width: 40, depth: 30, base: 2, relief: 5,
                    map: Float32Array.from({length: 12}, (_, i) => i / 11)}}))
        };

        window.pause = time => new Promise(resolve => setTimeout(resolve, time));
        window.until = async check => {
            for (const end = Date.now() + 10_000; !check(); await pause(5)) {
                if (Date.now() > end) throw new Error('Still waiting for ' + check);
            }
        };
        window.whole = () => main.sceneObjects.filter(object => !main.isChildOfBooled(object));
        window.choose = objects => {
            main.deselectAll();
            main.selectedObjects = objects;
            main.selectObjects();
        };
        // What the handles do.
        window.turn = (solid, degrees, sizes) => {
            choose([solid]);
            main.selectionGroup.rotation.set(...degrees.map(THREE.Math.degToRad));
            main.selectionGroup.scale.set(...sizes);
            main.selectionGroup.updateMatrixWorld(true);
            main.deselectAll();
        };
        window.panel = () => angular.element(document.getElementById('mesh-properties-box')).scope();
        const settings = () => [...document.querySelectorAll('button[data-tool="settings"]')].find(button => button.offsetParent);
        window.openSettings = async solid => {
            main.$apply(() => choose([solid]));
            settings().click();
            await until(() => panel().actualObject === solid && panel().meshProperties.type);
            await pause(20);
        };
        window.closeSettings = async () => {
            (document.querySelector('#mesh-properties-box .pyramid-inspector-v2-back') || settings()).click();
            await pause(20);
            main.$apply(() => main.deselectAll());
        };
        window.edit = async (solid, change) => {
            await openSettings(solid);
            await pause(40);
            panel().$apply(() => {
                panel().noteDrawingSettingsEdit();
                _.merge(panel().meshProperties, change);
            });
            await pause(20);
            await closeSettings();
        };
        window.create = async name => {
            const others = whole();
            main.$apply(() => { solids[name](); });
            let solid;
            await until(() => {
                solid = whole().find(object => !others.includes(object));
                return solid?.geometry.vertices.length && !main.booling &&
                    (!/^(union|difference|intersection)$/.test(name) || solid.geometry.type === 'BooledGeometry');
            });
            main.$apply(() => main.deselectAll());
            return solid;
        };
        window.clear = () => main.$apply(() => {
            main.deselectAll();
            [...main.sceneObjects].forEach(object => main.deleteObject(object));
            main.orbit.center.set(0, 0, 0);
        });
        window.duplicate = solid => {
            main.$apply(() => {
                choose([solid]);
                main.duplicateObjects();
            });
            const [copy] = main.selectedObjects;
            main.$apply(() => main.deselectAll());
            return copy;
        };

        const common = Object.keys(new THREE.Geometry());
        const cache = /^(__directGeometry|_bufferGeometry|_listeners|booleanBody)$/;
        const own = geometry => Object.keys(geometry).filter(key => !common.includes(key) && !cache.test(key)).sort();
        const plain = (key, value) => {
            if (value?.isFont) return 'a font';
            // The outline of an extrusion is kept both as THREE makes it and as it is saved.
            if (key === 'shapes') return value.curves.length;
            if (typeof value === 'number') return +value.toFixed(6) || 0;
            return _.isPlainObject(value) ? _.pick(value, Object.keys(value).sort()) : value;
        };
        window.write = value => JSON.stringify(value, plain);
        // Everything that makes a solid what it is, parts included. Names and ids are its own.
        window.portrait = solid => {
            const {geometry, material} = solid;
            const {vectorRelief, ...notes} = solid.userData;
            const told = {
                type: geometry.type,
                shape: [geometry.vertices, geometry.faces.map(({a, b, c}) => [a, b, c])],
                recipe: own(geometry).map(key => [key, geometry[key]]),
                font: !!geometry._textRecipeFont,
                file: Object.keys(geometry.toJSON()).sort(),
                place: [solid.position, solid.quaternion, solid.scale],
                changes: solid.transformations,
                shown: solid.rawTransform,
                look: [material.type, material.color, material.opacity, material.transparent, solid.originalHex,
                    geometry.faces.map(({normal, vertexNormals}) => [normal, vertexNormals])],
                hole: !!solid.hole,
                frame: !!solid._preserveSerializedLocalFrame,
                notes,
                parts: solid.children.map(portrait)
            };
            return Object.fromEntries(Object.entries(told).map(([key, value]) => [key, write(value)]));
        };
        // Under these names one solid differs from the other.
        window.differences = (one, other) => Object.keys(one).filter(key => one[key] !== other[key]);
        // Every object a solid is made of. The scene and the fonts belong to everybody.
        const pieces = (value, found = new Set()) => {
            if (!value || typeof value !== 'object' || value.isFont || found.has(value)) return found;
            found.add(value);
            for (const key of Object.keys(value)) if (key !== 'parent' && !cache.test(key)) pieces(value[key], found);
            return found;
        };
        window.inCommon = (one, other) => {
            const others = pieces(other);
            return [...pieces(one)].filter(piece => others.has(piece)).length;
        };
        window.names = solid => [solid.name, ...solid.children.flatMap(names)];
    });
    return page;
}

before(async () => {
    browser = await chromium.launch({channel: 'chrome', headless: true,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    page = await boot();
});
beforeEach(() => page.evaluate(() => clear()));
after(() => browser?.close());

test('the copy of a solid is the same solid, whatever was done to it before', {timeout: 120_000}, async () => {
    const wrong = {};
    for (const name of await page.evaluate(() => Object.keys(solids))) {
        const told = await page.evaluate(async name => {
            const solid = await create(name);
            // First in Proprietà, then with the handles: a copy built again from its recipe would do it the other way round.
            await edit(solid, {twisted: true, twistAngle: 40, bended: true, bendForce: 0.3, taped: true, taperForce: 0.4});
            turn(solid, [20, 30, 10], /ruler|square/.test(name) ? [1, 1, 1] : [1.234, 1.5, 0.7]);
            turn(solid, [0, 50, 0], [1, 1, 1]);
            const before = portrait(solid), copy = duplicate(solid), second = duplicate(copy);
            const told = {copy: differences(before, portrait(copy)), 'copy of the copy': differences(before, portrait(second)),
                original: differences(before, portrait(solid)), shared: inCommon(solid, copy) ? ['objects of the original'] : [],
                names: [solid, copy, second].flatMap(names).filter((name, i, all) => !name || all.indexOf(name) !== i)};
            clear();
            return Object.entries(told).filter(([, list]) => list.length).map(([what, list]) => what + ': ' + list.join(', '));
        }, name);
        if (told.length) wrong[name] = told;
    }
    assert.deepEqual(wrong, {});
});

test('Proprietà shows a copy as it shows the original, and changes it in the same way', {timeout: 90_000}, async () => {
    const wrong = await page.evaluate(async () => {
        const wrong = [];
        const shown = async solid => {
            await openSettings(solid);
            // Its name, and the one its blocks go by.
            const {name, meshName, ...values} = panel().meshProperties;
            const told = write(values);
            await closeSettings();
            return told;
        };
        const modifiers = [{twisted: true, twistAngle: 40}, {bended: true, bendForce: 0.3}, {taped: true, taperForce: 0.4}];
        for (const [name, changes] of Object.entries({
            prism: [{parameters: {radialSegments: 8}}, {parameters: {height: 26}}, {rotation: {y: 45}}, ...modifiers],
            cube: [{roundSize: 2}, {parameters: {width: 33}}, {roundSize: 0}],
            text: [{textParams: {text: 'Ciao'}}, {textParams: {size: 14}}, ...modifiers],
            union: modifiers,
            'drawing by points': [{parameters: {options: {depth: 12}}}],
            'freehand drawing': [{manualWidth: 4}],
            'turned drawing': [{parameters: {segments: 9}}],
            // Their panel only has what every solid has.
            'code solid': [{position: {x: 40}}], 'solid without a recipe': [{position: {x: 40}}]
        })) {
            const solid = await create(name);
            turn(solid, [0, 30, 0], [1, 1.5, 1]);
            const copy = duplicate(solid);
            if (await shown(solid) !== await shown(copy)) wrong.push(name + ': what is shown');
            for (const change of changes) {
                const before = portrait(solid);
                await edit(solid, change);
                await edit(copy, change);
                if (!differences(before, portrait(solid)).length) wrong.push(name + ' does not change with ' + JSON.stringify(change));
                const different = differences(portrait(solid), portrait(copy));
                if (different.length) wrong.push(`${name}, after ${JSON.stringify(change)}: ${different.join(', ')}`);
            }
            clear();
        }
        return wrong;
    });
    assert.deepEqual(wrong, []);
});

test('Undo, Redo and the saved file bring back a copy like its original', {timeout: 90_000}, async () => {
    const step = await page.evaluate(async () => {
        const originals = [];
        for (const name of ['prism', 'code solid', 'solid without a recipe', 'imported solid', 'union', 'text', 'drawing by points', 'arch']) {
            const solid = await create(name);
            turn(solid, [0, 30, 0], [1, 1.5, 1]);
            solid.position.x += 60 * originals.length;
            // As Separa can leave a part of an isometry: its shape is not around its own centre.
            if (name === 'solid without a recipe') {
                solid._preserveSerializedLocalFrame = true;
                solid.geometry.translate(4, 0, 3);
            }
            originals.push(solid);
        }
        await pause(30);
        main.$apply(() => main.initHistory(undefined, undefined, {commitImmediately: true}));
        const step = main.history.actualState + 1;
        main.$apply(() => {
            choose(originals);
            main.duplicateObjects();
        });
        await until(() => main.history.actualState === step);
        main.$apply(() => main.deselectAll());
        return step;
    });
    // The eight originals come first: where each one is, and what its copy has of different.
    const compare = () => page.evaluate(() => {
        main.scene.updateMatrixWorld(true);
        const solids = whole(), copies = solids.splice(8);
        return solids.map((solid, i) => {
            const box = new THREE.Box3().setFromPoints(solid.geometry.vertices.map(vertex => vertex.clone().applyMatrix4(solid.matrixWorld)));
            return {type: solid.geometry.type, box: [...box.min.toArray(), ...box.max.toArray()].map(value => +value.toFixed(3) || 0),
                different: copies.length === 8 && differences(portrait(solid), portrait(copies[i]))};
        });
    });
    const now = await compare();
    assert.deepEqual(now.map(({different}) => different), Array(8).fill([]));

    const recover = async (command, reached) => {
        await page.evaluate(command => main.$apply(() => main.recoverHistory(command)), command);
        await page.waitForFunction(reached => main.history.actualState === reached, reached);
    };
    await recover('-', step - 1);
    assert.equal(await page.evaluate(() => whole().length), 8, 'Undo takes the copies away');
    await recover('+', step);
    assert.deepEqual(await compare(), now, 'Redo');

    const file = await page.evaluate(() => JSON.stringify(main.buildSPJData(false)));
    await page.evaluate(() => {
        window.replaced = main.history;
        main.$apply(() => main.importProject());
    });
    await page.locator('#importInput').setInputFiles({name: 'Copie.spj', mimeType: 'application/json', buffer: Buffer.from(file)});
    await page.locator('.modal-dialog [ng-click="upload()"]').click();
    await page.waitForFunction(() => main.history !== replaced && main.history.states.length === 1 && whole().length === 16);
    // A drawing by points comes back as a plain Geometry, with the same source.
    const plain = now.map(solid => ({...solid, type: solid.type.replace('Extrude', '')}));
    assert.deepEqual(await compare(), plain, 'the file opened again');
});

test('an empty space and a solid with its vertices shown are copied for what they are', {timeout: 60_000}, async () => {
    const told = await page.evaluate(async () => {
        const hole = await create('cube');
        main.$apply(() => {
            choose([hole]);
            main.holeObject();
        });
        const empty = duplicate(hole);
        const {color, opacity, transparent} = empty.material;
        const solid = await create('hammered solid');
        solid.position.y = 20;
        turn(solid, [0, 30, 0], [1, 1.5, 1]);
        main.$apply(() => {
            choose([solid]);
            main.$root.$broadcast('toggleHammer');
        });
        await until(() => solid.children.length === solid.geometry.vertices.length);
        const before = {...portrait(solid), parts: '[]'};
        // Two of its vertices are selected: the copy is one, and it is the whole solid.
        const count = whole().length;
        main.$apply(() => {
            choose(solid.children.slice(0, 2));
            main.duplicateObjects();
        });
        const [copy, ...others] = main.selectedObjects;
        main.$apply(() => main.deselectAll());
        const told = {
            hole: [empty.hole, color.getHexString(), opacity, transparent, differences(portrait(hole), portrait(empty))],
            solids: whole().length - count, others: others.length, different: differences(before, portrait(copy))
        };
        return told;
    });
    assert.deepEqual(told, {hole: [true, 'cccccc', 0.4, true, []], solids: 1, others: 0, different: []});
});

test('the pieces of one relief stay together in their copies, apart from the originals', {timeout: 30_000}, async () => {
    const [originals, copies] = await page.evaluate(async () => {
        const pieces = [];
        for (const batch of ['one', 'one', 'two']) {
            pieces.push(await create('cube'));
            pieces.at(-1).userData.vectorRelief = {batch};
        }
        main.$apply(() => {
            choose(pieces);
            main.duplicateObjects();
        });
        const copies = main.selectedObjects;
        main.$apply(() => main.deselectAll());
        return [pieces, copies].map(solids => solids.map(({userData}) => userData.vectorRelief.batch));
    });
    assert.deepEqual(originals, ['one', 'one', 'two']);
    assert.equal(copies[0], copies[1]);
    assert.equal(new Set([...originals, ...copies]).size, 4);
});

test('a copy that nobody has drawn yet can be deleted', {timeout: 30_000}, async () => {
    const wrong = await page.evaluate(async () => {
        const wrong = [];
        for (const name of ['arch', 'union', 'text']) {
            const solid = await create(name);
            // As the renderer does with what it draws: it fails if it hears of anything else.
            solid.traverse(({geometry}) => geometry.addEventListener('dispose', ({target}) => {
                if (target !== geometry) wrong.push('the copy of ' + name);
            }));
            const copy = duplicate(solid);
            main.$apply(() => main.deleteObject(copy));
            copy.traverse(({geometry}) => geometry.dispose());
        }
        return wrong;
    });
    assert.deepEqual(wrong, []);
    assert.deepEqual(page.errors, []);
});
