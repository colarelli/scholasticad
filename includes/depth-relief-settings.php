<div ng-if="actualObject.userData.depthRelief && meshProperties.type === 'ImportedGeometry'" depth-relief-settings>
    <section ng-if="depthDraft" class="pyramid-inspector-v1-section" aria-labelledby="depth-settings-title">
        <h4 id="depth-settings-title">[[i18n.t('import.srelief.title')]]</h4>
        <div ng-if="depthDraft.ready">
            <p>[[i18n.t('relief.savedDimensions')]]</p>
            <div class="pyramid-inspector-v1-dimension-row">
                <label for="depth-width" class="pyramid-inspector-v1-label" id="depth-width-label">[[i18n.t('meshProperties.parameter.width')]]</label>
                <?php relief_range_004('depth-width','depthDraft.width',0.01,'depthDraft.maxWidth','any','depthWidthChanged','mm'); ?>
            </div>
            <div class="pyramid-inspector-v1-dimension-row">
                <label for="depth-length" class="pyramid-inspector-v1-label" id="depth-length-label">[[i18n.t('meshProperties.parameter.depth')]]</label>
                <?php relief_range_004('depth-length','depthDraft.depth',0.01,'depthDraft.maxDepth','any','depthLengthChanged','mm'); ?>
            </div>
            <label class="pyramid-inspector-v1-label control-label"><input class="cad-choice" type="checkbox" ng-model="depthDraft.linked" ng-change="depthChanged('link')">
                [[i18n.t('import.svg.maintainAspectRatio')]]</label>
            <div class="pyramid-inspector-v1-dimension-row">
                <label for="depth-base" class="pyramid-inspector-v1-label" id="depth-base-label">[[i18n.t('relief.base')]]</label>
                <?php relief_range_004('depth-base','depthDraft.base',0.01,'depthDraft.maxBase','any','depthChanged','mm'); ?>
            </div>
            <div class="pyramid-inspector-v1-dimension-row" ng-if="depthDraft.hasPeak">
                <label for="depth-amplitude" class="pyramid-inspector-v1-label" id="depth-amplitude-label">[[i18n.t('srelief.amplitude')]]</label>
                <?php relief_range_004('depth-amplitude','depthDraft.amplitude',0.01,'depthDraft.maxAmplitude','any','depthAmplitudeChanged','mm'); ?>
            </div>
            <label class="pyramid-inspector-v1-label control-label" ng-if="depthDraft.canReduce"><input class="cad-choice" type="checkbox" ng-model="depthDraft.light" ng-change="depthChanged('light')">
                [[i18n.t('srelief.reduced')]]</label>
            <p aria-live="polite">[[i18n.t('srelief.total')]] <strong>[[depthDraft.total]] mm</strong>
                <span ng-if="depthDraft.canReduce"> · [[depthDraft.columns]] × [[depthDraft.rows]]</span></p>
            <button type="button" class="btn drawing-source-button" ng-click="applyDepthDraft()"
                ng-disabled="!depthDraft.valid || !depthDraft.changed || depthDraft.busy">[[i18n.t('relief.apply')]]</button>
            <button type="button" class="btn btn-sm" ng-click="resetDepthDraft()"
                ng-if="depthDraft.changed" ng-disabled="depthDraft.busy">[[i18n.t('preferences.cancel')]]</button>
        </div>
        <p role="status" ng-if="depthDraft.busy">[[i18n.t('relief.rebuilding')]]</p>
        <p role="alert" ng-if="depthDraft.error">[[i18n.t(depthDraft.error)]]</p>
    </section>
</div>
