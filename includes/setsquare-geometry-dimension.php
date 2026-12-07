<details ng-if="setSquareCanUseHypotenuse()" class="pyramid-inspector-v1-advanced ss-reference-disclosure py-build">
<summary>[[i18n.t('meshProperties.setSquare.defineHypotenuse')]]</summary>
<label for="ss-hypotenuse-v2">[[i18n.t('meshProperties.setSquare.hypotenuse')]] <var>c</var> (mm)</label>
<form class="lesson-dimension-form" ng-submit="applySetSquareHypotenuse()">
<input id="ss-hypotenuse-v2" class="cad-field" type="text" inputmode="decimal"
    ng-model="squareHypotenuseEdit.text" ng-change="updateSquareHypotenuseDraft()"
    ng-keydown="submitLessonOnEnter($event, applySetSquareHypotenuse)"
    ng-attr-aria-invalid="[[isDimensionDraftInvalid(squareHypotenuseEdit.draft) || squareHypotenuseEdit.draft.state === 'construction']]"
    aria-describedby="ss-hypotenuse-effect ss-hypotenuse-error"/>
<div class="lesson-dimension-calculation">
<strong>[[i18n.t('meshProperties.setSquare.hypotenuse')]] → [[i18n.t('meshProperties.squareDimension.legs')]]</strong>
<div class="ss-formula-rule">c² = a² + b²<span ng-if="meshProperties.parameters.type === 'isosceles'"> = 2a²</span></div>
<?php foreach ([
    'isosceles'=>['a = b','a = b = c / √2',[['a = b','%s / √2','a']]],
    '30-60-90'=>['a = √3 b','a = c√3 / 2, b = c / 2',[['a','%s × √3 / 2','a'],['b','%s / 2','b']]],
    '60-30-90'=>['b = √3 a','a = c / 2, b = c√3 / 2',[['a','%s / 2','a'],['b','%s × √3 / 2','b']]],
] as $preset=>[$relation,$inverse,$applications]): ?>
<div ng-if="meshProperties.parameters.type === '<?= $preset ?>'">
<div class="ss-formula-rule lesson-formula-list"><span><?= $relation ?></span><span>→ <?= $inverse ?></span></div>
<?php foreach ($applications as [$symbol,$formula,$result]): ?>
<div class="ss-formula-application" ng-if="squareHypotenuseEdit.draft.<?= $result ?> !== undefined">
<span><?= $symbol ?> [[dimensionOperandExact(squareHypotenuseEdit.draft.value) ? '=' : '≈']]
    <?= sprintf($formula,'[[formatDimensionOperand(squareHypotenuseEdit.draft.value)]]') ?></span>
<strong>[[dimensionOperandExact(squareHypotenuseEdit.draft.value) && dimensionOperandExact(squareHypotenuseEdit.draft.<?= $result ?>) ? '=' : '≈']]
    [[formatDimensionOperand(squareHypotenuseEdit.draft.<?= $result ?>)]] mm</strong>
</div>
<?php endforeach; ?>
</div>
<?php endforeach; ?>
<p ng-if="squareHypotenuseEdit.draft.state === 'current'">[[i18n.t('meshProperties.dimensionLesson.current')]] <strong>[[formatDimensionOperand(triangle.hypotenuse)]] mm</strong></p>
<p id="ss-hypotenuse-effect">[[i18n.t('meshProperties.squareDimension.effect', {
    angles: meshProperties.parameters.type === 'isosceles' ? 'α = β = 45°, 90°' :
        meshProperties.parameters.type === '30-60-90' ? 'α = 30°, β = 60°, 90°' : 'α = 60°, β = 30°, 90°'
})]]</p>
<p ng-if="meshProperties.parameters.type !== 'isosceles'">[[i18n.t('meshProperties.squareDimension.equilateral')]]</p>
<p ng-if="squareHypotenuseUsesRecipeFrame()">[[i18n.t('meshProperties.squareDimension.recipeFrame')]]</p>
<div id="ss-hypotenuse-error" role="status" ng-switch="squareHypotenuseEdit.draft.state">
<span ng-switch-when="format">[[i18n.t('meshProperties.boxLesson.draftFormat')]]</span>
<span ng-switch-when="domain">[[i18n.t('meshProperties.dimensionLesson.positive')]]</span>
<span ng-switch-when="below">[[i18n.t('meshProperties.dimensionLesson.minimum', {parameter: i18n.t('meshProperties.setSquare.referenceLeg') + ' a'})]] [[formatDimensionLimit(squareHypotenuseEdit.draft.limit)]] mm.</span>
<span ng-switch-when="above">[[i18n.t('meshProperties.dimensionLesson.maximum', {parameter: i18n.t('meshProperties.setSquare.referenceLeg') + ' a'})]] [[formatDimensionLimit(squareHypotenuseEdit.draft.limit)]] mm.</span>
<span ng-switch-when="construction">[[i18n.t(squareHypotenuseEdit.admissionKey)]]</span>
</div>
<p ng-if="getSetSquareWorkerState().pending" role="status">[[i18n.t('meshProperties.squareDimension.pending')]]</p>
<div role="status"><span ng-if="!getSetSquareWorkerState().pending && getSetSquareWorkerState().error && squareHypotenuseEdit.submittedText === squareHypotenuseEdit.text">
    [[i18n.t('meshProperties.squareDimension.rejected')]] [[getSetSquareWorkerState().error]]
</span></div>
</div>
<button type="submit" class="lesson-action" ng-disabled="!canApplySetSquareHypotenuse()">[[i18n.t('meshProperties.polygonLesson.apply')]]</button>
</form>
</details>
