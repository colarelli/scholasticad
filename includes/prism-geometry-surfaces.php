<details ng-if="lesson.prism" class="ss-formula py-topic">
<summary>[[i18n.t('meshProperties.geometryLesson.surfaceTopic')]]</summary>
<p>[[i18n.t('meshProperties.prismLesson.surfaceNote')]]</p>
<div class="round-lesson-small">
<svg class="ss-reference-diagram py-diagram" viewBox="0 0 156 112" role="img" aria-label="[[i18n.t('meshProperties.geometryLesson.surfaceTopic')]]">
<?php $surfacePattern = 'lesson-prism-net-hatch'; require __DIR__ . '/geometry-lesson-surface-pattern.php'; ?>
<rect ng-repeat="x in lesson.diagram.netX track by $index" class="ss-diagram-outline" y="46"
    ng-attr-x="[[x]]" ng-attr-width="[[132 / lesson.sides]]" height="20"
    ng-attr-style="[[pyramidLessonEdit.highlight === 'S' || pyramidLessonEdit.highlight === 'prism-area-lateral' ||
        ($index === 0 && pyramidLessonEdit.highlight === 'prism-area-face') ? 'fill:url(#lesson-prism-net-hatch)' : undefined]]"
    ng-class="{'lesson-region-svg': pyramidLessonEdit.highlight === 'S' || pyramidLessonEdit.highlight === 'prism-area-lateral' ||
        ($index === 0 && pyramidLessonEdit.highlight === 'prism-area-face')}"/>
<svg x="12" y="0" width="46" height="46" viewBox="31 10 96 94">
<polygon class="ss-diagram-outline" ng-attr-points="[[lesson.diagram.base]]"
    ng-class="{'lesson-region-svg': ['S','prism-area-bases'].includes(pyramidLessonEdit.highlight)}"
    ng-attr-style="[[['S','prism-area-bases'].includes(pyramidLessonEdit.highlight) ? 'fill:url(#lesson-prism-net-hatch)' : undefined]]"/>
</svg>
<svg ng-attr-x="[[12 + 132 / lesson.sides]]" y="66" width="46" height="46" viewBox="31 10 96 94">
<polygon class="ss-diagram-outline" ng-attr-points="[[lesson.diagram.base]]"
    ng-class="{'lesson-region-svg': ['S','prism-area-bases'].includes(pyramidLessonEdit.highlight)}"
    ng-attr-style="[[['S','prism-area-bases'].includes(pyramidLessonEdit.highlight) ? 'fill:url(#lesson-prism-net-hatch)' : undefined]]"/>
</svg>
</svg>
</div>
<?php foreach ([
    ['prism-area-face','S<sub>f</sub>','S<sub>f</sub> = l × h','lesson.l','lesson.h'],
    ['prism-area-lateral','L','L = P × h','lesson.P','lesson.h'],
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
