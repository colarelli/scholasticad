'use strict';

const projectCheckScriptUrl = new URL(document.currentScript.src);
const projectCheckWorkerUrl = new URL('workers/project-check-worker.js', projectCheckScriptUrl);
projectCheckWorkerUrl.search = projectCheckScriptUrl.search;

sugarcadApp.controller('projectCheckController', function($scope, $timeout, localStorageService) {
    const modeler = $scope.$parent;
    const view = window.ScholastiCADPrintCheckView;
    const nozzles = [.2, .4, .6, .8], sizes = ['width', 'depth', 'height'];
    // The first model is the custom one, and the project settings write on it.
    const models = modeler.presets.slice(1).map(({printer_name: name, x: width, y: height, z: depth, round = false}) => ({name, width, height, depth, round}));
    const check = $scope.check = {open: false, rows: [], levels: [], notes: [], models, nozzles, printer: readPrinter()};
    const measuringTools = ['SimpleRulerGeometry', 'SimpleSetSquareGeometry'];
    const boldFonts = {notosansbengali: 'NotoSansBengali_Bold', notoserifbengali: 'NotoSerifBengali_Bold', notosansarabic: 'NotoSansArabic_Bold'};
    let worker, busy, asked, request = 0, objects = [], waiting, slow, still, checked = new Map();

    const t = (key, values) => ScholastiCADI18n.t('printCheck.' + key, values);
    const number = value => new Intl.NumberFormat(ScholastiCADI18n.getLocale(), {
        numberingSystem: 'latn', maximumFractionDigits: value < 1 ? 2 : 1
    }).format(value);
    // Width, depth and height, in the order of the project settings.
    const dimensions = ([width, height, depth]) => [width, depth, height].map(number).join(' × ');
    const bedSize = () => {
        const {width, height, depth, round} = check.printer;
        return [width, height, round ? width : depth];
    };
    const bedText = () => check.printer.round ? `Ø ${number(check.printer.width)} × ${number(check.printer.height)}` : dimensions(bedSize());

    // The printer belongs to this computer: it never enters the project.
    function readPrinter() {
        const saved = localStorageService.get('printer');
        const valid = nozzles.includes(saved?.nozzle) && sizes.every(size => saved[size] >= 20 && saved[size] <= 1000);
        const printer = valid ? saved : {model: null, width: 200, depth: 200, height: 200, round: false, nozzle: .4, known: false};
        return {...printer, angle: saved?.angle >= 10 && saved.angle <= 80 ? saved.angle : 45};
    }

    $scope.decimal = number;
    $scope.printerSize = () => ({bed: bedText(), nozzle: number(check.printer.nozzle)});
    $scope.workSize = () => ({size: dimensions(check.size)});
    $scope.nozzleLimits = function() {
        const {nozzle} = check.printer;
        return {line: number(nozzle), detail: number(nozzle * 1.5), wall: number(nozzle * 2), layer: number(nozzle / 2)};
    };
    // Some slicers count the angle from the bed.
    $scope.angles = () => ({angle: check.printer.angle, other: 90 - check.printer.angle});

    $scope.editPrinter = function() {
        Object.assign(check, {editing: true, help: false, form: {...check.printer}});
        $timeout(() => document.getElementById('print-check-model')?.focus());
    };

    $scope.chooseModel = function() {
        Object.assign(check.form, models.find(({name}) => name === check.form.model));
        $scope.changePrinter();
    };

    // The angle has its own control, outside the form.
    function savePrinter(printer) {
        check.printer = {...printer, angle: check.printer.angle, known: true};
        localStorageService.set('printer', check.printer);
    }

    // Sizes written by hand are no longer those of a model.
    $scope.changePrinter = function(custom) {
        const {form} = check;
        if (custom) form.model = null;
        if (form.round) form.depth = form.width;
        if (!sizes.every(size => form[size])) return;
        savePrinter(form);
        placeBed(null);
        $scope.recheck();
    };

    $scope.keepPrinter = function() {
        savePrinter(check.printer);
        closeForm();
    };

    function closeForm() {
        Object.assign(check, {editing: false, help: false});
        $timeout(() => document.getElementById('print-check-change')?.focus());
    }

    function placeBed(place) {
        view.setBed({round: check.printer.round, bed: bedSize(), text: bedText() + ' mm'}, place || undefined);
        modeler.render();
    }

    function nameOf(object) {
        const {type, textParams} = object.geometry, letters = [...(textParams?.text || '').trim()];
        const name = type === 'TextGeometry' && letters.length
            ? t('quoted', {text: letters.length > 24 ? letters.slice(0, 23).join('') + '…' : letters.join('')})
            : modeler.getPrimitiveLabel(object, 'printCheck.solid');
        return object.hole ? `${name} (${ScholastiCADI18n.t('context.hole')})` : name;
    }

    // A text or a tool can be inside a union, which is what the scene selects.
    const insideName = (part, object) => part === object ? nameOf(object) : t('inside', {text: nameOf(part), name: nameOf(object)});

    function namesOf(indices) {
        const counts = new Map();
        for (const index of indices) counts.set(nameOf(objects[index]), (counts.get(nameOf(objects[index])) || 0) + 1);
        const names = [...counts].map(([name, count]) => count > 1 ? `${name} ×${count}` : name);
        return names.slice(0, 4).join(', ') + (names.length > 4 ? '…' : '');
    }

    function worldMesh({geometry, matrixWorld}) {
        const {vertices, faces} = geometry.isBufferGeometry ? new THREE.Geometry().fromBufferGeometry(geometry) : geometry;
        const positions = new Float64Array(vertices.length * 3), indices = new Uint32Array(faces.length * 3);
        const point = new THREE.Vector3();
        vertices.forEach((vertex, index) => point.copy(vertex).applyMatrix4(matrixWorld).toArray(positions, index * 3));
        faces.forEach(({a, b, c}, index) => {
            indices[index * 3] = a;
            indices[index * 3 + 1] = b;
            indices[index * 3 + 2] = c;
        });
        return {positions, indices};
    }

    // The solids that go into the STL file, and the holes still waiting to be applied.
    function readScene() {
        modeler.scene.updateMatrixWorld(true);
        return modeler.sceneObjects.filter(object => object?.parent && object.parent.type !== 'Mesh' &&
            object.geometry && !modeler.isModifier(object)).map(object => ({object, ...worldMesh(object)}));
    }

    // Weighted sums of the world coordinates: any movement changes them, and a selection does not.
    function traceScene(solids) {
        return new Map(solids.map(({object, positions, indices}) => {
            const trace = [object.hole ? 1 : 0, positions.length, indices.length, 0, 0, 0];
            positions.forEach((value, index) => { trace[3 + index % 3] += value * (1 + index * .618 % 1); });
            return [object.uuid, trace];
        }));
    }

    function sceneChanged() {
        const current = traceScene(readScene());
        return current.size !== checked.size || [...current].some(([id, trace]) => !checked.has(id) ||
            checked.get(id).some((value, index) => Math.abs(value - trace[index]) > .001 + trace[1] * 1e-6));
    }

    // A drag, for one, changes a solid before entering the history.
    function watchScene() {
        clearTimeout(still);
        still = setTimeout(() => { if (check.open && sceneChanged()) $scope.$apply($scope.recheck); }, 300);
    }

    function stop() {
        worker?.terminate();
        worker = null;
        busy = false;
        asked = null;
        $timeout.cancel(slow);
        check.slow = false;
    }

    function fail() {
        stop();
        Object.assign(check, {failed: true, pending: false, pieces: null, supports: null, room: null, rows: [], levels: [], notes: []});
    }

    // A union keeps the solids it was made of: all of them, or only some types.
    function partsIn(object, types) {
        const found = [];
        const look = ({children}) => children.filter(child => !child.hole).forEach(child => {
            if (types ? types.includes(child.geometry?.type) : !child.children.length) found.push(child);
            else look(child);
        });
        look(object);
        return found;
    }

    // Each text still has its own size.
    const textsIn = object => partsIn(object, ['TextGeometry']);
    // The copies of an isometry are joined as well, but they keep their distances on purpose.
    const assembled = object => object.geometry.type === 'BooledGeometry' && !object._isometrieMerge;

    const boxOf = object => {
        const {min, max} = new THREE.Box3().setFromObject(object);
        return {min: min.toArray(), max: max.toArray()};
    };
    const meet = (a, b) => [0, 1, 2].every(axis => a.min[axis] <= b.max[axis] && b.min[axis] <= a.max[axis]);

    function run() {
        // An answer about the previous scene would be useless.
        if (busy) stop();
        if (!worker) {
            worker = new Worker(projectCheckWorkerUrl);
            worker.onmessage = ({data}) => $scope.$apply(() => receive(data));
            worker.onerror = () => $scope.$apply(fail);
        }
        const solids = readScene();
        checked = traceScene(solids);
        objects = solids.map(({object}) => object);
        const meshes = solids.map(({object, positions, indices}) => ({
            positions, indices, hole: !!object.hole, letters: object.geometry.type === 'TextGeometry', texts: textsIn(object).map(boxOf),
            assembled: assembled(object)
        }));
        check.printable = meshes.some(({hole}) => !hole);
        busy = true;
        slow = $timeout(() => { check.slow = true; }, 500);
        const {nozzle, round, angle} = check.printer;
        asked = angle;
        worker.postMessage({request: ++request, objects: meshes, printer: {nozzle, round, angle, bed: bedSize()}},
            meshes.flatMap(({positions, indices}) => [positions.buffer, indices.buffer]));
    }

    function receive(data) {
        if (data.request !== request) return;
        if (data.failed) {
            fail();
            return;
        }
        if (data.strokes) {
            suggestBold(check.rows.find(({key}) => key === data.row), data.strokes);
            return;
        }
        const known = asked;
        asked = null;
        if (data.angle) {
            check.supports = data.supports;
            if (check.supportsShown) drawSupports();
            askSupports(known);
            return;
        }
        busy = false;
        $timeout.cancel(slow);
        const {pieces, size, bed, notices} = data;
        placeBed(bed);
        // An open surface is not among the pieces, so with nothing else there is no number to give.
        const count = pieces.length > 1 ? 'many' : pieces.length ? 'one' : check.printable ? null : 'none';
        check.rows = notices.map(({type, wrong, places}) => {
            const [{objects: [index], text = '', apart}] = places;
            const row = {type, wrong, places, shown: null, key: [type, wrong, ...type === 'thin' ? [objects[index].uuid, text, apart] : []].join()};
            if (type === 'thin') measureStrokes(row);
            return describe(row);
        });
        check.levels = [['fix', true], ['notices', false]].map(([key, wrong]) => ({key, rows: check.rows.filter(row => row.wrong === wrong)})).filter(({rows}) => rows.length);
        Object.assign(check, {pending: false, slow: false, failed: false, pieces, size, count, notes: looseParts(pieces),
            supports: data.supports, room: !size ? null : !bed.fits ? 'size' : bed.turn ? 'turned' : 'fits'});
        askSupports(known);
    }

    // The angle can move faster than the answers.
    function askSupports(known) {
        const {angle} = check.printer;
        if (busy || asked || angle === known || !check.supports) return;
        asked = angle;
        worker.postMessage({request, angle});
    }

    $scope.changeAngle = function() {
        localStorageService.set('printer', check.printer);
        askSupports();
    };

    // A text without a base comes out in loose letters, and a union can join solids that do not touch.
    // Up in the air, another notice already asks for something under them.
    function looseParts(pieces) {
        const counts = new Map(), flying = check.rows.filter(({type}) => ['floating', 'hanging'].includes(type)).flatMap(({places}) => places.flatMap(place => place.objects));
        for (const {objects: [index, ...others]} of pieces) if (!others.length && !flying.includes(index)) counts.set(index, (counts.get(index) || 0) + 1);
        return [...counts].filter(([, count]) => count > 1).slice(0, 3).map(([index]) => ({
            key: objects[index].geometry.type === 'TextGeometry' ? 'letters' : 'parts', name: nameOf(objects[index])
        }));
    }

    // A text lying on the bed grows with its size. Any other shape grows as a whole.
    function measureStrokes(row) {
        const [{objects: [index], text, growth, span, rests, box}] = row.places, object = objects[index];
        // On a ruler or a set square a larger size would change the scale.
        const tool = text === undefined && [object, ...partsIn(object, measuringTools)].find(part => measuringTools.includes(part.geometry.type) && meet(box, boxOf(part)));
        const drawing = tool || (text === undefined ? object : textsIn(object)[text]), {type, textParams} = drawing.geometry;
        Object.assign(row, {drawing, tool: !!tool, inside: drawing !== object});
        if (!growth || tool) return;
        // Turns and stretches already are in the points of a solid. A text rises along Y before them.
        const axes = [0, 1, 2].map(() => new THREE.Vector3());
        window.ScholastiCADLessonReferences.frame(drawing).extractBasis(...axes);
        const [across, rise, along] = axes;
        if (type !== 'TextGeometry' || Math.abs(rise.y) < .999 * rise.length()) {
            const length = Math.ceil(growth * span), {width, depth} = check.printer;
            if (length <= Math.max(width, depth)) row.length = length;
            return;
        }
        row.size = Math.ceil(textParams.size * growth);
        // Stretched letters have wider strokes on one side, and the two weights would not compare.
        if (Math.abs(across.length() - along.length()) > .001 * across.length()) return;
        loadBold(textParams.font).then(fonts => {
            if (!fonts || !check.rows.includes(row) || !worker) return;
            const drawings = fonts.map(font => font.generateShapes(textParams.text, textParams.size).flatMap(shape => {
                const {shape: outline, holes} = shape.extractPoints(textParams.curveSegments || 12);
                return [outline, ...holes].map(ring => ring.map(({x, y}) => [x, y]));
            }));
            worker.postMessage({request, row: row.key, drawings, limit: textParams.size / 2, rests});
        }).catch(error => console.warn('Print check: bold font', error));
    }

    // The same text in bold, when its font has one.
    async function loadBold(current) {
        const [family, weight = 'regular'] = String(current).split('-');
        const heavy = !['thin', 'light', 'regular', 'medium'].includes(weight);
        if (heavy || !modeler.fonts[family]?.weights.bold) return null;
        const regular = modeler.loadedFonts[current], name = family + '-bold';
        if (!regular || (family.startsWith('noto') && !boldFonts[family])) return null;
        modeler.loadedFonts[name] ||= await new Promise((resolve, reject) => new THREE.FontLoader()
            .load(`${modeler.fontFolder}${family}/${boldFonts[family] || name}.json`, resolve, undefined, reject));
        return [regular, modeler.loadedFonts[name]];
    }

    function suggestBold(row, [regular, bold]) {
        if (!row?.size || !(bold > regular) || !regular) return;
        row.bold = Math.ceil(row.drawing.geometry.textParams.size * row.places[0].growth * regular / bold);
        describe(row);
    }

    const layer = () => number(check.printer.nozzle / 2);
    const measures = {
        near: ({gap}) => ({gap: number(gap)}),
        below: ({depth}) => ({depth: number(depth)}),
        large: ({size}) => ({size: dimensions(size), bed: bedText()}),
        spread: ({size}) => ({size: dimensions(size), bed: bedText()}),
        small: ({width, limit}) => ({width: number(width), limit: number(limit)}),
        low: ({height}) => ({height: number(height), layer: layer()}),
        shallow: ({height}) => ({height: number(height), layer: layer()})
    };

    function strokeText({places: [{lost, fine, width, limit}], drawing, tool, inside, size, bold, length}) {
        const marks = tool && !drawing.geometry.parameters?.negativeMarks;
        const remedy = size ? bold < size ? 'bold' : 'size' : marks ? 'marks' : fine ? 'engrave' : length ? 'scale' : 'widen';
        const values = {
            width: number(width), limit: number(limit), size, bold, length,
            panel: ScholastiCADI18n.t('context.shapeOptions'), option: ScholastiCADI18n.t('meshProperties.measurement.negativeMarksNumbers')
        };
        return [lost ? 'lost' : fine ? 'fine' : 'weak', remedy, ...inside && (size || marks) ? ['split'] : []].map(part => t('thin.' + part, values)).join(' ');
    }

    // True when one or more of the solids in a union fill the box, and not just some letters or a piece of a solid.
    function madeOfParts(union, {min, max}) {
        const box = new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)), found = new THREE.Box3();
        // Joining a text moves it by .05 mm.
        const slack = .05 + Math.max(...box.getSize(new THREE.Vector3()).toArray()) * .02;
        box.expandByScalar(slack);
        partsIn(union).map(part => new THREE.Box3().setFromObject(part)).filter(part => box.containsBox(part)).forEach(part => found.union(part));
        return found.expandByScalar(2 * slack).containsBox(box);
    }

    // A whole solid can go down, and once separated also one that was joined to others. Of anything else, only the base can change.
    function airText(type, {objects: [index, ...others], drop, onto, beside, box}) {
        const object = objects[index];
        const remedy = type === 'hanging' ? assembled(object) && madeOfParts(object, box) ? [t('hanging.lower')]
            : [t('hanging.widen'), ...object.geometry.type === 'BooledGeometry' ? [t('thin.split')] : []]
            : beside ? [t('floating.beside', {gap: number(beside.gap), name: namesOf(beside.objects)})]
            : [others.length ? t('floating.together') : onto < 0 ? t('floating.bed') : t('floating.onto', {name: nameOf(objects[onto])}), t('floating.keys')];
        return [t('floating.text', {gap: number(drop)}), ...remedy].join(' ');
    }

    // The text always speaks of the place on screen, and of the first one when none is.
    function describe(row) {
        const {type, places, shown} = row, place = places[shown ?? 0], thin = type === 'thin';
        // Several holes in the same solid are one place, but the title counts the holes.
        const count = places.reduce((sum, {holes = 1}) => sum + holes, 0);
        const object = objects[place.objects[0]];
        row.title = thin ? t(place.fine && !row.size ? 'thin.raised' : 'thin.title', {name: insideName(row.drawing, object)}) : t(type + (count > 1 ? '.many' : '.one'), {count});
        row.text = thin ? strokeText(row) : place.posts ? airText(type, place) : t(type + '.text', measures[type]?.(place)) + (place.lifts ? ' ' + t('below.lifts') : '');
        row.names = thin ? '' : place.text === undefined ? namesOf(place.objects) : insideName(textsIn(object)[place.text], object);
        row.action = t(shown === null ? 'show' : shown + 1 < places.length ? 'next' : 'hide');
        return row;
    }

    function hide() {
        check.piecesShown = check.supportsShown = false;
        for (const row of check.rows) {
            if (row.shown === null) continue;
            row.shown = null;
            describe(row);
        }
        view.clear();
        modeler.cancelLessonCameraMotion();
        modeler.render();
    }

    // True while the marked solids stay where they were when the mark was drawn.
    function watchPlaces(list) {
        const poses = list.map(object => [object, object.matrixWorld.clone()]);
        return () => {
            const still = check.open && poses.every(([{matrixWorld}, pose]) => matrixWorld.elements.every((value, index) => Math.abs(value - pose.elements[index]) < .001));
            if (!still) $scope.$evalAsync(hide);
            return still;
        };
    }

    const currentView = () => modeler.camera.position.clone().sub(modeler.getCameraTarget()).normalize();

    function select(list) {
        modeler.selectedObjects = list;
        modeler.selectObjects();
        modeler.$broadcast('$$rebind::mainBurp');
    }

    function moveCamera(box, direction, least) {
        const token = check.token = {};
        modeler.moveLessonCamera(view.pose(box, direction, least, modeler.camera, modeler.renderer.domElement), () => check.token === token);
    }

    function mark({type, wrong}, place) {
        const {gap, direction, point, posts, drop} = place, marked = place.objects.map(index => objects[index]);
        select(marked);
        // The selection shows whole solids. A part of one, like a stroke or a loose letter, needs its own colour.
        const partial = ['thin', 'shallow', 'below'].includes(type) || place.objects.some(index => check.pieces.filter(piece => piece.objects.includes(index)).length > 1);
        const mesh = partial || posts ? place.mesh : null, solids = objects.filter(object => !object.hole);
        let {box} = place, side = currentView(), least = 10;
        if (!box) box = boxOf(marked[0]);
        const measure = {mesh, wrong, point, posts, ring: !!point};
        if (point) {
            box = {min: point, max: point};
            least = Math.min(15, Math.max(3, gap * 14));
            side = view.across(point, direction, side, solids);
            if (type === 'near') measure.text = number(gap) + ' mm';
        } else if (posts) {
            // From the side, with the empty space underneath. Of a large solid only one corner, or a small gap would not show.
            const {side: level, point: end} = view.under(posts, drop, side, solids), reach = Math.max(4, drop * 25);
            side = level;
            box = {
                min: box.min.map((value, axis) => Math.max(value - (axis === 1 ? drop : 0), end[axis] - reach)),
                max: box.max.map((value, axis) => Math.min(value, end[axis] + reach))
            };
            least = 4;
            Object.assign(measure, {point: end, width: Math.max(...box.max.map((value, axis) => value - box.min[axis])) / 100, text: number(drop) + ' mm'});
        } else if (type === 'below') {
            side.setY(-.3).normalize();
        } else if (['thin', 'shallow'].includes(type)) {
            // Narrow parts are drawn on the plane, so they show from above.
            side.setY(Math.max(side.y, .8)).normalize();
        }
        view.showPlace(measure, watchPlaces(marked));
        moveCamera(box, side, least);
    }

    $scope.showNotice = function(row) {
        if (check.pending) return;
        const next = row.shown === null ? 0 : row.shown + 1;
        hide();
        if (next === row.places.length) return;
        row.shown = next;
        describe(row);
        mark(row, row.places[next]);
    };

    $scope.showPieces = function() {
        if (check.pending) return;
        const {pieces, piecesShown} = check;
        hide();
        if (piecesShown) return;
        check.piecesShown = true;
        select([]);
        view.showPieces(pieces, watchPlaces(objects));
        moveCamera({
            min: [0, 1, 2].map(axis => Math.min(...pieces.map(({box}) => box.min[axis]))),
            max: [0, 1, 2].map(axis => Math.max(...pieces.map(({box}) => box.max[axis])))
        }, currentView(), 10);
    };

    $scope.supported = () => ({names: namesOf(check.supports.objects)});

    const drawSupports = () => {
        view.showSupports(check.supports, watchPlaces(objects));
        modeler.render();
    };

    // Low enough to look under the solids.
    $scope.showSupports = function() {
        if (check.pending) return;
        const {supportsShown, supports: {posts}} = check;
        hide();
        if (supportsShown) return;
        check.supportsShown = true;
        select([]);
        drawSupports();
        if (posts.length) moveCamera(view.around(posts), currentView().setY(.2).normalize(), 10);
    };

    // Waits a moment, because one action can change the scene more than once.
    $scope.recheck = function() {
        if (!check.open) return;
        if (!check.pending) hide();
        check.pending = true;
        $timeout.cancel(waiting);
        waiting = $timeout(run, 300);
    };

    function resize() {
        document.body.classList.toggle('print-check-open', check.open);
        // The drawing area follows with the same transition as the shape list. A slow scene ends it late.
        const moves = document.getElementById('draw-area').getAnimations().map(({finished}) => finished);
        Promise.allSettled(moves).then(() => modeler.onWindowResize());
    }

    $scope.close = function() {
        view.setBed(null);
        hide();
        stop();
        view.onDraw(null);
        clearTimeout(still);
        $timeout.cancel(waiting);
        Object.assign(check, {open: false, pending: false, failed: false, editing: false, help: false, angleHelp: false, pieces: null, supports: null, room: null, rows: [], levels: [], notes: []});
        resize();
        document.querySelector('.export-icon')?.focus();
    };

    $scope.exportFile = function() {
        if (!modeler.isGeometryToolAllowed(modeler.sceneObjects)) return;
        hide();
        modeler.exportProjectAs('stl');
    };

    // The scene keeps its other keys, so a solid just shown can be moved, deleted or joined to a selection.
    $scope.panelKey = function(event) {
        if (event.key === 'Escape') {
            if (check.help || check.angleHelp) check.help = check.angleHelp = false;
            else if (check.editing) closeForm();
            else $scope.close();
        }
        if (['Escape', 'Enter', ' '].includes(event.key) || event.target.matches('input, select')) event.stopPropagation();
    };

    $scope.$on('openPrintCheck', () => {
        const first = !check.open;
        check.open = true;
        view.onDraw(watchScene);
        placeBed(null);
        $scope.recheck();
        if (first) resize();
        // The export window gives the focus back to its icon while it closes.
        $timeout(() => document.getElementById('print-check-title')?.focus());
    });
    $scope.$on('$$rebind::historyBurp', $scope.recheck);
    $scope.$watch(() => modeler.history.states[modeler.history.actualState], $scope.recheck);
    const unsubscribe = ScholastiCADI18n.onLocaleChanged(() => {
        check.rows.forEach(describe);
        if (check.pieces) check.notes = looseParts(check.pieces);
    });
    $scope.$on('$destroy', () => {
        unsubscribe();
        view.onDraw(null);
        stop();
    });
});
