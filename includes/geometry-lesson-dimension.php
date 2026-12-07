<?php
$draft = $dimensionEdit . '.draft';
$modeExpr = $dimensionEdit . '.mode';
$fieldId = $dimensionId . '-value';
$resultKey = 'meshProperties.' . $dimensionTarget[0];
$resultSymbol = $dimensionTarget[1];
$optionKey = static fn($key) => 'meshProperties.' . $key;
?>
<details class="pyramid-inspector-v1-advanced ss-reference-disclosure py-build" ng-if="lesson.canBuild">
<summary>[[i18n.t('<?= $dimensionTitle ?>')]]</summary>
<label for="<?= $dimensionId ?>-mode">[[i18n.t('meshProperties.polygonLesson.defineThrough')]]</label>
<select id="<?= $dimensionId ?>-mode" class="cad-select" ng-model="<?= $modeExpr ?>" ng-change="<?= $dimensionSync ?>()">
<?php foreach ($dimensionModes as $mode=>[$label,$unit]): ?>
<option value="<?= $mode ?>">[[i18n.t('<?= $optionKey($label) ?>')]]</option>
<?php endforeach; ?>
</select>
<label for="<?= $fieldId ?>">
<?php foreach ($dimensionModes as $mode=>[$label,$unit]): ?>
<span ng-if="<?= $modeExpr ?> === '<?= $mode ?>'">[[i18n.t('<?= $optionKey($label) ?>')]] (<?= $unit ?>)</span>
<?php endforeach; ?>
</label>
<form class="lesson-dimension-form" ng-submit="<?= $dimensionApply ?>()">
<input id="<?= $fieldId ?>" class="cad-field" type="text" inputmode="decimal" ng-model="<?= $dimensionEdit ?>.text"
    ng-change="<?= $dimensionUpdate ?>()" ng-keydown="submitLessonOnEnter($event, <?= $dimensionApply ?>)"
    ng-attr-aria-invalid="[[isDimensionDraftInvalid(<?= $draft ?>)]]" aria-describedby="<?= $dimensionId ?>-effect <?= $dimensionId ?>-error"/>
<div class="lesson-dimension-calculation">
<?php foreach ($dimensionModes as $mode=>$entry):
    [$label,$unit] = $entry;
    $condition = "$modeExpr === '$mode'";
?>
<div ng-if="<?= $condition ?>">
<strong class="lesson-dimension-title">[[i18n.t('<?= $optionKey($label) ?>')]]<?php if (isset($entry[2])): ?> → [[i18n.t('<?= $resultKey ?>')]]<?php endif; ?></strong>
<?php if (isset($entry[2])): ?>
<?php foreach ($entry[2] as $step):
    [$relation,$inverse,$substitution,$variant] = $step;
    [$symbol,$output,$input] = $step[4] ?? [$resultSymbol,'result','value'];
    $output = "$draft.$output";
    $input = "$draft.$input";
    $operand = "[[formatDimensionOperand($input)]]";
?>
<div<?php if ($variant): ?> ng-if="<?= $variant ?>"<?php endif; ?>>
<div class="ss-formula-rule lesson-formula-list"><span><?= $relation ?></span><?php if ($inverse): ?><span>→ <?= $inverse ?></span><?php endif; ?></div>
<div class="ss-formula-application" ng-if="<?= $output ?> !== undefined">
<?php if ($substitution): ?>
<span><?= $symbol ?> [[dimensionOperandExact(<?= $input ?>) ? '=' : '≈']] <?= sprintf($substitution, $operand) ?></span>
<?php endif; ?>
<strong><?php if (!$substitution): ?><?= $symbol ?> <?php endif; ?>[[dimensionOperandExact(<?= $input ?>) && dimensionOperandExact(<?= $output ?>) ? '=' : '≈']]
    [[formatDimensionOperand(<?= $output ?>)]] mm</strong>
</div>
</div>
<?php endforeach; ?>
<?php else: ?>
<div class="ss-formula-application" ng-if="<?= $draft ?>.result !== undefined">
<strong>[[dimensionOperandExact(<?= $draft ?>.result) ? '' : '≈ ']][[formatDimensionOperand(<?= $draft ?>.result)]] mm</strong>
</div>
<?php endif; ?>
</div>
<?php endforeach; ?>
<p ng-if="<?= $draft ?>.state === 'current'">[[i18n.t('meshProperties.dimensionLesson.current')]] <strong>[[formatDimensionOperand(<?= $dimensionCurrent ?>)]] mm</strong></p>
<p id="<?= $dimensionId ?>-effect">[[<?= $dimensionEffect ?>]]</p>
<?php foreach ($dimensionNotes as [$noteCondition,$noteKey]): ?>
<p<?php if ($noteCondition): ?> ng-if="<?= $noteCondition ?>"<?php endif; ?>>[[i18n.t('<?= $noteKey ?>')]]</p>
<?php endforeach; ?>
<div id="<?= $dimensionId ?>-error" role="status" ng-switch="<?= $draft ?>.state">
<span ng-switch-when="format">[[i18n.t('meshProperties.boxLesson.draftFormat')]]</span>
<span ng-switch-when="domain">[[i18n.t('meshProperties.dimensionLesson.positive')]]</span>
<span ng-switch-when="below">[[i18n.t('meshProperties.dimensionLesson.minimum', {parameter: i18n.t('<?= $resultKey ?>')})]] [[formatDimensionLimit(<?= $draft ?>.limit)]] mm.</span>
<span ng-switch-when="above">[[i18n.t('meshProperties.dimensionLesson.maximum', {parameter: i18n.t('<?= $resultKey ?>')})]] [[formatDimensionLimit(<?= $draft ?>.limit)]] mm.</span>
<span ng-if="<?= $draft ?>.footprintLimit">[[i18n.t('meshProperties.dimensionLesson.maximum', {parameter: i18n.t('meshProperties.parameter.' + <?= $draft ?>.footprintLimit.axis)})]] [[formatDimensionLimit(<?= $draft ?>.footprintLimit.max)]] mm.</span>
<span ng-if="<?= $draft ?>.limit !== undefined && <?= $draft ?>.result !== undefined && formatDimensionOperand(<?= $draft ?>.result) === formatDimensionOperand(<?= $draft ?>.limit)">[[i18n.t('meshProperties.dimensionLesson.proposal')]] [[formatDimensionLimit(<?= $draft ?>.result)]] mm.</span>
</div>
</div>
<button type="submit" class="lesson-action" ng-disabled="<?= $draft ?>.state !== 'ready'">[[i18n.t('meshProperties.polygonLesson.apply')]]</button>
</form>
</details>
