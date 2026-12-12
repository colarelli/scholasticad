sugarcadApp.controller('archGeometryController', function ($scope, $rootScope, $element, $timeout, $http) {
    'use strict';

    const main = $scope.$parent;
    const arch = ScholastiCADArches;
    const drawing = ScholastiCADArchDrawing;
    const numeric = ScholastiCADLessonDimensionDraft;
    const panel = $element[0];
    const canvasHost = panel.querySelector('.arch-preview-3d');
    let session, preview, observer, previewMesh, model, sceneContext, jointLines, previewParts;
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
        if (seeds[field]?.text === text && seeds[field].value !== null) {
            return {state: 'ready', value: seeds[field].value};
        }
        return numeric.evaluate(text, null, numeric.parse,
            value => numeric.length(value, arch.limits.min, arch.limits.max));
    }

    const fields = ['span', 'rise', 'thickness', 'depth', 'leg'];
    $scope.fields = fields;
    $scope.showArchField = field => (field !== 'rise' || $scope.family !== 'round') &&
        (field !== 'thickness' || $scope.generationMode !== 'opening') &&
        (field !== 'leg' || $scope.generationMode === 'opening');
    $scope.slideArch = function (field) {
        seed(field, $scope.sliders[field]);
        $scope.refresh();
    };
    $scope.focusArchView = function (view) {
        $scope.expandedView = $scope.expandedView === view ? null : view;
    };
    $scope.toggleArchContext = function () {
        if (!preview) return;
        if (!sceneContext) {
            sceneContext = new THREE.Group();
            main.scene.updateMatrixWorld(true);
            for (const object of main.sceneObjects || []) {
                if (!object.visible || !object.geometry || object === session.mesh) continue;
                const proxy = new THREE.Mesh(object.geometry, object.material);
                proxy.matrixAutoUpdate = false;
                proxy.matrix.copy(object.matrixWorld);
                sceneContext.add(proxy);
            }
            preview.getScene().add(sceneContext);
        }
        sceneContext.visible = $scope.contextVisible;
        drawPreview();
    };
    $scope.families = arch.families.map(id => {
        const model = arch.resolve({version: arch.version, family: id, span: 100,
            rise: arch.defaultRise(id, 100), thickness: 16, depth: 20});
        return {id, icon: drawing.projection(model, 76, 48, 4).outline};
    });
    $scope.isIdealComparison = id => ['colosseo', 'anji', 'saint-denis', 'cordova', 'waterloo-rennie'].includes(id);
    $scope.idealOutline = family => $scope.families.find(entry => entry.id === family)?.icon;
    $scope.detailPhotoStyle = ({image, detail}) => ({
        width: image.width / detail.width * 100 + '%',
        left: -detail.x / detail.width * 100 + '%',
        top: -detail.y / detail.height * 100 + '%'
    });
    $scope.pointedPresets = Object.keys(arch.pointedPresets);
    $scope.formatArch = format;
    $scope.layerIds = ['dimensions', 'construction', 'names'];
    $scope.glossary = ['span', 'rise', 'thickness', 'intrados', 'extrados', 'spring'];
    $scope.setReference = function (feature) {
        $scope.reference = $scope.reference === feature ? null : feature;
    };
    const glossary = panel.querySelector('.arch-glossary');
    function openGlossary() {
        if (glossary.open && session) $scope.$evalAsync(() => { $scope.layers.names = true; });
    }
    glossary.addEventListener('toggle', openGlossary);
    $scope.$on('$destroy', () => glossary.removeEventListener('toggle', openGlossary));
    $scope.isNamedDimension = feature => ['span', 'rise', 'thickness'].includes(feature);
    $scope.isDimensionVisible = function (feature) {
        return $scope.layers.dimensions || $scope.reference === feature;
    };
    $scope.loadArchCatalog = function () {
        if ($scope.catalog || $scope.catalogLoading) return;
        $scope.catalogLoading = true;
        $scope.catalogError = false;
        $http.get(panel.querySelector('.arch-catalog').dataset.catalogUrl).then(({data}) => {
            $scope.catalog = data;
        }).catch(() => {
            $scope.catalogError = true;
        }).finally(() => {
            $scope.catalogLoading = false;
        });
    };
    $scope.archWorkText = function (work) {
        return ScholastiCADI18n.getLocale() === 'en' ? work.en : work.it;
    };

    function drawPreview() {
        if (!preview || !previewMesh || !canvasHost.clientWidth) return;
        preview.resizeCanvas();
        const camera = preview.getCamera();
        const controls = preview.getControls();
        previewMesh.matrix.identity();
        if (session.mesh && $scope.contextVisible) {
            session.mesh.updateMatrixWorld(true);
            previewMesh.matrix.fromArray(session.frame).premultiply(session.mesh.matrixWorld);
        } else {
            const {center} = main.orbit;
            previewMesh.matrix.makeTranslation($scope.contextVisible ? center.x : 0,
                model.leg, $scope.contextVisible ? center.z : 0);
        }
        previewMesh.matrixWorldNeedsUpdate = true;
        previewMesh.updateMatrixWorld(true);
        const box = previewMesh.geometry.boundingBox.clone().applyMatrix4(previewMesh.matrixWorld);
        if ($scope.contextVisible && sceneContext?.children.length) {
            box.union(new THREE.Box3().setFromObject(sceneContext));
        }
        const sphere = box.getBoundingSphere(new THREE.Sphere());
        const center = sphere.center;
        const halfFov = THREE.Math.degToRad(camera.fov / 2);
        const fitAngle = Math.min(halfFov, Math.atan(Math.tan(halfFov) * camera.aspect));
        const distance = sphere.radius / Math.sin(fitAngle) * 1.12;
        const direction = new THREE.Vector3(0.52, 0.39, 1).normalize();
        camera.near = Math.min(1, distance / 100);
        camera.position.copy(center).addScaledVector(direction, distance);
        camera.lookAt(center);
        camera.updateProjectionMatrix();
        if (controls) {
            controls.target.copy(center);
            controls.update();
        }
        preview.render();
    }

    function releaseMesh() {
        if (!previewMesh) return;
        if (preview) preview.removeMesh(previewMesh);
        if (jointLines) {
            previewMesh.remove(jointLines);
            jointLines.geometry.dispose();
            jointLines.material.dispose();
            jointLines = null;
        }
        for (const part of previewParts ?? []) {
            previewMesh.remove(part);
            part.geometry.dispose();
            part.material.dispose();
        }
        previewParts = null;
        previewMesh.geometry.dispose();
        previewMesh.material.dispose();
        previewMesh = null;
    }

    $scope.refresh = function () {
        const recipe = {version: arch.version, family: $scope.family, rise: null, mode: $scope.generationMode};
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
                if (parsed.value > $scope.sliderMaxima[field]) {
                    $scope.sliderMaxima[field] = Math.min(arch.limits.max, Math.ceil(parsed.value / 100) * 100);
                }
            }
        }
        if (Object.values($scope.fieldState).some(state => state !== 'ready')) {
            $scope.issue = Object.values($scope.fieldState).some(numericState => numericState !== 'ready' &&
                numericState !== 'incomplete') ? 'dimensions' : 'incomplete';
            return;
        }
        const existing = session?.geometry?.parameters;
        if (existing?.sector !== undefined) {
            recipe.count = existing.count;
            recipe.sector = existing.sector;
        } else if ($scope.partition.count && recipe.family === 'round' && recipe.mode !== 'opening') {
            recipe.count = Number($scope.partition.count);
        }
        const candidate = arch.resolve(recipe);
        if (candidate.error) {
            $scope.issue = candidate.error;
            return;
        }
        let geometry;
        const parts = [];
        const {count, sector, depth} = candidate.recipe;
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
        $scope.model = model;
        previewMesh = new THREE.Mesh(geometry,
            new THREE.MeshLambertMaterial({color: session?.mesh?.originalHex ?? color, flatShading: true}));
        previewMesh.name = 'arch-preview';
        previewMesh.matrixAutoUpdate = false;
        if (parts.length) {
            previewMesh.material.visible = false;
            previewParts = parts.map((part, index) => {
                const material = previewMesh.material.clone();
                material.visible = true;
                if (index % 2) material.color.multiplyScalar(0.86);
                if (count % 2 && index === Math.floor(count / 2)) material.color.setHex(0xc39554);
                const mesh = new THREE.Mesh(part, material);
                previewMesh.add(mesh);
                return mesh;
            });
            const positions = [];
            for (let index = 1; index < count; index++) {
                const at = index * (candidate.intrados.length - 1) / count;
                const inner = candidate.intrados[at], outer = candidate.extrados[at];
                for (const z of [-depth / 2, depth / 2]) {
                    positions.push(inner.x, inner.y, z, outer.x, outer.y, z);
                }
                positions.push(outer.x, outer.y, -depth / 2, outer.x, outer.y, depth / 2);
            }
            const lines = new THREE.BufferGeometry();
            lines.addAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            jointLines = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({color: 0x204751,
                depthTest: true, polygonOffset: true, polygonOffsetFactor: -1}));
            previewMesh.add(jointLines);
        }
        if (preview) preview.addMesh(previewMesh);
        drawPreview();
    };

    $scope.chooseFamily = function (family) {
        if (family === $scope.family || $scope.editingSector) return;
        if ($scope.family !== 'round') riseDrafts[$scope.family] = {text: $scope.inputs.rise, seed: seeds.rise};
        $scope.family = family;
        $scope.reference = null;
        const previous = riseDrafts[family];
        if (previous) {
            $scope.inputs.rise = previous.text;
            seeds.rise = previous.seed;
        } else {
            const span = number('span');
            seed('rise', span.state === 'ready' ? arch.defaultRise(family, span.value) : null);
        }
        $scope.refresh();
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
        try {
            preview = new Preview3D({containerSelector: '#arch-workspace .arch-preview-3d',
                gridSize: main.gridSize, gridStep: main.gridStep, maxPlaneVisible: false,
                font: main.loadedFonts['lato-regular']});
            if (!preview.init()) throw new Error('Preview unavailable');
            preview.stopRenderLoop();
            if (previewMesh) preview.addMesh(previewMesh);
            drawPreview();
            observer = new ResizeObserver(drawPreview);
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
        $scope.partition = {count: null};
        $scope.editingSector = recipe.sector !== undefined;
        riseDrafts = {};
        $scope.family = recipe.family;
        $scope.generationMode = recipe.mode ?? 'body';
        $scope.sliders = {};
        $scope.sliderMaxima = Object.fromEntries(fields.map(field => [field, 200]));
        $scope.expandedView = null;
        $scope.contextVisible = false;
        $scope.editing = !!mesh;
        $scope.previewUnavailable = false;
        $scope.layers = {dimensions: false, construction: false, names: false};
        $scope.reference = null;
        panel.querySelectorAll('details[open]').forEach(details => { details.open = false; });
        $scope.fields.forEach(field => seed(field, recipe[field] ?? ({thickness: 14, leg: 0}[field] ?? null)));
        main.showArchPanelFlag = true;
        main.disableRender = true;
        main.stopAnimation();
        if (main.orbit) main.orbit.disable();
        $scope.refresh();
        $timeout(() => startPreview(active));
    });

    $scope.cancel = function () {
        if (!session) return;
        const previous = session;
        session = null;
        observer?.disconnect();
        observer = null;
        releaseMesh();
        if (preview) {
            if (sceneContext) preview.getScene().remove(sceneContext);
            sceneContext = null;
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

    $scope.confirm = function () {
        if (!session || $scope.issue || !previewMesh) return;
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
                ? previewParts.map(part => new THREE.Mesh(part.geometry.clone(), part.material.clone()))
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
            $scope.cancel();
        }
        if (event.key !== 'Tab') return;
        const controls = Array.from(panel.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), summary, a[href]'))
            .filter(control => control.getClientRects().length);
        const boundary = event.shiftKey ? controls.at(0) : controls.at(-1);
        if (event.target === boundary || (event.shiftKey && event.target.classList.contains('arch-heading'))) {
            event.preventDefault();
            (event.shiftKey ? controls.at(-1) : controls.at(0))?.focus();
        }
    };
});
