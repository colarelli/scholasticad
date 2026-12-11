<details ng-if="lesson.prism" class="ss-formula py-topic">
<summary>[[i18n.t('meshProperties.geometryLesson.surfaceTopic')]]</summary>
<p>[[i18n.t(pyramidLessonEdit.netTopology === 'radial' ? 'meshProperties.prismLesson.netRadialNote' : 'meshProperties.prismLesson.surfaceNote')]]</p>
<div class="round-lesson-small">
<svg class="ss-reference-diagram py-diagram" viewBox="0 0 156 112" role="img" aria-label="[[i18n.t('meshProperties.prismLesson.surfaceParts')]]">
<?php $surfacePattern = 'lesson-prism-net-hatch'; require __DIR__ . '/geometry-lesson-surface-pattern.php'; ?>
<polygon ng-repeat="face in prismNetDiagram(lesson) track by face.id" class="ss-diagram-outline prism-net-face"
    ng-class="{'prism-net-side':face.kind === 'side','lesson-region-svg':prismNetFaceActive(face)}"
    ng-attr-style="[[prismNetFaceActive(face) ? 'fill:url(#lesson-prism-net-hatch)' : undefined]]"
    ng-attr-points="[[face.points]]"/>
</svg>
</div>
<?php $netEdit = 'pyramidLessonEdit'; $netId = 'prism-net'; require __DIR__ . '/geometry-lesson-net-control.php'; ?>
<?php foreach ([
    ['prism-area-face','S<sub>f</sub>','S<sub>f</sub> = l × h','lesson.l','lesson.h'],
    ['prism-area-lateral','L','L = n × l × h = P × h','lesson.P','lesson.h'],
    ['prism-area-bases','2B','B + B = 2B',null,null],
    ['S','S','S = 2B + L',null,null],
] as [$constructionId,$constructionLabel,$rule,$first,$second]): ?>
<div class="ss-formula-rule"><?= $rule ?></div>
<?php if ($first): ?>
<div class="ss-formula-application">[[formatLessonOperand(<?= $first ?>)]] × [[formatLessonOperand(<?= $second ?>)]]
<strong>[[referenceEquality(<?= $first ?>,<?= $second ?>,<?= $first ?> * <?= $second ?>)]] [[formatLessonOperand(<?= $first ?> * <?= $second ?>)]] mm²</strong></div>
<?php elseif ($constructionId === 'S'): ?>
<div class="ss-formula-application">2 × [[formatLessonOperand(lesson.B)]] + [[formatLessonOperand(lesson.L)]]
<strong>[[referenceEquality(lesson.B,lesson.L,lesson.S)]] [[formatLessonOperand(lesson.S)]] mm²</strong></div>
<?php endif; ?>
<?php $constructionEdit = 'pyramidLessonEdit'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?>
<?php endforeach; ?>
<div class="ss-formula-rule">V = B × h</div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.B)]] × [[formatLessonOperand(lesson.h)]]
<strong>[[referenceEquality(lesson.B,lesson.h,lesson.V)]] [[formatLessonOperand(lesson.V)]] mm³</strong></div>
<p>[[i18n.t('meshProperties.prismLesson.pyramidNote')]]</p>
</details>
