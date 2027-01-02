'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const root = path.resolve(__dirname, '../../..');
const THREE = require(path.join(root, 'lib/threejs/three.js'));
const _ = require(path.join(root, 'lib/lodash.min.js'));
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

// Run the production controllers with a headless scene. Only UI services and
// display helpers are stubbed. Geometry, serialization and History are real.
function sections(context, source, names) {
    for (const name of names) {
        const start = source.indexOf(name);
        assert.notEqual(start, -1, name);
        const end = source.indexOf('\n\t}', start);
        assert.notEqual(end, -1, name);
        vm.runInContext(source.slice(start, end + 3), context, { filename: name });
    }
}

const noOp = () => {};
const isDefined = value => value !== undefined && value !== null;
const cad = process.env.SCHAD_HISTORY_TEST_CONTROLLER
    ? fs.readFileSync(process.env.SCHAD_HISTORY_TEST_CONTROLLER, 'utf8')
    : read('js/sugarcad.js');
const main = {
    scene: new THREE.Scene(),
    sceneObjects: [],
    selectedObjects: [],
    selectionGroup: { children: [], flush: noOp },
    transformer: { detach: noOp, getMode: () => 'translate', setMode: noOp },
    history: { actualState: -1, states: [] },
    projections: {}, wireframes: {}, outlines: {},
    modelerSettings: { scaleSnap: null },
    isDefined, isModifier: () => false,
    reserveObjectNames: noOp,
    render: noOp, selectObjects: noOp, deselectObject: noOp,
    $broadcast: noOp,
    checkRoundable: () => false,
    getDerivedMeshInspectorCapabilities: () => ({ finalMesh: false }),
    meshesIndex: 0,
    nextMeshName() { return 'generated-' + (++this.meshesIndex); },
    ruler: { setObj: noOp }
};
const drawing = {
    scene: new THREE.Scene(),
    $root: { $$phase: true },
    $parent: { computeMeshSizes: mesh => new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()) },
    isDefined, render: noOp, safeApply: callback => callback()
};
const context = vm.createContext({
    THREE, _, angular: {copy: _.cloneDeep}, $scope: main, window: { THREE, innerWidth: 1200, innerHeight: 800 },
    simplify: require(path.join(root, 'lib/simplify.js')), LATHE_AXIS_EPSILON_MM: 0.1,
    console: { log: noOp, warn: console.warn },
    $timeout: callback => callback(), preparingSPJ: false, reservedMeshNames: new Set(),
    $rootScope: { $broadcast: noOp }, recordDiagnostic: noOp,
    superClone: value => JSON.parse(JSON.stringify(value))
});
for (const helper of ['MeasurementCalibration', 'JSONLoader', 'ObjectLoader', 'BooledGeometry', 'FreehandGeometry', 'SaveTransformSync', 'booleans/boolean-engine',
    'LineSegmentsGeometry', 'LineGeometry', 'LineMaterial', 'LineSegments2', 'Line2', 'EdgesWireframe',
    'RoundedroofGeometry', 'TubesegmentGeometry', 'BlocklyGeometry', 'ImportedGeometry', 'HammeredGeometry', 'ModifierGeometry']) {
    vm.runInContext(read(`js/helpers/${helper}.js`), context, { filename: helper });
}
THREE.ScholastiCADDecodeSetSquareRecipe = value => value;
THREE.ScholafabraLogoGeometry = {};
THREE.ObjectPlaneProjection = THREE.Wireframe = THREE.Object3D;
THREE.SelectionGroup = class extends THREE.Object3D {
    constructor() {
        super();
        this.geometry = new THREE.Geometry();
        this.material = new THREE.MeshBasicMaterial();
    }
    flush() {}
};
sections(context, cad, [
    'THREE.LatheGeometry.prototype.toJSON =', 'THREE.ExtrudeGeometry.prototype.toJSON =',
    'function sourceObjectsForClone(', '$scope.addObject =', '$scope.syncObjectOutline =', '$scope.getMeshesForSave =',
    'function removeObjectOutline(', '$scope.deleteObject =', '$scope.deselectAll =',
    '$scope.addImportedObjects =', 'function prepareSPJObjects(', 'function publishSPJProject(',
    '$scope.initHistory =', '$scope.parseSavedScene =', '$scope.loadObject =',
    'function restoreHistorySceneSnapshot(', '$scope.recoverHistory =',
    '$scope.measurementState =', '$scope.canConvertMeasurementTool =', '$scope.convertMeasurementTool =',
    'function cloneSerializableMatrix4(', 'function isIdentityMatrix4(', 'function sanitizeSerializedTransformations(',
    'function syncRawTransformFromObject(', 'function getSafeObjectColor(',
    'function colorFromSerializedHex(', 'function deformationsOf(', '$scope.remakeMesh =', 'function savedPlace(',
    'function saveDeformations(', 'function restoreShapeChanges(', 'function restoreBooledChildTransformations(',
    'function remakeBooledChild(', 'function hydrateBooledChildrenFromSerialized(',
    '$scope.scanChildrenForSave =', '$scope.findChildInSerializedObj =', '$scope.walkChildren =',
    '$scope.isDeformed =', '$scope.hasLatheSource =', '$scope.canEditLatheSource =', '$scope.matchesLatheSource =', '$scope.isChildOfBooled ='
]);
const checkpointStart = cad.indexOf('\tvar drawingGeometryByHistoryRecord');
if (checkpointStart >= 0) {
    vm.runInContext(cad.slice(checkpointStart, cad.indexOf('\t//aggiorna la storia', checkpointStart)), context);
}

function createDrawings(autoCenter = false, complex = false) {
    context.$scope = drawing;
    const lathe = read('js/lathe-controllers.js');
    vm.runInContext(lathe.slice(lathe.indexOf('var LATHE_DEFAULT_SEGMENTS')), context);
    sections(context, lathe, ['$scope.createLatheFromProfile =', 'function latheDraft(', '$scope.preview =']);
    drawing.profilePoints = [complex
        ? [{x: 0.35, y: 0.8}, {x: 1.2, y: 1.1}, {x: 0.9, y: 1.9}, {x: 1.5, y: 2.8}, {x: 0.7, y: 3.6}, {x: 1.1, y: 4.5}]
        : [{ x: 0.5, y: 1.5 }, { x: 1.2, y: 3 }, { x: 0.7, y: 4.7 }]];
    drawing.params = { segments: complex ? 31 : 17, drawSmoothness: complex ? 0.1 : 0, wallThickness: 2.2, solidFill: !complex, autoCenter };
    drawing.preview();
    const revolution = drawing.toInsertMesh;
    assert.equal(revolution.geometry.type, 'LatheGeometry');

    const spline = read('js/spline-controllers.js');
    sections(context, spline, ['$scope.createGeometryFromPath =']);
    drawing.getPointOnPath = () => null; // The shape uses the control points directly.
    drawing.vertices = [
        { x: 2, y: 3 },
        { type: 'bezier', x: 5, y: 3, cp1: { x: 3, y: 1 }, cp2: { x: 6, y: 4 } },
        { x: 3, y: 6 }
    ];
    drawing.closedPath = true;
    drawing.params = { autoCenter, segments: 10, extrudeLength: 8 };
    const geometry = drawing.createGeometryFromPath();
    if (autoCenter) geometry.center();
    geometry.splineVertices = drawing.vertices;
    geometry.splineClosedPath = true;
    const pointPath = new THREE.Mesh(geometry, revolution.material.clone());

    const freehandController = read('js/freehand-controllers.js');
    vm.runInContext(freehandController.slice(freehandController.indexOf('function buildFreehandDrawing'),
        freehandController.indexOf('sugarcadApp.controller')), context);
    sections(context, freehandController, ['$scope.buildFreehandPreview =', '$scope.preview =']);
    drawing.params = { autoCenter, drawWidth: 2, drawHeight: 3, drawSmoothness: complex ? 0.1 : 0,
        enableJunctions: complex, junctorWidth: 1.5, junctorHeight: 2 };
    drawing.pathPieces = [
        [{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 2 }],
        [{ x: 1, y: 4 }, { x: 1.5, y: 4 }, { x: 2, y: 5 }, { x: 3, y: 5 }]
    ];
    if (!complex) drawing.pathPieces.pop();
    drawing.objectTransformations = [];
    drawing.preview();
    const freehand = drawing.toInsertMesh;
    context.$scope = main;
    return [revolution, pointPath, freehand];
}

function meshState(mesh) {
    const geometry = mesh.geometry;
    mesh.updateMatrixWorld(true);
    const material = mesh.material.toJSON();
    delete material.uuid;
    const renderGeometry = new THREE.BufferGeometry().fromGeometry(geometry);
    const attributes = Object.fromEntries(Object.entries(renderGeometry.attributes).map(([name, attribute]) =>
        [name, Array.from(attribute.array)]));
    return JSON.parse(JSON.stringify({
        type: geometry.type,
        vertices: geometry.vertices,
        faces: geometry.faces,
        uvs: geometry.faceVertexUvs,
        drawing: [geometry.splineVertices, geometry.splineClosedPath, geometry.curvePoints, geometry.shapeCenter],
        material,
        attributes,
        materialGroups: renderGeometry.groups,
        world: mesh.matrixWorld.elements.map(value => Number(value.toFixed(12))),
        transformations: mesh.transformations.map(matrix => matrix.elements),
        children: mesh.children.map(meshState)
    }));
}

