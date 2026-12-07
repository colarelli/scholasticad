<?php foreach ([[0,1],[0,2],[1,2]] as $side => [$from,$to]): ?>
<line class="construction-edge construction-side-<?= $side ?>"
    ng-attr-x1="[[<?= $constructionPoints ?>[<?= $from ?>][0] ]]" ng-attr-y1="[[<?= $constructionPoints ?>[<?= $from ?>][1] ]]"
    ng-attr-x2="[[<?= $constructionPoints ?>[<?= $to ?>][0] ]]" ng-attr-y2="[[<?= $constructionPoints ?>[<?= $to ?>][1] ]]"/>
<?php endforeach; ?>
