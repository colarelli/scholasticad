<div ng-if="lesson.sides === 3" class="polygon-elementary">
<div class="round-lesson-small" ng-if="!lesson.prism">
<svg class="ss-reference-diagram py-diagram" viewBox="32 8 92 76" aria-hidden="true">
<polygon class="ss-diagram-outline" points="78,15 44,74 112,74"/>
<path class="py-measure py-h" d="M78 15V74"/>
<path class="py-right-angle" d="M78 68H84V74"/>
<circle cx="78" cy="54.33" r="2" fill="#315e8a"/>
<text class="py-label" x="68" y="46">H</text>
</svg>
</div>
<p>[[i18n.t('meshProperties.polygonLesson.triangleAltitude')]]</p>
<div class="ss-formula-rule">H = √(l² − (l / 2)²) = l√3 / 2</div>
<div class="ss-formula-rule">B = lH / 2 = l²√3 / 4</div>
<p>[[i18n.t('meshProperties.polygonLesson.triangleCenter')]]</p>
<div class="ss-formula-rule lesson-formula-list"><span>R = 2H / 3</span><span>r = H / 3</span></div>
<div ng-if="lesson.prism">
<?php $constructionId = 'base-equilateral'; $constructionLabel = 'H, l/2'; require __DIR__ . '/prism-polygon-construction.php'; ?>
</div>
</div>
<div ng-if="lesson.sides === 4" class="polygon-elementary">
<div class="round-lesson-small" ng-if="!lesson.prism">
<svg class="ss-reference-diagram py-diagram" viewBox="32 8 92 84" aria-hidden="true">
<rect class="ss-diagram-outline" x="46" y="18" width="64" height="64"/>
<path class="py-measure py-d" d="M46 82L110 18"/>
<path class="py-measure py-r" d="M78 50V82"/>
<circle cx="78" cy="50" r="2" fill="#315e8a"/>
<text class="py-label" x="65" y="58">d</text>
</svg>
</div>
<p>[[i18n.t('meshProperties.polygonLesson.squareDiagonal')]]</p>
<div class="ss-formula-rule lesson-formula-list"><span>d² = l² + l²</span><span>R = d / 2</span><span>r = l / 2</span><span>B = l²</span></div>
<div ng-if="lesson.prism">
<?php $constructionId = 'base-square'; $constructionLabel = 'l, d'; require __DIR__ . '/prism-polygon-construction.php'; ?>
</div>
</div>
<div ng-if="lesson.sides === 6" class="polygon-elementary">
<div class="round-lesson-small" ng-if="!lesson.prism">
<svg class="ss-reference-diagram py-diagram" viewBox="30 8 96 88" aria-hidden="true">
<polygon class="ss-diagram-outline" points="118,52 98,17.36 58,17.36 38,52 58,86.64 98,86.64"/>
<path class="py-measure" d="M38 52H118 M58 17.36L98 86.64 M98 17.36L58 86.64"/>
<path class="py-measure py-r" d="M78 52V17.36"/>
<text class="py-label" x="87" y="38">r</text>
</svg>
</div>
<p>[[i18n.t('meshProperties.dimensionLesson.hexagon')]] [[i18n.t('meshProperties.polygonLesson.hexagonAltitude')]]</p>
<div class="ss-formula-rule lesson-formula-list"><span>R = l</span><span>r = l√3 / 2</span></div>
<p>[[i18n.t('meshProperties.polygonLesson.hexagonArea')]]</p>
<div class="ss-formula-rule">B = 6 × (l²√3 / 4) = 3√3 × l² / 2</div>
<div ng-if="lesson.prism">
<?php $constructionId = 'base-hexagon'; $constructionLabel = 'R = l'; require __DIR__ . '/prism-polygon-construction.php'; ?>
</div>
</div>