test('drawing History restores final meshes, materials, transforms and Boolean children', () => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 7), new THREE.MeshLambertMaterial({ color: 0xff9900 }));
    box.name = 'standard-box';
    main.addObject(box);
    main.initHistory();
    const standard = meshState(box);

    const drawings = createDrawings();
    for (const [index, mesh] of drawings.entries()) {
        mesh.name = `drawing-${index}`;
        mesh.position.set(index + 5, 24, index * 3);
        mesh.rotation.y = 0.4;
        mesh.scale.set(1.5, 1, 0.75);
        mesh.material.opacity = 0.6;
        mesh.material.transparent = true;
        main.addObject(mesh);
        const recipe = main.getMeshesForSave().find(entry => entry.object.name === mesh.name);
        const geometryRecord = recipe.geometries.find(entry => entry.uuid === recipe.object.geometry);
        assert.equal(geometryRecord.type, ['LatheGeometry', 'Geometry', 'FreehandGeometry'][index]);
        const recipeMesh = new THREE.ObjectLoader().parse(JSON.parse(JSON.stringify(recipe)));
        if (index === 1) {
            assert.equal(geometryRecord.modifierGeometryRepresentation, 'final');
            assert.deepEqual(recipeMesh.geometry.vertices, mesh.geometry.vertices);
        } else {
            assert.equal(geometryRecord.modifierGeometryRepresentation, 'final');
            assert.deepEqual(recipeMesh.geometry.vertices, mesh.geometry.vertices);
            const legacy = JSON.parse(JSON.stringify(recipe));
            delete legacy.geometries[0].data;
            delete legacy.geometries[0].modifierGeometryRepresentation;
            assert.notDeepEqual(new THREE.ObjectLoader().parse(legacy).geometry.vertices, mesh.geometry.vertices);
        }

        const baked = new THREE.Matrix4().makeRotationY(0.25);
        mesh.geometry.applyMatrix(baked);
        mesh.geometry.computeFlatVertexNormals();
        mesh.transformations = [baked];
        const original = meshState(mesh);
        main.initHistory();

        for (let cycle = 0; cycle < 3; cycle++) {
            main.recoverHistory('-');
            assert.equal(main.sceneObjects.length, index + 1);
            assert.equal(main.scene.getObjectByName(mesh.name), undefined);
            main.recoverHistory('+');
            const restored = main.scene.getObjectByName(mesh.name);
            assert.deepEqual(meshState(restored), original);
            assert.deepEqual(meshState(main.scene.getObjectByName(box.name)), standard);
            assert.notEqual(restored.geometry, mesh.geometry);
            restored.geometry.vertices[0].x += 100;
            if (restored.geometry.splineVertices) restored.geometry.splineVertices[0].x += 100;
            if (restored.geometry.curvePoints) restored.geometry.curvePoints[0].points[0].x += 100;
        }
        main.recoverHistory('-');
        main.recoverHistory('+');
    }

    const child = main.scene.getObjectByName(drawings[2].name);
    main.sceneObjects = main.sceneObjects.filter(entry => entry !== child);
    const resultGeometry = new THREE.BooledGeometry('union');
    resultGeometry.importFromGeometry(box.geometry);
    const result = new THREE.Mesh(resultGeometry, box.material.clone());
    result.name = 'boolean-result';
    result.position.set(10, 2, 3);
    result.add(child);
    main.addObject(result);
    const before = meshState(result).children[0];
    main.initHistory();
    main.recoverHistory('-');
    main.recoverHistory('+');
    const restoredResult = main.scene.getObjectByName(result.name);
    assert.equal(restoredResult.children.length, 1);
    assert.deepEqual(meshState(restoredResult.children[0]), before);

    main.recoverHistory('-');
    const prior = main.scene.getObjectByName(drawings[0].name);
    prior.material.opacity = 0.8;
    main.initHistory(undefined, undefined, { commitImmediately: true });
    const branch = main.history.actualState;
    main.recoverHistory('+');
    assert.equal(main.history.actualState, branch);
    assert.equal(main.scene.getObjectByName(result.name), undefined);
    main.recoverHistory('-');
    main.recoverHistory('+');
    assert.equal(main.scene.getObjectByName(prior.name).material.opacity, 0.8);
});

function geometricState(mesh) {
    mesh.updateMatrixWorld(true);
    const {geometry, matrixWorld} = mesh;
    const point = v => v.toArray().map(n => Number(n.toFixed(10)));
    const edges = new THREE.EdgesWireframe(mesh);
    edges.updateMatrixWorld(true);
    const ends = ['instanceStart', 'instanceEnd'].map(name => {
        const a = edges.geometry.getAttribute(name);
        return Array.from({length: a.count}, (_, i) => point(
            new THREE.Vector3(a.getX(i), a.getY(i), a.getZ(i)).applyMatrix4(edges.matrixWorld)));
    });
    edges.geometry.dispose();
    edges.material.dispose();
    return JSON.parse(JSON.stringify({
        vertices: geometry.vertices.map(point),
        worldVertices: geometry.vertices.map(v => point(v.clone().applyMatrix4(matrixWorld))),
        faces: geometry.faces.map(f => [f.a, f.b, f.c, f.materialIndex, point(f.normal), f.vertexNormals.map(point)]),
        uvs: geometry.faceVertexUvs,
        ends
    }));
}

function replaceScene(record) {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    main.history = {actualState: -1, states: []};
    main.initHistory();
    main.loadObject(JSON.parse(JSON.stringify(record)));
    main.initHistory();
    return main.sceneObjects[0];
}

test('spline preserves baked geometry across SPJ reloads and History', () => {
    for (const autoCenter of [false, true]) {
        main.sceneObjects.slice().forEach(object => main.deleteObject(object));
        const [, mesh] = createDrawings(autoCenter);
        mesh.name = 'spline';
        mesh.position.set(12, 0.475, -8);
        const rotation = new THREE.Matrix4().makeRotationY(0.41);
        mesh.geometry.applyMatrix(rotation);
        mesh.transformations = [rotation];
        main.addObject(mesh);
        const original = geometricState(mesh);
        const record = main.getMeshesForSave()[0];
        assert.equal(record.geometries[0].modifierGeometryRepresentation, 'final');
        const restored = replaceScene(record);
        assert.deepEqual(geometricState(restored), original);
        assert.equal(restored.geometry.splineClosedPath, true);
        assert.equal(restored.transformations.length, 1);
        main.recoverHistory('-');
        assert.equal(main.sceneObjects.length, 0);
        main.recoverHistory('+');
        assert.deepEqual(geometricState(main.sceneObjects[0]), original);

        const reopened = main.sceneObjects[0];
        reopened.position.x += 7;
        main.initHistory();
        const edited = geometricState(reopened);
        main.recoverHistory('-');
        assert.deepEqual(geometricState(main.sceneObjects[0]), original);
        main.recoverHistory('+');
        assert.deepEqual(geometricState(main.sceneObjects[0]), edited);
        assert.deepEqual(geometricState(replaceScene(main.getMeshesForSave()[0])), edited);

        delete record.geometries[0].modifierGeometryRepresentation;
        delete record.splineVertices; // Older payloads can use the Object3D branch.
        assert.deepEqual(geometricState(replaceScene(record)), original);
        delete record.object.splineVertices;
        const ordinaryGeometry = new THREE.ObjectLoader().parse(record).geometry;
        const center = new THREE.Box3().setFromPoints(ordinaryGeometry.vertices).getCenter(new THREE.Vector3());
        assert(center.length() < 1e-10, 'unmarked generic geometry still centers');
    }
});

test('versioned point path source follows the final mesh through clone, History and SPJ', () => {
    context.$scope = main;
    sections(context, cad, ['$scope.cloneGeometry =']);
    for (const autoCenter of [false, true]) {
        const [, mesh] = createDrawings(autoCenter);
        mesh.position.set(13, 12, -7);
        context.$scope = drawing;
        drawing.params = {autoCenter, segments: 10, extrudeLength: 8};
        const raw = drawing.createGeometryFromPath();
        raw.computeBoundingBox();
        const translation = autoCenter ? raw.boundingBox.getCenter(new THREE.Vector3()).negate().toArray() : [0, 0, 0];
        drawing.vertices[0].type = 'linear';
        drawing.vertices[0].cp1 = {x: 1, y: 2};
        drawing.vertices[0].cp2 = {x: 3, y: 4};
        context.$scope = drawing;
        sections(context, read('js/spline-controllers.js'), ['$scope.storeSplineSource =']);
        drawing.closedPath = true;
        drawing.storeSplineSource(mesh.geometry, translation);
        const source = geometry => JSON.parse(JSON.stringify([
            geometry.splineRecipe, geometry.splineVertices, geometry.splineClosedPath
        ]));
        const expected = source(mesh.geometry);
        context.$scope = main;
        const clone = main.cloneGeometry(mesh.geometry);
        assert.deepEqual(source(clone), expected);
        clone.splineRecipe.offset[0]++;
        clone.splineVertices[0].cp1.x++;
        assert.deepEqual(source(mesh.geometry), expected);
        main.sceneObjects.slice().forEach(object => main.deleteObject(object));
        main.addObject(mesh);
        const shape = geometricState(mesh);
        const loaded = replaceScene(main.getMeshesForSave()[0]);
        assert.deepEqual(geometricState(loaded), shape);
        assert.deepEqual(source(loaded.geometry), expected);
        loaded.geometry.splineVertices[0].cp1.x++;
        main.initHistory();
        main.recoverHistory('-');
        assert.deepEqual(source(main.sceneObjects[0].geometry), expected);
        main.recoverHistory('+');
        assert.equal(main.sceneObjects[0].geometry.splineVertices[0].cp1.x, 2);
        assert.deepEqual(geometricState(main.sceneObjects[0]), shape);
    }
});

