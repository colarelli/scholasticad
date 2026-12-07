<select ng-if="<?= $baseSelectCondition ?>" class="cad-select lesson-base-select" ng-model="pyramidLessonEdit.base" ng-change="refreshLessonBase()"
    ng-attr-aria-label="[[i18n.t('meshProperties.geometryLesson.sceneReference.baseChoice')]]">
    <option value="upper">[[i18n.t('meshProperties.geometryLesson.sceneReference.upperBase')]]</option>
    <option value="lower">[[i18n.t('meshProperties.geometryLesson.sceneReference.lowerBase')]]</option>
</select>
