<div pyramid-lesson ng-if="meshProperties.type === 'PyramidGeometry' || meshProperties.type === 'PrismapoligonaleGeometry'">
<section class="pyramid-inspector-v1-section ss-reference py-lesson" ng-repeat="lesson in getPyramidLesson() track by $index" aria-labelledby="py-lesson-title">
<h4 id="py-lesson-title">[[i18n.t('meshProperties.setSquare.reference')]]</h4>
<div class="ss-reference-intro">
<h5>[[i18n.t(lesson.prism ? 'meshProperties.prismLesson.subtitle' : 'meshProperties.pyramidLesson.subtitle')]]</h5>
<p>[[i18n.t(lesson.prism ? 'meshProperties.prismLesson.intro' : 'meshProperties.pyramidLesson.intro')]]</p>
</div>
<p class="ss-reference-history" ng-if="lesson.state !== 'regular'">[[i18n.t((lesson.prism ? 'meshProperties.prismLesson.' : 'meshProperties.pyramidLesson.') + lesson.state)]]</p>
<div ng-if="lesson.diagram">
<p class="sr-only" id="py-measure-hint">[[i18n.t('meshProperties.geometryLesson.highlightMeasure')]]</p>
<div class="lesson-base-heading"><h5 class="py-heading">[[i18n.t('meshProperties.polygonLesson.base')]] · [[i18n.t('meshProperties.polygonLesson.polygon' + lesson.sides)]]</h5>
<?php $baseSelectCondition = 'lesson.prism'; require __DIR__ . '/geometry-lesson-base-select.php'; ?>
</div>
<div class="ss-reference-overview">
<svg class="ss-reference-diagram py-diagram" viewBox="0 0 156 116" role="img" aria-label="[[i18n.t('meshProperties.polygonLesson.baseDiagram')]]"><polygon class="ss-diagram-outline" ng-attr-points="[[lesson.diagram.base]]"/><?php $surfacePattern = 'lesson-prism-cap-hatch'; require __DIR__ . '/geometry-lesson-surface-pattern.php'; ?>
<polygon ng-if="lesson.prism && pyramidLessonEdit.highlight === 'B'" class="lesson-region-svg" fill="url(#lesson-prism-cap-hatch)" ng-attr-points="[[lesson.diagram.base]]"/>
<text ng-if="lesson.prism && pyramidLessonEdit.highlight === 'B'" class="py-label" x="79" y="58">B</text><polygon ng-if="pyramidLessonEdit.highlight === 'P'" class="py-measure py-active" ng-class="{'lesson-reference-dashed': !lesson.prism || pyramidLessonEdit.base === 'lower'}" ng-attr-points="[[lesson.diagram.base]]"/>
<text ng-if="pyramidLessonEdit.highlight === 'P'" class="py-label" ng-attr-x="[[lesson.diagram.perimeterLabel[0] ]]" ng-attr-y="[[lesson.diagram.perimeterLabel[1] ]]">P</text><g ng-if="pyramidLessonEdit.highlight !== 'B'"><line class="py-measure py-l" ng-class="{'py-active':pyramidLessonEdit.highlight === 'l'}" ng-attr-x1="[[lesson.diagram.first[0] ]]" ng-attr-y1="[[lesson.diagram.first[1] ]]" ng-attr-x2="[[lesson.diagram.second[0] ]]" ng-attr-y2="[[lesson.diagram.second[1] ]]"><title>[[i18n.t('meshProperties.polygonLesson.side')]]</title></line><line class="py-measure py-r" ng-class="{'py-active':pyramidLessonEdit.highlight === 'r'}" ng-attr-x1="[[lesson.diagram.center[0] ]]" ng-attr-y1="[[lesson.diagram.center[1] ]]" ng-attr-x2="[[lesson.diagram.edge[0] ]]" ng-attr-y2="[[lesson.diagram.edge[1] ]]"><title>[[i18n.t('meshProperties.polygonLesson.baseApothem')]]</title></line><line class="py-measure py-R" ng-class="{'py-active':pyramidLessonEdit.highlight === 'R'}" ng-attr-x1="[[lesson.diagram.center[0] ]]" ng-attr-y1="[[lesson.diagram.center[1] ]]" ng-attr-x2="[[lesson.diagram.vertex[0] ]]" ng-attr-y2="[[lesson.diagram.vertex[1] ]]"><title>[[i18n.t('meshProperties.polygonLesson.radius')]]</title></line><text class="py-label py-l" ng-attr-x="[[lesson.diagram.baseLabels.l[0] ]]" ng-attr-y="[[lesson.diagram.baseLabels.l[1] ]]">l</text><text class="py-label py-r" ng-attr-x="[[lesson.diagram.baseLabels.r[0] ]]" ng-attr-y="[[lesson.diagram.baseLabels.r[1] ]]">r</text><text class="py-label py-R" ng-attr-x="[[lesson.diagram.baseLabels.R[0] ]]" ng-attr-y="[[lesson.diagram.baseLabels.R[1] ]]">R</text></g></svg>
<dl class="ss-reference-values"><dt>[[i18n.t('meshProperties.polygonLesson.sides')]]</dt><dd>[[formatLessonResult(lesson.sides)]] <span></span></dd>
<dt><button type="button" class="py-measure-select" aria-describedby="py-measure-hint" ng-click="highlightPyramidMeasure('l')" ng-keydown="pyramidLessonKey($event,'l')" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'l']]">[[i18n.t('meshProperties.polygonLesson.side')]]&nbsp;<var>l</var></button></dt><dd>[[formatLessonResult(lesson.l)]] <span>mm</span></dd>
<dt ng-repeat-start="symbol in ['R','r']"><button type="button" class="py-measure-select" aria-describedby="py-measure-hint" ng-click="highlightPyramidMeasure(symbol)" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === symbol]]">[[i18n.t(symbol === 'R' ? 'meshProperties.polygonLesson.radius' : 'meshProperties.polygonLesson.baseApothem')]]&nbsp;<var>[[symbol]]</var></button></dt><dd ng-repeat-end>[[formatLessonResult(lesson[symbol])]] <span>mm</span></dd>
<dt><button type="button" class="py-measure-select" aria-describedby="py-measure-hint" ng-click="highlightPyramidMeasure('P')" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'P']]">[[i18n.t('meshProperties.polygonLesson.perimeter')]]&nbsp;<var>P</var></button></dt><dd>[[formatLessonResult(lesson.P)]] <span>mm</span></dd>
<dt><button ng-if="lesson.prism" type="button" class="py-measure-select" ng-click="highlightPyramidMeasure('B')" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'B']]">[[i18n.t('meshProperties.polygonLesson.baseArea')]]&nbsp;<var>B</var></button><span ng-if="!lesson.prism">[[i18n.t('meshProperties.polygonLesson.baseArea')]]&nbsp;<var>B</var></span></dt><dd>[[formatLessonResult(lesson.B)]] <span>mm²</span></dd></dl>
</div>
<h5 class="py-heading">[[i18n.t(lesson.prism ? 'meshProperties.prismLesson.solid' : 'meshProperties.pyramidLesson.solid')]]</h5>
<div class="ss-reference-overview">
<svg ng-if="!lesson.prism" class="ss-reference-diagram py-diagram" viewBox="0 0 156 116" role="img" aria-label="[[i18n.t('meshProperties.pyramidLesson.solidDiagram')]]"><polygon class="ss-diagram-outline" ng-attr-points="[[lesson.diagram.footprint]]"/><path class="py-wire" ng-attr-d="[[lesson.diagram.wire]]"/><line class="py-measure py-h" ng-class="{'py-active':pyramidLessonEdit.highlight === 'h'}" ng-attr-x1="[[lesson.diagram.top[0] ]]" ng-attr-y1="[[lesson.diagram.top[1] ]]" ng-attr-x2="[[lesson.diagram.floor[0] ]]" ng-attr-y2="[[lesson.diagram.floor[1] ]]"><title>[[i18n.t('meshProperties.polygonLesson.height')]]</title></line><line class="py-measure py-a" ng-class="{'py-active':pyramidLessonEdit.highlight === 'a'}" ng-attr-x1="[[lesson.diagram.top[0] ]]" ng-attr-y1="[[lesson.diagram.top[1] ]]" ng-attr-x2="[[lesson.diagram.side[0] ]]" ng-attr-y2="[[lesson.diagram.side[1] ]]"><title>[[i18n.t('meshProperties.pyramidLesson.faceApothem')]]</title></line><line class="py-measure py-e" ng-class="{'py-active':pyramidLessonEdit.highlight === 'e'}" ng-attr-x1="[[lesson.diagram.top[0] ]]" ng-attr-y1="[[lesson.diagram.top[1] ]]" ng-attr-x2="[[lesson.diagram.end[0] ]]" ng-attr-y2="[[lesson.diagram.end[1] ]]"><title>[[i18n.t('meshProperties.pyramidLesson.edge')]]</title></line><text class="py-label py-h" ng-attr-x="[[lesson.diagram.solidLabels.h[0] ]]" ng-attr-y="[[lesson.diagram.solidLabels.h[1] ]]">h</text><text class="py-label py-a" ng-attr-x="[[lesson.diagram.solidLabels.a[0] ]]" ng-attr-y="[[lesson.diagram.solidLabels.a[1] ]]">a</text><text class="py-label py-e" ng-attr-x="[[lesson.diagram.solidLabels.e[0] ]]" ng-attr-y="[[lesson.diagram.solidLabels.e[1] ]]">e</text></svg>
<svg ng-if="lesson.prism" class="ss-reference-diagram py-diagram" viewBox="0 0 156 116" role="img" aria-label="[[i18n.t('meshProperties.prismLesson.solidDiagram')]]"><polygon class="ss-diagram-outline" ng-attr-points="[[lesson.diagram.bottom]]"/><polygon class="ss-diagram-outline" ng-attr-points="[[lesson.diagram.upper]]"/><path class="py-wire" ng-attr-d="[[lesson.diagram.wires]]"/><?php $surfacePattern = 'lesson-prism-solid-hatch'; require __DIR__ . '/geometry-lesson-surface-pattern.php'; ?>
<g ng-if="pyramidLessonEdit.highlight === 'S' || pyramidLessonEdit.highlight === 'prism-area-lateral'">
<polygon ng-repeat="face in lesson.diagram.front track by $index" class="lesson-region-svg" fill="url(#lesson-prism-solid-hatch)" ng-attr-points="[[face]]"/>
</g>
<polygon ng-if="pyramidLessonEdit.highlight === 'S' || pyramidLessonEdit.highlight === 'prism-area-bases'" class="lesson-region-svg" fill="url(#lesson-prism-solid-hatch)" ng-attr-points="[[lesson.diagram.upper]]"/><line class="py-measure py-h" ng-class="{'py-active':pyramidLessonEdit.highlight === 'h'}" ng-attr-x1="[[lesson.diagram.height[0][0] ]]" ng-attr-y1="[[lesson.diagram.height[0][1] ]]" ng-attr-x2="[[lesson.diagram.height[1][0] ]]" ng-attr-y2="[[lesson.diagram.height[1][1] ]]"/><line class="py-measure py-d" ng-class="{'py-active':pyramidLessonEdit.highlight === 'd'}" ng-attr-x1="[[lesson.diagram.diagonal[0][0] ]]" ng-attr-y1="[[lesson.diagram.diagonal[0][1] ]]" ng-attr-x2="[[lesson.diagram.diagonal[1][0] ]]" ng-attr-y2="[[lesson.diagram.diagonal[1][1] ]]"/><text class="py-label py-h" ng-attr-x="[[lesson.diagram.heightLabel[0] ]]" ng-attr-y="[[lesson.diagram.heightLabel[1] ]]">h</text><text class="py-label py-d" ng-attr-x="[[lesson.diagram.diagonalLabel[0] ]]" ng-attr-y="[[lesson.diagram.diagonalLabel[1] ]]">d</text></svg>
<dl class="ss-reference-values"><dt><button type="button" class="py-measure-select" aria-describedby="py-measure-hint" ng-click="highlightPyramidMeasure('h')" ng-keydown="pyramidLessonKey($event,'h')" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'h']]">[[i18n.t('meshProperties.polygonLesson.height')]]&nbsp;<var>h</var></button></dt><dd>[[formatLessonResult(lesson.h)]] <span>mm</span></dd>
<dt ng-repeat-start="symbol in (lesson.prism ? ['d'] : ['a','e'])"><button type="button" class="py-measure-select" aria-describedby="py-measure-hint" ng-click="highlightPyramidMeasure(symbol)" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === symbol]]">[[i18n.t(symbol === 'd' ? 'meshProperties.prismLesson.faceTopic' : symbol === 'a' ? 'meshProperties.pyramidLesson.faceApothem' : 'meshProperties.pyramidLesson.edge')]]&nbsp;<var>[[symbol]]</var></button></dt><dd ng-repeat-end>[[formatLessonResult(lesson[symbol])]] <span>mm</span></dd>
<dt><button ng-if="lesson.prism" type="button" class="py-measure-select" ng-click="highlightPyramidMeasure('S')" ng-attr-aria-pressed="[[pyramidLessonEdit.highlight === 'S']]">[[i18n.t('meshProperties.polygonLesson.totalArea')]]&nbsp;<var>S</var></button><span ng-if="!lesson.prism">[[i18n.t('meshProperties.polygonLesson.totalArea')]]</span></dt><dd>[[formatLessonResult(lesson.S)]] <span>mm²</span></dd>
<dt>[[i18n.t('meshProperties.polygonLesson.volume')]]&nbsp;<var>V</var></dt><dd>[[formatLessonResult(lesson.V)]] <span>mm³</span></dd></dl>
</div>
<?php $referenceEdit = 'pyramidLessonEdit'; require __DIR__ . '/geometry-lesson-reference-note.php'; ?>