test('freehand keeps canvas pieces and its fixed offset through clone, History and SPJ', () => {
    sections(context, cad, ['$scope.cloneFreehandDrawingGeometry =']);
    for (const centered of [false, true]) {
        const [, , mesh] = createDrawings(centered, true);
        main.sceneObjects.slice().forEach(object => main.deleteObject(object));
        mesh.position.set(21, 13, -9);
        main.addObject(mesh);
        const recipe = JSON.parse(JSON.stringify(mesh.geometry.freehandRecipe));
        assert.equal(recipe.version, 1);
        assert.equal(recipe.settings.enableJunctions, true);
        assert.equal(recipe.pieces[0].length, 4);
        assert.equal(recipe.offset.some(value => value !== 0), centered);
        const before = geometricState(mesh);
        const clone = main.cloneFreehandDrawingGeometry(mesh.geometry);
        clone.freehandRecipe.pieces[0][0].x += 1;
        clone.curvePoints[0].points[0].x += 1;
        assert.notEqual(clone.curvePoints[0].points[0].x, mesh.geometry.curvePoints[0].points[0].x);
        assert.equal(mesh.geometry.freehandRecipe.pieces[0][0].x, recipe.pieces[0][0].x);
        const loaded = replaceScene(main.getMeshesForSave()[0]);
        assert.deepEqual(geometricState(loaded), before);
        assert.deepEqual(JSON.parse(JSON.stringify(loaded.geometry.freehandRecipe)), recipe);
        loaded.geometry.freehandRecipe.pieces[0][0].x += 1;
        main.initHistory();
        main.recoverHistory('-');
        assert.deepEqual(JSON.parse(JSON.stringify(main.sceneObjects[0].geometry.freehandRecipe)), recipe);
        main.recoverHistory('+');
        assert.equal(main.sceneObjects[0].geometry.freehandRecipe.pieces[0][0].x, recipe.pieces[0][0].x + 1);
    }
});

test('lathe canvas source and reference survive clone, History and SPJ', () => {
    const readSource = mesh => JSON.parse(JSON.stringify(mesh.geometry.latheSource));
    for (const centered of [false, true]) {
        const [mesh] = createDrawings(centered, false);
        main.sceneObjects.slice().forEach(object => main.deleteObject(object));
        mesh.position.set(19, 17, -7);
        main.addObject(mesh);
        const expected = readSource(mesh);
        assert.equal(expected.version, 1);
        assert.equal(expected.settings.segments, 17);
        assert.equal(expected.profiles[0].length, 3);
        assert.equal(expected.offset.some(value => value !== 0), centered);
        const copy = main.cloneGeometry(mesh.geometry);
        copy.latheSource.profiles[0][0].x++;
        assert.deepEqual(readSource(mesh), expected);
        const previous = geometricState(mesh);
        const loaded = replaceScene(main.getMeshesForSave()[0]);
        assert.deepEqual(geometricState(loaded), previous);
        assert.deepEqual(readSource(loaded), expected);
        loaded.geometry.latheSource.profiles[0][0].x++;
        main.initHistory();
        main.recoverHistory('-');
        assert.deepEqual(readSource(main.sceneObjects[0]), expected);
        main.recoverHistory('+');
        assert.equal(readSource(main.sceneObjects[0]).profiles[0][0].x, expected.profiles[0][0].x + 1);
    }
});

test('SPJ preserves a historical lathe with overlapping caps', () => {
    const [mesh] = createDrawings();
    const source = mesh.geometry.latheSource;
    source.profiles = [[{x: 0, y: 1}, {x: 2, y: 1}, {x: 2, y: 5}, {x: 0, y: 5}]];
    source.settings.segments = 24;
    mesh.geometry.dispose();
    mesh.geometry = context.LatheDrawing.finalize(new THREE.LatheGeometry([
        [0, -50], [20, -50], [0, -50], [0, -10], [20, -10], [0, -10]
    ].map(([x, y]) => new THREE.Vector2(x, y)), 24));
    mesh.geometry.latheSource = source;
    mesh.position.set(13, 30, 8);
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    main.addObject(mesh);
    const expected = geometricState(mesh);
    for (let round = 0; round < 2; round++) {
        const restored = replaceScene(main.getMeshesForSave()[0]);
        assert.deepEqual(geometricState(restored), expected);
        assert.equal(THREE.BooleanGeometryUtils.inspectBoundaryIncidence(restored.geometry).ok, false);
        assert.deepEqual(JSON.parse(JSON.stringify(restored.geometry.latheSource)), JSON.parse(JSON.stringify(source)));
        assert.equal(main.matchesLatheSource(restored), false);
    }
});

test('supplied historical SPJ preserves saved local and world geometry', {
    skip: !process.env.SCHAD_HISTORICAL_SPLINE_SPJ
}, () => {
    const project = JSON.parse(fs.readFileSync(process.env.SCHAD_HISTORICAL_SPLINE_SPJ, 'utf8'));
    const record = project.objects.find(object => object.splineVertices?.length);
    const data = record.geometries.find(geometry => geometry.uuid === record.object.geometry);
    const expected = new THREE.Mesh(new THREE.JSONLoader().parse(data.data).geometry);
    expected.matrix.fromArray(record.object.matrix);
    expected.matrix.decompose(expected.position, expected.quaternion, expected.scale);
    const original = geometricState(expected);
    assert.deepEqual(geometricState(replaceScene(record)), original);
    const heights = original.worldVertices.map(v => v[1]);
    assert.deepEqual([Math.min(...heights), Math.max(...heights)], [0.475, 9.525]);
    main.recoverHistory('-');
    main.recoverHistory('+');
    assert.deepEqual(geometricState(main.sceneObjects[0]), original);
    assert.deepEqual(geometricState(replaceScene(main.getMeshesForSave()[0])), original);
});

test('SPJ publication establishes a baseline and ignores old deferred History writes', () => {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    main.history = { actualState: -1, states: [] };
    const original = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 7), new THREE.MeshLambertMaterial());
    original.name = 'previous-project-mesh';
    main.addObject(original);
    main.initHistory();
    const history = main.history;
    const records = JSON.parse(JSON.stringify(main.getMeshesForSave()));
    const save = main.getMeshesForSave;

    assert.throws(() => context.prepareSPJObjects([records[0], {}]));
    const validRecords = JSON.parse(JSON.stringify(main.getMeshesForSave()));
    main.getMeshesForSave = () => { throw new Error('snapshot failed'); };
    try {
        assert.throws(() => context.prepareSPJObjects(records), /snapshot failed/);
    } finally {
        main.getMeshesForSave = save;
    }
    assert.equal(main.history, history);
    assert.equal(main.sceneObjects[0], original);
    assert.equal(main.history.states.length, 1);

    const callbacks = [];
    const timeout = context.$timeout;
    context.$timeout = callback => callbacks.push(callback);
    try {
        main.initHistory();
        context.publishSPJProject(context.prepareSPJObjects(validRecords));
        assert.notEqual(main.history, history);
        assert.equal(main.history.actualState, 0);
        assert.equal(main.history.states.length, 1);
        assert.equal(main.history.states[0].length, 1);
        assert.equal(main.notSaved, false);
        callbacks.shift()();
        assert.equal(main.history.states.length, 1);
        assert.equal(history.states.length, 1);
        assert.equal(main.notSaved, false);
    } finally {
        context.$timeout = timeout;
    }

    const initial = main.sceneObjects.map(meshState);
    main.sceneObjects[0].position.x += 12;
    main.initHistory();
    const moved = main.sceneObjects.map(meshState);
    main.recoverHistory('-');
    assert.deepEqual(main.sceneObjects.map(meshState), initial);
    main.recoverHistory('+');
    assert.deepEqual(main.sceneObjects.map(meshState), moved);

    context.publishSPJProject(context.prepareSPJObjects([]));
    assert.equal(JSON.stringify(main.history), '{"actualState":0,"states":[[]]}');
    assert.equal(main.sceneObjects.length, 0);
    main.recoverHistory('-');
    assert.equal(main.sceneObjects.length, 0);
});

test('additive import commits the entire batch and replaces an abandoned redo branch', () => {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    main.history = { actualState: -1, states: [] };
    const box = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 7), new THREE.MeshLambertMaterial());
    box.name = 'existing-box';
    main.addObject(box);
    main.initHistory();
    const initial = main.sceneObjects.map(meshState);
    const first = main.history.states[0];
    const batch = createDrawings();
    main.addImportedObjects(batch);
    const imported = main.sceneObjects.map(meshState);
    assert.equal(imported.length, 4);
    assert.equal(main.history.states.length, 2);
    assert.equal(main.history.states[0], first);

    main.recoverHistory('-');
    assert.deepEqual(main.sceneObjects.map(meshState), initial);
    main.recoverHistory('+');
    assert.deepEqual(main.sceneObjects.map(meshState), imported);
    main.recoverHistory('-');
    main.addImportedObjects([new THREE.Mesh(new THREE.BoxGeometry(2, 3, 4), box.material.clone())]);
    main.recoverHistory('+');
    assert.equal(main.history.states.length, 2);
    assert.equal(main.history.actualState, 1);
    assert.equal(main.sceneObjects.length, 2);
});

