<div ng-controller="projectCheckController">
<section id="print-check-panel" ng-if="check.open" ng-keydown="panelKey($event)" aria-labelledby="print-check-title" ng-cloak>
    <header>
        <h3 id="print-check-title" tabindex="-1">[[i18n.t('relief.printTitle')]]</h3>
        <button type="button" class="print-check-close" ng-click="close()"
            ng-attr-aria-label="[[i18n.t('export.cancel')]]" ng-attr-title="[[i18n.t('export.cancel')]]"><span aria-hidden="true">&times;</span></button>
    </header>
    <div class="print-check-body">
        <div class="print-check-printer">
            <div ng-if="!check.editing">
                <p>[[i18n.t(check.printer.known ? 'printCheck.printer' : 'printCheck.askPrinter', printerSize())]]</p>
                <button type="button" class="btn" ng-if="!check.printer.known" ng-click="keepPrinter()">[[i18n.t('printCheck.yes')]]</button>
                <button type="button" class="btn" id="print-check-change" ng-click="editPrinter()">[[i18n.t('printCheck.change')]]</button>
            </div>
            <form ng-if="check.editing" novalidate ng-submit="keepPrinter()">
                <label for="print-check-model">[[i18n.t('printCheck.model')]]</label>
                <select id="print-check-model" class="cad-select" ng-model="check.form.model" ng-change="chooseModel()"
                    ng-options="model.name as model.name for model in check.models"><option value="">[[i18n.t('printCheck.other')]]</option></select>
                <?php foreach (['width', 'depth', 'height'] as $size): ?>
                <label for="print-check-<?= $size ?>"<?= $size === 'depth' ? ' ng-if="!check.form.round"' : '' ?>>[[i18n.t('meshProperties.parameter.<?= $size ?>')]] (mm)</label>
                <input id="print-check-<?= $size ?>" class="cad-field" type="number" min="20" max="1000" step="any" required<?= $size === 'depth' ? ' ng-if="!check.form.round"' : '' ?>
                    ng-model="check.form.<?= $size ?>" ng-change="changePrinter(true)" ng-attr-aria-invalid="[[!check.form.<?= $size ?>]]">
                <?php endforeach; ?>
                <label for="print-check-round">[[i18n.t('printCheck.round')]]</label>
                <input id="print-check-round" class="cad-choice" type="checkbox" ng-model="check.form.round" ng-change="changePrinter(true)">
                <span><label for="print-check-nozzle">[[i18n.t('printCheck.nozzle')]] (mm)</label>
                    <button type="button" class="ss-reference-info" aria-controls="print-check-nozzle-note" ng-attr-aria-expanded="[[!!check.help]]"
                        ng-attr-aria-label="[[i18n.t('relief.info', {label: i18n.t('printCheck.nozzle')})]]"
                        ng-attr-title="[[i18n.t('relief.info', {label: i18n.t('printCheck.nozzle')})]]" ng-click="check.help = !check.help">i</button></span>
                <select id="print-check-nozzle" class="cad-select" ng-model="check.form.nozzle" ng-change="changePrinter()"
                    ng-options="nozzle as decimal(nozzle) for nozzle in check.nozzles"></select>
                <p id="print-check-nozzle-note" class="ss-reference-note" ng-show="check.help">[[i18n.t('printCheck.nozzleNote', nozzleLimits())]]</p>
                <button type="submit" class="btn">[[i18n.t('printCheck.done')]]</button>
            </form>
        </div>
        <div class="print-check-pieces">
            <div role="status">
                <p ng-if="check.slow">[[i18n.t('relief.printPending')]]</p>
                <p ng-if="check.failed">[[i18n.t('printCheck.failed')]]</p>
                <div ng-if="check.pieces && !check.slow">
                    <p ng-if="check.count"><strong>[[i18n.t('printCheck.' + check.count, {count: check.pieces.length})]]</strong></p>
                    <p ng-if="check.room">[[i18n.t('printCheck.' + check.room, workSize())]]</p>
                    <p ng-repeat="note in check.notes track by $index">[[i18n.t('printCheck.' + note.key, {name: note.name})]]</p>
                    <p ng-if="check.pieces.length && !check.rows.length">[[i18n.t('printCheck.clear')]]</p>
                    <span class="sr-only" ng-repeat="level in check.levels track by level.key">[[i18n.t('printCheck.' + level.key)]]: [[level.rows.length]].</span>
                </div>
            </div>
            <button type="button" class="btn" ng-if="check.pieces.length > 1 && !check.slow" ng-click="showPieces()"
                ng-attr-aria-label="[[i18n.t(check.piecesShown ? 'printCheck.hide' : 'printCheck.show')]]: [[i18n.t('printCheck.pieces')]]">[[i18n.t(check.piecesShown ? 'printCheck.hide' : 'printCheck.show')]]</button>
        </div>
        <section class="print-check-level" ng-repeat="level in check.levels track by level.key" ng-if="!check.slow" ng-attr-data-level="[[level.key]]" ng-attr-aria-labelledby="print-check-[[level.key]]">
            <h4 ng-attr-id="print-check-[[level.key]]"><span class="print-check-sign" aria-hidden="true">!</span>[[i18n.t('printCheck.' + level.key)]]</h4>
            <ul>
                <li ng-repeat="row in level.rows track by row.key" ng-class="{'is-shown': row.shown !== null}" ng-attr-data-notice="[[row.type]]">
                    <div><strong>[[row.title]]</strong>
                        <button type="button" class="btn" ng-click="showNotice(row)" ng-attr-aria-label="[[row.action]]: [[row.title]]">[[row.action]]</button></div>
                    <p aria-live="polite">[[row.text]]</p>
                    <small ng-if="row.names || row.places.length > 1"><span ng-if="row.places.length > 1">[[i18n.t('printCheck.position', {index: (row.shown || 0) + 1, count: row.places.length})]][[row.names ? ' · ' : '']]</span>[[row.names]]</small>
                </li>
            </ul>
        </section>
        <section class="print-check-level" data-level="supports" ng-if="check.supports && !check.slow" aria-labelledby="print-check-supports">
            <h4 id="print-check-supports">[[i18n.t('printCheck.supports')]]</h4>
            <div class="print-check-angle">
                <label id="print-check-angle-label" for="print-check-angle">[[i18n.t('printCheck.angle')]]</label>
                <button type="button" class="ss-reference-info" aria-controls="print-check-angle-note" ng-attr-aria-expanded="[[!!check.angleHelp]]"
                    ng-attr-aria-label="[[i18n.t('relief.info', {label: i18n.t('printCheck.angle')})]]"
                    ng-attr-title="[[i18n.t('relief.info', {label: i18n.t('printCheck.angle')})]]" ng-click="check.angleHelp = !check.angleHelp">i</button>
                <div class="inspector-thumb-value" inspector-thumb-value>
                    <input class="range-slider__range" type="range" min="10" max="80" step="5" ng-model="check.printer.angle" ng-change="changeAngle()" aria-labelledby="print-check-angle-label">
                    <span class="inspector-thumb-value-box"><input id="print-check-angle" class="inspector-thumb-value-number" type="number" min="10" max="80" step="1" required
                        ng-model="check.printer.angle" ng-change="changeAngle()"><span class="pyramid-inspector-v1-unit">°</span></span>
                </div>
            </div>
            <p id="print-check-angle-note" class="ss-reference-note" ng-show="check.angleHelp">[[i18n.t('printCheck.angleNote', angles())]]</p>
            <ul>
                <li ng-class="{'is-shown': check.supportsShown}">
                    <div><strong>[[i18n.t(check.supports.objects.length ? 'printCheck.needed' : 'printCheck.unneeded')]]</strong>
                        <button type="button" class="btn" ng-if="check.supports.objects.length" ng-click="showSupports()"
                            ng-attr-aria-label="[[i18n.t(check.supportsShown ? 'printCheck.hide' : 'printCheck.show')]]: [[i18n.t('printCheck.supports')]]">[[i18n.t(check.supportsShown ? 'printCheck.hide' : 'printCheck.show')]]</button></div>
                    <p ng-if="check.supports.objects.length">[[i18n.t('printCheck.neededText', supported())]]</p>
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
