// The browser clamps the native value against the previous bounds during typing.
// Reapply the draft after Angular updates either end of the slider.
sugarcadApp.directive('archDraftRange', function () {
    return {restrict: 'A', require: 'ngModel', link(scope, element, attrs, model) {
        // A newly mounted range initially uses the browser's default step of 1.
        for (const attr of ['min', 'max', 'step']) attrs.$observe(attr, () => model.$render());
    }};
});

sugarcadApp.controller('archGeometryController', function ($scope, $rootScope, $element, $timeout, $http) {
    'use strict';

    const main = $scope.$parent;
    const arch = ScholastiCADArches;
    const drawing = ScholastiCADArchDrawing;
    const numeric = ScholastiCADLessonDimensionDraft;
    const panel = $element[0];
    const canvasHost = panel.querySelector('.arch-preview-3d');
    let session, preview, observer, previewMesh, model, sceneContext, backgrounds, outlineMaterial, previewParts, previewReference;
    const seeds = {};
    let riseDrafts;
    const color = 0x5ca7b7;

    function format(value, digits = 2) {
        return new Intl.NumberFormat(ScholastiCADI18n.getLocale(), {
            maximumFractionDigits: digits, useGrouping: false
        }).format(value);
    }

    function seed(field, value) {
        const text = value === null ? '' : format(value, 4);
        $scope.inputs[field] = text;
        $scope.sliders[field] = value;
        seeds[field] = {text, value};
    }

    function number(field) {
        const text = $scope.inputs[field];
        if (field === 'junction') {
            return numeric.evaluate(text, null, numeric.parse,
                value => numeric.length(value, 10, 85));
        }
        if (seeds[field]?.text === text && seeds[field].value !== null) {
            return {state: 'ready', value: seeds[field].value};
        }
        return numeric.evaluate(text, null, numeric.parse, value => field === 'count'
            ? {state: Number.isInteger(value) && value >= 3 && value <= 25 ? 'ready' : 'domain'}
            : numeric.length(value, arch.limits.min, arch.limits.max));
    }

    const fields = ['span', 'rise', 'thickness', 'depth', 'leg', 'count', 'junction'];
    $scope.fields = fields;
    $scope.showArchField = field => (field !== 'rise' || $scope.family !== 'round') &&
        (field !== 'junction' || !!arch.polycentric[$scope.family]) &&
        (field !== 'thickness' || $scope.generationMode !== 'opening') &&
        (field !== 'leg' || $scope.generationMode === 'opening') &&
        (field !== 'count' || ($scope.generationMode === 'sectors' && !$scope.editingSector));
    $scope.slideArch = function (field) {
        seed(field, $scope.sliders[field]);
        $scope.refresh(sliderPointer !== null, field);
    };
    const front = panel.querySelector('.arch-front');
    const controlContent = panel.querySelector('.arch-control-content');
    const baseWidth = 440, baseHeight = 300;
    let frontView, frontDrag;
    function showFrontView() {
        front.setAttribute('viewBox', [frontView.x, frontView.y, frontView.w, frontView.h].join(' '));
        front.style.setProperty('--arch-label-size', 11 * Math.min(1, frontView.w / baseWidth) + 'px');
    }
    $scope.resetFront = () => {
        frontView = {x: 0, y: 0, w: baseWidth, h: baseHeight};
        showFrontView();
    };
    $scope.resetFront();
    $scope.zoomFront = function (factor, anchor) {
        const {x, y, w, h} = frontView;
        const multiplier = Math.max(70 / w, Math.min(1e9 / w, factor));
        const point = anchor ?? {x: x + w / 2, y: y + h / 2};
        frontView = {x: point.x + (x - point.x) * multiplier, y: point.y + (y - point.y) * multiplier,
            w: w * multiplier, h: h * multiplier};
        showFrontView();
    };
    $scope.fitFrontConstruction = function () {
        const points = $scope.drawing.centers;
        const left = Math.min(0, ...points.map(p => p.x - 24));
        const right = Math.max(baseWidth, ...points.map(p => p.x + 24));
        const top = Math.min(0, ...points.map(p => p.y - 24));
        const bottom = Math.max(baseHeight, ...points.map(p => p.y + 24));
        frontView = {x: left, y: top, w: right - left, h: bottom - top};
        showFrontView();
    };
    $scope.frontKey = function (event) {
        const offsets = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
        const direction = offsets[event.key];
        if (!direction) return;
        event.preventDefault();
        frontView.x += direction[0] * frontView.w / 12;
        frontView.y += direction[1] * frontView.h / 12;
        showFrontView();
    };
    function frontPoint(event) {
        return new DOMPoint(event.clientX, event.clientY).matrixTransform(front.getScreenCTM().inverse());
    }
    function frontHit(event) {
        if (!$scope.layers?.names) return null;
        const hits = document.elementsFromPoint(event.clientX, event.clientY)
            .filter(node => front.contains(node) && node.dataset.archHit);
        if (!hits.length) return null;
        const priority = Math.max(...hits.map(node => Number(node.dataset.priority)));
        const candidates = hits.filter(node => Number(node.dataset.priority) === priority);
        const first = candidates[0].dataset;
        // Nearby targets of equal priority are left to the legend.
        if (candidates.some(({dataset}) => dataset.archHit !== first.archHit || dataset.part !== first.part)) return null;
        return {id: first.archHit, part: first.part === undefined ? null : Number(first.part)};
    }
    function hoverFront(hit) {
        if ($scope.hoveredReference?.id === hit?.id && $scope.hoveredReference?.part === hit?.part) return;
        $scope.hoveredReference = hit;
        $scope.$evalAsync();
    }
    function startFrontDrag(event) {
        if (event.button !== 0 || !event.isPrimary) return;
        frontDrag = {id: event.pointerId, point: frontPoint(event), x: event.clientX, y: event.clientY, hit: frontHit(event)};
        front.setPointerCapture(event.pointerId);
    }
    function moveFrontDrag(event) {
        if (!frontDrag) {
            if (event.pointerType !== 'touch') hoverFront(frontHit(event));
            return;
        }
        if (event.pointerId !== frontDrag.id) return;
        if (!frontDrag.moved && Math.hypot(event.clientX - frontDrag.x, event.clientY - frontDrag.y) < 5) return;
        frontDrag.moved = true;
        hoverFront(null);
        const point = frontPoint(event);
        frontView.x += frontDrag.point.x - point.x;
        frontView.y += frontDrag.point.y - point.y;
        showFrontView();
    }
    function stopFrontDrag(event) {
        if (event.pointerId !== frontDrag?.id) return;
        const drag = frontDrag;
        frontDrag = null;
        if (event.type !== 'pointerup' || drag.moved || !$scope.layers?.names) return;
        const hit = frontHit(event);
        if (hit && hit.id === drag.hit?.id && hit.part === drag.hit.part) {
            $scope.$apply(() => $scope.setReference(hit.id, 'names', hit.part, true));
        }
    }
    function wheelFront(event) {
        if (!event.deltaY) return;
        event.preventDefault();
        hoverFront(null);
        $scope.zoomFront(event.deltaY < 0 ? 0.8 : 1.25, frontPoint(event));
    }
    const frontEvents = {pointerdown: startFrontDrag, pointermove: moveFrontDrag, pointerup: stopFrontDrag,
        lostpointercapture: stopFrontDrag, pointerleave: () => hoverFront(null), wheel: wheelFront};
    for (const [type, handler] of Object.entries(frontEvents)) front.addEventListener(type, handler, {passive: false});
    $scope.$on('$destroy', () => {
        for (const [type, handler] of Object.entries(frontEvents)) front.removeEventListener(type, handler);
    });

    function setBackgroundVisibility() {
        for (const plane of [backgrounds?.horizontalImagePlane, backgrounds?.verticalImagePlane]) {
            if (plane) plane.visible = !$scope.backgroundHeld;
        }
    }

    $scope.holdArchView = function (view, held) {
        if (!preview || $scope.closing) return;
        if (view === 'scene') {
            if (held) sceneContext.show();
            else sceneContext.hide();
        } else if (view === 'object') {
            $scope.objectHeld = held;
            if (previewMesh) previewMesh.visible = !held;
        } else if (view === 'background') {
            $scope.backgroundHeld = held;
            setBackgroundVisibility();
        }
        preview.render();
    };
    $scope.archViewKey = function (event, view, held) {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        if (!event.repeat) $scope.holdArchView(view, held);
    };
    let fitTimer;
    let sliderPointer = null;

    function framePreview(force = false) {
        if (!preview || !previewMesh || !session) return;
        const camera = preview.getCamera();
        const controls = preview.getControls();
        camera.updateMatrixWorld(true);
        const vertices = previewMesh.geometry.vertices;
        const matrix = previewMesh.matrixWorld;
        const projected = new THREE.Vector3();
        if (!force && vertices.every(vertex => {
            projected.copy(vertex).applyMatrix4(matrix).project(camera);
            return Math.abs(projected.x) <= .96 && Math.abs(projected.y) <= .96 && Math.abs(projected.z) < 1;
        })) return;

        const bounds = new THREE.Box3();
        for (const vertex of vertices) bounds.expandByPoint(projected.copy(vertex).applyMatrix4(matrix));
        const center = bounds.getCenter(new THREE.Vector3());
        const back = session.previewDirection;
        const right = new THREE.Vector3().crossVectors(camera.up, back).normalize();
        const up = new THREE.Vector3().crossVectors(back, right);
        const vertical = Math.tan(camera.fov * Math.PI / 360) / camera.zoom;
        const horizontal = vertical * camera.aspect;
        let distance = camera.near * 2;
        for (const vertex of vertices) {
            projected.copy(vertex).applyMatrix4(matrix).sub(center);
            distance = Math.max(distance, projected.dot(back) + Math.max(camera.near * 2,
                Math.abs(projected.dot(right)) / (horizontal * .79),
                Math.abs(projected.dot(up)) / (vertical * .79)));
        }
        camera.position.copy(center).addScaledVector(back, distance);
        camera.lookAt(center);
        controls?.target.copy(center);
        controls?.update();
        camera.updateMatrixWorld(true);
        preview.render();
    }

    function schedulePreviewFit() {
        $timeout.cancel(fitTimer);
        if (!preview || !session || session.previewManual || session.previewGesture || $scope.catalogOpen || sliderPointer !== null) return;
        fitTimer = $timeout(() => {
            if (session && !session.previewManual && !session.previewGesture && !$scope.catalogOpen && sliderPointer === null) framePreview();
        }, 240, false);
    }

    function startSlider(event) {
        if (event.target.closest('.arch-field .inspector-thumb-value')) sliderPointer = event.pointerId;
    }
    function finishSlider(event) {
        if (event.pointerId !== sliderPointer) return;
        sliderPointer = null;
        if (pendingScales) $scope.$evalAsync($scope.commitScales);
        schedulePreviewFit();
    }
    panel.addEventListener('pointerdown', startSlider, true);
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, finishSlider, true);
    $scope.$on('$destroy', () => {
        panel.removeEventListener('pointerdown', startSlider, true);
        for (const type of ['pointerup', 'pointercancel']) window.removeEventListener(type, finishSlider, true);
    });

    $scope.homeArchView = function () {
        if (!preview || !session) return;
        session.previewManual = false;
        framePreview(true);
    };
    $scope.zoomArchView = direction => {
        if (!preview || !session) return;
        session.previewManual = true;
        preview.zoom(direction, preview.getControls()?.target);
    };
    $scope.families = arch.families.map(id => {
        const model = arch.resolve({version: arch.version, family: id, span: 100,
            rise: arch.defaultRise(id, 100), thickness: arch.polycentric[id] ? 8 : 16, depth: 20});
        return {id, icon: drawing.projection(model, 76, 48, 4).outline, construction: drawing.references(model)};
    });
    $scope.idealOutline = family => $scope.families.find(entry => entry.id === family)?.icon;
    $scope.idealConstruction = family => $scope.families.find(entry => entry.id === family)?.construction;
    $scope.pointedPresets = Object.keys(arch.pointedPresets);
    $scope.formatArch = format;
    $scope.layerIds = ['dimensions', 'construction', 'names'];
    $scope.glossaryDefinition = function (term) {
        const recipe = $scope.model?.recipe;
        if (term === 'thickness' && recipe?.family === 'elliptic') return 'arch.definition.normalThickness';
        if (term === 'intrados' && recipe?.mode === 'opening') return 'arch.definition.openingIntrados';
        return 'arch.definition.' + term;
    };
    $scope.setLegendHover = function (id, event) {
        if (id && (event?.sourceCapabilities?.firesTouchEvents || !window.matchMedia('(any-hover: hover)').matches)) return;
        $scope.hoveredReference = id ? {id, part: null} : null;
    };
    $scope.activeReference = function () {
        return $scope.layers?.names && $scope.hoveredReference ? $scope.hoveredReference.id : $scope.reference;
    };
    $scope.isMathReference = feature => $scope.referenceOrigin === 'math' &&
        $scope.reference === feature && $scope.activeReference() === feature && !$scope.hoveredReference;
    $scope.activeName = function () {
        const id = $scope.activeReference();
        if (!id || (!$scope.isMathReference(id) && !$scope.layers?.names)) return null;
        if ($scope.isMathReference(id) && !['intrados', 'curvature', 'curvatureSide', 'curvatureUpper', 'cusp'].includes(id)) return null;
        return $scope.drawing?.names.find(item => item.id === id);
    };
    $scope.curvatureGroups = () => {
        const feature = $scope.activeReference();
        const groups = $scope.drawing?.curvatureGroups ?? [];
        return feature === 'curvature' ? groups : groups.filter(group => group.id === feature);
    };
    $scope.isPolycentricRelation = () => $scope.drawing?.rightAngles.length && $scope.activeReference() === 'tangency';
    $scope.isActiveContour = function () {
        const sample = $scope.activeName()?.sample;
        return sample === 'inner' || sample === 'outer';
    };
    $scope.activeNamePath = function (entry) {
        const part = $scope.hoveredReference ? $scope.hoveredReference.part : $scope.referencePart;
        return entry.id === 'voussoir' && part !== null ? $scope.drawing.parts[part] : entry.path;
    };
    $scope.setReference = function (feature, origin = 'math', part = null, keepView = false) {
        const same = $scope.reference === feature && $scope.referencePart === part && $scope.referenceOrigin === origin;
        $scope.reference = same ? null : feature;
        $scope.referencePart = same ? null : part;
        $scope.referenceOrigin = same ? null : origin;
        if (same && $scope.hoveredReference?.id === feature) $scope.hoveredReference = null;
        if (!$scope.reference || keepView || $scope.drawing.curvatureGroups.length) return;
        const construction = ['center', 'foci', 'radius', 'angle'].includes(feature);
        if (construction && $scope.drawing.centerOutside) {
            $scope.fitFrontConstruction();
            return;
        }
        const {dimensions, crown, feet, centers} = $scope.drawing;
        const dimension = dimensions.find(entry => entry.feature === feature);
        const points = dimension ? [{x: dimension.x1, y: dimension.y1}, {x: dimension.x2, y: dimension.y2}]
            : [crown, ...feet, ...(construction ? centers : [])];
        if (points.some(point => point.x < frontView.x || point.x > frontView.x + frontView.w ||
            point.y < frontView.y || point.y > frontView.y + frontView.h)) $scope.resetFront();
    };
    $scope.toggleArchNames = function () {
        if ($scope.layers.names) return;
        $scope.hoveredReference = null;
        if ($scope.referenceOrigin === 'names') $scope.reference = null;
    };
    $scope.showArchSide = function (view) {
        $scope.sideView = view;
        if (view === 'glossary') $scope.layers.names = true;
        controlContent.scrollTop = 0;
    };
    $scope.isDimensionVisible = feature => $scope.layers.dimensions || $scope.isMathReference(feature);
    $scope.isActiveMeasure = feature => $scope.isMathReference(feature) ||
        $scope.activeName()?.id === feature;
    $scope.isNameMeasure = feature => $scope.drawing.dimensions.some(dimension => dimension.feature === feature);
    $scope.hasConstructionReference = () => ['center', 'foci', 'radius', 'axes', 'angle', 'tangency'].includes($scope.activeReference()) || $scope.isPolycentricRelation();
    function startArchitectureWork() {
        if ($scope.catalogWork?.family === $scope.family) return;
        $scope.selectArchitectureWork($scope.catalog?.find(work => work.family === $scope.family));
    }
    $scope.selectArchitectureWork = function (work) {
        $scope.catalogWork = work;
        $scope.photo = {detail: false, zoom: false};
        const imageArea = panel.querySelector('.arch-image-scroll');
        if (imageArea) imageArea.scrollTo(0, 0);
        const info = panel.querySelector('.arch-architecture-info');
        if (info) info.scrollTop = 0;
    };
    $scope.showArchitectureDetail = function (detail) {
        $scope.photo.detail = detail;
        $scope.photo.zoom = false;
        panel.querySelector('.arch-image-scroll').scrollTo(0, 0);
    };
    function photoScroller() { return panel.querySelector('.arch-image-scroll'); }
    $scope.resetArchitecturePhoto = function () {
        $scope.photo.zoom = false;
        photoScroller()?.scrollTo(0, 0);
    };
    $scope.toggleArchitectureZoom = function (event) {
        if (photoDragged) {
            photoDragged = false;
            return;
        }
        if ($scope.photo.zoom) {
            $scope.resetArchitecturePhoto();
            return;
        }
        const scroller = photoScroller();
        const rect = scroller.getBoundingClientRect();
        const x = event.detail ? (event.clientX - rect.x) / rect.width : 0.5;
        const y = event.detail ? (event.clientY - rect.y) / rect.height : 0.5;
        $scope.photo.zoom = true;
        $timeout(() => {
            if (photoScroller() === scroller && $scope.photo.zoom) {
                scroller.scrollTo(x * scroller.scrollWidth - scroller.clientWidth / 2,
                    y * scroller.scrollHeight - scroller.clientHeight / 2);
            }
        }, 0, false);
    };

    let photoGesture, photoDragged = false;
    function startPhotoDrag(event) {
        if (event.button !== 0 || !event.target.closest('.arch-photo-target')) return;
        photoDragged = false;
        if (!$scope.photo.zoom) return;
        const area = photoScroller();
        photoGesture = {id: event.pointerId, x: event.clientX, y: event.clientY,
            left: area.scrollLeft, top: area.scrollTop, button: event.target.closest('.arch-photo-target')};
        photoGesture.button.setPointerCapture(event.pointerId);
    }
    function movePhotoDrag(event) {
        if (photoGesture?.id !== event.pointerId) return;
        const dx = event.clientX - photoGesture.x, dy = event.clientY - photoGesture.y;
        photoDragged ||= Math.hypot(dx, dy) > 4;
        if (photoDragged) photoScroller()?.scrollTo(photoGesture.left - dx, photoGesture.top - dy);
    }
    const photoEvents = {pointerdown: startPhotoDrag, pointermove: movePhotoDrag,
        lostpointercapture: () => { photoGesture = null; }};
    for (const [type, handler] of Object.entries(photoEvents)) panel.addEventListener(type, handler);
    $scope.$on('$destroy', () => {
        for (const [type, handler] of Object.entries(photoEvents)) panel.removeEventListener(type, handler);
    });
    $scope.loadArchCatalog = function () {
        if ($scope.catalog) {
            startArchitectureWork();
            return;
        }
        if ($scope.catalogLoading) return;
        $scope.catalogLoading = true;
        $scope.catalogError = false;
        $http.get(panel.dataset.catalogUrl).then(({data}) => {
            $scope.catalog = data;
            if ($scope.catalogOpen) startArchitectureWork();
        }).catch(() => {
            $scope.catalogError = true;
        }).finally(() => {
            $scope.catalogLoading = false;
        });
    };
    $scope.openArchitecture = function () {
        $timeout.cancel(fitTimer);
        $scope.catalogOpen = true;
        $scope.loadArchCatalog();
        $timeout(() => panel.querySelector('#arch-architecture-title')?.focus());
    };
    $scope.closeArchitecture = function () {
        $scope.catalogOpen = false;
        photoGesture = null;
        photoDragged = false;
        $timeout(() => panel.querySelector('[data-arch-open-catalog]')?.focus());
    };
    $scope.archWorkText = function (work) {
        return work[ScholastiCADI18n.getLocale()] || work.it;
    };
    $scope.archLinkText = function (link) {
        return link.labels?.[ScholastiCADI18n.getLocale()] || link.label;
    };

    function drawPreview() {
        if (!preview || !previewMesh) return;
        if (session.mesh) {
            session.mesh.updateMatrixWorld(true);
            previewMesh.matrix.fromArray(session.frame).premultiply(session.mesh.matrixWorld);
        } else {
            const {center} = main.orbit;
            previewMesh.matrix.makeTranslation(center.x, model.leg, center.z);
        }
        previewMesh.matrixWorldNeedsUpdate = true;
        previewMesh.updateMatrixWorld(true);
        preview.render();
    }

    function clearPreviewReference() {
        if (!previewReference) return;
        previewMesh.remove(previewReference);
        previewReference.userData.dispose();
        previewReference = null;
    }

    function updatePreviewReference() {
        clearPreviewReference();
        const feature = $scope.activeReference();
        if (previewMesh && feature) {
            const sector = $scope.hoveredReference ? $scope.hoveredReference.part : $scope.referencePart;
            previewReference = ScholastiCADArchPreviewReference.build(
                model, $scope.drawing, feature, sector, previewMesh, previewParts);
            previewMesh.add(previewReference);
        }
        preview?.render();
    }

    $scope.$watchGroup([
        $scope.activeReference,
        () => $scope.hoveredReference ? $scope.hoveredReference.part : $scope.referencePart
    ], updatePreviewReference);

    function releaseMesh() {
        if (!previewMesh) return;
        clearPreviewReference();
        if (preview) preview.removeMesh(previewMesh);
        for (const part of previewParts ?? []) {
            previewMesh.remove(part);
            part.children[0].geometry.dispose();
            part.geometry.dispose();
            part.material.dispose();
        }
        outlineMaterial?.dispose();
        outlineMaterial = null;
        previewParts = null;
        previewMesh.geometry.dispose();
        previewMesh.material.dispose();
        previewMesh = null;
    }

    let pendingScales;
    function setFamily(family) {
        $scope.family = family;
        $scope.scales = {};
        if (arch.polycentric[family]) {
            for (const field of ['span', 'rise', 'junction', 'thickness']) {
                if (field === 'thickness' && family !== 'ogee') continue;
                $scope.scales[field] = field === 'junction' ? {min: 10, max: 85} : {min: arch.limits.min, max: 200};
            }
        }
    }

    function updateScale(scale, bounds, value, angle) {
        if (bounds) {
            const floor = angle ? 10 : arch.limits.min;
            const ceiling = angle ? 85 : arch.limits.max;
            const low = Math.max(floor, bounds.min);
            const high = Math.min(ceiling, bounds.max);
            if (low < high) {
                const margin = (high - low) * 0.15;
                const min = Math.max(floor, Math.floor((low - margin) * 10) / 10);
                const max = Math.min(ceiling, Math.ceil((high + margin) * 10) / 10);
                // Keep the previous track for small changes, retaining at least half the margin.
                if (!scale.initialized || Math.max(Math.abs(min - scale.min), Math.abs(max - scale.max)) > margin / 2) {
                    Object.assign(scale, {min, max, initialized: true});
                }
            }
        }
        // A typed value can exceed the suggested track, even for an impossible profile.
        scale.min = Math.min(scale.min, Math.floor(value * 10) / 10);
        scale.max = Math.max(scale.max, Math.ceil(value * 10) / 10);
    }

    $scope.commitScales = function () {
        if (!pendingScales) return;
        const {recipe, sliderField} = pendingScales;
        pendingScales = null;
        const bounds = arch.compoundBounds(recipe);
        for (const [field, scale] of Object.entries($scope.scales)) {
            if (field === sliderField || recipe[field] === undefined) continue;
            updateScale(scale, bounds[field], recipe[field], field === 'junction');
        }
    };

    $scope.refresh = function (deferScale = false, sliderField) {
        const recipe = {version: arch.version, family: $scope.family, rise: null, mode: $scope.generationMode === 'opening' ? 'opening' : 'body'};
        pendingScales = null;
        $scope.fieldState = {};
        $scope.issue = null;
        for (const field of $scope.fields) {
            if (!$scope.showArchField(field)) continue;
            const parsed = field === 'leg' && numeric.parse($scope.inputs.leg) === 0
                ? {state: 'ready', value: 0} : number(field);
            $scope.fieldState[field] = parsed.state;
            if (parsed.state === 'ready') {
                recipe[field] = parsed.value;
                $scope.sliders[field] = parsed.value;
                if ($scope.scales[field]) continue;
                if (parsed.value > $scope.sliderMaxima[field]) {
                    $scope.sliderMaxima[field] = Math.min(arch.limits.max, Math.ceil(parsed.value / 100) * 100);
                }
            }
        }
        if (Object.values($scope.fieldState).some(state => state !== 'ready')) {
            const countInvalid = $scope.fieldState.count && !['ready', 'incomplete'].includes($scope.fieldState.count);
            const hasInvalidField = Object.values($scope.fieldState).some(state => state !== 'ready' && state !== 'incomplete');
            $scope.issue = countInvalid ? 'count' : hasInvalidField ? 'dimensions' : 'incomplete';
            return;
        }
        if (arch.polycentric[recipe.family] && (!sliderField || $scope.scales[sliderField])) {
            pendingScales = {recipe, sliderField};
            if (!deferScale) $scope.commitScales();
        }
        const existing = session?.geometry?.parameters;
        if (existing?.sector !== undefined) {
            recipe.count = existing.count;
            recipe.sector = existing.sector;
        }
        const candidate = arch.resolve(recipe);
        if (candidate.error) {
            $scope.issue = candidate.error;
            return;
        }
        let geometry;
        const parts = [];
        const {count, sector} = candidate.recipe;
        try {
            geometry = arch.geometryFromProfile(candidate);
            if (count && sector === undefined) {
                for (let index = 0; index < count; index++) {
                    parts.push(arch.geometryFromProfile(arch.resolve({...candidate.recipe, sector: index})));
                }
            }
        } catch (error) {
            geometry?.dispose();
            parts.forEach(part => part.dispose());
            console.warn('Archi', error);
            $scope.issue = 'profile';
            return;
        }
        releaseMesh();
        model = candidate;
        $scope.drawing = drawing.references(model);
        $scope.properties = drawing.properties(model, format);
        $scope.hoveredReference = null;
        if ($scope.referenceOrigin === 'names' && (!$scope.drawing.names.some(item => item.id === $scope.reference) ||
            ($scope.referencePart !== null && $scope.referencePart >= $scope.drawing.parts.length))) {
            $scope.reference = null;
        }
        if ($scope.referenceOrigin === 'math' && !$scope.properties.some(item => item.feature === $scope.reference)) {
            $scope.reference = null;
        }
        $scope.model = model;
        previewMesh = new THREE.Mesh(geometry,
            new THREE.MeshLambertMaterial({color: session?.mesh?.originalHex ?? color, flatShading: true}));
        previewMesh.name = 'arch-preview';
        previewMesh.visible = !$scope.objectHeld;
        previewMesh.matrixAutoUpdate = false;
        if (parts.length) {
            previewMesh.material.visible = false;
            outlineMaterial = new THREE.LineBasicMaterial({color: 0x203f47});
            previewParts = parts.map((part, index) => {
                const material = previewMesh.material.clone();
                material.visible = true;
                material.polygonOffset = true;
                material.polygonOffsetFactor = 1;
                material.polygonOffsetUnits = 1;
                if (index % 2) material.color.multiplyScalar(0.86);
                if (count % 2 && index === Math.floor(count / 2)) material.color.setHex(0xc39554);
                const mesh = new THREE.Mesh(part, material);
                mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(part, 24), outlineMaterial));
                previewMesh.add(mesh);
                return mesh;
            });
        }
        if (preview) preview.addMesh(previewMesh);
        drawPreview();
        updatePreviewReference();
        schedulePreviewFit();
    };

    $scope.chooseFamily = function (family) {
        panel.querySelector('.arch-family-picker').open = false;
        if (family === $scope.family || $scope.editingSector) return;
        if ($scope.family !== 'round') riseDrafts[$scope.family] = {text: $scope.inputs.rise, seed: seeds.rise};
        setFamily(family);
        seed('junction', arch.polycentric[family]?.junction ?? null);
        if (family !== 'round' && $scope.generationMode === 'sectors') $scope.generationMode = 'body';
        $scope.reference = null;
        $scope.hoveredReference = null;
        const previous = riseDrafts[family];
        if (previous) {
            $scope.inputs.rise = previous.text;
            seeds.rise = previous.seed;
        } else {
            const span = number('span');
            seed('rise', span.state === 'ready' ? arch.defaultRise(family, span.value) : null);
        }
        $scope.refresh();
        if (!$scope.issue && session && !session.previewManual) framePreview(true);
    };

    $scope.applyPreset = function (preset) {
        const span = number('span');
        if (span.state !== 'ready') return;
        seed('rise', span.value * arch.pointedPresets[preset]);
        $scope.refresh();
    };

    $scope.canApplyPreset = () => number('span').state === 'ready';

    function startPreview(active) {
        if (session !== active) return;
        panel.querySelector('.arch-heading').focus();
        controlContent.scrollTop = 0;
        try {
            const settings = main.modelerSettings;
            const viewport = preview = new Preview3D({containerSelector: '#arch-workspace .arch-preview-3d',
                gridSize: main.gridSize, gridStep: main.gridStep, maxPlaneHeight: settings.maxPlaneHeight,
                maxPlaneVisible: settings.maxPlaneVisible, font: main.loadedFonts['lato-regular']});
            if (!preview.init()) throw new Error('Preview unavailable');
            preview.stopRenderLoop();
            const controls = viewport.getControls();
            active.previewDirection = viewport.getCamera().position.clone()
                .sub(controls?.target ?? new THREE.Vector3()).normalize();
            controls?.addEventListener('start', () => { active.previewGesture = true; });
            controls?.addEventListener('change', () => {
                if (active.previewGesture) active.previewManual = true;
            });
            controls?.addEventListener('end', () => {
                active.previewGesture = false;
                schedulePreviewFit();
            });
            viewport.getRenderer().domElement.addEventListener('wheel', event => {
                if (event.deltaY) active.previewManual = true;
            }, {capture: true, passive: true});

            sceneContext = new SceneReferencePreview({
                getScene: () => viewport.getScene(),
                getSceneObjects: () => main.sceneObjects,
                getSourceName: () => active.mesh?.name,
                isModifier: object => main.isModifier?.(object),
                render: () => viewport.render()
            });
            backgrounds = {
                scene: viewport.getScene(),
                $parent: {backgroundImages: main.backgroundImages, imageSettings: angular.copy(main.imageSettings),
                    gridSize: main.gridSize},
                previewIsActive: () => preview === viewport,
                render() {
                    setBackgroundVisibility();
                    viewport.render();
                }
            };
            window.applyBackgroundImagesToPreview(backgrounds, preview.getGridHelper(),
                preview.getMaxHeightPlane(), main.gridSize);
            if (previewMesh) preview.addMesh(previewMesh);
            drawPreview();
            framePreview(true);
            observer = new ResizeObserver(() => {
                viewport.resizeCanvas();
                schedulePreviewFit();
            });
            observer.observe(canvasHost);
        } catch (error) {
            console.warn('Archi', error);
            $scope.previewUnavailable = true;
        }
    }

    $scope.$on('openArch', function (event, mesh, opener) {
        const active = session = {
            mesh, opener, geometry: mesh?.geometry, history: main.history,
            frame: mesh?.geometry.archFrame.slice(),
            rendering: main.disableRender, animating: main.animationframe !== undefined,
            orbitEnabled: main.orbit?.enabled
        };
        const recipe = active.geometry?.parameters ?? {family: 'round', span: 100, rise: null, thickness: 14, depth: 24};
        $scope.inputs = {};
        $scope.editingSector = recipe.sector !== undefined;
        riseDrafts = {};
        setFamily(recipe.family);
        $scope.generationMode = $scope.editingSector ? 'sectors' : recipe.mode ?? 'body';
        $scope.sideView = 'parameters';
        $scope.catalogOpen = false;
        $scope.catalogWork = null;
        $scope.sliders = {};
        $scope.sliderMaxima = Object.fromEntries(fields.map(field => [field, field === 'count' ? 25 : field === 'junction' ? 85 : 200]));
        $scope.resetFront();
        $scope.closing = false;
        $scope.backgroundHeld = false;
        $scope.objectHeld = false;
        $scope.editing = !!mesh;
        $scope.previewUnavailable = false;
        $scope.layers = {dimensions: false, construction: false, names: false};
        $scope.reference = null;
        $scope.hoveredReference = null;
        $scope.referencePart = null;
        $scope.referenceOrigin = null;
        panel.querySelectorAll('details[open]').forEach(details => { details.open = false; });
        $scope.fields.forEach(field => seed(field, recipe[field] ?? ({thickness: 14, leg: 0, count: 5, junction: arch.polycentric[recipe.family]?.junction}[field] ?? null)));
        main.showArchPanelFlag = true;
        main.disableRender = true;
        main.stopAnimation();
        if (main.orbit) main.orbit.disable();
        $scope.refresh();
        $timeout(() => startPreview(active));
    });

    function closeWorkspace() {
        $timeout.cancel(fitTimer);
        sliderPointer = null;
        const previous = session;
        session = null;
        observer?.disconnect();
        observer = null;
        releaseMesh();
        if (preview) {
            sceneContext?.hide();
            sceneContext = null;
            for (const plane of [backgrounds?.horizontalImagePlane, backgrounds?.verticalImagePlane]) {
                plane?.material.map?.dispose();
            }
            backgrounds = null;
            preview.getControls()?.dispose();
            preview.getRenderer()?.forceContextLoss();
            preview.dispose();
            preview = null;
        }
        canvasHost.replaceChildren();
        model = $scope.model = null;
        $scope.drawing = null;
        $scope.properties = null;
        main.showArchPanelFlag = false;
        main.disableRender = previous.rendering;
        if (previous.orbitEnabled) main.orbit?.enable();
        if (previous.animating) main.startAnimation();
        else main.render();
        $timeout(() => {
            const opener = previous.opener?.isConnected ? previous.opener :
                document.querySelector(previous.mesh ? '[data-edit-arch]' : '[data-open-arch]');
            opener?.focus();
        });
    };

    $scope.cancel = function () {
        if (!session || $scope.closing) return;
        $scope.closing = true;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) closeWorkspace();
        else {
            const finish = event => {
                if (event && (event.target !== panel || event.animationName !== 'fadeOutUp')) return;
                panel.removeEventListener('animationend', finish);
                if (event) $timeout.cancel(fallback);
                $scope.$evalAsync(closeWorkspace);
            };
            const fallback = $timeout(() => finish(), 450);
            panel.addEventListener('animationend', finish);
        }
    };

    $scope.confirm = function () {
        if (!session || $scope.closing || $scope.issue || !previewMesh) return;
        const {mesh, geometry, frame, history} = session;
        if (mesh && (mesh.geometry !== geometry || main.history !== history || !main.canEditArch(mesh) ||
            !angular.equals(frame, geometry.archFrame))) {
            $scope.issue = 'unavailable';
            return;
        }
        if (mesh && angular.equals(geometry.parameters, model.recipe)) {
            $scope.cancel();
            return;
        }
        const next = previewMesh.geometry.clone();
        if (mesh) {
            next.applyArchFrame(frame);
            next.name = geometry.name;
            next.hole = geometry.hole;
            next.booled = geometry.booled;
            next.computeFlatVertexNormals();
            try {
                main.replaceDrawingGeometry(mesh, next);
            } catch (error) {
                console.warn('Archi', error);
                next.dispose();
                $scope.issue = 'save';
                return;
            }
            $rootScope.$broadcast('archSourceChanged', mesh);
        } else {
            const parts = previewParts
                ? previewParts.map(part => {
                    const material = previewMesh.material.clone();
                    material.visible = true;
                    return new THREE.Mesh(part.geometry.clone(), material);
                })
                : [new THREE.Mesh(next, previewMesh.material.clone())];
            if (previewParts) next.dispose();
            for (const inserted of parts) {
                inserted.position.set(main.orbit.center.x, model.leg, main.orbit.center.z);
                main.addObject(inserted);
            }
            main.initHistory(undefined, undefined, {commitImmediately: true});
        }
        $scope.cancel();
    };

    $scope.workspaceKey = function (event) {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            if ($scope.catalogOpen) $scope.closeArchitecture();
            else $scope.cancel();
        }
        if (event.key !== 'Tab') return;
        const controls = Array.from(panel.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), summary, a[href]'))
            .filter(control => control.getClientRects().length && getComputedStyle(control).visibility === 'visible');
        const boundary = event.shiftKey ? controls.at(0) : controls.at(-1);
        if (event.target === boundary || (event.shiftKey && event.target.classList.contains('arch-heading'))) {
            event.preventDefault();
            (event.shiftKey ? controls.at(-1) : controls.at(0))?.focus();
        }
    };
});