function readBooleanScene() {
    main.scene.updateMatrixWorld(true);
    const values = items => items.map(n => +n.toFixed(9) || 0);
    const readMesh = object => ({
        name: object.name,
        type: object.geometry.type,
        visible: object.visible,
        world: values(object.matrixWorld.elements),
        transformations: (object.transformations || []).map(matrix => values(matrix.elements))
            .filter(matrix => !new THREE.Matrix4().fromArray(matrix).equals(new THREE.Matrix4())),
        vertices: object.geometry.vertices.map(v => values(v.toArray())),
        faces: object.geometry.faces.map(f => [f.a, f.b, f.c, f.materialIndex,
            values(f.normal.toArray()), f.vertexNormals.map(n => values(n.toArray()))]),
        children: object.children.map(readMesh)
    });
    return JSON.parse(JSON.stringify(main.sceneObjects.map(readMesh)));
}

test('qwe SPJ preserves visible geometry and hidden operands through History and repeated saves', {
    skip: !process.env.SCHAD_QWE_SPJ
}, () => {
    const project = JSON.parse(fs.readFileSync(process.env.SCHAD_QWE_SPJ, 'utf8'));
    context.publishSPJProject(context.prepareSPJObjects(project.objects));
    assert.equal(main.sceneObjects.length, 6);
    assert.equal(main.history.states.length, 1);
    assert.equal(main.history.actualState, 0);
    const opened = readBooleanScene();
    const sourceParent = project.objects.find(record => record.object.children?.some(child => child.name === 'mesh7'));
    for (const name of ['mesh7', 'mesh2']) {
        const node = sourceParent.object.children.find(child => child.name === name);
        const record = sourceParent.geometries.find(geometry => geometry.uuid === node.geometry);
        const supplied = record.customGeometryAttributes
            ? record.customGeometryAttributes.vertices.map(v => [v.x, v.y, v.z])
            : new THREE.JSONLoader().parse(record.data).geometry.vertices.map(v => v.toArray());
        const mesh = opened.flatMap(root => root.children).find(child => child.name === name);
        assert.equal(mesh.visible, false);
        assert.deepEqual(mesh.vertices, supplied.map(v => v.map(value => +value.toFixed(9) || 0)));
        assert.equal(mesh.transformations[0][0], name === 'mesh7' ? 0.59 : 0.905);
    }
    let previous = opened;
    for (let edit = 0; edit < 2; edit++) {
        main.sceneObjects.find(object => object.geometry.type === 'BoxGeometry').position.x += 12;
        main.initHistory();
        const moved = readBooleanScene();
        for (let cycle = 0; cycle < 3; cycle++) {
            main.recoverHistory('-');
            assert.deepEqual(readBooleanScene(), previous);
            main.recoverHistory('+');
            assert.deepEqual(readBooleanScene(), moved);
        }
        previous = moved;
    }
    const withoutRootNames = roots => roots.map(({name, ...mesh}) => mesh);
    for (let cycle = 0; cycle < 2; cycle++) {
        const records = JSON.parse(JSON.stringify(main.getMeshesForSave()));
        const parent = records.find(r => r.object.children?.some(child => child.name === 'mesh7'));
        for (const name of ['mesh7', 'mesh2']) {
            const node = parent.object.children.find(child => child.name === name);
            assert.equal(parent.geometries.find(g => g.uuid === node.geometry).modifierGeometryRepresentation, 'final');
        }
        context.publishSPJProject(context.prepareSPJObjects(records));
        assert.deepEqual(withoutRootNames(readBooleanScene()), withoutRootNames(previous));
    }
});

test('nested final operands keep their saved vertices and parametric operands replay once', () => {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    const material = new THREE.MeshLambertMaterial({color: 0x336699});
    function createBoolean(name) {
        const geometry = new THREE.BooledGeometry('union');
        geometry.importFromGeometry(new THREE.BoxGeometry(20, 20, 20));
        const mesh = new THREE.Mesh(geometry, material.clone());
        mesh.name = name;
        return mesh;
    }
    const root = createBoolean('result');
    const nested = createBoolean('nested');
    const stored = createBoolean('stored');
    const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 10, 16), material.clone());
    cylinder.name = 'cylinder';
    for (const mesh of [nested, stored, cylinder]) {
        mesh.visible = false;
        mesh.transformations = [new THREE.Matrix4().makeScale(0.75, 1, 1)];
        mesh.geometry.applyMatrix(mesh.transformations[0]);
    }
    // Model a legacy file already saved with an extra scale baked into its vertices.
    stored.geometry.applyMatrix(stored.transformations[0]);
    nested.position.set(4, 2, 0);
    stored.position.set(3, 0, 0);
    cylinder.position.set(-4, 0, 0);
    nested.add(stored, cylinder);
    root.add(nested);
    main.addObject(root);
    const original = readBooleanScene()[0].children;
    const records = JSON.parse(JSON.stringify(main.getMeshesForSave()));
    for (const geometry of records[0].geometries) {
        if (geometry.type === 'BooledGeometry') {
            assert.equal(geometry.modifierGeometryRepresentation, 'final');
            delete geometry.modifierGeometryRepresentation;
        } else if (geometry.type === 'CylinderGeometry') {
            // A marker cannot turn a recipe into a serialized vertex payload.
            geometry.modifierGeometryRepresentation = 'final';
        }
    }
    context.publishSPJProject(context.prepareSPJObjects(records));
    assert.deepEqual(readBooleanScene()[0].children, original);
});

test('legacy SPJ preserves a rotated Boolean operand', {
    skip: !process.env.SCHAD_ROTATED_BOOLEAN_SPJ
}, () => {
    const file = JSON.parse(fs.readFileSync(process.env.SCHAD_ROTATED_BOOLEAN_SPJ, 'utf8'));
    const records = file.objects || file;
    const parent = records.find(r => r.object.children?.some(child => child.name === 'mesh3' &&
        child.transformations?.length && r.geometries.some(g => g.uuid === child.geometry && g.customGeometryAttributes)));
    const node = parent.object.children.find(child => child.name === 'mesh3');
    const geometry = parent.geometries.find(g => g.uuid === node.geometry);
    const saved = geometry.customGeometryAttributes.vertices.map(v => [v.x, v.y, v.z].map(n => +n.toFixed(9) || 0));
    context.publishSPJProject(context.prepareSPJObjects(records));
    const operand = readBooleanScene().flatMap(root => root.children).find(child => child.name === 'mesh3');
    assert.deepEqual(operand.vertices, saved);
    assert.deepEqual(operand.transformations, node.transformations.map(m => m.elements.map(n => +n.toFixed(9) || 0)));
});

test('eight final drawing variants preserve live mesh and recipe through two SPJ reloads', () => {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    const box = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 7), new THREE.MeshLambertMaterial());
    box.name = 'reference-box';
    main.addObject(box);
    for (const center of [false, true]) {
        for (const complex of [false, true]) {
            const [lathe, , freehand] = createDrawings(center, complex);
            assert.equal(freehand.geometry.curvePoints.some(curve => curve.role === 'junctor'), complex);
            for (const mesh of [lathe, freehand]) {
                mesh.name = [mesh.geometry.type, center, complex].join('-');
                const t = new THREE.Matrix4().makeRotationY(0.38).multiply(new THREE.Matrix4().makeScale(1.2, 1.1, 0.8));
                mesh.geometry.applyMatrix(t);
                mesh.transformations = [t];
                mesh.position.x += 30;
                main.addObject(mesh);
            }
        }
    }
    const snapshot = () => main.sceneObjects.map(meshState);
    const expected = snapshot();
    const recipes = () => JSON.parse(JSON.stringify(main.sceneObjects.map(o => [o.geometry.parameters, o.geometry.curvePoints])));
    const savedRecipes = recipes();
    for (let i = 0; i < 2; i++) {
        const records = JSON.parse(JSON.stringify(main.getMeshesForSave()));
        assert.equal(records.filter(r => r.geometries[0].modifierGeometryRepresentation === 'final').length, 8);
        context.publishSPJProject(context.prepareSPJObjects(records));
        assert.deepEqual(snapshot(), expected);
        assert.deepEqual(recipes(), savedRecipes);
        main.sceneObjects[0].position.x += 10;
        main.initHistory();
        const changed = snapshot();
        main.recoverHistory('-');
        assert.deepEqual(snapshot(), expected);
        main.recoverHistory('+');
        assert.deepEqual(snapshot(), changed);
        main.recoverHistory('-');
    }
});

test('accepted lathe topology repair retains the final mesh and original construction recipe', () => {
    createDrawings();
    const openLathe = new THREE.LatheGeometry([new THREE.Vector2(5, 0), new THREE.Vector2(5, 10)], 16);
    const geometry = context.LatheDrawing.finalize(openLathe);
    assert.equal(geometry.type, 'Geometry', 'repair should accept a generic replacement mesh');
    assert.equal(geometry.latheRecipe.segments, 16);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial());
    mesh.name = 'repaired-lathe';
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    main.addObject(mesh);
    const original = geometricState(mesh);
    const record = main.getMeshesForSave()[0];
    const restored = replaceScene(record);
    assert.equal(restored.geometry.type, 'Geometry');
    assert.equal(restored.geometry.latheRecipe.segments, 16);
    assert.deepEqual(geometricState(restored), original);
});

