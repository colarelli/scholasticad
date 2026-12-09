<details ng-if="!lesson.prism" class="ss-formula py-topic">
<summary>[[i18n.t('meshProperties.geometryLesson.surfaceTopic')]]</summary>
<div ng-if="lesson.state === 'regular'">
<div class="ss-formula-rule">A<sub>△</sub> = l × a / 2</div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.l)]] × [[formatLessonOperand(lesson.a)]] / 2
<strong>[[referenceEquality(lesson.l,lesson.a,lesson.L / lesson.sides)]] [[formatLessonOperand(lesson.L / lesson.sides)]] mm²</strong></div>
<?php $constructionId = 'pyramid-area-face'; require __DIR__ . '/prism-polygon-construction.php'; ?>
<p>[[i18n.t('meshProperties.pyramidLesson.compareApothems')]]</p>
<div class="ss-formula-rule">B = (P × r) / 2</div>
<button type="button" class="py-measure-select lesson-construction-button" lesson-construction="base-triangle"
    lesson-construction-edit="pyramidLessonEdit" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'base-triangle']]">
[[i18n.t('meshProperties.pyramidLesson.showBaseTriangle')]]
</button>
<p class="lesson-rounding-note" ng-if="!pyramidLessonEdit.baseVisible && pyramidLessonEdit.highlight === 'base-triangle'">
[[i18n.t('meshProperties.prismLesson.viewBase')]]
</p>
</div>
<p>[[i18n.t('meshProperties.pyramidLesson.surfaceExplanation')]]</p>
<div class="ss-formula-rule">L = n × A<sub>△</sub> = n × (l × a) / 2 = (P × a) / 2</div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.P)]] × [[formatLessonOperand(lesson.a)]] / 2
<strong>[[referenceEquality(lesson.P,lesson.a,lesson.L)]] [[formatLessonOperand(lesson.L)]] mm²</strong></div>
<?php foreach (['pyramid-area-lateral','S'] as $surfaceId): ?>
<?php if ($surfaceId === 'S'): ?>
<div class="ss-formula-rule">S = B + L</div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.B)]] + [[formatLessonOperand(lesson.L)]]
<strong>[[referenceEquality(lesson.B,lesson.L,lesson.S)]] [[formatLessonOperand(lesson.S)]] mm²</strong></div>
<?php endif; ?>
<button ng-if="lesson.state === 'regular'" type="button" class="py-measure-select lesson-construction-button"
    lesson-construction="<?= $surfaceId ?>" lesson-construction-edit="pyramidLessonEdit"
    ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === '<?= $surfaceId ?>']]">
[[i18n.t('meshProperties.pyramidLesson.<?= $surfaceId ?>')]]
</button>
<?php endforeach; ?>
<div class="ss-formula-rule">V = (B × h) / 3</div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.B)]] × [[formatLessonOperand(lesson.h)]] / 3
<strong>[[referenceEquality(lesson.B,lesson.h,lesson.V)]] [[formatLessonOperand(lesson.V)]] mm³</strong></div>
<p>[[i18n.t('meshProperties.pyramidLesson.prismNote')]]</p>
</details>
