<div box-lesson ng-if="meshProperties.type === 'BoxGeometry'">
<section class="pyramid-inspector-v1-section ss-reference py-lesson box-lesson" ng-repeat="lesson in [getBoxLesson()] track by $index" aria-labelledby="box-lesson-title">
<h4 id="box-lesson-title">[[i18n.t('meshProperties.setSquare.reference')]]</h4>
<div class="ss-reference-intro" ng-if="lesson.diagram">
<h5>[[i18n.t(lesson.cube ? 'meshProperties.boxLesson.cubeSubtitle' : 'meshProperties.boxLesson.boxSubtitle')]]</h5>
<p>[[i18n.t(lesson.cube ? 'meshProperties.boxLesson.cubeIntro' : 'meshProperties.boxLesson.boxIntro')]]</p>
</div>
<p class="ss-reference-history" ng-if="lesson.state !== 'regular'">[[i18n.t('meshProperties.boxLesson.' + lesson.state)]]</p>
<div ng-if="lesson.diagram">
<div class="ss-reference-overview">
<svg class="ss-reference-diagram py-diagram" viewBox="0 0 156 116" role="img" ng-attr-aria-label="[[i18n.t(lesson.cube ? 'meshProperties.boxLesson.cubeDiagram' : 'meshProperties.boxLesson.boxDiagram')]]">
<path class="ss-diagram-outline" ng-attr-d="[[lesson.diagram.outline]]"/><?php $surfacePattern = 'lesson-cube-solid-hatch'; require __DIR__ . '/geometry-lesson-surface-pattern.php'; ?>
<g ng-if="boxEdit.highlight === 'B' || boxEdit.highlight === 'S'">
<polygon ng-repeat="face in lesson.diagram.surfaceFaces track by $index" ng-if="$first || boxEdit.highlight === 'S'"
    class="lesson-region-svg" fill="url(#lesson-cube-solid-hatch)" ng-attr-points="[[face]]"/>
<text class="py-label" x="14" y="20">[[boxEdit.highlight]]</text>
</g>
<path class="box-hidden" ng-attr-d="[[lesson.diagram.hidden]]"/>
<path ng-if="lesson.diagram.references[boxEdit.highlight]" class="py-measure py-active" ng-class="{'lesson-reference-dashed':lesson.state === 'ideal' || boxEdit.highlight === 'D'}" ng-attr-d="[[lesson.diagram.references[boxEdit.highlight] ]]"/>
<text ng-if="lesson.diagram.references[boxEdit.highlight]" class="py-label" x="14" y="20">[[boxEdit.highlight]]</text>
<g ng-if="!lesson.cube"><text class="py-label" ng-repeat="label in lesson.diagram.labels" ng-attr-x="[[label.x]]" ng-attr-y="[[label.y]]">[[label.symbol]]</text></g>
<text ng-if="lesson.cube" class="py-label" x="67" y="111">l</text>
</svg>
<dl class="ss-reference-values">
<?php foreach (['l'=>'boxLesson.edge','a'=>'parameter.width','b'=>'parameter.depth','h'=>'polygonLesson.height',
    'd'=>'boxLesson.baseDiagonal','D'=>'boxLesson.solidDiagonal','dh'=>'boxLesson.faceDiagonal','bh'=>'boxLesson.faceDiagonal'] as $symbol=>$key):
    $condition = ['l'=>'lesson.cube', 'd'=>'lesson.diagram', 'D'=>'lesson.diagram'][$symbol] ?? '!lesson.cube';
?>
<dt ng-if="<?= $condition ?>"><button type="button" class="py-measure-select" ng-click="highlightBoxMeasure('<?= $symbol ?>')" ng-attr-aria-pressed="[[boxEdit.highlight === '<?= $symbol ?>']]">[[i18n.t('meshProperties.<?= $key ?>')]]&nbsp;<var><?= $symbol ?></var></button></dt><dd ng-if="<?= $condition ?>">[[formatLessonResult(lesson.<?= $symbol ?>)]] <span>mm</span></dd>
<?php endforeach; ?>
<?php foreach (['B'=>'boxLesson.faceArea','S'=>'polygonLesson.totalArea'] as $symbol=>$key): ?>
<dt><button ng-if="lesson.state === 'regular'" type="button" class="py-measure-select"
    ng-click="highlightBoxMeasure('<?= $symbol ?>')" ng-attr-aria-pressed="[[boxEdit.highlight === '<?= $symbol ?>']]">[[i18n.t(<?= $symbol==='B' ? "lesson.cube ? 'meshProperties.boxLesson.faceArea' : 'meshProperties.polygonLesson.baseArea'" : "'meshProperties.polygonLesson.totalArea'" ?>)]]&nbsp;<var><?= $symbol ?></var></button>