test('final drawing payloads preserve nested Boolean operands and their poses', () => {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    const [lathe, , freehand] = createDrawings(false, true);
    const material = new THREE.MeshLambertMaterial();
    const boolean = name => {
        const g = new THREE.BooledGeometry('union');
        g.importFromGeometry(new THREE.BoxGeometry(10, 12, 14));
        const o = new THREE.Mesh(g, material.clone());
        o.name = name;
        return o;
    };
    const root = boolean('root');
    const nested = boolean('nested');
    nested.visible = false;
    for (const [index, operand] of [lathe, freehand].entries()) {
        operand.name = 'drawing-operand-' + index;
        operand.visible = false;
        operand.position.set(index * 8, 3, 2);
        const matrix = new THREE.Matrix4().makeScale(0.8, 1.25, 1.05);
        operand.geometry.applyMatrix(matrix);
        operand.geometry.computeFlatVertexNormals();
        operand.transformations = [matrix];
        nested.add(operand);
    }
    nested.position.x = 12;
    root.add(nested);
    main.addObject(root);
    const before = readBooleanScene()[0].children;
    const saved = main.getMeshesForSave()[0];
    assert.equal(saved.geometries.filter(THREE.ObjectLoader.isFinalDrawingRecord).length, 2);
    replaceScene(saved);
    assert.deepEqual(readBooleanScene()[0].children, before);
    main.recoverHistory('-');
    main.recoverHistory('+');
    assert.deepEqual(readBooleanScene()[0].children, before);
});

test('new final drawing payloads follow the mesh replaced by a parametric edit', () => {
    const [lathe, , freehand] = createDrawings();
    for (const [index, initial] of [lathe, freehand].entries()) {
        main.sceneObjects.slice().forEach(object => main.deleteObject(object));
        initial.name = 'editable-drawing';
        main.addObject(initial);
        const oldRecord = main.getMeshesForSave()[0];
        const mesh = replaceScene(oldRecord);
        const original = geometricState(mesh);
        const parameters = mesh.geometry.parameters;
        let replacement;
        if (index === 0) {
            replacement = new THREE.LatheGeometry(parameters.points, parameters.segments + 3, parameters.phiStart, parameters.phiLength);
            replacement.slicesSources = mesh.geometry.slicesSources;
        } else {
            const curve = mesh.geometry.curvePoints[0];
            const width = curve.width + 1;
            replacement = new THREE.FreehandGeometry(parameters.path, curve.precision, width, curve.height);
            replacement.applyMatrix(new THREE.Matrix4().makeRotationX(Math.PI / 2));
            replacement.curvePoints = [{...curve, width}];
        }
        mesh.geometry.dispose();
        mesh.geometry = replacement;
        replacement.computeFlatVertexNormals();
        const updated = geometricState(mesh);
        assert.notDeepEqual(updated.vertices, original.vertices);
        for (let i = 0; i < 2; i++) {
            const record = main.getMeshesForSave()[0];
            assert.notDeepEqual(record.geometries[0].data.vertices, oldRecord.geometries[0].data.vertices);
            const restored = replaceScene(record);
            assert.deepEqual(geometricState(restored), updated);
            if (index === 0) assert.equal(restored.geometry.parameters.segments, parameters.segments + 3);
            else assert.equal(restored.geometry.curvePoints[0].width, initial.geometry.curvePoints[0].width + 1);
        }
    }
});

function savedDrawing(name, index = main.history.actualState) {
    const record = main.history.states[index].find(entry => entry.object.name === name);
    return context.drawingGeometryByHistoryRecord.get(record).get(record.object.geometry);
}

test('80 History states share drawing copies until vertices or construction data change', () => {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    main.history = {actualState: -1, states: []};
    const box = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 7), new THREE.MeshLambertMaterial());
    box.name = 'history-reference';
    main.addObject(box);
    const names = ['history-lathe', 'history-spline', 'history-freehand'];
    createDrawings(false, true).forEach((object, index) => {
        object.name = names[index];
        main.addObject(object);
    });
    for (let i = 0; i < 80; i++) {
        box.position.x = i;
        box.userData.step = i;
        box.material.color.setHex(0x330000 + i);
        box.originalHex.copy(box.material.color);
        main.initHistory();
    }
    assert.equal(main.history.states.length, 80);
    for (const name of names) {
        assert.equal(new Set(main.history.states.map((_, i) => savedDrawing(name, i))).size, 1);
    }
    const states = () => names.map(name => meshState(main.scene.getObjectByName(name)));
    const original = states();
    const firstLathe = savedDrawing(names[0]);
    const firstFreehand = savedDrawing(names[2]);
    const lathe = main.scene.getObjectByName(names[0]).geometry;
    const uuid = lathe.uuid;
    lathe.vertices[0].x += 0.25;
    lathe.computeFlatVertexNormals();
    assert.equal(lathe.uuid, uuid);
    main.initHistory();
    const editedVertices = states();
    assert.notEqual(savedDrawing(names[0]), firstLathe);
    assert.equal(savedDrawing(names[2]), firstFreehand);

    const freehand = main.scene.getObjectByName(names[2]).geometry;
    freehand.curvePoints[0].width += 1;
    main.initHistory();
    const editedMetadata = states();
    assert.deepEqual(editedMetadata[2].vertices, editedVertices[2].vertices);
    assert.notEqual(savedDrawing(names[2]), firstFreehand);
    assert.equal(firstFreehand.curvePoints[0].width, original[2].drawing[2][0].width);

    for (let i = 0; i < 3; i++) {
        main.recoverHistory('-');
        assert.deepEqual(states(), editedVertices);
        main.recoverHistory('-');
        assert.deepEqual(states(), original);
        main.recoverHistory('+');
        assert.deepEqual(states(), editedVertices);
        main.recoverHistory('+');
        assert.deepEqual(states(), editedMetadata);
    }
    main.recoverHistory('-');
    const spline = main.scene.getObjectByName(names[1]).geometry;
    const savedSpline = savedDrawing(names[1]);
    assert.notEqual(spline, savedSpline);
    spline.faceVertexUvs[0][0][0].x += 0.25;
    main.initHistory();
    const branch = states();
    assert.notEqual(savedDrawing(names[1]), savedSpline);
    assert.equal(savedDrawing(names[2]), firstFreehand);
    assert.equal(main.history.states.length, 82);
    main.recoverHistory('+');
    assert.deepEqual(states(), branch);
    main.recoverHistory('-');
    assert.deepEqual(states(), editedVertices);
    main.recoverHistory('+');
    assert.deepEqual(states(), branch);
});

test('nested hidden drawing operands share only within the current project', () => {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    main.history = {actualState: -1, states: []};
    const boolean = name => {
        const geometry = new THREE.BooledGeometry('union');
        geometry.importFromGeometry(new THREE.BoxGeometry(10, 10, 10));
        const object = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial());
        object.name = name;
        return object;
    };
    const root = boolean('history-boolean');
    const nested = boolean('history-nested');
    nested.visible = false;
    createDrawings().forEach((operand, index) => {
        operand.name = 'hidden-history-drawing-' + index;
        operand.visible = false;
        nested.add(operand);
    });
    root.add(nested);
    main.addObject(root);
    main.initHistory();
    const expected = readBooleanScene()[0].children;
    root.position.x += 20;
    main.initHistory();
    const old = main.history;
    const copies = state => Array.from(context.drawingGeometryByHistoryRecord.get(state[0]).values());
    assert.equal(copies(old.states[0]).length, 3);
    copies(old.states[1]).forEach((geometry, index) => assert.equal(geometry, copies(old.states[0])[index]));
    main.recoverHistory('-');
    assert.deepEqual(readBooleanScene()[0].children, expected);

    const records = JSON.parse(JSON.stringify(main.getMeshesForSave()));
    context.publishSPJProject(context.prepareSPJObjects(records));
    assert.notEqual(main.history, old);
    assert.equal(main.history.states.length, 1);
    copies(main.history.states[0]).forEach((geometry, index) => assert.notEqual(geometry, copies(old.states[0])[index]));
});

test('discarded drawing copies are collectible after a History branch and project reset',
    {skip: typeof global.gc !== 'function'}, async () => {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    main.history = {actualState: -1, states: []};
    const name = 'history-gc-drawing';
    const original = (() => {
        const object = createDrawings()[0];
        object.name = name;
        main.addObject(object);
        main.initHistory();
        return new WeakRef(savedDrawing(name));
    })();
    const discarded = (() => {
        main.scene.getObjectByName(name).geometry.vertices[0].x += 0.25;
        main.initHistory();
        return new WeakRef(savedDrawing(name));
    })();
    main.recoverHistory('-');
    main.scene.getObjectByName(name).position.x += 10;
    main.initHistory();
    const collect = async () => {
        for (let i = 0; i < 4; i++) {
            await new Promise(resolve => setImmediate(resolve));
            global.gc();
        }
    };
    await collect();
    assert.equal(discarded.deref(), undefined);
    assert.equal(original.deref(), savedDrawing(name));
    context.publishSPJProject(context.prepareSPJObjects([]));
    await collect();
    assert.equal(original.deref(), undefined);
});

