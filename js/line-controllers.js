sugarcadApp.controller('lineGeometryController', function ($scope, $element, $timeout) {
    'use strict';

    const main = $scope.$parent;
    const Geometry = THREE.LineSolidGeometry;
    const panel = $element[0];
    const viewport = panel.querySelector('.line-viewport');
    const context = viewport.querySelector('canvas').getContext('2d');
    const accent = '#a04712';
    const axisColors = {X: '#39724a', Y: '#975521', Z: '#26717d'};
    // Match the top, front and right faces of the main ViewCube.
    const screenSigns = {XY: [1, -1], XZ: [1, 1], YZ: [-1, 1]};
    let session;

    $scope.minimum = Geometry.minimum;
    $scope.planes = Object.keys(Geometry.planes);
    $scope.normals = Geometry.planes;

    const toScreen = point => session.view.toScreen(point);

    function eligiblePoints() {
        const draft = $scope.draft;
        const {gesture, cursor} = session;
        const points = {a: draft.a, b: draft.b};
        if (gesture?.moving) points[gesture.endpoint] = cursor;
        else if (draft.a && !draft.b) points.b = cursor;
        return points;
    }

    function stroke(points, color, width, dash = []) {
        context.beginPath();
        context.moveTo(...points[0]);
        points.slice(1).forEach(point => context.lineTo(...point));
        context.strokeStyle = color;
        context.lineWidth = width;
        context.setLineDash(dash);
        context.stroke();
        context.setLineDash([]);
    }

    function marker(position, label, hollow) {
        context.beginPath();
        context.arc(...position, 5, 0, Math.PI * 2);
        context.fillStyle = hollow ? '#fff' : accent;
        context.fill();
        context.strokeStyle = accent;
        context.lineWidth = 2;
        context.stroke();
        context.lineWidth = 3;
        context.strokeStyle = '#fff';
        context.strokeText(label, position[0] + 9, position[1] - 8);
        context.fillStyle = accent;
        context.fillText(label, position[0] + 9, position[1] - 8);
    }

    function paintDraft() {
        const {width, height} = session.view;
        const draft = $scope.draft;
        const {a, b} = eligiblePoints();
        const length = Geometry.lengthOf(a, b);
        const valid = Geometry.validDimensions(draft);
        $scope.length = length;
        $scope.points = {a, b};
        $scope.canInsert = !!(!session.gesture && draft.b && valid && length >= Geometry.minimum);
        context.clearRect(0, 0, width, height);
        context.font = '600 13px sans-serif';
        const [originX, originY] = toScreen([0, 0]);
        const [horizontal, vertical] = draft.plane;
        const [uSign, vSign] = screenSigns[draft.plane];
        if (originY >= 0 && originY <= height) stroke([[0, originY], [width, originY]], axisColors[horizontal], 1);
        if (originX >= 0 && originX <= width) stroke([[originX, height], [originX, 0]], axisColors[vertical], 1);
        context.fillStyle = axisColors[horizontal];
        context.fillText((uSign > 0 ? '→ +' : '← +') + horizontal, width - 50, height - 12);
        context.fillStyle = axisColors[vertical];
        context.fillText((vSign > 0 ? '↑ +' : '↓ +') + vertical, width - 50, height - 31);
        if (!a) {
            if (session.cursor) marker(toScreen(session.cursor), 'A', true);
            return;
        }
        const start = toScreen(a);
        if (length >= Geometry.minimum) {
            const end = toScreen(b);
            if (valid) {
                const half = draft.width / (2 * length);
                const du = (b[1] - a[1]) * half;
                const dv = (a[0] - b[0]) * half;
                const polygon = [
                    [a[0] + du, a[1] + dv], [b[0] + du, b[1] + dv],
                    [b[0] - du, b[1] - dv], [a[0] - du, a[1] - dv]
                ].map(toScreen);
                context.beginPath();
                polygon.forEach(point => context.lineTo(...point));
                context.closePath();
                context.fillStyle = 'rgba(230, 126, 34, 0.30)';
                context.fill();
                stroke([...polygon, polygon[0]], accent, 1.5);
            }
            stroke([start, end], accent, 1.5, [5, 4]);
            marker(end, 'B', !draft.b);
        }
        marker(start, 'A', false);
    }

    function setCursor(position, shift) {
        const {gesture} = session;
        session.pointer = position;
        session.shift = shift;
        const draft = $scope.draft;
        const anchor = gesture?.endpoint === 'a' ? draft.b : draft.a;
        session.cursor = position && !$scope.panMode
            ? Geometry.constrain(session.view.fromScreen(position), anchor, $scope.options.snap ? session.step : 0,
                $scope.options.orthogonal || shift)
            : null;
        paintDraft();
        $scope.$evalAsync();
    }

    function fitView() {
        const {a, b, width} = $scope.draft;
        session.view.fit([a, b].filter(Boolean), Number.isFinite(width) ? width / 2 : 0);
    }

    function zoom(factor, point) {
        if (!session?.view) return;
        session.view.zoom(factor, point);
        setCursor(session.pointer, session.shift);
    }

    function bindViewport() {
        const {signal} = session.events;
        function listen(type, handler, options) {
            viewport.addEventListener(type, handler, {signal, ...options});
        }
        listen('contextmenu', event => event.preventDefault());
        listen('wheel', event => {
            event.preventDefault();
            if (!session.gesture) zoom(Math.exp(-Math.sign(event.deltaY) * 0.16), session.view.positionOf(event));
        }, {passive: false});
        listen('pointerdown', event => {
            if (session.gesture || event.button > 2) return;
            viewport.focus({preventScroll: true});
            const start = session.view.positionOf(event);
            const isPan = $scope.panMode || event.button !== 0;
            const draft = $scope.draft;
            const endpoint = !isPan && draft.b && ['a', 'b'].find(key => {
                const [x, y] = toScreen(draft[key]);
                return Math.hypot(start[0] - x, start[1] - y) <= 12;
            });
            session.gesture = {id: event.pointerId, start, last: start, isPan, endpoint, moved: false};
            viewport.setPointerCapture(event.pointerId);
            setCursor(isPan ? null : start, event.shiftKey);
        });
        listen('pointermove', event => {
            const position = session.view.positionOf(event);
            const gesture = session.gesture;
            if (gesture) {
                if (event.pointerId !== gesture.id) return;
                const [dx, dy] = position.map((value, i) => value - gesture.last[i]);
                gesture.last = position;
                gesture.moved ||= Math.hypot(position[0] - gesture.start[0], position[1] - gesture.start[1]) > 4;
                if (gesture.isPan) {
                    session.view.pan(dx, dy);
                    return;
                }
                gesture.moving = gesture.moved && !!gesture.endpoint;
            }
            setCursor(position, event.shiftKey);
        });
        function finishPointer(event, commit) {
            const {gesture} = session;
            if (!gesture || event.pointerId !== gesture.id) return;
            const position = session.view.positionOf(event);
            gesture.moved ||= Math.hypot(position[0] - gesture.start[0], position[1] - gesture.start[1]) > 4;
            gesture.moving = gesture.moved && !!gesture.endpoint;
            const inside = position[0] >= 0 && position[1] >= 0 && position[0] <= session.view.width && position[1] <= session.view.height;
            const draft = $scope.draft;
            if (commit && !gesture.isPan && (inside || gesture.moving)) {
                setCursor(position, event.shiftKey);
                if (gesture.moving && Geometry.lengthOf(session.cursor, draft[gesture.endpoint === 'a' ? 'b' : 'a']) >= Geometry.minimum) {
                    draft[gesture.endpoint] = session.cursor;
                } else if (!gesture.moved && !draft.a) {
                    draft.a = session.cursor;
                } else if (!gesture.moved && !draft.b && Geometry.lengthOf(draft.a, session.cursor) >= Geometry.minimum) {
                    draft.b = session.cursor;
                }
            }
            session.gesture = null;
            setCursor(inside && !gesture.isPan ? position : null, event.shiftKey);
        }
        listen('pointerup', event => finishPointer(event, true));
        listen('pointercancel', event => finishPointer(event, false));
        listen('lostpointercapture', event => finishPointer(event, false));
        listen('pointerleave', () => { if (!session.gesture) setCursor(null, false); });
        for (const [type, pressed] of [['keydown', true], ['keyup', false]]) {
            window.addEventListener(type, event => {
                if (event.key === 'Shift' && session.pointer) setCursor(session.pointer, pressed);
            }, {signal});
        }
        window.addEventListener('blur', () => setCursor(null, false), {signal});
    }

    function start(active) {
        if (session !== active) return;
        const {mesh, geometry, step} = active, {plane} = $scope.draft;
        let view;
        try {
            view = new THREE.PlanView(viewport, {frame: Geometry.basis(plane), signs: screenSigns[plane], step, paint: paintDraft});
        } catch (error) {
            $scope.previewUnavailable = true;
            return;
        }
        active.view = view;
        if (mesh) {
            // Express the reference scene in the original construction coordinates.
            mesh.updateWorldMatrix(true, false);
            const offset = new THREE.Matrix4().makeTranslation(...geometry.linePivot.map(value => -value));
            view.place(mesh.matrixWorld.clone().multiply(new THREE.Matrix4().fromArray(geometry.lineFrame)).multiply(offset));
        }
        active.scene = view.addSolids(main.sceneObjects.filter(object => object.name !== mesh?.name && !main.isModifier(object)), 0.39);
        const resize = () => { if (view.resize()) fitView(); };
        resize();
        active.observer = new ResizeObserver(resize);
        active.observer.observe(viewport);
        bindViewport();
    }

    $scope.$on('openLine', (event, mesh, opener) => {
        const recipe = mesh?.geometry.parameters;
        $scope.draft = recipe ? angular.copy(recipe) : {version: 1, plane: 'XY', elevation: 0, width: 4, height: 3, a: null, b: null};
        $scope.options = {scene: true, snap: true, orthogonal: false};
        $scope.panMode = false;
        $scope.editing = !!mesh;
        $scope.previewUnavailable = false;
        $scope.applyError = false;
        $scope.canInsert = false;
        $scope.length = Geometry.lengthOf($scope.draft.a, $scope.draft.b);
        $scope.points = {a: $scope.draft.a, b: $scope.draft.b};
        const active = session = {
            mesh, opener, geometry: mesh?.geometry,
            step: main.gridStep > 0 ? main.gridStep : 1,
            events: new AbortController(),
            animating: main.animationframe !== undefined, orbitEnabled: main.orbit?.enabled
        };
        main.showLinePanelFlag = true;
        main.disableRender = true;
        main.stopAnimation();
        main.orbit?.disable();
        $timeout(() => {
            start(active);
            if (session === active) panel.querySelector('h2').focus();
        });
    });

    $scope.changePlane = function () {
        if (!session?.view) return;
        const {plane} = $scope.draft;
        Object.assign(session.view, {frame: Geometry.basis(plane), signs: screenSigns[plane]});
        session.cursor = session.pointer = null;
        fitView();
    };
    $scope.refreshLine = function () {
        if (session?.view) setCursor(session.pointer, session.shift);
    };
    $scope.toggleScene = function () {
        session?.view?.toggle(session.scene, $scope.options.scene);
    };
    $scope.homeLine = function () {
        if (!session?.view) return;
        session.cursor = session.pointer = null;
        fitView();
    };
    $scope.zoomLine = zoom;
    $scope.resetLine = function () {
        if (!session?.view) return;
        $scope.draft.a = $scope.draft.b = null;
        session.cursor = session.pointer = null;
        $scope.applyError = false;
        paintDraft();
    };

    $scope.closeLine = function () {
        if (!session) return;
        const previous = session;
        session = null;
        previous.events.abort();
        previous.observer?.disconnect();
        previous.view?.dispose();
        main.showLinePanelFlag = false;
        main.disableRender = false;
        if (previous.orbitEnabled) main.orbit?.enable();
        if (previous.animating) main.startAnimation();
        else main.render();
        $timeout(() => {
            const opener = previous.opener?.isConnected && previous.opener.getClientRects().length
                ? previous.opener : document.querySelector(previous.mesh ? '[data-edit-line]' : '[data-open-line]');
            if (opener?.getClientRects().length) opener.focus();
            else document.querySelector('#sidebar [data-open-line]')?.focus({preventScroll: true});
        });
    };

    $scope.confirmLine = function () {
        if (!$scope.canInsert || !session) return;
        const {mesh, geometry} = session;
        if (mesh && (mesh.geometry !== geometry || !main.canEditLine(mesh))) {
            $scope.applyError = true;
            return;
        }
        if (mesh && angular.equals(geometry.parameters, $scope.draft)) {
            $scope.closeLine();
            return;
        }
        const wasDirty = main.notSaved;
        let next, inserted;
        try {
            next = new Geometry($scope.draft, geometry?.linePivot);
            if (mesh) {
                next.applyLineFrame(geometry.lineFrame);
                next.name = geometry.name;
                next.hole = geometry.hole;
                next.booled = geometry.booled;
                next.computeFlatVertexNormals();
                main.replaceDrawingGeometry(mesh, next);
            } else {
                const material = new THREE.MeshLambertMaterial({color: 0xe67e22, flatShading: true});
                inserted = new THREE.Mesh(next, material);
                inserted.position.fromArray(next.linePivot);
                inserted.castShadow = true;
                main.addObject(inserted);
                main.initHistory(undefined, undefined, {commitImmediately: true});
            }
        } catch(error) {
            console.warn('Linea', error);
            if (inserted && main.sceneObjects.includes(inserted)) {
                main.deleteObject(inserted);
                main.notSaved = wasDirty;
            } else {
                inserted?.material.dispose();
                if (next && mesh?.geometry !== next) next.dispose();
            }
            $scope.applyError = true;
            return;
        }
        $scope.closeLine();
    };

    $scope.lineKey = function (event) {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            $scope.closeLine();
        } else if (event.key === 'Tab') {
            const controls = Array.from(panel.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)'));
            const first = controls[0];
            const last = controls.at(-1);
            if (event.shiftKey ? event.target === first || event.target.tagName === 'H2' : event.target === last) {
                event.preventDefault();
                (event.shiftKey ? last : first).focus();
            }
        }
    };
    $scope.$on('$destroy', $scope.closeLine);
});
