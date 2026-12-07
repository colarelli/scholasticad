<button type="button" class="py-measure-select lesson-construction-button" lesson-construction="<?= $constructionId ?>"
    lesson-construction-edit="<?= $constructionEdit ?>" ng-attr-aria-pressed="[[<?= $constructionEdit ?>.highlight === '<?= $constructionId ?>']]">
[[i18n.t('meshProperties.geometryLesson.showInSolid')]] <var><?= $constructionLabel ?></var>
</button>
