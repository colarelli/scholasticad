<div vector-relief-settings>
    <section class="pyramid-inspector-v1-section" ng-if="reliefSettings" aria-labelledby="relief-settings-title">
        <h4 id="relief-settings-title">[[i18n.t('relief.title')]]</h4>
        <p>[[i18n.t('relief.savedDimensions')]]</p>
        <div class="pyramid-inspector-v1-dimension-row" ng-repeat="color in reliefSettings.palette track by $index"
            ng-if="!reliefSettings.mono || $index === 0">
            <label class="pyramid-inspector-v1-label" ng-attr-id="saved-relief-height-[[$index]]-label">
                <span ng-if="!reliefSettings.mono" class="relief-swatch" ng-style="{'background-color':color}"></span>
                [[reliefSettings.mono ? i18n.t('meshProperties.parameter.height') : i18n.t('relief.colorHeight', {index: $index + 1})]]
            </label>
            <?php relief_range_004('saved-relief-height-[[$index]]','reliefSettings.heights[$index]',0,40,'any','reliefSettingsChanged','mm'); ?>
        </div>
        <div class="pyramid-inspector-v1-dimension-row">
            <label class="pyramid-inspector-v1-label" id="saved-relief-base-label">[[i18n.t('relief.base')]]</label>
            <?php relief_range_004('saved-relief-base','reliefSettings.base',0,20,'any','reliefSettingsChanged','mm'); ?>
        </div>
        <div class="pyramid-inspector-v1-dimension-row">
            <label class="pyramid-inspector-v1-label" id="saved-relief-width-label">[[i18n.t('meshProperties.parameter.width')]]</label>
            <?php relief_range_004('saved-relief-width','reliefSettings.width',0.01,'reliefSettings.maxWidth','any','reliefSettingsChanged','mm'); ?>
        </div>
        <button class="btn btn-default" type="button" ng-disabled="reliefSettings.busy" ng-click="applyReliefSettings()">[[i18n.t('relief.apply')]]</button>
        <p role="status" ng-if="reliefSettings.busy">[[i18n.t('relief.rebuilding')]]</p>
        <p role="alert" ng-if="reliefSettings.error" ng-bind="reliefSettings.error"></p>
    </section>
</div>
