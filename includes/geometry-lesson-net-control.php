<button ng-if="lesson.state === 'regular'" type="button" class="py-measure-select lesson-construction-button"
    ng-click="toggleLessonNet($event)" ng-keydown="lessonNetKey($event)" ng-attr-aria-pressed="[[!!<?= $netEdit ?>.netOpen]]">
    [[i18n.t('meshProperties.boxLesson.netShow')]]
</button>
<div ng-if="<?= $netEdit ?>.netOpen" lesson-net-control><section class="lesson-net-control" ng-style="netControlStyle()"
    aria-labelledby="<?= $netId ?>-control-title">
    <div class="lesson-net-heading">
        <label id="<?= $netId ?>-control-title" for="<?= $netId ?>-percent">[[i18n.t('meshProperties.boxLesson.netOpening')]]</label>
        <output for="<?= $netId ?>-percent">[[<?= $netEdit ?>.netPercent]]%</output>
        <button type="button" ng-click="closeLessonNet($event)" ng-attr-aria-label="[[i18n.t('meshProperties.boxLesson.netClose')]]">×</button>
    </div>
    <input id="<?= $netId ?>-percent" type="range" min="0" max="100" step="1" ng-model="<?= $netEdit ?>.netPercent"
        ng-change="render()" ng-attr-aria-valuetext="[[<?= $netEdit ?>.netPercent]]%">
    <div class="lesson-net-endpoints"><span>[[i18n.t('meshProperties.boxLesson.netSolid')]]</span><span>[[i18n.t('meshProperties.boxLesson.netFlat')]]</span></div>
</section></div>