<?php
$dimensionEdit = 'pyramidLessonEdit';
$dimensionId = 'py-lesson';
$dimensionTitle = 'meshProperties.polygonLesson.sizeBase';
$dimensionSync = 'selectPyramidLessonMode';
$dimensionUpdate = 'updatePyramidDraft';
$dimensionApply = 'applyPyramidLesson';
$dimensionTarget = ['polygonLesson.radius','R'];
$dimensionCurrent = 'lesson.R';
$dimensionEffect = "i18n.t(lesson.prism ? 'meshProperties.dimensionLesson.prismEffect' : 'meshProperties.dimensionLesson.pyramidEffect', {height: formatDimensionOperand(lesson.h), sides: lesson.sides})";
$triangle = 'lesson.sides === 3';
$square = 'lesson.sides === 4';
$hexagon = 'lesson.sides === 6';
$general = 'lesson.sides !== 3 && lesson.sides !== 4 && lesson.sides !== 6';
$fromArea = "pyramidLessonEdit.mode === 'B'";
$fromApothem = "pyramidLessonEdit.mode === 'r'";
$dimensionNotes = [
    ["$triangle && pyramidLessonEdit.mode !== 'R'",'meshProperties.polygonLesson.triangleCenter'],
    ["$triangle && $fromArea",'meshProperties.polygonLesson.triangleAltitude'],
    ["$square && pyramidLessonEdit.mode !== 'R'",'meshProperties.polygonLesson.squareDiagonal'],
    ["$hexagon && pyramidLessonEdit.mode !== 'R'",'meshProperties.dimensionLesson.hexagon'],
    ["$hexagon && $fromApothem",'meshProperties.polygonLesson.hexagonAltitude'],
    ["$hexagon && $fromArea",'meshProperties.polygonLesson.hexagonArea'],
    ["$general && $fromArea",'meshProperties.polygonLesson.centralTriangles'],
    ["lesson.state === 'nominal'",'meshProperties.dimensionLesson.nominal'],
];
$sides = '[[lesson.sides]]';
$sideSteps = [
    ['R = l / √3',null,'%s / √3',$triangle],
    ['d² = 2l²','R = l√2 / 2','%s × √2 / 2',$square],
    ['R = l',null,null,$hexagon],
    ['l = 2R sin(180° / n)','R = l / (2 sin(180° / n))',"%s / (2 sin(180° / $sides))",$general],
];
$fromSide = static fn($step) => [...$step,['R','result','side']];
$dimensionModes = [
    'l'=>['polygonLesson.side','mm',$sideSteps],
    'R'=>['polygonLesson.radius','mm'],
    'r'=>['polygonLesson.baseApothem','mm',[
        ['R = 2r',null,'2 × %s',$triangle],
        ['r = l / 2','R = r√2','%s × √2',$square],
        ['r = R√3 / 2','R = 2r / √3','2 × %s / √3',$hexagon],
        ['r = R cos(180° / n)','R = r / cos(180° / n)',"%s / cos(180° / $sides)",$general],
    ]],
    'P'=>['polygonLesson.perimeter','mm',[
        ['P = n × l','l = P / n',"%s / $sides",null,['l','side','value']],
        ...array_map($fromSide,$sideSteps),
    ]],
    'B'=>['polygonLesson.baseArea','mm²',[
        ['B = l²√3 / 4','l = √(4B / √3)','√(4 × %s / √3)',$triangle,['l','side','value']],
        ['B = l²','l = √B','√(%s)',$square,['l','side','value']],
        ['B = 3√3 × l² / 2','l = √(2B / (3√3))','√(2 × %s / (3√3))',$hexagon,['l','side','value']],
        ...array_map($fromSide,array_slice($sideSteps,0,3)),
        ['B = nR² sin(360° / n) / 2','R = √(2B / (n sin(360° / n)))',
            "√(2 × %s / ($sides sin(360° / $sides)))",$general],
    ]],
];
require __DIR__ . '/geometry-lesson-dimension.php';
?>
<details class="pyramid-inspector-v1-advanced ss-reference-disclosure py-formulas">
<summary>[[i18n.t('meshProperties.setSquare.formulas')]]</summary>
<?php require __DIR__ . '/geometry-lesson-rounding.php'; ?>
<details class="ss-formula py-topic"><summary>[[i18n.t('meshProperties.polygonLesson.baseTopic')]]</summary><p>[[i18n.t('meshProperties.polygonLesson.baseExplanation')]]</p><div class="ss-formula-rule">P = n × l</div><div class="ss-formula-application">[[formatLessonOperand(lesson.sides)]] × [[formatLessonOperand(lesson.l)]] <strong>[[referenceEquality(lesson.l,lesson.P)]] [[formatLessonOperand(lesson.P)]] mm</strong></div><div class="ss-formula-rule">B = <math><mfrac><mrow><mi>P</mi><mo>×</mo><mi>r</mi></mrow><mn>2</mn></mfrac></math></div><div class="ss-formula-application">[[formatLessonOperand(lesson.P)]] × [[formatLessonOperand(lesson.r)]] / 2 <strong>[[referenceEquality(lesson.P,lesson.r,lesson.B)]] [[formatLessonOperand(lesson.B)]] mm²</strong></div><div ng-if="lesson.prism && lesson.sides === 6">
<div class="ss-formula-rule">A<sub>△</sub> = l × r / 2</div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.l)]] × [[formatLessonOperand(lesson.r)]] / 2
<strong>[[referenceEquality(lesson.l,lesson.r,lesson.B / lesson.sides)]] [[formatLessonOperand(lesson.B / lesson.sides)]] mm²</strong></div>
<?php $constructionId = 'base-triangle'; $constructionLabel = 'A<sub>△</sub>'; require __DIR__ . '/prism-polygon-construction.php'; ?>
</div><?php require __DIR__ . '/polygon-elementary-explanation.php'; ?></details>
<details ng-if="!lesson.prism" class="ss-formula py-topic">
<summary>[[i18n.t('meshProperties.pyramidLesson.spaceTopic')]]</summary>
<p>[[i18n.t('meshProperties.pyramidLesson.spaceExplanation')]]</p>
<?php foreach ([
    ['apothem','pyramid-apothem','apothemTriangle','r','a'],
    ['spigolo','pyramid-edge','edgeTriangle','R','e'],
] as [$diagram,$constructionId,$description,$baseSymbol,$resultSymbol]): ?>
<div class="construction-row">
<svg class="ss-reference-diagram py-diagram" viewBox="0 0 112 93" role="img"
    ng-class="{'construction-active':pyramidLessonEdit.highlight === '<?= $constructionId ?>'}"
    ng-attr-style="[[pyramidLessonEdit.constructionStyle]]" ng-attr-aria-label="[[i18n.t('meshProperties.pyramidLesson.<?= $description ?>')]]">
