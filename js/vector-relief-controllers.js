'use strict';

const vectorReliefScriptUrl = new URL(document.currentScript.src);
const vectorReliefWorkerUrl = new URL('workers/vector-relief-worker.js', vectorReliefScriptUrl);
vectorReliefWorkerUrl.search = vectorReliefScriptUrl.search;

function reliefGeometry(payload, imported) {
    const geometry = imported ? new THREE.ImportedGeometry() : new THREE.Geometry();
    const {positions,indices} = payload;
    for (let i=0;i<positions.length;i+=3)
        geometry.vertices.push(new THREE.Vector3(positions[i],positions[i+2],-positions[i+1]));
    for (let i=0;i<indices.length;i+=3)
        geometry.faces.push(new THREE.Face3(indices[i],indices[i+1],indices[i+2]));
    geometry.computeFaceNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
}

sugarcadApp.controller('vectorReliefController', function($scope, $element, $timeout) {
    const modeler = $scope.$parent;
    const neutral = '#048def';
    const neutralPreparation = {texture:0,detailLevel:0,simplification:'1',minimum:1,smoothing:0};
    let preferCurrentHeights = false;
    $scope.canResetReliefSimplification = () => !!$scope.draft &&
        Object.keys(neutralPreparation).some(key=>$scope.draft[key]!==neutralPreparation[key]);
    $scope.hasReliefSimplification = () => {
        const draft = $scope.draft;
        return !!(draft && (draft.texture>0 || draft.detailLevel>0 || draft.minimum>1 ||
            draft.smoothing>0 || Number(draft.simplification)>1));
    };
    $scope.resetReliefSimplification = () => {
        if (stroke || !$scope.canResetReliefSimplification()) return;
        Object.assign($scope.draft,neutralPreparation);
        $scope.compareReliefOriginal = false;
        $scope.traceRelief(true);
    };
    let raster, bitmap, editor, stroke, worker, preview, result, viewport, resizeObserver, session, sceneReferences;
    let generation = 0;
    let imageGeneration = 0;
    let pendingBuild, pendingTrace, pendingRecovery, queuedBuild, buildingRequest, preparedCache, preparationKey, displayedPreparation;
    let lastColorPalette = [], paletteHistory = new WeakMap(), activePalette, recoveryPalette;
    let checkSequence = 0, checking = false, thinMarker, shownRegions;
    $scope.reliefTypeHelp = {
        single: 'relief.singleHelp',
        parts: 'relief.partsHelp',
        colors: 'relief.colorsHelp'
    };
    $scope.chooseReliefFile = () => { if (!stroke) $element[0].querySelector('#relief-file').click(); };
    $scope.rasterTools = [
        {id:'pen',labelKey:'relief.pen',icon:'ti-pencil'}, {id:'fill',labelKey:'relief.fill',icon:'ti-paint-bucket'},
        {id:'eraser',labelKey:'relief.eraser',icon:'ti-eraser'}, {id:'pipette',labelKey:'relief.pipette',icon:'relief-pipette-icon'}
    ];

    $scope.pickReliefColor = function(index, fromMap) {
        $scope.activeReliefColor = !fromMap && $scope.activeReliefColor === index ? null : index;
        if (fromMap) $element[0].querySelector('#relief-color-' + index)?.focus();
    };

    $scope.zoomRelief = function(delta) {
        $scope.hideReliefBrush();
        $scope.reliefZoom = delta ? Math.min(4, Math.max(1, $scope.reliefZoom + delta)) : 1;
        const size = $scope.reliefZoom * 100 + '%';
        $scope.reliefZoomStyle = {width: size, height: size};
    };

    function getWidthLimit() {
        const size = modeler.gridSize;
        const source = $scope.traceData || raster || editor?.canvas;
        const ratio = source ? source.width / source.height : 1;
        return Math.max(0, Math.floor(100 * Math.min(size?.w || 0,(size?.h || 0) * ratio)) / 100);
    }

    function updateWidthLimit() {
        const limit = getWidthLimit();
        $scope.reliefWidthLimit = limit;
        if (limit >= .01 && $scope.draft.width > limit) {
            $scope.draft.width = limit;
            $scope.reliefWidthAdjusted = true;
        }
    }

    $scope.$watch(() => $scope.reliefOpen && getWidthLimit(), (value,previous) => {
        if (!$scope.reliefOpen || !value || value === previous) return;
        const width = $scope.draft.width;
        updateWidthLimit();
        if (width !== $scope.draft.width && $scope.traceData) $scope.buildRelief();
    });

    $scope.chooseRasterTool = function(tool) {
        $scope.hideReliefBrush();
        $scope.rasterPen.tool = tool;
        if (tool === 'pen' || tool === 'fill') $scope.reliefColorTool = tool;
    };
    $scope.toggleReliefHelp = function(key) {
        $scope.reliefHelp = $scope.reliefHelp === key ? null : key;
        if ($scope.reliefHelp) $timeout(() => {
            if ($scope.reliefHelp === key) $element[0].querySelector('#relief-help-' + key)
                ?.scrollIntoView({block:'nearest',inline:'nearest'});
        },0,false);
    };
    $scope.selectRasterMode = mode => {
        if (stroke || mode === $scope.rasterMode) return;
        $scope.hideReliefBrush();
        $scope.rasterMode = mode;
        $scope.compareReliefOriginal = false;
    };
    $scope.canCompareRelief = () => $scope.reliefRasterEdited ||
        ($scope.rasterMode !== 'manual' && $scope.draft?.texture && $scope.filteredReliefRasterDiffers);
    $scope.toggleReliefOriginal = () => {
        if (stroke || !$scope.canCompareRelief()) return;
        $scope.hideReliefBrush();
        $scope.compareReliefOriginal = !$scope.compareReliefOriginal;
    };

    function displayPreparedRaster({rgba,width,height}) {
        if (displayedPreparation !== rgba) {
            $scope.filteredReliefRasterDiffers = !!$scope.draft.texture &&
                rgba.some((value,index) => value !== raster.rgba[index]);
            if (!$scope.canCompareRelief()) $scope.compareReliefOriginal = false;
            const canvas = $element[0].querySelector('#relief-prepared-raster');
            canvas.width = width;
            canvas.height = height;
            canvas.getContext('2d').putImageData(new ImageData(rgba,width,height),0,0);
            displayedPreparation = rgba;
        }
        $scope.preparedReady = true;
    }
    $scope.hideReliefBrush = () => { $element[0].querySelector('.relief-brush-outline').hidden = true; };

    function updateReliefBrush(event) {
        const outline = $element[0].querySelector('.relief-brush-outline');
        const pen = stroke?.pen || $scope.rasterPen;
        if (!['pen','eraser'].includes(pen.tool) || event.type === 'pointerleave' ||
            event.type === 'pointercancel' || event.type === 'lostpointercapture' ||
            (event.pointerType === 'touch' && !stroke)) {
            outline.hidden = true;
            return;
        }
        const canvas = editor.canvas;
        const rect = canvas.getBoundingClientRect();
        const stage = canvas.parentElement.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX >= rect.right ||
            event.clientY < rect.top || event.clientY >= rect.bottom) {
            outline.hidden = true;
            return;
        }
        Object.assign(outline.style,{left:(event.clientX-stage.left)+'px',top:(event.clientY-stage.top)+'px',
            width:(pen.size*rect.width/canvas.width)+'px',height:(pen.size*rect.height/canvas.height)+'px'});
        outline.hidden = false;
    }

    function rasterHistoryState() {
        $scope.rasterUndo = !!editor?.index;
        $scope.rasterRedo = !!editor && editor.index < editor.history.length - 1;
        const current = editor?.history[editor.index];
        $scope.reliefRasterEdited = !!current && current !== editor.initial &&
            current.data.some((value,index) => value !== editor.initial.data[index]);
        if (!$scope.canCompareRelief()) $scope.compareReliefOriginal = false;
    }

    function rasterChanged() {
        raster = null;
        rasterHistoryState();
        $scope.traceRelief();
    }

    $scope.moveRasterHistory = function(delta) {
        if (!stroke && !$scope.compareReliefOriginal && editor?.restore(delta)) {
            $scope.rasterMode = 'manual';
            rasterChanged();
        }
    };
    $scope.resetRaster = function() {
        if (!stroke && !$scope.compareReliefOriginal && editor?.reset()) rasterChanged();
    };

    $scope.rasterPointer = function(event) {
        if (!editor || $scope.rasterMode !== 'manual' || $scope.compareReliefOriginal) return;
        updateReliefBrush(event);
        if (event.type === 'pointerleave') return;
        const point = editor.point(event);
        if (event.type === 'pointerdown') {
            if (stroke || (event.button !== 0)) return;
            const pen = {...$scope.rasterPen};
            if (pen.tool === 'pipette') {
                const bounds = event.currentTarget.getBoundingClientRect();
                if (event.clientX < bounds.left || event.clientX >= bounds.right ||
                    event.clientY < bounds.top || event.clientY >= bounds.bottom) return;
                const color = editor.sample(point);
                if (color) $scope.$evalAsync(() => {
                    $scope.rasterPen.color = color;
                    $scope.chooseRasterTool($scope.reliefColorTool ?? 'pen');
                });
            } else if (pen.tool === 'fill') {
                editor.fill(point,pen);
                if (editor.commit()) $scope.$evalAsync(rasterChanged);
            } else {
                event.currentTarget.setPointerCapture(event.pointerId);
                stroke = {point, pen, id:event.pointerId};
                updateReliefBrush(event);
                editor.stroke(point,point,pen);
                $scope.$evalAsync(() => {
                    $scope.rasterDrawing = true;
                    $timeout.cancel(pendingTrace);
                    cancelRecovery();
                    invalidate();
                    $scope.busy = false;
                });
            }
        } else if (stroke?.id === event.pointerId) {
            if (event.type === 'pointermove') {
                editor.stroke(stroke.point,point,stroke.pen);
                stroke.point = point;
            } else {
                if (event.type === 'pointerup') {
                    editor.stroke(stroke.point,point,stroke.pen);
                    editor.commit();
                } else editor.cancel();
                stroke = null;
                updateReliefBrush(event);
                $scope.$evalAsync(() => { $scope.rasterDrawing = false; rasterChanged(); });
            }
        }
    };

    $scope.selectReliefView = function(view) {
        $scope.reliefView = view;
        if (view !== 'solid') {
            viewport?.stopRenderLoop();
            return;
        }
        $timeout(() => {
            if (!$scope.reliefOpen || $scope.reliefView !== 'solid') return;
            prepareViewport();
            viewport?.resizeCanvas();
            viewport?.startRenderLoop();
            showPreview();
        });
    };

    function prepareViewport() {
        if (viewport) return;
        const selector = '#vector-relief-panel .relief-solid-view .canvas';
        try {
            viewport = new Preview3D({containerSelector: selector, gridSize: modeler.gridSize,
                font: modeler.loadedFonts['lato-regular'], maxPlaneVisible: false});
            if (!viewport.init()) throw Error('Anteprima 3D non disponibile.');
            // Grazing light gives the vertical faces contrast without changing the scene or mesh.
            viewport.directionalLights[0].position.set(450,650,350);
            viewport.directionalLights[0].intensity = .65;
            viewport.directionalLights[1].intensity = .16;
            viewport.steadyLight.intensity = .18;
            sceneReferences = new SceneReferencePreview({
                getScene: () => viewport?.getScene(),
                getSceneObjects: () => modeler.sceneObjects,
                isModifier: object => modeler.isModifier(object),
                render: () => viewport?.render()
            });
            resizeObserver = new ResizeObserver(() => {
                if ($scope.reliefView === 'solid') viewport?.resizeCanvas();
            });
            resizeObserver.observe(document.querySelector(selector));
        } catch (error) {
            disposeViewport();
            $scope.viewportError = 'Anteprima 3D non disponibile.';
        }
    }

    function disposeViewport() {
        sceneReferences?.dispose();
        sceneReferences = null;
        resizeObserver?.disconnect();
        resizeObserver = null;
        viewport?.getControls()?.dispose();
        viewport?.getRenderer()?.domElement.remove();
        viewport?.dispose();
        viewport = null;
    }

    $scope.toggleReliefReferences = function() {
        if ($scope.reliefReferencesVisible) {
            sceneReferences?.hide();
            $scope.reliefReferencesVisible = false;
        } else {
            $scope.reliefReferencesVisible = !!sceneReferences?.show();
        }
    };
    $scope.zoomRelief3D = direction => viewport?.zoom(direction);

    function removePreview() {
        if (!preview) return;
        preview.parent?.remove(preview);
        preview.children.forEach(child=>{ child.geometry.dispose(); child.material.dispose(); });
        preview.geometry.dispose();
        preview.material.dispose();
        preview = thinMarker = null;
        viewport?.render();
    }

    function invalidate() {
        generation++;
        $timeout.cancel(pendingBuild);
        queuedBuild = null;
        result = null;
        $scope.hasRelief = false;
        $scope.reliefCheckStale = true;
        removePreview();
    }

    function cancelRecovery() {
        $timeout.cancel(pendingRecovery);
        pendingRecovery = null;
    }

    function fail(message, phase = 'trace', code, limit) {
        cancelRecovery();
        invalidate();
        $scope.reliefCheck = null;
        $scope.busy = false;
        $scope.tracePending = false;
        if (limit) {
            const metricKey = {
                svgBytes: 'relief.limitSvgBytes',
                previewRegions: 'relief.limitRegions',
                previewPoints: 'relief.limitPoints',
                regions: 'relief.limitRegions',
                points: 'relief.limitPoints',
                triangles: 'relief.limitTriangles'
            }[limit.kind];
            if (metricKey) {
                const number = new Intl.NumberFormat(ScholastiCADI18n.getLocale(), {numberingSystem: 'latn'});
                message = ScholastiCADI18n.t('relief.limitDetail', {
                    metric: ScholastiCADI18n.t(metricKey),
                    actual: number.format(limit.actual),
                    maximum: number.format(limit.maximum)
                });
            }
            const key = ['regions', 'previewRegions'].includes(limit.kind) ? 'relief.complexityRegions' :
                limit.kind === 'svgBytes' ? 'relief.complexityResolution' :
                limit.kind === 'triangles' ? 'relief.complexityTriangles' : 'relief.complexityOutlines';
            $scope.reliefProblemSummary = ScholastiCADI18n.t(key);
        } else if (['RELIEF_IMAGE_READ', 'RELIEF_ENGINE', 'RELIEF_NO_REGIONS', 'RELIEF_RECOVERY_TIMEOUT'].includes(code)) {
            $scope.reliefProblemSummary = message;
        } else if (code === 'RELIEF_TOPOLOGY') {
            $scope.reliefProblemSummary = ScholastiCADI18n.t('relief.invalidGeometry');
        } else {
            $scope.reliefProblemSummary = phase === 'build' ? ScholastiCADI18n.t('relief.buildStopped') : ScholastiCADI18n.t('relief.traceStopped');
        }
        $scope[phase === 'build' ? 'buildError' : 'traceError'] = message;
    }

    $scope.showReliefProblem = function() {
        const details = $element[0].querySelector('#relief-experimental');
        details.open = true;
        details.scrollIntoView({block: 'nearest'});
        details.querySelector('summary')?.focus();
    };

    const engines = {
        grid: {name: 'Griglia condivisa 003', settings: 'B/N e colori · contorni poligonali con confini condivisi', levels: [0, .46, .6, .72]},
        image: {name: 'ImageTracerJS 1.2.6', settings: 'B/N e colori · Bézier quadratiche; palette e filtri raster del CAD', levels: [.1, .5, 1, 2]}
    };
    const selectEngine = () => $scope.draft.engine === 'auto'
        ? ($scope.draft.mode === 'bw' ? 'image' : 'grid') : $scope.draft.engine;
    $scope.activeReliefEngine = () => $scope.draft && selectEngine();
    $scope.reliefToleranceMm = () => $scope.traceData && selectEngine() === 'grid' && $scope.draft.width
        ? engines.grid.levels[$scope.draft.simplification] * $scope.draft.width / $scope.traceData.width : null;
    const rounded = value => Math.round(value * 100) / 100;
    const formatMetrics = metrics => Object.fromEntries(Object.entries(metrics || {}).map(([key, value]) =>
        [key, typeof value === 'number' ? rounded(value) : value]));
    $scope.reliefDiagnostic = function() {
        const draft = $scope.draft;
        const trace = $scope.traceData;
        const attempts = $scope.reliefAttempts;
        if (!draft || !attempts?.length) return '';
        const latest = attempts.at(-1);
        const engine = latest.motore;
        const tolerance = engines[engine].levels[draft.simplification];
        const dimensions = latest.risoluzione || (bitmap && [bitmap.width, bitmap.height]);
        return JSON.stringify({
            schema: 'scholasticad.vector-relief.diagnostic',
            versioneSchema: 1,
            versioneCAD: window.appVersionInfo?.version ?? null,
            motoreRichiesto: draft.engine,
            esito: $scope.hasRelief ? 'valido' : $scope.busy ? 'in corso' : 'rifiutato',
            motore: engines[engine].name,
            configurazione: engines[engine].settings,
            configurazioneEffettiva: latest.configurazioneEffettiva,
            parametri: {...draft, altezze: geometryOptions().heights,
                tolleranza:tolerance},
            risoluzioneRichiesta: draft.resolution,
            risoluzioneEffettiva: attempts.at(-1)?.risoluzione ?? null,
            rasterOriginale: bitmap ? [bitmap.width,bitmap.height] : null,
            pianoMm: [modeler.gridSize.w,modeler.gridSize.h],
            rilievoMm: {larghezza:draft.width,profondita:dimensions?.[0] ? draft.width * dimensions[1] / dimensions[0] : null,
                base:draft.base,altezza:draft.base + Math.max(0,...geometryOptions().heights)},
            rasterLavoro: editor ? {dimensioni:[editor.canvas.width,editor.canvas.height],
                modificato:editor.history[editor.index] !== editor.initial} : null,
            limiteLarghezzaMm: $scope.reliefWidthLimit,
            riduzioneAutomatica: $scope.reducedResolution,
            tentativoCampiture: attempts.findLastIndex(entry => entry.regioni !== undefined) + 1 || null,
            controlloStampa: $scope.reliefCheck && !$scope.reliefCheckStale ?
                {parti: $scope.reliefCheck.count ?? null, piuSottileMm: $scope.reliefCheck.width ?? null} : null,
            colori: trace?.palette.length ?? null,
            regioni: trace?.regions.length ?? null,
            punti: $scope.reliefPointCount ?? null,
            limiti: {anteprimaRegioni: 8000, anteprimaPunti: 140000, costruzioneRegioni: 1200,
                costruzionePunti: 32000, triangoli: 40000},
            tentativi: attempts,
            errori: {vettorializzazione: $scope.traceError || null, costruzione: $scope.buildError || null}
        }, null, 2);
    };
    $scope.downloadReliefDiagnostic = function() {
        const text = $scope.reliefDiagnostic();
        if (!text) return;
        const url = URL.createObjectURL(new Blob([text],{type:'application/json'}));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'scholasticad-rilievo-report.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url),1000);
    };

    function restoreReliefPalette(trace) {
        const snapshot = editor.history[editor.index];
        const {mode,count,resolution,simplification,smoothing,minimum,threshold,rightAngle,hierarchy,texture,filter,filterStrength,detailLevel} = $scope.draft;
        if (mode !== 'color') {
            activePalette = null;
            return trace.palette.map(color=>({color,height:0}));
        }
        const profile = JSON.stringify([trace.engine,resolution,trace.width,trace.height,count,simplification,
            smoothing,minimum,threshold,rightAngle,hierarchy,texture,filter,filterStrength,detailLevel]);
        if (!paletteHistory.has(snapshot)) paletteHistory.set(snapshot,new Map());
        const profiles = paletteHistory.get(snapshot);
        const saved = profiles.get(profile);
        const previous = recoveryPalette ?? (preferCurrentHeights ? lastColorPalette : saved || lastColorPalette);
        const {entries,unmatched} = matchReliefPalette(previous,trace.palette,reliefPaletteBounds(trace),
            preferCurrentHeights ? saved : undefined);
        $scope.paletteNotice = previous.length && unmatched ?
            ScholastiCADI18n.t('relief.paletteChanged') : '';
        activePalette = {profile,profiles,entries};
        lastColorPalette = entries;
        rememberReliefPalette();
        return entries;
    }

    function rememberReliefPalette() {
        if (!activePalette) return;
        const {profile,profiles,entries} = activePalette;
        if (!profiles.has(profile) && profiles.size >= 8) profiles.delete(profiles.keys().next().value);
        profiles.set(profile,entries.map(entry=>({...entry})));
    }
    $scope.copyReliefDiagnostic = async function() {
        const text = $scope.reliefDiagnostic();
        try {
            await navigator.clipboard.writeText(text);
            $scope.$evalAsync(() => { $scope.copyFeedback = ScholastiCADI18n.t('relief.reportCopied'); });
        } catch (_) {
            const area = $element[0].querySelector('#relief-diagnostic-data');
            area.focus();
            area.select();
            $scope.$evalAsync(() => { $scope.copyFeedback = ScholastiCADI18n.t('relief.reportSelected'); });
        }
    };

    function retryRelief(attempt, failure) {
        const recoverable = ['RELIEF_ENGINE', 'RELIEF_TOPOLOGY', 'RELIEF_COMPLEXITY'];
        if (!recoverable.includes(failure.code)) return false;
        const {engine, resolution} = $scope.draft;
        const preferred = selectEngine();
        const alternate = preferred === 'image' ? 'grid' : 'image';
        const reduced = $scope.reducedResolution;
        const attempted = (motor, reducedResolution) => $scope.reliefAttempts.some(entry =>
            entry.motore === motor && entry.riduzioneAutomatica === reducedResolution);
        let nextEngine = attempt.motore === preferred ? alternate : preferred;
        let nextReduced = reduced;
        let reason = 'alternate-engine';
        const canReduce = resolution === 'auto' && !reduced && Math.max(...attempt.risoluzione) > 256;
        const canSwitch = engine === 'auto' && !attempted(nextEngine, reduced);
        if (!canSwitch || (canReduce && failure.limit?.kind === 'triangles')) {
            if (!canReduce) return false;
            nextEngine = preferred;
            nextReduced = true;
            reason = 'reduced-resolution';
        }
        recoveryPalette ??= lastColorPalette.map(entry => ({...entry}));
        attempt.fallback = {motivo: reason, codice: failure.code, limite: failure.limit?.kind,
            motore: nextEngine, riduzioneAutomatica: nextReduced};
        if (!pendingRecovery) {
            const started = performance.now();
            pendingRecovery = $timeout(() => {
                pendingRecovery = null;
                const latest = $scope.reliefAttempts.at(-1);
                const phase = $scope.tracePending ? 'trace' : 'build';
                const stage = phase === 'trace' ? 'vettorializzazione' : 'costruzione';
                const code = 'RELIEF_RECOVERY_TIMEOUT';
                latest[stage] = {fase: phase, codice: code, errore: 'Automatic recovery timed out',
                    misure: {recoveryMs: rounded(performance.now() - started)}};
                $timeout.cancel(pendingTrace);
                worker?.terminate();
                worker = null;
                fail(ScholastiCADI18n.t('relief.workerStopped'), phase, code);
            }, 15000);
        }
        traceAtResolution(nextReduced, nextEngine, reason);
        return true;
    }

    // The check runs after each new solid, so it never delays the preview. While the
    // minimum changes quickly, only the latest value is measured.
    function requestReliefCheck() {
        checkSequence++;
        $scope.reliefCheckStale = true;
        if (!checking) sendReliefCheck();
    }

    function sendReliefCheck() {
        if (!worker || !result || !$scope.formRelief?.$valid) return;
        checking = true;
        worker.postMessage({type:'check', request:generation, sequence:checkSequence, minWidth:$scope.draft.minWidth});
    }

    function receiveReliefCheck({request,sequence,check}) {
        checking = false;
        if (!result || request !== generation) return;
        if (sequence !== checkSequence) { sendReliefCheck(); return; }
        const format = value => new Intl.NumberFormat(ScholastiCADI18n.getLocale(),
            {numberingSystem:'latn',maximumFractionDigits:2}).format(value);
        $scope.reliefCheckStale = false;
        $scope.reliefCheck = !check ? {failed:true} : {
            count:check.count, limit:format(check.minWidth), positions:check.positions, indices:check.indices,
            width:check.count ? format(Math.max(.1,Math.round(check.narrowest * 10) / 10)) : null,
            path:regionPath(check.rings)
        };
        showThinParts();
    }

    function showThinParts() {
        if (!preview) return;
        if (thinMarker) {
            preview.remove(thinMarker);
            thinMarker.geometry.dispose();
            thinMarker.material.dispose();
            thinMarker = null;
        }
        if ($scope.reliefCheck?.count && !$scope.reliefCheckStale && $scope.draft.highlight) {
            thinMarker = new THREE.Mesh(reliefGeometry($scope.reliefCheck), new THREE.MeshLambertMaterial({
                color:'#ff6a13',flatShading:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
            }));
            preview.add(thinMarker);
        }
        viewport?.render();
    }
    $scope.showThinParts = showThinParts;

    const thickensRelief = () => $scope.draft.mode === 'bw' && $scope.draft.thicken;
    $scope.changeReliefMinimum = () => thickensRelief() ? $scope.buildRelief() : requestReliefCheck();
    // Without the thickening, the engine or the resolution chosen by a retry may no longer be needed.
    $scope.changeReliefThickening = () => $scope.reliefAttempts.length > 1 ? $scope.traceRelief(true) : $scope.buildRelief();
    $scope.showReliefCheck = function() {
        $element[0].querySelector('#relief-print-check').scrollIntoView({block:'nearest'});
        $element[0].querySelector('#relief-print-minimum').focus({preventScroll:true});
    };

    function startWorker() {
        buildingRequest = null;
        checking = false;
        worker = new Worker(vectorReliefWorkerUrl);
        const activeWorker = worker;
        worker.onmessage = ({data}) => $scope.$evalAsync(() => {
            if (worker !== activeWorker) return;
            if (data.type === 'check') { receiveReliefCheck(data); return; }
            if (buildingRequest === data.request) {
                buildingRequest = null;
                dispatchBuild();
            }
            if (generation !== data.request) return;
            if (data.type === 'prepared') {
                preparedCache = {source:raster,key:preparationKey,output:data};
                displayPreparedRaster(data);
                return;
            }
            const attempt = $scope.reliefAttempts.at(-1);
            const stage = data.type === 'build' ? 'costruzione' : 'vettorializzazione';
            attempt[stage] = {misure: formatMetrics(data.metrics), errore: data.error, limite: data.limit,
                fase: data.phase || data.type, codice: data.code, stack: data.stack};
            if (data.trace) {
                attempt.configurazioneEffettiva = data.trace.configuration ?? attempt.configurazioneEffettiva;
                attempt.regioni = data.trace.regions.length;
                attempt.punti = data.trace.regions.reduce((n, region) =>
                    n + region.rings.reduce((sum, ring) => sum + ring.length, 0), 0);
            }
            if (data.error) {
                if (retryRelief(attempt, data)) return;
                fail(ScholastiCADI18n.t(data.messageKey || (data.type === 'build' ? 'relief.buildStopped' : 'relief.traceStopped')),
                    data.type, data.code, data.limit);
                if ($scope.traceData) showReliefPaths($scope.traceData.regions,$scope.traceData.palette);
                return;
            }
            if (data.trace) {
                $scope.tracePending = false;
                $scope.activeReliefColor = null;
                $scope.reliefPointCount = attempt.punti;
                $scope.traceData = data.trace;
                updateWidthLimit();
                $scope.palette = restoreReliefPalette(data.trace);
                showReliefPaths(data.trace.regions,data.trace.palette);
                $scope.buildRelief();
                return;
            }
            cancelRecovery();
            result = data.mesh;
            const regions = result.constructionRegions || $scope.traceData.regions;
            if (regions !== shownRegions) showReliefPaths(regions,
                result.regularization && $scope.draft.mode === 'bw' ? ['#000000','#000000'] : $scope.traceData.palette);
            $scope.busy = false;
            $scope.hasRelief = true;
            showPreview();
            requestReliefCheck();
        });
        worker.onerror = event => {
            event.preventDefault();
            $scope.$evalAsync(() => {
                if (worker !== activeWorker) return;
                worker.terminate();
                worker = null;
                const attempt = $scope.reliefAttempts.at(-1);
                const phase = $scope.tracePending ? 'trace' : 'build';
                const stage = phase === 'trace' ? 'vettorializzazione' : 'costruzione';
                if (attempt) attempt[stage] = {fase: phase, codice: 'RELIEF_INTERNAL',
                    errore: event.message, stack: event.error?.stack};
                fail(ScholastiCADI18n.t('relief.workerStopped'), phase);
            });
        };
    }

    const regionPath = rings => rings.map(ring=>'M'+ring.map(point=>point.join(',')).join('L')+'Z').join(' ');
    function showReliefPaths(regions,palette) {
        shownRegions = regions;
        $scope.paths = regions.map(region => ({
            id:region.id,classIndex:region.color,color:palette[region.color],path:regionPath(region.rings)
        }));
    }

    function geometryFromResult(imported, payload = result) {
        const geometry = reliefGeometry(payload,imported);
        const colorPreview = !imported && !$scope.draft.mono && $scope.draft.mode === 'color';
        if (colorPreview) {
            const swatches = $scope.palette.map(entry => new THREE.Color(entry.color));
            geometry.faces.forEach((face,index)=>{
                if (swatches[payload.colors[index]]) face.color.copy(swatches[payload.colors[index]]);
            });
        }
        return geometry;
    }

    function showPreview() {
        if (!viewport || $scope.reliefView !== 'solid') return;
        removePreview();
        if (!result) return;
        const colorPreview = !$scope.draft.mono && $scope.draft.mode === 'color';
        preview = new THREE.Mesh(geometryFromResult(false), new THREE.MeshLambertMaterial({
            color: colorPreview ? '#eeeeee' : '#6baed6',
            vertexColors: colorPreview ? THREE.FaceColors : THREE.NoColors,
            flatShading: true,
            polygonOffset: !colorPreview,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1
        }));
        if (!colorPreview) {
            const edges = new THREE.EdgesGeometry(preview.geometry,35);
            const source = edges.attributes.position.array;
            const contours = [];
            for (let index=0;index<source.length;index+=6) {
                if (Math.abs(source[index+1]-source[index+4]) < .001)
                    contours.push(...source.subarray(index,index+6));
            }
            edges.dispose();
            const lines = new THREE.BufferGeometry();
            lines.addAttribute('position',new THREE.Float32BufferAttribute(contours,3));
            preview.add(new THREE.LineSegments(lines,new THREE.LineBasicMaterial({
                color:'#153f57',transparent:true,opacity:.46
            })));
        }
        viewport.addMesh(preview);
        showThinParts();
        $scope.reliefPreviewScene = viewport.getScene();
        if (!session.fitted) {
            $scope.fitRelief();
            session.fitted = true;
        }
        viewport.render();
    }

    $scope.fitRelief = function() {
        if (!preview || !viewport) return;
        const bounds = preview.geometry.boundingBox;
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const camera = viewport.getCamera();
        const distance = size.length() * 0.64 / Math.tan(Math.PI / 8) / Math.min(1, camera.aspect);
        viewport.lookAt(center.x, center.y, center.z);
        viewport.setCameraPosition(center.x + distance * .38, center.y + distance * .77, center.z + distance * .52);
    };

    function rasterize(resolution) {
        if (raster?.resolution === resolution) return raster;
        const source = editor && editor.history[editor.index] !== editor.initial ? editor.canvas : bitmap;
        const scale = Math.min(1, Number(resolution) / Math.max(source.width, source.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(source.width * scale));
        canvas.height = Math.max(1, Math.round(source.height * scale));
        const context = canvas.getContext('2d', {willReadFrequently: true});
        context.imageSmoothingQuality = 'high';
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
        const {data: rgba, width, height} = context.getImageData(0, 0, canvas.width, canvas.height);
        return {width, height, rgba, resolution};
    }

    $scope.traceRelief = (preserveHeights = false) => {
        if (!$scope.canCompareRelief()) $scope.compareReliefOriginal = false;
        preferCurrentHeights = preserveHeights;
        traceAtResolution(false);
    };

    function traceAtResolution(reducedResolution, retryEngine, reason) {
        if (!bitmap || stroke) return;
        $timeout.cancel(pendingTrace);
        if (worker) worker.terminate();
        worker = null;
        invalidate();
        if (!reason) {
            cancelRecovery();
            recoveryPalette = null;
            $scope.traceData = null;
            $scope.reliefPointCount = null;
            $scope.paths = [];
            $scope.reliefAttempts = [];
        }
        $scope.traceError = $scope.buildError = '';
        $scope.copyFeedback = '';
        $scope.tracePending = false;
        $scope.busy = false;
        $scope.preparedReady = false;
        $scope.reducedResolution = reducedResolution;
        if (!$scope.formRelief?.$valid) return;
        $scope.busy = ScholastiCADI18n.t('relief.processing');
        $scope.tracePending = true;
        pendingTrace = $timeout(() => {
            try {
                startWorker();
                const {mode, count, threshold, smoothing, minimum, resolution} = $scope.draft;
                const engine = retryEngine || selectEngine();
                const tolerance = engines[engine].levels[$scope.draft.simplification];
                const started = performance.now();
                raster = rasterize(resolution === 'auto' ? (reducedResolution ? '256' : '512') : resolution);
                const {texture,filter,filterStrength,detailLevel} = $scope.draft;
                const preparation = {texture,filter,strength:filterStrength};
                preparationKey = JSON.stringify(preparation);
                const cached = texture && preparedCache?.source === raster && preparedCache.key === preparationKey ?
                    preparedCache.output : null;
                const detailThreshold = detailLevel ?
                    Math.max(minimum,Math.round([0,20,80,320,1280][detailLevel]*(Math.max(raster.width,raster.height)/512)**2)) : minimum;
                $scope.reliefAttempts.push({motore:engine,versioneMotore:engines[engine].name,
                    motivo:reason || 'initial', riduzioneAutomatica:reducedResolution,
                    risoluzione: [raster.width, raster.height],preparazione:preparation,areaMinimaPx2:detailThreshold,
                    configurazioneEffettiva: engine === 'grid'
                        ? {tolleranzaPx: tolerance, rumore: smoothing, areaMinimaPx2: detailThreshold}
                        : {ltres: tolerance, qtres: tolerance, pathomit: 0, colorquantcycles: 1,
                            rightangleenhance: $scope.draft.rightAngle},
                    rasterMs: rounded(performance.now() - started)});
                worker.postMessage({...raster,rgba:cached?.rgba || raster.rgba,preparedCached:!!cached, mode, count, threshold, smoothing,
                    minimum:detailThreshold, preparation, engine, detail: engine === 'grid' ? tolerance : 0, fitting: tolerance,
                    mergeDetails:detailLevel>0,
                    rightAngle: $scope.draft.rightAngle,
                    type: 'trace', request: generation});
            } catch (error) {
                fail(ScholastiCADI18n.t('relief.cannotStart'));
            }
        }, reason || preferCurrentHeights ? 0 : 200);
    }

    $scope.buildRelief = function() {
        if (stroke) return;
        rememberReliefPalette();
        if ($scope.tracePending || $scope.traceError || !$scope.traceData || !worker) {
            if (!worker && bitmap && !$scope.busy && $scope.formRelief?.$valid) $scope.traceRelief();
            return;
        }
        invalidate();
        $scope.buildError = '';
        if (!$scope.formRelief?.$valid || $scope.draft.width > getWidthLimit()) {
            $scope.busy = false;
            return;
        }
        $scope.busy = ScholastiCADI18n.t('relief.building');
        pendingBuild = $timeout(() => {
            queuedBuild = {...geometryOptions(), type: 'build', request: generation};
            dispatchBuild();
        }, 140);
    };

    function dispatchBuild() {
        if (!worker || buildingRequest !== null || !queuedBuild) return;
        buildingRequest = queuedBuild.request;
        worker.postMessage(queuedBuild);
        queuedBuild = null;
    }

    function geometryOptions() {
        const {width, base, invert, mode, extrusion, type, minWidth} = $scope.draft;
        return {width, base, invert: mode === 'bw' && invert,
            ...(thickensRelief() ? {minWidth} : {}),
            ...(mode === 'color' && type !== 'single' ? {split:true} : {}),
            heights: mode === 'bw' ? [extrusion, 0] : $scope.palette.map(entry => entry.height)};
    }

    $scope.toggleReliefMonochrome = () => { $scope.draft.mono = !$scope.draft.mono; showPreview(); };
    $scope.changeReliefType = () => {
        if (result && !!result.parts === ($scope.draft.type !== 'single')) return;
        $scope.buildRelief();
    };
    $scope.insertRelief = function() {
        if (!result || stroke || $scope.busy || !$scope.formRelief?.$valid || $scope.draft.width > getWidthLimit()) return;
        const trace = {
            ...$scope.traceData,
            ...(result.constructionRegions ? {constructionRegions: result.constructionRegions} : {}),
            ...(result.regularization ? {regularization:result.regularization} : {}),
            conversion: {
                mode: $scope.draft.mode, count: $scope.draft.count, threshold: $scope.draft.threshold,
                smoothing: $scope.draft.smoothing, minimum: $scope.draft.minimum,
                preparation:{texture:$scope.draft.texture,filter:$scope.draft.filter,
                    strength:$scope.draft.filterStrength,detailLevel:$scope.draft.detailLevel},
                resolution: Math.max($scope.traceData.width, $scope.traceData.height),
                simplification: Number($scope.draft.simplification),
                ...($scope.traceData.engine?.startsWith('imagetracer') ? {rightAngle: $scope.draft.rightAngle} : {})
            },
            parameters: {...geometryOptions(), ...($scope.draft.mode === 'color' ? {type:$scope.draft.type} : {})}
        };
        const parts = result.parts || [result];
        const objects = parts.map(part => {
            const geometry = geometryFromResult(true,part);
            const center = geometry.boundingBox.getCenter(new THREE.Vector3());
            geometry.center();
            geometry.computeBoundingBox();
            const color = result.parts && $scope.draft.type === 'colors' ? (trace.palette[part.color] || '#d2dbe3') : neutral;
            const object = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({color, flatShading:true}));
            object.castShadow = true;
            object.position.copy(center);
            object.userData.vectorRelief = result.parts ? {...trace, partColor:part.color,
                regions:trace.regions.filter(region=>region.color===part.color),
                constructionRegions:trace.constructionRegions.filter(region=>region.color===part.color)}
                : {...trace,frameCenter:center.toArray()};
            return object;
        });
        if (result.parts) objects.forEach(object => { object.userData.vectorRelief.batch = objects[0].uuid; });
        $scope.closeRelief();
        modeler.addImportedObjects(objects);
        objects.forEach(object => $scope.$root.$broadcast('objectLoaded', {object}));
        modeler.render();
    };

    $scope.closeRelief = function() {
        if (!session) return;
        imageGeneration++;
        $timeout.cancel(pendingTrace);
        cancelRecovery();
        invalidate();
        $scope.reliefCheck = null;
        disposeViewport();
        $scope.reliefPreviewScene = null;
        if (worker) worker.terminate();
        worker = null;
        raster = null;
        preparedCache = null;
        displayedPreparation = null;
        $element[0].querySelector('#relief-prepared-raster').width = 1;
        bitmap?.close();
        bitmap = null;
        if (editor) editor.canvas.width = editor.canvas.height = 1;
        $scope.rasterAspect = 1;
        editor = stroke = null;
        $scope.rasterDrawing = false;
        if ($scope.sourceUrl) URL.revokeObjectURL($scope.sourceUrl);
        $scope.sourceUrl = '';
        $scope.reliefOpen = false;
        $scope.traceData = null;
        $scope.reliefPointCount = null;
        $scope.paths = [];
        $scope.palette = [];
        $scope.busy = false;
        $scope.reducedResolution = false;
        $scope.imageName = '';
        const fileInput = $element[0].querySelector('#relief-file');
        if (fileInput) fileInput.value = '';
        modeler.disableRender = session.disableRender;
        document.removeEventListener('keydown', onWorkspaceEscape, true);
        modeler.showVectorReliefPanelFlag = false;
        if (session.orbitEnabled) modeler.orbit?.enable();
        if (session.wasAnimating) modeler.startAnimation();
        else modeler.render();
        session = null;
        document.getElementById('open-vector-relief')?.focus();
    };

    $scope.$on('openVectorRelief', () => {
        if ($scope.reliefOpen || !modeler.scene) return;
        session = {disableRender: modeler.disableRender, wasAnimating: !!modeler.animationframe,
            orbitEnabled: modeler.orbit?.enabled, fitted: false};
        modeler.showVectorReliefPanelFlag = true;
        modeler.disableRender = true;
        modeler.stopAnimation();
        modeler.orbit?.disable();
        document.addEventListener('keydown', onWorkspaceEscape, true);
        $scope.reliefOpen = true;
        $scope.traceError = $scope.buildError = $scope.viewportError = '';
        $scope.reliefAttempts = [];
        $scope.palette = [];
        $scope.reliefView = 'solid';
        $scope.rasterAspect = 1;
        $scope.rasterMode = 'prepared';
        $scope.compareReliefOriginal = false;
        $scope.preparedReady = false;
        $scope.filteredReliefRasterDiffers = false;
        $scope.rasterPen = {tool:'pen',color:'#202020',size:12,tolerance:24};
        $scope.reliefColorTool = 'pen';
        $scope.reliefHelp = null;
        $scope.reliefReferencesVisible = false;
        $scope.activeReliefColor = null;
        $element[0].querySelectorAll('.relief-disclosure').forEach(details => { details.open = false; });
        $scope.zoomRelief(0);
        $scope.draft = {mode: 'bw', engine: 'auto', rightAngle: true,
            threshold: 128, count: 5, resolution: 'auto',
            ...neutralPreparation,filter:'bilateral',filterStrength:35,
            extrusion: 3, base: 2, width: 100, mono: false, invert: false, type:'single',
            minWidth: .8, highlight: true, thicken: false};
        $scope.reliefWidthAdjusted = false;
        updateWidthLimit();
        $timeout(() => $element[0].querySelector('.relief-empty button')?.focus());
    });
    $scope.$watch(() => modeler.scene, (scene, previous) => {
        if ($scope.reliefOpen && scene !== previous) $scope.closeRelief();
    });
    $scope.$on('$destroy', $scope.closeRelief);
    function onWorkspaceEscape(event) {
        if (event.key !== 'Escape') return;
        const selectOpen = CSS.supports('selector(select:open)')
            ? $element[0].querySelector('select:open') : event.target.matches?.('select.relief-select');
        if (selectOpen) return;
        event.preventDefault();
        event.stopPropagation();
        $scope.$evalAsync(() => {
            if ($scope.rasterMode === 'manual' && !$scope.compareReliefOriginal && $scope.rasterPen.tool === 'pipette') {
                const tool = $scope.reliefColorTool ?? 'pen';
                $scope.chooseRasterTool(tool);
                $element[0].querySelector('#relief-raster-tool-' + tool)?.focus();
            } else if ($scope.reliefHelp && $element[0].querySelector('#relief-info-' + $scope.reliefHelp)?.getClientRects().length) {
                const key = $scope.reliefHelp;
                $scope.reliefHelp = null;
                $element[0].querySelector('#relief-info-' + key)?.focus();
            } else $scope.closeRelief();
        });
    }

    $scope.reliefKey = function(event) {
        event.stopPropagation();
        if (event.target.closest('.relief-raster-pane') && (event.ctrlKey || event.metaKey) &&
            !event.target.matches('input') && ['z','y'].includes(event.key.toLowerCase())) {
            event.preventDefault();
            $scope.moveRasterHistory(event.shiftKey || event.key.toLowerCase() === 'y' ? 1 : -1);
        }
        if (event.key === 'Tab') {
            const focusable = [...$element[0].querySelectorAll('button, input, select, summary, [tabindex]')]
                .filter(item => !item.disabled && item.tabIndex >= 0 && item.getClientRects().length);
            const boundary = event.shiftKey ? focusable[0] : focusable.at(-1);
            if (document.activeElement === boundary) {
                event.preventDefault();
                (event.shiftKey ? focusable.at(-1) : focusable[0])?.focus();
            }
        }
    };

    $scope.readReliefImage = async function(file) {
        if (stroke) return;
        lastColorPalette = [];
        paletteHistory = new WeakMap();
        activePalette = null;
        $scope.paletteNotice = '';
        const request = ++imageGeneration;
        $timeout.cancel(pendingTrace);
        cancelRecovery();
        worker?.terminate();
        worker = null;
        invalidate();
        $scope.reliefCheck = null;
        raster = null;
        preparedCache = null;
        displayedPreparation = null;
        bitmap?.close();
        bitmap = null;
        editor = stroke = null;
        $scope.rasterDrawing = false;
        if ($scope.sourceUrl) URL.revokeObjectURL($scope.sourceUrl);
        $scope.sourceUrl = '';
        $scope.traceData = null;
        $scope.reliefPointCount = null;
        $scope.paths = [];
        $scope.palette = [];
        $scope.imageName = '';
        $scope.traceError = $scope.buildError = '';
        $scope.reliefAttempts = [];
        $scope.busy = ScholastiCADI18n.t('relief.loading');
        let decoded;
        try {
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) {
                throw Object.assign(Error('Unsupported relief image'), {code: 'RELIEF_IMAGE_FORMAT'});
            }
            decoded = await createImageBitmap(file);
            if (request !== imageGeneration) return;
            bitmap = decoded;
            decoded = null;
            $scope.$evalAsync(() => {
                if (request !== imageGeneration) return;
                $scope.sourceUrl = URL.createObjectURL(file);
                editor = new ReliefRasterEditor($element[0].querySelector('#relief-working-raster'),bitmap);
                $scope.rasterAspect = bitmap.width/bitmap.height;
                updateWidthLimit();
                rasterHistoryState();
                Object.assign($scope.draft,neutralPreparation);
                $scope.rasterMode = 'prepared';
                $scope.compareReliefOriginal = false;
                $scope.filteredReliefRasterDiffers = false;
                $scope.imageName = file.name;
                $scope.selectReliefView($scope.reliefView);
                $scope.zoomRelief(0);
                session.fitted = false;
                viewport?.stopRenderLoop();
                $scope.traceRelief();
                if (!$scope.formRelief?.$valid) $scope.busy = false;
            });
        } catch (error) {
            $scope.$evalAsync(() => {
                if (request === imageGeneration) {
                    const key = error.code === 'RELIEF_IMAGE_FORMAT' ? 'relief.invalidFile' : 'relief.unreadable';
                    fail(ScholastiCADI18n.t(key), 'trace', 'RELIEF_IMAGE_READ');
                }
            });
        } finally {
            decoded?.close();
        }
    };
});