test('visible outline rebuilds dispose only the replaced edge geometry', () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 6), new THREE.MeshBasicMaterial());
    const scene = new THREE.Scene();
    scene.add(mesh);
    const outline = new THREE.EdgesWireframe(mesh);
    scene.add(outline);
    let sourceDisposals = 0;
    let materialDisposals = 0;
    let previousDisposals = 0;
    const previous = outline.geometry;
    const material = outline.material;
    mesh.geometry.addEventListener('dispose', () => sourceDisposals++);
    mesh.material.addEventListener('dispose', () => sourceDisposals++);
    material.addEventListener('dispose', () => materialDisposals++);
    previous.addEventListener('dispose', () => previousDisposals++);
    const positions = geometry => Array.from(geometry.attributes.instanceStart.data.array);
    const originalPositions = positions(previous);
    mesh.geometry.scale(2, 1, 1);
    outline.rebuildGeometry();
    assert.equal(previousDisposals, 1);
    assert.equal(outline.material, material);
    assert.notDeepEqual(positions(outline.geometry), originalPositions);
    const expected = new THREE.EdgesWireframe(mesh);
    assert.deepEqual(positions(outline.geometry), positions(expected.geometry));
    expected.dispose();
    assert.equal(outline.visible, true);
    assert.equal(materialDisposals, 0);
    const rebuilt = outline.geometry;
    let rebuiltDisposals = 0;
    rebuilt.addEventListener('dispose', () => rebuiltDisposals++);
    outline.update('scale');
    assert.equal(rebuiltDisposals, 1);
    assert.deepEqual(positions(outline.geometry), positions(rebuilt));
    const final = outline.geometry;
    let finalDisposals = 0;
    final.addEventListener('dispose', () => finalDisposals++);
    scene.remove(outline);
    outline.dispose();
    outline.dispose();
    assert.equal(finalDisposals, 1);
    assert.equal(materialDisposals, 1);
    assert.equal(sourceDisposals, 0);
    assert.equal(mesh.parent, scene);
});

test('History and SPJ release replaced outlines and keep the new scene resources live', () => {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    main.history = {actualState: -1, states: []};
    const root = new THREE.Mesh(new THREE.BooledGeometry('union'), new THREE.MeshLambertMaterial());
    root.geometry.importFromGeometry(new THREE.BoxGeometry(10, 10, 10));
    const nested = root.clone();
    nested.geometry = root.geometry.clone();
    nested.visible = false;
    root.add(nested);
    nested.add(createDrawings()[0]);
    [root, nested, nested.children[0]].forEach((object, index) => { object.name = 'outline-life-' + index; });
    main.addObject(root);
    const record = () => JSON.parse(JSON.stringify(main.getMeshesForSave()));
    const observe = outline => {
        const counts = [0, 0];
        outline.geometry.addEventListener('dispose', () => counts[0]++);
        outline.material.addEventListener('dispose', () => counts[1]++);
        return counts;
    };
    const outline = () => main.outlines[main.sceneObjects[0].name];
    const edges = () => Array.from(outline().geometry.attributes.instanceStart.data.array);
    const expectedEdges = edges();
    const initial = outline();
    const deleted = observe(initial);
    main.initHistory();
    main.deleteObject(root);
    assert.deepEqual(deleted, [1, 1]);
    assert.equal(initial.parent, null);
    main.initHistory();
    main.recoverHistory('-');
    assert.deepEqual(edges(), expectedEdges);
    assert.equal(main.sceneObjects[0].children[0].children.length, 1);
    const undoOutline = observe(outline());
    const undoEdges = edges();
    const project = record();
    main.recoverHistory('+');
    assert.deepEqual(undoOutline, [1, 1]);
    assert.equal(Object.keys(main.outlines).length, 0);
    main.recoverHistory('-');
    assert.deepEqual(edges(), undoEdges);
    for (let i = 0; i < 3; i++) {
        const old = observe(outline());
        const prepared = context.prepareSPJObjects(JSON.parse(JSON.stringify(project)));
        const incoming = observe(Object.values(prepared.outlines)[0]);
        assert.deepEqual(old, [0, 0]);
        context.publishSPJProject(prepared);
        assert.deepEqual(old, [1, 1]);
        assert.deepEqual(incoming, [0, 0]);
        assert.deepEqual(edges(), expectedEdges);
    }
    const live = observe(outline());
    const originalSave = main.getMeshesForSave;
    let failed;
    main.getMeshesForSave = () => {
        failed = observe(outline());
        throw new Error('outline preparation failed');
    };
    try {
        assert.throws(() => context.prepareSPJObjects(project), /outline preparation failed/);
    } finally {
        main.getMeshesForSave = originalSave;
    }
    assert.deepEqual(failed, [1, 1]);
    assert.deepEqual(live, [0, 0]);
    assert.deepEqual(edges(), expectedEdges);
});

test('edits to nested metadata after Redo leave both History states intact', () => {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    main.history = {actualState: -1, states: []};
    const boolean = name => {
        const geometry = new THREE.BooledGeometry('union');
        geometry.importFromGeometry(new THREE.BoxGeometry(10, 10, 10));
        const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial());
        mesh.name = name;
        return mesh;
    };
    const root = boolean('metadata-root');
    const nested = boolean('metadata-nested');
    nested.visible = false;
    root.add(nested);
    const names = ['metadata-lathe', 'metadata-spline', 'metadata-freehand'];
    createDrawings().forEach((mesh, i) => {
        mesh.name = names[i];
        mesh.visible = false;
        nested.add(mesh);
    });
    root.traverse(mesh => { mesh.userData.info = {items: [{value: 'initial'}]}; });
    main.addObject(root);
    const current = name => main.scene.getObjectByName(name);
    const metadata = mesh => mesh.userData.info.items[0];
    const assertValues = value => ['metadata-root', 'metadata-nested', ...names].forEach(name =>
        assert.equal(metadata(current(name)).value, value, name));
    main.initHistory();
    root.traverse(mesh => { metadata(mesh).value = 'edited'; });
    root.position.x += 10;
    main.initHistory();
    const [first, second] = main.history.states;
    const originals = [first, second].map(JSON.stringify);
    const sidecar = state => Array.from(context.drawingGeometryByHistoryRecord.get(state[0]).values());
    assert.equal(sidecar(first).length, 3);
    sidecar(first).forEach((geometry, i) => assert.equal(geometry, sidecar(second)[i]));

    for (let i = 0; i < 3; i++) {
        main.recoverHistory('-');
        assertValues('initial');
        main.recoverHistory('+');
        assertValues('edited');
        current('metadata-root').traverse(mesh => { metadata(mesh).value = 'unsaved'; });
        current(names[0]).geometry.parameters.segments += 2;
        current(names[1]).geometry.splineVertices[0].x += 10;
        current(names[2]).geometry.curvePoints[0].width += 1;
        assert.ok([first, second].every((state, i) => JSON.stringify(state) === originals[i]),
            'editing restored metadata must leave both serialized snapshots unchanged');
        assert.notEqual(current(names[0]).geometry.parameters, sidecar(second)[0].parameters);
    }

    main.recoverHistory('-');
    current('metadata-root').traverse(mesh => { metadata(mesh).value = 'branch'; });
    main.initHistory();
    assert.equal(main.history.states.length, 2);
    assert.notEqual(main.history.states[1], second);
    main.recoverHistory('+');
    assertValues('branch');
    main.recoverHistory('-');
    assertValues('initial');
    main.recoverHistory('+');
    assertValues('branch');
    assert.ok([first, second].every((state, i) => JSON.stringify(state) === originals[i]));
    const project = JSON.parse(JSON.stringify(main.getMeshesForSave()));
    context.publishSPJProject(context.prepareSPJObjects(project));
    main.sceneObjects[0].traverse(mesh => { assert.equal(metadata(mesh).value, 'branch'); });
});

test('legacy extrusion recipe and baked transform history survive mutation after restoration', () => {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(4, 0);
    shape.lineTo(0, 4);
    shape.lineTo(0, 0);
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {depth: 3, bevelEnabled: false}),
        new THREE.MeshLambertMaterial());
    mesh.name = 'metadata-legacy-extrusion';
    main.addObject(mesh);
    const records = JSON.parse(JSON.stringify(main.getMeshesForSave()));
    const record = records[0];
    const data = record.geometries.find(geometry => geometry.uuid === record.object.geometry);
    data.shapes = shape.toJSON();
    data.extrudeSettings = {depth: 3, correction: {steps: 1}};
    record.transformations = [new THREE.Matrix4().makeScale(2, 1, 1).toArray()];
    const redo = JSON.parse(JSON.stringify(records));
    main.history = {actualState: 0, states: [records, redo]};
    main.recoverHistory('+');
    const restored = () => main.scene.getObjectByName(mesh.name);
    assert.equal(restored().geometry.extrudeSettings.correction.steps, 1);
    const originalVertices = restored().geometry.vertices.map(vertex => vertex.toArray());
    restored().geometry.extrudeSettings.correction.steps = 99;
    restored().transformations[0].elements[0] = 42;
    assert.equal(redo[0].geometries.find(geometry => geometry.uuid === record.object.geometry)
        .extrudeSettings.correction.steps, 1);
    assert.equal(redo[0].transformations[0][0], 2);
    main.recoverHistory('-');
    main.recoverHistory('+');
    assert.equal(restored().geometry.extrudeSettings.correction.steps, 1);
    assert.equal(restored().transformations[0].elements[0], 2);
    assert.deepEqual(restored().geometry.vertices.map(vertex => vertex.toArray()), originalVertices);
});