<span ng-if="lesson.state !== 'regular'">[[i18n.t(<?= $symbol==='B' ? "lesson.cube ? 'meshProperties.boxLesson.faceArea' : 'meshProperties.polygonLesson.baseArea'" : "'meshProperties.polygonLesson.totalArea'" ?>)]]</span></dt>
<dd>[[formatLessonResult(lesson.<?= $symbol ?>)]] <span>mm²</span></dd>
<?php endforeach; ?>
<dt>[[i18n.t('meshProperties.polygonLesson.volume')]]</dt><dd>[[formatLessonResult(lesson.V)]] <span>mm³</span></dd>
</dl>
</div>
<?php $referenceEdit = 'boxEdit'; require __DIR__ . '/geometry-lesson-reference-note.php'; ?>

<?php $boxModes = ['l'=>'boxLesson.edge','d'=>'boxLesson.baseDiagonal','D'=>'boxLesson.solidDiagonal',
    'B'=>'boxLesson.faceArea','S'=>'polygonLesson.totalArea','V'=>'polygonLesson.volume']; ?>
<details class="pyramid-inspector-v1-advanced ss-reference-disclosure py-build" ng-if="lesson.canBuild">
<summary>[[i18n.t('meshProperties.boxLesson.sizeCube')]]</summary>
<label for="box-lesson-mode">[[i18n.t('meshProperties.polygonLesson.defineThrough')]]</label>
<select id="box-lesson-mode" class="cad-select" ng-model="boxEdit.mode" ng-change="syncBoxMode()">
<?php foreach ($boxModes as $mode=>$key): ?>
<option value="<?= $mode ?>">[[i18n.t('meshProperties.<?= $key ?>')]]</option>
<?php endforeach; ?>
</select>
<label for="box-lesson-value">
<?php foreach ($boxModes as $mode=>$key): ?>
<span ng-if="boxEdit.mode === '<?= $mode ?>'">[[i18n.t('meshProperties.<?= $key ?>')]]</span>
<?php endforeach; ?> ([[boxEdit.mode === 'V' ? 'mm³' : (boxEdit.mode === 'B' || boxEdit.mode === 'S') ? 'mm²' : 'mm']])</label>
<form class="lesson-dimension-form" ng-submit="applyBoxLesson()">
<input id="box-lesson-value" class="cad-field" type="text" inputmode="decimal" ng-model="boxEdit.text" ng-change="updateBoxDraft()" aria-describedby="box-lesson-effect box-lesson-error" ng-attr-aria-invalid="[[!!boxEdit.invalid]]" ng-keydown="submitLessonOnEnter($event, applyBoxLesson)"/>
<div class="box-dimension-calculation lesson-dimension-calculation">
<strong>
<?php foreach ($boxModes as $mode=>$key): ?>
<span ng-if="boxEdit.mode === '<?= $mode ?>'">[[i18n.t('meshProperties.<?= $key ?>')]]</span>
<?php endforeach; ?> <span ng-if="boxEdit.mode !== 'l'">→ [[i18n.t('meshProperties.boxLesson.edge')]]</span></strong>
<?php foreach ([
    'd'=>['d = l√2','l = d / √2','%s / √2'],
    'D'=>['D = l√3','l = D / √3','%s / √3'],
    'B'=>['B = l²','l = √B','√(%s)'],
    'S'=>['S = 6l²','l = √(S / 6)','√(%s / 6)'],
    'V'=>['V = l³','l = ∛V','∛(%s)'],
] as $mode=>[$relation,$inverse,$substitution]): ?>
<div ng-if="boxEdit.mode === '<?= $mode ?>'">
<div class="ss-formula-rule lesson-formula-list"><span><?= $relation ?></span><span>→ <?= $inverse ?></span></div>
<div class="ss-formula-application" ng-if="boxEdit.draft.side !== undefined">
<span>l [[dimensionOperandExact(boxEdit.draft.value) ? '=' : '≈']] <?= sprintf($substitution, '[[formatDimensionOperand(boxEdit.draft.value)]]') ?></span>
<strong>[[dimensionOperandExact(boxEdit.draft.value) && dimensionOperandExact(boxEdit.draft.side) ? '=' : '≈']] [[formatDimensionOperand(boxEdit.draft.side)]] mm</strong>
</div>
</div>
<?php endforeach; ?>
<p id="box-lesson-effect">
<span class="lesson-current-edge" ng-if="boxEdit.draft.state === 'current'">[[i18n.t('meshProperties.boxLesson.currentEdge')]] <strong>[[formatLessonOperand(lesson.l)]] mm</strong></span>
<strong class="lesson-current-edge" ng-if="boxEdit.mode === 'l' && boxEdit.draft.side !== undefined">[[dimensionOperandExact(boxEdit.draft.side) ? '' : '≈ ']][[formatDimensionOperand(boxEdit.draft.side)]] mm</strong>
[[i18n.t('meshProperties.boxLesson.edgeEffect')]]
</p>
<div id="box-lesson-error" role="status" ng-switch="boxEdit.draft.state">
<span ng-switch-when="format">[[i18n.t('meshProperties.boxLesson.draftFormat')]]</span>
<span ng-switch-when="domain">[[i18n.t('meshProperties.boxLesson.draftDomain')]]</span>
<span ng-switch-when="below">[[i18n.t('meshProperties.boxLesson.draftMinimum')]] [[formatLessonOperand(boxEdit.draft.limit)]] mm.</span>
<span ng-switch-when="above">[[i18n.t('meshProperties.boxLesson.draftMaximum')]] [[formatLessonOperand(boxEdit.draft.limit)]] mm.</span>
</div>
</div>
<button type="submit" class="lesson-action" ng-disabled="boxEdit.draft.state !== 'ready'">[[i18n.t('meshProperties.polygonLesson.apply')]]</button>
</form>
</details>
<details class="pyramid-inspector-v1-advanced ss-reference-disclosure py-formulas">
<summary>[[i18n.t('meshProperties.setSquare.formulas')]]</summary>
<?php require __DIR__ . '/geometry-lesson-rounding.php'; ?>
<details class="ss-formula py-topic">
<summary>[[i18n.t('meshProperties.boxLesson.pythagoras')]]</summary>
<p>[[i18n.t('meshProperties.boxLesson.diagonalNote')]]</p>
<?php foreach (['box-base'=>'d','box-space'=>'D'] as $constructionId=>$constructionLabel):
    $isBase = $constructionId === 'box-base';
    $diagram = $isBase ? 'constructionBase' : 'constructionSpace';
    $first = $isBase ? 'lesson.a' : 'lesson.d';
    $second = $isBase ? 'lesson.b' : 'lesson.h';
    $result = "lesson.$constructionLabel";
