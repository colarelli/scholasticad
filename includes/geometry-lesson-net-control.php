<button ng-if="lesson.state === 'regular'" type="button" class="py-measure-select lesson-construction-button"
    ng-click="toggleLessonNet($event)" ng-keydown="lessonNetKey($event)" ng-attr-aria-pressed="[[!!<?= $netEdit ?>.netOpen]]">
    [[i18n.t('meshProperties.boxLesson.netShow')]]
</button>
<div ng-if="<?= $netEdit ?>.netOpen" lesson-net-control><section class="lesson-net-control" ng-style="netControlStyle()"
    aria-labelledby="<?= $netId ?>-control-title">
    <div class="lesson-net-heading">
        <label id="<?= $netId ?>-control-title" for="<?= $netId ?>-percent">[[i18n.t('meshProperties.boxLesson.netOpening')]]</label>
        <output for="<?= $netId ?>-percent">[[<?= $netEdit ?>.netPercent]]%</output>
        <button type="button" class="lesson-net-frame" ng-click="frameLessonNet()"
            ng-attr-aria-label="[[i18n.t('meshProperties.boxLesson.netFrame')]]"
            ng-attr-title="[[i18n.t('meshProperties.boxLesson.netFrame')]]">
            <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" aria-hidden="true">
                <path d="M7 3H3v4m10-4h4v4M3 13v4h4m10-4v4h-4"/>
                <rect x="7" y="7" width="6" height="6"/>
            </svg>
        </button>
        <button type="button" ng-click="closeLessonNet($event)" ng-attr-aria-label="[[i18n.t('meshProperties.boxLesson.netClose')]]">×</button>
    </div>
    <input id="<?= $netId ?>-percent" type="range" min="0" max="100" step="1" ng-model="<?= $netEdit ?>.netPercent"
        ng-change="updateLessonNet()" ng-attr-aria-valuetext="[[<?= $netEdit ?>.netPercent]]%">
    <div class="lesson-net-endpoints"><span>[[i18n.t('meshProperties.boxLesson.netSolid')]]</span><span>[[i18n.t('meshProperties.boxLesson.netFlat')]]</span></div>
    <label class="sr-only" for="<?= $netId ?>-topology" ng-if="lesson.prism">[[i18n.t('meshProperties.prismLesson.netTopology')]]</label>
    <select ng-if="lesson.prism" id="<?= $netId ?>-topology" class="cad-select lesson-net-topology"
        ng-model="<?= $netEdit ?>.netTopology" ng-change="updateLessonNet()">
        <option value="strip">[[i18n.t('meshProperties.prismLesson.netStrip')]]</option>
        <option value="radial">[[i18n.t('meshProperties.prismLesson.netRadial')]]</option>
    </select>
    <div ng-if="lesson.prism && <?= $netEdit ?>.netTopology === 'radial'" class="lesson-net-fixed-base">
        <label for="<?= $netId ?>-fixed-base">[[i18n.t('meshProperties.prismLesson.netFixedBase')]]</label>
        <select id="<?= $netId ?>-fixed-base" class="cad-select lesson-net-topology"
            ng-model="<?= $netEdit ?>.netFixedBase" ng-change="updateLessonNet()">
            <option value="lower">[[i18n.t('meshProperties.geometryLesson.sceneReference.lowerBase')]]</option>
            <option value="upper">[[i18n.t('meshProperties.geometryLesson.sceneReference.upperBase')]]</option>
        </select>
    </div>
</section></div>