sugarcadApp.directive('vectorReliefFile', function() {
    return {link(scope, element) {
        const change = () => {
            const [file] = element[0].files;
            if (file) scope.$apply(() => scope.readReliefImage(file));
            element[0].value = '';
        };
        element.on('change', change);
        scope.$on('$destroy', () => element.off('change', change));
    }};
});

sugarcadApp.directive('vectorReliefRaster', function() {
    return {link(scope, element) {
        const events = ['pointerdown','pointermove','pointerup','pointerleave','pointercancel','lostpointercapture'];
        events.forEach(type => element[0].addEventListener(type,scope.rasterPointer));
        scope.$on('$destroy',() => events.forEach(type => element[0].removeEventListener(type,scope.rasterPointer)));
    }};
});

sugarcadApp.directive('vectorReliefDrop', function() {
    return {link(scope, element) {
        const node = element[0];
        const handle = event => {
            if (!Array.from(event.dataTransfer.types).includes('Files')) return;
            event.preventDefault();
            event.stopPropagation();
            if (scope.sourceUrl || scope.busy) return;
            if (event.type === 'dragover') event.dataTransfer.dropEffect = 'copy';
            else if (event.dataTransfer.files[0]) scope.$apply(()=>scope.readReliefImage(event.dataTransfer.files[0]));
        };
        node.addEventListener('dragover',handle);
        node.addEventListener('drop',handle);
        scope.$on('$destroy',()=>{
            node.removeEventListener('dragover',handle);
            node.removeEventListener('drop',handle);
        });
    }};
});

sugarcadApp.directive('vectorReliefMap', function() {
    return {link(scope, element) {
        scope.$watch('traceData', trace => {
            if (trace) element[0].setAttribute('viewBox', `0 0 ${trace.width} ${trace.height}`);
        });
    }};
});