test('History decodes read-only mesh payloads without retaining them in editable geometry', () => {
    main.sceneObjects.slice().forEach(object => main.deleteObject(object));
    main.history = {actualState: -1, states: []};
    const box = new THREE.BoxGeometry(4, 6, 8);
    const boolean = new THREE.BooledGeometry('union');
    boolean.importFromGeometry(box);
    const geometries = [
        new THREE.Geometry().copy(box),
        new THREE.ImportedGeometry().copy(box),
        new THREE.BlocklyGeometry(box, {geometryName: 'frozen Blockly', blocks: []}),
        boolean
    ];
    geometries.forEach(geometry => {
        const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial());
        mesh.name = 'frozen-history-' + geometry.type;
        main.addObject(mesh);
    });
    main.initHistory();
    main.sceneObjects[0].position.x += 10;
    main.initHistory();
    const rejectWrite = () => assert.fail('the loader attempted to write to a History mesh payload');
    const readOnly = value => {
        if (!value || typeof value !== 'object') return value;
        for (const key of Object.keys(value)) value[key] = readOnly(value[key]);
        return new Proxy(value, {set: rejectWrite, deleteProperty: rejectWrite, defineProperty: rejectWrite});
    };
    const states = main.history.states;
    states.forEach(state => state.forEach(record => record.geometries.forEach(geometry => {
        if (geometry.data) geometry.data = readOnly(geometry.data);
        if (geometry.customGeometryAttributes) {
            geometry.customGeometryAttributes = readOnly(geometry.customGeometryAttributes);
        }
    })));
    const serialized = JSON.stringify(states);
    main.recoverHistory('-');
    main.recoverHistory('+');
    const readVertices = () => main.sceneObjects.map(mesh => mesh.geometry.vertices.map(v => v.toArray()));
    const expected = readVertices();
    assert.deepEqual(main.sceneObjects.map(mesh => mesh.geometry.type), geometries.map(geometry => geometry.type));
    assert.ok(expected.every(vertices => vertices.length === 8));
    main.sceneObjects.forEach(mesh => {
        mesh.geometry.vertices[0].x += 500;
        mesh.geometry.faces[0].normal.x += 1;
    });
    assert.ok(JSON.stringify(states) === serialized);
    main.recoverHistory('-');
    main.recoverHistory('+');
    assert.deepEqual(readVertices(), expected);
    assert.ok(JSON.stringify(states) === serialized);
});

test('a union opens with the same numbers when its mesh is written only in the compact form', () => {
    const copy = value => JSON.parse(JSON.stringify(value));
    const point = (...values) => new THREE.Vector3(...values);
    // All that the compact form can hold: a second material, colours, a picture, the normals of the corners,
    // and a flat triangle, whose normal cannot be computed again.
    const union = new THREE.BooledGeometry('subtract');
    union.vertices = [point(0, 0, 0), point(10, 0, 0), point(0, 10, 0), point(0.1 + 0.2, 1 / 3, 1e-7), point(5, 0, 0)];
    union.faces = [
        new THREE.Face3(0, 2, 1, point(0, 0.6, 0.8), new THREE.Color(0xff0000), 1),
        new THREE.Face3(0, 4, 1, point(0, 1, 0)),
        new THREE.Face3(0, 1, 4),
        new THREE.Face3(3, 2, 1, [point(1, 0, 0), point(0, 1, 0), point(0, 0, -1)], [1, 2, 3].map(hex => new THREE.Color(hex)))
    ];
    union.faceVertexUvs[0][0] = [new THREE.Vector2(0, 0), new THREE.Vector2(0, 1), new THREE.Vector2(1, 0)];
    const numbers = record => {
        const geometry = new THREE.ObjectLoader().parseGeometries([copy(record)])[record.uuid];
        return copy({
            type: geometry.type, mode: geometry.mode, booled: geometry.booled,
            final: THREE.ObjectLoader.isFinalLoadedGeometry(geometry),
            vertices: geometry.vertices.map(vertex => vertex.toArray()),
            faces: geometry.faces.map(face => [face.a, face.b, face.c, face.materialIndex, face.color.getHex(),
                face.normal.toArray(), face.vertexNormals.map(normal => normal.toArray())])
        });
    };
    const written = copy(union.toJSON());
    // Then as the first versions wrote it.
    for (const record of [written, {...written, type: 'Geometry'}]) {
        const {customGeometryAttributes, ...compact} = record, whole = numbers(record);
        assert.deepEqual(whole.vertices, union.vertices.map(vertex => vertex.toArray()));
        assert.deepEqual(whole.faces.map(face => face[5]), union.faces.map(face => face.normal.toArray()));
        assert.deepEqual(numbers(compact), whole);
        // An empty solid would take the place of the lost one.
        assert.throws(() => numbers({...compact, data: undefined}));
    }

    const {objects} = JSON.parse(read('tests/regression/save-load/fixtures/polygonal-prism/boolean.spj'));
    const opened = () => {
        context.publishSPJProject(context.prepareSPJObjects(copy(objects)));
        return readBooleanScene().map(({name, ...mesh}) => mesh);
    };
    const whole = opened();
    assert.equal(whole[0].faces.length, 40);
    objects[0].geometries.forEach(record => { delete record.customGeometryAttributes; });
    assert.deepEqual(opened(), whole);
});

test('a piece modified by hand has its own points, and nothing takes those of the record before', () => {
    const copy = value => JSON.parse(JSON.stringify(value));
    const points = geometry => geometry.vertices.map(vertex => vertex.toArray());
    const faces = geometry => geometry.faces.map(({a, b, c, normal}) => [a, b, c, ...normal.toArray()]);
    // Its centre is not in the origin, as when a side is pulled out.
    const plate = new THREE.BoxGeometry(60, 10, 40), handle = new THREE.ModifierGeometry(), hammered = new THREE.HammeredGeometry();
    hammered.importFromGeometry(new THREE.BoxGeometry(20, 20, 20).translate(3, -6, 0));
    const records = copy([plate, handle, hammered].map(geometry => geometry.toJSON()));
    const open = list => new THREE.ObjectLoader().parseGeometries(copy(list));
    for (const list of [records, [...records].reverse()]) {
        const opened = open(list), own = opened[hammered.uuid];
        assert.deepEqual(Object.keys(opened).sort(), [plate.uuid, hammered.uuid].sort());
        assert.deepEqual(points(opened[plate.uuid]), points(plate));
        assert.equal(opened[plate.uuid].uuid, plate.uuid);
        assert.ok(own instanceof THREE.HammeredGeometry);
        assert.ok(THREE.ObjectLoader.isFinalLoadedGeometry(own));
        assert.deepEqual(copy([points(own), faces(own)]), copy([points(hammered), faces(hammered)]));
    }
    for (const data of [undefined, {...records[2].data, vertices: []}, {...records[2].data, faces: []}])
        assert.throws(() => open([records[0], {...records[2], data}]), /without its points/);
    // Nor can a drawing with no points be the plate.
    assert.throws(() => open([records[0], {uuid: 'drawing', type: 'FreehandGeometry', curvePoints: '[]'}]));
});

test('an old drawing in a union, saved only as a recipe, takes no other piece away', () => {
    const copy = value => JSON.parse(JSON.stringify(value));
    const points = geometry => geometry.vertices.map(vertex => vertex.toArray());
    // A reader that goes back to a piece already read would never end: here it has ten seconds.
    const open = record => {
        context.openUnion = () => replaceScene(record);
        vm.runInContext('openUnion()', context, {timeout: 10_000});
        return readBooleanScene()[0].children;
    };
    // The junction between two strokes has only two points, fewer than the pieces before it.
    for (const junction of [false, true]) for (let place = 0; place < 5; place++) {
        main.sceneObjects.slice().forEach(object => main.deleteObject(object));
        const material = new THREE.MeshLambertMaterial(), geometry = new THREE.BooledGeometry('union');
        geometry.importFromGeometry(new THREE.BoxGeometry(10, 12, 14));
        const union = new THREE.Mesh(geometry, material), pieces = [4, 5, 6, 7].map(size =>
            new THREE.Mesh(new THREE.BoxGeometry(size, 6, 8), material.clone()));
        pieces.splice(place, 0, createDrawings(false, junction)[2]);
        pieces.forEach((piece, index) => {
            piece.name = 'piece-' + index;
            piece.visible = false;
            piece.position.set(index * 20, 3, 2);
            union.add(piece);
        });
        main.addObject(union);
        const before = readBooleanScene()[0].children, record = copy(main.getMeshesForSave()[0]);
        const recipe = record.geometries.find(({type}) => type === 'FreehandGeometry');
        delete recipe.data;
        delete recipe.modifierGeometryRepresentation;

        const opened = open(record), where = `${junction ? 'two strokes' : 'one stroke'}, place ${place}`;
        // A recipe does not give back the same points as the first drawing. In a union it must give
        // those that it gives to a drawing by itself.
        const alone = new THREE.ObjectLoader().parseGeometries([copy(recipe)])[recipe.uuid];
        assert.deepEqual(points(main.sceneObjects[0].children[place].geometry), points(alone), where);
        const known = list => list.map(({vertices, faces, ...piece}, index) =>
            index === place ? piece : {vertices, faces, ...piece});
        assert.deepEqual(known(opened), known(before), where);
        // Saved again, the drawing has its final shape too.
        assert.deepEqual(open(copy(main.getMeshesForSave()[0])), opened, where);
    }
});

