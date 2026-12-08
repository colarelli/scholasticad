<p class="round-ideal-label lesson-reference-note" ng-show="<?= $referenceEdit ?>.referenceKind" role="status">
[[i18n.t(<?= $referenceEdit ?>.referenceKind === 'nominal' ? 'meshProperties.pyramidLesson.nominal' :
    'meshProperties.geometryLesson.sceneReference.' + <?= $referenceEdit ?>.referenceKind)]]
</p>
