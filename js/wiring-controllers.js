// Hi-Storia: boards, breadboards and channels for the wires, drawn on a side of a solid and dug in it as one hole.
// What each of them digs is in helpers/WiringPlan.js, the room of a board in helpers/BoardRoom.js.
(function () {
    'use strict';

    const Plan = THREE.WiringPlan, Room = THREE.BoardRoom;
    const colors = {board: ['#26717d', 'rgba(38, 113, 125, .22)'], channel: ['#a04712', 'rgba(230, 126, 34, .32)'], wrong: '#b3261e', thin: '#8a6100'};
    const arrows = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]};
    const attempts = 4; // How many times the union is tried. After the first, the plan is drawn a little differently.

    const text = (key, values) => ScholastiCADI18n.t('wiring.' + key, values);
    const copy = value => JSON.parse(JSON.stringify(value));
    const isBoard = piece => piece?.kind === 'board';
    const isBreadboard = piece => isBoard(piece) && piece.model.startsWith('breadboard');
    const apart = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);
    const written = value => value.toLocaleString(ScholastiCADI18n.getLocale(), {maximumFractionDigits: 2});

    sugarcadApp.controller('wiringController', function ($scope, $element, $timeout, localStorageService) {
        const main = $scope.$parent, panel = $element[0];
        const viewport = panel.querySelector('.line-viewport'), context = viewport.querySelector('canvas').getContext('2d');
        let session = null; // The solid, its sides and the steps of Undo, while the workspace is open.

        Object.assign($scope, {sides: Object.keys(Plan.sides), limits: Plan.limits, room: Room.limits, outletSides: Room.sides, along: Room.along, isBreadboard, pieces: []});

        // ---- The solid and its sides

        const isShape = object => object.visible && !main.isModifier(object) && !!object.geometry.faces?.length;
        const isSolid = object => !object.hole && isShape(object);

        function boxOf(solid) {
            solid.updateWorldMatrix(true, false);
            return new THREE.Box3().setFromPoints(solid.geometry.vertices).applyMatrix4(solid.matrixWorld);
        }

        // The solid to dig: the chosen one, or the only one there is. A hole is already in its own: the one it goes deepest into.
        function findBase(mesh) {
            const solids = main.sceneObjects.filter(isSolid);
            if (!mesh) {
                const chosen = main.selectedObjects.filter(isSolid), list = chosen.length ? chosen : solids;
                return list.length === 1 ? list[0] : null;
            }
            const own = boxOf(mesh), shared = solids.map(solid => boxOf(solid).intersect(own)).map(box => {
                const {x, y, z} = box.getSize(new THREE.Vector3());
                return box.isEmpty() ? 0 : x * y * z;
            });
            const most = Math.max(0, ...shared);
            return most ? solids[shared.indexOf(most)] : null;
        }

        // The solid seen from where the plan lies, with the other holes that enter it: they count in what is left of it.
        function seenFrom(move, {base, mesh}) {
            if (!base) return {move, solid: null, others: []};
            const own = boxOf(base), others = main.sceneObjects.filter(object => object.hole && object !== mesh && isShape(object) && boxOf(object).intersectsBox(own));
            return {move, solid: Plan.seen(base, move), others: others.map(hole => Plan.seen(hole, move))};
        }

        function placeOf(side) {
            const {places, base} = session;
            return places[side] ||= seenFrom(Plan.pose(side, Plan.opening(base, side)), session);
        }

        const reachOf = side => placeOf(side).solid?.reach ?? session.reach;

        // ---- The steps of the drawing

        function show(chosen) {
            const {side, pieces} = JSON.parse(session.steps[session.step]), turned = side !== $scope.side;
            if (pieces.length !== $scope.pieces.length || turned) $scope.check = null; // It was about other pieces.
            Object.assign($scope, {side, pieces});
            $scope.picked.side = side;
            choose(pieces[chosen] ? chosen : -1);
            if (turned) {
                session.view.place(placeOf(side).move);
                fitView();
            }
            look();
        }

        // Every change of the drawing goes through here: it can be undone, and is checked against the solid.
        // The arrows move a piece many times over: all together they are one step, until another piece is chosen.
        function change(pieces, chosen = $scope.chosen, {side = $scope.side, arrows = false} = {}) {
            const next = JSON.stringify({side, pieces}), again = arrows && session.arrowed === session.step;
            if (next !== session.steps[session.step]) session.steps.splice(again ? session.step : ++session.step, Infinity, next);
            session.arrowed = arrows ? session.step : null;
            show(chosen);
        }

        const changed = () => !!session && (session.step > 0 && session.steps[session.step] !== session.steps[0] || session.path?.length > 1);

        function choose(index) {
            if (index !== $scope.chosen) session.arrowed = null;
            Object.assign($scope, {chosen: index, form: index < 0 ? null : copy($scope.pieces[index]), problem: null});
            const model = $scope.form?.model;
            $scope.picked.model = model && (Room.boards[model] ? model : 'other'); // A newer version may know other boards.
            keepKeys();
            paint();
        }

        // The button that was pressed may be gone, or off. The keys go on from the drawing.
        function keepKeys() {
            $timeout(() => {
                const {activeElement: held} = document;
                if (session && (!panel.contains(held) || held.disabled)) viewport.focus({preventScroll: true});
            }, 0, false);
        }

        $scope.choose = index => { leavePath(); choose(index); };
        $scope.canUndo = () => !!session?.view && (session.path ? session.path.length > 0 : session.step > 0);
        $scope.canRedo = () => !!session?.view && !session.path && session.step < session.steps.length - 1;
        $scope.undo = () => {
            if (!$scope.canUndo()) return;
            if (session.path) {
                session.path.pop();
                paint();
            } else {
                session.step--;
                show($scope.chosen);
            }
        };
        $scope.redo = () => {
            if (!$scope.canRedo()) return;
            session.step++;
            show($scope.chosen);
        };
        $scope.changeSide = () => {
            leavePath();
            change($scope.pieces, $scope.chosen, {side: $scope.picked.side});
        };

        // ---- The pieces

        $scope.boardName = model => Room.boards[model]?.name || text(Room.boards[model] ? model : 'other');
        $scope.within = (size, edge) => ({min: edge, max: size - edge});
        $scope.models = piece => [...Object.keys(Room.boards), 'other'].filter(model => isBreadboard({...piece, model}) === isBreadboard(piece));
        $scope.nameOf = index => {
            const piece = $scope.pieces[index];
            if (isBoard(piece)) return $scope.boardName(piece.model);
            return text('channel', {index: $scope.pieces.slice(0, index + 1).filter(({kind}) => kind === 'channel').length});
        };

        const flat = points => points.map(([x, y]) => new THREE.Vector2(x, y));
        const spread = piece => new THREE.Box2().setFromPoints(flat(Plan.outline(piece).areas.flatMap(({rings}) => rings.flat())));

        // A new board goes in the middle, or beside the ones that are already there: where more of it is in the solid.
        function freePlace(piece) {
            const others = $scope.pieces.filter(isBoard).map(spread), own = spread(piece), gap = 4, {solid} = placeOf($scope.side);
            const places = [[0, 0]].concat(others.flatMap(({min, max}) => [
                [0, max.y + gap - own.min.y], [0, min.y - gap - own.max.y], [min.x - gap - own.max.x, 0], [max.x + gap - own.min.x, 0]
            ])).map(at => at.map(Math.round));
            const inside = at => {
                const box = own.clone().translate(new THREE.Vector2(...at));
                if (others.some(other => other.intersectsBox(box))) return -1;
                if (!solid) return 0;
                const {x, y} = box.intersect(new THREE.Box2(solid.box.min, solid.box.max)).getSize(new THREE.Vector2());
                return x * y;
            };
            return places.map(at => ({at, area: inside(at)})).reduce((best, place) => place.area > best.area ? place : best).at;
        }

        $scope.addBoard = model => {
            leavePath();
            const piece = Plan.board(model);
            piece.at = freePlace(piece);
            change([...$scope.pieces, piece], $scope.pieces.length);
        };
        $scope.removePiece = () => {
            if ($scope.chosen >= 0) change($scope.pieces.filter((_, index) => index !== $scope.chosen), -1);
        };

        // What cannot be dug goes back to what it was, and the reason is told.
        function put(next, how) {
            const problem = Plan.pieceProblem(next);
            if (problem) $scope.form = copy($scope.pieces[$scope.chosen]);
            else change($scope.pieces.map((piece, index) => index === $scope.chosen ? next : piece), $scope.chosen, how);
            $scope.problem = problem;
        }

        // A field was written. A channel follows the measure of its wire, and an outlet stays within its side.
        $scope.measure = () => {
            const next = copy($scope.form), before = $scope.pieces[$scope.chosen];
            if (isBoard(next)) put(Room.claim(Room.fitOutlets(next), before));
            else if (next.wire.value === before.wire.value) put(next);
            else put({...next, ...Plan.channel(next.points, {value: next.wire.value, from: 'yours'}), through: next.through});
        };
        $scope.chooseModel = () => {
            const {at, turn, ...own} = $scope.pieces[$scope.chosen], {model} = $scope.picked;
            put(Room.boards[model] ? {...Plan.board(model, at), turn} : {...Room.other(own), at, turn});
        };
        $scope.turnPiece = () => put({...copy($scope.form), turn: ($scope.form.turn + 90) % 360});
        $scope.addPin = () => put(Room.withPin($scope.form) || $scope.form);
        $scope.removePin = index => put(Room.withoutPin($scope.form, index));
        $scope.addOutlet = () => put(Room.withOutlet($scope.form) || $scope.form);
        $scope.removeOutlet = index => put(Room.withoutOutlet($scope.form, index));
        $scope.removePoint = index => put({...$scope.form, points: $scope.form.points.filter((_, place) => place !== index)});

        // ---- A channel, one click after the other

        // It starts with the measures of the last one.
        function channelAlong(points) {
            const last = $scope.pieces.filter(({kind}) => kind === 'channel').pop();
            return {...Plan.channel(points, last?.wire), ...last && {width: last.width, depth: last.depth}};
        }

        function leavePath() {
            session.path = session.cursor = null;
            $scope.drawing = false;
            keepKeys();
        }

        $scope.drawChannel = () => {
            const drawing = !$scope.drawing;
            choose(-1);
            leavePath();
            if (drawing) {
                session.path = [];
                $scope.drawing = true;
                viewport.focus({preventScroll: true});
            }
            paint();
        };
        $scope.pathLength = () => session?.path?.length || 0;
        $scope.finishChannel = () => {
            const {path} = session;
            leavePath();
            if (path?.length > 1) change([...$scope.pieces, channelAlong(path)], $scope.pieces.length);
            else paint();
        };

        function addPoint(point) {
            const {path} = session, last = path[path.length - 1];
            if (last && apart(last, point) * session.view.scale < 6) { // The last point again ends the channel. So does a double click.
                if (path.length > 1) $scope.finishChannel();
                return;
            }
            path.push(point);
            if (path.length === Plan.limits.points.max) $scope.finishChannel();
        }

        // ---- Mouse, touch and pen

        // On the grid, and level with another point when asked.
        function settle(point, anchor, level) {
            const {min, max} = Plan.limits.at;
            return THREE.LineSolidGeometry.constrain(point, anchor, $scope.options.snap ? session.grid : 0, $scope.options.orthogonal || level)
                .map(value => Math.max(min, Math.min(max, Math.round(value * 1e6) / 1e6)));
        }

        function aim(position, level) {
            const {path, view} = session;
            session.pointer = position;
            session.cursor = position && path ? settle(view.fromScreen(position), path[path.length - 1], level) : null;
            paint();
        }

        const middleOf = ([ax, ay], [bx, by]) => [(ax + bx) / 2, (ay + by) / 2];

        // What is under the pointer: a point of the chosen channel, the middle of a stretch to bend it, or a whole piece.
        function under(position, reach) {
            const {view} = session, {pieces, chosen} = $scope, points = isBoard(pieces[chosen]) ? [] : pieces[chosen]?.points || [];
            const near = point => apart(view.toScreen(point), position) <= reach;
            const point = points.findIndex(near);
            if (point >= 0) return {piece: chosen, point};
            const bend = points.findIndex((end, index) => index && apart(points[index - 1], end) * view.scale > 4 * reach && near(middleOf(points[index - 1], end)));
            if (bend > 0) return {piece: chosen, point: bend, bend: true};
            const place = view.fromScreen(position), held = index => index >= 0 && Plan.holds(pieces[index], place, reach / view.scale);
            // Channels are drawn over the boards, and the last piece over the others.
            const order = pieces.map((_, index) => index).reverse().sort((a, b) => isBoard(pieces[a]) - isBoard(pieces[b]));
            const piece = [chosen, ...order].find(held);
            return piece === undefined ? null : {piece};
        }

        function drag({target, pieces, from}, position, level) {
            const piece = pieces[target.piece], point = session.view.fromScreen(position);
            let next;
            if (target.point === undefined) {
                const anchor = isBoard(piece) ? piece.at : piece.points[0], place = settle(anchor.map((value, axis) => value + point[axis] - from[axis]), anchor, level);
                next = moved(piece, place.map((value, axis) => value - anchor[axis]));
            } else {
                const points = piece.points.slice();
                points.splice(target.point, target.bend ? 0 : 1, settle(point, piece.points[target.point - 1] || piece.points[1], level));
                next = {...piece, points};
            }
            $scope.pieces = pieces.map((own, index) => index === target.piece ? next : own);
            paint();
        }

        function moved(piece, [right, up]) {
            const move = ([x, y]) => [x + right, y + up].map(value => Math.round(value * 1e6) / 1e6);
            return isBoard(piece) ? {...piece, at: move(piece.at)} : {...piece, points: piece.points.map(move)};
        }

        function release(event, commit) {
            const {gesture} = session;
            if (!gesture || event && event.pointerId !== gesture.id) return;
            session.gesture = null;
            const {target, pieces, pan} = gesture, dragged = $scope.pieces;
            $scope.pieces = pieces;
            if (commit && target && gesture.moved) {
                if (Plan.pieceProblem(dragged[target.piece]) === null) change(dragged);
            } else if (commit && !pan && !gesture.moved) {
                if (session.path) {
                    aim(session.view.positionOf(event), event.shiftKey);
                    addPoint(session.cursor);
                } else if (!target) {
                    choose(-1);
                }
            }
            paint();
            $scope.$evalAsync();
        }

        function bindViewport() {
            const {signal} = session.events, listen = (type, handler, options) => viewport.addEventListener(type, handler, {signal, ...options});
            listen('contextmenu', event => event.preventDefault());
            listen('wheel', event => {
                event.preventDefault();
                if (!session.gesture) zoom(Math.exp(-Math.sign(event.deltaY) * 0.16), session.view.positionOf(event));
            }, {passive: false});
            listen('pointerdown', event => {
                if (session.gesture || event.button > 2) return;
                viewport.focus({preventScroll: true});
                const start = session.view.positionOf(event), pan = $scope.panMode || event.button !== 0;
                const target = pan || session.path ? null : under(start, event.pointerType === 'touch' ? 20 : 9);
                if (target && target.piece !== $scope.chosen) choose(target.piece);
                session.gesture = {id: event.pointerId, start, last: start, pan, target, pieces: $scope.pieces, from: session.view.fromScreen(start)};
                viewport.setPointerCapture(event.pointerId);
                $scope.$evalAsync();
            });
            listen('pointermove', event => {
                const position = session.view.positionOf(event), {gesture} = session;
                if (!gesture) {
                    viewport.style.cursor = session.path || $scope.panMode ? '' : under(position, 9) ? 'move' : 'default';
                    aim(position, event.shiftKey);
                    return;
                }
                if (event.pointerId !== gesture.id) return;
                const [dx, dy] = position.map((value, axis) => value - gesture.last[axis]);
                gesture.last = position;
                gesture.moved ||= apart(position, gesture.start) > 4;
                if (gesture.pan || gesture.moved && !gesture.target) session.view.pan(dx, dy);
                else if (gesture.moved) drag(gesture, position, event.shiftKey);
            });
            listen('pointerup', event => release(event, true));
            listen('pointercancel', event => release(event, false));
            listen('lostpointercapture', event => release(event, false));
            listen('pointerleave', () => { if (!session.gesture) aim(null); });
            for (const type of ['keydown', 'keyup']) {
                window.addEventListener(type, event => {
                    if (event.key === 'Shift' && session.path && session.pointer) aim(session.pointer, type === 'keydown');
                }, {signal});
            }
        }

        // ---- Keys

        // From where the keys move the point of a channel, when no pointer has aimed it.
        const aimed = () => session.cursor || session.path[session.path.length - 1] || session.view.center;

        function arrow([right, up], fast) {
            const step = session.grid * (fast ? 10 : 1), by = [right * step, up * step];
            if (session.path) {
                session.cursor = settle(aimed().map((value, axis) => value + by[axis]));
                paint();
            } else if ($scope.chosen >= 0) {
                put(moved($scope.pieces[$scope.chosen], by), {arrows: true});
            }
        }

        $scope.wiringKey = function (event) {
            const {key, target} = event, command = event.ctrlKey || event.metaKey;
            const done = () => { event.preventDefault(); event.stopPropagation(); };
            if (!session) return;
            if (key === 'Escape') {
                done();
                if (session.gesture) release(null, false);
                else if (session.path) {
                    const {path} = session;
                    leavePath();
                    if (path.length) $scope.drawChannel();
                    else paint();
                } else $scope.closeWiring();
            } else if (key === 'Tab') {
                const controls = Array.from(panel.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), summary, .line-viewport'))
                    .filter(control => control.getClientRects().length);
                const [first, last] = [controls[0], controls[controls.length - 1]];
                if (event.shiftKey ? target === first || target.tagName === 'H2' : target === last) {
                    done();
                    (event.shiftKey ? last : first).focus();
                }
            } else if (!session.view || target.closest('input, select')) {
                return;
            } else if (command && ['z', 'y'].includes(key.toLowerCase())) {
                done();
                if (key.toLowerCase() === 'y' || event.shiftKey) $scope.redo();
                else $scope.undo();
            } else if ((key === 'Delete' || key === 'Backspace') && !session.path) {
                done();
                $scope.removePiece();
            } else if (target === viewport && arrows[key]) {
                done();
                arrow(arrows[key], event.shiftKey);
            } else if (target === viewport && session.path && (key === ' ' || key === 'Enter')) {
                done();
                if (key === 'Enter') $scope.finishChannel();
                else addPoint(settle(aimed()));
                if (session.view) paint();
            }
        };

        // ---- What is seen

        function fitView() {
            const points = $scope.pieces.flatMap(piece => Plan.outline(piece).areas.flatMap(({rings}) => rings.flat()));
            session.view.fit(points, 4, session.target && [session.target]); // In a large scene the solid to dig would be too small.
        }

        function zoom(factor, point) {
            session.view.zoom(factor, point);
            if (session.pointer) aim(session.pointer);
        }

        $scope.zoom = factor => zoom(factor);
        $scope.home = fitView;
        $scope.toggleScene = () => session.view.toggle(session.scene, $scope.options.scene);

        // What is wrong with a piece, if anything is.
        $scope.stateOf = index => {
            const floor = $scope.check?.floors?.[index];
            if (floor === undefined) return null;
            return floor === null ? 'outside' : floor < 0.01 ? 'pierces' : floor < Plan.floor ? 'thin' : null;
        };
        $scope.floorText = index => {
            const floor = $scope.check?.floors?.[index];
            return floor === undefined ? '' : text($scope.stateOf(index) || 'floor', {value: written(floor || 0), needed: written(Plan.floor)});
        };
        $scope.notices = () => {
            const {check} = $scope;
            if (!check) return [];
            return [check.broken && text('broken.' + check.broken), check.failed && text('fails'),
                check.walls.length && text('walls', {value: written(check.wall)})].filter(Boolean);
        };

        function trace(rings, line, width, fill) {
            context.beginPath();
            for (const ring of rings) {
                ring.forEach((point, index) => context[index ? 'lineTo' : 'moveTo'](...session.view.toScreen(point)));
                context.closePath();
            }
            if (fill) {
                context.fillStyle = fill;
                context.fill('evenodd');
            }
            context.strokeStyle = line;
            context.lineWidth = width;
            context.stroke();
        }

        function dot(point, radius, line, fill, width = 2) {
            context.beginPath();
            context.arc(...session.view.toScreen(point), radius, 0, 2 * Math.PI);
            context.fillStyle = fill;
            context.fill();
            context.strokeStyle = line;
            context.lineWidth = width;
            context.stroke();
        }

        function label(words, [x, y], color) {
            context.lineWidth = 3;
            context.strokeStyle = '#fff';
            context.strokeText(words, x, y);
            context.fillStyle = color;
            context.fillText(words, x, y);
        }

        function colorOf(piece, index) {
            const state = $scope.stateOf(index);
            return state === 'thin' ? colors.thin : state ? colors.wrong : colors[piece.kind][0];
        }

        function paintPiece(piece, index) {
            const {areas, pins, holes} = Plan.outline(piece), color = colorOf(piece, index);
            for (const {rings} of areas) trace(rings, color, index === $scope.chosen ? 2.5 : 1.25, colors[piece.kind][1]);
            for (const rings of holes) trace(rings, color, 1, color);
            for (const pin of pins) dot(pin, 3, color, '#fff', 1.5);
        }

        // The middle of the side, where positions are measured from, and what there is beyond each edge of the view.
        function paintAxes({width, height}) {
            const [x, y] = session.view.toScreen([0, 0]), names = Plan.around(placeOf($scope.side).move).map(side => text('side.' + side));
            context.beginPath();
            context.moveTo(0, y); context.lineTo(width, y);
            context.moveTo(x, 0); context.lineTo(x, height);
            context.strokeStyle = '#8fa9b3';
            context.lineWidth = 1;
            context.stroke();
            const beside = Math.max(20, Math.min(height - 24, y)) - 7, above = Math.max(6, Math.min(width - 70, x)) + 7;
            [['right', width - 7, beside], ['left', above, 17], ['left', 7, beside], ['left', above, height - 9]].forEach(([align, ...place], index) => {
                context.textAlign = align;
                label(names[index], place, '#4b626c');
            });
            context.textAlign = 'center';
        }

        function paint() {
            if (!session?.view) return;
            const {view, path, cursor} = session, {pieces, chosen, check} = $scope, {width, height} = view;
            context.clearRect(0, 0, width, height);
            context.font = '600 13px sans-serif';
            context.lineJoin = 'round';
            paintAxes(view);
            for (const board of [true, false]) pieces.forEach((piece, index) => { if (isBoard(piece) === board) paintPiece(piece, index); });
            pieces.forEach((piece, index) => { if (isBoard(piece)) label($scope.nameOf(index), view.toScreen(piece.at), colorOf(piece, index)); });
            for (const rings of check?.walls || []) trace(rings, colors.thin, 1.5, '#ffd84d');
            for (const point of check?.failed || []) dot(point, 11, colors.wrong, 'rgba(179, 38, 30, .15)', 3);
            const points = isBoard(pieces[chosen]) ? [] : pieces[chosen]?.points || [];
            points.forEach((point, index) => {
                if (index && apart(points[index - 1], point) * view.scale > 36) dot(middleOf(points[index - 1], point), 4, colors.channel[0], '#ffe3cf', 1.5);
            });
            points.forEach((point, index) => {
                dot(point, 6, colors.channel[0], '#fff');
                if (pieces[chosen].through[index ? 1 : 0] && (!index || index === points.length - 1)) dot(point, 2, colors.channel[0], colors.channel[0]);
            });

            if (!path) return;
            const last = path[path.length - 1], way = cursor && !(last && apart(last, cursor) < 1e-3) ? [...path, cursor] : path;
            if (way.length) trace(Plan.outline(channelAlong(way)).areas[0].rings, colors.channel[0], 2, colors.channel[1]);
            path.forEach(point => dot(point, 5, colors.channel[0], '#fff'));
            if (way.length > 1 && way !== path) {
                const [right, up] = view.toScreen(cursor);
                label(written(apart(last, cursor)) + ' mm', [right, up - 16], colors.channel[0]);
            }
        }

        // ---- The solid is tried: what is left of it, and whether the union will work

        // On a solid with very many triangles the page stops for a moment: it waits for a longer pause in the drawing.
        function look() {
            session.drawn = (session.drawn || 0) + 1;
            $scope.checking = true;
            $timeout.cancel(session.timer);
            session.timer = $timeout(examine, Math.max(250, 2 * (session.cost || 0)));
        }

        // One at a time: if the drawing changes meanwhile, it starts again from the new one.
        function examine() {
            const active = session;
            $timeout.cancel(active.timer);
            active.examining ||= (async () => {
                await null; // Without a pause it could end before its promise is kept here.
                try {
                    while (active === session && active.examined !== active.drawn) {
                        const {drawn} = active, began = performance.now(), result = $scope.pieces.length ? await tryUnion(active) : null;
                        if (active !== session) return;
                        active.cost = performance.now() - began;
                        if (drawn !== active.drawn) continue;
                        active.examined = drawn;
                        $scope.check = result;
                    }
                    if (active === session) $scope.checking = false;
                    paint();
                } finally {
                    active.examining = null;
                    $scope.$evalAsync();
                }
            })();
            return active.examining;
        }

        async function tryUnion(active) {
            const {side, pieces} = $scope, {move, solid, others} = placeOf(side), plan = {pieces, reach: reachOf(side)}, {drawn, base} = active;
            const nozzle = localStorageService.get('printer')?.nozzle, wall = 2 * (nozzle > 0 ? nozzle : 0.4); // Two lines of plastic.
            const check = {hole: null, wiring: null, floors: null, walls: [], wall, failed: null, broken: null}, {manifold} = main.getBooleanEngine().backends;
            const number = value => { const [over, under = 1] = String(value).split('/'); return over / under; };
            try {
                for (let attempt = 0; attempt < attempts && active === session && drawn === active.drawn; attempt++) {
                    const {floors, walls, ...made} = await Plan.join(manifold, plan, {move, solid, others, wall}, attempt);
                    Object.assign(check, made, attempt ? null : {floors, walls}); // What is left of the solid is told from the plan as it was drawn.
                    if (!base) break;
                    const tool = new THREE.Mesh(check.hole, new THREE.MeshBasicMaterial());
                    tool.userData.wiring = check.wiring;
                    tool.hole = true;
                    tool.applyMatrix(move);
                    tool.updateMatrixWorld(true);
                    try {
                        // A chosen solid lies in the group of the selection: it is tried where it is in the scene.
                        (await manifold.run('subtract', base, tool, {useWorldMatrix: true, inspectInput: true, autoRepair: true})).geometry.dispose();
                        check.failed = check.broken = null;
                        break;
                    } catch (error) {
                        const {witnesses = [], inputOutcome} = error.details || {}, back = new THREE.Matrix4().getInverse(move);
                        // A solid that crosses itself or is not closed.
                        const solid = inputOutcome === 'DEFINITE_INVALID' || ['BOOLEAN_INPUT_NON_MANIFOLD', 'MANIFOLD_WORKER_ERROR'].includes(error.code);
                        check.broken = solid ? 'solid' : witnesses.length ? null : 'calculation';
                        check.failed = check.broken ? null : witnesses.map(({points: [point]}) => new THREE.Vector3(...point.map(number)).applyMatrix4(back)).map(({x, z}) => [x, -z]);
                        // Only a shape can come out better at another attempt. A slow computer would try four times, half a minute each.
                        if (solid || error.code !== 'BOOLEAN_RESULT_INVALID') break;
                    }
                }
            } catch (error) {
                console.warn('Hi-Storia', error);
                check.broken = 'calculation';
            }
            return check;
        }

        // ---- Opening, inserting and closing

        function start(active) {
            if (session !== active) return;
            const {mesh, base, grid} = active, frame = {u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, 0, -1)};
            let view;
            try {
                view = active.view = new THREE.PlanView(viewport, {frame, signs: [1, 1], step: grid, paint});
            } catch (error) {
                $scope.previewUnavailable = true;
                return;
            }
            view.place(placeOf($scope.side).move);
            active.scene = view.addSolids(main.sceneObjects.filter(object => object !== mesh && object !== base && !main.isModifier(object)), 0.25);
            if (base) {
                const outline = main.outlines[base.name]; // A rounded solid has none.
                active.target = view.addSolids([base], 0.7);
                if (outline) view.addEdges(active.target, outline);
            }
            const resize = () => { if (view.resize()) fitView(); };
            resize();
            active.observer = new ResizeObserver(resize);
            active.observer.observe(viewport);
            bindViewport();
            if ($scope.pieces.length) look();
        }

        $scope.$on('openWiring', (event, mesh, opener) => {
            const base = findBase(mesh), recipe = mesh && Plan.read(mesh.userData.wiring), place = recipe && Plan.place(recipe, mesh.geometry);
            if (mesh && !place?.matches) return;
            if (!mesh && !base) {
                $('[data-remodal-id=wiring-modal]').remodal().open();
                return;
            }
            const grid = main.gridStep > 0 ? main.gridStep : 1;
            const active = session = {
                mesh, geometry: mesh?.geometry, place: place?.move, opener, base, grid, places: {}, step: 0, path: null, reach: recipe?.reach, events: new AbortController(),
                animating: main.animationframe !== undefined, orbitEnabled: main.orbit?.enabled
            };
            let side = 'top';
            if (mesh) {
                mesh.updateWorldMatrix(true, false);
                const move = mesh.matrixWorld.clone().multiply(place.move);
                side = Plan.sideOf(move);
                active.places[side] = seenFrom(move, active);
            }
            const pieces = recipe?.pieces || [];
            active.steps = [JSON.stringify({side, pieces})];
            Object.assign($scope, {
                side, pieces, picked: {side}, chosen: -1, form: null, problem: null, check: null, checking: false, drawing: false, panMode: false, waiting: false, applyError: false,
                previewUnavailable: false, editing: !!mesh, fixedSide: !base, options: {scene: true, snap: true, orthogonal: false}
            });
            main.showWiringPanelFlag = true;
            main.disableRender = true;
            main.stopAnimation();
            main.orbit?.disable();
            $timeout(() => {
                start(active);
                if (session === active) panel.querySelector('h2').focus();
            });
        });

        // The hole goes where it was drawn, with its own centre in the middle of it.
        function dig({hole, wiring}) {
            const {mesh} = session, {move} = placeOf($scope.side);
            if (!mesh) main.flushSelectionGroup();
            const target = mesh || new THREE.Mesh(hole, new THREE.MeshLambertMaterial({
                color: 0xcccccc, transparent: true, opacity: 0.4, flatShading: true, side: THREE.FrontSide,
                polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 // Its opening is level with the solid, and is drawn over it.
            }));
            target.updateWorldMatrix(true, false);
            hole.applyMatrix(new THREE.Matrix4().getInverse(target.matrixWorld).multiply(move));
            hole.computeBoundingBox();
            const centre = hole.boundingBox.getCenter(new THREE.Vector3()), before = target.position.clone();
            hole.translate(-centre.x, -centre.y, -centre.z);
            target.localToWorld(centre);
            target.position.copy(target.parent ? target.parent.worldToLocal(centre) : centre);
            target.updateMatrixWorld(true);
            if (mesh) {
                const {name, booled} = mesh.geometry;
                Object.assign(hole, {name, booled, hole: mesh.geometry.hole});
                try {
                    main.replaceDrawingGeometry(mesh, hole, {...mesh.userData, wiring});
                } catch (error) {
                    target.position.copy(before);
                    target.updateMatrixWorld(true);
                    throw error;
                }
                $scope.$root.$broadcast('wiringSourceChanged', mesh);
                return;
            }
            target.originalHex = new THREE.Color(0x16a085);
            target.hole = true;
            target.castShadow = true;
            target.userData.wiring = wiring;
            main.addObject(target);
            main.selectedObjects.push(target);
            main.selectObjects();
            main.initHistory(undefined, undefined, {commitImmediately: true});
            toastr.info(text('inserted')); // Nothing is dug yet.
        }

        $scope.full = () => $scope.pieces.length >= Plan.limits.pieces;
        $scope.canInsert = () => !!session?.view && !$scope.waiting && ($scope.pieces.length > 0 || $scope.pathLength() > 1);
        $scope.insertWiring = async function () {
            if (!$scope.canInsert()) return;
            const active = session, {mesh, geometry, place} = active;
            if (active.path) $scope.finishChannel();
            Object.assign($scope, {waiting: true, applyError: false});
            await examine();
            if (session !== active) return;
            $scope.waiting = false;
            const {check} = $scope;
            // The same drawing can make another hole: its solid may be thicker now, or the union may work only with the pieces a little aside.
            if (mesh && !changed() && (!active.base || !check?.hole || check.failed || check.broken || Plan.isSame(check.hole, geometry, place))) {
                $scope.closeWiring(true);
            } else if (check?.hole) {
                try {
                    if (mesh && !(main.canEditWiring(mesh) && mesh.geometry === geometry)) throw new Error('The solid has changed');
                    dig(check);
                    $scope.closeWiring(true);
                } catch (error) {
                    console.warn('Hi-Storia', error);
                    $scope.applyError = true;
                }
            }
            $scope.$applyAsync();
        };

        $scope.closeWiring = function (sure) {
            if (!session || !sure && changed() && !confirm(ScholastiCADI18n.t('object.editUnsavedConfirm'))) return;
            const previous = session;
            session = null;
            $timeout.cancel(previous.timer);
            previous.events.abort();
            previous.observer?.disconnect();
            previous.view?.dispose();
            main.showWiringPanelFlag = false;
            main.disableRender = false;
            if (previous.orbitEnabled) main.orbit?.enable();
            if (previous.animating) main.startAnimation();
            else main.render();
            $timeout(() => {
                const opener = [previous.opener, ...document.querySelectorAll(previous.mesh ? '[data-edit-wiring]' : '[data-open-wiring]')]
                    .find(button => button?.isConnected && button.getClientRects().length);
                opener?.focus({preventScroll: true});
            });
        };
        $scope.$on('$destroy', () => $scope.closeWiring(true));
    });

    // In Proprietà: what the hole holds, and whether its drawing can be opened again.
    sugarcadApp.directive('wiringSettings', () => ({scope: true, link(scope) {
        scope.$watch(() => scope.actualObject?.geometry, geometry => {
            const own = scope.actualObject?.userData?.wiring, recipe = own && Plan.read(own);
            const count = kind => recipe.pieces.filter(piece => piece.kind === kind).length;
            scope.wiring = !own ? null : !recipe ? {problem: 'unreadable'} : {
                problem: Plan.place(recipe, geometry).matches ? null : 'changed', boards: count('board'), channels: count('channel')
            };
        });
    }}));
})();
