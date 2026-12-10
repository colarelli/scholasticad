<div class="lesson-mixed-example" ng-repeat="diagram in [lesson.mixedDiagram('<?= $constructionId ?>')] track by $index">
<svg class="ss-reference-diagram py-diagram" viewBox="0 0 124 124" aria-hidden="true">
<?php $surfacePattern = 'lesson-hatch-' . $constructionId; require __DIR__ . '/geometry-lesson-surface-pattern.php'; ?>
<polygon ng-repeat="face in diagram.faces track by $index" fill="url(#<?= $surfacePattern ?>)" ng-attr-points="[[face]]"/>
<polyline ng-repeat="stroke in diagram.strokes track by $index" fill="none" stroke-width="1.8"
    ng-attr-stroke="[[stroke.color]]" ng-attr-points="[[stroke.points]]"/>
<circle ng-repeat="mark in diagram.marks track by $index" r="2.6" fill="#a04712" stroke="white"
    ng-attr-cx="[[mark[0] ]]" ng-attr-cy="[[mark[1] ]]"/>
<text ng-repeat="stroke in diagram.strokes track by $index" ng-if="stroke.label" class="py-label"
    ng-attr-style="fill:[[stroke.color]]" ng-attr-x="[[stroke.x]]" ng-attr-y="[[stroke.y]]">[[stroke.label]]</text>
</svg>
<button type="button" class="py-measure-select lesson-construction-button" lesson-construction="<?= $constructionId ?>"
    lesson-construction-edit="pyramidLessonEdit" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === '<?= $constructionId ?>']]">
[[i18n.t('meshProperties.<?= $constructionId === 'pyramid-area-face' ? 'pyramidLesson' : 'prismLesson' ?>.<?= $constructionId ?>')]]
</button>
<?php if (strpos($constructionId, 'base-') === 0): ?>
<p class="lesson-rounding-note" ng-if="!pyramidLessonEdit.baseVisible && pyramidLessonEdit.highlight === '<?= $constructionId ?>' && (!lesson.prism || pyramidLessonEdit.base === 'lower')">
[[i18n.t('meshProperties.prismLesson.viewBase')]]
</p>
<?php endif; ?>
</div>