?>
<div class="construction-row">
<svg class="ss-reference-diagram py-diagram" viewBox="0 0 156 122" role="img"
    ng-class="{'construction-active':boxEdit.highlight === '<?= $constructionId ?>'}"
    ng-attr-style="[[boxEdit.constructionStyle]]" ng-attr-aria-label="[[i18n.t('meshProperties.boxLesson.<?= $isBase ? 'baseDiagonal' : 'solidDiagonal' ?>')]]">
<path class="ss-diagram-outline" ng-attr-d="[[lesson.diagram.outline]]"/>
<path class="box-hidden" ng-attr-d="[[lesson.diagram.hidden]]"/>
<?php $constructionPoints = "lesson.diagram.$diagram"; require __DIR__ . '/geometry-lesson-construction-edges.php'; ?>
<?php foreach (($isBase ? ["lesson.cube ? 'l' : 'a'", "lesson.cube ? 'l' : 'b'", "'d'"] : ["'d'", "lesson.cube ? 'l' : 'h'", "'D'"]) as $side=>$label): ?>
<text class="py-label construction-label construction-side-<?= $side ?>" ng-attr-x="[[lesson.diagram.<?= $diagram ?>Labels[<?= $side ?>][0] ]]" ng-attr-y="[[lesson.diagram.<?= $diagram ?>Labels[<?= $side ?>][1] ]]">[[<?= $label ?>]]</text>
<?php endforeach; ?>
</svg>
<div>
<div class="ss-formula-rule">
<span ng-if="lesson.cube"><?= $isBase ? 'd² = l² + l²' : 'D² = d² + l²' ?></span>
<span ng-if="!lesson.cube"><?= $isBase ? 'd² = a² + b²' : 'D² = d² + h²' ?></span>
</div>
<div class="ss-formula-application">
<?= $constructionLabel ?> [[referenceEquality(<?= $first ?>,<?= $second ?>)]]
√([[formatLessonOperand(<?= $first ?>)]]² + [[formatLessonOperand(<?= $second ?>)]]²)
<strong>[[referenceEquality(<?= $first ?>,<?= $second ?>,<?= $result ?>)]] [[formatLessonOperand(<?= $result ?>)]] mm</strong>
</div>
<?php if (!$isBase): ?>
<div class="ss-formula-application">d [[referenceEquality(lesson.d)]] [[formatLessonOperand(lesson.d)]] mm</div>
<?php endif; ?>
<?php $constructionEdit = 'boxEdit'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?>
</div>
</div>
<?php endforeach; ?>
<div ng-if="lesson.cube" class="ss-formula-rule lesson-formula-list"><span>d = l√2</span><span>D = l√3</span></div>
<div ng-if="!lesson.cube" class="ss-formula-rule">d = √(a² + b²)<br>D = √(d² + h²) = √(a² + b² + h²)</div>
<p ng-if="!lesson.cube">[[i18n.t('meshProperties.boxLesson.otherDiagonals')]]<br>√(a² + h²)<br>√([[formatLessonOperand(lesson.a)]]² + [[formatLessonOperand(lesson.h)]]²) [[referenceEquality(lesson.a,lesson.h,lesson.dh)]] [[formatLessonOperand(lesson.dh)]] mm<br>√(b² + h²)<br>√([[formatLessonOperand(lesson.b)]]² + [[formatLessonOperand(lesson.h)]]²) [[referenceEquality(lesson.b,lesson.h,lesson.bh)]] [[formatLessonOperand(lesson.bh)]] mm</p>
</details>
<details class="ss-formula py-topic">
<summary>[[i18n.t('meshProperties.geometryLesson.surfaceTopic')]]</summary>
<p>[[i18n.t('meshProperties.boxLesson.netRotationNote')]]</p>
<div class="round-lesson-small"><svg class="ss-reference-diagram py-diagram" viewBox="0 0 156 108" role="img" ng-attr-aria-label="[[i18n.t('meshProperties.boxLesson.netDiagram')]]">
<?php $surfacePattern = 'lesson-cube-net-hatch'; require __DIR__ . '/geometry-lesson-surface-pattern.php'; ?>
<polygon ng-repeat="face in lesson.net track by face.id" class="box-net-face"
    ng-class="boxNetFaceActive(face) ? 'lesson-region-svg' : 'box-net-' + face.pair"
    ng-attr-style="[[boxNetFaceActive(face) ? 'fill:url(#lesson-cube-net-hatch)' : undefined]]"
    ng-attr-points="[[face.points]]"/>
