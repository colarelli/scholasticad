<?php
// A measure with its unit. A board also tells who gave it.
function wiring_measure($id, $label, $model, $limits, $origin = '', $unit = 'mm') { ?>
    <div class="line-field">
        <label for="<?= $id ?>">[[i18n.t('<?= $label ?>')]]<?php if ($origin): ?> <small>[[i18n.t('wiring.from.' + <?= $origin ?>)]]</small><?php endif; ?></label>
        <div class="line-number"><input id="<?= $id ?>" class="cad-field" type="number" step="any" ng-attr-min="[[<?= $limits ?>.min]]"
            ng-attr-max="[[<?= $limits ?>.max]]" ng-model="<?= $model ?>" ng-change="measure()"><span><?= $unit ?></span></div>
    </div>
<?php }
// The title of a pin, of an outlet or of a point, with the button that takes it away.
function wiring_item($label, $remove, $action, $disabled = 'false') { ?>
    <div class="wiring-title">
        <span>[[i18n.t('<?= $label ?>', {index: $index + 1})]]</span>
        <button type="button" class="wiring-button" ng-click="<?= $action ?>($index)" ng-disabled="<?= $disabled ?>" ng-attr-title="[[i18n.t('<?= $remove ?>', {index: $index + 1})]]"
            ng-attr-aria-label="[[i18n.t('<?= $remove ?>', {index: $index + 1})]]"><span aria-hidden="true">&times;</span></button>
    </div>
<?php }
?>
<section id="wiring-workspace" ng-controller="wiringController" ng-show="showWiringPanelFlag"
    role="dialog" aria-modal="true" aria-labelledby="wiring-title" ng-keydown="wiringKey($event)">
    <div class="line-body">
        <div class="line-board">
            <header class="line-heading">
                <h2 id="wiring-title" tabindex="-1">[[i18n.t('wiring.title')]]</h2>
                <span>[[i18n.t('wiring.side.' + side)]]</span>
            </header>
            <div class="line-viewport" ng-class="{'line-panning': panMode}" role="application" tabindex="0"
                ng-attr-aria-label="[[i18n.t('wiring.drawing')]]" aria-describedby="wiring-status">
                <div class="line-projection" aria-hidden="true"></div>
                <canvas aria-hidden="true"></canvas>
            </div>
            <p id="wiring-status" class="line-status" ng-if="!previewUnavailable">[[i18n.t(panMode ? 'line.panHelp' :
                drawing ? (pathLength() ? 'wiring.help.next' : 'wiring.help.first') :
                form.kind === 'channel' ? 'wiring.help.channel' : form ? 'wiring.help.board' : 'wiring.help.start')]]</p>
            <p class="line-status text-danger" role="alert" ng-if="previewUnavailable">[[i18n.t('line.previewUnavailable')]]</p>
        </div>
        <aside class="line-controls" ng-model-options="{updateOn: 'change', allowInvalid: true}">
            <div class="line-field">
                <label for="wiring-side">[[i18n.t('wiring.side')]]</label>
                <select id="wiring-side" class="cad-select" ng-model="picked.side" ng-change="changeSide()" ng-disabled="fixedSide || previewUnavailable"
                    ng-options="side as i18n.t('wiring.side.' + side) for side in sides"></select>
            </div>
            <fieldset>
                <legend>[[i18n.t('wiring.add')]]</legend>
                <div class="wiring-buttons">
                    <button type="button" class="wiring-button" data-wiring-add="board" ng-click="addBoard('nano-r4')" ng-disabled="full() || previewUnavailable">[[i18n.t('wiring.board')]]</button>
                    <button type="button" class="wiring-button" data-wiring-add="breadboard" ng-click="addBoard('breadboard-mini')" ng-disabled="full() || previewUnavailable">[[i18n.t('wiring.breadboard')]]</button>
                    <button type="button" class="wiring-button" data-wiring-add="channel" ng-click="drawChannel()" ng-disabled="full() || previewUnavailable"
                        ng-attr-aria-pressed="[[drawing]]">[[i18n.t('wiring.channels')]]</button>
                    <button type="button" class="wiring-button" data-wiring-finish ng-if="drawing" ng-click="finishChannel()" ng-disabled="pathLength() < 2">[[i18n.t('wiring.finish')]]</button>
                </div>
            </fieldset>
            <fieldset ng-if="pieces.length">
                <legend>[[i18n.t('wiring.pieces')]]</legend>
                <ul class="wiring-pieces">
                    <li ng-repeat="piece in pieces track by $index"><button type="button" class="wiring-button" ng-click="choose($index)" ng-attr-aria-pressed="[[chosen === $index]]">
                        <span>[[nameOf($index)]]</span> <small ng-if="stateOf($index)" ng-class="'wiring-' + stateOf($index)">[[i18n.t('wiring.short.' + stateOf($index))]]</small></button></li>
                </ul>
            </fieldset>
            <div role="status" ng-attr-aria-busy="[[checking]]">
                <p class="cad-notice" ng-repeat="notice in notices() track by $index">[[notice]]</p>
            </div>
            <p class="cad-notice" role="alert" ng-if="applyError">[[i18n.t('wiring.applyError')]]</p>
            <fieldset ng-if="form">
                <legend>[[nameOf(chosen)]]</legend>
                <p class="cad-notice" role="alert" ng-if="problem">[[i18n.t('wiring.problem.' + problem)]]</p>
                <p class="wiring-floor" ng-class="'wiring-' + stateOf(chosen)" ng-if="floorText(chosen)">[[floorText(chosen)]]</p>
                <div ng-if="form.kind === 'board'">
                    <div class="line-field">
                        <label for="wiring-model">[[i18n.t('wiring.model')]]</label>
                        <select id="wiring-model" class="cad-select" ng-model="picked.model" ng-change="chooseModel()"
                            ng-options="model as boardName(model) for model in models(form)"></select>
                    </div>
                    <?php
                    foreach (['length' => 'meshProperties.parameter.length', 'width' => 'meshProperties.parameter.width',
                        'depth' => 'meshProperties.parameter.depth', 'clearance' => 'wiring.clearance'] as $key => $label) {
                        wiring_measure("wiring-$key", $label, "form.$key.value", "room.$key", "form.$key.from");
                    }
                    wiring_measure('wiring-x', 'wiring.x', 'form.at[0]', 'limits.at');
                    wiring_measure('wiring-y', 'wiring.y', 'form.at[1]', 'limits.at');
                    wiring_measure('wiring-turn', 'meshProperties.rotation', 'form.turn', 'limits.turn', '', '°');
                    ?>
                    <button type="button" class="wiring-button" data-wiring-turn ng-click="turnPiece()">[[i18n.t('wiring.turn')]]</button>
                    <details ng-if="!isBreadboard(form)">
                        <summary>[[i18n.t('wiring.pins')]] ([[form.pins.at.length || 0]])</summary>
                        <p ng-if="!form.pins">[[i18n.t('wiring.pinsHelp')]]</p>
                        <div ng-if="form.pins">
                            <small>[[i18n.t('wiring.from.' + form.pins.from)]]</small>
                            <?php foreach (['diameter', 'height', 'post', 'postHeight'] as $key) wiring_measure("wiring-pin-$key", "wiring.pin.$key", "form.pins.$key", "room.pins.$key"); ?>
                            <p>[[i18n.t('wiring.holes')]]</p>
                            <div ng-repeat="hole in form.pins.at track by $index" role="group" ng-attr-aria-label="[[i18n.t('wiring.hole', {index: $index + 1})]]">
                                <?php
                                wiring_item('wiring.hole', 'wiring.removePin', 'removePin');
                                wiring_measure('wiring-hole-[[$index]]-x', 'wiring.fromLeft', 'hole[0]', 'within(form.length.value, room.pins.edge)');
                                wiring_measure('wiring-hole-[[$index]]-y', 'wiring.fromBelow', 'hole[1]', 'within(form.width.value, room.pins.edge)');
                                ?>
                            </div>
                        </div>
                        <button type="button" class="wiring-button" data-wiring-add="pin" ng-click="addPin()" ng-disabled="form.pins.at.length >= room.pins.count">[[i18n.t('wiring.addPin')]]</button>
                    </details>
                    <details ng-if="!isBreadboard(form)">
                        <summary>[[i18n.t('wiring.outlets')]] ([[form.outlets.length]])</summary>
                        <p>[[i18n.t('wiring.outletsHelp')]]</p>
                        <div ng-repeat="outlet in form.outlets track by $index" role="group" ng-attr-aria-label="[[i18n.t('wiring.outlet', {index: $index + 1})]]">
                            <?php wiring_item('wiring.outlet', 'wiring.removeOutlet', 'removeOutlet'); ?>
                            <small>[[i18n.t('wiring.from.' + outlet.from)]]</small>
                            <div class="line-field">
                                <label for="wiring-outlet-[[$index]]-side">[[i18n.t('wiring.edge')]]</label>
                                <select id="wiring-outlet-[[$index]]-side" class="cad-select" ng-model="outlet.side" ng-change="measure()"
                                    ng-options="side as i18n.t('wiring.edge.' + side) for side in outletSides"></select>
                            </div>
                            <?php
                            wiring_measure('wiring-outlet-[[$index]]-centre', 'wiring.centre', 'outlet.centre', 'within(form[along(outlet.side)].value, 0)');
                            foreach (['width', 'height', 'length'] as $key) wiring_measure("wiring-outlet-[[\$index]]-$key", "meshProperties.parameter.$key", "outlet.$key", "room.outlets.$key");
                            ?>
                        </div>
                        <button type="button" class="wiring-button" data-wiring-add="outlet" ng-click="addOutlet()" ng-disabled="form.outlets.length >= room.outlets.count">[[i18n.t('wiring.addOutlet')]]</button>
                    </details>
                </div>
                <div ng-if="form.kind === 'channel'">
                    <?php wiring_measure('wiring-wire', 'wiring.wire', 'form.wire.value', 'limits.wire', 'form.wire.from'); ?>
                    <p>[[i18n.t('wiring.wireHelp')]]</p>
                    <?php
                    wiring_measure('wiring-channel-width', 'meshProperties.parameter.width', 'form.width', 'limits.width');
                    wiring_measure('wiring-channel-depth', 'meshProperties.parameter.depth', 'form.depth', 'limits.depth');
                    ?>
                    <div class="line-options">
                        <label><input id="wiring-through-0" class="cad-choice" type="checkbox" ng-model="form.through[0]" ng-change="measure()"> [[i18n.t('wiring.throughStart')]]</label>
                        <label><input id="wiring-through-1" class="cad-choice" type="checkbox" ng-model="form.through[1]" ng-change="measure()"> [[i18n.t('wiring.throughEnd')]]</label>
                        <p>[[i18n.t('wiring.throughHelp')]]</p>
                    </div>
                    <details>
                        <summary>[[i18n.t('wiring.points')]] ([[form.points.length]])</summary>
                        <div ng-repeat="point in form.points track by $index" role="group" ng-attr-aria-label="[[i18n.t('wiring.point', {index: $index + 1})]]">
                            <?php
                            wiring_item('wiring.point', 'wiring.removePoint', 'removePoint', 'form.points.length < 3');
                            wiring_measure('wiring-point-[[$index]]-x', 'wiring.x', 'point[0]', 'limits.at');
                            wiring_measure('wiring-point-[[$index]]-y', 'wiring.y', 'point[1]', 'limits.at');
                            ?>
                        </div>
                    </details>
                </div>
                <button type="button" class="wiring-button" data-wiring-remove ng-click="removePiece()">[[i18n.t('context.delete')]]</button>
            </fieldset>
            <fieldset class="line-options">
                <legend>[[i18n.t('line.drawingOptions')]]</legend>
                <label><input class="cad-choice" type="checkbox" ng-model="options.scene" ng-change="toggleScene()" ng-disabled="previewUnavailable"> [[i18n.t('line.showScene')]]</label>
                <label><input class="cad-choice" type="checkbox" ng-model="options.snap"> [[i18n.t('line.snap')]]</label>
                <label><input class="cad-choice" type="checkbox" ng-model="options.orthogonal"> [[i18n.t('line.orthogonal')]] (Shift)</label>
            </fieldset>
        </aside>
    </div>
    <footer class="control-buttons line-footer">
        <div class="line-actions" role="group" ng-attr-aria-label="[[i18n.t('line.navigation')]]">
            <?php foreach ([['ti-home', 'viewport.home', 'home()', ''], ['ti-zoom-in', 'viewport.zoomIn', 'zoom(1.25)', ''], ['ti-zoom-out', 'viewport.zoomOut', 'zoom(0.8)', ''],
                ['ti-move', 'line.pan', 'panMode = !panMode', ''], ['ti-back-left', 'toolbar.undo', 'undo()', '!canUndo()'], ['ti-back-right', 'toolbar.redo', 'redo()', '!canRedo()']] as [$icon, $label, $action, $disabled]): ?>
            <button type="button" class="btn btn-default tools-button <?= $icon ?>" ng-click="<?= $action ?>" ng-disabled="previewUnavailable<?= $disabled ? " || $disabled" : '' ?>"
                <?php if ($icon === 'ti-move'): ?>ng-attr-aria-pressed="[[panMode]]" <?php endif; ?>ng-attr-title="[[i18n.t('<?= $label ?>')]]" ng-attr-aria-label="[[i18n.t('<?= $label ?>')]]"></button>
            <?php endforeach; ?>
        </div>
        <div class="line-actions">
            <button type="button" class="btn btn-link" data-wiring-cancel ng-click="closeWiring()">[[i18n.t('overlay.cancel')]]</button>
            <button type="button" class="btn btn-default btn-raised" data-wiring-confirm ng-click="insertWiring()"
                ng-disabled="!canInsert()">[[i18n.t(waiting ? 'wiring.waiting' : editing ? 'background.apply' : 'geometryEditors.editor.insert')]]</button>
        </div>
    </footer>
</section>
