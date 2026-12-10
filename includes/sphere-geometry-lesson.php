<div sphere-lesson ng-if="meshProperties.type === 'SphereGeometry'">
<section class="pyramid-inspector-v1-section ss-reference py-lesson sphere-lesson" ng-repeat="lesson in [getSphereLesson()] track by $index" aria-labelledby="sphere-lesson-title">
<h4 id="sphere-lesson-title">[[i18n.t('meshProperties.setSquare.reference')]]</h4>
<div class="ss-reference-intro">
<h5>[[i18n.t(lesson.state === 'ellipsoid' ? 'meshProperties.sphereLesson.ellipsoid' : 'meshProperties.sphereLesson.subtitle')]]</h5>
<p ng-if="lesson.state === 'sphere'">[[i18n.t('meshProperties.sphereLesson.intro')]]</p>
</div>
<p class="ss-reference-history" ng-if="lesson.state && lesson.state !== 'sphere'">[[i18n.t('meshProperties.sphereLesson.' + (lesson.state === 'ellipsoid' ? 'ellipsoidNote' : lesson.state))]]</p>
<div ng-if="lesson.state === 'ellipsoid'">
<div class="ss-reference-overview">
<svg class="ss-reference-diagram py-diagram" viewBox="0 0 156 116" role="img" ng-attr-aria-label="[[i18n.t('meshProperties.sphereLesson.ellipsoid')]]">
<ellipse class="ss-diagram-outline" cx="78" cy="58" rx="53" ry="40"/>
<path class="py-measure lesson-reference-dashed" ng-class="{'py-active':sphereEdit.highlight === 'a'}" d="M78 58H131"/>
<path class="py-measure lesson-reference-dashed" ng-class="{'py-active':sphereEdit.highlight === 'b'}" d="M78 58V18"/>
<path class="py-measure lesson-reference-dashed" ng-class="{'py-active':sphereEdit.highlight === 'c'}" d="M78 58L45 81"/>
<text class="py-label" x="132" y="55">a</text><text class="py-label" x="83" y="20">b</text><text class="py-label" x="39" y="91">c</text>
</svg>
<dl class="ss-reference-values">
<?php foreach (['a','b','c'] as $axis): ?>
<dt><button type="button" class="py-measure-select" ng-click="highlightSphereMeasure('<?= $axis ?>')" ng-attr-aria-pressed="[[sphereEdit.highlight === '<?= $axis ?>']]"><var><?= $axis ?></var></button></dt><dd>[[formatLessonResult(lesson.<?= $axis ?>)]] <span>mm</span></dd>
<?php endforeach; ?>
<dt>[[i18n.t('meshProperties.polygonLesson.volume')]]</dt><dd>[[formatLessonResult(lesson.V)]] <span>mm³</span></dd>
</dl>
</div>
<?php $referenceEdit = 'sphereEdit'; require __DIR__ . '/geometry-lesson-reference-note.php'; ?>
<div class="ss-formula-rule">V = 4πabc / 3</div>
<div ng-if="lesson.canRestore" class="sphere-restore">
<button type="button" class="btn btn-default" ng-click="restoreSphereLesson()">[[i18n.t('meshProperties.sphereLesson.restore')]]</button>
<p>[[i18n.t('meshProperties.sphereLesson.restoreNote')]]</p>
</div>
</div>
<div ng-if="lesson.state === 'sphere'">
<div class="ss-reference-overview">
<svg class="ss-reference-diagram py-diagram" viewBox="0 0 156 116" role="img" ng-attr-aria-label="[[i18n.t('meshProperties.sphereLesson.diagram')]]">
<?php $surfacePattern = 'lesson-sphere-shell-hatch'; require __DIR__ . '/geometry-lesson-surface-pattern.php'; ?>
<circle class="ss-diagram-outline" cx="78" cy="56" r="42"/>
<g ng-if="sphereEdit.highlight === 'S'">
<circle class="lesson-region-svg" fill="url(#lesson-sphere-shell-hatch)" cx="78" cy="56" r="42"/>
<ellipse cx="78" cy="56" rx="20" ry="42" fill="none" stroke="#a04712"/>
<path d="M43 32Q78 53 113 32 M43 80Q78 101 113 80" fill="none" stroke="#a04712"/>
</g>
<g ng-if="sphereEdit.highlight !== 'S'">
<ellipse class="sphere-equator py-measure lesson-reference-dashed" ng-class="{'py-active':sphereEdit.highlight === 'C'}" cx="78" cy="56" rx="42" ry="13"/>
<path class="py-measure py-h lesson-reference-dashed" ng-class="{'py-active':sphereEdit.highlight === 'd'}" d="M78 14V98"/>
<path class="py-measure py-R lesson-reference-dashed" ng-class="{'py-active':sphereEdit.highlight === 'r'}" d="M78 56L111.6 30.8"/>
<circle cx="78" cy="56" r="2.5" fill="#315e8a"/>
<text class="py-label" x="64" y="24">d</text><text class="py-label" x="96" y="40">r</text><text class="py-label" x="65" y="52">O</text><text class="py-label" x="106" y="80">C</text>
</g>
</svg>
<dl class="ss-reference-values">
<?php $measures=['r'=>['circularLesson.radius','mm'],'d'=>['circularLesson.diameter','mm'],'C'=>['sphereLesson.circumference','mm'],'S'=>['sphereLesson.surface','mm²'],'V'=>['polygonLesson.volume','mm³']]; foreach ($measures as $symbol=>[$key,$unit]): ?>
<dt><?php if (in_array($symbol, ['r','d','C','S'], true)): ?><button type="button" class="py-measure-select" <?php if ($symbol === 'S'): ?>lesson-construction="S" lesson-construction-edit="sphereEdit"<?php else: ?>ng-click="highlightSphereMeasure('<?= $symbol ?>')"<?php endif; ?> ng-attr-aria-pressed="[[sphereEdit.highlight === '<?= $symbol ?>']]"><?php endif; ?>[[i18n.t('meshProperties.<?= $key ?>')]]&nbsp;<var><?= $symbol ?></var><?php if (in_array($symbol, ['r','d','C','S'], true)): ?></button><?php endif; ?></dt><dd>[[formatLessonResult(lesson.<?= $symbol ?>)]] <span><?= $unit ?></span></dd>
<?php endforeach; ?>
</dl>
</div>
<p class="ss-reference-history" ng-if="sphereEdit.highlight === 'S'">[[i18n.t('meshProperties.geometryLesson.publishedSurface')]]</p>
<p class="round-ideal-label" ng-hide="sphereEdit.referenceKind === 'ideal'">[[i18n.t('meshProperties.sphereLesson.ideal')]]</p>
<?php $referenceEdit = 'sphereEdit'; require __DIR__ . '/geometry-lesson-reference-note.php'; ?>
<?php
$dimensionEdit = 'sphereEdit';
$dimensionId = 'sphere-lesson';
$dimensionTitle = 'meshProperties.sphereLesson.size';
$dimensionSync = 'syncSphereMode';
$dimensionUpdate = 'updateSphereDraft';
$dimensionApply = 'applySphereLesson';
$dimensionTarget = ['circularLesson.radius','r'];
$dimensionCurrent = 'lesson.r';
$dimensionEffect = "i18n.t('meshProperties.dimensionLesson.sphereEffect')";
$dimensionNotes = [[null,'meshProperties.sphereLesson.ideal']];
$dimensionModes = [
    'r'=>['circularLesson.radius','mm'],
    'd'=>['circularLesson.diameter','mm',[['d = 2r','r = d / 2','%s / 2',null]]],
    'C'=>['sphereLesson.circumference','mm',[['C = 2πr','r = C / (2π)','%s / (2π)',null]]],
    'S'=>['sphereLesson.surface','mm²',[['S = 4πr²','r = √(S / (4π))','√(%s / (4π))',null]]],
    'V'=>['polygonLesson.volume','mm³',[['V = 4πr³ / 3','r = ∛(3V / (4π))','∛(3 × %s / (4π))',null]]],
];
require __DIR__ . '/geometry-lesson-dimension.php';
?>
<details class="pyramid-inspector-v1-advanced ss-reference-disclosure py-formulas">
<summary>[[i18n.t('meshProperties.setSquare.formulas')]]</summary>
<?php require __DIR__ . '/geometry-lesson-rounding.php'; ?>
<details class="ss-formula py-topic">
<summary>[[i18n.t('meshProperties.sphereLesson.greatCircle')]]</summary>
<p>[[i18n.t('meshProperties.sphereLesson.greatNote')]]</p>
<div class="ss-formula-rule">d = 2r</div>
<div class="ss-formula-application">2 × [[formatLessonOperand(lesson.r)]] <strong>[[referenceEquality(lesson.r,lesson.d)]] [[formatLessonOperand(lesson.d)]] mm</strong></div>
<div class="ss-formula-rule">C = 2πr</div>
<div class="ss-formula-application">2π × [[formatLessonOperand(lesson.r)]] <strong>≈ [[formatLessonOperand(lesson.C)]] mm</strong></div>
</details>
<details class="ss-formula py-topic">
<summary>[[i18n.t('meshProperties.geometryLesson.surfaceTopic')]]</summary>
<div class="ss-formula-rule">S = 4πr²</div>
<?php $constructionEdit = 'sphereEdit'; $constructionId = 'S'; $constructionLabel = 'S'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?>
<div class="ss-formula-application">4π × [[formatLessonOperand(lesson.r)]]² <strong>≈ [[formatLessonOperand(lesson.S)]] mm²</strong></div>
<div class="ss-formula-rule">V = 4πr³ / 3</div>
<div class="ss-formula-application">4π × [[formatLessonOperand(lesson.r)]]³ / 3 <strong>≈ [[formatLessonOperand(lesson.V)]] mm³</strong></div>
</details>
<details class="ss-formula py-topic">
<summary>[[i18n.t('meshProperties.sphereLesson.section')]]</summary>
<p>[[i18n.t('meshProperties.sphereLesson.sectionNote')]]</p>
<div class="round-lesson-small"><svg ng-attr-style="[[sphereEdit.constructionStyle]]" class="ss-reference-diagram py-diagram" viewBox="0 0 156 116" role="img" ng-attr-aria-label="[[i18n.t('meshProperties.sphereLesson.sectionDiagram')]]" ng-class="{'construction-active':sphereEdit.highlight === 'sphere-section'}">
<circle class="ss-diagram-outline" cx="78" cy="58" r="43"/>
<path class="sphere-equator" d="M21 36.5H135"/>
<ellipse class="sphere-section" cx="78" cy="36.5" rx="37.24" ry="9"/>
<path class="py-measure py-h construction-edge construction-side-0" d="M78 58V36.5"/><path class="py-measure py-g construction-edge construction-side-1" d="M78 36.5H115.24"/><path class="py-measure py-R construction-edge construction-side-2" d="M78 58L115.24 36.5"/>
<path class="sphere-equator" d="M78 43H84.5V36.5"/>
<text class="py-label construction-label construction-side-0" x="67" y="52">z</text><text class="py-label construction-label construction-side-1" x="95" y="30">ρ</text><text class="py-label construction-label construction-side-2" x="99" y="56">r</text>
</svg></div>
<?php $constructionEdit = 'sphereEdit'; $constructionId = 'sphere-section'; $constructionLabel = 'r, z, ρ'; require __DIR__ . '/geometry-lesson-construction-button.php'; ?>