</svg></div>
<button ng-if="lesson.state === 'regular'" type="button" class="py-measure-select lesson-construction-button"
    ng-click="toggleBoxNet($event)" ng-keydown="boxNetKey($event)" ng-attr-aria-pressed="[[!!boxEdit.netOpen]]">
    [[i18n.t('meshProperties.boxLesson.netShow')]]
</button>
<div ng-if="boxEdit.netOpen" lesson-net-control><section class="lesson-net-control" ng-style="netControlStyle()"
    aria-labelledby="box-net-control-title">
    <div class="lesson-net-heading">
        <label id="box-net-control-title" for="box-net-percent">[[i18n.t('meshProperties.boxLesson.netOpening')]]</label>
        <output for="box-net-percent">[[boxEdit.netPercent]]%</output>
        <button type="button" ng-click="closeBoxNet($event)" ng-attr-aria-label="[[i18n.t('meshProperties.boxLesson.netClose')]]">×</button>
    </div>
    <input id="box-net-percent" type="range" min="0" max="100" step="1" ng-model="boxEdit.netPercent"
        ng-change="render()" ng-attr-aria-valuetext="[[boxEdit.netPercent]]%">
    <div class="lesson-net-endpoints"><span>[[i18n.t('meshProperties.boxLesson.netSolid')]]</span><span>[[i18n.t('meshProperties.boxLesson.netFlat')]]</span></div>
