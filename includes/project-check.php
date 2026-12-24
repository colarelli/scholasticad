<div ng-controller="projectCheckController">
<section id="print-check-panel" ng-if="check.open" ng-keydown="panelKey($event)" aria-labelledby="print-check-title" ng-cloak>
    <header>
        <h3 id="print-check-title" tabindex="-1">[[i18n.t('relief.printTitle')]]</h3>
        <button type="button" class="print-check-close" ng-click="close()"
            ng-attr-aria-label="[[i18n.t('export.cancel')]]" ng-attr-title="[[i18n.t('export.cancel')]]"><span aria-hidden="true">&times;</span></button>
    </header>
    <div class="print-check-body">
        <div class="print-check-minimum">
            <label id="print-check-minimum-label" for="print-check-minimum">[[i18n.t('relief.printMinimum')]]</label>
            <button type="button" class="ss-reference-info" aria-controls="print-check-minimum-note" ng-attr-aria-expanded="[[!!check.help]]"
                ng-attr-aria-label="[[i18n.t('relief.info', {label: i18n.t('relief.printMinimum')})]]"
                ng-attr-title="[[i18n.t('relief.info', {label: i18n.t('relief.printMinimum')})]]" ng-click="check.help = !check.help">i</button>
            <?php relief_range_004('print-check-minimum', 'check.minimum', 0.2, 3, 'any', 'recheck', 'mm'); ?>
        </div>
        <p id="print-check-minimum-note" class="ss-reference-note" ng-show="check.help">[[i18n.t('relief.printMinimumNote')]]</p>
        <div class="print-check-pieces">
            <div role="status">
                <p ng-if="check.slow">[[i18n.t('relief.printPending')]]</p>
                <p ng-if="check.failed">[[i18n.t('printCheck.failed')]]</p>
                <div ng-if="check.pieces && !check.slow">
                    <p ng-if="check.count"><strong>[[i18n.t('printCheck.' + check.count, {count: check.pieces.length})]]</strong></p>
                    <p ng-repeat="note in check.notes track by $index">[[i18n.t('printCheck.' + note.key, {name: note.name})]]</p>
                    <p ng-if="check.pieces.length && !check.rows.length">[[i18n.t('printCheck.clear')]]</p>
                    <span class="sr-only" ng-if="check.rows.length">[[i18n.t('printCheck.notices')]]: [[check.rows.length]]</span>
                </div>
            </div>
            <button type="button" class="btn" ng-if="check.pieces.length > 1 && !check.slow" ng-click="showPieces()"
                ng-attr-aria-label="[[i18n.t(check.piecesShown ? 'printCheck.hide' : 'printCheck.show')]]: [[i18n.t('printCheck.pieces')]]">[[i18n.t(check.piecesShown ? 'printCheck.hide' : 'printCheck.show')]]</button>
        </div>
        <section ng-if="check.rows.length && !check.slow" aria-labelledby="print-check-notices">
            <h4 id="print-check-notices">[[i18n.t('printCheck.notices')]]</h4>
            <ul>
                <li ng-repeat="row in check.rows track by row.key" ng-class="{'is-shown': row.shown !== null}" ng-attr-data-notice="[[row.type]]">
                    <div><strong>[[row.title]]</strong>
                        <button type="button" class="btn" ng-click="showNotice(row)" ng-attr-aria-label="[[row.action]]: [[row.title]]">[[row.action]]</button></div>
                    <p aria-live="polite">[[row.text]]</p>
                    <small ng-if="row.names || row.places.length > 1"><span ng-if="row.places.length > 1">[[i18n.t('printCheck.position', {index: (row.shown || 0) + 1, count: row.places.length})]][[row.names ? ' · ' : '']]</span>[[row.names]]</small>
                </li>
            </ul>
        </section>
        <p class="print-check-limits" ng-if="check.pieces.length && !check.slow">[[i18n.t('printCheck.limits')]]</p>
    </div>
    <footer>
        <p ng-if="check.rows.length">[[i18n.t('printCheck.advice')]]</p>
        <button type="button" class="btn" ng-disabled="!check.printable" ng-click="exportFile()">[[i18n.t('export.action.stl')]]</button>
    </footer>
</section>
</div>
