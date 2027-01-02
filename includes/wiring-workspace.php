<?php
require_once __DIR__ . '/header-icons.php';
// The faces of a cube drawn from the front, with its top and its right side in view. The other three are behind.
$cube = [
    'top' => '3,11 11,3 29,3 21,11', 'bottom' => '3,29 11,21 29,21 21,29', 'front' => '3,11 21,11 21,29 3,29',
    'back' => '11,3 29,3 29,21 11,21', 'left' => '3,11 11,3 11,21 3,29', 'right' => '21,11 29,3 29,21 21,29'
];
// A picture of this window. Beside it there is always a name.
function wiring_icon($name, $class = 'wiring-icon') { ?>
<svg class="<?= $class ?>" aria-hidden="true" focusable="false"><use <?= str_contains($name, '[[') ? 'ng-attr-href' : 'href' ?>="#wiring-icon-<?= $name ?>"></use></svg>
<?php }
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
        <button type="button" class="wiring-button wiring-bin" ng-click="<?= $action ?>($index)" ng-disabled="<?= $disabled ?>" ng-attr-title="[[i18n.t('<?= $remove ?>', {index: $index + 1})]]"
            ng-attr-aria-label="[[i18n.t('<?= $remove ?>', {index: $index + 1})]]"><?php wiring_icon('bin'); ?></button>
    </div>
