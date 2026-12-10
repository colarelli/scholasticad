<div pyramid-lesson ng-if="meshProperties.type === 'CylinderGeometry' || meshProperties.type === 'ConeGeometry'">
<section class="pyramid-inspector-v1-section ss-reference py-lesson round-lesson" ng-repeat="lesson in getPyramidLesson() track by $index" aria-labelledby="round-lesson-title">
<h4 id="round-lesson-title">[[i18n.t('meshProperties.setSquare.reference')]]</h4>
<div class="ss-reference-intro">
<h5 ng-if="lesson.diagram">[[i18n.t(lesson.cone ? 'meshProperties.circularLesson.coneSubtitle' : 'meshProperties.circularLesson.cylinderSubtitle')]]</h5>
<h5 ng-if="!lesson.diagram">[[i18n.t('meshProperties.circularLesson.familySubtitle')]]</h5>
<p ng-if="lesson.diagram">[[i18n.t(lesson.cone ? 'meshProperties.circularLesson.coneIntro' : 'meshProperties.circularLesson.cylinderIntro')]]</p>
</div>
<p class="ss-reference-history" ng-if="!lesson.diagram">[[i18n.t('meshProperties.circularLesson.' + lesson.state)]]</p>
<div ng-if="lesson.diagram">
<p class="sr-only" id="round-measure-hint">[[i18n.t('meshProperties.geometryLesson.highlightMeasure')]]</p>
<div class="lesson-base-heading"><h5 class="py-heading">[[i18n.t('meshProperties.polygonLesson.base')]]</h5>
<?php $baseSelectCondition = '!lesson.cone'; require __DIR__ . '/geometry-lesson-base-select.php'; ?>
</div>
<div class="ss-reference-overview"><svg class="ss-reference-diagram py-diagram" viewBox="0 0 156 116" role="img" aria-label="[[i18n.t(!lesson.cone && pyramidLessonEdit.highlight === 'C' ? 'meshProperties.circularLesson.meshDiagram' : 'meshProperties.circularLesson.baseDiagram')]]">
<?php $surfacePattern = 'lesson-circular-base-hatch'; require __DIR__ . '/geometry-lesson-surface-pattern.php'; ?>
<circle class="ss-diagram-outline lesson-reference-dashed" ng-class="{'py-active':pyramidLessonEdit.highlight === 'C', 'round-compare-circle':!lesson.cone && pyramidLessonEdit.highlight === 'C'}" cx="78" cy="57" r="39"/>
<polygon ng-if="pyramidLessonEdit.highlight === 'B'" class="lesson-region-svg" fill="url(#lesson-circular-base-hatch)" ng-attr-points="[[lesson.diagram.meshPolygon]]" transform="translate(78 57) scale(.9285714286) translate(-62 -53)"/>
<polygon ng-if="!lesson.cone && pyramidLessonEdit.highlight === 'C'" class="round-compare-polygon" ng-attr-points="[[lesson.diagram.meshPolygon]]" transform="translate(78 57) scale(.9285714286) translate(-62 -53)"/>
<line class="py-measure py-D" ng-class="{'py-active':pyramidLessonEdit.highlight === 'D'}" x1="39" y1="57" x2="117" y2="57"/>
<line class="py-measure py-R" ng-class="{'py-active':pyramidLessonEdit.highlight === 'R'}" x1="78" y1="57" x2="117" y2="57"/>
<circle cx="78" cy="57" r="2.5" fill="#315e8a"/>
<text class="py-label" x="97" y="50">r</text><text class="py-label" x="57" y="75">d</text>
<text ng-if="pyramidLessonEdit.highlight === 'C'" class="py-label" x="112" y="26">C</text>
</svg>
<dl class="ss-reference-values">
<dt><button type="button" class="py-measure-select" aria-describedby="round-measure-hint" ng-click="highlightPyramidMeasure('R')" ng-keydown="pyramidLessonKey($event,'R')" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'R']]">[[i18n.t('meshProperties.circularLesson.radius')]]&nbsp;<var>r</var></button></dt><dd>[[formatLessonResult(lesson.R)]] <span>mm</span></dd>
<dt><button type="button" class="py-measure-select" aria-describedby="round-measure-hint" ng-click="highlightPyramidMeasure('D')" ng-keydown="pyramidLessonKey($event,'D')" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'D']]">[[i18n.t('meshProperties.circularLesson.diameter')]]&nbsp;<var>d</var></button></dt><dd>[[formatLessonResult(lesson.D)]] <span>mm</span></dd>
<dt><button type="button" class="py-measure-select" aria-describedby="round-measure-hint" ng-click="highlightPyramidMeasure('C')" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'C']]">[[i18n.t('meshProperties.circularLesson.circumference')]]&nbsp;<var>C</var></button></dt><dd>[[formatLessonResult(lesson.C)]] <span>mm</span></dd>
<dt><button type="button" class="py-measure-select" ng-click="highlightPyramidMeasure('B')" ng-keydown="pyramidLessonKey($event,'B')" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'B']]">[[i18n.t('meshProperties.polygonLesson.baseArea')]]&nbsp;<var>B</var></button></dt><dd>[[formatLessonResult(lesson.B)]] <span>mm²</span></dd>
</dl>
</div>
<h5 class="py-heading">[[i18n.t(lesson.cone ? 'meshProperties.circularLesson.cone' : 'meshProperties.circularLesson.cylinder')]]</h5>
<div class="ss-reference-overview"><svg class="ss-reference-diagram py-diagram" viewBox="0 0 156 116" role="img" aria-label="[[i18n.t(lesson.cone ? 'meshProperties.circularLesson.coneDiagram' : 'meshProperties.circularLesson.cylinderDiagram')]]">
<?php $surfacePattern = 'lesson-circular-body-hatch'; require __DIR__ . '/geometry-lesson-surface-pattern.php'; ?>
<path class="ss-diagram-outline" ng-class="{'lesson-region-svg':['S','round-lateral'].includes(pyramidLessonEdit.highlight)}"
    ng-attr-style="[[['S','round-lateral'].includes(pyramidLessonEdit.highlight) ? 'fill:url(#lesson-circular-body-hatch)' : undefined]]" ng-attr-d="[[lesson.diagram.body]]"/>