test('polygonal prism operands keep the saved Boolean through reordered SPJ and History', () => {
    const fixture = name => JSON.parse(read(`tests/regression/save-load/fixtures/polygonal-prism/${name}.spj`));
    const publish = records => context.publishSPJProject(context.prepareSPJObjects(records));
    const reference = fixture('boolean').objects[0];
    const original = reference.geometries.find(record => record.uuid === reference.object.geometry);
    const components = value => [value.x, value.y, value.z];
    const normal = value => components(value).map(n => +n.toFixed(9) || 0);
    const face = f => [f.a, f.b, f.c, normal(f.normal), f.vertexNormals.map(normal)];
    const plain = value => JSON.parse(JSON.stringify(value));
    const expectedVertices = original.customGeometryAttributes.vertices.map(components);
    const expectedFaces = original.customGeometryAttributes.faces.map(face);
    const expectedWorld = expectedVertices.map(v => new THREE.Vector3(...v)
        .applyMatrix4(new THREE.Matrix4().fromArray(reference.object.matrix)).toArray());

    function check() {
        assert.equal(main.sceneObjects.length, 1);
        const [mesh] = main.sceneObjects;
        mesh.updateMatrixWorld(true);
        assert.equal(mesh.geometry.type, 'BooledGeometry');
        assert.equal(mesh.geometry.booled, true);
        assert.equal(mesh.geometry.mode, 'union');
        assert.equal(mesh.geometry.vertices.length, 22);
        assert.equal(mesh.geometry.faces.length, 40);
        assert.deepEqual(plain(mesh.geometry.vertices.map(components)), expectedVertices);
        assert.deepEqual(plain(mesh.geometry.faces.map(face)), expectedFaces);
        assert.deepEqual(mesh.matrixWorld.toArray(), reference.object.matrix);
        assert.deepEqual(plain(mesh.geometry.vertices.map(v => v.clone().applyMatrix4(mesh.matrixWorld).toArray())), expectedWorld);
        assert.deepEqual(plain(mesh.children.map(child => [child.geometry.type, child.hole, child.visible, child.parent === mesh])), [
            ['PrismapoligonaleGeometry', true, false, true], ['BoxGeometry', false, false, true]
        ]);
        assert.deepEqual(plain(mesh.children[0].geometry.parameters), reference.object.children[0].prismaParams);
        assert.deepEqual(plain(mesh.children.map(child => child.matrix.toArray())), reference.object.children.map(child => child.matrix));
    }

    publish(fixture('operands').objects);
    assert.deepEqual(plain(main.sceneObjects.map(mesh => [mesh.geometry.type, mesh.hole])), [
        ['PrismapoligonaleGeometry', true], ['BoxGeometry', false]
    ]);

    let saved = [plain(reference)];
    saved[0].geometries.reverse();
    for (let cycle = 0; cycle < 2; cycle++) {
        publish(plain(saved));
        check();
        saved = plain(main.getMeshesForSave());
        const entry = saved[0];
        const record = entry.geometries.find(geometry => geometry.uuid === entry.object.geometry);
        assert.equal(record.modifierGeometryRepresentation, 'final');
        assert.equal(record.booled, true);
        assert.deepEqual(record.customGeometryAttributes.vertices.map(components), expectedVertices);
        assert.deepEqual(record.customGeometryAttributes.faces.map(face), expectedFaces);
        assert.equal(entry.object.children.length, 2);
    }

    main.sceneObjects[0].position.x += 2;
    main.initHistory();
    main.recoverHistory('-');
    check();
    main.recoverHistory('+');
    assert.equal(main.sceneObjects[0].geometry.type, 'BooledGeometry');
    assert.equal(main.sceneObjects[0].position.x, reference.object.matrix[12] + 2);

    const sharedType = plain(reference);
    const prism = plain(sharedType.object.children[0]);
    const prismRecord = plain(sharedType.geometries.find(record => record.uuid === prism.geometry));
    prism.uuid = 'second-prism-object';
    prism.name = 'pentagon';
    prism.geometry = prismRecord.uuid = 'second-prism-geometry';
    prism.prismaParams.radialSegments = prismRecord.radialSegments = 5;
    sharedType.object.children.push(prism);
    sharedType.geometries.unshift(prismRecord);
    publish([sharedType]);
    const [parent] = main.sceneObjects;
    assert.equal(parent.geometry.type, 'BooledGeometry');
    assert.deepEqual(plain(parent.children.filter(child => child.geometry.type === 'PrismapoligonaleGeometry')
        .map(child => child.geometry.parameters.radialSegments)), [6, 5]);

    publish(fixture('damaged').objects);
    assert.deepEqual(plain(main.sceneObjects.map(mesh => [mesh.geometry.type, mesh.children.length])), [
        ['PrismapoligonaleGeometry', 0]
    ]);
});

test('legacy metric snapshots and free solids survive History and two SPJ loads', () => {
    const publish = records => context.publishSPJProject(context.prepareSPJObjects(records));
    const copy = value => JSON.parse(JSON.stringify(value));
    const calibration = THREE.MeasurementCalibration;
    const geometry = new THREE.BoxGeometry(20, 4, 10);
    geometry.scale(1.5, 1, 1);
    delete geometry.parameters;
    geometry.type = 'Geometry';
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial());
    mesh.position.set(8, 6, 12);
    mesh.updateMatrix();
    const record = mesh.toJSON();
    record.geometries[0].type = 'SimpleRulerGeometry';
    record.transformations = [{elements: new THREE.Matrix4().makeScale(1.5, 1, 1).toArray()}];
    const world = object => {
        object.updateMatrixWorld(true);
        return object.geometry.vertices.map(v => v.clone().applyMatrix4(object.matrixWorld).toArray());
    };
    const expected = world(mesh);
    const normal = object => object.geometry.faces.map(f => [f.a, f.b, f.c]);
    const topology = normal(mesh);

    const unrecorded = copy(record);
    delete unrecorded.transformations;
    publish([unrecorded]);
    assert.equal(calibration.state(main.sceneObjects[0]), 'unverified');
    assert.deepEqual(world(main.sceneObjects[0]), expected);
    publish([copy(record)]);
    const source = main.sceneObjects[0];
    assert.equal(calibration.state(source), 'unverified');
    assert.deepEqual(world(source), expected);
    assert.deepEqual(source.scale.toArray(), [1, 1, 1]);
    const group = new THREE.Object3D(), result = new THREE.Mesh(new THREE.BooledGeometry('union'));
    group.add(result);
    const operand = source.clone();
    operand.hole = true;
    result.add(operand);
    assert.equal(calibration.protects(group), true);
    assert.equal(main.canConvertMeasurementTool(result), false);

    const before = main.history.states.length;
    const material = source.material, uuid = source.uuid;
    const stubs = ['cancelPendingScale', 'updateWireframes', 'updateProjections'];
    for (const stub of stubs) main[stub] = noOp;
    try {
        assert.equal(main.convertMeasurementTool(source), true);
        assert.equal(source.uuid, uuid);
        assert.equal(source.material, material);
        assert.equal(calibration.state(source), 'free');
        assert.equal(source.geometry.parameters, undefined);
        assert.deepEqual(world(source), expected);
        assert.deepEqual(normal(source), topology);
        assert.equal(main.history.states.length, before + 1);
        assert.equal(calibration.protects(result), true, 'the original operand is unchanged');
        main.recoverHistory('-');
        assert.equal(calibration.state(main.sceneObjects[0]), 'unverified');
        assert.deepEqual(world(main.sceneObjects[0]), expected);
        main.recoverHistory('+');
        for (let cycle = 0; cycle < 2; cycle++) {
            const [loaded] = main.sceneObjects;
            assert.equal(loaded.geometry.type, 'ImportedGeometry');
            assert.equal(calibration.protects(loaded), false);
            assert.deepEqual(world(loaded), expected);
            publish(copy(main.getMeshesForSave()));
        }
    } finally {
        for (const stub of stubs) delete main[stub];
    }
});

test('protected scale is rejected for the whole group, including a hidden cutter', () => {
    const calibration = THREE.MeasurementCalibration;
    const selection = read('js/helpers/SelectionGroup.js');
    const guard = selection.indexOf('THREE.SelectionGroup.prototype.rejectProtectedScale =');
    vm.runInContext(selection.slice(guard, selection.indexOf('\n};', guard) + 3), context);
    const square = new THREE.Mesh(new THREE.BoxGeometry(20, 2, 20));
    square.geometry.type = 'SimpleSetSquareGeometry';
    square.hole = true;
    square.visible = false;
    square.userData.measurementCalibrated = true;
    assert.equal(calibration.state(square), 'calibrated');
    const nested = new THREE.Mesh(new THREE.BooledGeometry('union'));
    const aggregate = new THREE.Mesh(new THREE.BooledGeometry('intersect'));
    nested.add(square);
    aggregate.add(nested);
    const group = new THREE.SelectionGroup();
    const box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10));
    group.add(aggregate, box);
    group.rawTransform = {scale: new THREE.Vector3(1, 1, 1)};
    const vertices = square.geometry.vertices.map(v => v.toArray());
    for (const scale of [[2, 2, 2], [1, 2, 1]]) {
        group.scale.fromArray(scale);
        group.rawTransform.scale.copy(group.scale);
        group.rejectProtectedScale();
        assert.deepEqual(group.scale.toArray(), [1, 1, 1]);
        assert.deepEqual(group.rawTransform.scale.toArray(), [1, 1, 1]);
        assert.deepEqual(square.geometry.vertices.map(v => v.toArray()), vertices);
    }
    group.remove(aggregate);
    group.scale.set(2, 1, 1);
    group.rejectProtectedScale();
    assert.deepEqual(group.scale.toArray(), [2, 1, 1]);
});