</section></div>
<div class="ss-formula-rule">B = [[lesson.cube ? 'l²' : 'a × b']]</div>
<div class="ss-formula-application">[[formatLessonOperand(lesson.a)]] × [[formatLessonOperand(lesson.b)]] <strong>[[referenceEquality(lesson.a,lesson.b,lesson.B)]] [[formatLessonOperand(lesson.B)]] mm²</strong></div>
<div ng-if="lesson.state === 'regular'"><?php $constructionEdit = 'boxEdit'; $constructionId = 'B'; $constructionLabel = 'B'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?></div>
<div ng-if="!lesson.cube && lesson.state === 'regular'" class="py-construction-actions">
<?php foreach (['box-pair-ab'=>'2ab','box-pair-ah'=>'2ah','box-pair-bh'=>'2bh','box-lateral'=>'S<sub>L</sub>'] as $constructionId=>$constructionLabel): ?>
<?php $constructionEdit = 'boxEdit'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?>
<?php endforeach; ?>
</div>
<div ng-if="!lesson.cube" class="ss-formula-rule">S = 2(ab + ah + bh)</div>
<div ng-if="!lesson.cube" class="ss-formula-rule">S<sub>L</sub> = 2(a + b)h</div>
<div ng-if="!lesson.cube" class="ss-formula-application">2 × ([[formatLessonOperand(lesson.a)]] + [[formatLessonOperand(lesson.b)]]) × [[formatLessonOperand(lesson.h)]] <strong>[[referenceEquality(lesson.a,lesson.b,lesson.h,lesson.L)]] [[formatLessonOperand(lesson.L)]] mm²</strong></div>
<div class="ss-formula-rule">S = [[lesson.cube ? '6l²' : '2B + S']]<sub ng-if="!lesson.cube">L</sub></div>
<div class="ss-formula-application" ng-if="lesson.cube">6 × [[formatLessonOperand(lesson.l)]]² <strong>[[referenceEquality(lesson.l,lesson.S)]] [[formatLessonOperand(lesson.S)]] mm²</strong></div>
<div class="ss-formula-application" ng-if="!lesson.cube">2 × [[formatLessonOperand(lesson.B)]] + [[formatLessonOperand(lesson.L)]] <strong>[[referenceEquality(lesson.B,lesson.L,lesson.S)]] [[formatLessonOperand(lesson.S)]] mm²</strong></div>
<div ng-if="lesson.state === 'regular'"><?php $constructionEdit = 'boxEdit'; $constructionId = 'S'; $constructionLabel = 'S'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?></div>
<div class="ss-formula-rule">V = [[lesson.cube ? 'l³' : 'B × h']]</div>
<div class="ss-formula-application" ng-if="lesson.cube">[[formatLessonOperand(lesson.l)]]³ <strong>[[referenceEquality(lesson.l,lesson.V)]] [[formatLessonOperand(lesson.V)]] mm³</strong></div>
<div class="ss-formula-application" ng-if="!lesson.cube">[[formatLessonOperand(lesson.B)]] × [[formatLessonOperand(lesson.h)]] <strong>[[referenceEquality(lesson.B,lesson.h,lesson.V)]] [[formatLessonOperand(lesson.V)]] mm³</strong></div>
</details>
</details>
</div>
</section>
</div>
