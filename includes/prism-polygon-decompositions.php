<div ng-if="lesson.prism">
<p>[[i18n.t('meshProperties.polygonLesson.centralTriangles')]]</p>
<div class="ss-formula-rule">B = n × A<sub>△</sub></div>
<?php $constructionId = 'base-fan'; $constructionLabel = 'n △'; require __DIR__ . '/prism-polygon-construction.php'; ?>
<div class="ss-formula-rule">A<sub>△</sub> = l × r / 2</div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.l)]] × [[formatLessonOperand(lesson.r)]] / 2
<strong>[[referenceEquality(lesson.l,lesson.r,lesson.B / lesson.sides)]] [[formatLessonOperand(lesson.B / lesson.sides)]] mm²</strong></div>
<?php $constructionId = 'base-triangle'; $constructionLabel = 'A<sub>△</sub>'; require __DIR__ . '/prism-polygon-construction.php'; ?>
<div class="ss-formula-rule">B = n × (l × r) / 2 = (P × r) / 2</div>
<?php $constructionId = 'base-sum'; $constructionLabel = 'B = n × A<sub>△</sub>'; require __DIR__ . '/prism-polygon-construction.php'; ?>
</div>
