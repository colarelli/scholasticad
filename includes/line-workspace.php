<section id="line-workspace" ng-controller="lineGeometryController" ng-show="showLinePanelFlag"
    role="dialog" aria-modal="true" aria-labelledby="line-title" ng-keydown="lineKey($event)">
    <div class="line-body">
        <div class="line-board">
            <header class="line-heading">
                <h2 id="line-title" tabindex="-1">[[i18n.t(editing ? 'line.edit' : 'line.title')]]</h2>
                <span>[[draft.plane]] · [[i18n.t('line.view.' + draft.plane)]]</span>
            </header>
            <div class="line-viewport" ng-class="{'line-panning': panMode}" tabindex="-1"
                ng-attr-aria-label="[[i18n.t('line.workPlane')]]">
                <div class="line-projection" aria-hidden="true"></div>
                <canvas aria-hidden="true"></canvas>
                <div class="line-plane-label" ng-if="draft.elevation !== undefined">
                    <div>[[ normals[draft.plane] ]] = [[draft.elevation | number]] mm</div>
                    <div ng-if="length && draft.height">[[i18n.t('line.top')]]
                        [[ normals[draft.plane] ]] = [[draft.elevation + draft.height | number]] mm</div>
                </div>
            </div>
            <p class="line-status" ng-if="!previewUnavailable">[[i18n.t(panMode ? 'line.panHelp' :
                draft.b ? 'line.adjust' : draft.a ? 'line.pickB' : 'line.pickA')]]</p>
            <p class="line-status text-danger" role="alert" ng-if="previewUnavailable">[[i18n.t('line.previewUnavailable')]]</p>
        </div>
        <aside class="line-controls">
            <fieldset>
                <legend>[[i18n.t('line.workPlane')]]</legend>
                <div class="line-field">
                    <label for="line-plane">[[i18n.t('line.axes')]]</label>
                    <select id="line-plane" class="cad-select" ng-model="draft.plane" ng-options="plane for plane in planes"
                        ng-change="changePlane()" ng-disabled="draft.a"></select>
                </div>
                <div class="line-field">
                    <label for="line-elevation">[[i18n.t('line.elevation')]] [[ normals[draft.plane] ]]</label>
                    <div class="line-number"><input id="line-elevation" class="cad-field" type="number" step="any"
                        required ng-model="draft.elevation" ng-change="refreshLine()"><span>mm</span></div>
                </div>
            </fieldset>
            <fieldset>
                <legend>[[i18n.t('line.geometry')]]</legend>
                <div class="line-field" ng-repeat="field in ['width', 'height']">
                    <label ng-attr-for="line-[[field]]">[[i18n.t('line.' + field)]]</label>
                    <div class="line-number"><input ng-attr-id="line-[[field]]" class="cad-field" type="number"
                        ng-attr-min="[[minimum]]" step="any" required ng-model="draft[field]" ng-change="refreshLine()">
                        <span>mm</span></div>
                </div>
                <div class="line-field">
                    <label for="line-length">[[i18n.t('line.length')]]</label>
                    <output id="line-length">[[length ? (length | number:3) + ' mm' : '—']]</output>
                </div>
                <details ng-if="draft.a">
                    <summary>[[i18n.t('line.coordinates')]] ([[ draft.plane[0] ]], [[ draft.plane[1] ]])</summary>
                    <div ng-if="points.a">A ([[points.a[0] | number:3]], [[points.a[1] | number:3]])</div>
                    <div ng-if="points.b">B ([[points.b[0] | number:3]], [[points.b[1] | number:3]])</div>
                </details>
            </fieldset>
            <fieldset class="line-options">
                <legend>[[i18n.t('line.drawingOptions')]]</legend>
                <label><input class="cad-choice" type="checkbox" ng-model="options.scene" ng-change="toggleScene()">
                    [[i18n.t('line.showScene')]]</label>
                <p ng-if="options.scene">[[i18n.t('line.projectionHelp')]]</p>
                <label><input class="cad-choice" type="checkbox" ng-model="options.snap" ng-change="refreshLine()">
                    [[i18n.t('line.snap')]]</label>
                <label><input class="cad-choice" type="checkbox" ng-model="options.orthogonal" ng-change="refreshLine()">
                    [[i18n.t('line.orthogonal')]] (Shift)</label>
            </fieldset>
            <p class="text-danger" role="alert" ng-if="applyError">[[i18n.t('line.applyError')]]</p>
        </aside>
    </div>
    <footer class="control-buttons line-footer">
        <div class="line-actions" role="group" ng-attr-aria-label="[[i18n.t('line.navigation')]]">
            <button type="button" class="btn btn-default tools-button ti-home" ng-click="homeLine()"
                ng-disabled="previewUnavailable" ng-attr-title="[[i18n.t('viewport.home')]]"
                ng-attr-aria-label="[[i18n.t('viewport.home')]]"></button>
            <button type="button" class="btn btn-default tools-button ti-zoom-in" ng-click="zoomLine(1.25)"
                ng-disabled="previewUnavailable" ng-attr-title="[[i18n.t('viewport.zoomIn')]]"
                ng-attr-aria-label="[[i18n.t('viewport.zoomIn')]]"></button>
            <button type="button" class="btn btn-default tools-button ti-zoom-out" ng-click="zoomLine(0.8)"
                ng-disabled="previewUnavailable" ng-attr-title="[[i18n.t('viewport.zoomOut')]]"
                ng-attr-aria-label="[[i18n.t('viewport.zoomOut')]]"></button>
            <button type="button" class="btn btn-default tools-button ti-move" ng-click="panMode = !panMode; refreshLine()"
                ng-disabled="previewUnavailable" ng-attr-aria-pressed="[[panMode]]"
                ng-attr-title="[[i18n.t('line.pan')]]" ng-attr-aria-label="[[i18n.t('line.pan')]]"></button>
            <button type="button" class="btn btn-default tools-button ti-reload" data-line-reset ng-click="resetLine()"
                ng-disabled="!draft.a" ng-attr-title="[[i18n.t('line.reset')]]" ng-attr-aria-label="[[i18n.t('line.reset')]]"></button>
        </div>
        <div class="line-actions">
            <button type="button" class="btn btn-link" data-line-cancel ng-click="closeLine()">[[i18n.t('overlay.cancel')]]</button>
            <button type="button" class="btn btn-default btn-raised" data-line-confirm ng-click="confirmLine()"
                ng-disabled="!canInsert">[[i18n.t(editing ? 'background.apply' : 'geometryEditors.editor.insert')]]</button>
        </div>
    </footer>
</section>