<?php }
?>
<section id="wiring-workspace" ng-controller="wiringController" ng-show="showWiringPanelFlag"
    role="dialog" aria-modal="true" aria-labelledby="wiring-title" ng-keydown="wiringKey($event)">
    <svg class="wiring-pictures" aria-hidden="true" focusable="false">
        <?php foreach ($cube as $side => $points): $behind = in_array($side, ['bottom', 'back', 'left']); ?>
        <symbol id="wiring-icon-<?= $side ?>" viewBox="0 0 32 32">
            <?php if ($behind): ?><polygon class="wiring-face" points="<?= $points ?>"></polygon><?php endif; ?>
            <path class="wiring-hidden" d="M11 3V21H29M11 21 3 29"></path>
            <?php if (!$behind): ?><polygon class="wiring-face" points="<?= $points ?>"></polygon><?php endif; ?>
            <path class="wiring-edge" d="M3 11H21V29H3ZM3 11 11 3H29V21L21 29M21 11 29 3"></path>
        </symbol>
        <?php endforeach; ?>
        <symbol id="wiring-icon-board" viewBox="0 0 44 30">
            <path class="wiring-room" d="M3 5H34V10H42V20H34V25H3Z"></path>
            <?php foreach ([[8, 10], [8, 20], [29, 10], [29, 20]] as [$x, $y]): ?><circle class="wiring-pin" cx="<?= $x ?>" cy="<?= $y ?>" r="2"></circle><?php endforeach; ?>
        </symbol>
        <symbol id="wiring-icon-breadboard" viewBox="0 0 44 30">
            <path class="wiring-room" d="M3 4H41V26H3Z"></path>
            <path class="wiring-dots" d="M8 9.5H37M8 20.5H37M8 13H37M8 17H37"></path>
        </symbol>
        <symbol id="wiring-icon-channel" viewBox="0 0 44 30">
            <path class="wiring-bank" d="M6 23H21V7H38"></path>
            <path class="wiring-bed" d="M6 23H21V7H38"></path>
        </symbol>
        <symbol id="wiring-icon-bin" viewBox="0 0 32 32">
            <path d="M26.11,8.31c-.18-1.08-1.07-1.84-2.17-1.85h-3.33s-.03-.67-.03-.67c-.04-1.18-1.01-2.1-2.19-2.1h-5.54c-1.19,0-2.15.92-2.19,2.1l-.03.67h-3.39c-1.09.05-1.96.84-2.11,1.91-.14,1.01.45,1.99,1.41,2.35l1.22,14.75c.1,1.23,1.05,2.12,2.26,2.12h11.29c1.15-.01,2.07-.9,2.17-2.12l1.22-14.75c.99-.37,1.58-1.37,1.41-2.41ZM23.05,10.88l-1.2,14.52c-.03.24-.16.53-.6.55h-11.28c-.35-.02-.56-.24-.58-.61l-1.2-14.46h14.85ZM18.96,5.88v.57h-6.66v-.57c-.01-.15.05-.3.15-.4.09-.09.21-.15.34-.15h5.66c.16,0,.27.08.34.15.11.11.17.26.16.4ZM6.9,8.25c.08-.09.18-.14.29-.14h16.86c.11,0,.2.04.28.13.12.13.17.33.17.45-.01.22-.17.54-.54.54H7.32c-.34,0-.54-.25-.57-.49-.02-.16.04-.36.15-.49Z"></path>
            <path d="M11.62,24.6c.15.13.34.2.53.2.02,0,.04,0,.05,0,.41-.03.8-.35.77-.91l-.7-11.2c-.01-.19-.09-.35-.24-.48-.17-.15-.41-.23-.64-.21-.38.03-.78.36-.75.81l.69,11.21c.01.22.11.42.28.57Z"></path>
            <path d="M19.04,24.81s.03,0,.04,0c.38,0,.79-.28.82-.75l.7-11.24c.03-.45-.37-.79-.75-.81-.22,0-.47.06-.64.21-.15.13-.23.29-.24.48l-.7,11.24c-.01.23.06.44.2.6.14.16.35.26.56.27Z"></path>
            <path d="M15.59,24.81s.02,0,.03,0c.21,0,.42-.08.56-.22.16-.16.25-.37.25-.61v-11.1c0-.26-.09-.49-.25-.65-.15-.15-.37-.21-.59-.22-.46.02-.78.37-.78.86v11.07c0,.49.32.85.78.87Z"></path>
        </symbol>
        <symbol id="wiring-icon-turn" viewBox="0 0 32 32"><path class="wiring-stroke" d="M8 14A9 9 0 1 1 8 21M8 6V14H16"></path></symbol>
    </svg>
    <h2 id="wiring-title" class="sr-only" tabindex="-1">[[i18n.t('wiring.title')]]</h2>
    <div class="line-body wiring-body">
        <div class="wiring-board">
            <header class="wiring-bar">
                <p class="wiring-place"><?php wiring_icon('[[side]]', 'wiring-cube'); ?><span><small>[[i18n.t('wiring.workingOn')]]</small> <strong>[[i18n.t('wiring.side.' + side)]]</strong></span></p>
                <div class="wiring-palette" role="group" ng-attr-aria-label="[[i18n.t('wiring.add')]]">
                    <span aria-hidden="true">[[i18n.t('wiring.add')]]</span>
                    <?php foreach ([['board', 'wiring.board', "addBoard('nano-r4')"], ['breadboard', 'wiring.breadboard', "addBoard('breadboard-mini')"], ['channel', 'wiring.channels', 'drawChannel()']] as [$name, $label, $action]): ?>
                    <button type="button" class="wiring-button wiring-add" data-wiring-add="<?= $name ?>" ng-click="<?= $action ?>" ng-disabled="full() || previewUnavailable"
                        <?php if ($name === 'channel'): ?>ng-attr-aria-pressed="[[drawing]]"<?php endif; ?>><?php wiring_icon($name); ?> <span>[[i18n.t('<?= $label ?>')]]</span></button>
                    <?php endforeach; ?>
                </div>
                <div class="wiring-history" role="group" ng-attr-aria-label="[[i18n.t('line.navigation')]]">
                    <?php foreach (['undo' => 'canUndo()', 'redo' => 'canRedo()'] as $name => $can): ?>
                    <button type="button" class="wiring-button" data-wiring-<?= $name ?> ng-click="<?= $name ?>()" ng-disabled="!<?= $can ?>" ng-attr-title="[[i18n.t('toolbar.<?= $name ?>')]]"
                        ng-attr-aria-label="[[i18n.t('toolbar.<?= $name ?>')]]"><?php scholasticad_header_icon($name); ?></button>
                    <?php endforeach; ?>
                </div>
            </header>
            <div class="wiring-stage">
                <div class="line-viewport" ng-class="{'line-panning': panMode}" role="application" tabindex="0"
                    ng-attr-aria-label="[[i18n.t('wiring.drawing')]]" aria-describedby="wiring-status">
                    <div class="line-projection" aria-hidden="true"></div>
                    <canvas aria-hidden="true"></canvas>
                </div>
                <div class="wiring-tools" role="group" ng-show="form && !drawing" ng-attr-aria-label="[[nameOf(chosen)]]">
                    <strong>[[nameOf(chosen)]]</strong>
                    <button type="button" class="wiring-button" data-wiring-turn ng-if="form.kind === 'board'" ng-click="turnPiece()"><?php wiring_icon('turn'); ?> [[i18n.t('wiring.turn')]]</button>
                    <button type="button" class="wiring-button wiring-bin" data-wiring-remove ng-click="removePiece(chosen)" ng-attr-title="[[i18n.t('wiring.removeKey')]]"><?php wiring_icon('bin'); ?> [[i18n.t('context.delete')]]</button>
                </div>
                <div class="panels-buttons">
                    <div class="btn-group-vertical" role="group" ng-attr-aria-label="[[i18n.t('viewport.home')]]">
                        <button class="btn btn-default tools-button home" type="button" data-wiring-home ng-click="home()" ng-disabled="previewUnavailable" ng-attr-title="[[i18n.t('viewport.home')]]"
                            ng-attr-aria-label="[[i18n.t('viewport.home')]]"><div class="home-icon-container"></div></button>
                    </div>
                    <div class="btn-group-vertical" role="group" ng-attr-aria-label="[[i18n.t('line.navigation')]]">
                        <button class="btn btn-default tools-button zoom-button zoom-in" type="button" ng-click="zoom(1.25)" ng-disabled="previewUnavailable" ng-attr-title="[[i18n.t('viewport.zoomIn')]]"
                            ng-attr-aria-label="[[i18n.t('viewport.zoomIn')]]"><div class="zoom-icon-container"></div></button>
                        <button class="btn btn-default tools-button zoom-button zoom-out" type="button" ng-click="zoom(0.8)" ng-disabled="previewUnavailable" ng-attr-title="[[i18n.t('viewport.zoomOut')]]"
                            ng-attr-aria-label="[[i18n.t('viewport.zoomOut')]]"><div class="zoom-icon-container"></div></button>
                    </div>
                    <button class="btn btn-default tools-button wiring-pan ti-move" type="button" ng-click="panMode = !panMode" ng-disabled="previewUnavailable" ng-attr-aria-pressed="[[panMode]]"
                        ng-attr-title="[[i18n.t('line.pan')]]" ng-attr-aria-label="[[i18n.t('line.pan')]]"></button>
                </div>
                <div class="wiring-help">
                    <p id="wiring-status" role="status" ng-if="!previewUnavailable">[[help()]]</p>
                    <p class="text-danger" role="alert" ng-if="previewUnavailable">[[i18n.t('line.previewUnavailable')]]</p>
                    <button type="button" class="wiring-button" data-wiring-finish ng-if="drawing" ng-click="finishChannel()" ng-disabled="pathLength() < 2">[[i18n.t('wiring.finish')]]</button>
                    <button type="button" class="wiring-button" data-wiring-stop ng-if="drawing" ng-click="stopChannel()">[[i18n.t('wiring.stop')]]</button>
                </div>
            </div>
            <div class="wiring-options" role="group" ng-attr-aria-label="[[i18n.t('line.drawingOptions')]]">
                <label><input class="cad-choice" type="checkbox" ng-model="options.scene" ng-change="toggleScene()" ng-disabled="previewUnavailable"> [[i18n.t('line.showScene')]]</label>
                <label><input class="cad-choice" type="checkbox" ng-model="options.snap"> [[i18n.t('line.snap')]]</label>
                <label><input class="cad-choice" type="checkbox" ng-model="options.orthogonal"> [[i18n.t('line.orthogonal')]] (Shift)</label>
            </div>
        </div>
        <aside class="wiring-panel" ng-model-options="{updateOn: 'change', allowInvalid: true}">
            <div class="wiring-solid" aria-hidden="true" ng-show="!solidUnavailable"><div></div><canvas></canvas></div>
            <fieldset class="wiring-sides" ng-disabled="fixedSide || previewUnavailable">
                <legend>[[i18n.t('wiring.side')]] <small ng-if="!fixedSide">[[i18n.t(pieces.length ? 'wiring.sideMoves' : 'wiring.sideHint')]]</small></legend>
                <?php foreach (array_keys($cube) as $side): ?>
                <button type="button" class="wiring-button" data-wiring-side="<?= $side ?>" ng-click="changeSide('<?= $side ?>')" ng-attr-aria-pressed="[[side === '<?= $side ?>']]"><?php
                    wiring_icon($side, 'wiring-cube'); ?> <span>[[i18n.t('wiring.side.<?= $side ?>')]]</span></button>
                <?php endforeach; ?>
            </fieldset>
            <div class="line-controls">
                <ol class="wiring-steps" ng-if="!pieces.length">
                    <?php foreach (['side', 'add', 'insert'] as $step): ?><li>[[i18n.t('wiring.step.<?= $step ?>')]]</li><?php endforeach; ?>
                </ol>
                <fieldset ng-if="pieces.length">
                    <legend>[[i18n.t('wiring.pieces')]]</legend>
                    <ul class="wiring-pieces" ng-class="{'wiring-short': form}">
                        <li ng-repeat="piece in pieces track by $index" ng-class="{'wiring-chosen': chosen === $index}">
                            <button type="button" class="wiring-button" ng-click="choose($index)" ng-attr-aria-pressed="[[chosen === $index]]"><?php wiring_icon('[[pictureOf(piece)]]'); ?>
                                <span>[[nameOf($index)]]</span> <small ng-if="stateOf($index)" ng-class="'wiring-' + stateOf($index)">[[i18n.t('wiring.short.' + stateOf($index))]]</small></button>
                            <button type="button" class="wiring-button wiring-bin" ng-click="removePiece($index)" ng-attr-title="[[i18n.t('wiring.remove', {name: nameOf($index)})]]"
                                ng-attr-aria-label="[[i18n.t('wiring.remove', {name: nameOf($index)})]]"><?php wiring_icon('bin'); ?></button>
                        </li>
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
                        wiring_measure('wiring-depth', 'meshProperties.parameter.depth', 'form.depth.value', 'room.depth', 'form.depth.from');
                        wiring_measure('wiring-clearance', 'wiring.clearance', 'form.clearance.value', 'room.clearance', 'form.clearance.from');
                        ?>
                        <details ng-open="form.model === 'other'">
                            <summary>[[i18n.t('wiring.size')]]</summary>
                            <?php foreach (['length', 'width'] as $key) wiring_measure("wiring-$key", "meshProperties.parameter.$key", "form.$key.value", "room.$key", "form.$key.from"); ?>
                        </details>
                        <details>
                            <summary>[[i18n.t('wiring.place')]]</summary>
                            <p>[[i18n.t('wiring.placeHelp')]]</p>
                            <?php
                            wiring_measure('wiring-x', 'wiring.x', 'form.at[0]', 'limits.at');
                            wiring_measure('wiring-y', 'wiring.y', 'form.at[1]', 'limits.at');
                            wiring_measure('wiring-turn', 'meshProperties.rotation', 'form.turn', 'limits.turn', '', '°');
                            ?>
                        </details>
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
                </fieldset>
            </div>
        </aside>
    </div>
    <footer class="control-buttons line-footer">
        <button type="button" class="btn btn-link" data-wiring-cancel ng-click="closeWiring()">[[i18n.t('overlay.cancel')]]</button>
        <button type="button" class="btn btn-default btn-raised" data-wiring-confirm ng-click="insertWiring()"
            ng-disabled="!canInsert()">[[i18n.t(waiting ? 'wiring.waiting' : editing ? 'background.apply' : 'geometryEditors.editor.insert')]]</button>
    </footer>
</section>
