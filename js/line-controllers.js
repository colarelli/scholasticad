sugarcadApp.controller('lineGeometryController', function ($scope, $element, $timeout) {
    'use strict';

    const main = $scope.$parent;
    const Geometry = THREE.LineSolidGeometry;
    const panel = $element[0];
    const viewport = panel.querySelector('.line-viewport');
    const draftCanvas = viewport.querySelector('canvas');
    const context = draftCanvas.getContext('2d');
    const projectionHost = viewport.querySelector('.line-projection');
    const accent = '#a04712';
    const axisColors = {X: '#39724a', Y: '#975521', Z: '#26717d'};
    // Match the top, front and right faces of the main ViewCube.
    const screenSigns = {XY: [1, -1], XZ: [1, 1], YZ: [-1, 1]};
    const viewDistance = 400000;
    let session;

    $scope.minimum = Geometry.minimum;
    $scope.planes = Object.keys(Geometry.planes);
    $scope.normals = Geometry.planes;

    function toScreen(point) {
        const {center, scale, width, height} = session;
        const [u, v] = screenSigns[$scope.draft.plane];
        return [width / 2 + (point[0] - center[0]) * scale * u, height / 2 - (point[1] - center[1]) * scale * v];
    }

    function fromScreen(point) {
        const {center, scale, width, height} = session;
        const [u, v] = screenSigns[$scope.draft.plane];
        return [center[0] + (point[0] - width / 2) / scale * u, center[1] - (point[1] - height / 2) / scale * v];
    }

    function pointerPosition(event) {
        const bounds = viewport.getBoundingClientRect();
        return [event.clientX - bounds.left - viewport.clientLeft, event.clientY - bounds.top - viewport.clientTop];
    }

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
        const {width, height} = session;
        const draft = $scope.draft;
        const {a, b} = eligiblePoints();
        const length = Geometry.lengthOf(a, b);
        const valid = Geometry.validDimensions(draft);
        $scope.length = length;
        $scope.points = {a, b};
        $scope.canInsert = !!(session.renderer && !session.gesture && draft.b && valid && length >= Geometry.minimum);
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

    function renderView() {
        if (!session?.renderer) return;
        const {frame, camera, scale, width, height, center, renderer, scene, pixelRatio} = session;
        const [originX, originY] = toScreen([0, 0]);
        const minor = session.step * scale;
        let major = minor * 10;
        while (major < 18) major *= 10;
        viewport.style.setProperty('--line-major', major + 'px');
        viewport.style.setProperty('--line-minor', minor + 'px');
        viewport.style.setProperty('--line-grid-position', originX + 'px ' + originY + 'px');
        viewport.classList.toggle('line-grid-detailed', minor >= 5);

        const focus = frame.u.clone().multiplyScalar(center[0]).addScaledVector(frame.v, center[1]);
        const [uSign, vSign] = screenSigns[$scope.draft.plane];
        camera.position.copy(focus).addScaledVector(frame.u.clone().cross(frame.v), viewDistance * uSign * vSign);
        camera.up.copy(frame.v).multiplyScalar(vSign);
        camera.lookAt(focus);
        camera.left = -width / (2 * scale);
        camera.right = -camera.left;
        camera.top = height / (2 * scale);
        camera.bottom = -camera.top;
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        paintDraft();
    }

    function setCursor(position, shift) {
        const {gesture} = session;
        session.pointer = position;
        session.shift = shift;
        const draft = $scope.draft;
        const anchor = gesture?.endpoint === 'a' ? draft.b : draft.a;
        session.cursor = position && !$scope.panMode
            ? Geometry.constrain(fromScreen(position), anchor, $scope.options.snap ? session.step : 0,
                $scope.options.orthogonal || shift)
            : null;
        paintDraft();
        $scope.$evalAsync();
    }

    function fitView() {
        const {width, height, frame, references} = session;
        const {a, b, width: thickness} = $scope.draft;
        const bounds = new THREE.Box2();
        if ($scope.options.scene) {
            for (const reference of references.references) {
                const box = new THREE.Box3().setFromObject(reference);
                if (box.isEmpty()) continue;
                const u = [box.min.dot(frame.u), box.max.dot(frame.u)];
                const v = [box.min.dot(frame.v), box.max.dot(frame.v)];
                bounds.expandByPoint(new THREE.Vector2(Math.min(...u), Math.min(...v)));
                bounds.expandByPoint(new THREE.Vector2(Math.max(...u), Math.max(...v)));
            }
        }
        const padding = Number.isFinite(thickness) ? thickness / 2 : 0;
        for (const point of [a, b].filter(Boolean)) {
            bounds.expandByPoint(new THREE.Vector2(point[0] - padding, point[1] - padding));
            bounds.expandByPoint(new THREE.Vector2(point[0] + padding, point[1] + padding));
        }
        const center = bounds.getCenter(new THREE.Vector2());
        const size = bounds.getSize(new THREE.Vector2());
        session.center = center.toArray();
        session.scale = Math.min(width / Math.max(80, size.x + 24), height / Math.max(58, size.y + 24), 64);
        renderView();
    }

    function resize() {
        const {clientWidth: width, clientHeight: height} = viewport;
        if (!width || !height || !session.renderer) return;
        const first = !session.width;
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        Object.assign(session, {width, height, pixelRatio});
        draftCanvas.width = width * pixelRatio;
        draftCanvas.height = height * pixelRatio;
        session.renderer.setPixelRatio(pixelRatio);
        session.renderer.setSize(width, height, false);
        if (first) fitView();
        else renderView();
    }

    function zoom(factor, point) {
        if (!session?.renderer) return;
        const before = point && fromScreen(point);
        session.scale = Math.max(0.02, Math.min(256, session.scale * factor));
        if (point) {
            const after = fromScreen(point);
            session.center = session.center.map((value, i) => value + before[i] - after[i]);
        }
        renderView();
        setCursor(session.pointer, session.shift);
    }

    function pan(dx, dy) {
        const [u, v] = screenSigns[$scope.draft.plane];
        session.center[0] -= dx / session.scale * u;
        session.center[1] += dy / session.scale * v;
        renderView();
    }

    function bindViewport() {
        const {signal} = session.events;
        function listen(type, handler, options) {
            viewport.addEventListener(type, handler, {signal, ...options});
        }
        listen('contextmenu', event => event.preventDefault());
        listen('wheel', event => {
            event.preventDefault();
            if (!session.gesture) zoom(Math.exp(-Math.sign(event.deltaY) * 0.16), pointerPosition(event));
        }, {passive: false});
        listen('pointerdown', event => {
            if (session.gesture || event.button > 2) return;
            viewport.focus({preventScroll: true});
            const start = pointerPosition(event);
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
            const position = pointerPosition(event);
            const gesture = session.gesture;
            if (gesture) {
                if (event.pointerId !== gesture.id) return;
                const [dx, dy] = position.map((value, i) => value - gesture.last[i]);
                gesture.last = position;
                gesture.moved ||= Math.hypot(position[0] - gesture.start[0], position[1] - gesture.start[1]) > 4;
                if (gesture.isPan) {
                    pan(dx, dy);
                    return;
                }
                gesture.moving = gesture.moved && !!gesture.endpoint;
            }
            setCursor(position, event.shiftKey);
        });
        function finishPointer(event, commit) {
            const {gesture} = session;
            if (!gesture || event.pointerId !== gesture.id) return;
            const position = pointerPosition(event);
            gesture.moved ||= Math.hypot(position[0] - gesture.start[0], position[1] - gesture.start[1]) > 4;
            gesture.moving = gesture.moved && !!gesture.endpoint;
            const inside = position[0] >= 0 && position[1] >= 0 && position[0] <= session.width && position[1] <= session.height;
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
        try {
            active.renderer = new THREE.WebGLRenderer({alpha: true, antialias: true});
        } catch (error) {
            $scope.previewUnavailable = true;
            return;
        }
        projectionHost.append(active.renderer.domElement);
        active.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2 * viewDistance);
        active.scene = new THREE.Scene();
        active.scene.add(new THREE.AmbientLight(0xffffff, 1));
        const referenceGroup = new THREE.Group();
        active.scene.add(referenceGroup);
        if (active.mesh) {
            // Express the reference scene in the original construction coordinates.
            const {mesh, geometry} = active;
            mesh.updateWorldMatrix(true, false);
            const offset = new THREE.Matrix4().makeTranslation(...geometry.linePivot.map(value => -value));
            const sourceToWorld = mesh.matrixWorld.clone().multiply(new THREE.Matrix4().fromArray(geometry.lineFrame))
                .multiply(offset);
            referenceGroup.matrix.getInverse(sourceToWorld);
            referenceGroup.matrixAutoUpdate = false;
        }
        active.references = new SceneReferencePreview({
            getScene: () => referenceGroup,
            getSceneObjects: () => main.sceneObjects,
            getSourceName: () => active.mesh?.name,
            isModifier: object => main.isModifier(object),
            solidOpacity: 0.39
        });
        active.references.show();
        referenceGroup.updateMatrixWorld(true);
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
            frame: Geometry.basis($scope.draft.plane), events: new AbortController(),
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
        if (!session?.renderer) return;
        session.frame = Geometry.basis($scope.draft.plane);
        session.cursor = session.pointer = null;
        fitView();
    };
    $scope.refreshLine = function () {
        if (session?.renderer) setCursor(session.pointer, session.shift);
    };
    $scope.toggleScene = function () {
        if (!session?.references) return;
        if ($scope.options.scene) session.references.show();
        else session.references.hide();
        renderView();
    };
    $scope.homeLine = function () {
        if (!session?.renderer) return;
        session.cursor = session.pointer = null;
        fitView();
    };
    $scope.zoomLine = zoom;
    $scope.resetLine = function () {
        if (!session?.renderer) return;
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
        previous.references?.dispose();
        previous.renderer?.dispose();
        previous.renderer?.forceContextLoss();
        projectionHost.replaceChildren();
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