<?php $constructionPoints = "lesson.diagram.$diagram.construction"; require __DIR__ . '/geometry-lesson-construction-edges.php'; ?>
<path class="py-right-angle" d="M22 63h7v7"/>
<?php foreach (['h'=>'h','base'=>$baseSymbol,'slope'=>$resultSymbol] as $location=>$symbol): ?>
<text class="py-label construction-label construction-side-<?= ['h'=>0,'base'=>1,'slope'=>2][$location] ?>" ng-attr-x="[[lesson.diagram.<?= $diagram ?>.<?= $location ?>[0] ]]" ng-attr-y="[[lesson.diagram.<?= $diagram ?>.<?= $location ?>[1] ]]"><?= $symbol ?></text>
<?php endforeach; ?>
</svg>
<div>
<div class="ss-formula-rule"><?= $resultSymbol ?> = √(h² + <?= $baseSymbol ?>²)</div>
<div class="ss-formula-application">√([[formatLessonOperand(lesson.h)]]² + [[formatLessonOperand(lesson.<?= $baseSymbol ?>)]]²) <strong>[[referenceEquality(lesson.h,lesson.<?= $baseSymbol ?>,lesson.<?= $resultSymbol ?>)]] [[formatLessonOperand(lesson.<?= $resultSymbol ?>)]] mm</strong></div>
<div ng-if="lesson.state === 'regular'">
<?php $constructionEdit = 'pyramidLessonEdit'; $constructionLabel = "h, $baseSymbol, $resultSymbol"; require __DIR__ . '/geometry-lesson-construction-button.php'; ?>
</div>
</div>
</div>
<?php endforeach; ?>
</details>
<details ng-if="!lesson.prism" class="ss-formula py-topic"><summary>[[i18n.t('meshProperties.geometryLesson.surfaceTopic')]]</summary><p>[[i18n.t('meshProperties.pyramidLesson.surfaceExplanation')]]</p><div class="ss-formula-rule">L = <math><mfrac><mrow><mi>P</mi><mo>×</mo><mi>a</mi></mrow><mn>2</mn></mfrac></math></div><div class="ss-formula-application">[[formatLessonOperand(lesson.P)]] × [[formatLessonOperand(lesson.a)]] / 2 <strong>[[referenceEquality(lesson.P,lesson.a,lesson.L)]] [[formatLessonOperand(lesson.L)]] mm²</strong></div><div class="ss-formula-rule">S = B + L</div><div class="ss-formula-application">[[formatLessonOperand(lesson.B)]] + [[formatLessonOperand(lesson.L)]] <strong>[[referenceEquality(lesson.B,lesson.L,lesson.S)]] [[formatLessonOperand(lesson.S)]] mm²</strong></div><div class="ss-formula-rule">V = <math><mfrac><mrow><mi>B</mi><mo>×</mo><mi>h</mi></mrow><mn>3</mn></mfrac></math></div><div class="ss-formula-application">[[formatLessonOperand(lesson.B)]] × [[formatLessonOperand(lesson.h)]] / 3 <strong>[[referenceEquality(lesson.B,lesson.h,lesson.V)]] [[formatLessonOperand(lesson.V)]] mm³</strong></div><p>[[i18n.t('meshProperties.pyramidLesson.prismNote')]]</p></details>
<details ng-if="lesson.prism" class="ss-formula py-topic"><summary>[[i18n.t('meshProperties.prismLesson.faceTopic')]]</summary><p>[[i18n.t('meshProperties.prismLesson.faceNote')]]</p><div class="prism-face-diagram"><svg ng-attr-style="[[pyramidLessonEdit.constructionStyle]]" class="ss-reference-diagram py-diagram" viewBox="0 0 112 94" role="img" ng-class="{'construction-active':pyramidLessonEdit.highlight === 'prism-face'}" aria-label="[[i18n.t('meshProperties.prismLesson.faceDiagram')]]"><polygon class="ss-diagram-outline construction-outline" ng-attr-points="[[lesson.diagram.face.points]]"/><?php $constructionPoints = 'lesson.diagram.face.construction'; require __DIR__ . '/geometry-lesson-construction-edges.php'; ?><text class="py-label py-h construction-label construction-side-1" ng-attr-x="[[lesson.diagram.face.heightLabel[0] ]]" ng-attr-y="[[lesson.diagram.face.heightLabel[1] ]]">h</text><text class="py-label py-l construction-label construction-side-0" ng-attr-x="[[lesson.diagram.face.sideLabel[0] ]]" ng-attr-y="[[lesson.diagram.face.sideLabel[1] ]]">l</text><text class="py-label py-d construction-label construction-side-2" ng-attr-x="[[lesson.diagram.face.diagonalLabel[0] ]]" ng-attr-y="[[lesson.diagram.face.diagonalLabel[1] ]]">d</text></svg></div><?php $constructionEdit = 'pyramidLessonEdit'; $constructionId = 'prism-face'; $constructionLabel = 'l, h, d'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?><div class="ss-formula-rule"><math><mi>d</mi><mo>=</mo><msqrt><mrow><msup><mi>l</mi><mn>2</mn></msup><mo>+</mo><msup><mi>h</mi><mn>2</mn></msup></mrow></msqrt></math></div><div class="ss-formula-application">√([[formatLessonOperand(lesson.l)]]² + [[formatLessonOperand(lesson.h)]]²) <strong>[[referenceEquality(lesson.l,lesson.h,lesson.d)]] [[formatLessonOperand(lesson.d)]] mm</strong></div></details>
<?php require __DIR__ . '/prism-geometry-surfaces.php'; ?>
<details class="ss-formula py-topic"><summary>[[i18n.t('meshProperties.polygonLesson.trigTopic')]]</summary><div class="ss-formula-rule">l = 2R sin(180° / n)</div><div class="ss-formula-application">2 × [[formatLessonOperand(lesson.R)]] × sin(180° / [[formatLessonOperand(lesson.sides)]]) <strong>[[referenceEquality(lesson.R,lesson.l)]] [[formatLessonOperand(lesson.l)]] mm</strong></div><div class="ss-formula-rule">r = R cos(180° / n)</div><div class="ss-formula-application">[[formatLessonOperand(lesson.R)]] × cos(180° / [[formatLessonOperand(lesson.sides)]]) <strong>[[referenceEquality(lesson.R,lesson.r)]] [[formatLessonOperand(lesson.r)]] mm</strong></div><p>[[i18n.t('meshProperties.polygonLesson.inverseNote')]]</p><div class="ss-formula-rule lesson-formula-list"><span>R = <math><mfrac><mrow><mi>l</mi></mrow><mn>2 sin(180° / n)</mn></mfrac></math></span><span>R = <math><mfrac><mrow><mi>r</mi></mrow><mn>cos(180° / n)</mn></mfrac></math></span></div><p>[[i18n.t('meshProperties.polygonLesson.centralTriangles')]]</p><div class="ss-formula-rule">B = nR² sin(360° / n) / 2</div></details>
</details>
</div>
</section>
</div>
