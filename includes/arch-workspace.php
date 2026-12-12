<section id="arch-workspace" ng-controller="archGeometryController" ng-show="showArchPanelFlag"
    aria-labelledby="arch-title" ng-keydown="workspaceKey($event)">
    <header class="arch-toolbar">
        <h2 class="arch-heading" id="arch-title" tabindex="-1">
            <span class="arch-icon" aria-hidden="true"></span>
            [[i18n.t(editing ? 'arch.edit' : 'arch.title')]]
        </h2>
        <div class="arch-actions">
            <button type="button" class="btn btn-default" data-arch-cancel ng-click="cancel()">[[i18n.t('overlay.cancel')]]</button>
            <button type="button" class="btn btn-primary btn-raised" data-arch-confirm ng-click="confirm()"
                ng-disabled="!model || issue">[[i18n.t(editing ? 'background.apply' : 'geometryEditors.editor.insert')]]</button>
        </div>
    </header>
    <div class="arch-body">
        <div class="arch-layout">
            <aside class="arch-controls" aria-labelledby="arch-family-title">
                <h3 id="arch-family-title">[[i18n.t('arch.type')]]</h3>
                <div class="arch-family-list" role="group" aria-labelledby="arch-family-title">
                    <button class="arch-family" type="button" ng-repeat="option in families track by option.id"
                        ng-attr-data-arch-family="[[option.id]]" ng-attr-aria-pressed="[[family === option.id]]"
                        ng-click="chooseFamily(option.id)">
                        <svg viewBox="0 0 76 48" aria-hidden="true"><path ng-attr-d="[[option.icon]]"></path></svg>
                        <span>[[i18n.t('arch.family.' + option.id)]]</span>
                    </button>
                </div>
                <h3 id="arch-parameters-title">[[i18n.t('arch.parameters')]]</h3>
                <div class="arch-fields" role="group" aria-labelledby="arch-parameters-title">
                    <label class="arch-field" ng-repeat="field in fields track by field" ng-if="field !== 'rise' || family !== 'round'">
                        <span>[[i18n.t('arch.' + field)]]</span>
                        <span class="arch-field-input">
                            <input class="cad-field" type="text" inputmode="decimal" autocomplete="off" spellcheck="false"
                                ng-attr-data-arch-input="[[field]]" ng-model="inputs[field]" ng-change="refresh()"
                                ng-attr-aria-invalid="[[fieldState[field] !== 'ready' && fieldState[field] !== 'incomplete']]"
                                aria-describedby="arch-parameter-status">
                            <span aria-hidden="true">mm</span>
                        </span>
                    </label>
                </div>
                <div class="arch-presets" ng-if="family === 'pointed'">
                    <h4 id="arch-presets-title">[[i18n.t('arch.presets')]]</h4>
                    <div role="group" aria-labelledby="arch-presets-title">
                        <button class="arch-chip" type="button" ng-repeat="preset in pointedPresets track by preset"
                            ng-attr-data-arch-preset="[[preset]]" ng-click="applyPreset(preset)"
                            ng-disabled="!canApplyPreset()">[[i18n.t('arch.preset.' + preset)]]</button>
                    </div>
                </div>
            </aside>
            <div class="arch-views">
                <section class="arch-card" aria-labelledby="arch-front-title">
                    <h3 id="arch-front-title">[[i18n.t('arch.front')]]</h3>
                    <svg class="arch-front" viewBox="0 0 440 300" role="img" aria-labelledby="arch-front-title">
                        <path class="arch-outline" ng-if="outline" ng-attr-d="[[outline]]"></path>
                    </svg>
                </section>
                <section class="arch-card" aria-labelledby="arch-3d-title">
                    <h3 id="arch-3d-title">[[i18n.t('arch.preview')]]</h3>
                    <div class="arch-preview-3d" ng-class="{'arch-preview-hidden': previewUnavailable}"></div>
                    <p class="arch-preview-message" ng-if="previewUnavailable">[[i18n.t('arch.error.preview')]]</p>
                </section>
                <p id="arch-parameter-status" class="arch-status" role="status">
                    <span ng-if="issue">[[i18n.t('arch.error.' + issue)]]</span>
                    <span ng-if="issue && model">[[i18n.t('arch.lastPreview')]]</span>
                </p>
            </div>
        </div>
    </div>
</section>