<ellipse ng-if="!lesson.cone" class="ss-diagram-outline" ng-class="{'lesson-region-svg':['S','round-bases'].includes(pyramidLessonEdit.highlight)}"
    ng-attr-style="[[['S','round-bases'].includes(pyramidLessonEdit.highlight) ? 'fill:url(#lesson-circular-body-hatch)' : undefined]]" cx="80" ng-attr-cy="[[lesson.diagram.top]]" ng-attr-rx="[[lesson.diagram.radius]]" ng-attr-ry="[[lesson.diagram.dy]]"/>
<ellipse ng-if="lesson.cone" class="round-ellipse" cx="80" ng-attr-cy="[[lesson.diagram.base]]" ng-attr-rx="[[lesson.diagram.radius]]" ng-attr-ry="[[lesson.diagram.dy]]"/>
<line class="py-measure py-h" ng-class="{'py-active':pyramidLessonEdit.highlight === 'h'}" ng-attr-x1="[[lesson.diagram.heightX ]]" ng-attr-y1="[[lesson.diagram.top ]]" ng-attr-x2="[[lesson.diagram.heightX ]]" ng-attr-y2="[[lesson.diagram.bottom ]]"/>
<text class="py-label py-h" ng-attr-x="[[lesson.diagram.heightX - 8]]" ng-attr-y="[[lesson.diagram.heightY + 4]]">h</text>
<g ng-if="lesson.cone">
<line class="py-measure py-g" ng-class="{'py-active':pyramidLessonEdit.highlight === 'g'}" x1="80" ng-attr-y1="[[lesson.diagram.apex ]]" ng-attr-x2="[[lesson.diagram.x2 ]]" ng-attr-y2="[[lesson.diagram.base ]]"/>
<text class="py-label py-g" ng-attr-x="[[lesson.diagram.slopeLabel[0] ]]" ng-attr-y="[[lesson.diagram.slopeLabel[1] ]]">g</text>
</g>
</svg>
<dl class="ss-reference-values">
<dt><button type="button" class="py-measure-select" aria-describedby="round-measure-hint" ng-click="highlightPyramidMeasure('h')" ng-keydown="pyramidLessonKey($event,'h')" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'h']]">[[i18n.t('meshProperties.polygonLesson.height')]]&nbsp;<var>h</var></button></dt><dd>[[formatLessonResult(lesson.h)]] <span>mm</span></dd>
<dt ng-if="lesson.cone"><button type="button" class="py-measure-select" aria-describedby="round-measure-hint" ng-click="highlightPyramidMeasure('g')" ng-keydown="pyramidLessonKey($event,'g')" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'g']]">[[i18n.t('meshProperties.circularLesson.slant')]]&nbsp;<var>g</var></button></dt><dd ng-if="lesson.cone">[[formatLessonResult(lesson.g)]] <span>mm</span></dd>
<dt><button type="button" class="py-measure-select" ng-click="highlightPyramidMeasure('S')" ng-keydown="pyramidLessonKey($event,'S')" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'S']]">[[i18n.t('meshProperties.polygonLesson.totalArea')]] <var>S</var></button></dt><dd>[[formatLessonResult(lesson.S)]] <span>mm²</span></dd>
<dt>[[i18n.t('meshProperties.polygonLesson.volume')]]&nbsp;<var>V</var></dt><dd>[[formatLessonResult(lesson.V)]] <span>mm³</span></dd>
</dl>
</div>
<p class="ss-reference-history" ng-if="['B','S','round-lateral','round-bases'].includes(pyramidLessonEdit.highlight)">[[i18n.t('meshProperties.geometryLesson.publishedSurface')]]</p>
<p class="round-ideal-label" ng-hide="pyramidLessonEdit.referenceKind === 'ideal'">[[i18n.t('meshProperties.circularLesson.idealLabel')]]</p>
<?php $referenceEdit = 'pyramidLessonEdit'; require __DIR__ . '/geometry-lesson-reference-note.php'; ?>
<p class="lesson-rounding-note" ng-if="!pyramidLessonEdit.baseVisible && pyramidLessonEdit.highlight === 'B'">
[[i18n.t('meshProperties.prismLesson.viewBase')]]
</p>
<?php
$dimensionEdit = 'pyramidLessonEdit';
$dimensionId = 'round-lesson';
$dimensionTitle = 'meshProperties.polygonLesson.sizeBase';
$dimensionSync = 'selectPyramidLessonMode';
$dimensionUpdate = 'updatePyramidDraft';
$dimensionApply = 'applyPyramidLesson';
$dimensionTarget = ['circularLesson.radius','r'];
$dimensionCurrent = 'lesson.R';
$dimensionEffect = "i18n.t(lesson.cone ? 'meshProperties.dimensionLesson.coneEffect' : 'meshProperties.dimensionLesson.doubleBaseEffect', {height: formatDimensionOperand(lesson.h)})";
$dimensionNotes = [[null,'meshProperties.circularLesson.idealLabel']];
$dimensionModes = [
    'R'=>['circularLesson.radius','mm'],
    'D'=>['circularLesson.diameter','mm',[['d = 2r','r = d / 2','%s / 2',null]]],
    'C'=>['circularLesson.circumference','mm',[['C = 2πr','r = C / (2π)','%s / (2π)',null]]],
    'B'=>['circularLesson.baseAreaMode','mm²',[['B = πr²','r = √(B / π)','√(%s / π)',null]]],
];
require __DIR__ . '/geometry-lesson-dimension.php';
?>
<details class="pyramid-inspector-v1-advanced ss-reference-disclosure py-formulas">
<summary>[[i18n.t('meshProperties.setSquare.formulas')]]</summary>
<?php require __DIR__ . '/geometry-lesson-rounding.php'; ?>
<details class="ss-formula py-topic"><summary>[[i18n.t('meshProperties.circularLesson.circleTopic')]]</summary>
<div class="ss-formula-rule">d = 2r</div>
<div class="ss-formula-application">2 × [[formatLessonOperand(lesson.R)]] <strong>[[referenceEquality(lesson.R,lesson.D)]] [[formatLessonOperand(lesson.D)]] mm</strong></div><div class="ss-formula-rule">C = 2πr</div>
<div class="ss-formula-application">2π × [[formatLessonOperand(lesson.R)]] <strong>[[referenceEquality(lesson.R,lesson.C)]] [[formatLessonOperand(lesson.C)]] mm</strong></div><div class="ss-formula-rule">B = πr<sup>2</sup></div>
<div class="ss-formula-application">π × [[formatLessonOperand(lesson.R)]]² <strong>[[referenceEquality(lesson.R,lesson.B)]] [[formatLessonOperand(lesson.B)]] mm²</strong></div>
</details>
<details class="ss-formula py-topic" ng-if="lesson.cone"><summary>[[i18n.t('meshProperties.circularLesson.pythagoras')]]</summary>
<p>[[i18n.t('meshProperties.circularLesson.pythagorasNote')]]</p><div class="round-lesson-small">
<svg ng-attr-style="[[pyramidLessonEdit.constructionStyle]]" class="ss-reference-diagram py-diagram" viewBox="0 0 112 101" role="img" aria-label="[[i18n.t('meshProperties.circularLesson.sectionDiagram')]]" ng-class="{'construction-active':pyramidLessonEdit.highlight === 'cone-axis'}">
<polygon class="ss-diagram-outline construction-outline" ng-attr-points="[[lesson.diagram.section]]"/>
<line class="py-measure py-h construction-edge construction-side-0" ng-class="{'py-active':pyramidLessonEdit.highlight === 'h'}" x1="26" y1="78" x2="26" ng-attr-y2="[[lesson.diagram.sectionY ]]"/>
<line class="py-measure py-g construction-edge construction-side-2" ng-class="{'py-active':pyramidLessonEdit.highlight === 'g'}" x1="26" ng-attr-y1="[[lesson.diagram.sectionY ]]" ng-attr-x2="[[lesson.diagram.sectionX ]]" y2="78"/>
<line class="construction-edge construction-side-1" x1="26" y1="78" ng-attr-x2="[[lesson.diagram.sectionX]]" y2="78"/>
<text class="py-label construction-label construction-side-0 py-h" x="16" ng-attr-y="[[(lesson.diagram.sectionY+78)/2]]">h</text>
<text class="py-label construction-label construction-side-1" ng-attr-x="[[(lesson.diagram.sectionX+26)/2]]" y="94">r</text>
<text class="py-label construction-label construction-side-2 py-g" ng-attr-x="[[(lesson.diagram.sectionX+26)/2+9]]" ng-attr-y="[[(lesson.diagram.sectionY+78)/2-4]]">g</text>
</svg></div>
<?php $constructionEdit = 'pyramidLessonEdit'; $constructionId = 'cone-axis'; $constructionLabel = 'r, h, g'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?>
<div class="ss-formula-rule"><math><mi>g</mi><mo>=</mo><msqrt><mrow><msup><mi>r</mi><mn>2</mn></msup><mo>+</mo><msup><mi>h</mi><mn>2</mn></msup></mrow></msqrt></math></div>
<div class="ss-formula-application">√([[formatLessonOperand(lesson.R)]]² + [[formatLessonOperand(lesson.h)]]²) <strong>[[referenceEquality(lesson.R,lesson.h,lesson.g)]] [[formatLessonOperand(lesson.g)]] mm</strong></div>
</details>
<details class="ss-formula py-topic"><summary>[[i18n.t('meshProperties.geometryLesson.surfaceTopic')]]</summary>
<p>[[i18n.t(lesson.cone ? 'meshProperties.circularLesson.coneNetNote' : 'meshProperties.circularLesson.cylinderNetNote')]]</p><div class="round-lesson-small">
<svg ng-if="!lesson.cone" class="ss-reference-diagram py-diagram" viewBox="0 0 156 144" role="img" aria-label="[[i18n.t('meshProperties.circularLesson.cylinderNetDiagram')]]">
<?php $surfacePattern = 'lesson-round-cylinder-hatch'; require __DIR__ . '/geometry-lesson-surface-pattern.php'; ?>
<circle class="ss-diagram-outline" cx="78" ng-attr-cy="[[lesson.diagram.net.upper]]" ng-class="{'lesson-region-svg':['S','round-bases'].includes(pyramidLessonEdit.highlight) || (pyramidLessonEdit.highlight === 'B' && pyramidLessonEdit.base === 'upper')}" ng-attr-style="[[(['S','round-bases'].includes(pyramidLessonEdit.highlight) || (pyramidLessonEdit.highlight === 'B' && pyramidLessonEdit.base === 'upper')) ? 'fill:url(#lesson-round-cylinder-hatch)' : undefined]]" ng-attr-r="[[lesson.diagram.net.r]]"/>
<rect class="ss-diagram-outline" ng-class="{'lesson-region-svg':['S','round-lateral'].includes(pyramidLessonEdit.highlight)}" ng-attr-style="[[(['S','round-lateral'].includes(pyramidLessonEdit.highlight)) ? 'fill:url(#lesson-round-cylinder-hatch)' : undefined]]" ng-attr-x="[[lesson.diagram.net.x]]" ng-attr-y="[[lesson.diagram.net.y]]" ng-attr-width="[[lesson.diagram.net.w]]" ng-attr-height="[[lesson.diagram.net.h]]"/>
<circle class="ss-diagram-outline" cx="78" ng-attr-cy="[[lesson.diagram.net.lower]]" ng-class="{'lesson-region-svg':['S','round-bases'].includes(pyramidLessonEdit.highlight) || (pyramidLessonEdit.highlight === 'B' && pyramidLessonEdit.base === 'lower')}" ng-attr-style="[[(['S','round-bases'].includes(pyramidLessonEdit.highlight) || (pyramidLessonEdit.highlight === 'B' && pyramidLessonEdit.base === 'lower')) ? 'fill:url(#lesson-round-cylinder-hatch)' : undefined]]" ng-attr-r="[[lesson.diagram.net.r]]"/>
</svg>
<svg ng-if="lesson.cone" class="ss-reference-diagram py-diagram" viewBox="0 0 156 144" role="img" aria-label="[[i18n.t('meshProperties.circularLesson.coneNetDiagram')]]">
<?php $surfacePattern = 'lesson-round-cone-hatch'; require __DIR__ . '/geometry-lesson-surface-pattern.php'; ?>
<path class="ss-diagram-outline" ng-class="{'lesson-region-svg':['S','round-lateral'].includes(pyramidLessonEdit.highlight)}" ng-attr-style="[[(['S','round-lateral'].includes(pyramidLessonEdit.highlight)) ? 'fill:url(#lesson-round-cone-hatch)' : undefined]]" ng-attr-d="[[lesson.diagram.net.sector]]"/>
<circle class="ss-diagram-outline" ng-class="{'lesson-region-svg':['S','B'].includes(pyramidLessonEdit.highlight)}" ng-attr-style="[[(['S','B'].includes(pyramidLessonEdit.highlight)) ? 'fill:url(#lesson-round-cone-hatch)' : undefined]]" cx="78" ng-attr-cy="[[lesson.diagram.net.baseY]]" ng-attr-r="[[lesson.diagram.net.r]]"/>
</svg>
</div>
<p class="round-net-values lesson-formula-list" ng-if="!lesson.cone"><span>C [[referenceEquality(lesson.C)]] [[formatLessonOperand(lesson.C)]] mm</span><span>h [[referenceEquality(lesson.h)]] [[formatLessonOperand(lesson.h)]] mm</span><span>r [[referenceEquality(lesson.R)]] [[formatLessonOperand(lesson.R)]] mm</span></p>
<p class="round-net-values lesson-formula-list" ng-if="lesson.cone"><span>g [[referenceEquality(lesson.g)]] [[formatLessonOperand(lesson.g)]] mm</span><span>r [[referenceEquality(lesson.R)]] [[formatLessonOperand(lesson.R)]] mm</span><span>α [[referenceEquality(lesson.diagram.net.angleDegrees)]] [[formatLessonOperand(lesson.diagram.net.angleDegrees)]]°</span></p>
<p ng-if="lesson.cone">α = 360° × r / g</p>
<p ng-if="lesson.diagram.net.thin">[[i18n.t('meshProperties.circularLesson.thinNet')]]</p>
<div ng-if="!lesson.cone"><div class="ss-formula-rule">L = C × h = 2πrh</div>
<?php $constructionEdit = 'pyramidLessonEdit'; $constructionId = 'round-lateral'; $constructionLabel = 'L'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?>
<div class="ss-formula-application">[[formatLessonOperand(lesson.C)]] × [[formatLessonOperand(lesson.h)]] <strong>[[referenceEquality(lesson.C,lesson.h,lesson.L)]] [[formatLessonOperand(lesson.L)]] mm²</strong></div><div class="ss-formula-rule">S = L + 2B</div>
<?php $constructionEdit = 'pyramidLessonEdit'; $constructionId = 'round-bases'; $constructionLabel = '2B'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?>
<?php $constructionEdit = 'pyramidLessonEdit'; $constructionId = 'S'; $constructionLabel = 'S'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?>
<div class="ss-formula-application">[[formatLessonOperand(lesson.L)]] + 2 × [[formatLessonOperand(lesson.B)]] <strong>[[referenceEquality(lesson.L,lesson.B,lesson.S)]] [[formatLessonOperand(lesson.S)]] mm²</strong></div><div class="ss-formula-rule">V = B × h</div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.B)]] × [[formatLessonOperand(lesson.h)]] <strong>[[referenceEquality(lesson.B,lesson.h,lesson.V)]] [[formatLessonOperand(lesson.V)]] mm³</strong></div></div><div ng-if="lesson.cone"><div class="ss-formula-rule">L = πrg</div>
<?php $constructionEdit = 'pyramidLessonEdit'; $constructionId = 'round-lateral'; $constructionLabel = 'L'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?>
<div class="ss-formula-application">π × [[formatLessonOperand(lesson.R)]] × [[formatLessonOperand(lesson.g)]] <strong>[[referenceEquality(lesson.R,lesson.g,lesson.L)]] [[formatLessonOperand(lesson.L)]] mm²</strong></div><div class="ss-formula-rule">S = L + B</div>
<?php $constructionEdit = 'pyramidLessonEdit'; $constructionId = 'S'; $constructionLabel = 'S'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?>
<div class="ss-formula-application">[[formatLessonOperand(lesson.L)]] + [[formatLessonOperand(lesson.B)]] <strong>[[referenceEquality(lesson.L,lesson.B,lesson.S)]] [[formatLessonOperand(lesson.S)]] mm²</strong></div><div class="ss-formula-rule"><math><mi>V</mi><mo>=</mo><mfrac><mrow><mi>B</mi><mo>×</mo><mi>h</mi></mrow><mn>3</mn></mfrac></math></div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.B)]] × [[formatLessonOperand(lesson.h)]] / 3 <strong>[[referenceEquality(lesson.B,lesson.h,lesson.V)]] [[formatLessonOperand(lesson.V)]] mm³</strong></div></div><p>[[i18n.t('meshProperties.circularLesson.comparison')]]</p>
</details>
<details class="ss-formula py-topic"><summary>[[i18n.t('meshProperties.circularLesson.digitalTopic')]]</summary>
<p>[[i18n.t('meshProperties.circularLesson.digitalNote')]]</p>
<div class="round-lesson-small">
<svg class="ss-reference-diagram py-diagram" viewBox="0 0 124 106" role="img" aria-label="[[i18n.t('meshProperties.circularLesson.meshDiagram')]]">
<circle class="round-mesh-circle" cx="62" cy="53" r="42"/>
<polygon class="ss-diagram-outline round-mesh-polygon" ng-attr-points="[[lesson.diagram.meshPolygon]]"/>
</svg>
</div>
<p>[[i18n.t(lesson.cone ? 'meshProperties.circularLesson.polygonPyramid' : 'meshProperties.circularLesson.polygonPrism')]]</p>
<p>[[i18n.t('meshProperties.circularLesson.segments')]] <strong>[[formatLessonOperand(lesson.segments)]]</strong>
<span ng-if="lesson.segments <= 12"> · [[i18n.t('meshProperties.polygonLesson.polygon' + lesson.segments)]]</span></p>
<table class="round-model-values">
<thead><tr><th></th><th scope="col">[[i18n.t('meshProperties.circularLesson.ideal')]]</th><th scope="col">[[i18n.t('meshProperties.circularLesson.polygonal')]]</th></tr></thead>
<tbody>
<tr><th scope="row">[[i18n.t('meshProperties.polygonLesson.perimeter')]] <span>mm</span></th><td>[[formatLessonResult(lesson.C)]]</td><td>[[formatLessonResult(lesson.polygonP)]]</td></tr>
<tr><th scope="row">[[i18n.t('meshProperties.polygonLesson.baseArea')]] <span>mm²</span></th><td>[[formatLessonResult(lesson.B)]]</td><td>[[formatLessonResult(lesson.polygonB)]]</td></tr>
<tr><th scope="row">[[i18n.t('meshProperties.polygonLesson.volume')]] <span>mm³</span></th><td>[[formatLessonResult(lesson.V)]]</td><td>[[formatLessonResult(lesson.meshV)]]</td></tr>
</tbody>
</table>
<p>[[i18n.t('meshProperties.circularLesson.meshDifference')]] <strong>≈ [[formatLessonOperand(lesson.meshDifference)]]%</strong></p>
<p>[[i18n.t('meshProperties.circularLesson.estimateNote')]]</p>
<p>[[i18n.t('meshProperties.circularLesson.resolutionNote')]]</p>
</details>
</details>
</div>
</section>
</div>
