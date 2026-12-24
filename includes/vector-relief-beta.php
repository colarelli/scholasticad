<?php
function relief_range_004($id, $model, $min, $max, $step, $change, $unit = '', $hint = '') {
    $id = htmlspecialchars($id, ENT_QUOTES);
    $unit = htmlspecialchars($unit, ENT_QUOTES);
    $hintText = $hint ? "[[i18n.t('" . htmlspecialchars($hint, ENT_QUOTES) . "')]]" : '';
    $hintAttrs = $hint ? 'ng-attr-title="' . $hintText . '" ng-attr-aria-description="' . $hintText . '"' : '';
    $maxAttr = is_numeric($max) ? 'max="' . $max . '"' : 'ng-attr-max="[[' . $max . ']]"';
    ?>
    <div class="inspector-thumb-value" inspector-thumb-value inspector-drag-on-release="true">
        <input class="range-slider__range" type="range" min="<?= $min ?>" <?= $maxAttr ?> step="<?= $step === 'any' ? '0.01' : $step ?>"
            ng-model="<?= $model ?>" ng-change="<?= $change ?>()" aria-labelledby="<?= $id ?>-label" <?= $hintAttrs ?>>
        <span class="inspector-thumb-value-box<?= $unit ? '' : ' is-unitless' ?>">
            <input id="<?= $id ?>" class="inspector-thumb-value-number" type="number" min="<?= $min ?>" <?= $maxAttr ?>
                step="<?= $step ?>" required ng-model="<?= $model ?>" ng-change="<?= $change ?>()" aria-labelledby="<?= $id ?>-label" <?= $hintAttrs ?>>
            <?php if ($unit): ?><span class="pyramid-inspector-v1-unit"><?= $unit ?></span><?php endif; ?>
        </span>
    </div>
    <?php
}
function relief_zoom_005($pane) {
    $suffix = $pane === 'raster' ? 'Raster' : 'Areas';
    $prefix = $pane === 'raster' ? 'raster' : 'areas';
    ?>
    <div class="relief-zoom" ng-show="sourceUrl" role="group" ng-attr-aria-label="[[i18n.t('relief.zoom<?= $suffix ?>')]]">
        <button type="button" class="btn btn-default" ng-attr-aria-label="[[i18n.t('relief.<?= $prefix ?>ZoomOut')]]" ng-disabled="reliefZoom === 1" ng-click="zoomRelief(-1)">−</button>
        <button type="button" class="btn btn-default" ng-attr-aria-label="[[i18n.t('relief.<?= $prefix ?>ZoomFit')]]" ng-click="zoomRelief(0)">[[reliefZoom * 100]]%</button>
        <button type="button" class="btn btn-default" ng-attr-aria-label="[[i18n.t('relief.<?= $prefix ?>ZoomIn')]]" ng-disabled="reliefZoom === 4" ng-click="zoomRelief(1)">+</button>
    </div>
<?php }
function relief_info_button($key, $labelKey) {
    $labelKey = htmlspecialchars($labelKey, ENT_QUOTES);
    ?>
    <button type="button" class="ss-reference-info relief-info" id="relief-info-<?= $key ?>"
        ng-attr-aria-label="[[i18n.t('relief.info', {label: i18n.t('<?= $labelKey ?>')})]]"
        ng-attr-title="[[i18n.t('relief.info', {label: i18n.t('<?= $labelKey ?>')})]]" aria-controls="relief-help-<?= $key ?>"
        ng-attr-aria-expanded="[[reliefHelp === '<?= $key ?>']]" ng-click="toggleReliefHelp('<?= $key ?>')">i</button>
    <?php
}
function relief_info_note($key, $descriptionKey) { ?>
    <p class="ss-reference-note relief-info-note" id="relief-help-<?= $key ?>" ng-show="reliefHelp === '<?= $key ?>'">
        [[i18n.t('<?= htmlspecialchars($descriptionKey, ENT_QUOTES) ?>')]]
    </p>
<?php }
?>
<section id="vector-relief-panel" class="overlay-panel" ng-controller="vectorReliefController"
    ng-show="reliefOpen" ng-class="{on: reliefOpen}" ng-cloak role="dialog" aria-modal="true"
    aria-labelledby="vector-relief-title" ng-keydown="reliefKey($event)">
    <form class="content relief-workspace" name="formRelief" novalidate>
        <input id="relief-file" class="sr-only" type="file" tabindex="-1" vector-relief-file accept="image/png,image/jpeg,image/webp">
        <main class="relief-work-area">
            <header class="relief-work-header"><h2 id="vector-relief-title">[[i18n.t('relief.title')]]</h2></header>
            <div class="relief-canvases">
                <section class="relief-raster-pane" ng-attr-aria-label="[[i18n.t('relief.image')]]">
                    <header class="relief-pane-header relief-raster-header" role="group" ng-attr-aria-label="[[i18n.t('relief.imageModes')]]">
                        <div class="relief-switch relief-raster-modes">
                            <button type="button" class="btn btn-default" ng-disabled="rasterDrawing || !sourceUrl"
                                ng-attr-aria-pressed="[[rasterMode==='prepared']]" ng-attr-title="[[i18n.t('relief.showImage')]]"
                                ng-click="selectRasterMode('prepared')"><i class="ti-image" aria-hidden="true"></i> [[i18n.t('relief.image')]]</button>
                            <button type="button" class="btn btn-default" ng-disabled="rasterDrawing || !sourceUrl"
                                ng-attr-aria-pressed="[[rasterMode==='manual']]" ng-attr-title="[[i18n.t('relief.editImage')]]"
                                ng-click="selectRasterMode('manual')"><i class="ti-pencil" aria-hidden="true"></i> [[i18n.t('relief.edit')]]</button>
                            <button type="button" class="btn btn-default" ng-disabled="rasterDrawing || !sourceUrl"
                                ng-attr-aria-pressed="[[rasterMode==='simplify']]"
                                ng-attr-aria-description="[[hasReliefSimplification() ? i18n.t('relief.simplificationOn') : undefined]]"
                                ng-attr-title="[[hasReliefSimplification() ? i18n.t('relief.simplificationOn') : i18n.t('relief.simplificationHint')]]"
                                ng-click="selectRasterMode('simplify')"><i class="ti-wand" aria-hidden="true"></i> [[i18n.t('relief.simplify')]]<span ng-if="hasReliefSimplification()" class="relief-simplification-indicator" aria-hidden="true"></span></button>
                        </div>
                    </header>
                    <div class="relief-raster-tools relief-context" ng-show="sourceUrl && rasterMode==='manual'">
                        <div class="relief-drawing-toolbar">
                            <div role="group" ng-attr-aria-label="[[i18n.t('relief.drawingTools')]]" class="relief-tool-group">
                                <button ng-repeat="tool in rasterTools" type="button" class="btn btn-default"
                                    ng-attr-id="relief-raster-tool-[[tool.id]]"
                                    ng-attr-aria-pressed="[[rasterPen.tool === tool.id]]" ng-attr-aria-label="[[i18n.t(tool.labelKey)]]" ng-attr-title="[[i18n.t(tool.labelKey)]]"
                                    ng-disabled="compareReliefOriginal || rasterDrawing"
                                    ng-click="chooseRasterTool(tool.id)"><i ng-class="tool.icon" aria-hidden="true"></i></button>
                            </div>
                            <div role="group" ng-attr-aria-label="[[i18n.t('relief.imageHistory')]]" class="relief-tool-group">
                                <button type="button" class="btn btn-default" ng-attr-aria-label="[[i18n.t('relief.undoImage')]]" ng-attr-title="[[i18n.t('relief.undoImage')]]"
                                    ng-click="moveRasterHistory(-1)" ng-disabled="!rasterUndo || rasterDrawing || compareReliefOriginal"><i class="ti-back-left" aria-hidden="true"></i></button>
                                <button type="button" class="btn btn-default" ng-attr-aria-label="[[i18n.t('relief.redoImage')]]" ng-attr-title="[[i18n.t('relief.redoImage')]]"
                                    ng-click="moveRasterHistory(1)" ng-disabled="!rasterRedo || rasterDrawing || compareReliefOriginal"><i class="ti-back-right" aria-hidden="true"></i></button>
                            </div>
                            <div class="relief-tool-group">
                                <button type="button" class="btn btn-default" ng-attr-title="[[i18n.t('relief.restoreImage')]]" ng-attr-aria-label="[[i18n.t('relief.restoreImage')]]"
                                    ng-click="resetRaster()" ng-disabled="!reliefRasterEdited || rasterDrawing || compareReliefOriginal"><i class="ti-reload" aria-hidden="true"></i></button>
                            </div>
                        </div>
                        <fieldset class="relief-pen-settings pyramid-inspector-v2" ng-disabled="compareReliefOriginal">
                            <label ng-show="rasterPen.tool === 'pen' || rasterPen.tool === 'fill'"><input type="color" ng-model="rasterPen.color"> [[i18n.t('meshProperties.color')]]</label>
                            <div class="relief-pen-range" ng-if="rasterPen.tool === 'pen' || rasterPen.tool === 'eraser'">
                                <label for="relief-brush-size" id="relief-brush-size-label">[[i18n.t('relief.stroke')]]</label>
                                <?php relief_range_004('relief-brush-size', 'rasterPen.size', 1, 80, '1', 'hideReliefBrush', 'px'); ?>
                            </div>
                            <div class="relief-pen-range" ng-if="rasterPen.tool === 'fill'">
                                <label for="relief-fill-tolerance" id="relief-fill-tolerance-label">[[i18n.t('relief.tolerance')]]</label>
                                <?php relief_range_004('relief-fill-tolerance', 'rasterPen.tolerance', 0, 100, '1', 'hideReliefBrush'); ?>
                            </div>
                            <span ng-show="rasterPen.tool === 'pipette'">[[i18n.t('relief.sample')]]</span>
                        </fieldset>
                    </div>
                    <div class="relief-simplification relief-context pyramid-inspector-v2" ng-show="sourceUrl && rasterMode==='simplify'">
                        <div class="relief-row"><label id="relief-texture-label" for="relief-texture" ng-attr-title="[[i18n.t('relief.textureHint')]]">[[i18n.t('relief.texture')]]</label>
                            <?php relief_range_004('relief-texture','draft.texture',0,4,'1','traceRelief','',
                                'relief.textureHint'); ?>
                        </div>
                        <div class="relief-row"><label id="relief-details-level-label" for="relief-details-level" ng-attr-title="[[i18n.t('relief.detailsHint')]]">[[i18n.t('relief.details')]]</label>
                            <?php relief_range_004('relief-details-level','draft.detailLevel',0,4,'1','traceRelief','',
                                'relief.detailsHint'); ?>
                        </div>
                        <div class="relief-row"><label for="relief-simplification" ng-attr-title="[[i18n.t('relief.contoursHint')]]">[[i18n.t('relief.contours')]]</label>
                            <select id="relief-simplification" class="relief-select cad-select" ng-model="draft.simplification" ng-change="traceRelief()"
                                ng-attr-aria-description="[[i18n.t('relief.contoursHint')]]" ng-attr-title="[[i18n.t('relief.contoursHint')]]">
                                <option value="0">[[i18n.t('relief.faithful')]]</option><option value="1">[[i18n.t('relief.balanced')]]</option>
                                <option value="2">[[i18n.t('relief.simpler')]]</option><option value="3">[[i18n.t('relief.simplest')]]</option>
                            </select>
                        </div>
                        <div class="relief-simplification-actions">
                            <button type="button" class="btn btn-default" ng-attr-aria-label="[[i18n.t('relief.resetOptions')]]" ng-attr-title="[[i18n.t('relief.resetOptions')]]"
                                ng-click="resetReliefSimplification()" ng-disabled="!canResetReliefSimplification()"><i class="ti-reload" aria-hidden="true"></i> [[i18n.t('relief.reset')]]</button>
                        </div>
                    </div>
                    <div class="relief-image-frame" tabindex="0" role="region" ng-attr-aria-label="[[i18n.t('relief.imagePreview')]]" vector-relief-drop>
                        <div class="relief-image-stage relief-raster-stage"
                             ng-attr-style="--raster-aspect:[[rasterAspect]];width:[[reliefZoom*100]]%;height:[[reliefZoom*100]]%">
                            <img ng-if="sourceUrl" ng-show="compareReliefOriginal" ng-src="[[sourceUrl]]" ng-attr-alt="[[i18n.t('relief.original')]]">
                            <canvas id="relief-working-raster" vector-relief-raster
                                ng-show="sourceUrl && !compareReliefOriginal && (rasterMode==='manual' || !draft.texture)"
                                ng-attr-tabindex="[[rasterMode==='manual' ? 0 : undefined]]"
                                ng-attr-data-tool="[[rasterMode==='manual' ? rasterPen.tool : undefined]]"
                                role="img" ng-attr-aria-label="[[rasterMode==='manual' ? i18n.t('relief.workingEditable') : i18n.t('relief.working')]]"></canvas>
                            <canvas id="relief-prepared-raster" ng-show="sourceUrl && rasterMode!=='manual' && !compareReliefOriginal && draft.texture && preparedReady" role="img" ng-attr-aria-label="[[i18n.t('relief.processed')]]"></canvas>
                            <p ng-if="sourceUrl && rasterMode!=='manual' && !compareReliefOriginal && draft.texture && !preparedReady">[[traceError || i18n.t('relief.preparing')]]</p>
                            <span class="relief-brush-outline" hidden aria-hidden="true"></span>
                            <div class="relief-empty" ng-if="!sourceUrl">
                                <i class="ti-image" aria-hidden="true"></i>
                                <button type="button" class="btn btn-raised" ng-click="chooseReliefFile()">[[i18n.t('relief.load')]]</button>
                                <span>[[i18n.t('relief.drop')]]</span>
                                <small>[[i18n.t('relief.formats')]]</small>
                            </div>
                        </div>
                    </div>
                    <div class="relief-raster-navigation" ng-show="sourceUrl">
                        <button type="button" class="btn btn-default relief-compare-raster" ng-show="canCompareRelief()"
                            ng-disabled="rasterDrawing" ng-attr-aria-pressed="[[compareReliefOriginal]]" ng-click="toggleReliefOriginal()">
                            <i class="ti-image" aria-hidden="true"></i> [[i18n.t(compareReliefOriginal ? 'relief.compareEdited' : 'relief.compareOriginal')]]
                        </button>
                        <?php relief_zoom_005('raster'); ?>
                    </div>
                </section>
                <section ng-attr-aria-label="[[i18n.t('relief.result')]]">
                    <header class="relief-pane-header relief-views" role="group" ng-attr-aria-label="[[i18n.t('relief.resultView')]]">
                        <h3 ng-if="!sourceUrl">[[i18n.t('relief.preview3d')]]</h3>
                        <div class="relief-switch" ng-if="sourceUrl">
                            <button type="button" class="btn btn-default"
                                ng-attr-aria-pressed="[[reliefView === 'vector']]" ng-click="selectReliefView('vector')">[[i18n.t('relief.areas')]]</button>
                            <button type="button" class="btn btn-default"
                                ng-attr-aria-pressed="[[reliefView === 'solid']]" ng-click="selectReliefView('solid')">[[i18n.t('relief.preview3d')]]</button>
                        </div>
                    </header>
                    <div class="relief-image-frame" ng-show="reliefView === 'vector'" tabindex="0" role="region" ng-attr-aria-label="[[i18n.t('relief.scrollAreas')]]">
                        <div class="relief-image-stage" ng-style="reliefZoomStyle">
                            <svg ng-if="traceData" class="relief-map" ng-class="{'relief-highlighted': activeReliefColor != null}"
                                vector-relief-map role="img" ng-attr-aria-label="[[i18n.t('relief.areaMap')]]">
                                <path ng-repeat="region in paths track by region.id" ng-attr-d="[[region.path]]"
                                    ng-attr-fill="[[region.color]]" fill-rule="evenodd"
                                    ng-class="{'relief-region-active': activeReliefColor === region.classIndex, 'relief-region-selectable': draft.mode === 'color'}"
                                    ng-click="draft.mode === 'color' && pickReliefColor(region.classIndex, true)"></path>
                            </svg>
                            <svg ng-if="traceData && reliefCheck.count && !reliefCheckStale && draft.highlight" class="relief-thin-map" vector-relief-map aria-hidden="true">
                                <path class="relief-thin-part" ng-attr-d="[[reliefCheck.path]]" fill-rule="evenodd"></path>
                            </svg>
                            <p ng-if="!traceData && !busy && !traceError">[[i18n.t('relief.awaitContours')]]</p>
                            <p ng-if="!traceData && busy">[[i18n.t('relief.processing')]]</p>
                            <p ng-if="!traceData && traceError">[[i18n.t('relief.conversionStopped')]]</p>
                            <p ng-if="traceData && !traceData.regions.length">[[i18n.t('relief.noAreas')]]</p>
                        </div>
                    </div>
                    <div ng-show="reliefView === 'solid'" class="preview-area relief-solid-view">
                        <div class="canvas" ng-attr-aria-label="[[i18n.t('relief.interactivePreview')]]"></div>
                        <div class="relief-empty relief-result-empty" ng-if="!sourceUrl">
                            <img src="img/relief-vector.svg" alt="">
                            <span>[[i18n.t('relief.previewEmpty')]]</span>
                        </div>
                        <p ng-if="sourceUrl && !hasRelief && !busy && !buildError && !viewportError">[[i18n.t('relief.previewPending')]]</p>
                        <p ng-if="buildError || viewportError">[[i18n.t('relief.previewUnavailable')]]</p>
                        <div class="panels-buttons relief-preview-tools" ng-if="sourceUrl" role="group" ng-attr-aria-label="[[i18n.t('relief.navigation3d')]]">
                            <div class="btn-group-vertical">
                                <button type="button" class="btn btn-default tools-button home" ng-click="fitRelief()" ng-attr-aria-label="[[i18n.t('relief.fit3d')]]" ng-attr-title="[[i18n.t('relief.fit3d')]]"><div class="home-icon-container"></div></button>
                                <button type="button" class="btn btn-default tools-button show-scene-toggle" ng-class="{activeOn:reliefReferencesVisible}"
                                    ng-click="toggleReliefReferences()" ng-disabled="!sceneObjects.length" ng-attr-aria-pressed="[[reliefReferencesVisible]]"
                                    ng-attr-aria-label="[[i18n.t('relief.showSolids')]]" ng-attr-title="[[i18n.t('relief.showSolids')]]"><div class="show-scene-icon-container"></div></button>
                                <button type="button" class="btn btn-default tools-button zoom-button zoom-in" ng-click="zoomRelief3D('+')" ng-attr-aria-label="[[i18n.t('relief.zoomIn3d')]]"><div class="zoom-icon-container"></div></button>
                                <button type="button" class="btn btn-default tools-button zoom-button zoom-out" ng-click="zoomRelief3D('-')" ng-attr-aria-label="[[i18n.t('relief.zoomOut3d')]]"><div class="zoom-icon-container"></div></button>
                            </div>
                        </div>
                        <button type="button" ng-if="sourceUrl && draft.mode === 'color' && hasRelief"
                            class="btn btn-default relief-preview-color" ng-attr-aria-pressed="[[draft.mono]]"
                            ng-click="toggleReliefMonochrome()">[[i18n.t('relief.oneColor')]]</button>
                    </div>
                    <div class="relief-raster-navigation relief-result-navigation" ng-show="sourceUrl">
                        <button type="button" class="btn btn-default relief-thin-legend" ng-class="{'is-stale':reliefCheckStale}"
                            ng-if="reliefCheck.count && draft.highlight" ng-attr-title="[[i18n.t('relief.printTitle')]]" ng-click="showReliefCheck()">
                            <span class="relief-thin-swatch" aria-hidden="true"></span> [[i18n.t('relief.printLegend', {limit: reliefCheck.limit, count: reliefCheck.count})]]
                        </button>
                        <div class="relief-zoom-slot" ng-show="reliefView === 'vector'"><?php relief_zoom_005('campiture'); ?></div>
                    </div>
                </section>
            </div>
        </main>

        <aside class="side-controls relief-controls pyramid-inspector-v2" ng-attr-aria-label="[[i18n.t('relief.controls')]]">
            <section class="pyramid-inspector-v1-section" ng-if="!sourceUrl">
                <h3>[[i18n.t('relief.start')]]</h3>
                <p>[[i18n.t('relief.startHelp')]]</p>
            </section>
            <div ng-show="sourceUrl">
            <section class="pyramid-inspector-v1-section">
                <h3>[[i18n.t('relief.image')]]</h3>
                <div class="relief-upload">
                    <button type="button" class="btn btn-default btn-raised" ng-disabled="rasterDrawing" ng-click="chooseReliefFile()">[[i18n.t('relief.replaceImage')]]</button>
                    <span class="relief-filename" ng-attr-title="[[imageName]]" ng-bind="imageName"></span>
                </div>
                <div class="relief-row">
                    <label for="relief-mode">[[i18n.t('relief.mode')]]</label>
                    <select id="relief-mode" class="relief-select cad-select" ng-model="draft.mode" ng-change="traceRelief()">
                        <option value="bw">[[i18n.t('relief.bw')]]</option><option value="color">[[i18n.t('relief.colorMode')]]</option>
                    </select>
                </div>
                <div ng-if="draft.mode === 'bw'">
                    <div class="relief-row">
                        <label id="relief-threshold-label" for="relief-threshold" ng-attr-title="[[i18n.t('relief.thresholdHint')]]">[[i18n.t('relief.threshold')]]</label>
                        <?php relief_range_004('relief-threshold', 'draft.threshold', 1, 255, '1', 'traceRelief'); ?>
                    </div>
                    <label class="relief-check"><input class="cad-choice" type="checkbox" ng-model="draft.invert" ng-change="buildRelief()"> [[i18n.t('relief.invert')]]</label>
                    <p>[[draft.invert ? 'Le zone chiare si alzano.' : 'Le zone scure si alzano.']]</p>
                </div>
                <div class="relief-row" ng-if="draft.mode === 'color'">
                    <label id="relief-count-label" for="relief-count">[[i18n.t('relief.count')]]</label>
                    <?php relief_range_004('relief-count', 'draft.count', 2, 8, '1', 'traceRelief'); ?>
                </div>
            </section>

            <section class="pyramid-inspector-v1-section">
                <h3>[[i18n.t('relief.shape')]]</h3>
                <div ng-if="draft.mode === 'color'">
                    <label for="relief-type">[[i18n.t('relief.type')]]</label>
                    <select id="relief-type" class="relief-select cad-select" ng-model="draft.type" ng-change="changeReliefType()">
                        <option value="single">[[i18n.t('relief.single')]]</option>
                        <option value="parts">[[i18n.t('relief.parts')]]</option>
                        <option value="colors">[[i18n.t('relief.colors')]]</option>
                    </select>
                    <p ng-bind="i18n.t(reliefTypeHelp[draft.type])"></p>
                    <p ng-if="draft.type !== 'single' && draft.base > 0">[[i18n.t('relief.separateBase')]]</p>
                    <p ng-if="paletteNotice" role="status" ng-bind="paletteNotice"></p>
                </div>
                <div ng-if="traceData && draft.mode === 'color'">
                    <div class="relief-row" ng-repeat="entry in palette track by $index">
                        <button type="button" class="relief-color-button" ng-attr-id="relief-color-[[$index]]"
                            ng-attr-title="[[entry.color]]" ng-attr-aria-pressed="[[activeReliefColor === $index]]" ng-click="pickReliefColor($index, false)">
                            <span class="relief-swatch" ng-style="{'background-color': entry.color}" aria-hidden="true"></span>[[i18n.t('relief.colorNumber', {index: $index + 1})]]
                        </button>
                        <span class="sr-only" ng-attr-id="relief-height-[[$index]]-label">[[i18n.t('relief.colorHeightMm', {index: $index + 1})]]</span>
                        <?php relief_range_004('relief-height-[[$index]]', 'entry.height', 0, 40, 'any', 'buildRelief', 'mm'); ?>
                    </div>
                </div>
                <div class="relief-row" ng-if="draft.mode === 'bw'">
                    <label id="relief-extrusion-label" for="relief-extrusion">[[i18n.t('meshProperties.parameter.height')]]</label>
                    <?php relief_range_004('relief-extrusion', 'draft.extrusion', 0, 40, 'any', 'buildRelief', 'mm'); ?>
                </div>
                <div class="relief-row">
                    <label id="relief-width-label" for="relief-width">[[i18n.t('meshProperties.parameter.width')]]</label>
                    <?php relief_range_004('relief-width', 'draft.width', 0.01, 'reliefWidthLimit', 'any', 'buildRelief', 'mm'); ?>
                </div>
                <p ng-if="traceData && draft.width">[[i18n.t('relief.depthValue', {value: ((draft.width * traceData.height / traceData.width) | number:1)})]]</p>
                <p ng-if="sourceUrl">[[i18n.t('relief.maximumWidth', {value: (reliefWidthLimit | number:2)})]]</p>
                <p ng-if="reliefWidthAdjusted" role="status">[[i18n.t('relief.widthAdjusted')]]</p>
                <div class="relief-row">
                    <label id="relief-base-label" for="relief-base" ng-attr-title="[[i18n.t('relief.baseHint')]]">[[i18n.t('relief.base')]]</label>
                    <?php relief_range_004('relief-base', 'draft.base', 0, 20, 'any', 'buildRelief', 'mm'); ?>
                </div>
            </section>

            <section class="pyramid-inspector-v1-section" id="relief-print-check" aria-labelledby="relief-print-title">
                <h3 id="relief-print-title">[[i18n.t('relief.printTitle')]]</h3>
                <div class="relief-row">
                    <div class="relief-help-label"><label id="relief-print-minimum-label" for="relief-print-minimum">[[i18n.t('relief.printMinimum')]]</label>
                        <?php relief_info_button('print-minimum', 'relief.printMinimum'); ?></div>
                    <?php relief_range_004('relief-print-minimum', 'draft.minWidth', 0.2, 3, 'any', 'changeReliefMinimum', 'mm'); ?>
                </div>
                <?php relief_info_note('print-minimum', 'relief.printMinimumNote'); ?>
                <div class="relief-thin-status" role="status" ng-class="{'is-stale':reliefCheckStale}">
                    <p ng-if="hasRelief && !reliefCheck">[[i18n.t('relief.printPending')]]</p>
                    <p ng-if="reliefCheck.failed">[[i18n.t('relief.printFailed')]]</p>
                    <p ng-if="reliefCheck.count === 0">[[i18n.t('relief.printOk', {limit: reliefCheck.limit})]]</p>
                    <p ng-if="reliefCheck.count"><strong>[[i18n.t('relief.printThin', {limit: reliefCheck.limit, count: reliefCheck.count, width: reliefCheck.width})]]</strong></p>
                    <p ng-if="reliefCheck.count && !(draft.mode === 'bw' && draft.thicken)">[[i18n.t(draft.mode === 'bw' ? 'relief.printHelpBw' : 'relief.printHelpColor')]]</p>
                </div>
                <label class="relief-check"><input class="cad-choice" type="checkbox" ng-model="draft.highlight" ng-change="showThinParts()"> [[i18n.t('relief.printHighlight')]]</label>
                <div ng-if="draft.mode === 'bw'">
                    <div class="relief-help-label">
                        <label class="relief-check"><input id="relief-print-thicken" class="cad-choice" type="checkbox" ng-model="draft.thicken" ng-change="changeReliefThickening()"> [[i18n.t('relief.printThicken')]]</label>
                        <?php relief_info_button('print-thicken', 'relief.printThicken'); ?>
                    </div>
                    <?php relief_info_note('print-thicken', 'relief.printThickenNote'); ?>
                </div>
            </section>

            <details class="pyramid-inspector-v2-more-settings relief-disclosure" id="relief-experimental">
                <summary>[[i18n.t('relief.experimental')]]</summary>
                <div class="relief-help-label"><label for="relief-filter">[[i18n.t('relief.filter')]]</label>
                    <?php relief_info_button('filter', 'relief.filter'); ?></div>
                <select id="relief-filter" class="relief-select cad-select" ng-model="draft.filter" ng-change="traceRelief()">
                    <option value="bilateral">[[i18n.t('relief.bilateral')]]</option><option value="median">[[i18n.t('relief.median')]]</option>
                </select>
                <?php relief_info_note('filter', 'relief.filterNote'); ?>
                <div ng-if="draft.filter==='bilateral'">
                    <div class="relief-row">
                        <div class="relief-help-label"><label id="relief-filter-strength-label" for="relief-filter-strength">[[i18n.t('relief.filterStrength')]]</label>
                            <?php relief_info_button('filter-strength', 'relief.filterStrength'); ?></div>
                        <?php relief_range_004('relief-filter-strength','draft.filterStrength',5,100,'1','traceRelief'); ?>
                    </div>
                    <?php relief_info_note('filter-strength', 'relief.strengthNote'); ?>
                </div>
                    <div class="relief-row"><div class="relief-help-label"><label id="relief-minimum-label" for="relief-minimum">[[i18n.t('relief.minimum')]]</label>
                        <?php relief_info_button('minimum', 'relief.minimum'); ?></div>
                        <?php relief_range_004('relief-minimum', 'draft.minimum', 1, 200, '1', 'traceRelief', 'px²'); ?>
                    </div>
                    <?php relief_info_note('minimum', 'relief.minimumNote'); ?>
                    <div class="relief-row"><div class="relief-help-label"><label id="relief-smoothing-label" for="relief-smoothing">[[i18n.t('relief.smoothing')]]</label>
                        <?php relief_info_button('smoothing', 'relief.smoothing'); ?></div>
                        <?php relief_range_004('relief-smoothing', 'draft.smoothing', 0, 4, '1', 'traceRelief'); ?>
                    </div>
                    <?php relief_info_note('smoothing', 'relief.smoothingNote'); ?>
                    <div class="relief-help-label"><label for="relief-resolution">[[i18n.t('relief.resolution')]]</label>
                        <?php relief_info_button('resolution', 'relief.resolution'); ?></div>
                    <select id="relief-resolution" class="relief-select cad-select" ng-model="draft.resolution" ng-change="traceRelief()">
                        <option value="auto">[[i18n.t('relief.resolutionAuto')]]</option><option value="256">256 px</option>
                        <option value="512">512 px</option><option value="768">768 px</option><option value="1024">1024 px</option>
                    </select>
                    <?php relief_info_note('resolution', 'relief.resolutionNote'); ?>
                <div class="relief-help-label"><label for="relief-engine">[[i18n.t('relief.engine')]]</label>
                    <?php relief_info_button('engine', 'relief.engine'); ?></div>
                <select id="relief-engine" class="relief-select cad-select" ng-model="draft.engine" ng-change="traceRelief()">
                    <option value="auto">[[i18n.t('relief.engineAuto')]]</option><option value="grid">[[i18n.t('relief.grid')]]</option>
                    <option value="image">ImageTracerJS 1.2.6</option>
                </select>
                <?php relief_info_note('engine', 'relief.engineNote'); ?>
                <p ng-if="reliefToleranceMm() != null">[[i18n.t('relief.gridTolerance', {value: (reliefToleranceMm() | number:3)})]]</p>
                <label class="relief-check" ng-if="activeReliefEngine() === 'image'">
                    <input class="cad-choice" type="checkbox" ng-model="draft.rightAngle" ng-change="traceRelief()"> [[i18n.t('relief.rightAngle')]]
                </label>
                <p ng-if="traceError || buildError" ng-bind="traceError || buildError"></p>
                <button type="button" class="btn btn-default btn-sm" ng-if="(traceError || buildError) && imageName"
                    ng-click="traceRelief()">[[i18n.t('relief.retry')]]</button>
                <details class="relief-diagnostics" ng-if="reliefAttempts.length">
                    <summary ng-click="diagnosticOpen = !diagnosticOpen">[[i18n.t('relief.diagnostics')]]</summary>
                    <div ng-if="diagnosticOpen">
                        <p ng-if="traceData">[[traceData.width]] × [[traceData.height]] px · [[i18n.t('relief.diagnosticCounts', {colors: traceData.palette.length, regions: (traceData.regions.length | number:0), points: (reliefPointCount | number:0)})]]</p>
                        <textarea id="relief-diagnostic-data" rows="8" class="form-control" readonly
                            ng-attr-aria-label="[[i18n.t('relief.diagnosticData')]]" ng-bind="reliefDiagnostic()"></textarea>
                        <button type="button" class="btn btn-default btn-raised" ng-click="copyReliefDiagnostic()">[[i18n.t('relief.copyReport')]]</button>
                        <button type="button" class="btn btn-default btn-raised" ng-click="downloadReliefDiagnostic()">[[i18n.t('relief.report')]]</button>
                        <p>[[i18n.t('relief.reportHelp')]]</p>
                        <p role="status" ng-bind="copyFeedback"></p>
                    </div>
                </details>
            </details>
            </div>
        </aside>

        <footer class="control-buttons relief-footer">
            <div class="relief-status" aria-live="polite">
                <span ng-if="busy" role="status" ng-bind="busy"></span>
                <span ng-if="traceError || buildError" role="alert" ng-bind="reliefProblemSummary"></span>
                <button type="button" class="btn btn-default btn-sm" ng-if="traceError || buildError" ng-click="showReliefProblem()">[[i18n.t('relief.detailsAction')]]</button>
                <span ng-if="!busy && !traceError && !buildError && reducedResolution">[[i18n.t('relief.reducedResolution')]]</span>
                <span ng-if="!busy && hasRelief && reliefAttempts[0].motore !== reliefAttempts[reliefAttempts.length-1].motore">
                    [[i18n.t(reliefAttempts[reliefAttempts.length-1].motore === 'grid' ? 'relief.gridRecovery' : 'relief.engineRecovery', {engine: reliefAttempts[reliefAttempts.length-1].versioneMotore})]]
                </span>
                <span ng-if="!traceError && !buildError && formRelief.$invalid">[[i18n.t('relief.checkNumbers')]]</span>
            </div>
            <button type="button" class="btn btn-default btn-raised" ng-click="closeRelief()">[[i18n.t('overlay.cancel')]]</button>
            <button type="button" class="btn btn-primary btn-raised" ng-disabled="!hasRelief || busy || rasterDrawing || traceError || buildError || formRelief.$invalid" ng-click="insertRelief()">[[i18n.t('relief.insert')]]</button>
        </footer>
    </form>
</section>