<div class="ss-formula-rule">ρ = √(r² − z²)<br>z = r / 2 ⇒ ρ = r√3 / 2</div>
<div class="ss-formula-application">√([[formatLessonOperand(lesson.r)]]² − [[formatLessonOperand(lesson.sectionHeight)]]²) <strong>≈ [[formatLessonOperand(lesson.sectionRadius)]] mm</strong></div>
</details>
<details class="ss-formula py-topic">
<summary>[[i18n.t('meshProperties.sphereLesson.arch')]]</summary>
<p>[[i18n.t('meshProperties.sphereLesson.archNote')]]</p>
<div class="round-lesson-small"><svg class="ss-reference-diagram py-diagram" viewBox="0 0 156 116" role="img" ng-attr-aria-label="[[i18n.t('meshProperties.sphereLesson.archDiagram')]]">
<circle class="ss-diagram-outline" cx="78" cy="58" r="36"/>
<ellipse class="sphere-equator" cx="78" cy="22" rx="36" ry="9"/>
<ellipse class="sphere-equator" cx="78" cy="94" rx="36" ry="9"/>
<path class="sphere-equator" d="M42 22V94M114 22V94"/>
<path class="py-measure py-R" d="M78 58H114"/>
<text class="py-label" x="95" y="52">r</text><text class="py-label" x="121" y="61">2r</text>
</svg></div>
<div class="ss-formula-rule">V<sub>●</sub> / V<sub>▱</sub> = (4πr³ / 3) / (2πr³) = 2 / 3</div>
<div class="ss-formula-rule">S<sub>●</sub> / S<sub>▱</sub> = 4πr² / (6πr²) = 2 / 3</div>
</details>
<details class="ss-formula py-topic">
<summary>[[i18n.t('meshProperties.sphereLesson.flat')]]</summary>
<p>[[i18n.t('meshProperties.sphereLesson.flatNote')]]</p>
</details>
<details class="ss-formula py-topic">
<summary>[[i18n.t('meshProperties.sphereLesson.mesh')]]</summary>
<p>[[i18n.t('meshProperties.sphereLesson.meshNote')]]</p>
<p>[[i18n.t('meshProperties.sphereLesson.angular')]] <strong>[[lesson.columns]]</strong><br>[[i18n.t('meshProperties.sphereLesson.polar')]] <strong>[[lesson.rows]]</strong></p>
<p ng-if="!lesson.grid">[[i18n.t('meshProperties.sphereLesson.meshLimit')]]</p>
<div class="round-lesson-small" ng-if="lesson.grid"><svg class="ss-reference-diagram py-diagram" viewBox="0 0 156 116" role="img" ng-attr-aria-label="[[i18n.t('meshProperties.sphereLesson.meshDiagram')]]">
<circle class="sphere-equator" cx="78" cy="57" r="46"/>
<path class="sphere-grid" ng-attr-d="[[lesson.grid]]"/>
</svg></div>
<p>[[i18n.t('meshProperties.sphereLesson.meshVolumeNote')]]</p>
<dl class="ss-reference-values">
<dt>[[i18n.t('meshProperties.sphereLesson.idealVolume')]]</dt><dd>[[formatLessonResult(lesson.V)]] <span>mm³</span></dd>
<dt>[[i18n.t('meshProperties.sphereLesson.polygonVolume')]]</dt><dd>[[formatLessonResult(lesson.meshV)]] <span>mm³</span></dd>
<dt>[[i18n.t('meshProperties.sphereLesson.volumeDifference')]]</dt><dd>≈ [[formatLessonResult(lesson.meshDifference)]]<span>%</span></dd>
</dl>
</details>
</details>
</div>
</section>
</div>
