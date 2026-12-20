<section id="arch-workspace" ng-controller="archGeometryController" ng-show="showArchPanelFlag" ng-class="{'fadeInDown': !closing, 'fadeOutUp': closing}"
    class="animated2" data-catalog-url="<?= htmlspecialchars(versioned_url('assets/arch-catalog/catalog.json'), ENT_QUOTES, 'UTF-8') ?>"
    aria-labelledby="arch-title" ng-keydown="workspaceKey($event)">
    <h2 class="arch-heading sr-only" id="arch-title" tabindex="-1">[[i18n.t(editing ? 'arch.edit' : 'arch.title')]]</h2>
    <div class="arch-body" ng-class="{'arch-body-inactive': catalogOpen}" ng-attr-aria-hidden="[[catalogOpen]]">
        <main class="arch-main">
                <div class="arch-layer-bar" role="group" ng-attr-aria-label="[[i18n.t('arch.front')]]">
                    <label class="arch-layer" ng-repeat="layer in layerIds track by layer">
                        <input class="cad-choice" type="checkbox" ng-model="layers[layer]" ng-attr-data-arch-layer="[[layer]]" ng-change="layer === 'names' && toggleArchNames()">
                        <span>[[i18n.t('arch.layer.' + layer)]]</span>
                    </label>
                    <label class="arch-layer" ng-if="drawing.comparisons.length">
                        <input type="checkbox" class="cad-choice" ng-model="layers.comparison">
                        [[i18n.t(family === 'elliptic' ? 'arch.compareSegmental' : 'arch.compareProfiles')]]
                    </label>
                </div>
                <section class="arch-card" aria-labelledby="arch-front-title">
                    <h3 class="sr-only" id="arch-front-title">[[i18n.t('arch.front')]]</h3>
                    <div class="panels-buttons arch-front-tools">
                        <div class="btn-group-vertical" role="group" ng-attr-aria-label="[[i18n.t('arch.front')]]">
                            <button class="btn btn-default tools-button home" type="button" ng-click="resetFront()" ng-attr-title="[[i18n.t('viewport.home')]]"
                                ng-attr-aria-label="[[i18n.t('viewport.home')]]"><div class="home-icon-container"></div></button>
                        </div>
                        <div class="btn-group-vertical" role="group" ng-attr-aria-label="[[i18n.t('arch.front')]]">
                            <button class="btn btn-default tools-button zoom-button zoom-in" type="button" ng-click="zoomFront(0.8)" ng-attr-title="[[i18n.t('viewport.zoomIn')]]"
                                ng-attr-aria-label="[[i18n.t('viewport.zoomIn')]]"><div class="zoom-icon-container"></div></button>
                            <button class="btn btn-default tools-button zoom-button zoom-out" type="button" ng-click="zoomFront(1.25)" ng-attr-title="[[i18n.t('viewport.zoomOut')]]"
                                ng-attr-aria-label="[[i18n.t('viewport.zoomOut')]]"><div class="zoom-icon-container"></div></button>
                        </div>
                    </div>
                    <svg class="arch-front" tabindex="0" viewBox="0 0 440 300"
                        role="img" aria-labelledby="arch-front-title" ng-keydown="frontKey($event)">
                        <defs>
                            <marker id="arch-dimension-tip" viewBox="0 0 6 8" refX="3" refY="4" markerWidth="6" markerHeight="8"
                                orient="auto" markerUnits="userSpaceOnUse"><path d="M1 7 5 1" class="arch-tick"></path></marker>
                        </defs>
                        <g ng-if="drawing">
                            <path class="arch-outline" ng-attr-d="[[drawing.outline]]"
                                ng-class="{'arch-highlight': isMathReference('outerSize')}"></path>
                            <path class="arch-comparison" ng-if="layers.comparison" ng-repeat="comparison in drawing.comparisons track by comparison.family"
                                ng-class="{'arch-comparison-alternate': comparison.family === 'elliptic', 'arch-comparison-muted': curvatureGroups().length || isPolycentricRelation()}"
                                ng-attr-d="[[comparison.path]]"></path>
                            <path class="arch-key-sector" ng-if="drawing.keyOutline && (layers.names || isMathReference('sectorAngle'))"
                                ng-attr-d="[[drawing.keyOutline]]"></path>
                            <line class="arch-joint" ng-repeat="joint in drawing.joints track by $index"
                                ng-class="{'arch-highlight': isMathReference('sectorAngle')}"
                                ng-attr-x1="[[joint.x1]]" ng-attr-y1="[[joint.y1]]"
                                ng-attr-x2="[[joint.x2]]" ng-attr-y2="[[joint.y2]]"></line>
                            <g ng-if="layers.construction || hasConstructionReference() || activeReference() === 'tangentPoint'" class="arch-construction" ng-class="{'arch-poly-guides': drawing.curvatureGroups.length}">
                                <circle ng-if="layers.construction" ng-repeat="circle in drawing.circles track by $index"
                                    ng-attr-cx="[[circle.x]]" ng-attr-cy="[[circle.y]]" ng-attr-r="[[circle.radius]]" class="arch-guide-circle"
                                    ng-class="{'arch-curvature-circle': circle.curvatureId && (activeReference() === 'curvature' || activeReference() === circle.curvatureId),
                                        'arch-curvature-upper': circle.curvatureId === 'curvatureUpper'}"></circle>
                                <g ng-repeat="line in drawing.guideLines track by $index"
                                    ng-if="layers.construction || isMathReference(line.feature) || (isPolycentricRelation() && (line.feature === 'radius' || line.feature === 'tangency')) || (line.angleSide && isMathReference('angle'))">
                                    <line ng-attr-x1="[[line.x1]]" ng-attr-y1="[[line.y1]]" ng-attr-x2="[[line.x2]]" ng-attr-y2="[[line.y2]]"
                                        ng-class="{'arch-highlight': isMathReference(line.feature), 'arch-angle-side': line.angleSide && isMathReference('angle'), 'arch-radius': line.feature === 'radius', 'arch-relation-radius': isPolycentricRelation() && line.feature === 'radius', 'arch-relation-tangent': isPolycentricRelation() && line.feature === 'tangency'}"></line>
                                    <circle ng-if="isMathReference(line.feature) && !isPolycentricRelation()" class="arch-focus-point"
                                        ng-attr-cx="[[line.x2]]" ng-attr-cy="[[line.y2]]" r="2.6"></circle>
                                </g>
                                <path class="arch-angle" ng-repeat="angle in drawing.angles track by $index"
                                    ng-if="layers.construction || isMathReference('angle')" ng-attr-d="[[angle]]"
                                    ng-class="{'arch-highlight': isMathReference('angle')}"></path>
                                <g ng-repeat="center in drawing.centers track by $index" ng-if="layers.construction || isPolycentricRelation() || isMathReference(center.label[0] === 'F' ? 'foci' : 'center') || isMathReference('radius') || isMathReference('angle')">
                                    <circle class="arch-center" ng-class="{'arch-focus-point': isPolycentricRelation() || isMathReference(center.label[0] === 'F' ? 'foci' : 'center') || isMathReference('radius') || isMathReference('angle')}"
                                        ng-attr-cx="[[center.x]]" ng-attr-cy="[[center.y]]" r="3.5"></circle>
                                    <text ng-attr-x="[[center.tx]]" ng-attr-y="[[center.ty]]">[[center.label]]</text>
                                </g>
                                <g ng-if="layers.construction || isPolycentricRelation() || activeReference() === 'tangentPoint'" ng-repeat="p in drawing.tangentPoints track by p.label">
                                    <circle class="arch-center" ng-class="{'arch-focus-point': isPolycentricRelation() || activeReference() === 'tangentPoint'}" ng-attr-cx="[[p.x]]" ng-attr-cy="[[p.y]]" r="3"></circle>
                                    <text ng-attr-x="[[p.x + (p.label === 'T₁' ? -10 : 10)]]" ng-attr-y="[[p.y - 14]]">[[p.label]]</text>
                                </g>
                                <path class="arch-relation-square" ng-if="isPolycentricRelation()" ng-repeat="mark in drawing.rightAngles track by $index"
                                    ng-attr-d="[[mark]]"></path>
                                <circle class="arch-center" ng-if="layers.construction" ng-attr-cx="[[drawing.crown.x]]" ng-attr-cy="[[drawing.crown.y]]" r="3"></circle>
                                <circle class="arch-center" ng-repeat="foot in drawing.feet track by $index" ng-if="layers.construction"
                                    ng-attr-cx="[[foot.x]]" ng-attr-cy="[[foot.y]]" r="3"></circle>
                            </g>
                            <g class="arch-dimensions">
                                <line class="arch-extension" ng-repeat="line in drawing.extension track by $index"
                                    ng-if="isDimensionVisible(line.feature) || isActiveMeasure(line.feature)"
                                    ng-class="{'arch-focus-rule': isActiveMeasure(line.feature)}" ng-attr-x1="[[line.x1]]" ng-attr-y1="[[line.y1]]"
                                    ng-attr-x2="[[line.x2]]" ng-attr-y2="[[line.y2]]"></line>
                                <g ng-repeat="dim in drawing.dimensions track by dim.key"
                                    ng-if="isDimensionVisible(dim.feature) || isActiveMeasure(dim.feature)"
                                    ng-class="{'arch-focus-measure': isActiveMeasure(dim.feature)}">
                                    <line class="arch-dimension" ng-class="{'arch-highlight': isActiveMeasure(dim.feature), 'arch-rise': dim.key === 'rise'}"
                                        ng-attr-x1="[[dim.x1]]" ng-attr-y1="[[dim.y1]]" ng-attr-x2="[[dim.x2]]" ng-attr-y2="[[dim.y2]]"></line>
                                    <g ng-if="isActiveMeasure(dim.feature)" aria-hidden="true">
                                        <circle class="arch-focus-point" ng-attr-cx="[[dim.x1]]" ng-attr-cy="[[dim.y1]]" r="2.6"></circle>
                                        <circle class="arch-focus-point" ng-attr-cx="[[dim.x2]]" ng-attr-cy="[[dim.y2]]" r="2.6"></circle>
                                    </g>
                                    <line class="arch-extension" ng-if="dim.leader && isDimensionVisible(dim.feature)" ng-attr-x1="[[dim.tx]]" ng-attr-y1="[[dim.ty + 3]]"
                                        ng-attr-x2="[[dim.x2]]" ng-attr-y2="[[dim.y2]]"></line>
                                    <text ng-if="isDimensionVisible(dim.feature)" ng-attr-x="[[dim.tx]]" ng-attr-y="[[dim.ty]]"
                                        ng-attr-transform="[[dim.rotate ? 'rotate(-90 ' + dim.tx + ' ' + dim.ty + ')' : '']]">[[dim.symbol]] = [[formatArch(dim.value)]] mm</text>
                                </g>
                            </g>
                            <g class="arch-names" ng-if="layers.names">
                                <path ng-repeat="term in drawing.names track by term.id"
                                    ng-if="term.id === 'intrados' || term.id === 'extrados' || (term.id === 'spring' && !layers.construction)"
                                    ng-attr-class="arch-coded arch-coded-[[term.sample]]" ng-attr-d="[[term.path]]"></path>
                            </g>
                            <path ng-if="isActiveContour()" class="arch-contour-halo" aria-hidden="true"
                                ng-attr-d="[[activeName().path]]"></path>
                            <path ng-if="activeName() && !curvatureGroups().length && !isPolycentricRelation() && activeReference() !== 'tangentPoint'" class="arch-highlight arch-name-highlight"
                                ng-class="{'arch-contour-highlight': isActiveContour(), 'arch-highlight-surface': activeName().surface, 'arch-measured-reference': isNameMeasure(activeName().id), 'arch-spring-highlight': activeName().id === 'spring'}"
                                ng-attr-data-arch-highlight="[[activeName().id]]"
                                ng-attr-d="[[activeNamePath(activeName())]]"></path>
                            <g ng-repeat="group in curvatureGroups() track by group.id" class="arch-curvature-reference"
                                ng-class="{'arch-curvature-upper': group.id === 'curvatureUpper'}" ng-attr-data-arch-curvature="[[group.id]]">
                                <path class="arch-contour-halo" ng-attr-d="[[group.path]]"></path>
                                <path class="arch-curvature-stroke" ng-attr-d="[[group.path]]"></path>
                            </g>
                            <g ng-if="layers.names" class="arch-hit-targets" aria-hidden="true">
                                <circle ng-if="layers.construction" ng-repeat="p in drawing.tangentPoints track by p.label"
                                    data-arch-hit="tangentPoint" data-priority="5" class="arch-hit-area" ng-attr-cx="[[p.x]]" ng-attr-cy="[[p.y]]" r="6"></circle>
                                <path class="arch-hit-area" ng-repeat="part in drawing.parts track by $index" ng-attr-d="[[part]]"
                                    data-priority="1" ng-attr-data-arch-hit="[[$index === drawing.keyPart ? 'keySector' : 'voussoir']]"
                                    ng-attr-data-part="[[$index === drawing.keyPart ? undefined : $index]]"></path>
                                <line class="arch-hit-line" ng-repeat="joint in drawing.joints track by $index" data-priority="2"
                                    ng-attr-data-arch-hit="[[drawing.joints.length % 2 && $index === (drawing.joints.length - 1) / 2 ? 'crownJoint' : 'joints']]"
                                    ng-attr-x1="[[joint.x1]]" ng-attr-y1="[[joint.y1]]"
                                    ng-attr-x2="[[joint.x2]]" ng-attr-y2="[[joint.y2]]"></line>
                                <path class="arch-hit-line" ng-repeat="term in drawing.names track by term.id"
                                    ng-if="term.id === 'intrados' || term.id === 'extrados' || term.id === 'spring'"
                                    data-priority="3" ng-attr-data-arch-hit="[[term.id]]" ng-attr-d="[[term.path]]"></path>
                                <line class="arch-hit-line" ng-repeat="dim in drawing.dimensions track by dim.key"
                                    ng-if="layers.dimensions && dim.key !== 'innerWidth'" data-priority="4"
                                    ng-attr-data-arch-hit="[[dim.key]]"
                                    ng-attr-x1="[[dim.x1]]" ng-attr-y1="[[dim.y1]]"
                                    ng-attr-x2="[[dim.x2]]" ng-attr-y2="[[dim.y2]]"></line>
                            </g>
                        </g>
                    </svg>
                    <div class="arch-reference-caption" ng-if="activeName()">[[i18n.t('arch.' + activeName().id)]]</div>
                    <button class="btn btn-default arch-fit-construction" type="button"
                        ng-if="layers.construction && drawing.centerOutside" ng-click="fitFrontConstruction()">
                        [[i18n.t('arch.fitConstruction')]]
                    </button>
                </section>
            <div class="arch-construction-key" ng-if="layers.construction || (layers.comparison && drawing.comparisons.length)">
                <span ng-if="layers.construction" ng-repeat="entry in drawing.symbols track by entry.id">
                    <i ng-if="entry.sample" ng-attr-class="arch-sample arch-sample-[[entry.sample]]" aria-hidden="true"></i>
                    <b>[[entry.symbol]]</b> = [[i18n.t('arch.symbol.' + entry.id)]]
                </span>
                <span ng-if="layers.comparison" ng-repeat="comparison in drawing.comparisons track by comparison.family">
                    <i class="arch-sample arch-sample-comparison" ng-class="{'arch-comparison-alternate': comparison.family === 'elliptic'}" aria-hidden="true"></i>
                    [[i18n.t(comparison.family === 'segmental' ? 'arch.symbol.comparison' : 'arch.family.' + comparison.family)]]</span>
            </div>
            <nav class="arch-name-key" ng-if="layers.names" ng-attr-aria-label="[[i18n.t('arch.layer.names')]]">
                <button type="button" class="arch-name-item" ng-repeat="term in drawing.names track by term.id"
                    ng-attr-data-arch-name="[[term.id]]" ng-attr-aria-pressed="[[reference === term.id && referenceOrigin === 'names']]"
                    ng-class="{'arch-name-active': activeReference() === term.id}"
                    ng-mouseenter="setLegendHover(term.id, $event)" ng-mouseleave="setLegendHover(null)"
                    ng-click="setReference(term.id, 'names')">
                    <i ng-attr-class="arch-sample arch-sample-[[term.sample]]" aria-hidden="true"></i>
                    [[i18n.t('arch.' + term.id)]]
                </button>
            </nav>
        </main>
        <aside class="arch-side" aria-labelledby="arch-parameters-title">
                <section class="arch-card" aria-labelledby="arch-3d-title">
                    <h3 class="sr-only" id="arch-3d-title">[[i18n.t('arch.preview')]]</h3>
                    <div class="preview-area arch-preview-area" ng-show="!previewUnavailable">
                        <div class="panels-buttons">
                            <div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
                                <button class="btn btn-default tools-button home" data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="home" ng-click="homeArchView()" data-sch-i18n-tooltip="viewport.home" ng-attr-title="[[i18n.t('viewport.home')]]" ng-attr-aria-label="[[i18n.t('viewport.home')]]" type="button"><div class="home-icon-container"></div></button>
                            </div>
                            <div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
                                <button class="btn btn-default tools-button background-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="holdArchView('background', true)" ng-mouseup="holdArchView('background', false)" ng-mouseleave="holdArchView('background', false)" ng-blur="holdArchView('background', false)" ng-keydown="archViewKey($event, 'background', true)" ng-keyup="archViewKey($event, 'background', false)" data-sch-i18n-tooltip="geometryEditors.preview.hideBackgroundHold" ng-attr-title="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" type="button"><div class="background-icon-container"></div></button>
                                <button class="btn btn-default tools-button object-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="holdArchView('object', true)" ng-mouseup="holdArchView('object', false)" ng-mouseleave="holdArchView('object', false)" ng-blur="holdArchView('object', false)" ng-keydown="archViewKey($event, 'object', true)" ng-keyup="archViewKey($event, 'object', false)" data-sch-i18n-tooltip="geometryEditors.preview.hideObjectHold" ng-attr-title="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" type="button"><div class="object-icon-container"></div></button>
                                <button class="btn btn-default tools-button show-scene-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="holdArchView('scene', true)" ng-mouseup="holdArchView('scene', false)" ng-mouseleave="holdArchView('scene', false)" ng-blur="holdArchView('scene', false)" ng-keydown="archViewKey($event, 'scene', true)" ng-keyup="archViewKey($event, 'scene', false)" data-sch-i18n-tooltip="geometryEditors.preview.showFullSceneHold" ng-attr-title="[[i18n.t('geometryEditors.preview.showFullSceneHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.showFullSceneHold')]]" type="button"><div class="show-scene-icon-container"></div></button>
                            </div>
                            <div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
                                <button class="btn btn-default tools-button zoom-button zoom-in" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomArchView('+')" data-sch-i18n-tooltip="viewport.zoomIn" ng-attr-title="[[i18n.t('viewport.zoomIn')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomIn')]]" type="button"><div class="zoom-icon-container"></div></button>
                                <button class="btn btn-default tools-button zoom-button zoom-out" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomArchView('-')" data-sch-i18n-tooltip="viewport.zoomOut" ng-attr-title="[[i18n.t('viewport.zoomOut')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomOut')]]" type="button"><div class="zoom-icon-container"></div></button>
                            </div>
                        </div>
                        <div class="arch-preview-3d"></div>
                    </div>
                    <p class="arch-preview-message" ng-if="previewUnavailable">[[i18n.t('arch.error.preview')]]</p>
                </section>
            <div class="arch-controls">
                <nav class="arch-inspector-views" aria-label="Archi">
                    <button class="btn btn-link" type="button" data-arch-side="parameters"
                        ng-click="showArchSide('parameters')" ng-attr-aria-pressed="[[sideView === 'parameters']]">[[i18n.t('arch.parameters')]]</button>
                    <button class="btn btn-link" type="button" data-arch-side="math"
                        ng-click="showArchSide('math')" ng-attr-aria-pressed="[[sideView === 'math']]">[[i18n.t('arch.math')]]</button>
                    <button class="btn btn-link" type="button" data-arch-side="glossary"
                        ng-click="showArchSide('glossary')" ng-attr-aria-pressed="[[sideView === 'glossary']]">[[i18n.t('arch.glossaryShort')]]</button>
                </nav>
                <p id="arch-parameter-status" class="arch-status" role="status" ng-show="issue">
                    <span ng-if="issue">[[i18n.t('arch.error.' + issue)]]</span>
                    <span ng-if="issue && model">[[i18n.t('arch.lastPreview')]]</span>
                </p>
                <div class="arch-control-content">
                <div ng-show="sideView === 'parameters'">
                <h3 id="arch-family-title">[[i18n.t('arch.type')]]</h3>
                <details class="arch-family-picker">
                    <summary class="cad-select" ng-attr-aria-label="[[i18n.t('arch.type')]]">
                        <svg viewBox="0 0 76 48" aria-hidden="true"><path ng-attr-d="[[idealOutline(family)]]"></path></svg>
                        [[i18n.t('arch.family.' + family)]]
                    </summary>
                    <div class="arch-family-list" role="group" aria-labelledby="arch-family-title">
                    <button class="arch-family" type="button" ng-repeat="option in families track by option.id"
                        ng-attr-data-arch-family="[[option.id]]" ng-attr-aria-pressed="[[family === option.id]]"
                        ng-click="chooseFamily(option.id)" ng-disabled="editingSector">
                        <svg viewBox="0 0 76 48" aria-hidden="true"><path ng-attr-d="[[option.icon]]"></path></svg>
                        <span>[[i18n.t('arch.family.' + option.id)]]</span>
                    </button>
                    </div>
                </details>
                <h3 class="sr-only" id="arch-parameters-title">[[i18n.t('arch.parameters')]]</h3>
                <label class="arch-mode-label" for="arch-generation-mode">[[i18n.t('arch.mode')]]</label>
                <select id="arch-generation-mode" class="cad-select" ng-model="generationMode" ng-disabled="editingSector" ng-change="refresh()">
                    <option value="body">[[i18n.t('arch.body')]]</option>
                    <option value="opening">[[i18n.t('arch.opening')]]</option>
                    <option value="sectors" ng-disabled="family !== 'round' || (editing && !editingSector)">[[i18n.t(family !== 'round' ? 'arch.sectorModeRound' : editing && !editingSector ? 'arch.sectorModeNew' : 'arch.sectorMode')]]</option>
                </select>
                <small class="arch-mode-note" ng-if="editingSector">[[i18n.t('arch.singleSector', {index: model.recipe.sector + 1, total: model.recipe.count})]]</small>
                <div class="arch-fields" role="group" aria-labelledby="arch-parameters-title">
                    <div class="arch-field" ng-repeat="field in fields track by field" ng-if="showArchField(field)">
                        <label ng-attr-for="arch-input-[[field]]">[[i18n.t('arch.' + field)]]</label>
                        <div class="inspector-thumb-value cad-thumb" ng-class="{'arch-adaptive': scales[field]}" inspector-thumb-value inspector-live-draft>
                            <input class="range-slider__range" type="range" ng-attr-min="[[scales[field] ? scales[field].min : field === 'count' ? 3 : field === 'leg' ? 0 : field === 'junction' ? 10 : 0.1]]"
                                ng-attr-max="[[scales[field] ? scales[field].max : sliderMaxima[field] ]]" ng-attr-step="[[field === 'count' ? 1 : 0.1]]" numeric-range-model
                                ng-model="sliders[field]" ng-change="slideArch(field)" arch-draft-range
                                ng-attr-aria-label="[[i18n.t('arch.' + field)]]">
                            <span class="inspector-thumb-value-box">
                                <input class="inspector-thumb-value-number" type="text" ng-attr-inputmode="[[field === 'count' ? 'numeric' : 'decimal']]"
                                    autocomplete="off" spellcheck="false" ng-attr-id="arch-input-[[field]]"
                                    ng-attr-data-arch-input="[[field]]" ng-model="inputs[field]" ng-change="refresh(true)"
                                    ng-blur="commitScales()" ng-keydown="$event.key === 'Enter' && commitScales()"
                                    ng-attr-aria-invalid="[[(fieldState[field] !== 'ready' && fieldState[field] !== 'incomplete') || (field === 'rise' && issue === family)]]"
                                    aria-describedby="arch-parameter-status">
                                <span class="pyramid-inspector-v1-unit" ng-if="field !== 'count'" aria-hidden="true">[[field === 'junction' ? '°' : 'mm']]</span>
                            </span>
                        </div>
                    </div>
                </div>
                <div class="arch-presets" ng-if="family === 'pointed'">
                    <h4 id="arch-presets-title">[[i18n.t('arch.presets')]]</h4>
                    <div role="group" aria-labelledby="arch-presets-title">
                        <button class="arch-chip" type="button" ng-repeat="preset in pointedPresets track by preset"
                            ng-attr-data-arch-preset="[[preset]]" ng-click="applyPreset(preset)"
                            ng-disabled="!canApplyPreset()">[[i18n.t('arch.preset.' + preset)]]</button>
                    </div>
                </div>
                </div>
                <section class="arch-math" ng-show="sideView === 'math'" ng-if="model" ng-attr-aria-label="[[i18n.t('arch.math')]]">
                    <div class="arch-math-content">
                        <p>[[i18n.t('arch.description.' + model.recipe.family)]]</p>
                        <p ng-if="drawing.curvatureGroups.length">[[i18n.t('arch.curvatureNote')]]</p>
                        <dl class="arch-properties">
                            <div ng-repeat="property in properties track by property.id">
                                <dt><button class="arch-chip" type="button" ng-click="setReference(property.feature)"
                                    ng-attr-aria-pressed="[[reference === property.feature]]"
                                    ng-attr-data-arch-property="[[property.id]]"><i ng-if="property.id === 'curvatureSide' || property.id === 'curvatureUpper'"
                                        ng-attr-class="arch-sample arch-sample-[[property.id]]" aria-hidden="true"></i> [[i18n.t('arch.' + property.id)]]</button></dt>
                                <dd>
                                    <strong>[[property.value]]</strong>
                                    <span ng-if="property.formula">[[property.formula]]</span>
                                    <span ng-if="property.operand">[[property.operand]]</span>
                                    <span ng-if="property.note">[[i18n.t('arch.' + property.note)]]</span>
                                </dd>
                            </div>
                        </dl>
                        <p ng-if="model.recipe.mode !== 'opening'">[[i18n.t(model.recipe.family === 'elliptic' ? 'arch.normalConvention' : 'arch.radialConvention')]]</p>
                    </div>
                </section>
                <section class="arch-glossary" ng-show="sideView === 'glossary'" ng-attr-aria-label="[[i18n.t('arch.glossary')]]">
                    <dl>
                        <div ng-repeat="item in drawing.names track by item.id">
                            <dt><button type="button" ng-click="setReference(item.id, 'names')" ng-attr-data-arch-glossary="[[item.id]]"
                                ng-attr-aria-pressed="[[reference === item.id && referenceOrigin === 'names']]">[[i18n.t('arch.' + item.id)]]</button></dt>
                            <dd>[[i18n.t(glossaryDefinition(item.id))]]</dd>
                        </div>
                    </dl>
                </section>
                </div>
            </div>
        </aside>
    </div>
    <section class="arch-architecture" ng-if="catalogOpen" aria-labelledby="arch-architecture-title">
        <header class="arch-architecture-header">
            <h2 id="arch-architecture-title" tabindex="-1">[[i18n.t('arch.catalog.title')]]</h2>
            <span>[[i18n.t('arch.family.' + family)]]</span>
        </header>
        <p ng-if="catalogLoading" role="status">[[i18n.t('arch.catalog.loading')]]</p>
        <p ng-if="catalogError" role="status">
            [[i18n.t('arch.catalog.error')]]
            <button type="button" class="btn btn-link" ng-click="loadArchCatalog()">[[i18n.t('arch.catalog.retry')]]</button>
        </p>
        <div class="arch-architecture-study" ng-if="catalogWork" ng-attr-data-arch-work="[[catalogWork.id]]">
            <figure class="arch-architecture-figure">
                <div class="arch-image-stage">
                    <div class="panels-buttons">
                        <div class="btn-group-vertical">
                            <button class="btn btn-default tools-button home" type="button" ng-click="resetArchitecturePhoto()"
                                ng-attr-title="[[i18n.t('viewport.home')]]" ng-attr-aria-label="[[i18n.t('viewport.home')]]"><div class="home-icon-container"></div></button>
                        </div>
                    </div>
                    <div class="arch-image-scroll" ng-class="{'arch-image-zoom': photo.zoom}">
                        <button class="arch-photo-target" type="button" ng-click="toggleArchitectureZoom($event)"
                            ng-attr-aria-pressed="[[photo.zoom]]" ng-attr-aria-label="[[i18n.t('arch.catalog.photoZoom')]]">
                            <img ng-if="!photo.detail" ng-src="assets/arch-catalog/[[catalogWork.image.studyFile || catalogWork.image.file]]"
                                ng-attr-alt="[[archWorkText(catalogWork).name]]" draggable="false">
                            <img class="arch-catalog-detail-photo" ng-if="photo.detail" ng-src="assets/arch-catalog/[[catalogWork.detail.file]]"
                                ng-attr-alt="[[i18n.t('arch.catalog.detail')]]" draggable="false">
                        </button>
                    </div>
                </div>
                <div class="arch-photo-modes" ng-if="catalogWork.detail.file">
                    <button class="btn btn-link" type="button" ng-click="showArchitectureDetail(false)"
                        ng-attr-aria-pressed="[[!photo.detail]]">[[i18n.t('arch.catalog.overview')]]</button>
                    <button class="btn btn-link" type="button" ng-click="showArchitectureDetail(true)"
                        ng-attr-aria-pressed="[[photo.detail]]">[[i18n.t('arch.catalog.detailShort')]]</button>
                </div>
                <figcaption class="arch-image-credit">
                    <a ng-href="[[catalogWork.image.source]]" target="_blank" rel="noopener noreferrer">[[catalogWork.image.author]] · Wikimedia Commons</a>
                    · <a ng-if="catalogWork.image.licenseUrl" ng-href="[[catalogWork.image.licenseUrl]]" target="_blank" rel="noopener noreferrer">[[catalogWork.image.license]]</a>
                    <span ng-if="!catalogWork.image.licenseUrl">[[i18n.t('arch.catalog.publicDomain')]]</span>
                    · [[i18n.t(photo.detail ? 'arch.catalog.cropped' : 'arch.catalog.edited')]]
                </figcaption>
            </figure>
            <article class="arch-architecture-info">
                <h3>[[archWorkText(catalogWork).name]]</h3>
                <p class="arch-work-date">[[archWorkText(catalogWork).place]] · [[archWorkText(catalogWork).date]]</p>
                <p>[[archWorkText(catalogWork).context]]</p>
                <h4>[[i18n.t('arch.catalog.look')]]</h4>
                <p class="arch-observe">[[archWorkText(catalogWork).observe]]</p>
                <figure class="arch-ideal-comparison">
                    <svg viewBox="24 15 392 270" role="img" ng-attr-aria-label="[[i18n.t('arch.catalog.ideal')]]">
                        <path class="arch-outline" ng-attr-d="[[idealConstruction(family).outline]]"></path>
                        <g class="arch-construction">
                            <line ng-repeat="guide in idealConstruction(family).guideLines track by $index"
                                ng-attr-x1="[[guide.x1]]" ng-attr-y1="[[guide.y1]]"
                                ng-attr-x2="[[guide.x2]]" ng-attr-y2="[[guide.y2]]"></line>
                            <circle ng-repeat="point in idealConstruction(family).centers track by $index"
                                class="arch-center" ng-attr-cx="[[point.x]]" ng-attr-cy="[[point.y]]" r="4"></circle>
                        </g>
                    </svg>
                    <figcaption>[[i18n.t('arch.catalog.ideal')]]</figcaption>
                </figure>
                <ul>
                    <li ng-repeat="link in catalogWork.links track by link.url">
                        <a ng-href="[[link.url]]" target="_blank" rel="noopener noreferrer">[[archLinkText(link)]]</a>
                    </li>
                </ul>
                <p class="arch-catalog-context">[[i18n.t('arch.catalog.context')]]</p>
            </article>
        </div>
        <nav class="arch-work-selector" ng-if="catalogWork" ng-attr-aria-label="[[i18n.t('arch.catalog.works')]]">
            <button type="button" class="arch-work-option" ng-repeat="work in catalog | filter:{family: family}:true track by work.id"
                ng-attr-data-arch-work-option="[[work.id]]" ng-attr-aria-pressed="[[work === catalogWork]]"
                ng-click="selectArchitectureWork(work)">
                <img ng-src="assets/arch-catalog/[[work.image.file]]" alt="">
                <span>[[archWorkText(work).name]]</span>
            </button>
        </nav>
    </section>
    <footer class="control-buttons arch-footer">
        <button type="button" class="btn btn-link arch-open-catalog" data-arch-open-catalog ng-show="!catalogOpen"
            ng-click="openArchitecture()" ng-disabled="closing">[[i18n.t('arch.catalog.title')]]</button>
        <div class="pull-right arch-actions" ng-show="catalogOpen">
            <button type="button" class="btn btn-default btn-raised" data-arch-close-catalog
                ng-click="closeArchitecture()">[[i18n.t('meshProperties.backToModeling')]]</button>
        </div>
        <div class="pull-right arch-actions" ng-show="!catalogOpen">
            <button type="button" class="btn btn-link" data-arch-cancel ng-click="cancel()" ng-disabled="closing">[[i18n.t('overlay.cancel')]]</button>
            <button type="button" class="btn btn-default btn-raised" data-arch-confirm ng-click="confirm()"
                ng-disabled="closing || !model || issue">[[i18n.t(editing ? 'background.apply' : 'geometryEditors.editor.insert')]]</button>
        </div>
    </footer>
</section>
