<div ng-if="lesson.state === 'regular'">
<p>[[i18n.t('meshProperties.prismLesson.fanExplanation')]]</p>
<?php $constructionId = 'base-fan'; require __DIR__ . '/prism-polygon-construction.php'; ?>
<div class="ss-formula-rule">A<sub>△</sub> = l × r / 2</div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.l)]] × [[formatLessonOperand(lesson.r)]] / 2
<strong>[[referenceEquality(lesson.l,lesson.r,lesson.B / lesson.sides)]] [[formatLessonOperand(lesson.B / lesson.sides)]] mm²</strong></div>
<?php $constructionId = 'base-triangle'; require __DIR__ . '/prism-polygon-construction.php'; ?>
<div class="ss-formula-rule">B = n × A<sub>△</sub> = n × (l × r) / 2</div>
<?php $constructionId = 'base-sum'; require __DIR__ . '/prism-polygon-construction.php'; ?>
<div class="ss-formula-rule">P = n × l</div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.sides)]] × [[formatLessonOperand(lesson.l)]]
<strong>[[referenceEquality(lesson.l,lesson.P)]] [[formatLessonOperand(lesson.P)]] mm</strong></div>
<div class="ss-formula-rule">B = (P × r) / 2</div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.P)]] × [[formatLessonOperand(lesson.r)]] / 2
<strong>[[referenceEquality(lesson.P,lesson.r,lesson.B)]] [[formatLessonOperand(lesson.B)]] mm²</strong></div>
</div>
