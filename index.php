<?php
require_once __DIR__ . '/includes/asset-version.php';
require_once __DIR__ . '/includes/export-3mf-beta.php';
$export3mfEnabled = scholasticad_export_3mf_beta_enabled();
?>
<?php
function scholasticad_locale_registry() {
	$path = __DIR__ . '/js/i18n/locales/registry.json';
	$decoded = json_decode((string) @file_get_contents($path), true);
	if (!is_array($decoded) || !$decoded) {
		throw new RuntimeException('ScholastiCAD locale registry is unavailable or malformed.');
	}
	$validated = array();
	$seen = array();
	foreach ($decoded as $entry) {
		if (!is_array($entry) || !isset($entry['code'], $entry['autonym'], $entry['dir'])) {
			throw new RuntimeException('ScholastiCAD locale registry contains an invalid entry.');
		}
		$code = $entry['code'];
		$autonym = $entry['autonym'];
		$direction = $entry['dir'];
		$blocklyLocale = isset($entry['blocklyLocale']) ? $entry['blocklyLocale'] : $code;
		$textIcon = isset($entry['textIcon']) ? $entry['textIcon'] : null;
		$lookupCode = is_string($code) ? strtolower($code) : '';
		if (!is_string($code) || !preg_match('/^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i', $code) || isset($seen[$lookupCode]) || !is_string($autonym) || trim($autonym) === '' || !in_array($direction, array('ltr', 'rtl'), true) || !is_string($blocklyLocale) || !preg_match('/^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i', $blocklyLocale) || ($textIcon !== null && (!is_string($textIcon) || !preg_match('/^[a-z0-9][a-z0-9._-]*$/i', $textIcon) || strpos($textIcon, '..') !== false))) {
			throw new RuntimeException('ScholastiCAD locale registry contains invalid locale metadata.');
		}
		$seen[$lookupCode] = true;
		$validated[] = array('code' => $code, 'autonym' => $autonym, 'dir' => $direction, 'blocklyLocale' => $blocklyLocale, 'textIcon' => $textIcon);
	}
	if (!isset($seen['it'])) {
		throw new RuntimeException('ScholastiCAD locale registry must contain the Italian fallback locale.');
	}
	return $validated;
}

$scholasticadLocaleRegistry = scholasticad_locale_registry();
function journal_print_materials_availability() {
	$root = __DIR__ . '/assets/journal/print';
	$files = array(
		'sheet' => 'sheet_scholasticad.pdf',
		'notebook' => 'notebook_scholasticad.pdf'
	);
	$available = array();
	foreach (glob($root . '/*', GLOB_ONLYDIR) ?: array() as $localeDirectory) {
		$locale = basename($localeDirectory);
		if (!preg_match('/^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i', $locale)) {
			continue;
		}
		foreach ($files as $material => $filename) {
			if (is_file($localeDirectory . '/' . $filename)) {
				$available[strtolower($locale)][$material] = 'assets/journal/print/' . $locale . '/' . $filename;
			}
		}
	}
	return $available;
}

$journalPrintMaterialsAvailability = journal_print_materials_availability();
?>
<!DOCTYPE html>

<html lang="it">
<head><!-- <base href="./"/> -->
<!--   Scholasticad
   Licenza: GNU Affero General Public License v3
		     Vedi LIBRERIE_E_LICENZE.md per dettagli completi su licenze e riferimenti
		 
		     This program is free software: you can redistribute it and/or modify
		     it under the terms of the GNU Affero General Public License as
		     published by the Free Software Foundation, either version 3 of the
		     License, or (at your option) any later version.
		 
		     This program is distributed in the hope that it will be useful,
		     but WITHOUT ANY WARRANTY; without even the implied warranty of
		     MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
		     GNU Affero General Public License for more details.
		 
		     You should have received a copy of the GNU Affero General Public License
		     along with this program.  If not, see <http://www.gnu.org/licenses/>.
		-->
<title>ScholastiCAD</title>
<meta charset="utf-8"/>
<meta content="width=device-width, user-scalable=no, minimum-scale=1.0, maximum-scale=1.0" name="viewport"/>
<link href="favicon.ico" rel="shortcut icon"/>
<?php css_link('fonts/lato/stylesheet.css'); ?>
<?php preload_link('fonts/montserrat/Montserrat-VariableFont_wght.ttf', 'font', 'font/ttf', true); ?>
<?php css_link('fonts/montserrat/stylesheet.css'); ?>
<?php css_link('lib/ionicons/1.5.2/css/ionicons.min.css'); ?>
<?php css_link('lib/bootstrap/css/bootstrap.css'); ?>
<?php css_link('css/themify-icons.css'); ?>
<?php css_link('lib/angular-color-picker/angularjs-color-picker.css'); ?>
<?php css_link('lib/angular-color-picker/angularjs-color-picker-bootstrap.css'); ?>
<?php css_link('lib/angular/toaster/toaster.css'); ?>
<?php css_link('lib/angular/loading-bar/loading-bar.css'); ?>
<?php css_link('lib/remodal/remodal.css'); ?>
<?php css_link('lib/remodal/remodal-default-theme.css'); ?>
<?php css_link('css/animate.css'); ?>
<?php css_link('css/bootstrap-material-design.css'); ?>
<?php css_link('css/ripples.css'); ?>
<?php css_link('css/style.css'); ?>
<?php css_link('css/shared-controls.css'); ?>
<?php css_link('css/arch-workspace.css'); ?>
<?php css_link('css/line-workspace.css'); ?>
<?php css_link('css/vector-relief-beta.css'); ?>
<?php css_link('css/project-collaboration.css'); ?>
<?php css_link('css/diagnostics.css'); ?>
<?php css_link('css/project-journal-print.css', 'print'); ?>
<?php script_tag('js/sniff.min.js'); ?>
<?php script_tag('lib/underscore.js'); ?>
<?php script_tag('lib/jquery-1.11.3.min.js'); ?>
<?php script_tag('lib/angular/angular.js'); ?>
<?php script_tag('lib/angular/ngTouch.min.js'); ?>
<?php script_tag('lib/angular/angular-local-storage.js'); ?>
<?php script_tag('lib/angular/ui-bootstrap-1.3.3.js'); ?>
<?php script_tag('lib/angular/loading-bar/loading-bar.js'); ?>
<?php script_tag('lib/remodal/remodal.js'); ?>
<?php script_tag('lib/threejs/three.js'); ?>
<?php script_tag('js/helpers/StraightQuadraticNormalization.js'); ?>
<?php script_tag('lib/ThreeCSG.js'); ?>
<?php script_tag('lib/tween.js'); ?>
<?php script_tag('lib/raphael.min.js'); ?>
<?php script_tag('lib/angular-color-picker/tinycolor-min.js'); ?>
<?php script_tag('lib/angular-color-picker/angularjs-color-picker.js'); ?>
<?php script_tag('lib/angular/toaster/toaster.js'); ?>
<?php script_tag('js/material.js'); ?>
<?php script_tag('js/ripples.js'); ?>
<?php script_tag('js/moment.js'); ?>
<?php script_tag('lib/simplify.js'); ?>
<?php script_tag('lib/sockjs.js'); ?>
<?php script_tag('lib/lodash.min.js'); ?>
<?php script_tag('js/lingue2018.js'); ?>
<?php script_tag('js/scripts.js'); ?>
<?php script_tag('js/scriptsCloud.js'); ?>
<?php script_tag('js/helpers/LineSegmentsGeometry.js'); ?>
<?php script_tag('js/helpers/LineGeometry.js'); ?>
<?php script_tag('js/helpers/LineMaterial.js'); ?>
<?php script_tag('js/helpers/LineSegments2.js'); ?>
<?php script_tag('js/helpers/Line2.js'); ?>
<?php script_tag('js/helpers/EdgesWireframe.js'); ?>
<script type="text/javascript">
			var userInfos = {
				"id" 		: "-1",
				"global_id" : "-1",
				"level" 	: "1"
			};

			var globalServerName = "3d.indire.it";
			var root = "./";
			var currentLanguage = "it";
			var browserLang = navigator.language || navigator.userLanguage;

			// Informazioni versione per cache-busting client-side
			var appVersionInfo = <?php echo get_version_json(); ?>;
			var versionHash = "<?php echo get_version_hash(); ?>";
		</script>
<?php script_tag('lib/angular/angular-bind-notifier.js'); ?>
<?php script_tag('lib/i18next.min.js'); ?>
<script>window.ScholastiCADLocaleRegistry = <?php echo json_encode($scholasticadLocaleRegistry, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT); ?>;</script>
<?php script_tag('js/i18n/locales/bootstrap.js'); ?>
<?php foreach ($scholasticadLocaleRegistry as $locale): ?>
<?php $applicationCatalog = 'js/i18n/locales/catalogs/' . $locale['code'] . '.js'; ?>
<?php $applicationCatalogPath = __DIR__ . '/' . $applicationCatalog; ?>
<?php if (!is_file($applicationCatalogPath)) { throw new RuntimeException('Missing application locale catalog: ' . $locale['code']); } ?>
<?php script_tag($applicationCatalog . '?catalog=' . substr(hash_file('sha256', $applicationCatalogPath), 0, 12)); ?>
<?php endforeach; ?>
<?php script_tag('js/i18n/scholasticad-i18n.js'); ?>
<?php script_tag('lib/minecraft/schematic.js'); ?>
<?php script_tag('lib/minecraft/nbt.js'); ?>
<?php script_tag('lib/minecraft/minecraftCharacter.js'); ?>
<?php script_tag('js/helpers/MeasurementCalibration.js'); ?>
<?php script_tag('js/helpers/SelectionGroup.js'); ?>
<?php script_tag('js/helpers/SelectionHelper.js'); ?>
<?php script_tag('js/helpers/Workplane.js'); ?>
<?php script_tag('js/helpers/WorkplaneCanvas2D.js'); ?>
<?php script_tag('js/helpers/Preview3D.js'); ?>
<?php script_tag('js/helpers/ReplicaHelper.js'); ?>
<?php script_tag('js/helpers/MaxHeightPlane.js'); ?>
<?php script_tag('js/helpers/Ruler.js'); ?>
<?php script_tag('js/helpers/TapeMeasure.js'); ?>
<?php script_tag('js/helpers/OrbitControls.js'); ?>
<?php script_tag('js/helpers/TransformControls.js'); ?>
<?php script_tag('js/helpers/TransformControlsCombined.js'); ?>
<?php script_tag('js/helpers/ObjectPlaneProjection.js'); ?>
<?php script_tag('js/helpers/Wireframe.js'); ?>
<?php script_tag('js/helpers/OverlapBadges.js'); ?>
<?php script_tag('js/helpers/OBJExporter.js'); ?>
<?php script_tag('js/helpers/JSONLoader.js'); ?>
<?php script_tag('js/helpers/LegacyTextFonts.js'); ?>
<?php script_tag('js/helpers/TextReconstruction.js'); ?>
<?php script_tag('js/helpers/ObjectLoader.js'); ?>
<?php script_tag('js/helpers/GeometryLocalFrameRestore.js'); ?>
<?php script_tag('js/helpers/AlignAxisHelper.js'); ?>
<?php script_tag('lib/FileSaver/FileSaver.js'); ?>
<?php script_tag('lib/chroma.js'); ?>
<?php script_tag('lib/mod3/mod3.js'); ?>
<?php script_tag('lib/mod3/mod3.threejs.js'); ?>
<?php script_tag('lib/blockly/lib/blockly/blockly_compressed.js'); ?>
<?php script_tag('js/blockly-i18n.js'); ?>
<?php foreach ($scholasticadLocaleRegistry as $locale): ?>
<?php $blocklyMessages = 'lib/blockly/lib/blockly/msg/js/' . $locale['blocklyLocale'] . '.js'; ?>
<?php if (is_file(__DIR__ . '/' . $blocklyMessages)): ?>
<?php script_tag($blocklyMessages); ?>
<script>ScholastiCADBlocklyI18n.captureVendor(<?php echo json_encode($locale['blocklyLocale']); ?>);</script>
<?php endif; ?>
<?php endforeach; ?>
<script>ScholastiCADBlocklyI18n.applyVendor(ScholastiCADI18n.getLocale());</script>
<?php script_tag('lib/blockly/lib/blockly/blocks_compressed.js'); ?>
<?php script_tag('lib/blockly/lib/utilitiesSugarcad.js'); ?>
<?php script_tag('lib/blockly/lib/transformations.js'); ?>
<?php script_tag('lib/blockly/lib/shapes.js'); ?>
<?php script_tag('lib/blockly/lib/pxt-blockly/javascript_compressed.js'); ?>
<?php script_tag('lib/blockly/lib/blockly/generators/javascript/sugarcad.js'); ?>
<?php script_tag('lib/threejs/ConvexGeometry.js'); ?>
<?php script_tag('lib/threejs/QuickHull.js'); ?>
<?php script_tag('js/helpers/shaders/CopyShader.js'); ?>
<?php script_tag('js/helpers/shaders/LuminosityHighPassShader.js'); ?>
<?php script_tag('js/helpers/postprocessing/EffectComposer.js'); ?>
<?php script_tag('js/helpers/postprocessing/ShaderPass.js'); ?>
<?php script_tag('js/helpers/postprocessing/RenderPass.js'); ?>
<?php script_tag('js/helpers/postprocessing/OutlinePass.js'); ?>
<?php script_tag('js/helpers/postprocessing/UnrealBloomPass.js'); ?>
<?php script_tag('js/helpers/STLExporter.js'); ?>
<?php script_tag('js/helpers/STLImporter.js'); ?>
<?php script_tag('js/helpers/ModifierGeometry.js'); ?>
<?php script_tag('js/helpers/ImportedGeometry.js'); ?>
<?php script_tag('js/helpers/FreehandGeometry.js'); ?>
<?php script_tag('js/helpers/HammeredGeometry.js'); ?>
<?php script_tag('js/helpers/GeometryAuthority.js'); ?>
<?php script_tag('js/helpers/booleans/exact/LegacyExactPromotion.js'); ?>
<?php script_tag('js/helpers/booleans/exact/ExactPoseCheckpoint.js'); ?>
<?php script_tag('js/helpers/booleans/exact/ExactBooleanPilot.js'); ?>
<?php script_tag('js/helpers/BooledGeometry.js'); ?>
<?php script_tag('js/helpers/ExactGeometryProxy.js'); ?>
<?php script_tag('js/helpers/SaveTransformSync.js'); ?>
<?php script_tag('js/helpers/IsometrieDebugLogger.js'); ?>
<?php script_tag('js/helpers/IsometrieSeparationSafety.js'); ?>
<?php script_tag('js/helpers/IsometrieSeparateWorkflow.js'); ?>
<?php script_tag('js/helpers/IsometrieSerializedPartsBBoxWorkflow.js'); ?>
<?php script_tag('js/helpers/IsometrieMergeMetadataAlignment.js'); ?>
<?php script_tag('js/helpers/PyramidGeometry.js'); ?>
<?php script_tag('js/helpers/LessonDimensionDraft.js'); ?>
<?php script_tag('js/helpers/ArchGeometry.js'); ?>
<?php script_tag('js/helpers/LineSolidGeometry.js'); ?>
<?php script_tag('js/helpers/ArchDrawing.js'); ?>
<?php script_tag('js/helpers/ArchPreviewReference.js'); ?>
<?php script_tag('js/helpers/PyramidLesson.js'); ?>
<?php script_tag('js/helpers/LessonReferences.js'); ?>
<?php script_tag('js/helpers/LessonFraming.js'); ?>
<?php script_tag('js/lesson-reference-overlay.js'); ?>
<?php script_tag('js/helpers/BoxNet.js'); ?>
<?php script_tag('js/helpers/PrismNet.js'); ?>
<?php script_tag('js/lesson-net-visual.js'); ?>
<?php script_tag('js/lesson-net-framing.js'); ?>
<?php script_tag('js/helpers/BoxLesson.js'); ?>
<?php script_tag('js/helpers/SphereLesson.js'); ?>
<?php script_tag('js/helpers/RoofGeometry.js'); ?>
<?php script_tag('js/helpers/RoundedroofGeometry.js'); ?>
<?php script_tag('js/helpers/HalfsphereGeometry.js'); ?>
<?php script_tag('js/helpers/TubesegmentGeometry.js'); ?>
<?php script_tag('js/helpers/HeartGeometry.js'); ?>
<?php script_tag('js/helpers/StarGeometry.js'); ?>
<?php script_tag('js/helpers/ScholafabraLogoGeometry.js'); ?>
<?php script_tag('js/helpers/RulerDirectGeometry.js'); ?>
<?php script_tag('js/helpers/RulerGeometry.js'); ?>
<?php script_tag('js/helpers/SetSquareConformingEvents.js'); ?>
<?php script_tag('js/helpers/SetSquareConformingNegativeGeometry.js'); ?>
<?php script_tag('js/helpers/SetSquareGeometry.js'); ?>
<?php script_tag('js/helpers/setsquare-beta/CanonicalSetSquareRuntime.js'); ?>
<?php script_tag('js/helpers/setsquare-beta/SetSquareCSGRecipes.js'); ?>
<?php script_tag('js/helpers/setsquare-beta/SetSquareReference.js'); ?>
<?php script_tag('js/helpers/setsquare-beta/SetSquareWorkerClient.js'); ?>
<?php script_tag('js/helpers/setsquare-beta/SetSquareDraftPrototype.js'); ?>
<?php script_tag('js/helpers/RotationCube.js'); ?>
<?php script_tag('js/helpers/SVGLoader.js'); ?>
<?php script_tag('js/helpers/OBJLoader.js'); ?>
<?php script_tag('js/helpers/OBJExporter.js'); ?>
<?php script_tag('js/helpers/SubdivisionModifier.js'); ?>
<?php script_tag('js/helpers/UserdefinedGeometry.js'); ?>
<?php script_tag('js/helpers/BlocklyGeometry.js'); ?>
<?php script_tag('lib/angular/angular-file-upload.js'); ?>
<?php script_tag('js/pace.js'); ?>
<?php script_tag('js/storage-manager.js'); ?>
<!-- Script per link condivisibili (prima di sugarcad.js) -->
<?php script_tag('js/share-encryption.js'); ?>
<?php script_tag('js/share-controller.js'); ?>
<?php script_tag('js/insert-placement.js'); ?>
<?php script_tag('js/raycast-intersectables.js'); ?>
<?php script_tag('js/project-journal-core.js'); ?>
<?php script_tag('js/project-journal-composer-state.js'); ?>
<?php script_tag('js/project-journal-reader-state.js'); ?>
<?php script_tag('js/project-journal-reminder-state.js'); ?>
<?php script_tag('js/project-journal-entry-management.js'); ?>
<?php script_tag('js/project-journal-image-optimizer.js'); ?>
<?php script_tag('js/project-journal-viewport-capture.js'); ?>
<?php script_tag('js/project-journal-preferences.js'); ?>
<?php script_tag('js/project-collaboration-state.js'); ?>
<?php if ($export3mfEnabled) script_tag('js/helpers/export/ThreeMF.js'); ?>
<?php script_tag('js/helpers/export/exact/ExactExport.js'); ?>
<?php script_tag('js/export-core.js'); ?>
<?php script_tag('js/diagnostic-trace-core.js'); ?>
<?php script_tag('js/diagnostic-package-builder.js'); ?>
<?php script_tag('js/diagnostic-isometry-case-builder.js'); ?>
<?php script_tag('js/diagnostic-error-capture.js'); ?>
<?php script_tag('js/helpers/booleans/boolean-engine.js'); ?>
<?php script_tag('js/helpers/booleans/legacy-threecsg-engine.js'); ?>
<?php script_tag('js/helpers/booleans/boolean-design-tolerance.js'); ?>
<?php script_tag('js/helpers/booleans/manifold-engine.js'); ?>
<?php script_tag('js/selection-outline.js'); ?>
<?php script_tag('js/selection-bloom.js'); ?>
<?php script_tag('js/libs/clipper.js'); ?>
<?php script_tag('js/svg-import.js'); ?>
<?php script_tag('js/sugarcad.js'); ?>
<?php script_tag('js/inspector-thumb-value.js'); ?>
<?php script_tag('js/i18n/scholasticad-i18n-angular.js'); ?>
<?php script_tag('js/i18n/scholasticad-i18n-widgets.js'); ?>
<?php script_tag('js/version-check.js'); ?>
<?php script_tag('js/helpers/SceneReferencePreview.js'); ?>
<?php script_tag('js/align-controllers.js'); ?>
<?php script_tag('js/isometrie-controllers.js'); ?>
<?php script_tag('js/vector-relief-raster.js'); ?>
<?php script_tag('js/vector-relief-controllers.js'); ?>
<?php script_tag('js/vector-relief-settings.js'); ?>
<?php script_tag('js/split-controllers.js'); ?>
<?php script_tag('js/export-controllers.js'); ?>
<?php script_tag('js/replica-controllers.js'); ?>
<?php script_tag('js/freehand-controllers.js'); ?>
<?php script_tag('js/lathe-controllers.js'); ?>
<?php script_tag('js/arch-controllers.js'); ?>
<?php script_tag('js/line-controllers.js'); ?>
<?php script_tag('js/spline-controllers.js'); ?>
<!--<?php script_tag('./js/rotation-controllers.js?51319415'); ?>-->
<?php script_tag('js/blockly-controllers.js'); ?>
<?php script_tag('js/userdefined-controllers.js'); ?>
<?php script_tag('js/meshproperties-controllers.js'); ?>
<?php script_tag('js/lesson-net-control.js'); ?>
<?php script_tag('js/pyramid-lesson.js'); ?>
<?php script_tag('js/box-lesson.js'); ?>
<?php script_tag('js/sphere-lesson.js'); ?>
<?php script_tag('lib/ace/ace.js'); ?>
<?php script_tag('lib/svgMesh3d/bundle.js'); ?>
<script type="text/javascript">
			var presets = [
				{"id":1,"printer_name":"Personalizzate","x":250,"y":250,"z":250},
				{"id":2,"printer_name":"Bambulab P2S / X1C / A1","x":256,"y":256,"z":256},
				{"id":2,"printer_name":"Bambulab H2S / H2D","x":340,"y":320,"z":340},
				{"id":3,"printer_name":"Prusa MK4S","x":250,"y":210,"z":220},
				{"id":4,"printer_name":"Prusa Core One","x":250,"y":220,"z":270},
				{"id":5,"printer_name":"Ultimaker s3","x":230,"y":190,"z":200},
				{"id":6,"printer_name":"Wasp 2040","x":200,"y":200,"z":400}
			];
			var journalPrintMaterialsAvailability = <?php echo json_encode($journalPrintMaterialsAvailability, JSON_UNESCAPED_SLASHES); ?>;
			var version = "<?php echo get_version(); ?>";
		</script>
</link></link></head>
<body data-interface="1" id="main" ng-class=":insertBurp:{'noscroll':true,'dragging':insertMode,'interface_1':true}" ng-controller="mainController">
<script id="vertexshader" type="x-shader/x-vertex">
			attribute float alpha;
			varying float vAlpha;
			void main() {
				vAlpha = alpha;
				vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
				gl_PointSize = 2.0;
				gl_Position = projectionMatrix * mvPosition;
			}
		</script>
<script id="fragmentshader" type="x-shader/x-fragment">
			uniform vec3 color;
			varying float vAlpha;
			void main() {
				gl_FragColor = vec4( color, vAlpha );
			}
		</script>
<div class="logo-container">
	<div class="splash-content">
		<div class="splash-title">
			<span class="splash-title-main">SCHOLASTI</span><span class="splash-title-bold">CAD</span> <span class="splash-title-by">by</span>
		</div>
		<div class="splash-logo">
			<svg id="logo_animato" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 391.24 209.52" style="overflow: visible;">
				<defs>
					<style>
						.st0 {
							fill: #a46d6e;
						}
						.st1 {
							fill: #826062;
						}
					</style>
				</defs>
				<g id="braccio_dx">
					<polygon class="st0" points="134.86 156.87 144.93 198.25 123.82 161.28 115.01 154.51 110.27 142.61 131.89 134.01 136.61 145.9 134.86 156.87"/>
					<path class="st1" d="M65.61,18.33h.01c1.51-4.11,5.45-7.06,10.1-7.06s8.59,2.94,10.11,7.06l46.05,115.67-21.61,8.6-21.81-54.8c5.77-4.02,9.56-10.7,9.56-18.27,0-12.32-9.98-22.3-22.3-22.3l-10.11-28.91Z"/>
				</g>
				<g id="braccio_sx">
					<polygon class="st0" points="16.34 156.87 6.27 198.25 27.4 161.28 36.2 154.51 40.93 142.61 19.33 134.01 14.59 145.9 16.34 156.87"/>
					<path class="st1" d="M75.48,47.24c-12.32,0-22.28,9.98-22.28,22.3,0,7.57,3.78,14.25,9.56,18.27l-21.81,54.8-21.61-8.6L65.36,18.33h.01c1.51-4.11,5.45-7.06,10.1-7.06s8.59,2.94,10.11,7.06l-10.11,28.91Z"/>
				</g>
				<path id="perno" class="st0" d="M75.48,27.68c-3.11,0-5.63-2.52-5.63-5.63s2.52-5.63,5.63-5.63,5.63,2.52,5.63,5.63-2.52,5.63-5.63,5.63Z"/>
				<g id="lettering">
					<polygon class="st0" points="353.15 124.47 359.49 109.21 365.84 124.47 360.28 124.47 357.37 131.5 368.76 131.5 372.33 140.08 382.05 140.08 364.1 100.05 354.94 100.05 337.16 140.08 346.65 140.08 350.22 131.5 353.15 124.47"/>
					<path class="st1" d="M151.15,92.59c-2.78,0-5.43-.4-7.95-1.19s-4.55-1.82-6.07-3.07l2.29-5.13c1.42,1.12,3.18,2.05,5.29,2.79,2.1.75,4.25,1.12,6.45,1.12,1.86,0,3.37-.2,4.52-.61,1.15-.41,2-.96,2.54-1.65.54-.69.81-1.48.81-2.36,0-1.08-.39-1.96-1.17-2.62-.78-.66-1.79-1.19-3.02-1.58s-2.61-.75-4.11-1.07c-1.51-.32-3.02-.72-4.52-1.19-1.51-.47-2.89-1.07-4.14-1.8-1.25-.73-2.26-1.7-3.02-2.92-.76-1.22-1.14-2.78-1.14-4.68s.52-3.7,1.55-5.31c1.03-1.61,2.61-2.9,4.73-3.86,2.12-.97,4.8-1.45,8.05-1.45,2.14,0,4.25.27,6.35.81,2.1.54,3.93,1.32,5.49,2.34l-2.08,5.13c-1.59-.95-3.24-1.65-4.93-2.11-1.69-.46-3.32-.69-4.88-.69-1.79,0-3.27.22-4.42.66s-1.99,1.02-2.51,1.75c-.52.73-.79,1.53-.79,2.41,0,1.08.38,1.96,1.14,2.62.76.66,1.76,1.18,3,1.55,1.24.37,2.62.73,4.14,1.07,1.52.34,3.03.74,4.52,1.19,1.49.46,2.86,1.05,4.12,1.78,1.25.73,2.26,1.69,3.02,2.9.76,1.2,1.14,2.74,1.14,4.6s-.52,3.65-1.55,5.26c-1.03,1.61-2.62,2.9-4.75,3.86-2.13.97-4.83,1.45-8.08,1.45Z"/>
					<path class="st1" d="M189.07,92.59c-2.74,0-5.27-.45-7.57-1.35-2.3-.9-4.31-2.18-6.02-3.84s-3.04-3.59-3.99-5.79c-.95-2.2-1.42-4.64-1.42-7.32s.47-5.12,1.42-7.32c.95-2.2,2.29-4.13,4.01-5.79,1.73-1.66,3.74-2.94,6.05-3.84,2.3-.9,4.83-1.35,7.57-1.35,2.91,0,5.57.5,7.98,1.5,2.4,1,4.44,2.48,6.1,4.45l-4.27,4.01c-1.32-1.39-2.78-2.43-4.37-3.12s-3.3-1.04-5.13-1.04-3.57.3-5.11.91c-1.54.61-2.88,1.47-4.01,2.59-1.14,1.12-2.02,2.44-2.67,3.96-.64,1.52-.97,3.2-.97,5.03s.32,3.51.97,5.03c.64,1.52,1.53,2.85,2.67,3.96,1.13,1.12,2.47,1.98,4.01,2.59,1.54.61,3.24.91,5.11.91s3.54-.35,5.13-1.04,3.05-1.75,4.37-3.18l4.27,4.02c-1.66,1.97-3.69,3.46-6.1,4.47-2.41,1.02-5.08,1.52-8.03,1.52Z"/>
					<polygon class="st1" points="234.6 56.51 234.6 71.19 216.2 71.19 216.2 56.51 209.6 56.51 209.6 92.08 216.2 92.08 216.2 76.83 234.6 76.83 234.6 92.08 241.16 92.08 241.16 56.51 234.6 56.51"/>
					<path class="st1" d="M292.53,92.08v-35.57h6.61v29.98h18.6v5.59h-25.21Z"/>
					<polygon class="st0" points="203.88 107.48 203.88 100.05 173.62 100.05 173.62 140.08 182.95 140.08 182.95 125.5 201.42 125.5 201.42 118.06 182.95 118.06 182.95 107.48 203.88 107.48"/>
					<path class="st0" d="M263.69,100.05h-9.22v40.03h20.7c5.26,0,9.24-.96,11.95-2.89,2.71-1.92,4.06-4.6,4.06-8.03,0-2.33-.55-4.29-1.66-5.89-1.11-1.6-2.62-2.82-4.55-3.66-.35-.15-.71-.27-1.08-.4,1.56-.82,2.82-1.9,3.74-3.29,1.03-1.54,1.54-3.36,1.54-5.46,0-3.13-1.27-5.64-3.8-7.55s-6.32-2.86-11.35-2.86h-3.74v6.98h2.59c2.25,0,3.98.38,5.18,1.14,1.2.76,1.8,1.94,1.8,3.55s-.6,2.79-1.8,3.57c-1.2.78-2.93,1.17-5.18,1.17h-2.59v6.75h4.25c2.36,0,4.17.4,5.43,1.2s1.89,2.06,1.89,3.77-.63,2.92-1.89,3.72-3.07,1.2-5.43,1.2h-10.86v-33.05Z"/>
					<path class="st1" d="M284.61,66.97c-.95-2.24-2.28-4.17-3.99-5.82-1.71-1.64-3.74-2.91-6.07-3.81-2.34-.9-4.88-1.35-7.62-1.35s-5.34.46-7.68,1.37c-2.34.92-4.37,2.19-6.1,3.84-1.73,1.64-3.07,3.58-4.01,5.79-.95,2.22-1.42,4.65-1.42,7.29s.47,5.02,1.42,7.24c.95,2.22,2.29,4.16,4.01,5.82,1.73,1.66,3.77,2.95,6.12,3.86,1.4.54,2.88.91,4.42,1.13v-5.92c-.61-.14-1.21-.31-1.78-.54-1.54-.61-2.87-1.48-3.99-2.62-1.12-1.13-2-2.46-2.64-3.99-.64-1.52-.97-3.18-.97-4.98s.32-3.5.97-5.01c.64-1.51,1.53-2.83,2.64-3.96,1.12-1.14,2.45-2.01,3.99-2.62,1.54-.61,3.21-.91,5.01-.91s3.45.3,4.95.91c1.51.61,2.83,1.47,3.96,2.59s2.01,2.44,2.62,3.96c.61,1.52.92,3.2.92,5.03s-.31,3.51-.94,5.03c-.63,1.52-1.5,2.85-2.62,3.96-1.12,1.12-2.43,1.98-3.94,2.59-.51.21-1.04.36-1.58.5v5.95c1.48-.22,2.9-.57,4.25-1.09,2.34-.9,4.36-2.18,6.07-3.84,1.71-1.66,3.04-3.6,3.99-5.82.95-2.22,1.42-4.65,1.42-7.29s-.48-5.08-1.42-7.32Z"/>
					<path class="st0" d="M307.1,121.49v-13.9h7.49c2.82,0,4.95.6,6.4,1.8,1.45,1.2,2.17,2.91,2.17,5.12s-.72,3.93-2.17,5.15c-1.45,1.22-3.58,1.83-6.4,1.83h-.86v7.38h1.38c.14,0,.26-.01.4-.02l7.78,11.22h9.95l-8.92-12.87s.04-.01.06-.02c2.59-1.12,4.59-2.76,6-4.92s2.12-4.74,2.12-7.75c0-4.5-1.54-8.03-4.63-10.61-3.09-2.57-7.42-3.86-12.98-3.86h-17.1v40.03h9.32v-18.59Z"/>
					<polygon class="st0" points="219.8 124.47 226.15 109.21 232.5 124.47 226.94 124.47 224.03 131.5 235.42 131.5 238.99 140.08 248.71 140.08 230.75 100.05 221.6 100.05 203.82 140.08 213.31 140.08 216.88 131.5 219.8 124.47"/>
					<polygon class="st1" points="336.08 78.66 342.77 63.09 349.43 78.66 343.15 78.66 340.92 83.85 351.65 83.85 355.17 92.08 362.14 92.08 346.08 56.51 339.57 56.51 323.56 92.08 330.32 92.08 333.86 83.85 336.08 78.66"/>
				</g>
			</svg>
		</div>
		<div class="splash-tagline" data-sch-i18n-text="shell.splash.tagline">[[i18n.t('shell.splash.tagline')]]</div>
	</div>
	<div class="size-msg">
		<h4 data-sch-i18n-text="shell.splash.warningTitle">[[i18n.t('shell.splash.warningTitle')]]</h4>
		<span data-sch-i18n-text="shell.splash.warningMessage">[[i18n.t('shell.splash.warningMessage')]]</span>
	</div>
</div>
<div class="total hided">
<div class="overlay-panel" id="userdefined-geometry-panel" ng-controller="userdefinedGeometryController">
<div ng-if=":mainBurp:showUserdefinedPanelFlag">
<div class="content">
<div class="code-area">
<div class="tabs-left">
<ul class="nav nav-tabs">
<li class="active"><a data-toggle="tab" href="#geom-general"><div class="tab-text">Impostazioni generali</div> <div class="alert-badge pull-right" ng-if="geometryProperties.name.trim().length &lt;= 0">!</div></a></li>
<li><a data-toggle="tab" href="#geom-parameters"><div class="tab-text">Parametri</div></a></li>
<li><a data-toggle="tab" href="#geom-function" ng-click="focusEditor()"><div class="tab-text">Codice</div></a></li>
<li><a class="btn btn-default btn-raised" href="javascript:void(0);" ng-click="generate();">Genera</a></li>
</ul>
<div class="tab-content">
<div class="tab-pane active" id="geom-general">
<div class="form-group">
<label class="col-sm-2 control-label">Nome</label>
<div class="col-sm-10">
<input class="form-control" ng-model="geometryProperties.name" type="text"/>
</div>
</div>
<div class="clearfix"></div>
<div class="form-group">
<label class="col-sm-2 control-label">Colore</label>
<div class="col-sm-10">
<color-picker color-picker-alpha="false" color-picker-case="'lower'" color-picker-format="'hex'" ng-model="color"></color-picker>
</div>
</div>
<div class="clearfix"></div>
<div class="form-group">
<label class="col-sm-2 control-label">Visibilità</label>
<div class="col-sm-10">
<select class="cad-select" ng-change="burp()" ng-model="geometryProperties.visibility">
<option value="private">privata</option>
<option value="public">pubblica</option>
</select>
</div>
<div class="col-md-offset-2 col-md-10 alert alert-info userdefined-publiccheck" ng-if=":userdefinedBurp:geometryProperties.visibility == 'public'">
<p>
				La tua forma verrà pubblicata solo dopo un controllo da parte dello staff tecnico.
			</p>
<p>
				Nel caso in cui siano riscontrati problemi ti verranno segnalati al fine di poterli risolvere.
			</p>
</div>
</div>
<div class="clearfix"></div>
<div class="form-group" ng-if=":userdefinedBurp:geometryProperties.visibility == 'public'">
<label class="col-sm-2 control-label">Condividi il codice sorgente</label>
<div class="col-sm-8">
<div class="checkbox">
<label>
<input ng-false-value="0" ng-model="geometryProperties.sharecode" ng-true-value="1" type="checkbox"/>
<span class="checkbox-material">
<span class="check"></span>
</span>
</label>
</div>
</div>
</div>
<div class="clearfix"></div>
<div class="form-group" ng-if=":userdefinedBurp:geometryProperties.visibility == 'public'">
<label class="col-sm-2 control-label">Tags<br/>(separati da virgola - max 250 caratteri)</label>
<div class="col-sm-10">
<input class="form-control" maxlength="250" ng-model="geometryProperties.tags" type="text"/>
</div>
<div class="left-characters pull-right">Caratteri rimanenti: <strong>[[250 - geometryProperties.tags.length]]</strong></div>
</div>
<div class="clearfix"></div>
<div class="form-group">
<label class="col-sm-2 control-label">Crediti<br/>(max 140 caratteri)</label>
<div class="col-sm-10">
<input class="form-control" maxlength="140" ng-model="geometryProperties.credits" type="text"/>
</div>
<div class="left-characters pull-right">Caratteri rimanenti: <strong>[[140 - geometryProperties.credits.length]]</strong></div>
</div>
</div>
<div class="tab-pane" id="geom-parameters">
<p ng-if=":userdefinedBurp:geometryProperties.parameters.length &lt;= 0">
											Nessun parametro definito.<br/>Per aggiungere un parametro premi il pulsante 'Aggiungi parametro'.
										<p>
<div class="table-responsive" ng-if=":userdefinedBurp:geometryProperties.parameters.length &gt; 0">
<table class="table table-condensed table-striped">
<tr>
<th>id</th>
<th>tipo</th>
<th>[[i18n.t('meshProperties.userDefined.defaultValue')]]</th>
<th></th>
</tr>
<tr ng-repeat="parameter in :userdefinedBurp:geometryProperties.parameters track by $index">
<td>[[:userdefinedBurp:parameter.id]]</td>
<td>[[i18n.t(parametersTypes[parameter.type])]]</td>
<td>[[:userdefinedBurp:parameter.value]]</td>
<td class="text-right">
<a data-animation="false" data-placement="top" data-toggle="tooltip" ng-click="editParameter(parameter)" title="Modifica parametro"><i class="ti-settings"></i></a>
<a data-animation="false" data-placement="top" data-toggle="tooltip" ng-click="removeParameter($index)" title="Elimina parametro"><i class="ti-trash"></i></a>
</td>
</tr>
</table>
</div>
<a class="btn btn-primary btn-raised pull-right" ng-click="addParameter()">Aggiungi parametro</a>
</p></p></div>
<div class="tab-pane" id="geom-function">
<div id="userdefined-function" ng-model="geometryProperties.code"></div>
</div>
<div ng-class=":userdefinedBurp:{'userdefined-console':true,'open':consoleOpened}">
<div class="console-top" ng-click="toggleConsole();">
<div class="console-title">Console</div> <div class="console-badge" ng-if=":userdefinedBurp:consoleErrors.length &gt; 0">[[:userdefinedBurp:consoleErrors.length]]</div>
<div class="console-buttons pull-right">
<a data-animation="false" data-placement="top" data-toggle="tooltip" href="javascript:void(0);" title="Apri / chiudi la console"><i class="ti-angle-up"></i></a>
</div>
</div>
<div class="console-subtop">
<div class="console-buttons pull-left">
<a data-animation="false" data-placement="top" data-toggle="tooltip" href="javascript:void(0);" ng-click="flushConsole();" title="Pulisci la console"><i class="ti-na"></i></a>
</div>
<div class="clearfix"></div>
</div>
<div class="console-content">
<div class="console-content-inner">
<ul>
<li class="console-error-row" ng-repeat="error in :userdefinedBurp:consoleErrors track by $index"><xmp>[[:userdefinedBurp:error.stack]]</xmp></li>
</ul>
</div>
</div>
</div>
</div><!-- /tab-content -->
</div><!-- /tabbable -->
</div>
			<div class="preview-area">
				<div class="panels-buttons">
					<button class="btn btn-default tools-button home" data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="home" ng-click="goHome();" title="Home" type="button"><div class="home-icon-container"></div></button>
					<div aria-label="Vertical button group" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button background-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideBackground();" ng-mouseup="showBackground();" ng-mouseleave="showBackground();" title="Nascondi background (tieni premuto)" type="button"><div class="background-icon-container"></div></button>
						<button class="btn btn-default tools-button object-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideObject();" ng-mouseup="showObject();" ng-mouseleave="showObject();" title="Nascondi oggetto (tieni premuto)" type="button"><div class="object-icon-container"></div></button>
					</div>
					<div aria-label="Vertical button group" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button zoom-button zoom-in" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('+');" title="Ingrandisci" type="button"><div class="zoom-icon-container"></div></button>
						<button class="btn btn-default tools-button zoom-button zoom-out" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('-');" title="Riduci" type="button"><div class="zoom-icon-container"></div></button>
					</div>
				</div>
				<div class="canvas"></div>
			</div>
<div ng-class=":userdefinedBurp:{'userdefined-generated-params':true,'opened':paramsColumnOpened}">
<a class="but" data-animation="false" data-placement="left" data-toggle="tooltip" href="javascript:void(0);" ng-click="paramsColumnOpened=!paramsColumnOpened;burp();" ng-show=":userdefinedBurp:!paramsColumnOpened &amp;&amp; (generatedParams.length &gt; 0)" title="Apri il pannello dei parametri">
<i class="ti-settings"></i>
</a>
<a class="but" data-animation="false" data-placement="left" data-toggle="tooltip" href="javascript:void(0);" ng-click="paramsColumnOpened=!paramsColumnOpened;burp();" ng-show=":userdefinedBurp:paramsColumnOpened &amp;&amp; (generatedParams.length &gt; 0)" title="Chiudi il pannello dei parametri">
<i class="ti-close"></i>
</a>
<div class="userdefined-parameters-column-outer">
<div class="userdefined-parameters-column">
<div class="form-group col-md-12" ng-if="generatedParams.length &gt; 0" ng-repeat="param in :userdefinedBurp:generatedParams track by $index">
<label class="col-sm-12 control-label userdefined-settings-label">[[ userDefinedLabel(param.labels, param.id) ]]</label>
<div class="col-sm-12 range-slider" ng-if=":userdefinedBurp:param.type == 'number'">
<input class="range-slider__range userdefined-slider" id="userdefined-range-input-preview[[$index]]" max="[[::param.max]]" min="[[::param.min]]" ng-init="inputRangeReset($index,param.value);" ng-model=":userdefinedBurp:param.value" step="[[::param.step]]" type="range"/>
<div class="pull-right control-label vallabel" ng-if="param.type == 'number'">
<input class="meshproperty-value" max="[[::param.max]]" min="[[::param.min]]" ng-model=":userdefinedBurp:param.value" step="[[::param.step]]" type="number">
</input></div>
</div>
<div class="clearfix"></div>
<div class="clearfix" ng-if=":userdefinedBurp:param.type == 'number'"></div>
<div class="col-sm-12" ng-if=":userdefinedBurp:param.type == 'select'">
<select class="cad-select" ng-model="param.value">
<option ng-repeat="opt in :userdefinedBurp:param.choices track by $index" value="[[opt.value]]">[[userDefinedLabel(opt.label, opt.value) ]]</option>
</select>
</div>
<div class="clearfix" ng-if=":userdefinedBurp:param.type == 'select'"></div>
<div class="col-sm-12" ng-if=":userdefinedBurp:param.type == 'boolean'">
<div class="checkbox">
<label>
<input ng-model="param.value" type="checkbox"/>
<span class="checkbox-material">
<span class="check"></span>
</span>
</label>
</div>
</div>
<div class="col-sm-12" ng-if=":userdefinedBurp:param.type == 'string'">
<input class="form-control" ng-model="param.value" type="text"/>
</div>
</div>
<div class="col-md-12 text-center">
<a class="btn btn-primary btn-raised" ng-click="resetToDefaults()" ng-if=":userdefinedBurp:generatedParams.length &gt; 0">valori di default</a>
</div>
</div>
</div>
</div>
</div>
<div class="control-buttons">
<div class="pull-right">
<a class="btn btn-link" href="javascript:void(0);" ng-click="cancel()">Annulla</a>
<a href="javascript:void(0);" ng-class=":userdefinedBurp:{'btn':true,'btn-default':true,'btn-raised':true,'disabled':(toInsert == null)}" ng-click="ok()" ng-if="meshToEdit == null">[[i18n.t('preferences.save')]] tra le tue forme e inserisci</a>
<a href="javascript:void(0);" ng-class=":userdefinedBurp:{'btn':true,'btn-default':true,'btn-raised':true,'disabled':(toInsert == null)}" ng-click="ok()" ng-if="meshToEdit != null">Modifica</a>
</div>
</div>
</div>
</div>
<div class="overlay-panel" id="blockly-geometry-panel" ng-controller="blocklyGeometryController">
<div ng-if=":mainBurp:showBlocklyPanelFlag">
<div class="content">
<div class="blockly-main-column">
<div class="code-area">
<div class="tabs-left">
<input type="file" id="blockly-load-input" accept=".blockly,.xml" style="display:none;" onchange="angular.element(this).scope().handleBlocklyFileSelect(event)">
<div class="tab-content">
<div class="tab-pane active" id="geom-blocks">
<div id="userdefined-blocks"></div>
<xml id="toolbox" style="display: none">
<category colour="#eb4d4b" data-blockly-category="shapes" name="Forme">
<block type="shapes_cone">
<value name="radius">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="height">
<shadow type="math_number">
<field name="NUM">25</field>
</shadow>
</value>
<value name="radialSegments">
<shadow type="math_number">
<field name="NUM">20</field>
</shadow>
</value>
<value name="heightSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundPrecision">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
</block>
<block type="shapes_cylinder">
<value name="radiusTop">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="radiusBottom">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="height">
<shadow type="math_number">
<field name="NUM">20</field>
</shadow>
</value>
<value name="radialSegments">
<shadow type="math_number">
<field name="NUM">16</field>
</shadow>
</value>
<value name="heightSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundPrecision">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
</block>
<block type="shapes_cube">
<value name="width">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="height">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="depth">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="widthSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="heightSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="depthSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundPrecision">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
</block>
<block type="shapes_sphere">
<value name="radius">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="widthSegments">
<shadow type="math_number">
<field name="NUM">16</field>
</shadow>
</value>
<value name="heightSegments">
<shadow type="math_number">
<field name="NUM">16</field>
</shadow>
</value>
</block>
<block type="shapes_torus">
<value name="radius">
<shadow type="math_number">
<field name="NUM">7.5</field>
</shadow>
</value>
<value name="tube">
<shadow type="math_number">
<field name="NUM">2.5</field>
</shadow>
</value>
<value name="radialSegments">
<shadow type="math_number">
<field name="NUM">16</field>
</shadow>
</value>
<value name="tubularSegments">
<shadow type="math_number">
<field name="NUM">16</field>
</shadow>
</value>
</block>
<block type="shapes_roof">
<value name="width">
<shadow type="math_number">
<field name="NUM">20</field>
</shadow>
</value>
<value name="height">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="depth">
<shadow type="math_number">
<field name="NUM">20</field>
</shadow>
</value>
<value name="widthSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="heightSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="depthSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundPrecision">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
</block>
<block type="shapes_roundedroof">
<value name="width">
<shadow type="math_number">
<field name="NUM">20</field>
</shadow>
</value>
<value name="depth">
<shadow type="math_number">
<field name="NUM">20</field>
</shadow>
</value>
<value name="widthSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="radialSegments">
<shadow type="math_number">
<field name="NUM">16</field>
</shadow>
</value>
<value name="depthSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundPrecision">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
</block>
<block type="shapes_halfsphere">
<value name="radius">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="widthSegments">
<shadow type="math_number">
<field name="NUM">16</field>
</shadow>
</value>
<value name="heightSegments">
<shadow type="math_number">
<field name="NUM">16</field>
</shadow>
</value>
</block>
<block type="shapes_pyramid">
<value name="width">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="height">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="depth">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="baseSides">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
<value name="regularBase">
<shadow type="logic_boolean">
<field name="BOOL">TRUE</field>
</shadow>
</value>
<value name="widthSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="heightSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="depthSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundPrecision">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
</block>
<block type="shapes_tube">
<value name="outerRadius">
<shadow type="math_number">
<field name="NUM">8</field>
</shadow>
</value>
<value name="innerRadius">
<shadow type="math_number">
<field name="NUM">6</field>
</shadow>
</value>
<value name="height">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="heightSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundHeight">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundPrecision">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
</block>
<block type="shapes_tetrahedron">
<value name="radius">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundPrecision">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
</block>
<block type="shapes_octahedron">
<value name="radius">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundPrecision">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
</block>
<block type="shapes_icosahedron">
<value name="radius">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
</block>
<block type="shapes_dodecahedron">
<value name="radius">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundPrecision">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
</block>
<block type="shapes_heart">
<value name="height">
<shadow type="math_number">
<field name="NUM">3</field>
</shadow>
</value>
<value name="size">
<shadow type="math_number">
<field name="NUM">6</field>
</shadow>
</value>
<value name="segments">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="heightSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundHeight">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundPrecision">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
</block>
<block type="shapes_star">
<value name="peaks">
<shadow type="math_number">
<field name="NUM">5</field>
</shadow>
</value>
<value name="height">
<shadow type="math_number">
<field name="NUM">3</field>
</shadow>
</value>
<value name="size">
<shadow type="math_number">
<field name="NUM">6</field>
</shadow>
</value>
<value name="heightSegments">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundHeight">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundPrecision">
<shadow type="math_number">
<field name="NUM">4</field>
</shadow>
</value>
</block>
<block type="shapes_text">
<value name="size">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="height">
<shadow type="math_number">
<field name="NUM">3</field>
</shadow>
</value>
<value name="curveSegments">
<shadow type="math_number">
<field name="NUM">3</field>
</shadow>
</value>
<value name="roundSize">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="roundHeight">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
</block>
</category>
<category colour="#f0932b" data-blockly-category="transformations" name="Trasformazioni">
<block type="transformation_move">
<value name="moveX">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="moveY">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="moveZ">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
</block>
<block type="transformation_rotate">
<value name="rotateX">
<shadow type="math_angle">
<field name="NUM">0</field>
</shadow>
</value>
<value name="rotateY">
<shadow type="math_angle">
<field name="NUM">0</field>
</shadow>
</value>
<value name="rotateZ">
<shadow type="math_angle">
<field name="NUM">0</field>
</shadow>
</value>
</block>
<block type="transformation_scale">
<value name="scaleX">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="scaleY">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
<value name="scaleZ">
<shadow type="math_number">
<field name="NUM">1</field>
</shadow>
</value>
</block>
<block type="transformation_twist">
<value name="twistAngle">
<shadow type="math_angle">
<field name="NUM">0</field>
</shadow>
</value>
<value name="twistT">
<shadow type="math_angle">
<field name="NUM">0</field>
</shadow>
</value>
<value name="twistS">
<shadow type="math_angle">
<field name="NUM">0</field>
</shadow>
</value>
</block>
<block type="transformation_taper">
<value name="taperForce">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="taperPower">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<field name="taperNormal">Z</field>
<field name="taperDimensions">widthDepth</field>
</block>
<block type="transformation_bend">
<value name="bendForce">
<shadow type="math_number">
<field name="NUM">0</field>
</shadow>
</value>
<value name="bendAngle">
<shadow type="math_angle">
<field max="180" min="-180" name="NUM">0</field>
</shadow>
</value>
<value name="bendOffset">
<shadow type="math_number">
<field max="1" min="0" name="NUM" precision="0.1">0</field>
</shadow>
</value>
</block>
<block type="transformation_envelope"></block>
</category>
<category colour="#6ab04c" data-blockly-category="mathematics" name="Matematica">
<block type="math_number"></block>
<block type="math_arithmetic"></block>
<block type="math_single"></block>
<block type="math_trig"></block>
<block type="math_constant"></block>
<block type="math_number_property"></block>
<block type="math_round"></block>
<block type="math_on_list"></block>
<block type="math_modulo"></block>
</category>
<category colour="#22a6b3" data-blockly-category="logic" name="Logica">
<block type="controls_if">
<value name="IF0">
<shadow type="logic_boolean">
</shadow>
</value>
</block>
<block type="controls_if">
<mutation else="1"></mutation>
<value name="IF0">
<shadow type="logic_boolean">
</shadow>
</value>
</block>
<block type="logic_compare">
<value name="A">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
<value name="B">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
</block>
<block type="logic_operation"></block>
<block type="logic_negate"></block>
<block type="logic_boolean"></block>
</category>
<category colour="#4d97ff" data-blockly-category="repeat" name="Ripeti">
<block type="controls_repeat_ext">
<value name="TIMES">
<shadow type="math_number">
<field name="NUM">10</field>
</shadow>
</value>
</block>
<block type="controls_for"> </block>
</category>
<category colour="#7158e2" custom="VARIABLE" data-blockly-category="variables" name="Variabili"></category>
</xml>
</div>
<div ng-class=":blocklyBurp:{'userdefined-console':true,'open':consoleOpened}">
<div class="console-top" ng-click="toggleConsole();">
<div class="console-title">[[i18n.t('blocklyTool.console.title')]]</div> <div class="console-badge" ng-if=":userdefinedBurp:consoleErrors.length &gt; 0">[[:userdefinedBurp:consoleErrors.length]]</div>
<div class="console-buttons pull-right">
<a data-animation="false" data-placement="top" data-toggle="tooltip" href="javascript:void(0);" ng-attr-title="[[i18n.t('blocklyTool.console.toggle')]]"><i class="ti-angle-up"></i></a>
</div>
</div>
<div class="console-subtop">
<div class="console-buttons pull-left">
<a data-animation="false" data-placement="top" data-toggle="tooltip" href="javascript:void(0);" ng-click="flushConsole();" ng-attr-title="[[i18n.t('blocklyTool.console.clear')]]"><i class="ti-na"></i></a>
</div>
<div class="clearfix"></div>
</div>
<div class="console-content">
<div class="console-content-inner">
<ul>
<li class="console-error-row" ng-repeat="error in :userdefinedBurp:consoleErrors track by $index"><xmp>[[:userdefinedBurp:error.stack]]</xmp></li>
</ul>
</div>
</div>
</div>
</div><!-- /tab-content -->
</div><!-- /tabbable -->
</div>
</div>
<div class="blockly-side-column">
			<div class="preview-area">
				<div class="panels-buttons">
<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
<button class="btn btn-default tools-button home" data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="home" ng-click="goHome();" ng-attr-title="[[i18n.t('viewport.home')]]" type="button"><div class="home-icon-container"></div></button>
					</div>
<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
<button class="btn btn-default tools-button background-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideBackground();" ng-mouseup="showBackground();" ng-mouseleave="showBackground();" ng-attr-title="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" type="button"><div class="background-icon-container"></div></button>
<button class="btn btn-default tools-button object-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideObject();" ng-mouseup="showObject();" ng-mouseleave="showObject();" ng-attr-title="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" type="button"><div class="object-icon-container"></div></button>
					</div>
<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
<button class="btn btn-default tools-button zoom-button zoom-in" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('+');" ng-attr-title="[[i18n.t('viewport.zoomIn')]]" type="button"><div class="zoom-icon-container"></div></button>
<button class="btn btn-default tools-button zoom-button zoom-out" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('-');" ng-attr-title="[[i18n.t('viewport.zoomOut')]]" type="button"><div class="zoom-icon-container"></div></button>
					</div>
				</div>
				<div class="canvas"></div>
			</div>
			<div class="blockly-settings">
				<div class="form-group">
<label class="control-label">[[i18n.t('blocklyTool.shapeName.label')]]</label>
<input class="form-control" ng-model="geometryProperties.name" type="text" ng-attr-placeholder="[[i18n.t('blocklyTool.shapeName.placeholder')]]"/>
				</div>
				<div class="form-group">
					<label class="control-label">[[i18n.t('meshProperties.color')]]</label>
					<color-picker color-picker-alpha="false" color-picker-case="'lower'" color-picker-format="'hex'" color-picker-on-change="updateColor($event, color)" ng-model="color"></color-picker>
				</div>
				<div class="form-group">
					<div style="display: flex; gap: 10px;">
<button class="btn btn-default" style="flex: 1;" href="javascript:void(0);" ng-click="downloadCode();" type="button"><i class="ti-download"></i> [[i18n.t('blocklyTool.downloadCode')]]</button>
<button class="btn btn-default" style="flex: 1;" href="javascript:void(0);" ng-click="loadCode();" type="button"><i class="ti-upload"></i> [[i18n.t('blocklyTool.uploadCode')]]</button>
					</div>
				</div>
				<div class="form-group">
<button class="btn btn-primary btn-block" style="font-size: 16px; font-weight: 600; padding: 12px;" href="javascript:void(0);" ng-click="generate();" type="button"><i class="ti-control-play"></i> [[i18n.t('blocklyTool.generate')]]</button>
				</div>
			</div>
</div>
</div>
<div class="control-buttons">
<div class="pull-right">
<a class="btn btn-link" href="javascript:void(0);" ng-click="cancel()">[[i18n.t('overlay.cancel')]]</a>
<a href="javascript:void(0);" ng-class=":blocklyBurp:{'btn':true,'btn-default':true,'btn-raised':true,'disabled':(toInsert == null || blocklyObj == null)}" ng-click="ok()" ng-if=":blocklyBurp:meshToEdit == null">[[i18n.t('geometryEditors.editor.insert')]]</a>
<a href="javascript:void(0);" ng-class=":blocklyBurp:{'btn':true,'btn-default':true,'btn-raised':true,'disabled':(toInsert == null)}" ng-click="ok()" ng-if=":blocklyBurp:meshToEdit != null">[[i18n.t('geometryEditors.editor.edit')]]</a>
</div>
</div>
</div>
</div>
<div class="overlay-panel" id="align-panel" ng-controller="alignController">
<div class="content" ng-if=":mainBurp:showAlignPanelFlag">
<div class="side-controls">
<div class="align-controls">
<p data-sch-i18n-text="geometryEditors.align.explanation">[[i18n.t('geometryEditors.align.explanation')]]</p>
<button class="btn btn-primary btn-block" ng-click="switchReferenceMesh();"><i class="ti-control-shuffle"></i> <span data-sch-i18n-text="geometryEditors.align.changeReference">[[i18n.t('geometryEditors.align.changeReference')]]</span></button>
<button ng-class=":alignBurp:{'btn':true,'btn-default':true,'btn-block':true}" ng-click="toggleTouch();" ng-show=":alignBurp:!touch"><i class="ti-hand-point-up"></i> <span data-sch-i18n-text="geometryEditors.align.enableTouchControls">[[i18n.t('geometryEditors.align.enableTouchControls')]]</span></button>
<button ng-class=":alignBurp:{'btn':true,'btn-danger':true,'btn-block':true}" ng-click="toggleTouch();" ng-show=":alignBurp:touch"><i class="ti-close"></i> <span data-sch-i18n-text="geometryEditors.align.disableTouchControls">[[i18n.t('geometryEditors.align.disableTouchControls')]]</span></button>
<h3 class="align-title axis-x" data-sch-i18n-text="geometryEditors.align.axisX">[[i18n.t('geometryEditors.align.axisX')]]</h3>
<div class="align-radios" data-axis="x">
<div class="radio radio-x hover-sensible" data-axis="x" data-side="no">
<label>
<input checked="" name="alignement-x" ng-click="switchAlignement('x','no')" type="radio"/>
											<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.none">[[i18n.t('geometryEditors.align.position.none')]]</span>
									</label>
</div>
<div class="radio radio-x hover-sensible" data-axis="x" data-side="left">
<label>
<input name="alignement-x" ng-click="switchAlignement('x','left')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.left">[[i18n.t('geometryEditors.align.position.left')]]</span>
									</label>
<a class="ion-ios7-eye pull-right plane-preview" href="javascript:void(0);" ng-show=":alignBurp:touch"></a>
</div>
<div class="radio radio-x hover-sensible" data-axis="x" data-side="center">
<label>
<input name="alignement-x" ng-click="switchAlignement('x','center')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.center">[[i18n.t('geometryEditors.align.position.center')]]</span>
									</label>
<a class="ion-ios7-eye pull-right plane-preview" href="javascript:void(0);" ng-show=":alignBurp:touch"></a>
</div>
<div class="radio radio-x hover-sensible" data-axis="x" data-side="right">
<label>
<input name="alignement-x" ng-click="switchAlignement('x','right')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.right">[[i18n.t('geometryEditors.align.position.right')]]</span>
									</label>
<a class="ion-ios7-eye pull-right plane-preview" href="javascript:void(0);" ng-show=":alignBurp:touch"></a>
</div>
<div class="radio radio-x hover-sensible" data-axis="x" data-side="stick">
<label>
<input name="alignement-x" ng-click="switchAlignement('x','stick')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.stick">[[i18n.t('geometryEditors.align.position.stick')]]</span>
									</label>
<a class="ion-ios7-eye pull-right plane-preview" href="javascript:void(0);" ng-show=":alignBurp:touch"></a>
</div>
</div>
<h3 class="align-title axis-z" data-sch-i18n-text="geometryEditors.align.axisY">[[i18n.t('geometryEditors.align.axisY')]]</h3>
<div class="align-radios" data-axis="z">
<div class="radio radio-z hover-sensible" data-axis="z" data-side="no">
<label>
<input checked="" name="alignement-z" ng-click="switchAlignement('z','no')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.none">[[i18n.t('geometryEditors.align.position.none')]]</span>
									</label>
</div>
<div class="radio radio-z hover-sensible" data-axis="z" data-side="front">
<label>
<input name="alignement-z" ng-click="switchAlignement('z','front')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.front">[[i18n.t('geometryEditors.align.position.front')]]</span>
									</label>
<a class="ion-ios7-eye pull-right plane-preview" href="javascript:void(0);" ng-show=":alignBurp:touch"></a>
</div>
<div class="radio radio-z hover-sensible" data-axis="z" data-side="center">
<label>
<input name="alignement-z" ng-click="switchAlignement('z','center')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.center">[[i18n.t('geometryEditors.align.position.center')]]</span>
									</label>
<a class="ion-ios7-eye pull-right plane-preview" href="javascript:void(0);" ng-show=":alignBurp:touch"></a>
</div>
<div class="radio radio-z hover-sensible" data-axis="z" data-side="back">
<label>
<input name="alignement-z" ng-click="switchAlignement('z','back')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.back">[[i18n.t('geometryEditors.align.position.back')]]</span>
									</label>
<a class="ion-ios7-eye pull-right plane-preview" href="javascript:void(0);" ng-show=":alignBurp:touch"></a>
</div>
<div class="radio radio-z hover-sensible" data-axis="z" data-side="stick">
<label>
<input name="alignement-z" ng-click="switchAlignement('z','stick')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.stick">[[i18n.t('geometryEditors.align.position.stick')]]</span>
									</label>
<a class="ion-ios7-eye pull-right plane-preview" href="javascript:void(0);" ng-show=":alignBurp:touch"></a>
</div>
<h3 class="align-title axis-y" data-sch-i18n-text="geometryEditors.align.axisZ">[[i18n.t('geometryEditors.align.axisZ')]]</h3>
<div class="align-radios" data-axis="y">
<div class="radio radio-y hover-sensible" data-axis="y" data-side="no">
<label>
<input checked="" name="alignement-y" ng-click="switchAlignement('y','no')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.none">[[i18n.t('geometryEditors.align.position.none')]]</span>
									</label>
</div>
<div class="radio radio-y hover-sensible" data-axis="y" data-side="top">
<label>
<input name="alignement-y" ng-click="switchAlignement('y','top')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.top">[[i18n.t('geometryEditors.align.position.top')]]</span>
									</label>
<a class="ion-ios7-eye pull-right plane-preview" href="javascript:void(0);" ng-show=":alignBurp:touch"></a>
</div>
<div class="radio radio-y hover-sensible" data-axis="y" data-side="center">
<label>
<input name="alignement-y" ng-click="switchAlignement('y','center')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.center">[[i18n.t('geometryEditors.align.position.center')]]</span>
									</label>
<a class="ion-ios7-eye pull-right plane-preview" href="javascript:void(0);" ng-show=":alignBurp:touch"></a>
</div>
<div class="radio radio-y hover-sensible" data-axis="y" data-side="bottom">
<label>
<input name="alignement-y" ng-click="switchAlignement('y','bottom')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.bottom">[[i18n.t('geometryEditors.align.position.bottom')]]</span>
									</label>
<a class="ion-ios7-eye pull-right plane-preview" href="javascript:void(0);" ng-show=":alignBurp:touch"></a>
</div>
<div class="radio radio-y hover-sensible" data-axis="y" data-side="stick">
<label>
<input name="alignement-y" ng-click="switchAlignement('y','stick')" type="radio"/>
										<span class="align-option-text" data-sch-i18n-text="geometryEditors.align.position.stick">[[i18n.t('geometryEditors.align.position.stick')]]</span>
									</label>
<a class="ion-ios7-eye pull-right plane-preview" href="javascript:void(0);" ng-show=":alignBurp:touch"></a>
</div>
</div>
</div>
</div>
</div>
			<div class="preview-area">
				<div class="panels-buttons">
					<button class="btn btn-default tools-button home" data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="home" ng-click="goHome();" data-sch-i18n-tooltip="viewport.home" ng-attr-title="[[i18n.t('viewport.home')]]" ng-attr-aria-label="[[i18n.t('viewport.home')]]" type="button"><div class="home-icon-container"></div></button>
					<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button background-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideBackground();" ng-mouseup="showBackground();" ng-mouseleave="showBackground();" data-sch-i18n-tooltip="geometryEditors.preview.hideBackgroundHold" ng-attr-title="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" type="button"><div class="background-icon-container"></div></button>
						<button class="btn btn-default tools-button object-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideObject();" ng-mouseup="showObject();" ng-mouseleave="showObject();" data-sch-i18n-tooltip="geometryEditors.preview.hideObjectHold" ng-attr-title="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" type="button"><div class="object-icon-container"></div></button>
					</div>
					<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button zoom-button zoom-in" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('+');" data-sch-i18n-tooltip="viewport.zoomIn" ng-attr-title="[[i18n.t('viewport.zoomIn')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomIn')]]" type="button"><div class="zoom-icon-container"></div></button>
						<button class="btn btn-default tools-button zoom-button zoom-out" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('-');" data-sch-i18n-tooltip="viewport.zoomOut" ng-attr-title="[[i18n.t('viewport.zoomOut')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomOut')]]" type="button"><div class="zoom-icon-container"></div></button>
					</div>				</div>
				<div class="canvas"></div>
			</div>
</div>
<div class="control-buttons">
<div class="pull-right">
<a class="btn btn-link" href="javascript:void(0);" ng-click="cancel()" data-sch-i18n-text="overlay.cancel">[[i18n.t('overlay.cancel')]]</a>
<a class="btn btn-default btn-raised" href="javascript:void(0);" ng-click="ok()" data-sch-i18n-text="geometryEditors.align.confirm">[[i18n.t('geometryEditors.align.confirm')]]</a>
</div>
</div>
</div>
<?php include __DIR__ . '/includes/vector-relief-beta.php'; ?>
<div class="overlay-panel mesh-properties" id="isometrie-panel" ng-controller="isometrieController">
<div class="content" ng-if=":mainBurp:showIsometriePanelFlag">
<div class="side-controls">
<div class="isometrie-controls">
<div class="form-group">
<label class="control-label">[[i18n.t('isometry.type.label')]]</label>
<div class="isometrie-type-dropdown">
<div class="dropdown-toggle" ng-click="toggleDropdown($event)">
<span class="isometrie-type-icon" ng-if="isometrieType == 'rotation'">
<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" style="width: 24px; height: 24px; vertical-align: middle; margin-right: 10px; display: inline-block;">
<path class="st0" d="M27.31,11.9c-.09-.26-.17-.53-.28-.79-.34-.82-.76-1.59-1.26-2.3,1.33-.44,2.68-1.43,3.53-2.32-2.59.52-5.34.53-7.88-.36,1.18,2.39,1.33,5.16,1.2,7.8.75-.98,1.5-2.19,1.85-3.45.27.45.51.91.71,1.4.06.16.11.32.17.48-1.4.7-2.37,2.13-2.37,3.79,0,1.56.85,2.9,2.1,3.65-1.05,2.39-2.95,4.26-5.38,5.26-.08.03-.16.05-.24.09-.75-1.21-2.08-2.03-3.61-2.03s-2.86.82-3.61,2.03c-.09-.03-.18-.06-.27-.1-2.37-.99-4.23-2.8-5.29-5.13,1.37-.71,2.33-2.12,2.33-3.77,0-1.76-1.08-3.28-2.61-3.92.05-.12.08-.25.14-.37,1.03-2.49,2.97-4.42,5.46-5.45.67,1.46,2.14,2.49,3.86,2.49,2.35,0,4.25-1.91,4.25-4.25S18.2.38,15.86.38s-4.15,1.82-4.24,4.1c-.12,0-.25.02-.37.07-2.99,1.23-5.31,3.55-6.55,6.53-.12.28-.21.56-.31.85-2.17.19-3.88,2-3.88,4.21,0,2.33,1.88,4.22,4.2,4.25,1.24,2.96,3.54,5.26,6.51,6.5.14.06.28.1.42.15,0,.11-.03.21-.03.32,0,2.35,1.91,4.25,4.25,4.25s4.25-1.91,4.25-4.25c0-.11-.02-.21-.03-.32.13-.05.26-.09.39-.14,2.98-1.23,5.31-3.55,6.55-6.53.07,0,.15.02.22.02,2.35,0,4.25-1.91,4.25-4.25s-1.87-4.2-4.18-4.25ZM2.51,16.15c0-.93.57-1.73,1.38-2.08.27-.11.56-.18.87-.18.41,0,.79.12,1.13.31.67.39,1.13,1.11,1.13,1.94,0,.77-.39,1.45-.98,1.86-.36.25-.8.4-1.27.4-.25,0-.49-.05-.72-.13-.89-.3-1.53-1.14-1.53-2.12ZM15.86,29.62c-1.16,0-2.1-.88-2.23-2.01,0-.08-.02-.16-.02-.24,0-.66.29-1.25.75-1.67.4-.36.92-.59,1.5-.59s1.1.23,1.5.59c.46.41.75,1,.75,1.67,0,.08-.02.16-.02.25-.12,1.13-1.07,2.01-2.23,2.01ZM27.65,18.36c-.13.02-.27.04-.41.04-.58,0-1.11-.23-1.51-.59-.45-.41-.74-1-.74-1.66,0-.72.34-1.35.87-1.76.38-.3.86-.49,1.39-.49.2,0,.39.03.57.08.96.26,1.68,1.13,1.68,2.17,0,1.1-.8,2.02-1.84,2.21Z"/>
</svg>
</span>
<span class="isometrie-type-icon" ng-if="isometrieType == 'translation'">
<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" style="width: 24px; height: 24px; vertical-align: middle; margin-right: 10px; display: inline-block;">
<path class="st0" d="M30.9,1.04c-2.48,1.02-5.24,1.16-7.85.78.87.82,2.23,1.72,3.55,2.11l-1,1c-.64-.39-1.39-.63-2.2-.63-2.35,0-4.25,1.91-4.25,4.25,0,.81.24,1.56.63,2.2l-3.01,3.01c-.65-.39-1.39-.63-2.2-.63-2.35,0-4.25,1.91-4.25,4.25,0,.81.24,1.56.63,2.21l-3.46,3.46c-.63-.37-1.35-.59-2.13-.59-2.35,0-4.25,1.91-4.25,4.25s1.91,4.25,4.25,4.25,4.25-1.91,4.25-4.25c0-.84-.25-1.62-.68-2.28l3.43-3.43c.65.39,1.4.63,2.21.63,2.35,0,4.25-1.91,4.25-4.25,0-.81-.24-1.56-.63-2.2l3.01-3.01c.65.39,1.4.63,2.21.63,2.35,0,4.25-1.91,4.25-4.25,0-.81-.24-1.56-.63-2.21l1.01-1.01c.38,1.31,1.26,2.57,2.1,3.56-.27-2.63-.27-5.4.78-7.85ZM16.81,17.38c0,1.24-1.01,2.25-2.25,2.25-.25,0-.49-.05-.71-.13-.67-.22-1.19-.75-1.41-1.41-.08-.23-.13-.46-.13-.71,0-1.24,1.01-2.25,2.25-2.25.25,0,.49.05.71.13.67.22,1.19.75,1.41,1.41.08.23.13.46.13.71ZM25.65,8.55c0,1.24-1.01,2.25-2.25,2.25-.25,0-.49-.05-.71-.13-.67-.22-1.19-.75-1.41-1.41-.08-.23-.13-.46-.13-.71,0-1.24,1.01-2.25,2.25-2.25.25,0,.49.05.71.13.67.22,1.19.75,1.41,1.41.08.23.13.46.13.71Z"/>
</svg>
</span>
<span class="isometrie-type-icon" ng-if="isometrieType == 'reflection'">
<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" style="width: 24px; height: 24px; vertical-align: middle; margin-right: 10px; display: inline-block;">
<path class="st0" d="M6.6,11.75c-2.35,0-4.25,1.91-4.25,4.25s1.91,4.25,4.25,4.25,4.25-1.91,4.25-4.25-1.91-4.25-4.25-4.25Z"/>
<path class="st0" d="M25.4,11.75c-2.35,0-4.25,1.91-4.25,4.25s1.91,4.25,4.25,4.25,4.25-1.91,4.25-4.25-1.91-4.25-4.25-4.25ZM25.4,18.25c-1.24,0-2.25-1.01-2.25-2.25s1.01-2.25,2.25-2.25,2.25,1.01,2.25,2.25-1.01,2.25-2.25,2.25Z"/>
<path class="st0" d="M16,1.43c-.55,0-1,.45-1,1v27.14c0,.55.45,1,1,1s1-.45,1-1V2.43c0-.55-.45-1-1-1Z"/>
</svg>
</span>
<span class="isometrie-type-text" ng-bind="isometrieTypeLabel"></span>
<i class="ti-angle-down pull-right"></i>
</div>
<div class="dropdown-menu" ng-show="dropdownOpen">
<div class="dropdown-item" ng-click="selectIsometrieType('rotation', $event)">
<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" style="width: 24px; height: 24px; vertical-align: middle; margin-right: 10px; display: inline-block;">
<path class="st0" d="M27.31,11.9c-.09-.26-.17-.53-.28-.79-.34-.82-.76-1.59-1.26-2.3,1.33-.44,2.68-1.43,3.53-2.32-2.59.52-5.34.53-7.88-.36,1.18,2.39,1.33,5.16,1.2,7.8.75-.98,1.5-2.19,1.85-3.45.27.45.51.91.71,1.4.06.16.11.32.17.48-1.4.7-2.37,2.13-2.37,3.79,0,1.56.85,2.9,2.1,3.65-1.05,2.39-2.95,4.26-5.38,5.26-.08.03-.16.05-.24.09-.75-1.21-2.08-2.03-3.61-2.03s-2.86.82-3.61,2.03c-.09-.03-.18-.06-.27-.1-2.37-.99-4.23-2.8-5.29-5.13,1.37-.71,2.33-2.12,2.33-3.77,0-1.76-1.08-3.28-2.61-3.92.05-.12.08-.25.14-.37,1.03-2.49,2.97-4.42,5.46-5.45.67,1.46,2.14,2.49,3.86,2.49,2.35,0,4.25-1.91,4.25-4.25S18.2.38,15.86.38s-4.15,1.82-4.24,4.1c-.12,0-.25.02-.37.07-2.99,1.23-5.31,3.55-6.55,6.53-.12.28-.21.56-.31.85-2.17.19-3.88,2-3.88,4.21,0,2.33,1.88,4.22,4.2,4.25,1.24,2.96,3.54,5.26,6.51,6.5.14.06.28.1.42.15,0,.11-.03.21-.03.32,0,2.35,1.91,4.25,4.25,4.25s4.25-1.91,4.25-4.25c0-.11-.02-.21-.03-.32.13-.05.26-.09.39-.14,2.98-1.23,5.31-3.55,6.55-6.53.07,0,.15.02.22.02,2.35,0,4.25-1.91,4.25-4.25s-1.87-4.2-4.18-4.25ZM2.51,16.15c0-.93.57-1.73,1.38-2.08.27-.11.56-.18.87-.18.41,0,.79.12,1.13.31.67.39,1.13,1.11,1.13,1.94,0,.77-.39,1.45-.98,1.86-.36.25-.8.4-1.27.4-.25,0-.49-.05-.72-.13-.89-.3-1.53-1.14-1.53-2.12ZM15.86,29.62c-1.16,0-2.1-.88-2.23-2.01,0-.08-.02-.16-.02-.24,0-.66.29-1.25.75-1.67.4-.36.92-.59,1.5-.59s1.1.23,1.5.59c.46.41.75,1,.75,1.67,0,.08-.02.16-.02.25-.12,1.13-1.07,2.01-2.23,2.01ZM27.65,18.36c-.13.02-.27.04-.41.04-.58,0-1.11-.23-1.51-.59-.45-.41-.74-1-.74-1.66,0-.72.34-1.35.87-1.76.38-.3.86-.49,1.39-.49.2,0,.39.03.57.08.96.26,1.68,1.13,1.68,2.17,0,1.1-.8,2.02-1.84,2.21Z"/>
</svg>
[[i18n.t('isometry.type.rotation')]]
</div>
<div class="dropdown-item" ng-click="selectIsometrieType('translation', $event)">
<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" style="width: 24px; height: 24px; vertical-align: middle; margin-right: 10px; display: inline-block;">
<path class="st0" d="M30.9,1.04c-2.48,1.02-5.24,1.16-7.85.78.87.82,2.23,1.72,3.55,2.11l-1,1c-.64-.39-1.39-.63-2.2-.63-2.35,0-4.25,1.91-4.25,4.25,0,.81.24,1.56.63,2.2l-3.01,3.01c-.65-.39-1.39-.63-2.2-.63-2.35,0-4.25,1.91-4.25,4.25,0,.81.24,1.56.63,2.21l-3.46,3.46c-.63-.37-1.35-.59-2.13-.59-2.35,0-4.25,1.91-4.25,4.25s1.91,4.25,4.25,4.25,4.25-1.91,4.25-4.25c0-.84-.25-1.62-.68-2.28l3.43-3.43c.65.39,1.4.63,2.21.63,2.35,0,4.25-1.91,4.25-4.25,0-.81-.24-1.56-.63-2.2l3.01-3.01c.65.39,1.4.63,2.21.63,2.35,0,4.25-1.91,4.25-4.25,0-.81-.24-1.56-.63-2.21l1.01-1.01c.38,1.31,1.26,2.57,2.1,3.56-.27-2.63-.27-5.4.78-7.85ZM16.81,17.38c0,1.24-1.01,2.25-2.25,2.25-.25,0-.49-.05-.71-.13-.67-.22-1.19-.75-1.41-1.41-.08-.23-.13-.46-.13-.71,0-1.24,1.01-2.25,2.25-2.25.25,0,.49.05.71.13.67.22,1.19.75,1.41,1.41.08.23.13.46.13.71ZM25.65,8.55c0,1.24-1.01,2.25-2.25,2.25-.25,0-.49-.05-.71-.13-.67-.22-1.19-.75-1.41-1.41-.08-.23-.13-.46-.13-.71,0-1.24,1.01-2.25,2.25-2.25.25,0,.49.05.71.13.67.22,1.19.75,1.41,1.41.08.23.13.46.13.71Z"/>
</svg>
[[i18n.t('isometry.type.translation')]]
</div>
<div class="dropdown-item" ng-click="selectIsometrieType('reflection', $event)">
<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" style="width: 24px; height: 24px; vertical-align: middle; margin-right: 10px; display: inline-block;">
<path class="st0" d="M6.6,11.75c-2.35,0-4.25,1.91-4.25,4.25s1.91,4.25,4.25,4.25,4.25-1.91,4.25-4.25-1.91-4.25-4.25-4.25Z"/>
<path class="st0" d="M25.4,11.75c-2.35,0-4.25,1.91-4.25,4.25s1.91,4.25,4.25,4.25,4.25-1.91,4.25-4.25-1.91-4.25-4.25-4.25ZM25.4,18.25c-1.24,0-2.25-1.01-2.25-2.25s1.01-2.25,2.25-2.25,2.25,1.01,2.25,2.25-1.01,2.25-2.25,2.25Z"/>
<path class="st0" d="M16,1.43c-.55,0-1,.45-1,1v27.14c0,.55.45,1,1,1s1-.45,1-1V2.43c0-.55-.45-1-1-1Z"/>
</svg>
[[i18n.t('isometry.type.reflection')]]
</div>
</div>
</div>
</div>
</div>
</div>
<!-- Controlli per rotazione -->
<div ng-if="isometrieType == 'rotation'" class="rotation-controls">
	<h5>[[i18n.t('isometry.rotation.options')]]</h5>
	<div class="form-group">
		<h3 class="rotation-title" ng-class="{'axis-x': rotationAxis == 'x', 'axis-y': rotationAxis == 'y', 'axis-z': rotationAxis == 'z'}">
			[[i18n.t('isometry.rotation.axis')]]
		</h3>
		<div class="rotation-radios">
			<div class="radio radio-x hover-sensible" data-axis="x">
				<label>
					<input class="cad-choice" type="radio" name="rotation-axis" value="x" ng-click="selectRotationAxis('x')" ng-checked="rotationAxis == 'x'"/>
					[[i18n.t('isometry.rotation.axisX')]]
				</label>
			</div>
			<div class="radio radio-y hover-sensible" data-axis="y">
				<label>
					<input class="cad-choice" type="radio" name="rotation-axis" value="y" ng-click="selectRotationAxis('y')" ng-checked="rotationAxis == 'y'"/>
					[[i18n.t('isometry.rotation.axisY')]]
				</label>
			</div>
			<div class="radio radio-z hover-sensible" data-axis="z">
				<label>
					<input class="cad-choice" type="radio" name="rotation-axis" value="z" ng-click="selectRotationAxis('z')" ng-checked="rotationAxis == 'z'"/>
					[[i18n.t('isometry.rotation.axisZ')]]
				</label>
			</div>
		</div>
	</div>
	<div class="form-group">
		<label id="cad-rotationDistance-label" for="cad-rotationDistance" class="control-label">[[i18n.t('isometry.rotation.distance')]]</label>
		<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
			<input class="range-slider__range" type="range" aria-labelledby="cad-rotationDistance-label" ng-model="rotationDistance" ng-change="updateRotation()" min="0.1" ng-attr-max="[[getMaxDistance()]]" step="0.1" string-to-number=""/>
			<span class="inspector-thumb-value-box"><input id="cad-rotationDistance" class="inspector-thumb-value-number" type="number" min="0.1" ng-attr-max="[[getMaxDistance()]]" step="0.1"/><span class="pyramid-inspector-v1-unit">mm</span></span>
		</div>
	</div>
	<div class="form-group">
		<label id="cad-rotationElements-label" for="cad-rotationElements" class="control-label">[[i18n.t('isometry.rotation.elements')]]</label>
		<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
			<input class="range-slider__range" type="range" aria-labelledby="cad-rotationElements-label" ng-model="rotationElements" ng-change="updateRotation()" min="2" ng-attr-max="[[$parent.modelerSettings.maxIsometryCopies || 50]]" step="1" string-to-number=""/>
			<span class="inspector-thumb-value-box is-unitless"><input id="cad-rotationElements" class="inspector-thumb-value-number" type="number" min="2" ng-attr-max="[[$parent.modelerSettings.maxIsometryCopies || 50]]" step="1"/></span>
		</div>
		<small class="form-text text-muted" style="margin-top: 5px; display: block;">
			[[i18n.t('isometry.rotation.angleBetweenElements', { angle: getRotationAngleStep() })]]
		</small>
	</div>
	<div class="form-group">
		<label id="cad-rotationOffset-label" for="cad-rotationOffset" class="control-label">[[i18n.t('isometry.rotation.offset')]]</label>
		<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
			<input class="range-slider__range" type="range" aria-labelledby="cad-rotationOffset-label" ng-model="rotationOffset" ng-change="updateRotation()" min="0" max="180" step="1" string-to-number=""/>
			<span class="inspector-thumb-value-box"><input id="cad-rotationOffset" class="inspector-thumb-value-number" type="number" min="0" max="180" step="1"/><span class="pyramid-inspector-v1-unit">°</span></span>
		</div>
		<small class="form-text text-muted" style="margin-top: 5px; display: block;">
			[[i18n.t('isometry.rotation.offsetHelp')]]
		</small>
	</div>
	<div class="form-group" style="margin-top: 20px">
		<div class="checkbox">
			<label>
				<input class="cad-choice" type="checkbox" ng-model="mergeOnInsert" id="isometrie-merge-checkbox-rotation"/>
				[[i18n.t('isometry.mergeOnInsert')]]
			</label>
		</div>
	</div>
	<h5 style="margin-top: 30px">[[i18n.t('isometry.singleSolidOptions')]]</h5>
	<div class="form-group">
		<label id="cad-elementSelfRotation-rotation-label" for="cad-elementSelfRotation-rotation" class="control-label">[[i18n.t('isometry.selfRotation')]]</label>
		<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
			<input class="range-slider__range" type="range" aria-labelledby="cad-elementSelfRotation-rotation-label" ng-model="$parent.$parent.elementSelfRotation" ng-change="updateRotation()" min="0" max="360" step="1" string-to-number=""/>
			<span class="inspector-thumb-value-box"><input id="cad-elementSelfRotation-rotation" class="inspector-thumb-value-number" type="number" min="0" max="360" step="1"/><span class="pyramid-inspector-v1-unit">°</span></span>
		</div>
	</div>
</div>
<!-- Controlli per riflessione -->
<div ng-if="isometrieType == 'reflection'" class="reflection-controls">
<h5>[[i18n.t('isometry.reflection.options')]]</h5>
<div class="form-group">
<h3 class="reflection-title" ng-class="{'axis-x': reflectionAxis == 'x', 'axis-y': reflectionAxis == 'y', 'axis-z': reflectionAxis == 'z'}">
[[i18n.t('isometry.reflection.plane')]]<span ng-if="getReflectionPlaneLabel()" ng-bind="': ' + getReflectionPlaneLabel()"></span>
</h3>
<div class="reflection-radios">
<div class="radio radio-x hover-sensible" data-axis="x">
<label>
<input class="cad-choice" type="radio" name="reflection-axis" value="x" ng-click="selectReflectionAxis('x')" ng-checked="reflectionAxis == 'x'"/>
[[i18n.t('isometry.reflection.verticalSide')]]
</label>
</div>
<div class="radio radio-y hover-sensible" data-axis="y">
<label>
<input class="cad-choice" type="radio" name="reflection-axis" value="y" ng-click="selectReflectionAxis('y')" ng-checked="reflectionAxis == 'y'"/>
[[i18n.t('isometry.reflection.verticalFront')]]
</label>
</div>
<div class="radio radio-z hover-sensible" data-axis="z">
<label>
<input class="cad-choice" type="radio" name="reflection-axis" value="z" ng-click="selectReflectionAxis('z')" ng-checked="reflectionAxis == 'z'"/>
[[i18n.t('isometry.reflection.horizontal')]]
</label>
</div>
</div>
</div>
<div class="form-group">
<label id="cad-reflectionDistance-label" for="cad-reflectionDistance" class="control-label">[[i18n.t('isometry.reflection.planeDistance')]]</label>
<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
	<input class="range-slider__range" type="range" aria-labelledby="cad-reflectionDistance-label" ng-model="reflectionDistance" ng-change="updateReflection()" min="0.1" ng-attr-max="[[getMaxDistance()]]" step="0.1" string-to-number=""/>
	<span class="inspector-thumb-value-box"><input id="cad-reflectionDistance" class="inspector-thumb-value-number" type="number" min="0.1" ng-attr-max="[[getMaxDistance()]]" step="0.1"/><span class="pyramid-inspector-v1-unit">mm</span></span>
</div>
</div>
<div class="form-group" style="margin-top: 20px">
<div class="checkbox">
<label>
<input class="cad-choice" type="checkbox" ng-model="mergeOnInsert" id="isometrie-merge-checkbox"/>
[[i18n.t('isometry.mergeOnInsert')]]
</label>
</div>
</div>
<h5 style="margin-top: 30px">[[i18n.t('isometry.reflection.reflectedSolidOptions')]]</h5>
<div class="form-group">
<label id="cad-reflectionRotation-label" for="cad-reflectionRotation" class="control-label">[[i18n.t('isometry.selfRotation')]]</label>
<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
	<input class="range-slider__range" type="range" aria-labelledby="cad-reflectionRotation-label" ng-model="reflectionRotation" ng-change="updateReflection()" min="0" max="360" step="1" string-to-number=""/>
	<span class="inspector-thumb-value-box"><input id="cad-reflectionRotation" class="inspector-thumb-value-number" type="number" min="0" max="360" step="1"/><span class="pyramid-inspector-v1-unit">°</span></span>
</div>
</div>
</div>
<!-- Controlli per traslazione -->
<div ng-if="isometrieType == 'translation'" class="translation-controls">
	<h5>[[i18n.t('isometry.translation.options')]]</h5>
	<div class="form-group">
		<h3 class="translation-title" ng-class="{'axis-x': translationAxis == 'x', 'axis-y': translationAxis == 'y', 'axis-z': translationAxis == 'z'}">
			[[i18n.t('isometry.translation.direction')]]
		</h3>
		<div class="translation-radios">
			<div class="radio radio-x hover-sensible" data-axis="x">
				<label>
					<input class="cad-choice" type="radio" name="translation-axis" value="x" ng-click="selectTranslationAxis('x')" ng-checked="translationAxis == 'x'"/>
					[[i18n.t('isometry.rotation.axisX')]]
				</label>
			</div>
			<div class="radio radio-y hover-sensible" data-axis="y">
				<label>
					<input class="cad-choice" type="radio" name="translation-axis" value="y" ng-click="selectTranslationAxis('y')" ng-checked="translationAxis == 'y'"/>
					[[i18n.t('isometry.rotation.axisY')]]
				</label>
			</div>
			<div class="radio radio-z hover-sensible" data-axis="z">
				<label>
					<input class="cad-choice" type="radio" name="translation-axis" value="z" ng-click="selectTranslationAxis('z')" ng-checked="translationAxis == 'z'"/>
					[[i18n.t('isometry.rotation.axisZ')]]
				</label>
			</div>
		</div>
	</div>
	<div class="form-group">
		<label id="cad-translationStep-label" for="cad-translationStep" class="control-label">[[i18n.t('isometry.translation.spacing')]]</label>
		<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
			<input class="range-slider__range" type="range" aria-labelledby="cad-translationStep-label" ng-model="translationStep" ng-change="updateTranslation()" min="0.1" ng-attr-max="[[getMaxDistance()]]" step="0.1" string-to-number=""/>
			<span class="inspector-thumb-value-box"><input id="cad-translationStep" class="inspector-thumb-value-number" type="number" min="0.1" ng-attr-max="[[getMaxDistance()]]" step="0.1"/><span class="pyramid-inspector-v1-unit">mm</span></span>
		</div>
	</div>
	<div class="form-group">
		<label id="cad-translationCopies-label" for="cad-translationCopies" class="control-label">[[i18n.t('isometry.rotation.elements')]]</label>
		<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
			<input class="range-slider__range" type="range" aria-labelledby="cad-translationCopies-label" ng-model="translationCopies" ng-change="updateTranslation()" min="2" ng-attr-max="[[$parent.modelerSettings.maxIsometryCopies || 50]]" step="1" string-to-number=""/>
			<span class="inspector-thumb-value-box is-unitless"><input id="cad-translationCopies" class="inspector-thumb-value-number" type="number" min="2" ng-attr-max="[[$parent.modelerSettings.maxIsometryCopies || 50]]" step="1"/></span>
		</div>
	</div>
	<div class="form-group">
		<div class="checkbox">
			<label>
				<input class="cad-choice" type="checkbox" ng-model="translationBidirectional" ng-change="updateTranslation()"/>
				[[i18n.t('isometry.translation.bidirectional')]]
			</label>
		</div>
	</div>
	<div class="form-group" style="margin-top: 20px">
		<div class="checkbox">
			<label>
				<input class="cad-choice" type="checkbox" ng-model="mergeOnInsert" id="isometrie-merge-checkbox-translation"/>
				[[i18n.t('isometry.mergeOnInsert')]]
			</label>
		</div>
	</div>
	<h5 style="margin-top: 30px">[[i18n.t('isometry.singleSolidOptions')]]</h5>
	<div class="form-group">
		<label id="cad-elementSelfRotation-translation-label" for="cad-elementSelfRotation-translation" class="control-label">[[i18n.t('isometry.selfRotation')]]</label>
		<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
			<input class="range-slider__range" type="range" aria-labelledby="cad-elementSelfRotation-translation-label" ng-model="$parent.$parent.elementSelfRotation" ng-change="updateTranslation()" min="0" max="360" step="1" string-to-number=""/>
			<span class="inspector-thumb-value-box"><input id="cad-elementSelfRotation-translation" class="inspector-thumb-value-number" type="number" min="0" max="360" step="1"/><span class="pyramid-inspector-v1-unit">°</span></span>
		</div>
	</div>
</div>
<div class="preview-area">
<div class="panels-buttons">
<button class="btn btn-default tools-button home" data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="home" ng-click="goHome();" ng-attr-title="[[i18n.t('viewport.home')]]" type="button"><div class="home-icon-container"></div></button>
<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
<button class="btn btn-default tools-button background-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideBackground();" ng-mouseup="showBackground();" ng-mouseleave="showBackground();" ng-attr-title="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" type="button"><div class="background-icon-container"></div></button>
<button class="btn btn-default tools-button object-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideObject();" ng-mouseup="showObject();" ng-mouseleave="showObject();" ng-attr-title="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" type="button"><div class="object-icon-container"></div></button>
<button class="btn btn-default tools-button show-scene-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="showFullScene();" ng-mouseup="hideFullScene();" ng-mouseleave="hideFullScene();" ng-attr-title="[[i18n.t('geometryEditors.preview.showFullSceneHold')]]" type="button"><div class="show-scene-icon-container"></div></button>
</div>
<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
<button class="btn btn-default tools-button zoom-button zoom-in" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('+');" ng-attr-title="[[i18n.t('viewport.zoomIn')]]" type="button"><div class="zoom-icon-container"></div></button>
<button class="btn btn-default tools-button zoom-button zoom-out" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('-');" ng-attr-title="[[i18n.t('viewport.zoomOut')]]" type="button"><div class="zoom-icon-container"></div></button>
</div>
</div>
<div class="canvas"></div>
</div>
</div>
<div class="control-buttons">
<div class="pull-right">
<a class="btn btn-link" href="javascript:void(0);" ng-click="cancel()">[[i18n.t('overlay.cancel')]]</a>
<a class="btn btn-default btn-raised" href="javascript:void(0);" ng-click="ok()">[[i18n.t('geometryEditors.editor.insert')]]</a>
</div>
</div>
</div>
<div class="overlay-panel mesh-properties" id="split-panel" ng-controller="splitController">
<div class="content" ng-if=":mainBurp:showSplitPanelFlag">
<div class="side-controls">
<div class="split-controls">
<div class="form-group">
<label class="control-label">[[i18n.t('split.mode.label')]]</label>
<div class="split-type-dropdown">
<div class="dropdown-toggle" ng-click="toggleSplitDropdown($event)">
<span class="split-type-text" ng-bind="getSplitTypeLabel()"></span>
<i class="ti-angle-down pull-right"></i>
</div>
<div class="dropdown-menu" ng-show="splitDropdownOpen">
<div class="dropdown-item" ng-click="selectSplitType('plane', $event)">
[[i18n.t('split.mode.plane')]]
</div>
<div class="dropdown-item disabled" ng-attr-title="[[i18n.t('split.mode.inDevelopment')]]">
[[i18n.t('split.mode.solid')]]
</div>
<div class="dropdown-item disabled" ng-attr-title="[[i18n.t('split.mode.inDevelopment')]]">
[[i18n.t('split.mode.recompose')]]
</div>
</div>
</div>
</div>
<div ng-if="splitType == 'plane'" class="split-plane-controls">
<h5>[[i18n.t('split.displacement.title')]]</h5>
<div class="form-group">
<label id="cad-plane-offset-label" for="cad-plane-offset" class="control-label">[[i18n.t('split.displacement.normalHelp')]]</label>
<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
	<input class="range-slider__range" type="range" aria-labelledby="cad-plane-offset-label" ng-model="planeOffset.value" ng-change="updatePlane()" ng-attr-min="[[ -getPositionLimit() ]]" ng-attr-max="[[ getPositionLimit() ]]" step="0.001" string-to-number=""/>
	<span class="inspector-thumb-value-box"><input id="cad-plane-offset" class="inspector-thumb-value-number" type="number" ng-attr-min="[[ -getPositionLimit() ]]" ng-attr-max="[[ getPositionLimit() ]]" step="0.001"/><span class="pyramid-inspector-v1-unit">mm</span></span>
</div>
</div>

<h5>[[i18n.t('split.rotation.title')]]</h5>
<div class="split-rotation-row">
<div class="split-rotation-field" ng-repeat="axis in rotationAxes">
<label class="control-label" ng-bind="axis.label"></label>
<input class="form-control split-rotation-input cad-field" type="number" ng-model="planeRotation[axis.key]" ng-change="updatePlane()" min="-180" max="180" step="1" string-to-number=""/>
</div>
</div>

<h5>[[i18n.t('split.keep.title')]]</h5>
<div class="split-keep-options">
<div class="radio">
<label>
<input class="cad-choice" type="radio" name="split-keep-mode" ng-checked="keepMode == 'both'" ng-click="setKeepMode('both')"/>
[[i18n.t('split.keep.both')]]
</label>
</div>
<div class="radio">
<label>
<input class="cad-choice" type="radio" name="split-keep-mode" ng-checked="keepMode == 'a'" ng-click="setKeepMode('a')"/>
[[i18n.t('split.keep.partA')]]
</label>
</div>
<div class="radio">
<label>
<input class="cad-choice" type="radio" name="split-keep-mode" ng-checked="keepMode == 'b'" ng-click="setKeepMode('b')"/>
[[i18n.t('split.keep.partB')]]
</label>
</div>
</div>

<p class="split-hint split-status" ng-bind="statusMessage"></p>
</div>
</div>
</div>
<div class="preview-area">
<div class="panels-buttons">
<button class="btn btn-default tools-button home" data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="home" ng-click="goHome();" ng-attr-title="[[i18n.t('viewport.home')]]" type="button"><div class="home-icon-container"></div></button>
<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
<button class="btn btn-default tools-button background-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideBackground();" ng-mouseup="showBackground();" ng-mouseleave="showBackground();" ng-attr-title="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" type="button"><div class="background-icon-container"></div></button>
<button class="btn btn-default tools-button object-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideObject();" ng-mouseup="showObject();" ng-mouseleave="showObject();" ng-attr-title="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" type="button"><div class="object-icon-container"></div></button>
<button class="btn btn-default tools-button show-scene-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="showFullScene();" ng-mouseup="hideFullScene();" ng-mouseleave="hideFullScene();" ng-attr-title="[[i18n.t('geometryEditors.preview.showFullSceneHold')]]" type="button"><div class="show-scene-icon-container"></div></button>
</div>
<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
<button class="btn btn-default tools-button zoom-button zoom-in" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('+');" ng-attr-title="[[i18n.t('viewport.zoomIn')]]" type="button"><div class="zoom-icon-container"></div></button>
<button class="btn btn-default tools-button zoom-button zoom-out" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('-');" ng-attr-title="[[i18n.t('viewport.zoomOut')]]" type="button"><div class="zoom-icon-container"></div></button>
</div>
</div>
<div class="canvas"></div>
</div>
</div>
<div class="control-buttons">
<div class="pull-right">
<a class="btn btn-link" href="javascript:void(0);" ng-click="cancel()">[[i18n.t('overlay.cancel')]]</a>
<a class="btn btn-default btn-raised" href="javascript:void(0);" ng-class="{'disabled': !canConfirm()}" ng-click="ok()"><span ng-if="showPreviewLoader()" class="ti-reload split-loading-icon"></span><span ng-if="!showPreviewLoader()">[[i18n.t('split.action.confirm')]]</span></a>
</div>
</div>
</div>
<div class="overlay-panel" id="freehand-geometry-panel" ng-controller="freehandGeometryController">
<div ng-if=":mainBurp:showFreehandPanelFlag">
<div class="complex-description">
						<span data-sch-i18n-text="geometryEditors.freehand.instructions">[[i18n.t('geometryEditors.freehand.instructions')]]</span>
					</div>
<div class="content">
<div class="freehand-main-column">
<div class="tools">
<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
<button data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="eraser" ng-class=":freehandBurp:{'btn':true,'btn-default':true,'tools-button':true,'undo-canvas':true,'eraser':true,'disabled':pathPieces.length &lt;= 0}" data-sch-i18n-tooltip="toolbar.undo" ng-attr-title="[[i18n.t('toolbar.undo')]]" ng-attr-aria-label="[[i18n.t('toolbar.undo')]]" type="button"></button>
</div>
<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
<button data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="trash" ng-class=":freehandBurp:{'btn':true,'btn-default':true,'tools-button':true,'delete-canvas':true,'trash':true,'disabled':pathPieces.length &lt;= 0}" ng-click="trash()" data-sch-i18n-tooltip="geometryEditors.drawing.deleteAll" ng-attr-title="[[i18n.t('geometryEditors.drawing.deleteAll')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.drawing.deleteAll')]]" type="button"></button>
</div>
<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
<button class="btn btn-default tools-button zoom-button zoom-in-canvas" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomCanvas2D('+');" data-sch-i18n-tooltip="viewport.zoomIn" ng-attr-title="[[i18n.t('viewport.zoomIn')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomIn')]]" type="button"></button>
<button class="btn btn-default tools-button zoom-button zoom-out-canvas" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomCanvas2D('-');" data-sch-i18n-tooltip="viewport.zoomOut" ng-attr-title="[[i18n.t('viewport.zoomOut')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomOut')]]" type="button"></button>
</div>
</div>
<div class="draw-shape-area">
<div class="canvas"></div>
</div>
</div>
<div class="freehand-side-column">
			<div class="preview-area">
				<div class="panels-buttons">
					<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button home" data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="home" ng-click="goHome();" data-sch-i18n-tooltip="viewport.home" ng-attr-title="[[i18n.t('viewport.home')]]" ng-attr-aria-label="[[i18n.t('viewport.home')]]" type="button"><div class="home-icon-container"></div></button>
					</div>
					<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button background-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideBackground();" ng-mouseup="showBackground();" ng-mouseleave="showBackground();" data-sch-i18n-tooltip="geometryEditors.preview.hideBackgroundHold" ng-attr-title="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" type="button"><div class="background-icon-container"></div></button>
						<button class="btn btn-default tools-button object-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideObject();" ng-mouseup="showObject();" ng-mouseleave="showObject();" data-sch-i18n-tooltip="geometryEditors.preview.hideObjectHold" ng-attr-title="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" type="button"><div class="object-icon-container"></div></button>
						<button class="btn btn-default tools-button show-scene-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="showFullScene();" ng-mouseup="hideFullScene();" ng-mouseleave="hideFullScene();" data-sch-i18n-tooltip="geometryEditors.preview.showFullSceneHold" ng-attr-title="[[i18n.t('geometryEditors.preview.showFullSceneHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.showFullSceneHold')]]" type="button"><div class="show-scene-icon-container"></div></button>
					</div>
					<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button zoom-button zoom-in" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('+');" data-sch-i18n-tooltip="viewport.zoomIn" ng-attr-title="[[i18n.t('viewport.zoomIn')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomIn')]]" type="button"><div class="zoom-icon-container"></div></button>
						<button class="btn btn-default tools-button zoom-button zoom-out" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('-');" data-sch-i18n-tooltip="viewport.zoomOut" ng-attr-title="[[i18n.t('viewport.zoomOut')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomOut')]]" type="button"><div class="zoom-icon-container"></div></button>
					</div>
				</div>
				<div class="canvas"></div>
			</div>
<div class="freehand-settings">
<form class="form-horizontal col-sm-12 draw-properties">
<div class="form-group">
<label id="cad-freehand-drawSmoothness-label" for="cad-freehand-drawSmoothness" class="col-sm-2 control-label" data-sch-i18n-text="geometryEditors.settings.rounding">[[i18n.t('geometryEditors.settings.rounding')]]</label>
<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
	<input class="range-slider__range" max="1" min="0" ng-model="::params.drawSmoothness" step="0.01" type="range" aria-labelledby="cad-freehand-drawSmoothness-label" ng-change="preview()"/>
	<span class="inspector-thumb-value-box is-unitless"><input id="cad-freehand-drawSmoothness" class="inspector-thumb-value-number" max="1" min="0" step="0.01" type="number"/></span>
</div>
</div>
<div class="form-group">
<label id="cad-freehand-drawWidth-label" for="cad-freehand-drawWidth" class="col-sm-2 control-label" data-sch-i18n-text="geometryEditors.freehand.strokeThickness">[[i18n.t('geometryEditors.freehand.strokeThickness')]]</label>
<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
	<input class="range-slider__range" max="100" min="1" ng-model="::params.drawWidth" step="0.1" type="range" aria-labelledby="cad-freehand-drawWidth-label" ng-change="preview()"/>
	<span class="inspector-thumb-value-box"><input id="cad-freehand-drawWidth" class="inspector-thumb-value-number" max="100" min="1" step="0.1" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span>
</div>
</div>
<div class="form-group">
<label id="cad-freehand-drawHeight-label" for="cad-freehand-drawHeight" class="col-sm-2 control-label" data-sch-i18n-text="geometryEditors.freehand.strokeHeight">[[i18n.t('geometryEditors.freehand.strokeHeight')]]</label>
<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
	<input class="range-slider__range" max="100" min="1" ng-model="::params.drawHeight" step="0.1" type="range" aria-labelledby="cad-freehand-drawHeight-label" ng-change="preview()"/>
	<span class="inspector-thumb-value-box"><input id="cad-freehand-drawHeight" class="inspector-thumb-value-number" max="100" min="1" step="0.1" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span>
</div>
</div>
<div class="form-group">
<label class="col-sm-12 control-label">
<input class="cad-choice" type="checkbox" ng-model="params.enableJunctions" ng-change="preview()"/> <span data-sch-i18n-text="geometryEditors.freehand.enableAutomaticJunctions">[[i18n.t('geometryEditors.freehand.enableAutomaticJunctions')]]</span>
</label>
<p style="margin-top: 8px; margin-bottom: 0; color: #d9534f; font-size: 12px;">
<span data-sch-i18n-text="geometryEditors.freehand.experimentalWarning">[[i18n.t('geometryEditors.freehand.experimentalWarning')]]</span>
</p>
</div>
<div class="form-group" ng-show="params.enableJunctions">
<label id="cad-freehand-junctorWidth-label" for="cad-freehand-junctorWidth" class="col-sm-2 control-label" data-sch-i18n-text="geometryEditors.freehand.junctionThickness">[[i18n.t('geometryEditors.freehand.junctionThickness')]]</label>
<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
	<input class="range-slider__range" max="100" min="1" ng-model="::params.junctorWidth" step="0.1" type="range" aria-labelledby="cad-freehand-junctorWidth-label" ng-change="preview()"/>
	<span class="inspector-thumb-value-box"><input id="cad-freehand-junctorWidth" class="inspector-thumb-value-number" max="100" min="1" step="0.1" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span>
</div>
</div>
<div class="form-group" ng-show="params.enableJunctions">
<label id="cad-freehand-junctorHeight-label" for="cad-freehand-junctorHeight" class="col-sm-2 control-label" data-sch-i18n-text="geometryEditors.freehand.junctionHeight">[[i18n.t('geometryEditors.freehand.junctionHeight')]]</label>
<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
	<input class="range-slider__range" max="100" min="1" ng-model="::params.junctorHeight" step="0.1" type="range" aria-labelledby="cad-freehand-junctorHeight-label" ng-change="preview()"/>
	<span class="inspector-thumb-value-box"><input id="cad-freehand-junctorHeight" class="inspector-thumb-value-number" max="100" min="1" step="0.1" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span>
</div>
</div>
<div class="form-group" ng-if="!freehandEdit">
<label class="col-sm-12 control-label">
<input class="cad-choice" type="checkbox" ng-model="params.autoCenter" ng-change="preview()" style="margin-right: 8px; cursor: pointer;"/> <span data-sch-i18n-text="geometryEditors.settings.autoCenter">[[i18n.t('geometryEditors.settings.autoCenter')]]</span>
</label>
<p style="margin-top: 8px; margin-bottom: 0; color: #555; font-size: 12px;">
<span data-sch-i18n-text="geometryEditors.freehand.autoCenterHelp">[[i18n.t('geometryEditors.freehand.autoCenterHelp')]]</span>
</p>
</div>
</form>
<div class="clearfix"></div>
</div>
</div>
</div>
<div class="control-buttons">
<p class="text-danger" role="alert" ng-if="freehandEditError">[[i18n.t('geometryEditors.freehand.editError.' + freehandEditError)]]</p>
<div class="pull-right">
<a class="btn btn-link" href="javascript:void(0);" ng-click="cancel()" data-sch-i18n-text="overlay.cancel">[[i18n.t('overlay.cancel')]]</a>
<a href="javascript:void(0);" ng-class=":freehandBurp:{'btn':true,'btn-default':true,'btn-raised':true,'disabled':toInsertMesh == null}" ng-click="ok()" ng-if="meshToEdit == null" data-sch-i18n-text="geometryEditors.editor.insert">[[i18n.t('geometryEditors.editor.insert')]]</a>
<a href="javascript:void(0);" ng-class=":freehandBurp:{'btn':true,'btn-default':true,'btn-raised':true,'disabled':toInsertMesh == null}" ng-click="ok()" ng-if="meshToEdit != null && !freehandEdit" data-sch-i18n-text="geometryEditors.editor.edit">[[i18n.t('geometryEditors.editor.edit')]]</a>
<button type="button" class="btn btn-default btn-raised" ng-if="freehandEdit" ng-disabled="!freehandEdit.verified || !toInsertMesh" ng-click="ok()" data-freehand-confirm>[[i18n.t('geometryEditors.freehand.applyEdit')]]</button>
</div>
</div>
</div>
</div>
<?php require __DIR__ . '/includes/arch-workspace.php'; ?>
<?php require __DIR__ . '/includes/line-workspace.php'; ?>
<div class="overlay-panel" id="lathe-geometry-panel" ng-controller="latheGeometryController">
<div ng-if=":mainBurp:showLathePanelFlag">
<div class="complex-description">
					<span data-sch-i18n-text="geometryEditors.lathe.instructions">[[i18n.t('geometryEditors.lathe.instructions')]]</span><br/>
					<small style="color: #666;"><span data-sch-i18n-text="geometryEditors.lathe.outermostPathNote">[[i18n.t('geometryEditors.lathe.outermostPathNote')]]</span></small>
				</div>
<div class="content">
<div class="lathe-main-column">
<div class="tools">
<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
				<button data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="pen" ng-class=":latheBurp:{'btn':true,'btn-default':true,'tools-button':true,'pen':true,'activeOn':drawMode}" ng-click="toggleDrawMode()" data-sch-i18n-tooltip="geometryEditors.lathe.drawProfile" ng-attr-title="[[i18n.t('geometryEditors.lathe.drawProfile')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.lathe.drawProfile')]]" type="button"></button>
				<button data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="drag" ng-class=":latheBurp:{'btn':true,'btn-default':true,'tools-button':true,'drag':true,'activeOn':dragMode,'disabled':profilePoints.length &lt;= 0}" ng-click="toggleDragMode()" data-sch-i18n-tooltip="geometryEditors.lathe.dragProfile" ng-attr-title="[[i18n.t('geometryEditors.lathe.dragProfile')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.lathe.dragProfile')]]" type="button"></button>
</div>
			<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
				<button data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="eraser" ng-class=":latheBurp:{'btn':true,'btn-default':true,'tools-button':true,'undo-canvas':true,'eraser':true,'disabled':profilePoints.length &lt;= 0}" ng-click="erasePath()" data-sch-i18n-tooltip="geometryEditors.drawing.undoLastPoint" ng-attr-title="[[i18n.t('geometryEditors.drawing.undoLastPoint')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.drawing.undoLastPoint')]]" type="button"></button>
			</div>
			<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
				<button data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="trash" ng-class=":latheBurp:{'btn':true,'btn-default':true,'tools-button':true,'delete-canvas':true,'trash':true,'disabled':profilePoints.length &lt;= 0}" ng-click="trash()" data-sch-i18n-tooltip="geometryEditors.drawing.deleteAll" ng-attr-title="[[i18n.t('geometryEditors.drawing.deleteAll')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.drawing.deleteAll')]]" type="button"></button>
			</div>
			<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
				<button class="btn btn-default tools-button zoom-button zoom-in-canvas" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomCanvas2D('+');" data-sch-i18n-tooltip="viewport.zoomIn" ng-attr-title="[[i18n.t('viewport.zoomIn')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomIn')]]" type="button"></button>
				<button class="btn btn-default tools-button zoom-button zoom-out-canvas" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomCanvas2D('-');" data-sch-i18n-tooltip="viewport.zoomOut" ng-attr-title="[[i18n.t('viewport.zoomOut')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomOut')]]" type="button"></button>
			</div>
		</div>
<div class="draw-shape-area">
<div class="canvas"></div>
</div>
</div>
<div class="lathe-side-column">
			<div class="preview-area">
				<div class="panels-buttons">
					<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button home" data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="home" ng-click="goHome();" data-sch-i18n-tooltip="viewport.home" ng-attr-title="[[i18n.t('viewport.home')]]" ng-attr-aria-label="[[i18n.t('viewport.home')]]" type="button"><div class="home-icon-container"></div></button>
					</div>
					<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button background-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideBackground();" ng-mouseup="showBackground();" ng-mouseleave="showBackground();" data-sch-i18n-tooltip="geometryEditors.preview.hideBackgroundHold" ng-attr-title="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" type="button"><div class="background-icon-container"></div></button>
						<button class="btn btn-default tools-button object-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideObject();" ng-mouseup="showObject();" ng-mouseleave="showObject();" data-sch-i18n-tooltip="geometryEditors.preview.hideObjectHold" ng-attr-title="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" type="button"><div class="object-icon-container"></div></button>
						<button class="btn btn-default tools-button show-scene-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="showFullScene();" ng-mouseup="hideFullScene();" ng-mouseleave="hideFullScene();" data-sch-i18n-tooltip="geometryEditors.preview.showFullSceneHold" ng-attr-title="[[i18n.t('geometryEditors.preview.showFullSceneHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.showFullSceneHold')]]" type="button"><div class="show-scene-icon-container"></div></button>
					</div>
					<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button zoom-button zoom-in" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('+');" data-sch-i18n-tooltip="viewport.zoomIn" ng-attr-title="[[i18n.t('viewport.zoomIn')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomIn')]]" type="button"><div class="zoom-icon-container"></div></button>
						<button class="btn btn-default tools-button zoom-button zoom-out" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('-');" data-sch-i18n-tooltip="viewport.zoomOut" ng-attr-title="[[i18n.t('viewport.zoomOut')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomOut')]]" type="button"><div class="zoom-icon-container"></div></button>
					</div>
				</div>
				<div class="canvas"></div>
			</div>
<div class="lathe-settings">
<form class="form-horizontal col-sm-12 draw-properties">
<div class="form-group">
<label id="cad-lathe-drawSmoothness-label" for="cad-lathe-drawSmoothness" class="col-sm-2 control-label" data-sch-i18n-text="geometryEditors.settings.rounding">[[i18n.t('geometryEditors.settings.rounding')]]</label>
<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
	<input class="range-slider__range" max="1" min="0" ng-model="::params.drawSmoothness" step="0.01" type="range" aria-labelledby="cad-lathe-drawSmoothness-label" ng-change="preview()"/>
	<span class="inspector-thumb-value-box is-unitless"><input id="cad-lathe-drawSmoothness" class="inspector-thumb-value-number" max="1" min="0" step="0.01" type="number"/></span>
</div>
</div>
<div class="form-group">
<label id="cad-lathe-segments-label" for="cad-lathe-segments" class="col-sm-2 control-label" data-sch-i18n-text="geometryEditors.lathe.rotationSegments">[[i18n.t('geometryEditors.lathe.rotationSegments')]]</label>
<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
	<input class="range-slider__range" id="range-input-segmentsLathe" max="100" min="3" ng-model="params.segments" step="1" type="range" aria-labelledby="cad-lathe-segments-label" ng-change="preview()"/>
	<span class="inspector-thumb-value-box is-unitless"><input id="cad-lathe-segments" class="inspector-thumb-value-number" max="100" min="3" step="1" type="number"/></span>
</div>
</div>
<div class="form-group">
<label id="cad-lathe-wallThickness-label" for="cad-lathe-wallThickness" class="col-sm-2 control-label" ng-class="{'text-muted': params.solidFill}" ng-style="params.solidFill && {'opacity': '0.5', 'cursor': 'not-allowed'}" data-sch-i18n-text="geometryEditors.lathe.wallThickness">[[i18n.t('geometryEditors.lathe.wallThickness')]]</label>
<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
	<input class="range-slider__range" id="range-input-wallThickness" max="50" min="1" ng-model="params.wallThickness" step="0.1" type="range" aria-labelledby="cad-lathe-wallThickness-label" ng-change="preview()" ng-disabled="params.solidFill"/>
	<span class="inspector-thumb-value-box"><input id="cad-lathe-wallThickness" class="inspector-thumb-value-number" max="50" min="1" step="0.1" type="number" ng-disabled="params.solidFill"/><span class="pyramid-inspector-v1-unit">mm</span></span>
</div>
</div>
<div class="form-group" style="margin-top: 15px;">
<label class="col-sm-12 control-label">
<input class="cad-choice" type="checkbox" ng-model="params.solidFill" ng-change="onSolidFillChange()"/> <span data-sch-i18n-text="geometryEditors.lathe.solidFill">[[i18n.t('geometryEditors.lathe.solidFill')]]</span>
</label>
</div>
<div class="form-group" ng-if="!latheEdit">
<label class="col-sm-12 control-label">
<input class="cad-choice" type="checkbox" ng-model="params.autoCenter" ng-change="preview()" style="margin-right: 8px; cursor: pointer;"/> <span data-sch-i18n-text="geometryEditors.settings.autoCenter">[[i18n.t('geometryEditors.settings.autoCenter')]]</span>
</label>
<p style="margin-top: 8px; margin-bottom: 0; color: #555; font-size: 12px;">
<span data-sch-i18n-text="geometryEditors.freehand.autoCenterHelp">[[i18n.t('geometryEditors.freehand.autoCenterHelp')]]</span>
</p>
</div>
</form>
<div class="clearfix"></div>
</div>
</div>
</div>
<div class="control-buttons">
<p class="text-danger" role="alert" ng-if="latheEditError">[[i18n.t('geometryEditors.lathe.editError.' + latheEditError)]]</p>
<div class="pull-right">
<a class="btn btn-link" href="javascript:void(0);" ng-click="cancel()" data-sch-i18n-text="overlay.cancel">[[i18n.t('overlay.cancel')]]</a>
<a href="javascript:void(0);" ng-class="{'btn':true,'btn-default':true,'btn-raised':true,'disabled':!canInsert()}" ng-click="ok()" ng-if="meshToEdit == null" data-sch-i18n-text="geometryEditors.editor.insert">[[i18n.t('geometryEditors.editor.insert')]]</a>
<a href="javascript:void(0);" ng-class="{'btn':true,'btn-default':true,'btn-raised':true,'disabled':!canInsert()}" ng-click="ok()" ng-if="meshToEdit != null && !latheEdit" data-sch-i18n-text="geometryEditors.editor.edit">[[i18n.t('geometryEditors.editor.edit')]]</a>
<button type="button" class="btn btn-default btn-raised" ng-if="latheEdit" ng-disabled="!canInsert()" ng-click="ok()" data-lathe-confirm>[[i18n.t('geometryEditors.lathe.applyEdit')]]</button>
</div>
</div>
</div>
</div>
<div class="overlay-panel" id="spline-geometry-panel" ng-controller="splineGeometryController">
<div ng-if=":mainBurp:showSplinePanelFlag">
<div class="complex-description">
				<span data-sch-i18n-text="geometryEditors.spline.instructions">[[i18n.t('geometryEditors.spline.instructions')]]</span>
			</div>
<div class="content">
<div class="spline-main-column">
<div class="tools">
<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
					<button data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="pen" ng-class=":splineBurp:{'btn':true,'btn-default':true,'tools-button':true,'pen':true,'activeOn':drawMode}" ng-click="toggleDrawMode()" data-sch-i18n-tooltip="geometryEditors.spline.insertPoints" ng-attr-title="[[i18n.t('geometryEditors.spline.insertPoints')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.spline.insertPoints')]]" type="button"></button>
					<button data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="select" ng-class=":splineBurp:{'btn':true,'btn-default':true,'tools-button':true,'select':true,'activeOn':selectMode,'disabled':vertices.length &lt;= 0}" ng-click="toggleSelectMode()" data-sch-i18n-tooltip="geometryEditors.spline.selectPoint" ng-attr-title="[[i18n.t('geometryEditors.spline.selectPoint')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.spline.selectPoint')]]" type="button"></button>
					<button data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="rubber" ng-class=":splineBurp:{'btn':true,'btn-default':true,'tools-button':true,'rubber':true,'activeOn':eraserMode,'disabled':vertices.length &lt;= 0}" ng-click="toggleEraserMode()" data-sch-i18n-tooltip="geometryEditors.spline.erasePoint" ng-attr-title="[[i18n.t('geometryEditors.spline.erasePoint')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.spline.erasePoint')]]" type="button"></button>
</div>
				<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
					<button data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="eraser" ng-class=":splineBurp:{'btn':true,'btn-default':true,'tools-button':true,'undo-canvas':true,'eraser':true,'disabled':vertices.length &lt;= 0}" ng-click="erase()" data-sch-i18n-tooltip="geometryEditors.drawing.undoLastPoint" ng-attr-title="[[i18n.t('geometryEditors.drawing.undoLastPoint')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.drawing.undoLastPoint')]]" type="button"></button>
				</div>
				<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
					<button data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="trash" ng-class=":splineBurp:{'btn':true,'btn-default':true,'tools-button':true,'delete-canvas':true,'trash':true,'disabled':vertices.length &lt;= 0}" ng-click="trash()" data-sch-i18n-tooltip="geometryEditors.drawing.deleteAll" ng-attr-title="[[i18n.t('geometryEditors.drawing.deleteAll')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.drawing.deleteAll')]]" type="button"></button>
				</div>
				<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
					<button class="btn btn-default tools-button zoom-button zoom-in-canvas" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomCanvas2D('+');" data-sch-i18n-tooltip="viewport.zoomIn" ng-attr-title="[[i18n.t('viewport.zoomIn')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomIn')]]" type="button"></button>
					<button class="btn btn-default tools-button zoom-button zoom-out-canvas" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomCanvas2D('-');" data-sch-i18n-tooltip="viewport.zoomOut" ng-attr-title="[[i18n.t('viewport.zoomOut')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomOut')]]" type="button"></button>
				</div>
</div>
<div class="draw-shape-area">
<div class="canvas"></div>
</div>
</div>
<div class="spline-side-column">
			<div class="preview-area">
				<div class="panels-buttons">
					<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button home" data-animation="false" data-placement="right" data-toggle="tooltip" data-tool="home" ng-click="goHome();" data-sch-i18n-tooltip="viewport.home" ng-attr-title="[[i18n.t('viewport.home')]]" ng-attr-aria-label="[[i18n.t('viewport.home')]]" type="button"><div class="home-icon-container"></div></button>
					</div>
					<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button background-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideBackground();" ng-mouseup="showBackground();" ng-mouseleave="showBackground();" data-sch-i18n-tooltip="geometryEditors.preview.hideBackgroundHold" ng-attr-title="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.hideBackgroundHold')]]" type="button"><div class="background-icon-container"></div></button>
						<button class="btn btn-default tools-button object-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="hideObject();" ng-mouseup="showObject();" ng-mouseleave="showObject();" data-sch-i18n-tooltip="geometryEditors.preview.hideObjectHold" ng-attr-title="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.hideObjectHold')]]" type="button"><div class="object-icon-container"></div></button>
						<button class="btn btn-default tools-button show-scene-toggle" data-animation="false" data-placement="right" data-toggle="tooltip" ng-mousedown="showFullScene();" ng-mouseup="hideFullScene();" ng-mouseleave="hideFullScene();" data-sch-i18n-tooltip="geometryEditors.preview.showFullSceneHold" ng-attr-title="[[i18n.t('geometryEditors.preview.showFullSceneHold')]]" ng-attr-aria-label="[[i18n.t('geometryEditors.preview.showFullSceneHold')]]" type="button"><div class="show-scene-icon-container"></div></button>
					</div>
					<div ng-attr-aria-label="[[i18n.t('geometryEditors.preview.verticalGroupAria')]]" class="btn-group-vertical" role="group">
						<button class="btn btn-default tools-button zoom-button zoom-in" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('+');" data-sch-i18n-tooltip="viewport.zoomIn" ng-attr-title="[[i18n.t('viewport.zoomIn')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomIn')]]" type="button"><div class="zoom-icon-container"></div></button>
						<button class="btn btn-default tools-button zoom-button zoom-out" data-animation="false" data-placement="right" data-toggle="tooltip" ng-click="zoomGrid('-');" data-sch-i18n-tooltip="viewport.zoomOut" ng-attr-title="[[i18n.t('viewport.zoomOut')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomOut')]]" type="button"><div class="zoom-icon-container"></div></button>
					</div>
				</div>
				<div class="canvas"></div>
			</div>
<div class="spline-settings">
<form class="form-horizontal col-sm-12 draw-properties">
<div class="form-group">
<label id="cad-spline-extrudeLength-label" for="cad-spline-extrudeLength" class="col-sm-2 control-label" data-sch-i18n-text="geometryEditors.spline.extrusionLength">[[i18n.t('geometryEditors.spline.extrusionLength')]]</label>
<div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
	<input class="range-slider__range" max="200" min="1" ng-model="::params.extrudeLength" step="0.1" type="range" aria-labelledby="cad-spline-extrudeLength-label" ng-change="preview()"/>
	<span class="inspector-thumb-value-box"><input id="cad-spline-extrudeLength" class="inspector-thumb-value-number" max="200" min="1" step="0.1" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span>
</div>
</div>
<div class="form-group" ng-if="meshToEdit == null">
<label class="col-sm-12 control-label">
<input class="cad-choice" type="checkbox" ng-model="params.autoCenter" ng-change="preview()" style="margin-right: 8px; cursor: pointer;"/>
<span data-sch-i18n-text="geometryEditors.settings.autoCenter">[[i18n.t('geometryEditors.settings.autoCenter')]]</span>
</label>
<p style="margin-top: 8px; margin-bottom: 0; color: #666; font-size: 12px;">
<span data-sch-i18n-text="geometryEditors.freehand.autoCenterHelp">[[i18n.t('geometryEditors.freehand.autoCenterHelp')]]</span>
</p>
</div>
<div class="form-group">
<label class="col-sm-12 control-label">
<input class="cad-choice" type="checkbox" ng-model="closedPath" disabled style="cursor: default;"/> <span data-sch-i18n-text="geometryEditors.spline.closedPath">[[i18n.t('geometryEditors.spline.closedPath')]]</span>
</label>
</div>
</form>
<div class="clearfix"></div>
</div>
</div>
</div>
<div class="control-buttons">
<p class="text-danger" role="alert" ng-if="editError">[[i18n.t('geometryEditors.spline.editError.' + editError)]]</p>
<div class="pull-right">
<a class="btn btn-link" href="javascript:void(0);" ng-click="cancel()" data-sch-i18n-text="overlay.cancel">[[i18n.t('overlay.cancel')]]</a>
<a href="javascript:void(0);" ng-class="{'btn':true,'btn-default':true,'btn-raised':true,'disabled':!canInsert()}" ng-click="ok()" ng-if="meshToEdit == null" data-sch-i18n-text="geometryEditors.editor.insert">[[i18n.t('geometryEditors.editor.insert')]]</a>
<button type="button" class="btn btn-default btn-raised" ng-disabled="!canInsert()" ng-click="ok()" ng-if="meshToEdit != null" data-sch-i18n-text="geometryEditors.spline.applyEdit">[[i18n.t('geometryEditors.spline.applyEdit')]]</button>
</div>
</div>
</div>
</div>
<div class="overlay-panel project-journal-panel" id="project-journal-panel" aria-hidden="[[journalReaderOpen ? 'true' : 'false']]">
<div class="project-journal-shell" ng-if="showProjectJournalFlag">
	<header class="project-journal-header">
		<div><h2 data-sch-i18n-text="journal.panel.title">[[i18n.t('journal.panel.title')]]</h2><p data-sch-i18n-text="journal.panel.subtitle">[[i18n.t('journal.panel.subtitle')]]</p></div>
		<div class="project-journal-header-actions">
			<button id="journal-print-open" type="button" class="btn btn-default journal-print-open" ng-click="openJournalPrintOptions()" data-sch-i18n-text="journal.panel.printPdf"><i class="ti-printer" aria-hidden="true"></i> [[i18n.t('journal.panel.printPdf')]]</button>
			<button id="journal-reader-open" type="button" class="btn btn-default journal-reader-open" ng-click="openJournalReader()" ng-disabled="!journalReaderCanOpen()" aria-describedby="journal-reader-open-help" data-sch-i18n-text="journal.panel.readPresent"><i class="ti-book" aria-hidden="true"></i> [[i18n.t('journal.panel.readPresent')]]</button>
			<span id="journal-reader-open-help" class="sr-only"><span ng-if="projectJournalEntries.length" data-sch-i18n-text="journal.reader.openAvailableHelp">[[i18n.t('journal.reader.openAvailableHelp')]]</span><span ng-if="!projectJournalEntries.length" data-sch-i18n-text="journal.reader.openUnavailableHelp">[[i18n.t('journal.reader.openUnavailableHelp')]]</span></span>
			<button type="button" class="close" ng-click="closeProjectJournal()" ng-attr-aria-label="[[i18n.t('common.close')]]"><span aria-hidden="true">&times;</span></button>
		</div>
	</header>
	<div class="project-journal-body">
		<button id="journal-composer-toggle" class="project-journal-composer-toggle" type="button" ng-if="!journalComposerExpanded && projectJournalEntries.length > 0" ng-click="expandJournalComposer()" aria-expanded="false" aria-controls="journal-composer-content">
			<span ng-if="!journalHasMeaningfulDraft()" data-sch-i18n-text="journal.composer.newEntryButton">[[i18n.t('journal.composer.newEntryButton')]]</span>
			<span class="journal-composer-draft-summary" ng-if="journalHasMeaningfulDraft()"><strong data-sch-i18n-text="journal.composer.draftInProgress">[[i18n.t('journal.composer.draftInProgress')]]</strong><span data-sch-i18n-text="journal.composer.continueWriting">[[i18n.t('journal.composer.continueWriting')]]</span></span>
		</button>
		<section class="project-journal-composer" ng-attr-aria-label="[[journalHandoffContext ? (journalHandoffContext.titleKey ? i18n.t(journalHandoffContext.titleKey) : journalHandoffContext.title) : (journalEditingEntryId ? i18n.t('journal.composer.heading.edit') : i18n.t('journal.composer.ariaNew'))]]" ng-if="journalComposerExpanded">
			<header class="journal-composer-header">
				<div>
					<h2><span ng-if="journalHandoffContext">[[journalHandoffContext.titleKey ? i18n.t(journalHandoffContext.titleKey) : journalHandoffContext.title]]</span><span ng-if="!journalHandoffContext && journalEditingEntryId" data-sch-i18n-text="journal.composer.heading.edit">[[i18n.t('journal.composer.heading.edit')]]</span><span ng-if="!journalHandoffContext && !journalEditingEntryId" data-sch-i18n-text="journal.composer.heading.new">[[i18n.t('journal.composer.heading.new')]]</span></h2>
					<p class="journal-handoff-context" ng-if="journalHandoffContext">[[journalHandoffContext.descriptionKey ? i18n.t(journalHandoffContext.descriptionKey) : journalHandoffContext.description]]</p>
				</div>
				<button class="btn btn-link journal-composer-collapse" type="button" ng-if="projectJournalEntries.length > 0" ng-click="collapseJournalComposer()" ng-disabled="!journalComposerCanCollapse()" aria-expanded="true" aria-controls="journal-composer-content" data-sch-i18n-text="journal.composer.collapse">[[i18n.t('journal.composer.collapse')]]</button>
			</header>
			<div id="journal-composer-content">
			<div class="journal-writing-section">
				<label class="sr-only" for="journal-entry-text" data-sch-i18n-text="journal.composer.entryLabel">[[i18n.t('journal.composer.entryLabel')]]</label>
				<textarea id="journal-entry-text" class="form-control journal-editor" rows="8" ng-model="journalDraft.text" ng-attr-placeholder="[[journalHandoffContext ? (journalHandoffContext.placeholderKey ? i18n.t(journalHandoffContext.placeholderKey) : journalHandoffContext.placeholder) : i18n.t('journal.composer.placeholder')]]"></textarea>
			</div>
			<div class="journal-field journal-authors-section">
				<label for="journal-author-input" data-sch-i18n-text="journal.authors.label">[[i18n.t('journal.authors.label')]]</label>
				<div class="journal-chips"><span class="journal-chip" ng-repeat="author in journalDraft.authors track by $index">[[author]] <button type="button" ng-click="removeJournalAuthor($index)" ng-attr-aria-label="[[i18n.t('journal.authors.removeAria')]]">&times;</button></span></div>
				<div class="journal-author-controls"><input id="journal-author-input" class="form-control" ng-model="journalDraft.authorInput" ng-keydown="journalAuthorKeydown($event)" ng-attr-placeholder="[[i18n.t('journal.authors.inputPlaceholder')]]"><button class="btn btn-default" type="button" ng-click="addJournalAuthor()" data-sch-i18n-text="journal.authors.add">[[i18n.t('journal.authors.add')]]</button></div>
				<p class="journal-error" ng-if="journalErrorKeys.authors || journalErrors.authors">[[journalErrorKeys.authors ? i18n.t(journalErrorKeys.authors) : journalErrors.authors]]</p>
			</div>
			<div class="journal-attachments" ng-attr-aria-label="[[i18n.t('journal.attachments.aria')]]">
				<section class="journal-attachment journal-image-tool" aria-labelledby="journal-image-heading">
					<h3 id="journal-image-heading" data-sch-i18n-text="journal.image.title">[[i18n.t('journal.image.title')]]</h3>
					<input id="journal-image-input" type="file" accept="image/*" style="display:none" ng-disabled="journalImageState == 'processing' || journalCaptureState == 'aiming' || journalCaptureState == 'capturing'" onchange="angular.element(this).scope().handleJournalImage(this)">
					<div class="journal-image-actions" ng-if="!journalDraft.image">
						<button class="btn btn-default journal-media-action" type="button" ng-disabled="journalImageState == 'processing' || journalCaptureState == 'aiming' || journalCaptureState == 'capturing'" onclick="document.getElementById('journal-image-input').click()" data-sch-i18n-text="journal.image.upload"><i class="ti-image"></i> [[i18n.t('journal.image.upload')]]</button>
						<button class="btn btn-default journal-media-action" type="button" ng-disabled="journalCaptureUnavailable()" ng-click="beginJournalViewportCapture()" data-sch-i18n-text="journal.image.capture"><i class="ti-camera"></i> [[i18n.t('journal.image.capture')]]</button>
					</div>
					<span class="journal-media-status" ng-if="journalImageState == 'processing'" data-sch-i18n-text="journal.image.optimizing">[[i18n.t('journal.image.optimizing')]]</span>
					<div class="journal-image-ready" ng-if="journalDraft.image"><img class="journal-image-preview" ng-src="[[journalDraft.image.dataUrl]]" ng-attr-alt="[[i18n.t('journal.image.previewAlt')]]"><div class="journal-image-actions"><button class="btn btn-default btn-sm journal-media-action" type="button" ng-disabled="journalImageState == 'processing' || journalCaptureState == 'aiming' || journalCaptureState == 'capturing'" onclick="document.getElementById('journal-image-input').click()" data-sch-i18n-text="journal.image.replace">[[i18n.t('journal.image.replace')]]</button><button class="btn btn-default btn-sm journal-media-action" type="button" ng-disabled="journalCaptureUnavailable()" ng-click="beginJournalViewportCapture()" data-sch-i18n-text="journal.image.captureNew">[[i18n.t('journal.image.captureNew')]]</button><button class="btn btn-link btn-sm journal-media-remove" type="button" ng-disabled="journalImageState == 'processing' || journalCaptureState == 'aiming' || journalCaptureState == 'capturing'" ng-click="removeJournalImage()" data-sch-i18n-text="journal.image.remove">[[i18n.t('journal.image.remove')]]</button></div></div>
					<p class="journal-error" ng-if="journalErrorKeys.image || journalErrors.image">[[journalErrorKeys.image ? i18n.t(journalErrorKeys.image) : journalErrors.image]]</p>
					<p class="journal-error" ng-if="journalCaptureErrorKey || journalCaptureError">[[journalCaptureErrorKey ? i18n.t(journalCaptureErrorKey) : journalCaptureError]]</p>
				</section>
				<section class="journal-attachment journal-audio-tool" aria-labelledby="journal-audio-heading">
					<h3 id="journal-audio-heading" data-sch-i18n-text="journal.audio.title">[[i18n.t('journal.audio.title')]]</h3>
					<button class="btn btn-default journal-media-action" type="button" ng-if="(journalAudioState == 'idle' || journalAudioState == 'error') && !journalDraft.audio" ng-click="startJournalRecording()" data-sch-i18n-text="journal.audio.record"><i class="ti-microphone"></i> [[i18n.t('journal.audio.record')]]</button>
					<span class="journal-media-status" ng-if="journalAudioState == 'requesting'" data-sch-i18n-text="journal.audio.requesting">[[i18n.t('journal.audio.requesting')]]</span>
					<div class="journal-audio-recording" ng-if="journalAudioState == 'recording'"><span class="journal-recording-status"><span class="journal-recording-dot" aria-hidden="true">●</span> <span data-sch-i18n-text="journal.audio.recording">[[i18n.t('journal.audio.recording')]]</span></span><span class="journal-recording-timer">[[formatJournalDuration(journalRecordingSeconds)]]</span><button class="btn btn-default journal-media-action" type="button" ng-click="stopJournalRecording()" data-sch-i18n-text="journal.audio.stop"><i class="ti-control-stop"></i> [[i18n.t('journal.audio.stop')]]</button></div>
					<span class="journal-media-status" ng-if="journalAudioState == 'processing'" data-sch-i18n-text="journal.audio.preparing">[[i18n.t('journal.audio.preparing')]]</span>
					<div class="journal-audio-ready" ng-if="journalDraft.audio"><audio controls ng-src="[[journalAudioUrl(journalDraft.audio.dataUrl)]]"></audio><div class="journal-audio-meta"><span class="journal-audio-duration">[[formatJournalDuration(journalDraft.audio.durationSeconds)]]</span><button class="btn btn-link btn-sm journal-media-remove journal-audio-remove" type="button" ng-click="removeJournalAudio()" data-sch-i18n-text="journal.audio.remove">[[i18n.t('journal.audio.remove')]]</button></div></div>
					<p class="journal-error" ng-if="journalErrorKeys.audio || journalErrors.audio">[[journalErrorKeys.audio ? i18n.t(journalErrorKeys.audio) : journalErrors.audio]]</p>
				</section>
			</div>
			<footer class="project-journal-footer">
				<div class="journal-composer-feedback">
					<label class="journal-snapshot-option" ng-if="journalRecoverableCopiesEnabled && !journalEditingEntryId"><input type="checkbox" ng-model="journalDraft.attachSpj"> <span data-sch-i18n-text="journal.snapshot.attach">[[i18n.t('journal.snapshot.attach')]]</span><small data-sch-i18n-text="journal.snapshot.help">[[i18n.t('journal.snapshot.help')]]</small></label>
					<p class="journal-error" ng-if="journalErrorKeys.content || journalErrors.content">[[journalErrorKeys.content ? i18n.t(journalErrorKeys.content) : journalErrors.content]]</p>
					<p class="journal-error" ng-if="journalErrorKeys.snapshot || journalErrors.snapshot">[[journalErrorKeys.snapshot ? i18n.t(journalErrorKeys.snapshot) : journalErrors.snapshot]]</p>
					<p class="journal-error" ng-if="journalErrors.storage">[[journalErrors.storage]]</p>
					<p class="journal-error" ng-if="journalErrorKeys.general || journalErrors.general">[[journalErrorKeys.general ? i18n.t(journalErrorKeys.general) : journalErrors.general]]</p>
				</div>
				<div class="project-journal-actions"><button class="btn btn-link journal-handoff-cancel" ng-if="journalHandoffContext" ng-disabled="!journalComposerCanCollapse()" type="button" ng-click="cancelJournalHandoff()" data-sch-i18n-text="journal.action.cancelHandoff">[[i18n.t('journal.action.cancelHandoff')]]</button><button class="btn btn-link journal-edit-cancel" ng-if="journalEditingEntryId" ng-disabled="!journalComposerCanCollapse()" type="button" ng-click="cancelJournalEntryEdit()" data-sch-i18n-text="journal.action.cancelEdit">[[i18n.t('journal.action.cancelEdit')]]</button><button class="btn btn-default btn-raised" ng-disabled="journalSaving || journalImageState == 'processing' || journalAudioState == 'requesting' || journalAudioState == 'recording' || journalAudioState == 'processing' || journalCaptureState == 'aiming' || journalCaptureState == 'capturing'" type="button" ng-click="saveJournalEntry()"><span ng-if="journalSaving" data-sch-i18n-text="journal.action.saving">[[i18n.t('journal.action.saving')]]</span><span ng-if="!journalSaving && journalEditingEntryId" data-sch-i18n-text="journal.action.saveEdit">[[i18n.t('journal.action.saveEdit')]]</span><span ng-if="!journalSaving && !journalEditingEntryId" data-sch-i18n-text="journal.action.saveEntry">[[i18n.t('journal.action.saveEntry')]]</span></button></div>
			</footer>
			</div>
		</section>
		<section class="project-journal-timeline" ng-attr-aria-label="[[i18n.t('journal.timeline.aria')]]">
			<div class="journal-empty" ng-if="projectJournalEntries.length === 0"><p data-sch-i18n-text="journal.timeline.emptyTitle">[[i18n.t('journal.timeline.emptyTitle')]]</p><span data-sch-i18n-text="journal.timeline.emptyHelp">[[i18n.t('journal.timeline.emptyHelp')]]</span></div>
			<article class="journal-entry" id="journal-entry-[[entry.id]]" tabindex="-1" ng-repeat="entry in projectJournalEntries track by entry.id">
				<header class="journal-entry-header"><time>[[formatJournalDate(entry.createdAt)]]</time><h3>[[entry.authors.join(', ')]]</h3></header>
				<p class="journal-entry-text" ng-if="entry.text">[[entry.text]]</p><img class="journal-entry-image" ng-if="entry.image" ng-src="[[entry.image.dataUrl]]" ng-attr-alt="[[i18n.t('journal.entry.imageAlt')]]">
				<div class="journal-entry-audio" ng-if="entry.audio"><audio controls ng-src="[[journalAudioUrl(entry.audio.dataUrl)]]"></audio><span>[[formatJournalDuration(entry.audio.durationSeconds)]]</span></div>
				<button class="btn btn-link journal-entry-snapshot" type="button" ng-if="entry.spjSnapshot" ng-click="downloadJournalSnapshot(entry)" data-sch-i18n-text="journal.entry.snapshotAvailable"><i class="ti-download"></i> [[i18n.t('journal.entry.snapshotAvailable')]]</button>
				<div class="journal-entry-management" ng-if="journalCanMutateEntry(entry)">
					<button class="btn btn-link" type="button" ng-click="beginJournalEntryEdit(entry)" data-sch-i18n-text="journal.entry.edit">[[i18n.t('journal.entry.edit')]]</button>
					<button class="btn btn-link journal-entry-delete" type="button" ng-click="requestJournalEntryDelete(entry)" data-sch-i18n-text="journal.entry.delete">[[i18n.t('journal.entry.delete')]]</button>
				</div>
			</article>
		</section>
	</div>
</div>
</div>
<script id="journalDeleteEntryModal.html" type="text/ng-template">
	<div class="modal-header">
		<h4 class="modal-title" data-sch-i18n-text="journal.delete.title">[[i18n.t('journal.delete.title')]]</h4>
	</div>
	<div class="modal-body">
		<p data-sch-i18n-text="journal.delete.body">[[i18n.t('journal.delete.body')]]</p>
	</div>
	<div class="modal-footer">
		<button class="btn btn-default" type="button" ng-click="cancel()" data-sch-i18n-text="journal.delete.cancel">[[i18n.t('journal.delete.cancel')]]</button>
		<button class="btn btn-danger btn-raised" type="button" ng-click="confirm()" data-sch-i18n-text="journal.delete.confirm">[[i18n.t('journal.delete.confirm')]]</button>
	</div>
</script>
<script id="journalPrintOptionsModal.html" type="text/ng-template">
	<div class="modal-header">
		<h4 id="journal-print-options-title" class="modal-title" data-sch-i18n-text="journal.printOptions.title">[[i18n.t('journal.printOptions.title')]]</h4>
	</div>
	<div class="modal-body journal-print-options" aria-labelledby="journal-print-options-title">
		<section aria-labelledby="journal-print-project-heading">
			<h5 id="journal-print-project-heading" data-sch-i18n-text="journal.printOptions.printTitle">[[i18n.t('journal.printOptions.printTitle')]]</h5>
			<p data-sch-i18n-text="journal.printOptions.intro">[[i18n.t('journal.printOptions.intro')]]</p>
			<p class="text-muted" data-sch-i18n-text="journal.printOptions.draftWarning">[[i18n.t('journal.printOptions.draftWarning')]]</p>
			<button type="button" class="btn btn-default btn-raised" ng-click="printJournal()" ng-disabled="!canPrintJournal()" aria-describedby="journal-print-disabled-help" data-sch-i18n-text="journal.printOptions.printButton">[[i18n.t('journal.printOptions.printButton')]]</button>
			<p id="journal-print-disabled-help" class="text-muted small" ng-if="!canPrintJournal()"><span ng-if="!hasSavedEntries()" data-sch-i18n-text="journal.printOptions.disabledNoEntries">[[i18n.t('journal.printOptions.disabledNoEntries')]]</span><span ng-if="hasSavedEntries()" data-sch-i18n-text="journal.printOptions.disabledBusy">[[i18n.t('journal.printOptions.disabledBusy')]]</span></p>
		</section>
		<hr>
		<section aria-labelledby="journal-paper-materials-heading">
			<h5 id="journal-paper-materials-heading" data-sch-i18n-text="journal.printOptions.paperTitle">[[i18n.t('journal.printOptions.paperTitle')]]</h5>
			<p data-sch-i18n-text="journal.printOptions.paperIntro">[[i18n.t('journal.printOptions.paperIntro')]]</p>
			<div class="journal-paper-downloads">
				<a class="btn btn-default" ng-if="hasPaperMaterial('sheet')" ng-href="[[paperMaterialHref('sheet')]]" download="sheet_scholasticad.pdf" data-sch-i18n-text="journal.printOptions.downloadSheet">[[i18n.t('journal.printOptions.downloadSheet')]]</a>
				<button class="btn btn-default" type="button" ng-if="!hasPaperMaterial('sheet')" disabled data-sch-i18n-text="journal.printOptions.downloadSheet">[[i18n.t('journal.printOptions.downloadSheet')]]</button>
				<a class="btn btn-default" ng-if="hasPaperMaterial('notebook')" ng-href="[[paperMaterialHref('notebook')]]" download="notebook_scholasticad.pdf" data-sch-i18n-text="journal.printOptions.downloadNotebook">[[i18n.t('journal.printOptions.downloadNotebook')]]</a>
				<button class="btn btn-default" type="button" ng-if="!hasPaperMaterial('notebook')" disabled data-sch-i18n-text="journal.printOptions.downloadNotebook">[[i18n.t('journal.printOptions.downloadNotebook')]]</button>
			</div>
			<p class="text-muted small" ng-if="paperFallbackMessage('sheet')">[[paperFallbackMessage('sheet')]]</p>
			<p class="text-muted small" ng-if="!paperFallbackMessage('sheet') && paperFallbackMessage('notebook')">[[paperFallbackMessage('notebook')]]</p>
		</section>
	</div>
	<div class="modal-footer">
		<button class="btn btn-default" type="button" ng-click="close()" data-sch-i18n-text="journal.printOptions.close">[[i18n.t('journal.printOptions.close')]]</button>
	</div>
</script>
<div id="journal-reader-overlay" class="journal-reader-overlay" ng-if="journalReaderOpen" role="dialog" aria-modal="true" aria-labelledby="journal-reader-title" aria-describedby="journal-reader-position" ng-attr-aria-label="[[i18n.t('journal.reader.presentationAria')]]" ng-keydown="journalReaderKeydown($event)">
	<div class="journal-reader-shell">
		<header class="journal-reader-header">
			<div>
				<p ng-if="journalReaderHasValidDate(journalReaderEntries[journalReaderIndex])"><time datetime="[[journalReaderEntries[journalReaderIndex].createdAt]]">[[formatJournalDate(journalReaderEntries[journalReaderIndex].createdAt)]]</time></p>
				<h2 id="journal-reader-title" tabindex="-1" ng-attr-aria-label="[[i18n.t('journal.reader.presentationAria') + ' ' + journalReaderAuthorLabel(journalReaderEntries[journalReaderIndex]) + '. ' + i18n.t('journal.reader.entryWord') + ' ' + (journalReaderIndex + 1) + ' ' + i18n.t('journal.reader.positionOf') + ' ' + journalReaderEntries.length]]">[[journalReaderAuthorLabel(journalReaderEntries[journalReaderIndex])]]</h2>
			</div>
			<button type="button" class="btn btn-default journal-reader-exit" ng-click="closeJournalReader()" data-sch-i18n-text="journal.reader.exit">[[i18n.t('journal.reader.exit')]]</button>
		</header>
		<main class="journal-reader-content">
			<article class="journal-reader-entry" ng-attr-aria-label="[[i18n.t('journal.reader.entryWord') + ' ' + (journalReaderIndex + 1) + ' ' + i18n.t('journal.reader.positionOf') + ' ' + journalReaderEntries.length]]">
				<img class="journal-reader-image" ng-if="journalReaderEntries[journalReaderIndex].image" ng-src="[[journalReaderEntries[journalReaderIndex].image.dataUrl]]" ng-attr-alt="[[i18n.t('journal.reader.imageAlt')]]">
				<p class="journal-reader-text" ng-if="journalReaderEntries[journalReaderIndex].text">[[journalReaderEntries[journalReaderIndex].text]]</p>
				<div class="journal-reader-audio" ng-if="journalReaderEntries[journalReaderIndex].audio">
					<audio controls preload="auto" ng-src="[[journalAudioUrl(journalReaderEntries[journalReaderIndex].audio.dataUrl)]]" onplay="angular.element(document.getElementById('main')).scope().onJournalReaderAudioPlay(this)"></audio>
					<span>[[formatJournalDuration(journalReaderEntries[journalReaderIndex].audio.durationSeconds)]]</span>
				</div>
				<footer class="journal-reader-meta" ng-if="journalReaderEntries[journalReaderIndex].spjSnapshot">
					<span class="journal-reader-snapshot" ng-if="journalReaderEntries[journalReaderIndex].spjSnapshot">[[i18n.t('journal.entry.snapshotAvailable')]]</span>
				</footer>
			</article>
		</main>
		<footer class="journal-reader-navigation" ng-attr-aria-label="[[i18n.t('journal.reader.navigationAria')]]">
			<button type="button" class="btn btn-default" ng-click="previousJournalReaderEntry()" ng-disabled="!journalReaderCanGoPrevious()" data-sch-i18n-text="journal.reader.previous">[[i18n.t('journal.reader.previous')]]</button>
			<span id="journal-reader-position" class="journal-reader-position" aria-live="polite" aria-atomic="true">[[journalReaderIndex + 1]] <span data-sch-i18n-text="journal.reader.positionOf">[[i18n.t('journal.reader.positionOf')]]</span> [[journalReaderEntries.length]]</span>
			<button type="button" class="btn btn-default btn-raised" ng-click="nextJournalReaderEntry()" ng-disabled="!journalReaderCanGoNext()" data-sch-i18n-text="journal.reader.next">[[i18n.t('journal.reader.next')]]</button>
		</footer>
	</div>
</div>
<div class="journal-capture-overlay" ng-if="journalCaptureState == 'aiming' || journalCaptureState == 'capturing'">
	<div class="journal-capture-controls" role="dialog" ng-attr-aria-label="[[i18n.t('journal.capture.aria')]]" aria-live="polite">
		<strong data-sch-i18n-text="journal.capture.frameModel">[[i18n.t('journal.capture.frameModel')]]</strong>
		<span ng-if="journalCaptureState == 'capturing'" data-sch-i18n-text="journal.capture.preparing">[[i18n.t('journal.capture.preparing')]]</span>
		<div>
			<button class="btn btn-default btn-raised" type="button" ng-click="captureJournalViewport()" ng-disabled="journalCaptureState == 'capturing'" data-sch-i18n-text="journal.capture.capture">[[i18n.t('journal.capture.capture')]]</button>
			<button class="btn btn-link" type="button" ng-click="cancelJournalViewportCapture()" ng-disabled="journalCaptureState == 'capturing'" data-sch-i18n-text="journal.capture.cancel">[[i18n.t('journal.capture.cancel')]]</button>
		</div>
</div>
</div>
<script id="collaborationSetupModal.html" type="text/ng-template">
<div class="modal-header collaboration-modal-header">
	<button type="button" class="close" ng-click="cancel()" ng-attr-aria-label="[[i18n.t('common.close')]]"><span aria-hidden="true">&times;</span></button>
	<h4 id="collaboration-setup-title" class="modal-title" data-sch-i18n-text="collaboration.setup.title">[[i18n.t('collaboration.setup.title')]]</h4>
</div>
<form ng-submit="start()">
	<div class="modal-body collaboration-modal-body" aria-labelledby="collaboration-setup-title">
		<p data-sch-i18n-text="collaboration.setup.intro">[[i18n.t('collaboration.setup.intro')]]</p>
		<div class="form-group">
			<label for="collaboration-person-1" data-sch-i18n-text="collaboration.setup.firstPerson">[[i18n.t('collaboration.setup.firstPerson')]]</label>
			<input id="collaboration-person-1" class="form-control" type="text" ng-model="form.firstName" maxlength="22" ng-attr-placeholder="[[i18n.t('collaboration.namePlaceholder')]]" autocomplete="off" ng-attr-aria-describedby="[[errors.firstName ? 'collaboration-person-1-error' : undefined]]" ng-attr-aria-invalid="[[errors.firstName ? 'true' : undefined]]">
			<p id="collaboration-person-1-error" class="collaboration-name-error" ng-if="errors.firstName" data-sch-i18n-text="collaboration.setup.firstNameTooLong">[[i18n.t('collaboration.setup.firstNameTooLong')]]</p>
		</div>
		<div class="form-group">
			<label for="collaboration-person-2" data-sch-i18n-text="collaboration.setup.secondPerson">[[i18n.t('collaboration.setup.secondPerson')]]</label>
			<input id="collaboration-person-2" class="form-control" type="text" ng-model="form.secondName" maxlength="22" ng-attr-placeholder="[[i18n.t('collaboration.namePlaceholder')]]" autocomplete="off" ng-attr-aria-describedby="[[errors.secondName ? 'collaboration-person-2-error' : undefined]]" ng-attr-aria-invalid="[[errors.secondName ? 'true' : undefined]]">
			<p id="collaboration-person-2-error" class="collaboration-name-error" ng-if="errors.secondName" data-sch-i18n-text="collaboration.setup.secondNameTooLong">[[i18n.t('collaboration.setup.secondNameTooLong')]]</p>
		</div>
		<div class="form-group">
			<label for="collaboration-reminder-interval" data-sch-i18n-text="collaboration.setup.reminder">[[i18n.t('collaboration.setup.reminder')]]</label>
			<select id="collaboration-reminder-interval" class="cad-select" ng-model="form.interval">
				<option value="10" data-sch-i18n-text="collaboration.interval.10">[[i18n.t('collaboration.interval.10')]]</option>
				<option value="15" data-sch-i18n-text="collaboration.interval.15">[[i18n.t('collaboration.interval.15')]]</option>
				<option value="20" data-sch-i18n-text="collaboration.interval.20">[[i18n.t('collaboration.interval.20')]]</option>
				<option value="25" data-sch-i18n-text="collaboration.interval.25">[[i18n.t('collaboration.interval.25')]]</option>
				<option value="30" data-sch-i18n-text="collaboration.interval.30">[[i18n.t('collaboration.interval.30')]]</option>
			</select>
		</div>
		<p class="text-danger" ng-if="blockedReason()" role="alert">[[blockedReason()]]</p>
	</div>
	<div class="modal-footer">
		<button type="button" class="btn btn-default" ng-click="cancel()" data-sch-i18n-text="collaboration.setup.cancel">[[i18n.t('collaboration.setup.cancel')]]</button>
		<button type="submit" class="btn btn-primary" ng-disabled="!!blockedReason()" data-sch-i18n-text="collaboration.setup.start">[[i18n.t('collaboration.setup.start')]]</button>
	</div>
</form>
</script>
<script id="collaborationExchangeModal.html" type="text/ng-template">
<div class="modal-header collaboration-modal-header">
	<button type="button" class="close" ng-click="cancel()" ng-attr-aria-label="[[i18n.t('common.close')]]"><span aria-hidden="true">&times;</span></button>
	<h4 id="collaboration-exchange-title" class="modal-title" data-sch-i18n-text="collaboration.exchange.title">[[i18n.t('collaboration.exchange.title')]]</h4>
</div>
<div class="modal-body collaboration-modal-body" aria-labelledby="collaboration-exchange-title">
	<p><strong data-sch-i18n-text="collaboration.exchange.newGuide">[[i18n.t('collaboration.exchange.newGuide')]]</strong> [[preview.guide]]</p>
	<p><strong data-sch-i18n-text="collaboration.exchange.newReviewer">[[i18n.t('collaboration.exchange.newReviewer')]]</strong> [[preview.review]]</p>
	<p data-sch-i18n-text="collaboration.exchange.rolesNote">[[i18n.t('collaboration.exchange.rolesNote')]]</p>
	<section class="collaboration-journal-handoff" aria-labelledby="collaboration-journal-handoff-title" aria-describedby="collaboration-journal-handoff-description">
		<h5 id="collaboration-journal-handoff-title" data-sch-i18n-text="collaboration.exchange.handoffTitle">[[i18n.t('collaboration.exchange.handoffTitle')]]</h5>
		<p id="collaboration-journal-handoff-description" data-sch-i18n-text="collaboration.exchange.handoffDescription">[[i18n.t('collaboration.exchange.handoffDescription')]]</p>
		<button id="collaboration-journal-handoff" type="button" class="btn btn-default" ng-click="prepareJournalHandoff()" ng-disabled="!!blockedReason() || !!handoffBlockedReason()" data-sch-i18n-text="collaboration.exchange.prepareHandoff">[[i18n.t('collaboration.exchange.prepareHandoff')]]</button>
		<p class="text-warning collaboration-journal-handoff-blocked" ng-if="handoffBlockedReason()">[[handoffBlockedReason()]]</p>
	</section>
	<p class="text-danger" ng-if="blockedReason()" role="alert">[[blockedReason()]]</p>
</div>
<div class="modal-footer">
	<button type="button" class="btn btn-default" ng-click="cancel()" data-sch-i18n-text="collaboration.exchange.cancel">[[i18n.t('collaboration.exchange.cancel')]]</button>
	<button type="button" class="btn btn-primary" ng-click="confirm()" ng-disabled="!!blockedReason()" data-sch-i18n-text="collaboration.exchange.withoutHandoff">[[i18n.t('collaboration.exchange.withoutHandoff')]]</button>
</div>
</script>
<script id="collaborationDetailsModal.html" type="text/ng-template">
<div class="modal-header collaboration-modal-header collaboration-details-modal-header">
	<button type="button" class="close" ng-click="close()" ng-attr-aria-label="[[i18n.t('common.close')]]"><span aria-hidden="true">&times;</span></button>
	<h4 id="collaboration-details-title" class="modal-title" data-sch-i18n-text="collaboration.details.title">[[i18n.t('collaboration.details.title')]]</h4>
</div>
<div class="modal-body collaboration-modal-body collaboration-details-modal-body" aria-labelledby="collaboration-details-title">
	<dl class="collaboration-details-list" ng-if="!editing">
		<dt data-sch-i18n-text="collaboration.details.guide">[[i18n.t('collaboration.details.guide')]]</dt><dd>[[details.guide]]</dd>
		<dt data-sch-i18n-text="collaboration.details.reviewer">[[i18n.t('collaboration.details.reviewer')]]</dt><dd>[[details.review]]</dd>
		<dt data-sch-i18n-text="collaboration.details.reminder">[[i18n.t('collaboration.details.reminder')]]</dt><dd><span data-sch-i18n-text="collaboration.details.every">[[i18n.t('collaboration.details.every')]]</span> [[details.interval]] <span data-sch-i18n-text="collaboration.details.minutes">[[i18n.t('collaboration.details.minutes')]]</span></dd>
		<dt data-sch-i18n-text="collaboration.details.nextReminder">[[i18n.t('collaboration.details.nextReminder')]]</dt><dd class="collaboration-details-countdown">[[detailsCountdown]]</dd>
	</dl>
	<div class="collaboration-details-edit" ng-if="editing">
		<div class="form-group">
			<label for="collaboration-details-guide-name" data-sch-i18n-text="collaboration.details.guideName">[[i18n.t('collaboration.details.guideName')]]</label>
			<input id="collaboration-details-guide-name" class="form-control" type="text" ng-model="draft.guideName" maxlength="22" ng-attr-placeholder="[[i18n.t('collaboration.namePlaceholder')]]" autocomplete="off" ng-attr-aria-describedby="[[errors.guideName ? 'collaboration-details-guide-error' : undefined]]" ng-attr-aria-invalid="[[errors.guideName ? 'true' : undefined]]">
			<p id="collaboration-details-guide-error" class="collaboration-name-error" ng-if="errors.guideName" data-sch-i18n-text="collaboration.details.guideNameTooLong">[[i18n.t('collaboration.details.guideNameTooLong')]]</p>
		</div>
		<div class="form-group">
			<label for="collaboration-details-review-name" data-sch-i18n-text="collaboration.details.reviewerName">[[i18n.t('collaboration.details.reviewerName')]]</label>
			<input id="collaboration-details-review-name" class="form-control" type="text" ng-model="draft.reviewName" maxlength="22" ng-attr-placeholder="[[i18n.t('collaboration.namePlaceholder')]]" autocomplete="off" ng-attr-aria-describedby="[[errors.reviewName ? 'collaboration-details-review-error' : undefined]]" ng-attr-aria-invalid="[[errors.reviewName ? 'true' : undefined]]">
			<p id="collaboration-details-review-error" class="collaboration-name-error" ng-if="errors.reviewName" data-sch-i18n-text="collaboration.details.reviewerNameTooLong">[[i18n.t('collaboration.details.reviewerNameTooLong')]]</p>
		</div>
		<div class="form-group">
			<label for="collaboration-details-interval">[[i18n.t('collaboration.details.reminder')]]</label>
			<select id="collaboration-details-interval" class="cad-select" ng-model="draft.interval" ng-attr-aria-describedby="[[errors.interval ? 'collaboration-details-interval-error' : undefined]]" ng-attr-aria-invalid="[[errors.interval ? 'true' : undefined]]">
				<option value="10">[[i18n.t('collaboration.interval.10')]]</option>
				<option value="15">[[i18n.t('collaboration.interval.15')]]</option>
				<option value="20">[[i18n.t('collaboration.interval.20')]]</option>
				<option value="25">[[i18n.t('collaboration.interval.25')]]</option>
				<option value="30">[[i18n.t('collaboration.interval.30')]]</option>
			</select>
			<p id="collaboration-details-interval-error" class="collaboration-name-error" ng-if="errors.interval" data-sch-i18n-text="collaboration.details.intervalInvalid">[[i18n.t('collaboration.details.intervalInvalid')]]</p>
		</div>
	</div>
	<p class="text-danger" ng-if="blockedReason()" role="alert">[[blockedReason()]]</p>
</div>
<div class="modal-footer collaboration-details-modal-footer">
	<button type="button" class="btn btn-danger pull-left" ng-if="!editing" ng-click="requestEnd()" ng-disabled="!!blockedReason()" data-sch-i18n-text="collaboration.details.endSession">[[i18n.t('collaboration.details.endSession')]]</button>
	<button id="collaboration-details-edit" type="button" class="btn btn-primary" ng-if="!editing" ng-click="beginEdit()" data-sch-i18n-text="collaboration.details.edit">[[i18n.t('collaboration.details.edit')]]</button>
	<button type="button" class="btn btn-default" ng-if="!editing" ng-click="close()" data-sch-i18n-text="collaboration.details.close">[[i18n.t('collaboration.details.close')]]</button>
	<button type="button" class="btn btn-default" ng-if="editing" ng-click="cancelEdit()" data-sch-i18n-text="collaboration.details.cancelEdit">[[i18n.t('collaboration.details.cancelEdit')]]</button>
	<button type="button" class="btn btn-primary" ng-if="editing" ng-click="saveEdit()" data-sch-i18n-text="collaboration.details.saveEdit">[[i18n.t('collaboration.details.saveEdit')]]</button>
</div>
</script>
<script id="collaborationEndModal.html" type="text/ng-template">
<div class="modal-header collaboration-modal-header">
	<button type="button" class="close" ng-click="cancel()" ng-attr-aria-label="[[i18n.t('common.close')]]"><span aria-hidden="true">&times;</span></button>
	<h4 id="collaboration-end-title" class="modal-title" data-sch-i18n-text="collaboration.end.title">[[i18n.t('collaboration.end.title')]]</h4>
</div>
<div class="modal-body collaboration-modal-body" aria-labelledby="collaboration-end-title">
	<p data-sch-i18n-text="collaboration.end.body">[[i18n.t('collaboration.end.body')]]</p>
	<p class="text-danger" ng-if="blockedReason()" role="alert">[[blockedReason()]]</p>
</div>
<div class="modal-footer">
	<button type="button" class="btn btn-default" ng-click="cancel()" data-sch-i18n-text="collaboration.end.cancel">[[i18n.t('collaboration.end.cancel')]]</button>
	<button type="button" class="btn btn-danger" ng-click="confirm()" ng-disabled="!!blockedReason()" data-sch-i18n-text="collaboration.end.confirm">[[i18n.t('collaboration.end.confirm')]]</button>
</div>
</script>
<script id="scholasticadClassroomComingSoonModal.html" type="text/ng-template">
<div class="modal-header">
<button type="button" class="close" ng-click="close()" ng-attr-aria-label="[[i18n.t('common.close')]]"><span aria-hidden="true">&times;</span></button>
<h4 id="scholasticad-classroom-coming-soon-title" class="modal-title" data-sch-i18n-text="classroom.title">[[i18n.t('classroom.title')]]</h4>
</div>
<div class="modal-body" aria-labelledby="scholasticad-classroom-coming-soon-title">
	<p data-sch-i18n-text="classroom.comingSoon">[[i18n.t('classroom.comingSoon')]]</p>
</div>
<div class="modal-footer">
	<button type="button" class="btn btn-primary" ng-click="close()" data-sch-i18n-text="classroom.close">[[i18n.t('classroom.close')]]</button>
</div>
</script>
<div class="cad-stuff">
<toaster-container></toaster-container>
<nav class="navbar navbar-default navbar-fixed-top">
<div class="container-fluid col-xs-12">
<div class="navbar-header col-xs-2">
<a class="header-brand-mark" href="../" aria-label="ScholastiCAD">
	<img src="img/logo-schad.png" alt="">
</a>
<a class="navbar-brand" href="../" aria-label="ScholastiCAD"><span class="navbar-brand-initial">S</span><span>chad</span></a>
<div class="project-name project-name-header">
<input class="form-control prname" ng-model="modelerSettings.projectName" ng-model-options="{ debounce: 100 }" ng-attr-placeholder="[[i18n.t('project.name.placeholder')]]" ng-attr-aria-label="[[i18n.t('project.name.aria')]]" type="text"/>
</div>
</div>
<div class="col-xs-8" id="bs-example-navbar-collapse-6">
<div class="main-actions">
<li class="center-menu">
		<a class="menu-shortlinks undo-icon" data-animation="false" data-placement="bottom" data-toggle="tooltip" data-sch-i18n-tooltip="toolbar.undo" href="javascript:void(0);" ng-click="recoverHistory('-');" ng-class=":historyBurp:{'disabled': history.actualState <= 0}" ng-attr-title="[[i18n.t('toolbar.undo')]]" ng-attr-aria-label="[[i18n.t('toolbar.undo')]]">
		<svg class="undo-svg" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" width="32" height="32">
		  <path class="st0" d="M19.44,22.72c2.41,0,4.3-1.98,4.31-4.31s-1.87-4.36-4.3-4.36h-9.79s3.19,3.17,3.19,3.17c.38.37.37.94.04,1.32s-.94.49-1.34.1l-4.91-4.84c-.42-.41-.42-1.02,0-1.43l4.85-4.78c.38-.38.99-.28,1.32.06s.38.95,0,1.32l-3.17,3.14,9.93.02c3.35,0,6,2.78,6.1,6.04s-2.38,6.18-5.75,6.46c-.98.08-1.94,0-2.94.03-.54.01-.94-.45-.96-.94-.02-.53.4-.99.96-.99h2.45Z"/>
		</svg>
		</a>
</li>
<li class="center-menu">
		<a class="menu-shortlinks redo-icon" data-animation="false" data-placement="bottom" data-toggle="tooltip" data-sch-i18n-tooltip="toolbar.redo" href="javascript:void(0);" ng-click="recoverHistory('+');" ng-class=":historyBurp:{'disabled': (history.states.length <= 0) || ((history.states.length-1) == history.actualState)}" ng-attr-title="[[i18n.t('toolbar.redo')]]" ng-attr-aria-label="[[i18n.t('toolbar.redo')]]">
		<svg class="redo-svg" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" width="32" height="32">
		  <path class="st0" d="M12.56,9.28c-2.41,0-4.3,1.98-4.31,4.31s1.87,4.36,4.3,4.36h9.79s-3.19-3.17-3.19-3.17c-.38-.37-.37-.94-.04-1.32s.94-.49,1.34-.1l4.91,4.84c.42.41.42,1.02,0,1.43l-4.85,4.78c-.38.38-.99.28-1.32-.06s-.38-.95,0-1.32l3.17-3.14-9.93-.02c-3.35,0-6-2.78-6.1-6.04s2.38-6.18,5.75-6.46c.98-.08,1.94,0,2.94-.03.54-.01.94.45.96.94.02.53-.4.99-.96.99h-2.45Z"/>
		</svg>
		</a>
</li>
	<li class="center-menu">
		<a class="menu-shortlinks new-project-icon" data-animation="false" data-placement="bottom" data-toggle="tooltip" data-sch-i18n-tooltip="toolbar.newProject" href="javascript:void(0);" ng-click="newProject()" ng-attr-title="[[i18n.t('toolbar.newProject')]]" ng-attr-aria-label="[[i18n.t('toolbar.newProject')]]">
		<svg class="new-project-svg" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" width="32" height="32">
		  <polygon class="st1" points="18.81 7.19 18.81 9.82 21.41 9.79 18.81 7.19"/>
		  <path class="st1" d="M17.48,11.2c-.16-.15-.25-.35-.26-.58v-4.57s-7.31,0-7.31,0c-.29,0-.47.28-.48.55v18.73c0,.26.2.56.49.56h12.16c.29,0,.49-.29.49-.55v-13.93s-4.47,0-4.47,0c-.23.01-.45-.06-.62-.21ZM19.47,18.51c.03.18-.03.47-.2.69-.13.15-.29.23-.47.23h-5.54c-.18,0-.35-.07-.48-.21-.16-.17-.25-.41-.24-.62.02-.37.33-.75.79-.75h5.36c.43,0,.72.33.79.66Z"/>
		  <path class="st0" d="M18.46,4.53l-8.65.02c-1.22,0-1.96,1.08-1.97,2.13v18.66c0,1.03.8,2.13,1.98,2.13h12.37c1.07,0,1.98-.99,1.98-2.16v-14.71c-.04-.28-.12-.48-.26-.62l-5.45-5.45ZM18.81,7.19l2.6,2.6-2.61.03v-2.63ZM22.57,25.34c0,.26-.2.55-.49.55h-12.16c-.29,0-.49-.29-.49-.56V6.6c0-.27.19-.55.48-.55h7.31s0,4.56,0,4.56c0,.23.1.44.26.58.17.15.39.22.62.21h4.48s0,13.93,0,13.93Z"/>
		  <path class="st0" d="M12.53,18.6c-.01.21.08.45.24.62.13.14.3.22.48.22h5.54c.18,0,.35-.09.47-.24.18-.21.23-.5.2-.69-.06-.33-.35-.66-.79-.66h-5.36c-.47,0-.77.38-.79.75Z"/>
		</svg>
		</a>
</li>
	<li class="center-menu">
	<a class="menu-shortlinks preferences-icon" data-animation="false" data-placement="bottom" data-toggle="tooltip" data-sch-i18n-tooltip="toolbar.settings" href="javascript:void(0);" ng-click="openPreferencesModal()" ng-attr-title="[[i18n.t('toolbar.settings')]]" ng-attr-aria-label="[[i18n.t('toolbar.settings')]]">
	<svg class="preferences-svg" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" width="32" height="32">
	<path class="st1" d="M23.63,13.82l.92-.77-1.72-2.97-1.11.4c-1.67.6-3.49-.45-3.79-2.2l-.2-1.15h-3.45s-.18,1.1-.18,1.1c-.29,1.73-2.06,2.87-3.72,2.27l-1.19-.43-1.72,2.98.86.71c1.39,1.15,1.42,3.27.03,4.43l-.89.74,1.72,2.98,1.15-.42c1.61-.59,3.43.42,3.73,2.11l.22,1.25h3.45s.17-1.06.17-1.06c.28-1.76,2.04-2.92,3.73-2.32l1.19.42,1.72-2.98-.94-.79c-1.33-1.12-1.3-3.21.03-4.32ZM16.49,20.02c-2.19.27-4.21-1.3-4.51-3.49-.29-2.2,1.25-4.28,3.52-4.56,2.26-.28,4.24,1.34,4.51,3.52.28,2.21-1.32,4.24-3.53,4.52Z"/>
	<path class="st2" d="M15.67,13.62c-1.37.19-2.26,1.45-2.05,2.75.2,1.29,1.42,2.2,2.71,2.02,1.31-.18,2.24-1.4,2.06-2.72-.18-1.28-1.36-2.24-2.71-2.05Z"/>
	<path class="st0" d="M25.54,17.62l-.87-.72c-.55-.46-.55-1.35,0-1.81l.9-.75c.64-.53.8-1.4.39-2.13l-1.72-2.97c-.39-.68-1.2-.99-1.93-.73l-1.27.45c-.68.24-1.37-.31-1.49-.99l-.21-1.18c-.13-.75-.8-1.31-1.58-1.31h-3.51c-.75,0-1.43.53-1.56,1.26l-.22,1.22c-.12.68-.81,1.23-1.49.99l-1.27-.45c-.74-.26-1.54.05-1.93.73l-1.72,2.98c-.42.72-.25,1.59.39,2.12l.9.75c.57.48.54,1.37-.03,1.84l-.9.75c-.62.52-.77,1.39-.36,2.1l1.74,3.01c.39.67,1.23.96,1.95.69l1.01-.37c.38-.14.78-.16,1.16.08.26.16.5.47.56.84l.19,1.13c.13.77.8,1.36,1.59,1.36h3.53c.8,0,1.43-.62,1.56-1.36l.19-1.13c.07-.39.32-.71.6-.86.38-.22.76-.19,1.13-.05l1.01.37c.72.27,1.56-.02,1.95-.69l1.74-3c.43-.74.23-1.61-.42-2.15ZM22.82,21.92l-1.19-.42c-1.69-.6-3.45.56-3.73,2.32l-.17,1.06h-3.45s-.22-1.25-.22-1.25c-.3-1.69-2.12-2.7-3.73-2.11l-1.15.42-1.72-2.98.89-.74c1.39-1.16,1.37-3.28-.03-4.43l-.86-.71,1.72-2.98,1.19.43c1.66.6,3.43-.54,3.72-2.27l.18-1.1h3.45s.2,1.15.2,1.15c.3,1.75,2.12,2.81,3.79,2.2l1.11-.4,1.72,2.97-.92.77c-1.33,1.12-1.36,3.2-.03,4.32l.94.79-1.72,2.98Z"/>
	<path class="st0" d="M15.51,11.98c-2.27.28-3.82,2.36-3.52,4.56.29,2.19,2.32,3.76,4.51,3.49,2.21-.27,3.81-2.3,3.53-4.52-.27-2.18-2.26-3.8-4.51-3.52ZM16.33,18.38c-1.29.18-2.51-.73-2.71-2.02-.2-1.3.68-2.56,2.05-2.75,1.35-.19,2.53.77,2.71,2.05.19,1.31-.75,2.53-2.06,2.72Z"/>
	</svg>
	</a>
</li>
<li class="center-menu">
	<a class="menu-shortlinks save-local-icon" data-animation="false" data-placement="bottom" data-toggle="tooltip" data-sch-i18n-tooltip="toolbar.saveLocal" href="javascript:void(0);" ng-click="saveToLocalStorage(true, true)" ng-attr-title="[[i18n.t('toolbar.saveLocal')]]" ng-attr-aria-label="[[i18n.t('toolbar.saveLocal')]]">
	<svg class="save-local-svg" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" width="32" height="32" ng-class=":mainBurp:{'saved': recentlySaved}">
	<path class="st1" d="M20.3,7.08v4.05c0,.84-.68,1.52-1.52,1.52h-5.56c-.85-.02-1.52-.69-1.52-1.52v-4.05s-4.05,0-4.05,0c-.33,0-.56.23-.57.58v16.68c.01.33.26.58.57.58h1.27s0-4.75,0-4.75c0-1.21.97-2.2,2.16-2.2h9.8c1.21,0,2.2.96,2.21,2.14v4.81s1.25,0,1.25,0c.36-.02.58-.25.6-.59v-13.57s-3.69-3.69-3.69-3.69h-.94Z"/>
	<rect class="st2" x="13.34" y="7.08" width="5.32" height="3.93"/>
	<path class="st2" d="M20.86,19.61h-9.73c-.34,0-.58.24-.58.57v4.75s10.89,0,10.89,0v-4.75c-.02-.34-.25-.56-.58-.57Z"/>
	<path class="st0" d="M22.18,5.7c-.17-.17-.39-.27-.62-.27H7.65c-1.24,0-2.22.98-2.22,2.22v16.69c0,.6.23,1.16.65,1.57.42.42.98.65,1.57.65h16.75c1.19,0,2.17-1.01,2.17-2.24v-13.88c0-.23-.09-.45-.27-.62l-4.11-4.11ZM18.66,7.08v3.93s-5.32,0-5.32,0v-3.93s5.32,0,5.32,0ZM10.56,24.93v-4.75c0-.33.24-.56.58-.57h9.73c.33,0,.56.24.58.57v4.75s-10.89,0-10.89,0ZM24.92,24.34c-.01.34-.24.57-.6.59h-1.24s0-4.81,0-4.81c0-1.19-.99-2.15-2.21-2.15h-9.8c-1.19,0-2.16.99-2.16,2.2v4.75s-1.27,0-1.27,0c-.31,0-.56-.25-.57-.58V7.66c.01-.35.24-.58.57-.58h4.05s0,4.05,0,4.05c0,.83.67,1.5,1.52,1.52h5.56c.84,0,1.52-.68,1.52-1.52v-4.05s.94,0,.94,0l3.69,3.69v13.57Z"/>
	</svg>
	</a>
</li>
<li class="center-menu" ng-if=":mainBurp:!isIos()">
	<a class="menu-shortlinks export-icon" data-animation="false" data-placement="bottom" data-toggle="tooltip" data-sch-i18n-tooltip="toolbar.exportProject" href="javascript:void(0);" ng-click="exportProject()" ng-attr-title="[[i18n.t('toolbar.exportProject')]]" ng-attr-aria-label="[[i18n.t('toolbar.exportProject')]]">
	<svg class="export-svg" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" width="32" height="32">
	<path class="st1" d="M22.45,8.59c-1.98-1.73-4.52-2.57-7.15-2.39-2.63.19-5.02,1.39-6.73,3.38-1.72,2-2.56,4.54-2.36,7.16.41,5.38,5.12,9.45,10.5,9.05,5.4-.39,9.48-5.1,9.1-10.5-.19-2.6-1.38-4.99-3.35-6.7ZM20.72,16.72l-4.03,4.02c-.17.17-.43.25-.7.25s-.51-.08-.67-.24l-4.03-4.02c-.35-.35-.37-.85-.04-1.19.15-.16.37-.26.59-.26h.01c.22,0,.43.09.59.25l2.71,2.71v-7.21c0-.46.35-.82.81-.83.24,0,.46.08.62.23.16.15.25.37.25.6v7.21s2.72-2.71,2.72-2.71c.32-.32.83-.33,1.16-.01.17.16.26.37.27.6,0,.22-.09.44-.26.61Z"/>
	<path class="st0" d="M23.58,7.36c-2.31-2.03-5.29-3.03-8.35-2.82-3.07.21-5.88,1.6-7.89,3.93-2.02,2.33-3.01,5.3-2.79,8.36.44,6.04,5.5,10.67,11.46,10.67.26,0,.52,0,.79-.03,6.32-.43,11.12-5.93,10.69-12.25-.21-3.05-1.59-5.84-3.89-7.86ZM16.7,25.8c-5.38.4-10.08-3.67-10.5-9.05-.2-2.62.64-5.16,2.36-7.16,1.72-1.99,4.11-3.19,6.73-3.38,2.63-.19,5.17.66,7.15,2.39,1.97,1.72,3.16,4.1,3.35,6.7.38,5.4-3.7,10.11-9.1,10.5Z"/>
	<path class="st0" d="M19.55,15.53l-2.71,2.71v-7.21c0-.23-.09-.44-.25-.6-.16-.16-.38-.23-.62-.23-.46.01-.8.37-.8.83v7.21s-2.71-2.71-2.71-2.71c-.16-.16-.37-.25-.59-.25h-.01c-.23,0-.44.1-.59.26-.32.35-.3.85.04,1.19l4.03,4.02c.16.16.41.24.67.24s.53-.08.7-.25l4.03-4.02c.17-.17.26-.38.26-.61,0-.22-.1-.44-.27-.6-.33-.32-.84-.31-1.16.01Z"/>
	</svg>
	</a>
</li>
<li class="center-menu" ng-if=":mainBurp:shareAccess && shareAccess.enabled && shareAccess.unlocked">
	<a class="menu-shortlinks share-icon" data-animation="false" data-placement="bottom" data-toggle="tooltip" data-sch-i18n-tooltip="toolbar.shareUrl" href="javascript:void(0);" ng-click="shareProjectUrl()" ng-attr-title="[[i18n.t('toolbar.shareUrl')]]" ng-attr-aria-label="[[i18n.t('toolbar.shareUrl')]]">
	<svg class="share-svg" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" width="32" height="32">
	<path class="st1" d="M6.07,12.55c-.15.09-.19.16-.2.18,0,.05.06.21.12.24l7.86,4.05,10.53-10.56L6.07,12.55Z"/>
	<path class="st1" d="M19.06,26.06s.18.08.23.07c.05-.03.13-.11.16-.19l6.09-18.31-10.56,10.53,4.08,7.91Z"/>
	<path class="st0" d="M25.68,4.33L5.55,11.03c-.71.24-1.21.83-1.3,1.58-.01.68.28,1.28.84,1.72l8.3,4.28,4.3,8.35.02.03c.47.52,1,.77,1.63.77.02,0,.04,0,.06,0,.73-.1,1.33-.6,1.57-1.3l6.68-20.03c.19-.55.1-1.15-.23-1.58-.38-.5-1.11-.72-1.74-.51ZM5.99,12.97c-.05-.03-.12-.19-.12-.24,0-.02.05-.09.2-.18l18.32-6.09-10.53,10.56-7.86-4.05ZM19.45,25.93c-.03.09-.11.16-.16.19-.05.01-.2-.03-.23-.07l-4.08-7.91,10.56-10.53-6.09,18.31Z"/>
	</svg>
	</a>
	</li>
	<li class="center-menu" ng-if=":mainBurp:fullscreenable();">
		<a class="menu-shortlinks fullscreen-icon" data-animation="false" data-placement="bottom" data-toggle="tooltip" data-sch-i18n-tooltip="fullscreen.enter" href="javascript:void(0);" ng-click="enterFullscreen()" ng-show=":mainBurp:!fullscreen" ng-attr-title="[[i18n.t('fullscreen.enter')]]" ng-attr-aria-label="[[i18n.t('fullscreen.enter')]]">
		<svg class="fullscreen-svg" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" width="32" height="32">
		<path class="st1" d="M16.34,24.43c.14-.15.31-.24.48-.24h7.38s0-7.27,0-7.27c0-.39.27-.68.57-.78v-3.86c-.3-.12-.55-.42-.55-.73l-.04-2.6-4.15,4.11c-.09.09-.22.13-.38.13-.04,0-.09,0-.13-.01-.24-.04-.55-.18-.66-.37-.18-.34-.11-.76.2-1.05l3.98-3.91-2.61-.04c-.39,0-.77-.4-.77-.8,0-.02.01-.04.01-.06h-3.79c0,.2-.06.4-.19.55-.15.17-.37.28-.61.29h-7.27s0,7.25,0,7.25c0,.43-.35.82-.76.85-.01,0-.03,0-.04,0-.02,0-.04-.01-.07-.01v3.74s.07-.02.1-.02c.42.03.76.4.77.83l.03,2.55,4.14-4.11c.11-.11.29-.15.5-.11.23.04.52.17.61.35.16.31.08.75-.19,1.02l-4,4.02c.37.05.84.03,1.29,0,.8-.04,1.55-.08,1.91.27.14.13.2.31.2.53,0,.08-.03.15-.05.22h3.9s-.03-.06-.03-.09c-.03-.21.07-.47.23-.65Z"/>
		<path class="st0" d="M15.04,6.18H6.99c-.4,0-.79.39-.79.79v8.16c0,.19.09.38.25.53.14.13.32.2.48.22.02,0,.04.01.07.01.01,0,.03,0,.04,0,.41-.03.76-.42.76-.85v-7.26s7.28,0,7.28,0c.24-.01.46-.12.61-.29.13-.15.19-.35.19-.55,0-.02,0-.04,0-.07-.03-.38-.43-.71-.85-.71Z"/>
		<path class="st0" d="M25.8,16.84c0-.18-.08-.36-.23-.5-.16-.15-.39-.25-.58-.25-.01,0-.02,0-.03,0-.06,0-.12.03-.19.05-.3.1-.57.4-.57.78v7.26s-7.38.01-7.38.01c-.18,0-.35.08-.48.24-.16.19-.26.45-.23.65,0,.03.02.06.03.09.08.29.38.64.77.64h7.99c.52,0,.91-.4.91-.92v-8.05Z"/>
		<path class="st0" d="M25.04,6.23h-4.6c-.41,0-.74.38-.77.72,0,.02-.01.04-.01.06,0,.4.38.8.77.8l2.61.04-3.98,3.91c-.3.3-.38.71-.2,1.05.11.2.42.34.66.37.05,0,.09.01.13.01.16,0,.29-.05.38-.13l4.15-4.11.04,2.6c0,.31.26.61.55.73.06.03.13.05.2.06.19,0,.44-.13.6-.27.15-.14.24-.3.24-.45v-4.66c0-.37-.37-.73-.76-.73Z"/>
		<path class="st0" d="M13.07,19.12c-.09-.18-.37-.32-.61-.35-.21-.03-.39,0-.5.11l-4.14,4.11-.03-2.55c0-.43-.34-.8-.77-.83-.03,0-.07.01-.1.02-.16.02-.34.09-.48.22-.16.15-.25.33-.25.51v4.66c0,.18.07.36.21.5.15.15.35.24.54.24h4.48c.4,0,.7-.23.8-.57.02-.07.05-.14.05-.22,0-.22-.06-.4-.2-.53-.36-.34-1.12-.31-1.91-.27-.46.02-.92.05-1.29,0l4-4.02c.27-.27.35-.71.19-1.02Z"/>
		</svg>
		</a>
		<a class="menu-shortlinks fullscreen-exit-icon" data-animation="false" data-placement="bottom" data-toggle="tooltip" data-sch-i18n-tooltip="fullscreen.exit" href="javascript:void(0);" ng-click="exitFullscreen()" ng-show=":mainBurp:fullscreen" ng-attr-title="[[i18n.t('fullscreen.exit')]]" ng-attr-aria-label="[[i18n.t('fullscreen.exit')]]">
		<svg class="fullscreen-exit-svg" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 32 32" width="32" height="32">
		<path class="st1" d="M16.34,24.43c.14-.15.31-.24.48-.24h7.38s0-7.27,0-7.27c0-.47.4-.81.76-.83.01,0,.02,0,.03,0s.02,0,.03,0v-7.95l-3.49,3.42,2.61.04c.39,0,.77.4.77.8,0,.36-.35.78-.79.78h-4.6c-.39,0-.77-.36-.77-.72v-4.66c0-.15.09-.31.25-.45.15-.14.4-.27.6-.27.37.02.75.41.75.79l.04,2.6,3.53-3.5h-8.05c0,.19-.06.38-.19.52-.15.17-.37.28-.61.29h-7.27s0,7.25,0,7.25c0,.37-.27.7-.62.8v3.3c.14-.24.4-.4.73-.4h4.48c.19,0,.39.09.54.24.14.14.22.32.22.5v4.66c0,.18-.09.37-.25.51-.17.16-.41.25-.58.24-.42-.03-.76-.4-.77-.83l-.03-2.55-3.72,3.69h8.34s-.03-.08-.04-.12c-.03-.21.07-.47.23-.65Z"/>
		<path class="st1" d="M9.17,20.33c-.8.04-1.55.08-1.91-.27-.03-.03-.05-.08-.08-.12v3.68l3.28-3.3c-.37-.05-.84-.03-1.29,0Z"/>
		<path class="st0" d="M15.04,6.18H6.99c-.4,0-.79.39-.79.79v8.16c0,.19.09.38.25.53.16.15.37.24.55.24.01,0,.03,0,.04,0,.05,0,.1-.03.15-.04.34-.1.62-.43.62-.8v-7.26s7.28,0,7.28,0c.24-.01.46-.12.61-.29.13-.15.18-.33.19-.52,0-.03.01-.06.01-.09-.03-.38-.43-.71-.85-.71Z"/>
		<path class="st0" d="M25.8,16.84c0-.18-.08-.36-.23-.5-.15-.14-.36-.23-.55-.24-.01,0-.02,0-.03,0s-.02,0-.03,0c-.36.02-.76.37-.76.83v7.26s-7.38.01-7.38.01c-.18,0-.35.08-.48.24-.16.19-.26.45-.23.65,0,.04.03.08.04.12.09.28.38.62.76.62h7.99c.52,0,.91-.4.91-.92v-8.05Z"/>
		<path class="st0" d="M25.71,6.62c-.11-.2-.42-.34-.66-.37-.05,0-.09-.01-.13-.01-.16,0-.29.05-.38.13l-.62.61-3.53,3.5-.04-2.6c0-.38-.38-.77-.75-.79-.19,0-.44.13-.6.27-.15.14-.24.3-.24.45v4.66c0,.37.37.73.76.73h4.6c.44,0,.79-.42.79-.78,0-.4-.38-.8-.77-.8l-2.61-.04,3.49-3.42.49-.48c.3-.3.38-.71.2-1.05Z"/>
		<path class="st0" d="M12.93,18.99c-.15-.15-.35-.24-.54-.24h-4.48c-.33,0-.59.16-.73.4-.07.11-.12.24-.12.39,0,.16.05.3.12.41.03.04.04.08.08.12.36.34,1.12.31,1.91.27.46-.02.92-.05,1.29,0l-3.28,3.3-.72.72c-.27.27-.35.71-.19,1.02.09.18.37.32.61.35.21.03.39,0,.5-.11l.42-.41,3.72-3.69.03,2.55c0,.43.34.8.77.83.17,0,.41-.08.58-.24.16-.15.25-.33.25-.51v-4.66c0-.18-.07-.36-.21-.5Z"/>
		</svg>
		</a>
</li>
	<div class="header-sociotechnical-group" role="group" ng-attr-aria-label="[[i18n.t('shell.sociotechnicalGroup')]]">
		<li class="center-menu journal-menu-item">
			<a class="menu-shortlinks journal-icon" ng-class="{'journal-reminder-active':journalReminderActive}" href="javascript:void(0);" ng-click="openProjectJournal()" ng-attr-title="[[i18n.t('journal.panel.title')]]" ng-attr-aria-label="[[journalReminderActive ? i18n.t('journal.header.reminderPrefix') + ' ' + journalReminderIntervalMinutes + ' ' + i18n.t('journal.header.minutes') : i18n.t('journal.header.open')]]">
				<span class="journal-icon-svg" aria-hidden="true">
					<svg class="journal-icon-normal-group" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 18.63 19.3">
						<path d="M16.26,0c.82.15,1.47.8,1.47,1.66v6.52h.35c.31,0,.56.25.56.56v3.02c0,.34-.28.57-.6.57h-.31v5.31c-.03.89-.68,1.56-1.55,1.66H2.43c-.88-.12-1.52-.82-1.52-1.69v-1.35h-.34C.24,16.25,0,15.98,0,15.67c0-.29.25-.55.56-.55h.34v-1.89h-.38c-.32-.02-.54-.3-.52-.58s.25-.55.56-.55h.34v-1.89h-.3c-.33,0-.59-.23-.6-.55s.23-.58.56-.58h.34v-1.89l-.42-.02c-.32,0-.52-.32-.49-.61s.25-.51.56-.52h.34v-1.89h-.34c-.32,0-.57-.27-.56-.58,0-.29.25-.55.56-.55h.34v-1.4C.9.79,1.56.15,2.38,0h13.88ZM2.03,10.23v1.88h.38c.32.02.54.3.52.58s-.25.55-.56.55h-.34v1.89h.3c.33,0,.59.23.6.55s-.23.58-.56.58h-.34v1.32c0,.35.26.61.6.61h1.29V1.14h-1.35c-.32,0-.54.3-.53.6v1.32h.3c.33,0,.59.24.6.55s-.23.58-.56.58h-.34v1.89h.34c.33,0,.57.28.56.58,0,.29-.25.55-.56.55h-.34v1.89h.38c.32.02.54.3.52.58,0,.3-.25.54-.56.55h-.34ZM15.36,12.33c-1.19,0-2.09-.95-2.09-2.09s.92-2.05,2.07-2.05h1.25V1.69c-.02-.32-.24-.57-.57-.57H5.06v17.05h10.93c.35,0,.59-.22.61-.57v-5.28h-1.23ZM17.5,11.2v-1.89h-2.15c-.54,0-.95.44-.94.96s.41.92.94.92h2.15Z"/>
						<path d="M13.78,5.95c-.58,1.08-1.49,1.86-2.57,2.39-.28.14-.48.14-.76,0-1.09-.52-1.99-1.31-2.56-2.37-.22-.4-.36-.82-.33-1.29.05-.77.46-1.39,1.15-1.74.71-.32,1.52-.22,2.11.25.65-.48,1.47-.59,2.2-.22.65.33,1.1,1.03,1.09,1.82,0,.42-.12.78-.33,1.16ZM11.63,4.02c-.15.1-.28.22-.4.33-.23.21-.55.22-.78.02-.14-.12-.28-.25-.43-.35-.32-.22-.75-.16-1.03.08-.26.22-.4.62-.25.99.38.95,1.16,1.71,2.09,2.15.93-.45,1.7-1.19,2.09-2.13.15-.37.03-.78-.25-1.02s-.71-.3-1.04-.07h0Z"/>
						<path d="M13.56,14.45h-5.45c-.32,0-.55-.26-.57-.55,0-.31.23-.58.57-.58h5.43c.32,0,.55.25.57.55,0,.28-.2.58-.55.58h0Z"/>
						<path d="M13.56,16.85h-5.45c-.32,0-.55-.26-.57-.55,0-.31.23-.58.57-.58h5.43c.32,0,.55.25.57.55,0,.28-.2.58-.55.58h0Z"/>
					</svg>
					<svg class="journal-icon-hover-group" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 18.63 19.3">
						<path fill="#f8448f" d="M16.1.22c.8.15,1.42.78,1.42,1.61v6.31h.34c.29,0,.55.24.55.55v2.92c0,.33-.27.55-.58.55h-.29v5.14c-.03.85-.65,1.52-1.51,1.61H2.72c-.85-.12-1.47-.79-1.48-1.64v-1.32h-.33c-.32,0-.55-.26-.55-.56,0-.28.24-.52.55-.53h.33v-1.82h-.37c-.3-.02-.52-.29-.51-.57s.24-.52.55-.53h.33v-1.82h-.29c-.32,0-.57-.22-.58-.53s.22-.56.55-.56h.33v-1.82l-.4-.02c-.3,0-.5-.32-.48-.58s.25-.49.54-.49h.33v-1.82h-.33c-.32,0-.55-.27-.55-.57,0-.28.24-.52.55-.53h.33v-1.35C1.23.98,1.86.35,2.66.22h13.44Z"/>
						<path fill="#703c3c" d="M11.62,3.87c-.16.11-.3.24-.42.35-.25.22-.58.24-.84.02-.15-.13-.3-.27-.46-.38-.35-.23-.81-.18-1.11.08-.28.24-.42.67-.27,1.06.41,1.02,1.25,1.82,2.25,2.32.99-.48,1.82-1.27,2.24-2.29.16-.4.03-.84-.26-1.09s-.75-.32-1.12-.08h0Z"/>
						<path fill="#703c3c" d="M17.71,11.27v-2.09h-2.38c-.6,0-1.05.48-1.04,1.06s.45,1.02,1.04,1.02h2.38Z"/>
						<g fill="#fff"><path d="M16.26,0c.82.15,1.47.8,1.47,1.66v6.52h.35c.31,0,.56.25.56.56v3.02c0,.34-.28.57-.6.57h-.31v5.31c-.03.89-.68,1.56-1.55,1.66H2.43c-.88-.12-1.52-.82-1.52-1.69v-1.35h-.34C.24,16.25,0,15.98,0,15.67c0-.29.25-.55.56-.55h.34v-1.89h-.38c-.32-.02-.54-.3-.52-.58s.25-.55.56-.55h.34v-1.89h-.3c-.33,0-.59-.23-.6-.55s.23-.58.56-.58h.34v-1.89l-.42-.02c-.32,0-.52-.32-.49-.61s.25-.51.56-.52h.34v-1.89h-.34c-.32,0-.57-.27-.56-.58,0-.29.25-.55.56-.55h.34v-1.4C.9.79,1.56.15,2.38,0h13.88ZM2.03,10.23v1.88h.38c.32.02.54.3.52.58s-.25.55-.56.55h-.34v1.89h.3c.33,0,.59.23.6.55s-.23.58-.56.58h-.34v1.32c0,.35.26.61.6.61h1.29V1.14h-1.35c-.32,0-.54.3-.53.6v1.32h.3c.33,0,.59.24.6.55s-.23.58-.56.58h-.34v1.89h.34c.33,0,.57.28.56.58,0,.29-.25.55-.56.55h-.34v1.89h.38c.32.02.54.3.52.58,0,.3-.25.54-.56.55h-.34ZM15.36,12.33c-1.19,0-2.09-.95-2.09-2.09s.92-2.05,2.07-2.05h1.25V1.69c-.02-.32-.24-.57-.57-.57H5.06v17.05h10.93c.35,0,.59-.22.61-.57v-5.28h-1.23ZM17.5,11.2v-1.89h-2.15c-.54,0-.95.44-.94.96s.41.92.94.92h2.15Z"/><path d="M13.78,5.95c-.58,1.08-1.49,1.86-2.57,2.39-.28.14-.48.14-.76,0-1.09-.52-1.99-1.31-2.56-2.37-.22-.4-.36-.82-.33-1.29.05-.77.46-1.39,1.15-1.74.71-.32,1.52-.22,2.11.25.65-.48,1.47-.59,2.2-.22.65.33,1.1,1.03,1.09,1.82,0,.42-.12.78-.33,1.16ZM11.63,4.02c-.15.1-.28.22-.4.33-.23.21-.55.22-.78.02-.14-.12-.28-.25-.43-.35-.32-.22-.75-.16-1.03.08-.26.22-.4.62-.25.99.38.95,1.16,1.71,2.09,2.15.93-.45,1.7-1.19,2.09-2.13.15-.37.03-.78-.25-1.02s-.71-.3-1.04-.07h0Z"/><path d="M13.56,14.45h-5.45c-.32,0-.55-.26-.57-.55,0-.31.23-.58.57-.58h5.43c.32,0,.55.25.57.55,0,.28-.2.58-.55.58h0Z"/><path d="M13.56,16.85h-5.45c-.32,0-.55-.26-.57-.55,0-.31.23-.58.57-.58h5.43c.32,0,.55.25.57.55,0,.28-.2.58-.55.58h0Z"/></g>
					</svg>
				</span>
				<span class="sr-only" data-sch-i18n-text="journal.header.srLabel">[[i18n.t('journal.header.srLabel')]]</span>
			</a>
		</li>
		<li class="center-menu sociotechnical-separator" aria-hidden="true"></li>
		<li class="center-menu collaboration-menu-item">
			<button id="collaboration-header-command" class="menu-shortlinks collaboration-header-command" type="button" data-animation="false" data-placement="bottom" data-trigger="hover" data-toggle="tooltip" ng-attr-data-sch-i18n-tooltip="[[collaboration.active ? 'collaboration.header.details' : 'collaboration.header.start']]" ng-click="openCollaborationFromHeader($event)" ng-keydown="collaborationCommandKeydown($event, 'header')" ng-disabled="collaborationActionUnavailable(collaboration.active ? 'details' : 'start')" ng-class="{'collaboration-header-active': collaboration.active}" aria-describedby="collaboration-header-command-status">
				<span class="sociotechnical-command-icon" aria-hidden="true">
					<svg class="sociotechnical-icon-normal" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 22.45 18.6"><path d="M22.44,14.61v-.02c-.27-2.55-1.91-4.59-4.41-5.51,1.33-1.06,1.86-2.74,1.35-4.36-.51-1.64-2.07-2.79-3.79-2.8h0c-.37,0-.66.26-.68.62,0,.18.05.35.18.48.12.13.28.2.46.2,1.49,0,2.71,1.21,2.72,2.69.01,1.49-1.19,2.71-2.68,2.73-.38,0-.67.27-.68.63,0,.18.06.35.18.47.13.13.31.21.51.21,1.65.01,3.2.69,4.26,1.85.84.93,1.29,2.02,1.3,3.15v1.04c0,.36.24.63.58.68.03,0,.05,0,.08,0,.27,0,.52-.17.64-.44v-.03s0-1.59,0-1.59Z"/><path d="M11.61,9.06c.98-.68,1.67-1.61,1.99-2.72.57-1.97-.16-4.13-1.81-5.36-1.68-1.25-3.97-1.31-5.71-.15-1.71,1.13-2.56,3.22-2.11,5.21.28,1.24,1.01,2.31,2.07,3.03C2.65,10.12.25,12.96.02,16.24c-.03.38-.02.76-.02,1.12,0,.19,0,.37,0,.56,0,.18.07.35.19.48.12.12.29.19.46.19h.02c.35,0,.63-.3.63-.66v-1.17c0-2.4,1.36-4.57,3.61-5.82,3.47-1.92,7.95-.99,10.2,2.1.8,1.1,1.22,2.41,1.22,3.8v1.11c0,.35.29.64.65.64h0c.17,0,.34-.07.47-.2.12-.12.18-.27.18-.44v-1.54c-.15-3.38-2.55-6.29-6.03-7.36ZM11.72,7.23c-.61.78-1.48,1.27-2.46,1.39-2,.24-3.81-1.18-4.07-3.17-.13-.97.13-1.94.73-2.72.6-.78,1.47-1.28,2.44-1.4.97-.13,1.94.14,2.71.73.78.6,1.28,1.47,1.4,2.45.12.97-.14,1.94-.75,2.72Z"/></svg>
					<svg class="sociotechnical-icon-hover" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 22.45 18.6"><rect fill="#f8448f" x="5.08" y="1.21" width="7.49" height="7.49" rx="3.75" ry="3.75"/><g fill="#fff"><path d="M22.44,14.61v-.02c-.27-2.55-1.91-4.59-4.41-5.51,1.33-1.06,1.86-2.74,1.35-4.36-.51-1.64-2.07-2.79-3.79-2.8h0c-.37,0-.66.26-.68.62,0,.18.05.35.18.48.12.13.28.2.46.2,1.49,0,2.71,1.21,2.72,2.69.01,1.49-1.19,2.71-2.68,2.73-.38,0-.67.27-.68.63,0,.18.06.35.18.47.13.13.31.21.51.21,1.65.01,3.2.69,4.26,1.85.84.93,1.29,2.02,1.3,3.15v1.04c0,.36.24.63.58.68.03,0,.05,0,.08,0,.27,0,.52-.17.64-.44v-.03s0-1.59,0-1.59Z"/><path d="M11.61,9.06c.98-.68,1.67-1.61,1.99-2.72.57-1.97-.16-4.13-1.81-5.36-1.68-1.25-3.97-1.31-5.71-.15-1.71,1.13-2.56,3.22-2.11,5.21.28,1.24,1.01,2.31,2.07,3.03C2.65,10.12.25,12.96.02,16.24c-.03.38-.02.76-.02,1.12,0,.19,0,.37,0,.56,0,.18.07.35.19.48.12.12.29.19.46.19h.02c.35,0,.63-.3.63-.66v-1.17c0-2.4,1.36-4.57,3.61-5.82,3.47-1.92,7.95-.99,10.2,2.1.8,1.1,1.22,2.41,1.22,3.8v1.11c0,.35.29.64.65.64h0c.17,0,.34-.07.47-.2.12-.12.18-.27.18-.44v-1.54c-.15-3.38-2.55-6.29-6.03-7.36ZM11.72,7.23c-.61.78-1.48,1.27-2.46,1.39-2,.24-3.81-1.18-4.07-3.17-.13-.97.13-1.94.73-2.72.6-.78,1.47-1.28,2.44-1.4.97-.13,1.94.14,2.71.73.78.6,1.28,1.47,1.4,2.45.12.97-.14,1.94-.75,2.72Z"/></g></svg>
				</span>
			</button>
			<span id="collaboration-header-command-status" class="sr-only">[[collaborationActionReason(collaboration.active ? 'details' : 'start')]]</span>
		</li>
		<li class="center-menu sociotechnical-separator" aria-hidden="true"></li>
		<li class="center-menu classroom-menu-item">
			<button id="scholasticad-classroom-header-command" class="menu-shortlinks sociotechnical-classroom-command" type="button" ng-click="openScholasticadClassroomComingSoon($event)" ng-keydown="scholasticadClassroomCommandKeydown($event)" ng-attr-title="[[i18n.t('classroom.title')]]" ng-attr-aria-label="[[i18n.t('classroom.title')]]">
			<span class="sociotechnical-command-icon" aria-hidden="true">
				<svg class="sociotechnical-icon-normal" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 20.86 20.86"><path d="M20.85,18.94c0-1.06-.61-2.04-1.57-2.55.32-.32.53-.75.57-1.21.05-.54-.13-1.09-.5-1.49-.37-.41-.9-.64-1.44-.64h0c-.55,0-1.07.23-1.44.64-.37.41-.55.95-.5,1.5.05.46.25.88.57,1.2-.46.25-.84.6-1.13,1.04-.28-.45-.66-.8-1.13-1.04.33-.32.53-.75.57-1.21.05-.55-.14-1.1-.52-1.51-.37-.39-.89-.62-1.42-.62h-.03c-.55,0-1.07.25-1.43.66-.36.41-.53.93-.48,1.47.04.45.25.88.57,1.2-.47.25-.84.6-1.12,1.04-.28-.45-.66-.8-1.13-1.05.51-.51.7-1.25.48-1.95-.21-.7-.81-1.22-1.53-1.34v-1.28s10.54,0,10.54,0c.3,0,.51-.18.51-.45v-1.3c0-.24-.23-.43-.44-.43h-.33V.46c0-.26-.2-.46-.45-.46H5.67c-.25,0-.45.2-.45.45v1.91c-.79.13-1.44.66-1.72,1.42-.26.73-.14,1.49.32,2.1-.57.06-1.1.31-1.51.71-.5.5-.78,1.18-.78,1.92v5.14c-.37.4-.57.93-.53,1.47.03.48.24.93.58,1.26C.62,16.9.01,17.87,0,18.93v1.5c.03.26.21.43.46.43h19.93c.13,0,.25-.05.33-.13.08-.08.13-.2.13-.32v-1.47ZM18,16.04c-.56.05-1.07-.37-1.13-.94-.03-.28.06-.57.24-.78s.44-.34.72-.36c.29-.02.56.07.77.26.2.18.33.44.35.7.04.58-.38,1.07-.95,1.12ZM17.91,16.95h.03c1.12.02,2.02.94,2.01,2.07v.94s-4.07,0-4.07,0v-1.01c0-.53.22-1.03.6-1.4.38-.38.9-.59,1.44-.59ZM13.01,16.04c-.55.05-1.07-.37-1.13-.94-.03-.28.06-.56.24-.78.18-.21.44-.34.72-.37.28-.02.55.07.76.25.21.18.34.44.36.71.04.58-.38,1.07-.95,1.12ZM12.87,16.95s.04,0,.06,0c1.09,0,1.97.84,2.03,1.94v1.07s-4.07,0-4.07,0v-1.01c0-1.07.9-1.96,1.98-1.99ZM2.97,13.96c.55,0,1.01.43,1.04.98.04.58-.39,1.07-.97,1.11-.58.05-1.06-.38-1.11-.94-.03-.29.07-.57.25-.79.19-.21.45-.34.73-.36.02,0,.04,0,.06,0ZM2.95,17.01h.02c1.12,0,2.03.93,2.02,2.06v.89H.91v-.97c0-.52.21-1.01.59-1.38.38-.38.91-.6,1.45-.6ZM4.89,15.13c.03-.6-.18-1.15-.62-1.55v-4.98c0-.26-.2-.42-.4-.45-.13-.01-.27.03-.37.12-.09.08-.14.18-.14.29v4.53c-.3-.07-.61-.06-.93.02l.02-4.69c0-.92.73-1.64,1.65-1.64h5.16s1.41-1.75,1.41-1.75c.07-.09.17-.14.29-.15.12,0,.23.02.31.09.18.16.2.41.03.61l-1.59,2.05h-1.87c-.28,0-.48.2-.48.47v5.02c-.66.2-1.18.76-1.33,1.43-.15.67.05,1.33.53,1.82-.47.25-.84.6-1.12,1.04-.28-.45-.66-.8-1.13-1.04.34-.33.55-.79.58-1.26ZM17.64,9.63h-9.37s0-1.09,0-1.09h1.69s.26-.06.34-.17l1.75-2.27c.42-.55.36-1.31-.15-1.79-.25-.24-.61-.35-.97-.35-.34.01-.64.15-.86.38-.29.32-.56.65-.81.98-.15.18-.29.37-.44.55h-1.45c.43-.6.55-1.32.33-2.02-.23-.73-.83-1.28-1.58-1.46V.9s11.51,0,11.51,0v8.73ZM6.92,4.72c-.06.51-.43.96-.92,1.1-.56.17-1.13-.02-1.47-.49-.36-.49-.33-1.16.07-1.63.26-.31.63-.47,1-.47.21,0,.42.05.62.15.49.26.76.77.7,1.33ZM8.02,16.04c-.56.06-1.07-.37-1.13-.94-.03-.28.06-.56.24-.77s.44-.35.73-.37c.03,0,.06,0,.08,0,.25,0,.48.09.67.25.21.18.34.44.36.72.04.57-.38,1.07-.95,1.12ZM5.9,19.03c0-.54.21-1.05.6-1.42.39-.38.9-.59,1.44-.59h.02c1.12.01,2.03.93,2.02,2.06v.89h-4.09v-.93ZM8.27,10.91v-.37h10.12v.37s-10.12,0-10.12,0Z"/></svg>
				<svg class="sociotechnical-icon-hover" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 20.86 20.86"><circle fill="#f8448f" cx="5.59" cy="4.63" r="1.47"/><circle fill="#f8448f" cx="8.02" cy="14.83" r="1.47"/><circle fill="#f8448f" cx="12.71" cy="14.95" r="1.47"/><circle fill="#f8448f" cx="18.05" cy="15.07" r="1.47"/><circle fill="#f8448f" cx="3.31" cy="14.86" r="1.47"/><path fill="#703c3c" d="M10.08,4.35c.22-.23.52-.37.86-.38.36,0,.72.12.97.35.5.47.57,1.24.15,1.79l-1.75,2.27c-.08.11-.3.16-.34.17h-1.69s0,1.09,0,1.09h9.37V.91H6.12s0,1.49,0,1.49c.75.18,1.35.73,1.58,1.46.22.7.1,1.42-.33,2.02h1.45c.15-.18.3-.37.44-.55.26-.33.52-.66.81-.98Z"/><path fill="#fff" d="M20.85,18.93c0-1.06-.61-2.04-1.57-2.55.32-.32.53-.75.57-1.21.05-.54-.13-1.09-.5-1.49-.37-.41-.9-.64-1.44-.64h0c-.55,0-1.07.23-1.44.64-.37.41-.55.95-.5,1.5.05.46.25.88.57,1.2-.46.25-.84.6-1.13,1.04-.28-.45-.66-.8-1.13-1.04.33-.32.53-.75.57-1.21.05-.55-.14-1.1-.52-1.51-.37-.39-.89-.62-1.42-.62h-.03c-.55,0-1.07.25-1.43.66-.36.41-.53.93-.48,1.47.04.45.25.88.57,1.2-.47.25-.84.6-1.12,1.04-.28-.45-.66-.8-1.13-1.05.51-.51.7-1.25.48-1.95-.21-.7-.81-1.22-1.53-1.34v-1.28s10.54,0,10.54,0c.3,0,.51-.18.51-.45v-1.3c0-.24-.23-.43-.44-.43h-.33V.46c0-.26-.2-.46-.45-.46H5.67c-.25,0-.45.2-.45.45v1.91c-.79.13-1.44.66-1.72,1.42-.26.73-.14,1.49.32,2.1-.57.06-1.1.31-1.51.71-.5.5-.78,1.18-.78,1.92v5.14c-.37.4-.57.93-.53,1.47.03.48.24.93.58,1.26C.62,16.9.01,17.87,0,18.93v1.5c.03.26.21.43.46.43h19.93c.13,0,.25-.05.33-.13.08-.08.13-.2.13-.32v-1.47ZM8.61,14.2c.21.18.34.44.36.72.04.57-.38,1.07-.95,1.12-.56.06-1.07-.37-1.13-.94-.03-.28.06-.56.24-.77.18-.22.44-.35.73-.37.03,0,.06,0,.08,0,.25,0,.48.09.67.25ZM11.91,4.32c-.25-.24-.61-.35-.97-.35-.34.01-.64.15-.86.38-.29.32-.56.65-.81.98-.15.18-.29.37-.44.55h-1.45c.43-.6.55-1.32.33-2.02-.23-.73-.83-1.28-1.58-1.46V.9s11.51,0,11.51,0v8.73h-9.37s0-1.09,0-1.09h1.69s.26-.06.34-.17l1.75-2.27c.42-.55.36-1.31-.15-1.79ZM18.39,10.54v.37s-10.12,0-10.12,0v-.37h10.12ZM4.6,3.71c.26-.31.63-.47,1-.47.06,0,.13.01.19.02.15.02.29.06.43.13.49.26.76.77.7,1.33-.06.51-.43.96-.92,1.1-.07.02-.13.02-.2.03-.49.07-.96-.11-1.27-.52-.36-.49-.33-1.16.07-1.63ZM2.18,14.31c.18-.21.45-.34.73-.36.02,0,.04,0,.06,0,.55,0,1.01.43,1.04.98.04.58-.39,1.07-.97,1.11-.58.05-1.06-.38-1.11-.94-.03-.29.07-.57.25-.79ZM4.99,19.96H.91v-.97c0-.52.21-1.01.59-1.38.38-.38.91-.6,1.45-.6h.02c1.12,0,2.03.93,2.02,2.06v.89ZM4.31,16.39c.34-.33.55-.79.58-1.26.03-.6-.18-1.15-.62-1.55v-4.98c0-.26-.2-.42-.4-.45-.13-.01-.27.03-.37.12-.09.08-.14.18-.14.29v4.53c-.3-.07-.61-.06-.93.02l.02-4.69c0-.92.73-1.64,1.65-1.64h5.16s1.41-1.75,1.41-1.75c.07-.09.17-.14.29-.15.12,0,.23.02.31.09.18.16.2.41.03.61l-1.59,2.05h-1.87c-.28,0-.48.2-.48.47v5.02c-.66.2-1.18.76-1.33,1.43-.15.67.05,1.33.53,1.82-.47.25-.84.6-1.12,1.04-.28-.45-.66-.8-1.13-1.04ZM9.98,19.96h-4.08v-.93c0-.54.22-1.05.6-1.42.39-.38.9-.59,1.44-.59h.02c1.12.01,2.03.93,2.02,2.06v.89ZM12.12,14.33c.18-.21.44-.34.72-.37.28-.02.55.07.76.25.21.18.34.44.36.71.04.58-.38,1.07-.95,1.12-.55.05-1.07-.37-1.13-.94-.03-.28.06-.56.24-.78ZM10.88,19.96v-1.01c0-1.07.9-1.96,1.98-1.99.02,0,.04,0,.06,0,1.09,0,1.97.84,2.03,1.94v1.07s-4.07,0-4.07,0ZM17.11,14.33c.18-.21.44-.34.72-.36.29-.02.56.07.77.26.2.18.33.44.35.7.04.58-.38,1.07-.95,1.12-.56.05-1.07-.37-1.13-.94-.03-.28.06-.57.24-.78ZM15.87,19.96v-1.01c0-.53.22-1.03.6-1.4.38-.38.9-.59,1.44-.59h.03c1.12.02,2.02.94,2.01,2.07v.94s-4.07,0-4.07,0Z"/></svg>
			</span>
			</button>
		</li>
	</div>
</div>
</div>
<div class="col-xs-2 navbar-user">
<a class="menu-shortlinks scholafabra-link" href="https://scholafabra.com/" target="_blank">
<div class="scholafabra-content">
<span class="scholafabra-text" data-sch-i18n-text="shell.goTo">[[i18n.t('shell.goTo')]]</span>
<img src="<?php echo htmlspecialchars(versioned_url('img/schola-fabra-link.png'), ENT_QUOTES, 'UTF-8'); ?>" alt="Schola Fabra" class="scholafabra-logo">
</div>
</a>
</div>
</div>
</nav>
<div id="tools-area" ng-controller="toolsController">
<div ng-attr-aria-label="[[i18n.t('accessibility.workspace.homeControls')]]" class="btn-group-vertical" role="group">
<button class="btn btn-default tools-button home" data-animation="false" data-placement="right" data-toggle="tooltip" data-sch-i18n-tooltip="viewport.home" data-tool="home" ng-click="goHome();" ng-attr-title="[[i18n.t('viewport.home')]]" ng-attr-aria-label="[[i18n.t('viewport.home')]]" type="button" style="cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><div class="home-icon-container"></div></button>
</div>
<div ng-attr-aria-label="[[i18n.t('accessibility.workspace.selectionControls')]]" class="btn-group-vertical" role="group">
<button data-animation="false" data-placement="right" data-toggle="tooltip" data-sch-i18n-tooltip="tools.pointer" ng-class=":mainBurp:{'btn':true,'btn-default':true,'pointer':true,'activeOn':$parent.activeTool == 'pointer'}" ng-click="switchTool('pointer');" ng-attr-title="[[i18n.t('tools.pointer')]]" ng-attr-aria-label="[[i18n.t('tools.pointer')]]" type="button" style="cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><div class="tool-icon-container"></div></button>
<button data-animation="false" data-placement="right" data-toggle="tooltip" data-sch-i18n-tooltip="tools.selection" ng-class=":mainBurp:{'btn':true,'btn-default':true,'marquee':true,'activeOn':$parent.activeTool == 'marquee'}" ng-click="switchTool('marquee');" ng-attr-title="[[i18n.t('tools.selection')]]" ng-attr-aria-label="[[i18n.t('tools.selection')]]" type="button" style="cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><div class="tool-icon-container"></div></button>
<button data-animation="false" data-placement="right" data-toggle="tooltip" data-sch-i18n-tooltip="tools.measure" data-tool="tape" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'tape':true,'activeOn':$parent.activeTool == 'tape'}" ng-click="toggleTapeMeasure();" ng-attr-title="[[i18n.t('tools.measure')]]" ng-attr-aria-label="[[i18n.t('tools.measure')]]" type="button" style="cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><div class="tool-icon-container"></div></button>
</div>
<div ng-attr-aria-label="[[i18n.t('accessibility.workspace.proportionControls')]]" class="btn-group-vertical" role="group">
<button data-animation="false" data-placement="right" data-toggle="tooltip" data-sch-i18n-tooltip="tools.lockProportions" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'lock-proportions':true,'lock':true,'activeOn':$parent.modelerSettings.lockProportions}" ng-click="lockProportions();" ng-attr-title="[[i18n.t('tools.lockProportions')]]" ng-attr-aria-label="[[i18n.t('tools.lockProportions')]]" type="button" style="cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><div class="tool-icon-container"></div></button>
</div>
<div ng-attr-aria-label="[[i18n.t('accessibility.workspace.workplaneControls')]]" class="btn-group-vertical" role="group">
<button data-animation="false" data-placement="right" data-toggle="tooltip" data-sch-i18n-tooltip="tools.lockWorkplane" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'lock-plane':true,'lock':true,'activeOn':$parent.lockedPlane}" ng-click="lockPlane();" ng-attr-title="[[i18n.t('tools.lockWorkplane')]]" ng-attr-aria-label="[[i18n.t('tools.lockWorkplane')]]" type="button" style="cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><div class="tool-icon-container"></div></button>
</div>
<div ng-attr-aria-label="[[i18n.t('accessibility.workspace.multiSelectControls')]]" class="btn-group-vertical" role="group">
<button data-animation="false" data-placement="right" data-toggle="tooltip" data-sch-i18n-tooltip="tools.multiSelect" data-tool="selectMultiple" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'select-multiple':true,'selectMultiple':true,'activeOn':$parent.shiftPressed}" ng-click="toggleSelectMultiple();" ng-attr-title="[[i18n.t('tools.multiSelect')]]" ng-attr-aria-label="[[i18n.t('tools.multiSelect')]]" type="button" style="cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><div class="tool-icon-container"></div></button>
</div>
<div ng-attr-aria-label="[[i18n.t('accessibility.workspace.guideControls')]]" class="btn-group-vertical" role="group">
<button data-animation="false" data-placement="right" data-toggle="tooltip" data-sch-i18n-tooltip="tools.guides" data-tool="ruler" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'ruler':true,'activeOn':$parent.ruler.visible}" ng-click="toggleRuler();" ng-attr-title="[[i18n.t('tools.guides')]]" ng-attr-aria-label="[[i18n.t('tools.guides')]]" type="button" style="cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><div class="tool-icon-container"></div></button>
</div>
<div ng-attr-aria-label="[[i18n.t('accessibility.workspace.backgroundControls')]]" class="btn-group-vertical" role="group">
<button data-animation="false" data-placement="right" data-toggle="tooltip" data-sch-i18n-tooltip="tools.backgroundImage" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'background-image':true}" ng-click="openBackgroundImageModal()" ng-attr-title="[[i18n.t('tools.backgroundImage')]]" ng-attr-aria-label="[[i18n.t('tools.backgroundImage')]]" type="button" style="cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><div class="tool-icon-container"></div></button>
</div>
<div ng-attr-aria-label="[[i18n.t('accessibility.workspace.zoomControls')]]" class="btn-group-vertical" role="group">
<button class="btn btn-default tools-button zoom-button zoom-in" data-animation="false" data-placement="right" data-toggle="tooltip" data-sch-i18n-tooltip="viewport.zoomIn" ng-click="zoomGrid('+');" ng-attr-title="[[i18n.t('viewport.zoomIn')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomIn')]]" type="button" style="cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><div class="zoom-icon-container"></div></button>
<button class="btn btn-default tools-button zoom-button zoom-out" data-animation="false" data-placement="right" data-toggle="tooltip" data-sch-i18n-tooltip="viewport.zoomOut" ng-click="zoomGrid('-');" ng-attr-title="[[i18n.t('viewport.zoomOut')]]" ng-attr-aria-label="[[i18n.t('viewport.zoomOut')]]" type="button" style="cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><div class="zoom-icon-container"></div></button>
</div>
<div ng-attr-aria-label="[[i18n.t('camera.projection.groupAria')]]" class="btn-group-vertical projection-mode-tools" role="group">
<button class="btn btn-default tools-button projection-mode" data-animation="false" data-placement="right" data-toggle="tooltip" ng-attr-data-sch-i18n-tooltip="[[ $parent.getCameraProjectionTooltipKey() ]]" ng-click="$parent.toggleCameraProjection();" type="button" style="cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><div class="projection-mode-icon"></div></button>
</div>
</div>
<div id="contextual-tools-area" ng-controller="contextualToolsController" ng-show=":mainBurp:!($parent.activeContextualTool == 'settings' && $parent.settingsObject && $parent.isInspectorV2Object($parent.settingsObject))">
<button class="contextual-selection-summary btn" type="button" ng-if=":mainBurp:($parent.selectedObjects.length > 0)" ng-click="switchTool('settings');" ng-disabled="!checkSettable()" aria-live="polite">
<span class="contextual-selection-name" ng-if=":mainBurp:($parent.selectedObjects.length == 1)">[[getContextualPrimitiveLabel()]]</span>
<span class="contextual-selection-dimensions" ng-if=":mainBurp:($parent.selectedObjects.length == 1 && getContextualDimensions())">[[getContextualDimensions()]]</span>
<span class="contextual-selection-multiple" ng-if=":mainBurp:($parent.selectedObjects.length > 1)">[[$parent.selectedObjects.length]] · [[i18n.t('tools.multiSelect')]]</span>
</button>
<div class="btn-group" role="group">
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.shapeOptions" data-tool="settings" ng-attr-aria-label="[[i18n.t('context.shapeOptions')]]" ng-attr-title="[[i18n.t('context.shapeOptions')]]" ng-class=":mainBurp:{'btn':true, 'btn-default':true, 'tools-button':true, 'settings':true, 'contextual-properties-button':true, 'disabled':!checkSettable(), 'activeOn': ($parent.activeContextualTool == 'settings')}" ng-click="switchTool('settings');" ng-show=":mainBurp:($parent.activeContextualTool != 'settings')" type="button"><span class="contextual-properties-label">[[i18n.t('context.shapeOptions')]]</span></button>
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.closeShapeOptions" data-tool="settings" ng-attr-aria-label="[[i18n.t('context.closeShapeOptions')]]" ng-attr-title="[[i18n.t('context.closeShapeOptions')]]" ng-class=":mainBurp:{'btn':true, 'btn-default':true, 'tools-button':true, 'ti-close':true, 'settings':true, 'disabled':!checkSettable(), 'activeOn': ($parent.activeContextualTool == 'settings')}" ng-click="switchTool('settings');" ng-show=":mainBurp:($parent.activeContextualTool == 'settings')" type="button"></button>
</div>
<!-- <div class="btn-group transform-control" role="group">
						<button type="button" ng-click="setTransformerMode('translate');" data-tool="translate" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'ti-move':true,'translate':true, 'disabled' : $parent.selectedObjects.length <= 0, 'activeOn':($parent.transformer.getMode() == 'translate' && $parent.transformer.object != null)}" data-toggle="tooltip" data-animation="false" data-placement="top" title="Spostamento"></button>
						<button type="button" ng-click="setTransformerMode('rotate');" data-tool="translate" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'ion-ios7-refresh-empty':true,'rotate':true, 'disabled' : (($parent.selectedObjects.length <= 0) || $parent.checkHammeredInSelected()) , 'activeOn':($parent.transformer.getMode() == 'rotate' && $parent.transformer.object != null)}" data-toggle="tooltip" data-animation="false" data-placement="top" title="[[i18n.t('meshProperties.rotation')]]"></button>
						<button type="button" ng-click="setTransformerMode('scale');" data-tool="translate" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'ti-arrows-corner':true,'scale':true, 'disabled' : (($parent.selectedObjects.length <= 0) || $parent.checkHammeredInSelected()), 'activeOn':($parent.transformer.getMode() == 'scale' && $parent.transformer.object != null)}" data-toggle="tooltip" data-animation="false" data-placement="top" title="Scalatura"></button>
					</div> -->
<div class="btn-group actions-control" role="group">
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.delete" ng-attr-aria-label="[[i18n.t('context.delete')]]" ng-attr-title="[[i18n.t('context.delete')]]" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'remove-object':true,'ti-trash':true,'disabled':$parent.selectedObjects.length &lt;= 0}" ng-click="$parent.removeObjects();" type="button"></button>
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.duplicate" ng-attr-aria-label="[[i18n.t('context.duplicate')]]" ng-attr-title="[[i18n.t('context.duplicate')]]" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'duplicate-object':true,'sc-copy':true,'disabled':$parent.selectedObjects.length &lt;= 0}" ng-click="$parent.duplicateObjects();" type="button"></button>
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.hole" ng-attr-aria-label="[[i18n.t('context.hole')]]" ng-attr-title="[[i18n.t('context.hole')]]" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'hole-object':true,'sc-empty':true,'disabled':$parent.selectedObjects.length != 1}" ng-click="$parent.holeObject()" ng-show=":mainBurp:!$parent.checkHoledObject()" type="button"></button>
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.solid" ng-attr-aria-label="[[i18n.t('context.solid')]]" ng-attr-title="[[i18n.t('context.solid')]]" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'hole-object':true,'sc-full':true,'disabled':$parent.selectedObjects.length != 1}" ng-click="$parent.holeObject()" ng-show=":mainBurp:$parent.checkHoledObject()" type="button"></button>
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.split" ng-attr-aria-label="[[i18n.t('context.split')]]" ng-attr-title="[[i18n.t('context.split')]]" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'split-object':true,'sc-split':true,'disabled':!$parent.checkSplittableObject()}" ng-click="$parent.isGeometryToolAllowed() && $parent.showSplitPanel()" type="button"></button>
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.align" ng-attr-aria-label="[[i18n.t('context.align')]]" ng-attr-title="[[i18n.t('context.align')]]" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'align-objects':true,'sc-align':true,'disabled':!$parent.checkAlignable()}" ng-click="$parent.showAlignPanel()" type="button"></button>
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.centerOnWorkplane" ng-attr-aria-label="[[i18n.t('context.centerOnWorkplane')]]" ng-attr-title="[[i18n.t('context.centerOnWorkplane')]]" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'center-object':true,'sc-centerplane':true,'disabled':!$parent.checkCenterableObject()}" ng-click="$parent.centerSelectedObjectOnWorkplane()" type="button"></button>
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.union" ng-attr-aria-label="[[i18n.t('context.union')]]" ng-attr-title="[[i18n.t('context.union')]]" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'merge-objects':true,'sc-union':true,'disabled':!checkBooleanable()}" ng-click="requestBoolean('union')" type="button"></button>
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.intersection" ng-attr-aria-label="[[i18n.t('context.intersection')]]" ng-attr-title="[[i18n.t('context.intersection')]]" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'merge-objects':true,'sc-intersection':true,'disabled':!checkIntersectable()}" ng-click="requestBoolean('intersect')" type="button"></button>
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.separate" ng-attr-aria-label="[[i18n.t('context.separate')]]" ng-attr-title="[[i18n.t('context.separate')]]" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'merge-objects':true,'sc-ungroup':true,'disabled':!$parent.isUnbooleanable()}" ng-click="unBoolObjects()" type="button"></button>
</div>
<div class="btn-group actions-control" role="group">
<button data-animation="false" data-placement="top" data-toggle="tooltip" data-sch-i18n-tooltip="context.downloadObject" ng-attr-aria-label="[[i18n.t('context.downloadObject')]]" ng-attr-title="[[i18n.t('context.downloadObject')]]" ng-class=":mainBurp:{'btn':true,'btn-default':true,'tools-button':true,'export-object':true,'ti-export':true,'disabled':$parent.selectedObjects.length &lt;= 0}" ng-click="exportSelected()" type="button"></button>
</div>
</div>
<div id="draw-area" ng-class="{'sidebar-hidden': !sidebarVisible}" ng-attr-aria-busy="[[booling || hammering || generating || blockling || importing || importingOBJ || importingSPJ || importingSVG || exactExportBusy ? 'true' : 'false']]">
<div class="camera-projection-notice" ng-class="{'visible': cameraProjectionNotice.visible}">[[cameraProjectionNotice.key ? i18n.t(cameraProjectionNotice.key) : cameraProjectionNotice.text]]</div>
<section id="project-collaboration-capsule" class="project-collaboration-capsule" ng-if="collaboration.active" ng-attr-aria-label="[[(collaboration.reminder.active ? i18n.t('collaboration.capsule.reminderAriaPrefix') : i18n.t('collaboration.capsule.ariaPrefix')) + ' ' + i18n.t('collaboration.capsule.guide') + ' ' + collaboration.guideName + '. ' + i18n.t('collaboration.capsule.reviewer') + ' ' + collaboration.reviewName + '.']]">
	<div class="collaboration-capsule-normal" ng-if="!collaboration.reminder.active">
		<div class="collaboration-role-summary">
			<span class="collaboration-role"><strong data-sch-i18n-text="collaboration.capsule.guide">[[i18n.t('collaboration.capsule.guide')]]</strong> <span class="collaboration-participant-name" title="[[collaboration.guideName]]">[[collaboration.guideName]]</span></span>
			<span class="collaboration-role-separator" aria-hidden="true">·</span>
			<span class="collaboration-role"><strong data-sch-i18n-text="collaboration.capsule.reviewer">[[i18n.t('collaboration.capsule.reviewer')]]</strong> <span class="collaboration-participant-name" title="[[collaboration.reviewName]]">[[collaboration.reviewName]]</span></span>
		</div>
	</div>
	<div class="collaboration-capsule-reminder" ng-if="collaboration.reminder.active">
		<span class="collaboration-reminder-question"><span class="collaboration-reminder-question-full" data-sch-i18n-text="collaboration.capsule.reminderQuestionFull">[[i18n.t('collaboration.capsule.reminderQuestionFull')]]</span><span class="collaboration-reminder-question-compact" data-sch-i18n-text="collaboration.capsule.reminderQuestionCompact">[[i18n.t('collaboration.capsule.reminderQuestionCompact')]]</span></span>
		<button type="button" class="btn btn-link collaboration-continue" ng-click="continueCollaboration($event)" ng-keydown="collaborationCommandKeydown($event, 'continue')" ng-attr-aria-label="[[i18n.t('collaboration.capsule.continueAria')]]"><span class="collaboration-continue-label-full" data-sch-i18n-text="collaboration.capsule.continueFull">[[i18n.t('collaboration.capsule.continueFull')]]</span><span class="collaboration-continue-label-compact" data-sch-i18n-text="collaboration.capsule.continueCompact">[[i18n.t('collaboration.capsule.continueCompact')]]</span></button>
	</div>
	<button id="collaboration-exchange" type="button" class="btn btn-link collaboration-exchange" ng-click="openCollaborationExchange($event)" ng-keydown="collaborationCommandKeydown($event, 'exchange')" ng-disabled="collaborationActionUnavailable('exchange')" aria-describedby="collaboration-exchange-status" aria-haspopup="dialog" ng-attr-aria-label="[[i18n.t('collaboration.capsule.exchange')]]" ng-attr-title="[[i18n.t('collaboration.capsule.exchange')]]"><span class="collaboration-exchange-icon ion-arrow-swap" aria-hidden="true"></span><span class="collaboration-exchange-label" data-sch-i18n-text="collaboration.capsule.exchange">[[i18n.t('collaboration.capsule.exchange')]]</span></button>
	<span id="collaboration-exchange-status" class="sr-only">[[collaborationActionReason('exchange')]]</span>
</section>
<a class="update-button" href="javascript:void(0);" ng-click="openUpdateModal();" ng-if=":updatesBurp:updatesAvailable" data-sch-i18n-text="update.availableButton"><i class="ti-announcement"></i> [[i18n.t('update.availableButton')]]</a>
<div class="project-name project-name-workspace">
<input class="form-control prname" ng-model="modelerSettings.projectName" ng-model-options="{ debounce: 100 }" ng-attr-placeholder="[[i18n.t('project.name.placeholder')]]" ng-attr-aria-label="[[i18n.t('project.name.aria')]]" type="text"/>
</div>
<div id="pyramid-settings-exit-area" ng-if=":mainBurp:activeContextualTool == 'settings' && settingsObject && isInspectorV2Object(settingsObject)"><button class="btn btn-default pyramid-settings-exit-button" type="button" ng-click="$root.$broadcast('fireSwitchTool',{tool:'settings'});" ng-attr-aria-label="[[i18n.t('meshProperties.backToModeling')]]" ng-attr-title="[[i18n.t('meshProperties.backToModeling')]]"><span class="pyramid-settings-exit-mark" aria-hidden="true">&lt;</span><span class="pyramid-settings-exit-label">[[i18n.t('meshProperties.backToModeling')]]</span></button></div>
</div>
<div id="cube-helper"></div>
<button id="sidebar-toggle" class="btn btn-default" ng-class="{'sidebar-open': sidebarVisible}" ng-click="toggleSidebar()" data-animation="false" data-placement="left" data-toggle="tooltip" data-sch-i18n-tooltip="sidebar.toggle" ng-attr-title="[[i18n.t('sidebar.toggle')]]" ng-attr-aria-label="[[i18n.t('sidebar.toggle')]]" type="button">
    <i class="ti-angle-left" ng-show="!sidebarVisible"></i>
    <i class="ti-angle-right" ng-show="sidebarVisible"></i>
</button>
<div id="sidebar" ng-class="{'sidebar-hidden': !sidebarVisible}">
<section id="diagnostic-error-panel" role="alert" aria-live="assertive" aria-labelledby="diagnostic-error-title" aria-hidden="true" hidden>
	<h2 id="diagnostic-error-title" data-sch-i18n-text="diagnostic.title">[[i18n.t('diagnostic.title')]]</h2>
	<p data-sch-i18n-text="diagnostic.intro">[[i18n.t('diagnostic.intro')]]</p>
	<p id="diagnostic-error-code"><span data-sch-i18n-text="diagnostic.errorCodePrefix">[[i18n.t('diagnostic.errorCodePrefix')]]</span> ERR-XXXXXX</p>
	<div class="diagnostic-actions">
		<button id="diagnostic-download" class="btn btn-primary" type="button" data-sch-i18n-text="diagnostic.download">[[i18n.t('diagnostic.download')]]</button>
		<button id="diagnostic-preview-toggle" class="btn btn-default" type="button" aria-controls="diagnostic-package-preview" aria-expanded="false" data-sch-i18n-text="diagnostic.preview">[[i18n.t('diagnostic.preview')]]</button>
		<button id="diagnostic-close" class="btn btn-default" type="button" data-sch-i18n-text="diagnostic.close">[[i18n.t('diagnostic.close')]]</button>
	</div>
	<div id="diagnostic-package-preview" hidden>
		<h3 data-sch-i18n-text="diagnostic.contains.title">[[i18n.t('diagnostic.contains.title')]]</h3>
		<ul><li data-sch-i18n-text="diagnostic.contains.appVersion">[[i18n.t('diagnostic.contains.appVersion')]]</li><li data-sch-i18n-text="diagnostic.contains.browserOs">[[i18n.t('diagnostic.contains.browserOs')]]</li><li data-sch-i18n-text="diagnostic.contains.errorStack">[[i18n.t('diagnostic.contains.errorStack')]]</li><li data-sch-i18n-text="diagnostic.contains.recentOperations">[[i18n.t('diagnostic.contains.recentOperations')]]</li><li data-sch-i18n-text="diagnostic.contains.timings">[[i18n.t('diagnostic.contains.timings')]]</li><li data-sch-i18n-text="diagnostic.contains.projectComplexity">[[i18n.t('diagnostic.contains.projectComplexity')]]</li></ul>
		<h3 data-sch-i18n-text="diagnostic.excludes.title">[[i18n.t('diagnostic.excludes.title')]]</h3>
		<ul><li data-sch-i18n-text="diagnostic.excludes.names">[[i18n.t('diagnostic.excludes.names')]]</li><li data-sch-i18n-text="diagnostic.excludes.journalText">[[i18n.t('diagnostic.excludes.journalText')]]</li><li data-sch-i18n-text="diagnostic.excludes.audioImages">[[i18n.t('diagnostic.excludes.audioImages')]]</li><li data-sch-i18n-text="diagnostic.excludes.geometry">[[i18n.t('diagnostic.excludes.geometry')]]</li><li data-sch-i18n-text="diagnostic.excludes.spj">[[i18n.t('diagnostic.excludes.spj')]]</li><li data-sch-i18n-text="diagnostic.excludes.autoSentData">[[i18n.t('diagnostic.excludes.autoSentData')]]</li></ul>
	</div>
	<p id="diagnostic-download-status" role="status" hidden></p>
</section>
<div class="mesh-properties">
<div aria-multiselectable="true" class="panel-group" id="sidebar-accordion" role="tablist">
<div class="panel panel-default">
<div aria-labelledby="headingOne" class="panel-collapse collapse in" id="insert" role="tabpanel">
<div class="panel-body meshes-buttons">
	<h4 class="title-sidebar" data-sch-i18n-text="sidebar.section.basicSolids">[[i18n.t('sidebar.section.basicSolids')]]</h4>
	<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="cube">
		<div class="mesh-button-image cube"></div><div class="mesh-button-label">
		<span data-sch-i18n-text="sidebar.item.cube">[[i18n.t('sidebar.item.cube')]]</span>
		</div>
	</a>
	<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="cylinder">
	<div class="mesh-button-image cylinder"></div><div class="mesh-button-label">
	<span data-sch-i18n-text="sidebar.item.cylinder">[[i18n.t('sidebar.item.cylinder')]]</span>
	</div>
	</a>
	<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="sphere">
		<div class="mesh-button-image sphere"></div><div class="mesh-button-label">
		<span data-sch-i18n-text="sidebar.item.sphere">[[i18n.t('sidebar.item.sphere')]]</span>
		</div>
	</a>
	<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="halfsphere">
		<div class="mesh-button-image halfsphere"></div><div class="mesh-button-label">
		<span data-sch-i18n-text="sidebar.item.hemisphere">[[i18n.t('sidebar.item.hemisphere')]]</span>
		</div>
	</a>
	<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="pyramid">
		<div class="mesh-button-image pyramid"></div><div class="mesh-button-label">
		<span data-sch-i18n-text="sidebar.item.pyramid">[[i18n.t('sidebar.item.pyramid')]]</span>
		</div>
	</a>
	<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="roof">
		<div class="mesh-button-image roof"></div><div class="mesh-button-label">
		<span data-sch-i18n-text="sidebar.item.roof">[[i18n.t('sidebar.item.roof')]]</span>
		</div>
	</a>
	<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="cone">
	<div class="mesh-button-image cone"></div><div class="mesh-button-label">
	<span data-sch-i18n-text="sidebar.item.cone">[[i18n.t('sidebar.item.cone')]]</span>
	</div>
	</a>
	<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="roundedroof">
		<div class="mesh-button-image roundedroof"></div><div class="mesh-button-label">
		<span data-sch-i18n-text="sidebar.item.roundedRoof">[[i18n.t('sidebar.item.roundedRoof')]]</span>
		</div>
	</a>
	<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="torus">
	<div class="mesh-button-image torus"></div><div class="mesh-button-label">
	<span data-sch-i18n-text="sidebar.item.torus">[[i18n.t('sidebar.item.torus')]]</span>
	</div>
	</a>
	<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="tubesegment">
		<div class="mesh-button-image tubesegment"></div><div class="mesh-button-label">
		<span data-sch-i18n-text="sidebar.item.tube">[[i18n.t('sidebar.item.tube')]]</span>
		</div>
		</a>
	<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="prismapoligonale">
		<div class="mesh-button-image" style="background-image: url('img/prismapoligonale.png'); background-size: contain;"></div><div class="mesh-button-label">
		<span data-sch-i18n-text="sidebar.item.polygonalPrism">[[i18n.t('sidebar.item.polygonalPrism')]]</span>
		</div>
	</a>
<a class="but" href="javascript:void(0);" ng-click="importProject()">
<div class="mesh-button-image" style="background-image: url('img/upload.png'); background-size: contain; background-repeat: no-repeat; background-position: center;"></div><div class="mesh-button-label">
<span data-sch-i18n-text="sidebar.item.import3d">[[i18n.t('sidebar.item.import3d')]]</span>
</div>
</a>
<div class="divider"></div>
<h4 class="title-sidebar" data-sch-i18n-text="sidebar.section.mathematics">[[i18n.t('sidebar.section.mathematics')]]</h4>
<a class="but plain advanced" href="javascript:void(0);" ng-mousedown="openIsometrieTool()">
<div class="mesh-button-image isometrie" ng-style="{'opacity': (selectedObjects.length > 0 ? 1 : 0.5)}"></div><div class="mesh-button-label" ng-style="{'opacity': (selectedObjects.length > 0 ? 1 : 0.5)}">
<span data-sch-i18n-text="sidebar.item.isometries">[[i18n.t('sidebar.item.isometries')]]</span>
</div>
</a>
<a class="but plain advanced" href="javascript:void(0);" ng-addgeometry-on-click="blockly">
<div class="mesh-button-image blockly"></div><div class="mesh-button-label">
<span data-sch-i18n-text="sidebar.item.generateWithCode">[[i18n.t('sidebar.item.generateWithCode')]]</span>
</div>
</a>
<div class="divider"></div>
<h4 class="title-sidebar" data-sch-i18n-text="arch.sidebar">[[i18n.t('arch.sidebar')]]</h4>
<a class="but plain" href="#" ng-click="addArch(null, $event)" data-open-arch>
<div class="mesh-button-image arch-icon" aria-hidden="true"></div>
<div class="mesh-button-label">[[i18n.t('arch.title')]]</div>
</a>
<button type="button" class="but relief-tool-button" disabled data-architecture-future="column">
    <span class="mesh-button-image column-icon" aria-hidden="true"></span>
    <span class="mesh-button-label">[[i18n.t('arch.column')]] <small>[[i18n.t('relief.unavailable')]]</small></span>
</button>
<button type="button" class="but relief-tool-button" disabled data-architecture-future="dome">
    <span class="mesh-button-image dome-icon" aria-hidden="true"></span>
    <span class="mesh-button-label">[[i18n.t('arch.dome')]] <small>[[i18n.t('relief.unavailable')]]</small></span>
</button>
<div class="divider"></div>
<h4 class="title-sidebar" data-sch-i18n-text="sidebar.section.drawing">[[i18n.t('sidebar.section.drawing')]]</h4>
<a class="but plain" href="javascript:void(0);" ng-addgeometry-on-click="spline">
<div class="mesh-button-image spline"></div><div class="mesh-button-label">
<span data-sch-i18n-text="sidebar.item.pointPath">[[i18n.t('sidebar.item.pointPath')]]</span>
</div>
</a>
<a class="but plain" href="javascript:void(0);" ng-addgeometry-on-click="lathe">
<div class="mesh-button-image lathe"></div><div class="mesh-button-label">
<span data-sch-i18n-text="sidebar.item.solidOfRevolution">[[i18n.t('sidebar.item.solidOfRevolution')]]</span>
</div>
</a>
<a class="but plain" href="javascript:void(0);" ng-addgeometry-on-click="freehand">
	<div class="mesh-button-image freehand"></div><div class="mesh-button-label">
	<span data-sch-i18n-text="sidebar.item.freehand">[[i18n.t('sidebar.item.freehand')]]</span>
	</div>
</a>
<a class="but plain" href="#" ng-click="addLine(null, $event)" data-open-line>
	<div class="mesh-button-image line-solid" aria-hidden="true"></div><div class="mesh-button-label">
	<span data-sch-i18n-text="line.title">[[i18n.t('line.title')]]</span>
	</div>
</a>
<div class="divider"></div>
<h4 class="title-sidebar" data-sch-i18n-text="sidebar.section.text">[[i18n.t('sidebar.section.text')]]</h4>
<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="text">
	<div class="mesh-button-image text"></div><div class="mesh-button-label">
		<span data-sch-i18n-text="sidebar.item.latinCharacters">[[i18n.t('sidebar.item.latinCharacters')]]</span>
	</div>
	</a>
<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="textBengaliNoto">
	<div class="mesh-button-image bengali"></div><div class="mesh-button-label">
		<span data-sch-i18n-text="sidebar.item.bengaliCharacters">[[i18n.t('sidebar.item.bengaliCharacters')]]</span>
	</div>
	</a>
<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="textArabic">
	<div class="mesh-button-image arabic"></div><div class="mesh-button-label">
		<span data-sch-i18n-text="sidebar.item.arabicCharacters">[[i18n.t('sidebar.item.arabicCharacters')]]</span>
	</div>
	</a>
<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="textChinese">
	<div class="mesh-button-image simpchinese"></div><div class="mesh-button-label">
		<span data-sch-i18n-text="sidebar.item.chineseCharacters">[[i18n.t('sidebar.item.chineseCharacters')]]</span>
	</div>
	</a>
<div class="divider"></div>
<h4 class="title-sidebar" data-sch-i18n-text="sidebar.section.readyMadeShapes">[[i18n.t('sidebar.section.readyMadeShapes')]]</h4>
<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="heart">
<div class="mesh-button-image heart"></div><div class="mesh-button-label">
<span data-sch-i18n-text="sidebar.item.heart">[[i18n.t('sidebar.item.heart')]]</span>
</div>
</a>
<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="star">
<div class="mesh-button-image star"></div><div class="mesh-button-label">
<span data-sch-i18n-text="sidebar.item.star">[[i18n.t('sidebar.item.star')]]</span>
</div>
</a>
<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="scholafabraLogo">
<div class="mesh-button-image scholafabra-logo"></div><div class="mesh-button-label">
<span data-sch-i18n-text="sidebar.item.scholafabraLogo">[[i18n.t('sidebar.item.scholafabraLogo')]]</span>
</div>
</a>
<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="ruler">
<div class="mesh-button-image ruler"></div><div class="mesh-button-label">
<span data-sch-i18n-text="sidebar.item.ruler">[[i18n.t('sidebar.item.ruler')]]</span>
</div>
</a>
<a class="but" href="javascript:void(0);" ng-addgeometry-on-click="setSquare">
<div class="mesh-button-image setsquare"></div><div class="mesh-button-label">
<span data-sch-i18n-text="sidebar.item.setSquare">[[i18n.t('sidebar.item.setSquare')]]</span>
</div>
</a>
<div class="divider"></div>
<h4 class="title-sidebar">[[i18n.t('relief.sidebar')]]</h4>
<button type="button" id="open-vector-relief" class="but relief-tool-button" ng-click="$root.$broadcast('openVectorRelief')">
    <span class="mesh-button-image relief-vector" aria-hidden="true"></span>
    <span class="mesh-button-label">[[i18n.t('relief.title')]]</span>
</button>
<button type="button" class="but relief-tool-button" disabled>
    <span class="mesh-button-image relief-luminance" aria-hidden="true"></span>
    <span class="mesh-button-label">[[i18n.t('relief.luminance')]] <small>[[i18n.t('relief.unavailable')]]</small></span>
</button>
<?php require_once __DIR__ . '/includes/depth-relief-alpha.php'; ?>
<?php if (scholasticad_depth_relief_alpha_enabled()): ?>
<a id="open-depth-relief-alpha" class="but relief-tool-button depth-relief-link" ng-href="labs/depth-relief/?lang=[[i18n.getLocale() === 'it' ? 'it' : 'en']]" target="_blank" rel="noopener" ng-keydown="$event.stopPropagation()" ng-attr-title="[[i18n.t('relief.alphaNewTab')]]">
    <span class="mesh-button-image relief-depth" aria-hidden="true"></span>
    <span class="mesh-button-label">[[i18n.t('relief.aiDepth')]] <small>[[i18n.t('relief.alpha')]]</small></span>
</a>
<?php else: ?>
<button type="button" class="but relief-tool-button" disabled>
    <span class="mesh-button-image relief-depth" aria-hidden="true"></span>
    <span class="mesh-button-label">[[i18n.t('relief.aiDepth')]] <small>[[i18n.t('relief.unavailable')]]</small></span>
</button>
<?php endif; ?>
</div>
</div>
</div>
</div>
</div>
</div>
<div id="mesh-properties-box" ng-class=":mainBurp:{'open' : $parent.activeContextualTool == 'settings', 'mesh-properties-ready' : !!meshProperties.type, 'pyramid-inspector-active' : isInspectorV2Object(actualObject)}" ng-controller="meshPropertiesController" ng-style="isInspectorV2Object(actualObject) ? {'border-left-color': meshProperties.color} : {}">
<div class="mesh-properties" ng-cloak ng-if=":mainBurp:$parent.activeContextualTool == 'settings' && meshProperties.type">
<div class="pyramid-inspector-v1 pyramid-inspector-v2" ng-attr-data-inspector-primitive="[[meshProperties.type]]" ng-if=":mainBurp:isInspectorV2Object(actualObject)">
<div class="pyramid-inspector-v1-header pyramid-inspector-v2-header"><button class="pyramid-inspector-v2-back" type="button" ng-click="$root.$broadcast('fireSwitchTool',{tool:'settings'});" ng-attr-aria-label="[[i18n.t('context.closeShapeOptions')]]" ng-attr-title="[[i18n.t('context.closeShapeOptions')]]"><span aria-hidden="true"></span></button><span class="pyramid-inspector-v2-icon" ng-class="{'setsquare-inspector-v2-icon': meshProperties.type == 'SimpleSetSquareGeometry', 'ruler-inspector-v2-icon': meshProperties.type == 'SimpleRulerGeometry', 'text-inspector-v2-icon': meshProperties.type == 'TextGeometry', 'logo-inspector-v2-icon': meshProperties.type == 'ScholafabraLogoGeometry', 'derived-mesh-inspector-v2-icon': meshProperties.drawingFamily || getDerivedMeshInspectorCapabilities(actualObject).finalMesh, 'roundedroof-inspector-v2-icon': meshProperties.type == 'RoundedroofGeometry', 'roof-inspector-v2-icon': meshProperties.type == 'RoofGeometry', 'tube-inspector-v2-icon': meshProperties.type == 'TubesegmentGeometry', 'torus-inspector-v2-icon': meshProperties.type == 'TorusGeometry', 'hemisphere-inspector-v2-icon': meshProperties.type == 'HalfsphereGeometry', 'sphere-inspector-v2-icon': meshProperties.type == 'SphereGeometry', 'star-inspector-v2-icon': meshProperties.type == 'StarGeometry', 'heart-inspector-v2-icon': meshProperties.type == 'HeartGeometry', 'cube-inspector-v2-icon': meshProperties.type == 'BoxGeometry', 'cylinder-inspector-v2-icon': meshProperties.type == 'CylinderGeometry', 'prism-inspector-v2-icon': meshProperties.type == 'PrismapoligonaleGeometry', 'cone-inspector-v2-icon': meshProperties.type == 'ConeGeometry'}" aria-hidden="true"></span><span class="pyramid-inspector-v1-kicker">[[meshProperties.drawingLabel ? i18n.t(meshProperties.drawingLabel) : getDerivedMeshInspectorCapabilities(actualObject).finalMesh ? (actualObject.name || actualObject.geometry.type) : i18n.t(meshProperties.type == 'SimpleSetSquareGeometry' ? 'sidebar.item.setSquare' : meshProperties.type == 'SimpleRulerGeometry' ? 'sidebar.item.ruler' : meshProperties.type == 'TextGeometry' ? 'sidebar.section.text' : meshProperties.type == 'ScholafabraLogoGeometry' ? 'sidebar.item.scholafabraLogo' : meshProperties.type == 'RoundedroofGeometry' ? 'sidebar.item.roundedRoof' : meshProperties.type == 'RoofGeometry' ? 'sidebar.item.roof' : meshProperties.type == 'TubesegmentGeometry' ? 'sidebar.item.tube' : meshProperties.type == 'TorusGeometry' ? 'sidebar.item.torus' : meshProperties.type == 'HalfsphereGeometry' ? 'sidebar.item.hemisphere' : meshProperties.type == 'SphereGeometry' ? 'blocklyTool.shape.sphere' : meshProperties.type == 'StarGeometry' ? 'sidebar.item.star' : meshProperties.type == 'HeartGeometry' ? 'sidebar.item.heart' : meshProperties.type == 'PrismapoligonaleGeometry' ? 'sidebar.item.polygonalPrism' : meshProperties.type == 'BoxGeometry' ? 'blocklyTool.shape.cube' : (meshProperties.type == 'CylinderGeometry' ? 'blocklyTool.shape.cylinder' : (meshProperties.type == 'ConeGeometry' ? 'blocklyTool.shape.cone' : 'blocklyTool.shape.pyramid')) )]]</span><color-picker class="pyramid-inspector-v2-color-control" color-picker-alpha="false" color-picker-case="'lower'" color-picker-format="'hex'" color-picker-on-change="updateColor($event, color)" color-picker-pos="'bottom right'" color-picker-swatch-only="true" ng-model="meshProperties.color" ng-attr-aria-label="[[i18n.t('meshProperties.color')]]" ng-attr-title="[[i18n.t('meshProperties.color')]]"></color-picker></div>
<div class="pyramid-inspector-v2-body">
<div ng-if="actualObject.geometry.canonicalDirectBeta" class="alert alert-info" role="status">Canonical Direct BETA</div>
<div ng-if="setSquareBetaError" role="alert" class="alert alert-warning">[[setSquareBetaError]]</div>
<div ng-if="getSetSquareWorkerState().pending && !getSetSquareDraftState().enabled" role="status" aria-live="polite">Aggiornamento…</div>
<section ng-if="getSetSquareDraftState().enabled" class="alert alert-info" id="setsquare-draft-prototype" aria-live="polite">
<strong>Prototipo Draft / Applica</strong>
<div ng-if="getSetSquareDraftState().state === 'COMMITTED'">Geometria applicata</div>
<div ng-if="getSetSquareDraftState().state === 'DIRTY'">Modifiche da applicare</div>
<div ng-if="getSetSquareDraftState().state === 'APPLYING'">Applicazione delle modifiche… [[(getSetSquareDraftState().elapsedMs / 1000).toFixed(1)]] s</div>
<div ng-if="getSetSquareDraftState().state === 'APPLY_FAILED'" role="alert">Impossibile applicare le modifiche. Correggi la configurazione o annulla le modifiche.</div>
<p ng-if="getSetSquareDraftState().dirty"><small>Anteprima visuale semplificata; numeri e tacche sono decorativi fino ad Applica. Salvataggio, duplicazione ed export del draft non fanno parte di questo prototipo.</small></p>
<div ng-if="getSetSquareDraftState().barrier" role="status"><p>Questa Squadretta ha modifiche da applicare.</p><button type="button" class="btn btn-primary" ng-click="confirmSetSquareDraft()">Applica ed esegui</button> <button type="button" class="btn btn-default" ng-click="cancelSetSquareBarrier()">Annulla operazione</button></div>
<div ng-if="getSetSquareDraftState().dirty"><button type="button" class="btn btn-default" ng-click="revertSetSquareDraft()">Annulla modifiche</button> <button type="button" class="btn btn-primary" ng-disabled="getSetSquareDraftState().state === 'APPLYING'" ng-click="applySetSquareDraft()">[[getSetSquareDraftState().state === 'APPLYING' ? 'Applicazione…' : 'Applica']]</button></div>
</section>
<section class="pyramid-inspector-v1-section" ng-if="measurementScaleInherited(actualObject) || actualObject.userData.freeMeasurementSolid">
<p data-measurement-status="operands" ng-if="measurementScaleInherited(actualObject)">[[i18n.t('measurement.protectedOperands')]]</p>
<p data-measurement-status="free" ng-if="actualObject.userData.freeMeasurementSolid">[[i18n.t('measurement.freeSolid')]]</p>
</section>
<section class="pyramid-inspector-v1-section" ng-if="$parent.canConvertMeasurementTool(actualObject)">
<p ng-if="measurementState(actualObject) === 'calibrated'">[[i18n.t('measurement.protected')]]</p>
<p ng-if="measurementState(actualObject) === 'unverified'">[[i18n.t('measurement.unverified')]]</p>
<button type="button" class="btn btn-default" ng-click="measurementConversion.confirm = true" ng-if="!measurementConversion.confirm">[[i18n.t('measurement.convert')]]</button>
<div ng-if="measurementConversion.confirm">
<p>[[i18n.t('measurement.confirm')]]</p>
<button type="button" class="btn btn-default" ng-click="measurementConversion.confirm = false">[[i18n.t('measurement.cancel')]]</button>
<button type="button" class="btn btn-primary" ng-click="convertMeasurementTool()">[[i18n.t('measurement.convert')]]</button>
</div>
</section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" ng-if="meshProperties.type == 'SimpleSetSquareGeometry'" ng-init="meshProperties.parameters.roundCornersEnabled = meshProperties.parameters.roundCorners > 0" aria-labelledby="ss-settings-v2-dimensions"><h4 id="ss-settings-v2-dimensions">[[i18n.t('meshProperties.section.dimensions')]]</h4>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" for="ss-type-v2">[[i18n.t('meshProperties.setSquare.type')]]</label><select id="ss-type-v2" ng-change="adjustSetSquarePreset()" class="cad-select" ng-model="meshProperties.parameters.type" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }"><option value="isosceles">[[i18n.t('meshProperties.setSquare.typeIsosceles')]]</option><option value="30-60-90">[[i18n.t('meshProperties.setSquare.typeShortLeg')]]</option><option value="60-30-90">[[i18n.t('meshProperties.setSquare.typeLongLeg')]]</option><option value="custom">[[i18n.t('meshProperties.setSquare.typeCustom')]]</option></select></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="ss-legA-v2-label" for="ss-legA-v2">[[i18n.t(setSquareLegLabel('legA'))]]</label><div class="inspector-thumb-value" inspector-thumb-value inspector-drag-on-release="meshProperties.parameters.setSquareGenerator === 'csg-v1' && meshProperties.parameters"><input class="range-slider__range" id="range-input-ss-legA" ng-attr-min="[[setSquareLegLimit('legA',0)]]" ng-attr-max="[[setSquareLegLimit('legA',1)]]" step="any" ng-init="inputRangeReset('ss-legA',meshProperties.parameters.legA);" ng-model="meshProperties.parameters.legA" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ss-legA-v2-label"/><span class="inspector-thumb-value-box"><input id="ss-legA-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.legA]]" ng-attr-min="[[setSquareLegLimit('legA',0)]]" ng-attr-max="[[setSquareLegLimit('legA',1)]]" step="any" ng-model="meshProperties.parameters.legA" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row" ng-show="meshProperties.parameters.type === 'custom'"><label class="pyramid-inspector-v1-label" id="ss-legB-v2-label" for="ss-legB-v2">[[i18n.t(setSquareLegLabel('legB'))]]</label><div class="inspector-thumb-value" inspector-thumb-value inspector-drag-on-release="meshProperties.parameters.setSquareGenerator === 'csg-v1' && meshProperties.parameters"><input class="range-slider__range" id="range-input-ss-legB" ng-attr-min="[[setSquareLegLimit('legB',0)]]" ng-attr-max="[[setSquareLegLimit('legB',1)]]" step="any" ng-init="inputRangeReset('ss-legB',meshProperties.parameters.legB);" ng-model="meshProperties.parameters.legB" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ss-legB-v2-label"/><span class="inspector-thumb-value-box"><input id="ss-legB-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.legB]]" ng-attr-min="[[setSquareLegLimit('legB',0)]]" ng-attr-max="[[setSquareLegLimit('legB',1)]]" step="any" ng-model="meshProperties.parameters.legB" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="ss-thickness-v2-label" for="ss-thickness-v2">[[i18n.t('meshProperties.setSquare.thickness')]]</label><div class="inspector-thumb-value" inspector-thumb-value inspector-drag-on-release="meshProperties.parameters.setSquareGenerator === 'csg-v1' && meshProperties.parameters"><input class="range-slider__range" id="range-input-ss-thickness" min="1" max="10" step="0.5" ng-init="inputRangeReset('ss-thickness',meshProperties.parameters.thickness);" ng-model="meshProperties.parameters.thickness" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ss-thickness-v2-label"/><span class="inspector-thumb-value-box"><input id="ss-thickness-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.thickness]]" min="1" max="10" step="0.5" ng-model="meshProperties.parameters.thickness" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="ss-withWindow-v2">[[i18n.t('meshProperties.setSquare.innerWindow')]]</label><input class="cad-choice" id="ss-withWindow-v2" type="checkbox" ng-model="meshProperties.parameters.withWindow"/></div>
<div class="pyramid-inspector-v1-dimension-row" ng-show="meshProperties.parameters.withWindow"><label class="pyramid-inspector-v1-label" id="ss-border-v2-label" for="ss-border-v2">[[i18n.t('meshProperties.setSquare.frame')]]</label><div class="inspector-thumb-value" inspector-thumb-value inspector-drag-on-release="meshProperties.parameters.setSquareGenerator === 'csg-v1' && meshProperties.parameters"><input class="range-slider__range" id="range-input-ss-border" min="5" max="30" step="1" ng-init="inputRangeReset('ss-border',meshProperties.parameters.border);" ng-model="meshProperties.parameters.border" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ss-border-v2-label"/><span class="inspector-thumb-value-box"><input id="ss-border-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.border]]" min="5" max="30" step="1" ng-model="meshProperties.parameters.border" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="ss-showNumbers-v2">[[i18n.t('meshProperties.parameter.showNumbers')]]</label><input class="cad-choice" id="ss-showNumbers-v2" type="checkbox" ng-model="meshProperties.parameters.showNumbers" ng-disabled="meshPropertiesBusy"/></div>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="ss-negativeMarks-v2">[[i18n.t('meshProperties.measurement.negativeMarksNumbers')]]</label><input class="cad-choice" id="ss-negativeMarks-v2" type="checkbox" ng-model="meshProperties.parameters.negativeMarks"/></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" for="ss-markSide-v2">[[i18n.t('meshProperties.setSquare.notchedSides')]]</label><select id="ss-markSide-v2" class="cad-select" ng-model="meshProperties.parameters.markSide" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }"><option value="A+B">[[i18n.t('meshProperties.setSquare.notchedSidesBoth')]]</option><option value="legA">[[i18n.t('meshProperties.setSquare.notchedSidesA')]]</option><option value="legB">[[i18n.t('meshProperties.setSquare.notchedSidesB')]]</option></select></div>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="ss-enableChamfer-v2">[[i18n.t('meshProperties.measurement.notchGroove')]]</label><input class="cad-choice" id="ss-enableChamfer-v2" type="checkbox" ng-model="meshProperties.parameters.enableChamfer"/></div>
<div class="pyramid-inspector-v1-dimension-row" ng-show="meshProperties.parameters.enableChamfer"><label class="pyramid-inspector-v1-label" id="ss-chamferDepth-v2-label" for="ss-chamferDepth-v2">[[i18n.t('meshProperties.measurement.notchGrooveDepth')]]</label><div class="inspector-thumb-value" inspector-thumb-value inspector-drag-on-release="meshProperties.parameters.setSquareGenerator === 'csg-v1' && meshProperties.parameters"><input class="range-slider__range" id="range-input-ss-chamferDepth" min="2" max="5" step="0.5" ng-attr-max="[[actualObject.geometry.canonicalDirectBeta ? ((meshProperties.parameters.legA &lt; meshProperties.parameters.legB ? meshProperties.parameters.legA : meshProperties.parameters.legB) + 10) / 4 : 5]]" ng-attr-step="[[actualObject.geometry.canonicalDirectBeta ? 'any' : '0.5']]" ng-init="inputRangeReset('ss-chamferDepth',meshProperties.parameters.chamferDepth);" ng-model="meshProperties.parameters.chamferDepth" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ss-chamferDepth-v2-label"/><span class="inspector-thumb-value-box"><input id="ss-chamferDepth-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.chamferDepth]]" min="2" max="5" step="0.5" ng-attr-max="[[actualObject.geometry.canonicalDirectBeta ? ((meshProperties.parameters.legA &lt; meshProperties.parameters.legB ? meshProperties.parameters.legA : meshProperties.parameters.legB) + 10) / 4 : 5]]" ng-attr-step="[[actualObject.geometry.canonicalDirectBeta ? 'any' : '0.5']]" ng-model="meshProperties.parameters.chamferDepth" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
</section>

<section class="pyramid-inspector-v1-section ss-reference" ng-repeat="triangle in setSquareReference() track by $index" aria-labelledby="ss-reference-title">
<h4 id="ss-reference-title">[[i18n.t('meshProperties.setSquare.reference')]]</h4>
<button type="button" class="ss-reference-info" aria-controls="ss-reference-note" ng-attr-aria-expanded="[[!!infoVisible]]"
    ng-attr-aria-label="[[i18n.t('meshProperties.setSquare.referenceInfo')]]" ng-click="infoVisible = !infoVisible"
    ng-keydown="($event.key === 'Enter' || $event.key === ' ') && ($event.preventDefault() || $event.stopPropagation() || (infoVisible = !infoVisible))">i</button>
<div class="ss-reference-intro">
<h5>[[i18n.t('meshProperties.setSquare.referenceSubtitle')]]</h5>
<p>[[i18n.t('meshProperties.setSquare.referenceIntro')]]</p>
</div>
<p class="round-ideal-label">[[i18n.t('meshProperties.setSquare.referenceProvenance')]]</p>
<p id="ss-reference-note" class="ss-reference-note" ng-show="infoVisible">[[i18n.t('meshProperties.setSquare.referenceNote')]]</p>
<div class="ss-reference-overview">
<svg ng-attr-style="[[squareSceneEdit.constructionStyle]]" class="ss-reference-diagram py-diagram" ng-class="{'construction-active':squareSceneEdit.highlight === 'square-pythagoras'}" viewBox="0 0 172 142" role="img" aria-labelledby="ss-diagram-title">
<title id="ss-diagram-title">[[i18n.t('meshProperties.setSquare.referenceDiagram')]]</title>
<path ng-class="{'construction-outline':squareSceneEdit.highlight === 'square-pythagoras'}" class="ss-diagram-outline" ng-attr-d="M [[triangle.diagram.left]] [[triangle.diagram.top]] V [[triangle.diagram.base]] H [[triangle.diagram.right]] Z"/>
<?php $surfacePattern = 'lesson-square-ideal-area'; require __DIR__ . '/includes/geometry-lesson-surface-pattern.php'; ?>
<path ng-if="squareSceneEdit.highlight === 'square-area'" class="lesson-region-svg lesson-reference-dashed"
    fill="url(#lesson-square-ideal-area)" opacity=".55"
    ng-attr-d="M [[triangle.diagram.left]] [[triangle.diagram.top]] V [[triangle.diagram.base]] H [[triangle.diagram.right]] Z"/>
<g ng-if="squareSceneEdit.highlight === 'square-pythagoras'">
<path class="construction-edge construction-side-0" ng-attr-d="M [[triangle.diagram.left]] [[triangle.diagram.base]] H [[triangle.diagram.right]]"/>
<path class="construction-edge construction-side-1" ng-attr-d="M [[triangle.diagram.left]] [[triangle.diagram.base]] V [[triangle.diagram.top]]"/>
<path class="construction-edge construction-side-2" ng-attr-d="M [[triangle.diagram.left]] [[triangle.diagram.top]] L [[triangle.diagram.right]] [[triangle.diagram.base]]"/>
</g>
<path class="ss-diagram-right-angle" ng-attr-d="M [[triangle.diagram.left]] [[triangle.diagram.base-9]] h 9 v 9"/>
<path ng-if="squareSceneEdit.highlight === 'a'" class="py-measure py-active lesson-reference-dashed" ng-attr-d="M [[triangle.diagram.left]] [[triangle.diagram.base]] H [[triangle.diagram.right]]"/>
<path ng-if="squareSceneEdit.highlight === 'b'" class="py-measure py-active lesson-reference-dashed" ng-attr-d="M [[triangle.diagram.left]] [[triangle.diagram.base]] V [[triangle.diagram.top]]"/>
<path ng-if="squareSceneEdit.highlight === 'c'" class="py-measure py-active lesson-reference-dashed" ng-attr-d="M [[triangle.diagram.left]] [[triangle.diagram.top]] L [[triangle.diagram.right]] [[triangle.diagram.base]]"/>
<text class="ss-diagram-side construction-label construction-side-0" text-anchor="middle" ng-attr-x="[[triangle.diagram.midX]]" ng-attr-y="[[triangle.diagram.base+17]]">a</text>
<text class="ss-diagram-side construction-label construction-side-1" text-anchor="end" ng-attr-x="[[triangle.diagram.left-8]]" ng-attr-y="[[triangle.diagram.midY+4]]">b</text>
<text class="ss-diagram-side construction-label construction-side-2" ng-attr-x="[[triangle.diagram.midX+6]]" ng-attr-y="[[triangle.diagram.midY-5]]">c</text>
<text class="ss-diagram-angle" text-anchor="middle" ng-attr-x="[[triangle.diagram.right+12]]" ng-attr-y="[[triangle.diagram.base+3]]">α</text>
<text class="ss-diagram-angle" text-anchor="middle" ng-attr-x="[[triangle.diagram.left]]" ng-attr-y="[[triangle.diagram.top-7]]">β</text>
</svg>
<dl class="ss-reference-values">
<?php foreach (['a'=>'a','b'=>'b','c'=>'hypotenuse'] as $symbol=>$key): ?>
<dt>
<button ng-if="getSquareSceneLesson()" type="button" class="py-measure-select" ng-click="toggleSquareSceneMeasure('<?= $symbol ?>')" ng-attr-aria-pressed="[[squareSceneEdit.highlight === '<?= $symbol ?>']]">[[i18n.t('meshProperties.setSquare.<?= $key === 'hypotenuse' ? 'hypotenuse' : 'referenceLeg' ?>')]]&nbsp;<var><?= $symbol ?></var></button>
<span ng-if="!getSquareSceneLesson()">[[i18n.t('meshProperties.setSquare.<?= $key === 'hypotenuse' ? 'hypotenuse' : 'referenceLeg' ?>')]]&nbsp;<var><?= $symbol ?></var></span>
</dt><dd>[[formatLessonResult(triangle.<?= $key ?>)]] <span>mm</span></dd>
<?php endforeach; ?>
<dt>[[i18n.t('meshProperties.setSquare.referenceAngle')]]&nbsp;<var>α</var></dt><dd>[[formatLessonResult(triangle.angle)]] <span>°</span></dd>
<dt>[[i18n.t('meshProperties.setSquare.referenceAngle')]]&nbsp;<var>β</var></dt><dd>[[formatLessonResult(triangle.otherAngle)]] <span>°</span></dd>
<dt><button ng-if="getSquareSceneLesson()" type="button" class="py-measure-select"
    ng-click="toggleSquareSceneMeasure('square-area')" ng-attr-aria-pressed="[[squareSceneEdit.highlight === 'square-area']]">
[[i18n.t('meshProperties.setSquare.referenceTriangleArea')]]&nbsp;<var>S</var></button>
<span ng-if="!getSquareSceneLesson()">[[i18n.t('meshProperties.setSquare.referenceArea')]]&nbsp;<var>S</var></span></dt>
<dd>[[formatLessonResult(triangle.area)]] <span>mm²</span></dd>
</dl>
</div>
<?php $referenceEdit = 'squareSceneEdit'; require __DIR__ . '/includes/geometry-lesson-reference-note.php'; ?>
<p class="lesson-rounding-note" ng-if="squareSceneEdit.highlight === 'square-area'">
[[i18n.t('meshProperties.setSquare.referenceNote')]]
</p>
<p class="ss-reference-history" ng-if="!triangle.outerContract">[[i18n.t('meshProperties.setSquare.referenceHistorical')]]</p>
<?php require __DIR__ . '/includes/setsquare-geometry-dimension.php'; ?>
<details class="pyramid-inspector-v1-advanced ss-reference-disclosure ss-reference-formulas">
<summary>[[i18n.t('meshProperties.setSquare.formulas')]]</summary>
<?php require __DIR__ . '/includes/geometry-lesson-rounding.php'; ?>
<div class="ss-formula">
<h5>[[i18n.t('meshProperties.setSquare.referencePythagoras')]]</h5>
<div ng-if="getSquareSceneLesson()"><?php $constructionEdit = 'squareSceneEdit'; $constructionId = 'square-pythagoras'; $constructionLabel = 'a, b, c'; require __DIR__ . '/includes/geometry-lesson-construction-button.php'; ?></div>
<div class="ss-formula-rule"><math><mi>c</mi><mo>=</mo><msqrt><mrow><msup><mi>a</mi><mn>2</mn></msup><mo>+</mo><msup><mi>b</mi><mn>2</mn></msup></mrow></msqrt></math></div>
<div class="ss-formula-application">
<math><mi>c</mi><mo>[[referenceEquality(triangle.a,triangle.b)]]</mo><msqrt><mrow><msup><mn>[[formatLessonOperand(triangle.a)]]</mn><mn>2</mn></msup><mo>+</mo><msup><mn>[[formatLessonOperand(triangle.b)]]</mn><mn>2</mn></msup></mrow></msqrt></math>
<strong>[[referenceEquality(triangle.a,triangle.b,triangle.hypotenuse)]] [[formatLessonOperand(triangle.hypotenuse)]] mm</strong>
</div>
</div>
<div class="ss-formula">
<h5>[[i18n.t('meshProperties.setSquare.referenceTriangleArea')]]</h5>
<div class="ss-formula-rule"><math><mi>S</mi><mo>=</mo><mfrac><mrow><mi>a</mi><mo>×</mo><mi>b</mi></mrow><mn>2</mn></mfrac></math></div>
<div class="ss-formula-application">
<math><mi>S</mi><mo>[[referenceEquality(triangle.a,triangle.b)]]</mo><mfrac><mrow><mn>[[formatLessonOperand(triangle.a)]]</mn><mo>×</mo><mn>[[formatLessonOperand(triangle.b)]]</mn></mrow><mn>2</mn></mfrac></math>
<strong>[[referenceEquality(triangle.a,triangle.b,triangle.area)]] [[formatLessonOperand(triangle.area)]] mm²</strong>
</div>
</div>
<div class="ss-formula" ng-if="triangle.relation">
<h5>[[i18n.t('meshProperties.setSquare.referencePresetRelations')]]</h5>
<div class="ss-formula-rule" ng-switch="triangle.relation">
<math ng-switch-when="isosceles"><mi>a</mi><mo>=</mo><mi>b</mi><mo>,</mo><mspace width="0.5em"/><mi>c</mi><mo>=</mo><mi>a</mi><msqrt><mn>2</mn></msqrt></math>
<math ng-switch-when="30-60-90"><mi>a</mi><mo>=</mo><mi>b</mi><msqrt><mn>3</mn></msqrt><mo>,</mo><mspace width="0.5em"/><mi>c</mi><mo>=</mo><mn>2</mn><mi>b</mi></math>
<math ng-switch-when="60-30-90"><mi>b</mi><mo>=</mo><mi>a</mi><msqrt><mn>3</mn></msqrt><mo>,</mo><mspace width="0.5em"/><mi>c</mi><mo>=</mo><mn>2</mn><mi>a</mi></math>
</div>
<div class="ss-formula-application" ng-switch="triangle.relation">
<math ng-switch-when="isosceles"><mi>a</mi><mo>=</mo><mi>b</mi></math>
<math ng-switch-when="30-60-90"><mi>a</mi><mo>[[referenceEquality(triangle.b)]]</mo><mn>[[formatLessonOperand(triangle.b)]]</mn><msqrt><mn>3</mn></msqrt></math>
<math ng-switch-when="60-30-90"><mi>b</mi><mo>[[referenceEquality(triangle.a)]]</mo><mn>[[formatLessonOperand(triangle.a)]]</mn><msqrt><mn>3</mn></msqrt></math>
<strong>[[referenceEquality(triangle.a,triangle.b)]] [[formatLessonOperand(triangle.relation==='60-30-90' ? triangle.b : triangle.a)]] mm</strong>
</div>
<div class="ss-formula-application">
<math ng-if="triangle.relation==='isosceles'"><mi>c</mi><mo>[[referenceEquality(triangle.a)]]</mo><mn>[[formatLessonOperand(triangle.a)]]</mn><msqrt><mn>2</mn></msqrt></math>
<math ng-if="triangle.relation==='30-60-90'"><mi>c</mi><mo>[[referenceEquality(triangle.b)]]</mo><mn>2</mn><mo>×</mo><mn>[[formatLessonOperand(triangle.b)]]</mn></math>
<math ng-if="triangle.relation==='60-30-90'"><mi>c</mi><mo>[[referenceEquality(triangle.a)]]</mo><mn>2</mn><mo>×</mo><mn>[[formatLessonOperand(triangle.a)]]</mn></math>
<strong>[[referenceEquality(triangle.a,triangle.b,triangle.hypotenuse)]] [[formatLessonOperand(triangle.hypotenuse)]] mm</strong>
</div>
</div>
</details>
</section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" ng-if="meshProperties.type == 'SimpleRulerGeometry'" ng-init="meshProperties.parameters.roundCornersEnabled = meshProperties.parameters.roundCorners > 0" aria-labelledby="ruler-settings-v2-dimensions"><h4 id="ruler-settings-v2-dimensions">[[i18n.t('meshProperties.section.dimensions')]]</h4>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="ruler-length-v2-label" for="ruler-length-v2">[[translateLabel("length")]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-rulerlength" max="300" min="10" ng-init="inputRangeReset('rulerlength',meshProperties.parameters.length);" ng-model="meshProperties.parameters.length" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" step="10" numeric-range-model type="range" aria-labelledby="ruler-length-v2-label"/><span class="inspector-thumb-value-box"><input id="ruler-length-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.length]]" max="300" min="10" ng-model="meshProperties.parameters.length" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" step="10" type="number"><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="ruler-width-v2-label" for="ruler-width-v2">[[translateLabel("width")]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-rulerwidth" max="60" min="15" ng-init="meshProperties.parameters.width = (meshProperties.parameters.width === undefined || meshProperties.parameters.width === null) ? 25 : meshProperties.parameters.width; inputRangeReset('rulerwidth',meshProperties.parameters.width);" ng-model="meshProperties.parameters.width" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" step="1" numeric-range-model type="range" aria-labelledby="ruler-width-v2-label"/><span class="inspector-thumb-value-box"><input id="ruler-width-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.width]]" max="60" min="15" ng-model="meshProperties.parameters.width" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" step="1" type="number"><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="ruler-height-v2-label" for="ruler-height-v2">[[translateLabel("height")]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-rulerheight" min="1" max="10" step="0.5" ng-init="meshProperties.parameters.height = meshProperties.parameters.height || 2.5; inputRangeReset('rulerheight',meshProperties.parameters.height);" ng-model="meshProperties.parameters.height" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ruler-height-v2-label"/><span class="inspector-thumb-value-box"><input id="ruler-height-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.height]]" min="1" max="10" step="0.5" ng-model="meshProperties.parameters.height" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="ruler-showNumbers-v2">[[translateLabel("showNumbers")]]</label><div class="checkbox"><label><input id="ruler-showNumbers-v2" type="checkbox" ng-model="meshProperties.parameters.showNumbers" ng-disabled="meshPropertiesBusy" ng-init="meshProperties.parameters.showNumbers = meshProperties.parameters.showNumbers !== undefined ? meshProperties.parameters.showNumbers : false"><span class="checkbox-material"><span class="check"></span></span></label></div></div>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="ruler-reversed-v2">[[i18n.t('meshProperties.ruler.topScale')]]</label><div class="checkbox"><label><input id="ruler-reversed-v2" type="checkbox" ng-model="meshProperties.parameters.reversed" ng-init="meshProperties.parameters.reversed = meshProperties.parameters.reversed !== undefined ? meshProperties.parameters.reversed : false"><span class="checkbox-material"><span class="check"></span></span></label></div></div>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="ruler-negativeMarks-v2">[[i18n.t('meshProperties.measurement.negativeMarksNumbers')]]</label><div class="checkbox"><label><input id="ruler-negativeMarks-v2" type="checkbox" ng-model="meshProperties.parameters.negativeMarks" ng-init="meshProperties.parameters.negativeMarks = meshProperties.parameters.negativeMarks !== undefined ? meshProperties.parameters.negativeMarks : false"><span class="checkbox-material"><span class="check"></span></span></label></div></div>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="ruler-enableChamfer-v2">[[i18n.t('meshProperties.measurement.notchGroove')]]</label><div class="checkbox"><label><input id="ruler-enableChamfer-v2" type="checkbox" ng-model="meshProperties.parameters.enableChamfer" ng-init="meshProperties.parameters.enableChamfer = meshProperties.parameters.enableChamfer !== undefined ? meshProperties.parameters.enableChamfer : false"><span class="checkbox-material"><span class="check"></span></span></label></div></div>
<div class="pyramid-inspector-v1-dimension-row" ng-show="meshProperties.parameters.enableChamfer"><label class="pyramid-inspector-v1-label" id="ruler-chamferDepth-v2-label" for="ruler-chamferDepth-v2">[[i18n.t('meshProperties.measurement.notchGrooveDepth')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-chamferDepth" min="2" max="5" step="0.5" ng-init="meshProperties.parameters.chamferDepth = meshProperties.parameters.chamferDepth || 3; inputRangeReset('chamferDepth',meshProperties.parameters.chamferDepth);" ng-model="meshProperties.parameters.chamferDepth" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ruler-chamferDepth-v2-label"/><span class="inspector-thumb-value-box"><input id="ruler-chamferDepth-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.chamferDepth]]" min="2" max="5" step="0.5" ng-model="meshProperties.parameters.chamferDepth" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
</section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary text-settings-v2" ng-if="meshProperties.type == 'TextGeometry'" aria-labelledby="text-settings-v2-content"><h4 id="text-settings-v2-content">[[translateLabel("text")]]</h4>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" for="text-content-v2">[[translateLabel("text")]]</label><input id="text-content-v2" class="form-control" ng-model="meshProperties.textParams.text" type="text"/></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="text-size-v2-label" for="text-size-v2">[[translateLabel("size")]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-size1" min="0" ng-init="inputRangeReset('size1',meshProperties.textParams.size);" ng-model="meshProperties.textParams.size" step="1" type="range" aria-labelledby="text-size-v2-label"/><span class="inspector-thumb-value-box"><input id="text-size-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.textParams.size]]" min="0" ng-model="meshProperties.textParams.size" step="1" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="text-height-v2-label" for="text-height-v2">[[translateLabel("height")]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-height2" max="[[$parent.modelerSettings.maxPlaneHeight]]" min="0" ng-init="inputRangeReset('height2',meshProperties.textParams.height);" ng-model="meshProperties.textParams.height" step="1" type="range" aria-labelledby="text-height-v2-label"/><span class="inspector-thumb-value-box"><input id="text-height-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.textParams.height]]" max="[[$parent.modelerSettings.maxPlaneHeight]]" min="0" ng-model="meshProperties.textParams.height" step="1" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" for="text-fontName-v2">[[translateLabel("font")]]</label><select id="text-fontName-v2" class="cad-select" ng-model="meshProperties.textParams.fontName">
<option ng-repeat="(name,fontProp) in getFilteredFonts() track by name" value="[[name]]">[[fontProp.name]]</option>
</select></div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="objLength(fonts[meshProperties.textParams.fontName].weights) &gt; 1"><label class="pyramid-inspector-v1-label" for="text-fontWeight-v2">[[translateLabel("weight")]]</label><select id="text-fontWeight-v2" class="cad-select" ng-model="::meshProperties.textParams.fontWeight">
<option ng-repeat="(name,label) in fonts[meshProperties.textParams.fontName].weights track by name" value="[[::name]]">[[i18n.t(label)]]</option>
</select></div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="objLength(fonts[meshProperties.textParams.fontName].styles) &gt; 0"><label class="pyramid-inspector-v1-label" for="text-fontStyle-v2">[[translateLabel("style")]]</label><select id="text-fontStyle-v2" class="cad-select" ng-model="::meshProperties.textParams.fontStyle">
<option ng-repeat="(name,label) in fonts[meshProperties.textParams.fontName].styles track by name" value="[[::name]]">[[i18n.t(label)]]</option>
</select></div>
</section>
<?php include __DIR__ . '/includes/vector-relief-settings.php'; ?>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" aria-labelledby="arch-inspector-shape" ng-if="meshProperties.drawingFamily === 'arch'">
    <h4 id="arch-inspector-shape">[[i18n.t('arch.family.' + actualObject.geometry.parameters.family)]]</h4>
    <p>[[i18n.t('arch.nominal')]]</p>
    <dl class="arch-inspector-dimensions">
        <div><dt>[[i18n.t('arch.span')]]</dt><dd>[[actualObject.geometry.parameters.span | number:2]] mm</dd></div>
        <div><dt>[[i18n.t('arch.rise')]]</dt><dd>[[ (actualObject.geometry.parameters.rise || actualObject.geometry.parameters.span / 2) | number:2 ]] mm</dd></div>
        <div ng-if="actualObject.geometry.parameters.mode !== 'opening'"><dt>[[i18n.t('arch.thickness')]]</dt><dd>[[actualObject.geometry.parameters.thickness | number:2]] mm</dd></div>
        <div ng-if="actualObject.geometry.parameters.mode === 'opening'"><dt>[[i18n.t('arch.leg')]]</dt><dd>[[actualObject.geometry.parameters.leg | number:2]] mm</dd></div>
        <div><dt>[[i18n.t('arch.depth')]]</dt><dd>[[actualObject.geometry.parameters.depth | number:2]] mm</dd></div>
    </dl>
    <button class="btn drawing-source-button" type="button" data-edit-arch
        ng-click="openArchSourceEditor($event)" ng-disabled="!canEditArch(actualObject)">[[i18n.t('arch.edit')]]</button>
</section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" aria-labelledby="line-inspector-shape"
    ng-if="meshProperties.drawingFamily === 'line'">
    <h4 id="line-inspector-shape">[[i18n.t('meshProperties.section.shape')]]</h4>
    <p>[[i18n.t('line.nominal')]]</p>
    <dl class="arch-inspector-dimensions">
        <div><dt>[[i18n.t('line.workPlane')]]</dt><dd>[[actualObject.geometry.parameters.plane]]</dd></div>
        <div><dt>[[i18n.t('line.elevation')]]</dt><dd>[[actualObject.geometry.parameters.elevation | number:3]] mm</dd></div>
        <div><dt>[[i18n.t('line.length')]]</dt><dd>[[lineSourceLength(actualObject) | number:3]] mm</dd></div>
        <div><dt>[[i18n.t('line.width')]]</dt><dd>[[actualObject.geometry.parameters.width | number:3]] mm</dd></div>
        <div><dt>[[i18n.t('line.height')]]</dt><dd>[[actualObject.geometry.parameters.height | number:3]] mm</dd></div>
    </dl>
    <button class="btn drawing-source-button" type="button" data-edit-line
        ng-click="openLineSourceEditor($event)" ng-disabled="!canEditLine(actualObject)">[[i18n.t('line.edit')]]</button>
</section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" aria-labelledby="drawing-inspector-shape" ng-if="meshProperties.drawingEditable || meshProperties.drawingFamily === 'spline' || meshProperties.drawingFamily === 'freehand' || meshProperties.drawingFamily === 'lathe'">
<h4 id="drawing-inspector-shape">[[i18n.t('meshProperties.section.shape')]]</h4>
<div class="slice-preview-svg drawing-thumbnail" ng-class="{'drawing-thumbnail-freehand': meshProperties.drawingFamily === 'freehand'}" ng-if="meshProperties.drawingPreview" ng-attr-aria-label="[[i18n.t('meshProperties.solidSection')]]"><div class="canvas"></div></div>
<div class="drawing-source-action" ng-if="meshProperties.drawingFamily === 'spline'">
<button type="button" class="btn drawing-source-button" data-edit-spline-source ng-click="openSplineSourceEditor()" ng-disabled="!meshProperties.splineSourceEditable || !canOpenSplineSourceEditor()">[[i18n.t('geometryEditors.spline.editDrawing')]]</button>
<p class="text-muted small" ng-if="!meshProperties.splineSourceEditable || !canOpenSplineSourceEditor()">[[i18n.t('geometryEditors.spline.editError.unavailable')]]</p>
</div>
<div class="drawing-source-action" ng-if="meshProperties.drawingFamily === 'freehand'">
<button type="button" class="btn drawing-source-button" data-edit-freehand-source ng-click="openFreehandSourceEditor()" ng-disabled="!meshProperties.freehandSourceEditable">[[i18n.t('geometryEditors.freehand.editDrawing')]]</button>
<p class="text-muted small" ng-if="!meshProperties.freehandSourceEditable">[[i18n.t('geometryEditors.freehand.editError.unavailable')]]</p>
</div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.drawingFamily === 'spline' && meshProperties.splineDepthEditable">
<label class="pyramid-inspector-v1-label" id="drawing-depth-label" for="drawing-depth">[[i18n.t('geometryEditors.spline.extrusionLength')]]</label>
<div class="inspector-thumb-value" inspector-thumb-value>
<input class="range-slider__range" min="1" max="200" step="0.1" ng-model="meshProperties.parameters.options.depth" ng-change="noteDrawingSettingsEdit()" aria-labelledby="drawing-depth-label" type="range"/>
<span class="inspector-thumb-value-box"><input id="drawing-depth" class="inspector-thumb-value-number" min="1" max="200" step="0.1" ng-model="meshProperties.parameters.options.depth" ng-change="noteDrawingSettingsEdit()" type="number"/></span>
</div>
</div>
<div class="drawing-source-action" ng-if="meshProperties.drawingFamily === 'lathe'">
<button type="button" class="btn drawing-source-button" data-edit-lathe-source ng-click="openLatheSourceEditor()" ng-disabled="!meshProperties.latheSourceEditable">[[i18n.t('geometryEditors.lathe.editDrawing')]]</button>
<p class="text-muted small" ng-if="!meshProperties.latheSourceEditable">[[i18n.t('geometryEditors.lathe.editError.unavailable')]]</p>
</div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.drawingFamily === 'lathe' && meshProperties.drawingEditable">
<label class="pyramid-inspector-v1-label" id="drawing-segments-label" for="drawing-segments">[[translateLabel('segments')]]</label>
<div class="inspector-thumb-value" inspector-thumb-value>
<input class="range-slider__range" min="3" max="100" step="1" ng-model="meshProperties.parameters.segments" ng-change="noteDrawingSettingsEdit()" aria-labelledby="drawing-segments-label" type="range"/>
<span class="inspector-thumb-value-box"><input id="drawing-segments" class="inspector-thumb-value-number" min="3" max="100" step="1" ng-model="meshProperties.parameters.segments" ng-change="noteDrawingSettingsEdit()" type="number"/></span>
</div>
</div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.drawingFamily === 'freehand' && meshProperties.drawingEditable">
<label class="pyramid-inspector-v1-label" id="drawing-smoothness-label" for="drawing-smoothness">[[i18n.t('geometryEditors.settings.rounding')]]</label>
<div class="inspector-thumb-value" inspector-thumb-value>
<input class="range-slider__range" min="0" ng-attr-max="[[meshProperties.freehandSourceEditable ? 1 : 5]]" step="0.01" ng-model="meshProperties.smoothness" ng-change="noteDrawingSettingsEdit()" aria-labelledby="drawing-smoothness-label" type="range"/>
<span class="inspector-thumb-value-box"><input id="drawing-smoothness" class="inspector-thumb-value-number" min="0" ng-attr-max="[[meshProperties.freehandSourceEditable ? 1 : 5]]" step="0.01" ng-model="meshProperties.smoothness" ng-change="noteDrawingSettingsEdit()" type="number"/></span>
</div>
</div>
<h5 ng-if="meshProperties.drawingFamily === 'freehand' && meshProperties.drawingEditable">[[i18n.t('meshProperties.freehand.strokeDimensions')]]</h5>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.drawingFamily === 'freehand' && meshProperties.drawingEditable">
<label class="pyramid-inspector-v1-label" id="drawing-stroke-width-label" for="drawing-stroke-width">[[i18n.t('geometryEditors.freehand.strokeThickness')]]</label>
<div class="inspector-thumb-value" inspector-thumb-value>
<input class="range-slider__range" min="1" max="20" step="0.1" ng-model="meshProperties.manualWidth" ng-change="noteDrawingSettingsEdit()" aria-labelledby="drawing-stroke-width-label" type="range"/>
<span class="inspector-thumb-value-box"><input id="drawing-stroke-width" class="inspector-thumb-value-number" min="1" max="20" step="0.1" ng-model="meshProperties.manualWidth" ng-change="noteDrawingSettingsEdit()" type="number"/></span>
</div>
</div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.drawingFamily === 'freehand' && meshProperties.drawingEditable">
<label class="pyramid-inspector-v1-label" id="drawing-stroke-height-label" for="drawing-stroke-height">[[i18n.t('geometryEditors.freehand.strokeHeight')]]</label>
<div class="inspector-thumb-value" inspector-thumb-value>
<input class="range-slider__range" min="1" max="100" step="0.1" ng-model="meshProperties.manualHeight" ng-change="noteDrawingSettingsEdit()" aria-labelledby="drawing-stroke-height-label" type="range"/>
<span class="inspector-thumb-value-box"><input id="drawing-stroke-height" class="inspector-thumb-value-number" min="1"  step="0.1" ng-model="meshProperties.manualHeight" ng-change="noteDrawingSettingsEdit()" type="number"/></span>
</div>
</div>
<h5 ng-if="meshProperties.drawingFamily === 'freehand' && meshProperties.drawingEditable">[[i18n.t('meshProperties.freehand.junctionDimensions')]]</h5>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.drawingFamily === 'freehand' && meshProperties.drawingEditable">
<label class="pyramid-inspector-v1-label" id="drawing-junction-width-label" for="drawing-junction-width">[[i18n.t('geometryEditors.freehand.junctionThickness')]]</label>
<div class="inspector-thumb-value" inspector-thumb-value>
<input class="range-slider__range" min="1" max="10" step="0.1" ng-model="meshProperties.junctorWidth" ng-change="noteDrawingSettingsEdit()" aria-labelledby="drawing-junction-width-label" type="range"/>
<span class="inspector-thumb-value-box"><input id="drawing-junction-width" class="inspector-thumb-value-number" min="1" max="10" step="0.1" ng-model="meshProperties.junctorWidth" ng-change="noteDrawingSettingsEdit()" type="number"/></span>
</div>
</div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.drawingFamily === 'freehand' && meshProperties.drawingEditable">
<label class="pyramid-inspector-v1-label" id="drawing-junction-height-label" for="drawing-junction-height">[[i18n.t('geometryEditors.freehand.junctionHeight')]]</label>
<div class="inspector-thumb-value" inspector-thumb-value>
<input class="range-slider__range" min="1" max="10" step="0.1" ng-model="meshProperties.junctorHeight" ng-change="noteDrawingSettingsEdit()" aria-labelledby="drawing-junction-height-label" type="range"/>
<span class="inspector-thumb-value-box"><input id="drawing-junction-height" class="inspector-thumb-value-number" min="1" max="10" step="0.1" ng-model="meshProperties.junctorHeight" ng-change="noteDrawingSettingsEdit()" type="number"/></span>
</div>
</div>
</section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" aria-labelledby="pyramid-inspector-dimensions" ng-if="!meshProperties.drawingFamily && meshProperties.type != 'SimpleRulerGeometry' && meshProperties.type != 'SimpleSetSquareGeometry' && meshProperties.type != 'TextGeometry' && !getDerivedMeshInspectorCapabilities(actualObject).finalMesh">
<h4 id="pyramid-inspector-dimensions">[[i18n.t('meshProperties.section.dimensions')]]</h4>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.type == 'HeartGeometry' || meshProperties.type == 'StarGeometry' || meshProperties.type == 'ScholafabraLogoGeometry'"><label class="pyramid-inspector-v1-label" id="heart-size-v2-label" for="heart-size-v2">[[translateLabel('size')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="1" max="200" step="1" ng-model="::meshProperties.parameters.size" aria-labelledby="heart-size-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="heart-size-v2" class="inspector-thumb-value-number" min="1" max="200" step="1" ng-model="::meshProperties.parameters.size" type="number"/></span></div></div>
<div ng-if="meshProperties.type == 'TubesegmentGeometry'">
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="tube-outer-radius-v2-label" for="tube-outer-radius-v2">[[i18n.t('meshProperties.parameter.outerRadius')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="[[toFloat(meshProperties.parameters.innerRadius) + toFloat($parent.modelerSettings.scaleSnap)]]" max="[[getMaxRadiusLimit()]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="::meshProperties.parameters.outerRadius"  aria-labelledby="tube-outer-radius-v2-label" type="range"/><span class="inspector-thumb-value-box"><input id="tube-outer-radius-v2" class="inspector-thumb-value-number" min="[[toFloat(meshProperties.parameters.innerRadius) + toFloat($parent.modelerSettings.scaleSnap)]]" max="[[getMaxRadiusLimit()]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="::meshProperties.parameters.outerRadius"  type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="tube-inner-radius-v2-label" for="tube-inner-radius-v2">[[i18n.t('meshProperties.parameter.innerRadius')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="[[$parent.modelerSettings.scaleSnap]]" max="[[toFloat(meshProperties.parameters.outerRadius) - toFloat($parent.modelerSettings.scaleSnap)]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="::meshProperties.parameters.innerRadius" ng-model-options="{allowInvalid:true}" aria-labelledby="tube-inner-radius-v2-label" type="range"/><span class="inspector-thumb-value-box"><input id="tube-inner-radius-v2" class="inspector-thumb-value-number" min="[[$parent.modelerSettings.scaleSnap]]" max="[[toFloat(meshProperties.parameters.outerRadius) - toFloat($parent.modelerSettings.scaleSnap)]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="::meshProperties.parameters.innerRadius" ng-model-options="{allowInvalid:true}" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
</div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.type == 'CylinderGeometry' || meshProperties.type == 'PrismapoligonaleGeometry'"><label class="pyramid-inspector-v1-label" id="cylinder-radius-top-v2-label" for="cylinder-radius-top-v2">[[i18n.t('meshProperties.parameter.radiusTop')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="0" max="[[getMaxRadiusLimit()]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="meshProperties.parameters.radiusTop" aria-labelledby="cylinder-radius-top-v2-label" type="range"/><span class="inspector-thumb-value-box"><input id="cylinder-radius-top-v2" class="inspector-thumb-value-number" min="0" max="[[getMaxRadiusLimit()]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="meshProperties.parameters.radiusTop" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.type == 'CylinderGeometry' || meshProperties.type == 'PrismapoligonaleGeometry'"><label class="pyramid-inspector-v1-label" id="cylinder-radius-bottom-v2-label" for="cylinder-radius-bottom-v2">[[i18n.t('meshProperties.parameter.radiusBottom')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="0" max="[[getMaxRadiusLimit()]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="meshProperties.parameters.radiusBottom" aria-labelledby="cylinder-radius-bottom-v2-label" type="range"/><span class="inspector-thumb-value-box"><input id="cylinder-radius-bottom-v2" class="inspector-thumb-value-number" min="0" max="[[getMaxRadiusLimit()]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="meshProperties.parameters.radiusBottom" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.type == 'ConeGeometry'"><label class="pyramid-inspector-v1-label" id="cone-radius-v2-label" for="cone-radius-v2">[[i18n.t('meshProperties.parameter.radius')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="0" max="[[getMaxRadiusLimit()]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="meshProperties.parameters.radius" aria-labelledby="cone-radius-v2-label" type="range"/><span class="inspector-thumb-value-box"><input id="cone-radius-v2" class="inspector-thumb-value-number" min="0" max="[[getMaxRadiusLimit()]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="meshProperties.parameters.radius" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="(meshProperties.type == 'SphereGeometry' || meshProperties.type == 'HalfsphereGeometry' || meshProperties.type == 'TorusGeometry')"><label class="pyramid-inspector-v1-label" id="sphere-radius-v2-label" for="sphere-radius-v2">[[i18n.t(meshProperties.type == 'TorusGeometry' ? 'meshProperties.torus.majorRadius' : 'meshProperties.parameter.radius')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="0" max="[[getMaxRadiusLimit()]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="::meshProperties.parameters.radius" aria-labelledby="sphere-radius-v2-label" type="range"/><span class="inspector-thumb-value-box"><input id="sphere-radius-v2" class="inspector-thumb-value-number" min="0" max="[[getMaxRadiusLimit()]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="::meshProperties.parameters.radius" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div ng-if="meshProperties.type == 'TorusGeometry'"><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="torus-tube-v2-label" for="torus-tube-v2">[[i18n.t('meshProperties.torus.tubeRadius')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="0" max="[[getMaxRadiusLimit()]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="::meshProperties.parameters.tube" aria-labelledby="torus-tube-v2-label" type="range"/><span class="inspector-thumb-value-box"><input id="torus-tube-v2" class="inspector-thumb-value-number" min="0" max="[[getMaxRadiusLimit()]]" step="[[$parent.modelerSettings.scaleSnap]]" ng-model="::meshProperties.parameters.tube" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div></div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.type != 'CylinderGeometry' && meshProperties.type != 'ConeGeometry' && meshProperties.type != 'PrismapoligonaleGeometry' && meshProperties.type != 'SphereGeometry' && meshProperties.type != 'HalfsphereGeometry' && meshProperties.type != 'TorusGeometry' && meshProperties.type != 'TubesegmentGeometry' && meshProperties.type != 'HeartGeometry' && meshProperties.type != 'StarGeometry' && meshProperties.type != 'ScholafabraLogoGeometry'"><label class="pyramid-inspector-v1-label" for="pyramid-width-value-v1">[[translateLabel("width")]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" ng-attr-aria-label="[[translateLabel('width')]]" id="range-input-width1" max="[[$parent.modelerSettings.gridSize.w]]" min="0" ng-change="syncPyramidRegularBase('width')" ng-init="inputRangeReset('width1',meshProperties.parameters.width);" ng-model="::meshProperties.parameters.width" step="[[$parent.modelerSettings.scaleSnap]]" type="range"/><span class="inspector-thumb-value-box"><input class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.width]]" id="pyramid-width-value-v1" max="[[$parent.modelerSettings.gridSize.w]]" min="0" ng-change="syncPyramidRegularBase('width')" ng-model="::meshProperties.parameters.width" step="[[$parent.modelerSettings.scaleSnap]]" type="number"></input><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.type != 'CylinderGeometry' && meshProperties.type != 'ConeGeometry' && meshProperties.type != 'PrismapoligonaleGeometry' && meshProperties.type != 'SphereGeometry' && meshProperties.type != 'HalfsphereGeometry' && meshProperties.type != 'TorusGeometry' && meshProperties.type != 'TubesegmentGeometry' && meshProperties.type != 'HeartGeometry' && meshProperties.type != 'StarGeometry' && meshProperties.type != 'ScholafabraLogoGeometry'"><label class="pyramid-inspector-v1-label" for="pyramid-depth-value-v1">[[translateLabel("depth")]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" ng-attr-aria-label="[[translateLabel('depth')]]" id="range-input-depth1" max="[[$parent.modelerSettings.gridSize.h]]" min="0" ng-change="syncPyramidRegularBase('depth')" ng-init="inputRangeReset('depth1',meshProperties.parameters.depth);" ng-model="::meshProperties.parameters.depth" step="[[$parent.modelerSettings.scaleSnap]]" type="range"/><span class="inspector-thumb-value-box"><input class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.depth]]" id="pyramid-depth-value-v1" max="[[$parent.modelerSettings.gridSize.h]]" min="0" ng-change="syncPyramidRegularBase('depth')" ng-model="::meshProperties.parameters.depth" step="[[$parent.modelerSettings.scaleSnap]]" type="number"></input><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.type != 'SphereGeometry' && meshProperties.type != 'HalfsphereGeometry' && meshProperties.type != 'TorusGeometry' && meshProperties.type != 'RoundedroofGeometry'"><label class="pyramid-inspector-v1-label" for="pyramid-height-value-v1">[[translateLabel("height")]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" ng-attr-aria-label="[[translateLabel('height')]]" id="range-input-height1" max="[[$parent.modelerSettings.maxPlaneHeight]]" min="[[(meshProperties.type == 'HeartGeometry' || meshProperties.type == 'StarGeometry' || meshProperties.type == 'ScholafabraLogoGeometry') && meshProperties.parameters.height !== 0 ? $parent.modelerSettings.scaleSnap : 0]]" ng-init="inputRangeReset('height1',meshProperties.parameters.height);" ng-model="::meshProperties.parameters.height" step="[[$parent.modelerSettings.scaleSnap]]" type="range"/><span class="inspector-thumb-value-box"><input class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.height]]" id="pyramid-height-value-v1" max="[[$parent.modelerSettings.maxPlaneHeight]]" min="[[(meshProperties.type == 'HeartGeometry' || meshProperties.type == 'StarGeometry' || meshProperties.type == 'ScholafabraLogoGeometry') && meshProperties.parameters.height !== 0 ? $parent.modelerSettings.scaleSnap : 0]]" ng-model="::meshProperties.parameters.height" step="[[$parent.modelerSettings.scaleSnap]]" type="number"></input><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
</section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" aria-labelledby="tube-inspector-shape" ng-if="meshProperties.type == 'TubesegmentGeometry'"><h4 id="tube-inspector-shape">[[i18n.t('meshProperties.section.shape')]]</h4><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="tube-segments-v2-label" for="tube-segments-v2">[[i18n.t('meshProperties.cylinder.circumferenceSegments')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="3" max="100" step="1" ng-model="meshProperties.parameters.segments" aria-labelledby="tube-segments-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="tube-segments-v2" class="inspector-thumb-value-number" min="3" max="100" step="1" ng-model="meshProperties.parameters.segments" type="number"/></span></div></div></section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" aria-labelledby="pyramid-inspector-shape" ng-if=":mainBurp:meshProperties.type == 'PyramidGeometry'">
<h4 id="pyramid-inspector-shape">[[i18n.t('meshProperties.section.shape')]]</h4>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-control-row inspector-thumb-value-row"><label class="pyramid-inspector-v1-label" id="pyramid-base-sides-value-v1-label" for="pyramid-base-sides-value-v1">[[i18n.t('meshProperties.sideCount')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-baseSidesPyramid" max="12" min="3" ng-init="meshProperties.parameters.baseSides = (meshProperties.parameters.baseSides >= 3 && meshProperties.parameters.baseSides <= 12 && meshProperties.parameters.baseSides % 1 === 0) ? meshProperties.parameters.baseSides : 4; inputRangeReset('baseSidesPyramid',meshProperties.parameters.baseSides);" ng-change="syncPyramidRegularBase('sides')" ng-model="meshProperties.parameters.baseSides" step="1" aria-labelledby="pyramid-base-sides-value-v1-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.baseSides]]" id="pyramid-base-sides-value-v1" max="12" min="3" ng-change="syncPyramidRegularBase('sides')" ng-model="meshProperties.parameters.baseSides" step="1" type="number"></input></span></div></div>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="pyramid-regular-base-v1">[[i18n.t('meshProperties.regularBase')]]</label><div class="checkbox"><label for="pyramid-regular-base-v1"><input id="pyramid-regular-base-v1" type="checkbox" ng-change="syncPyramidRegularBase('width')" ng-init="meshProperties.parameters.regularBase = meshProperties.parameters.regularBase === true" ng-model="meshProperties.parameters.regularBase"><span class="checkbox-material"><span class="check"></span></span></label></div></div>
</section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" aria-labelledby="cylinder-inspector-shape" ng-if="meshProperties.type == 'CylinderGeometry'">
<h4 id="cylinder-inspector-shape">[[i18n.t('meshProperties.section.shape')]]</h4>
<div class="pyramid-inspector-v1-dimension-row" ng-if="meshProperties.type == 'CylinderGeometry'"><label class="pyramid-inspector-v1-label" id="cylinder-radial-segments-v2-label" for="cylinder-radial-segments-v2">[[i18n.t('meshProperties.circularLesson.circumferenceResolution')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" ng-attr-min="[[getCircularResolutionMinimum()]]" max="100" step="1" ng-model="meshProperties.parameters.radialSegments" aria-labelledby="cylinder-radial-segments-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="cylinder-radial-segments-v2" class="inspector-thumb-value-number" ng-attr-min="[[getCircularResolutionMinimum()]]" max="100" step="1" ng-model="meshProperties.parameters.radialSegments" type="number"/></span></div></div>
</section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" aria-labelledby="cone-inspector-shape" ng-if="meshProperties.type == 'ConeGeometry'"><h4 id="cone-inspector-shape">[[i18n.t('meshProperties.section.shape')]]</h4><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="cone-radial-segments-v2-label" for="cone-radial-segments-v2">[[i18n.t('meshProperties.circularLesson.circumferenceResolution')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" ng-attr-min="[[getCircularResolutionMinimum()]]" max="100" step="1" ng-model="meshProperties.parameters.radialSegments" aria-labelledby="cone-radial-segments-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="cone-radial-segments-v2" class="inspector-thumb-value-number" ng-attr-min="[[getCircularResolutionMinimum()]]" max="100" step="1" ng-model="meshProperties.parameters.radialSegments" type="number"/></span></div></div></section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" aria-labelledby="prism-inspector-shape" ng-if="meshProperties.type == 'PrismapoligonaleGeometry'"><h4 id="prism-inspector-shape">[[i18n.t('meshProperties.section.shape')]]</h4><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="prism-side-count-v2-label" for="prism-side-count-v2">[[i18n.t('meshProperties.sideCount')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="3" max="12" step="1" ng-model="meshProperties.parameters.radialSegments" aria-labelledby="prism-side-count-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="prism-side-count-v2" class="inspector-thumb-value-number" min="3" max="12" step="1" ng-model="meshProperties.parameters.radialSegments" type="number"/></span></div></div></section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" aria-labelledby="logo-inspector-shape" ng-if="meshProperties.type == 'ScholafabraLogoGeometry'"><h4 id="logo-inspector-shape">[[i18n.t('meshProperties.section.shape')]]</h4>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="logo-pictogram-v2">[[i18n.t('meshProperties.showPictogram')]]</label><input id="logo-pictogram-v2" type="checkbox" ng-model="meshProperties.parameters.showPittogramma"/></div>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="logo-lettering-v2">[[i18n.t('meshProperties.showLettering')]]</label><input id="logo-lettering-v2" type="checkbox" ng-model="meshProperties.parameters.showLettering"/></div></section>
<section class="pyramid-inspector-v1-section pyramid-inspector-v1-primary" aria-labelledby="star-inspector-shape" ng-if="meshProperties.type == 'StarGeometry'"><h4 id="star-inspector-shape">[[i18n.t('meshProperties.section.shape')]]</h4><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="star-peaks-v2-label" for="star-peaks-v2">[[i18n.t('meshProperties.peakCount')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="4" max="32" step="1" ng-model="meshProperties.parameters.peaks" aria-labelledby="star-peaks-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="star-peaks-v2" class="inspector-thumb-value-number" min="4" max="32" step="1" ng-model="meshProperties.parameters.peaks" type="number"/></span></div></div></section>
<section class="pyramid-inspector-v1-section" aria-labelledby="pyramid-inspector-edges" ng-if="meshProperties.type != 'SimpleRulerGeometry' && meshProperties.type != 'SimpleSetSquareGeometry' && meshProperties.type != 'TextGeometry' && !getDerivedMeshInspectorCapabilities(actualObject).finalMesh && meshProperties.type != 'PrismapoligonaleGeometry' && meshProperties.type != 'SphereGeometry' && meshProperties.type != 'HalfsphereGeometry' && meshProperties.type != 'TorusGeometry' && meshProperties.type != 'TubesegmentGeometry' && meshProperties.type != 'HeartGeometry' && meshProperties.type != 'StarGeometry' && meshProperties.type != 'ScholafabraLogoGeometry'"><h4 id="pyramid-inspector-edges">[[i18n.t('meshProperties.section.edges')]]</h4>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-control-row inspector-thumb-value-row"><label class="pyramid-inspector-v1-label" id="pyramid-round-size-v1-label" for="pyramid-round-size-v1">[[i18n.t('meshProperties.roundSize')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-round-size" max="[[getMaxDimension(meshProperties.sizes)]]" min="0" ng-init="inputRangeReset('round-size',meshProperties.roundSize);" ng-model="meshProperties.roundSize" step="0.1" string-to-number="" aria-labelledby="pyramid-round-size-v1-label" type="range"/><span class="inspector-thumb-value-box"><input class="inspector-thumb-value-number" data-original-value="[[::originalParameters.roundSize]]" id="pyramid-round-size-v1" max="[[getMaxDimension(meshProperties.sizes)]]" min="0" ng-model="meshProperties.roundSize" step="0.1" string-to-number="" type="number"></input><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-control-row inspector-thumb-value-row" ng-show=":meshPropertiesBurp:meshProperties.roundSize > 0"><label class="pyramid-inspector-v1-label" id="pyramid-round-precision-v1-label" for="pyramid-round-precision-v1">[[i18n.t('meshProperties.roundPrecision')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-round-precision" max="64" min="4" ng-init="inputRangeReset('round-precision',meshProperties.roundPrecision);" ng-model="meshProperties.roundPrecision" step="1" string-to-number="" aria-labelledby="pyramid-round-precision-v1-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input class="inspector-thumb-value-number" data-original-value="[[::originalParameters.roundPrecision]]" id="pyramid-round-precision-v1" max="64" min="4" ng-model="meshProperties.roundPrecision" step="1" string-to-number="" type="number"></input></span></div></div>
</section>

<section class="pyramid-inspector-v1-section" aria-labelledby="heart-inspector-bevel" ng-if="meshProperties.type == 'HeartGeometry' || meshProperties.type == 'StarGeometry'">
<h4 id="heart-inspector-bevel">[[i18n.t('meshProperties.section.edges')]]</h4>
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="heart-bevel-enabled-v2">[[translateLabel('bevelEnabled')]]</label><div class="checkbox"><label for="heart-bevel-enabled-v2"><input id="heart-bevel-enabled-v2" type="checkbox" ng-model="meshProperties.parameters.bevelEnabled"/><span class="checkbox-material"><span class="check"></span></span></label></div></div>
<div ng-if="meshProperties.parameters.bevelEnabled">
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="heart-bevel-size-v2-label" for="heart-bevel-size-v2">[[translateLabel('bevelSize')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="0" max="100" step="0.1" ng-model="meshProperties.parameters.bevelSize" aria-labelledby="heart-bevel-size-v2-label" type="range"/><span class="inspector-thumb-value-box"><input id="heart-bevel-size-v2" class="inspector-thumb-value-number" min="0" max="100" step="0.1" ng-model="meshProperties.parameters.bevelSize" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="heart-bevel-thickness-v2-label" for="heart-bevel-thickness-v2">[[translateLabel('bevelThickness')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="0" max="100" step="1" ng-model="meshProperties.parameters.bevelThickness" aria-labelledby="heart-bevel-thickness-v2-label" type="range"/><span class="inspector-thumb-value-box"><input id="heart-bevel-thickness-v2" class="inspector-thumb-value-number" min="0" max="100" step="1" ng-model="meshProperties.parameters.bevelThickness" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="heart-bevel-segments-v2-label" for="heart-bevel-segments-v2">[[translateLabel('bevelSegments')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="0" max="100" step="1" ng-model="meshProperties.parameters.bevelSegments" aria-labelledby="heart-bevel-segments-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="heart-bevel-segments-v2" class="inspector-thumb-value-number" min="0" max="100" step="1" ng-model="meshProperties.parameters.bevelSegments" type="number"/></span></div></div>
</div>
</section>

<?php require __DIR__ . '/includes/pyramid-geometry-lesson.php'; ?>
<?php require __DIR__ . '/includes/circular-geometry-lesson.php'; ?>
<?php require __DIR__ . '/includes/box-geometry-lesson.php'; ?>
<?php require __DIR__ . '/includes/sphere-geometry-lesson.php'; ?>
<details class="pyramid-inspector-v1-advanced pyramid-inspector-v2-more-settings" aria-labelledby="pyramid-inspector-other-settings" ng-if=":mainBurp:activeContextualTool == 'settings'">
<summary id="pyramid-inspector-other-settings">[[i18n.t('meshProperties.section.otherSettings')]]</summary>
<div class="pyramid-inspector-v2-more-settings-content">
<div class="pyramid-inspector-v1-row pyramid-inspector-v1-toggle-row" ng-if="meshProperties.drawingFamily">
<label class="pyramid-inspector-v1-label" for="drawing-edge-overlay">[[i18n.t('meshProperties.wireframe')]]</label>
<div class="checkbox"><label for="drawing-edge-overlay"><input id="drawing-edge-overlay" type="checkbox" ng-model="meshProperties.edgesHelper" ng-change="noteDrawingSettingsEdit()"/><span class="checkbox-material"><span class="check"></span></span></label></div>
</div>
<section class="pyramid-inspector-v1-section" ng-if="meshProperties.type == 'SimpleSetSquareGeometry'" aria-labelledby="ss-settings-v2-advanced"><h4 id="ss-settings-v2-advanced">[[i18n.t('meshProperties.advancedSettings')]]</h4>
<div ng-if="meshProperties.parameters.setSquareGenerator === 'csg-v1'">
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" for="ss-csg-roundCorners">Raggio degli angoli</label><input class="meshproperty-value" id="ss-csg-roundCorners" type="number" min="0" max="4" step="0.1" ng-model="meshProperties.parameters.roundCorners" ng-model-options="{debounce:150}"><span class="pyramid-inspector-v1-unit">mm</span></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" for="ss-csg-tickWidth">Larghezza delle tacche</label><input class="meshproperty-value" id="ss-csg-tickWidth" type="number" min="0.2" max="0.6" step="0.05" ng-model="meshProperties.parameters.tickWidth" ng-model-options="{debounce:150}"><span class="pyramid-inspector-v1-unit">mm</span></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" for="ss-csg-mmTickExtra">Estensione tacche corte</label><input class="meshproperty-value" id="ss-csg-mmTickExtra" type="number" min="0" max="2" step="0.1" ng-model="meshProperties.parameters.mmTickExtra" ng-model-options="{debounce:150}"><span class="pyramid-inspector-v1-unit">mm</span></div>
<p ng-if="meshProperties.parameters.enableChamfer && meshProperties.parameters.negativeMarks">Con smusso, la parete residua determina il fondo delle incisioni.</p>
</div>
<div class="pyramid-inspector-v1-dimension-row" ng-show="meshProperties.parameters.negativeMarks && !(meshProperties.parameters.setSquareGenerator === 'csg-v1' && meshProperties.parameters.enableChamfer)"><label class="pyramid-inspector-v1-label" id="ss-markDepth-v2-label" for="ss-markDepth-v2">[[i18n.t('meshProperties.setSquare.negativeNotchDepth')]]</label><div class="inspector-thumb-value" inspector-thumb-value inspector-drag-on-release="meshProperties.parameters.setSquareGenerator === 'csg-v1' && meshProperties.parameters"><input class="range-slider__range" id="range-input-ss-markDepth" min="0.4" max="1.5" step="0.1" ng-init="inputRangeReset('ss-markDepth',meshProperties.parameters.markDepth);" ng-model="meshProperties.parameters.markDepth" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ss-markDepth-v2-label"/><span class="inspector-thumb-value-box"><input id="ss-markDepth-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.markDepth]]" min="0.4" max="1.5" step="0.1" ng-model="meshProperties.parameters.markDepth" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row" ng-show="meshProperties.parameters.enableChamfer"><label class="pyramid-inspector-v1-label" id="ss-baseWall-v2-label" for="ss-baseWall-v2">[[i18n.t('meshProperties.setSquare.notchBaseHeight')]]</label><div class="inspector-thumb-value" inspector-thumb-value inspector-drag-on-release="meshProperties.parameters.setSquareGenerator === 'csg-v1' && meshProperties.parameters"><input class="range-slider__range" id="range-input-ss-baseWall" min="0.1" max="1" step="0.1" ng-init="inputRangeReset('ss-baseWall',meshProperties.parameters.baseWall);" ng-model="meshProperties.parameters.baseWall" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ss-baseWall-v2-label"/><span class="inspector-thumb-value-box"><input id="ss-baseWall-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.baseWall]]" min="0.1" max="1" step="0.1" ng-model="meshProperties.parameters.baseWall" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
</section>

<section class="pyramid-inspector-v1-section" ng-if="meshProperties.type == 'SimpleRulerGeometry'" aria-labelledby="ruler-settings-v2-advanced"><h4 id="ruler-settings-v2-advanced">[[i18n.t('meshProperties.advancedSettings')]]</h4>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="ruler-tickWidth-v2-label" for="ruler-tickWidth-v2">[[i18n.t('meshProperties.ruler.notchThickness')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-rulerTickWidth" min="0.2" max="0.6" step="0.05" ng-init="meshProperties.parameters.tickWidth = meshProperties.parameters.tickWidth || 0.4; inputRangeReset('rulerTickWidth',meshProperties.parameters.tickWidth);" ng-model="meshProperties.parameters.tickWidth" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ruler-tickWidth-v2-label"/><span class="inspector-thumb-value-box"><input id="ruler-tickWidth-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.tickWidth]]" min="0.2" max="0.6" step="0.05" ng-model="meshProperties.parameters.tickWidth" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row" ng-show="meshProperties.parameters.negativeMarks"><label class="pyramid-inspector-v1-label" id="ruler-negativeDepth-v2-label" for="ruler-negativeDepth-v2">[[i18n.t('meshProperties.ruler.negativeNotchDepth')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-negativeDepth" min="0.4" max="1.5" step="0.1" ng-init="meshProperties.parameters.negativeDepth = meshProperties.parameters.negativeDepth || 0.8; inputRangeReset('negativeDepth',meshProperties.parameters.negativeDepth);" ng-model="meshProperties.parameters.negativeDepth" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ruler-negativeDepth-v2-label"/><span class="inspector-thumb-value-box"><input id="ruler-negativeDepth-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.negativeDepth]]" min="0.4" max="1.5" step="0.1" ng-model="meshProperties.parameters.negativeDepth" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="ruler-mmTickExtra-v2-label" for="ruler-mmTickExtra-v2">[[i18n.t('meshProperties.ruler.notchExtension')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-mmTickExtra" min="0" max="2" step="0.5" ng-init="meshProperties.parameters.mmTickExtra = meshProperties.parameters.mmTickExtra || 0; inputRangeReset('mmTickExtra',meshProperties.parameters.mmTickExtra);" ng-model="meshProperties.parameters.mmTickExtra" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ruler-mmTickExtra-v2-label"/><span class="inspector-thumb-value-box"><input id="ruler-mmTickExtra-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.mmTickExtra]]" min="0" max="2" step="0.5" ng-model="meshProperties.parameters.mmTickExtra" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row" ng-show="meshProperties.parameters.enableChamfer"><label class="pyramid-inspector-v1-label" id="ruler-baseWall-v2-label" for="ruler-baseWall-v2">[[i18n.t('meshProperties.ruler.notchBaseHeight')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-baseWall" min="0.1" max="1" step="0.1" ng-init="meshProperties.parameters.baseWall = meshProperties.parameters.baseWall || 1; inputRangeReset('baseWall',meshProperties.parameters.baseWall);" ng-model="meshProperties.parameters.baseWall" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" numeric-range-model type="range" aria-labelledby="ruler-baseWall-v2-label"/><span class="inspector-thumb-value-box"><input id="ruler-baseWall-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.parameters.baseWall]]" min="0.1" max="1" step="0.1" ng-model="meshProperties.parameters.baseWall" ng-model-options="{ debounce: getSetSquareDraftState().enabled ? 0 : 150 }" type="number"><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
</section>
<section class="pyramid-inspector-v1-section text-settings-v2" ng-if="meshProperties.type == 'TextGeometry'" aria-labelledby="text-settings-v2-bevel"><h4 id="text-settings-v2-bevel">[[translateLabel("bevelEnabled")]]</h4>
<div class="pyramid-inspector-v1-toggle-row"><label class="pyramid-inspector-v1-label" for="text-bevelEnabled-v2">[[translateLabel("bevelEnabled")]]</label><input class="cad-choice" id="text-bevelEnabled-v2" ng-model="meshProperties.textParams.bevelEnabled" type="checkbox"/></div>
<div ng-if=":meshPropertiesBurp:meshProperties.textParams.bevelEnabled"><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="text-bevelSize-v2-label" for="text-bevelSize-v2">[[translateLabel("bevelSize")]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-bevelSize1" ng-attr-max="[[actualObject.geometry.textParams.bevelSize > 10 ? actualObject.geometry.textParams.bevelSize : 10]]" min="0" ng-init="inputRangeReset('bevelSize1',meshProperties.textParams.bevelSize);" ng-model="meshProperties.textParams.bevelSize" step="0.1" type="range" aria-labelledby="text-bevelSize-v2-label"/><span class="inspector-thumb-value-box"><input id="text-bevelSize-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.textParams.bevelSize]]" ng-attr-max="[[actualObject.geometry.textParams.bevelSize > 10 ? actualObject.geometry.textParams.bevelSize : 10]]" min="0" ng-model="meshProperties.textParams.bevelSize" step="0.1" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="text-bevelThickness-v2-label" for="text-bevelThickness-v2">[[translateLabel("bevelThickness")]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-bevelThickness1" ng-attr-max="[[actualObject.geometry.textParams.bevelThickness > 20 ? actualObject.geometry.textParams.bevelThickness : 20]]" min="0" ng-init="inputRangeReset('bevelThickness1',meshProperties.textParams.bevelThickness);" ng-model="meshProperties.textParams.bevelThickness" step="1" type="range" aria-labelledby="text-bevelThickness-v2-label"/><span class="inspector-thumb-value-box"><input id="text-bevelThickness-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.textParams.bevelThickness]]" ng-attr-max="[[actualObject.geometry.textParams.bevelThickness > 20 ? actualObject.geometry.textParams.bevelThickness : 20]]" min="0" ng-model="meshProperties.textParams.bevelThickness" step="1" type="number"/><span class="pyramid-inspector-v1-unit">mm</span></span></div></div></div></section>
<section class="pyramid-inspector-v1-section text-settings-v2" ng-if="meshProperties.type == 'TextGeometry'" aria-labelledby="text-settings-v2-resolution"><h4 id="text-settings-v2-resolution">[[i18n.t('meshProperties.section.geometryResolution')]]</h4><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="text-curveSegments-v2-label" for="text-curveSegments-v2">[[translateLabel("curveSegments")]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-curveSegments1" max="12" min="1" ng-init="inputRangeReset('curveSegments1',meshProperties.textParams.curveSegments);" ng-model="meshProperties.textParams.curveSegments" step="1" type="range" aria-labelledby="text-curveSegments-v2-label"/><span class="inspector-thumb-value-box is-unitless"><input id="text-curveSegments-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.textParams.curveSegments]]" max="12" min="1" ng-model="meshProperties.textParams.curveSegments" step="1" type="number"/></span></div></div></section>
<details class="pyramid-inspector-v1-section pyramid-inspector-v2-disclosure text-settings-v2" ng-if="meshProperties.type == 'TextGeometry'"><summary>[[i18n.t('meshProperties.rotationDegreesNote')]]</summary><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="text-meshProperties-rotation-x-v2-label" for="text-meshProperties-rotation-x-v2">x</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-rotx" max="360" min="-360" ng-init="inputRangeReset('rotx',meshProperties.rotation.x);" ng-model="meshProperties.rotation.x" ng-change="noteDrawingSettingsEdit()" step="[[::$parent.modelerSettings.rotationSnap]]" type="range" aria-labelledby="text-meshProperties-rotation-x-v2-label"/><span class="inspector-thumb-value-box"><input id="text-meshProperties-rotation-x-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.rotation.x]]" max="360" min="-360" ng-model="meshProperties.rotation.x" ng-change="noteDrawingSettingsEdit()" step="[[::$parent.modelerSettings.rotationSnap]]" type="number"/><span class="pyramid-inspector-v1-unit">°</span></span></div></div><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="text-meshProperties-rotation-y-v2-label" for="text-meshProperties-rotation-y-v2">y</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-roty" max="360" min="-360" ng-init="inputRangeReset('roty',meshProperties.rotation.y);" ng-model="meshProperties.rotation.y" ng-change="noteDrawingSettingsEdit()" step="[[::$parent.modelerSettings.rotationSnap]]" type="range" aria-labelledby="text-meshProperties-rotation-y-v2-label"/><span class="inspector-thumb-value-box"><input id="text-meshProperties-rotation-y-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.rotation.y]]" max="360" min="-360" ng-model="meshProperties.rotation.y" ng-change="noteDrawingSettingsEdit()" step="[[::$parent.modelerSettings.rotationSnap]]" type="number"/><span class="pyramid-inspector-v1-unit">°</span></span></div></div><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="text-meshProperties-rotation-z-v2-label" for="text-meshProperties-rotation-z-v2">z</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-rotz" max="360" min="-360" ng-init="inputRangeReset('rotz',meshProperties.rotation.z);" ng-model="meshProperties.rotation.z" ng-change="noteDrawingSettingsEdit()" step="[[::$parent.modelerSettings.rotationSnap]]" type="range" aria-labelledby="text-meshProperties-rotation-z-v2-label"/><span class="inspector-thumb-value-box"><input id="text-meshProperties-rotation-z-v2" class="inspector-thumb-value-number" data-original-value="[[::originalParameters.rotation.z]]" max="360" min="-360" ng-model="meshProperties.rotation.z" ng-change="noteDrawingSettingsEdit()" step="[[::$parent.modelerSettings.rotationSnap]]" type="number"/><span class="pyramid-inspector-v1-unit">°</span></span></div></div></details>
<details class="pyramid-inspector-v1-section pyramid-inspector-v1-secondary pyramid-inspector-v1-advanced pyramid-inspector-v2-disclosure" aria-labelledby="pyramid-inspector-transform"><summary id="pyramid-inspector-transform">[[i18n.t('meshProperties.position')]]</summary>
<div class="pyramid-inspector-v1-transform-block"><div class="pyramid-inspector-v1-subheading">[[i18n.t('meshProperties.position')]]</div><div class="pyramid-inspector-v1-xyz"><label>x<input class="meshproperty-value" max="[[bounds.max.x]]" min="[[bounds.min.x]]" ng-attr-data-original-value="[[meshProperties.type === 'SimpleSetSquareGeometry' ? originalParameters.position.x : undefined]]" ng-model="meshProperties.position.x" ng-change="noteDrawingSettingsEdit()" step="[[::$parent.modelerSettings.translationSnap]]" type="number"></input></label><label>y<input class="meshproperty-value" max="[[bounds.max.z]]" min="[[bounds.min.z]]" ng-attr-data-original-value="[[meshProperties.type === 'SimpleSetSquareGeometry' ? originalParameters.position.z : undefined]]" ng-model="meshProperties.position.z" ng-change="noteDrawingSettingsEdit()" step="[[::$parent.modelerSettings.translationSnap]]" type="number"></input></label><label>z<input class="meshproperty-value" max="[[bounds.max.y]]" min="[[bounds.min.y]]" ng-attr-data-original-value="[[meshProperties.type === 'SimpleSetSquareGeometry' ? originalParameters.position.y : undefined]]" ng-model="meshProperties.position.y" ng-change="noteDrawingSettingsEdit()" step="[[::$parent.modelerSettings.translationSnap]]" type="number"></input></label></div></div>
<div class="pyramid-inspector-v1-transform-block" ng-if="meshProperties.drawingEditable">
<div class="pyramid-inspector-v1-subheading">[[i18n.t('meshProperties.rotationDegreesNote')]]</div>
<div class="pyramid-inspector-v1-xyz">
<label ng-repeat="axis in ['x','y','z'] track by axis">[[axis]]<input class="meshproperty-value" min="-360" max="360" step="[[::$parent.modelerSettings.rotationSnap]]" type="number" ng-model="meshProperties.rotation[axis]" ng-change="noteDrawingSettingsEdit()"/></label>
</div>
</div>
</details>
<section class="pyramid-inspector-v1-section" aria-labelledby="star-inspector-resolution" ng-if="meshProperties.type == 'StarGeometry'"><h4 id="star-inspector-resolution">[[i18n.t('meshProperties.section.geometryResolution')]]</h4><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="star-height-subdivisions-v2-label" for="star-height-subdivisions-v2">[[i18n.t('meshProperties.resolution.heightSubdivisions')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="1" max="100" step="1" ng-model="meshProperties.parameters.heightSegments" aria-labelledby="star-height-subdivisions-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="star-height-subdivisions-v2" class="inspector-thumb-value-number" min="1" max="100" step="1" ng-model="meshProperties.parameters.heightSegments" type="number"/></span></div></div></section>
<section class="pyramid-inspector-v1-section" aria-labelledby="heart-inspector-resolution" ng-if="meshProperties.type == 'HeartGeometry'"><h4 id="heart-inspector-resolution">[[i18n.t('meshProperties.section.geometryResolution')]]</h4>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="heart-profile-subdivisions-v2-label" for="heart-profile-subdivisions-v2">[[i18n.t('meshProperties.resolution.profileSubdivisions')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="1" max="100" step="1" ng-model="meshProperties.parameters.segments" aria-labelledby="heart-profile-subdivisions-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="heart-profile-subdivisions-v2" class="inspector-thumb-value-number" min="1" max="100" step="1" ng-model="meshProperties.parameters.segments" type="number"/></span></div></div>
<div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="heart-height-subdivisions-v2-label" for="heart-height-subdivisions-v2">[[i18n.t('meshProperties.resolution.heightSubdivisions')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="1" max="100" step="1" ng-model="meshProperties.parameters.heightSegments" aria-labelledby="heart-height-subdivisions-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="heart-height-subdivisions-v2" class="inspector-thumb-value-number" min="1" max="100" step="1" ng-model="meshProperties.parameters.heightSegments" type="number"/></span></div></div>
</section>
<section class="pyramid-inspector-v1-section" aria-labelledby="pyramid-inspector-subdivisions" ng-if="meshProperties.type != 'ScholafabraLogoGeometry' && !getDerivedMeshInspectorCapabilities(actualObject).finalMesh && meshProperties.type != 'TorusGeometry' && meshProperties.type != 'TubesegmentGeometry' && meshProperties.type != 'RoundedroofGeometry'" ng-show="meshProperties.type == 'RoofGeometry' || meshProperties.type == 'BoxGeometry' || meshProperties.type == 'CylinderGeometry' || meshProperties.type == 'ConeGeometry' || meshProperties.type == 'PrismapoligonaleGeometry' || (meshProperties.type == 'SphereGeometry' || meshProperties.type == 'HalfsphereGeometry') || meshProperties.parameters.baseSides == 4"><h4 id="pyramid-inspector-subdivisions">[[i18n.t('meshProperties.section.geometryResolution')]]</h4><div class="pyramid-inspector-v1-segments" ng-show="meshProperties.type == 'RoofGeometry' || meshProperties.type == 'BoxGeometry' || meshProperties.type == 'CylinderGeometry' || meshProperties.type == 'ConeGeometry' || meshProperties.type == 'PrismapoligonaleGeometry' || (meshProperties.type == 'SphereGeometry' || meshProperties.type == 'HalfsphereGeometry') || meshProperties.parameters.baseSides == 4"><div class="pyramid-inspector-v1-mini-control inspector-thumb-value-row" ng-if="meshProperties.type != 'CylinderGeometry' && meshProperties.type != 'ConeGeometry' && meshProperties.type != 'PrismapoligonaleGeometry'"><label id="pyramid-width-segments-v1-label" for="pyramid-width-segments-v1">[[i18n.t(meshProperties.type == 'RoofGeometry' ? 'meshProperties.resolution.widthSubdivisions' : (meshProperties.type == 'SphereGeometry' || meshProperties.type == 'HalfsphereGeometry') ? 'meshProperties.parameter.widthSegments' : 'meshProperties.parameter.width')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-widthSegments1" max="100" ng-attr-min="[[getSphereSubdivisionMinimum('widthSegments')]]" ng-model="meshProperties.parameters.widthSegments" ng-model-options="{allowInvalid: (meshProperties.type == 'SphereGeometry' || meshProperties.type == 'HalfsphereGeometry')}" step="1" aria-labelledby="pyramid-width-segments-v1-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input class="inspector-thumb-value-number" id="pyramid-width-segments-v1" max="100" ng-attr-min="[[getSphereSubdivisionMinimum('widthSegments')]]" ng-model="meshProperties.parameters.widthSegments" ng-model-options="{allowInvalid: (meshProperties.type == 'SphereGeometry' || meshProperties.type == 'HalfsphereGeometry')}" step="1" type="number"></input></span></div></div><div class="pyramid-inspector-v1-mini-control inspector-thumb-value-row"><label id="pyramid-height-segments-v1-label" for="pyramid-height-segments-v1">[[i18n.t(meshProperties.type == 'RoofGeometry' ? 'meshProperties.resolution.heightSubdivisions' : meshProperties.type == 'CylinderGeometry' || meshProperties.type == 'ConeGeometry' || meshProperties.type == 'PrismapoligonaleGeometry' ? 'meshProperties.shape.verticalSubdivisions' : ((meshProperties.type == 'SphereGeometry' || meshProperties.type == 'HalfsphereGeometry') ? 'meshProperties.parameter.heightSegments' : 'meshProperties.parameter.height'))]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-heightSegments1" max="100" ng-attr-min="[[getSphereSubdivisionMinimum('heightSegments')]]" ng-model="meshProperties.parameters.heightSegments" ng-model-options="{allowInvalid: (meshProperties.type == 'SphereGeometry' || meshProperties.type == 'HalfsphereGeometry')}" step="1" aria-labelledby="pyramid-height-segments-v1-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input class="inspector-thumb-value-number" id="pyramid-height-segments-v1" max="100" ng-attr-min="[[getSphereSubdivisionMinimum('heightSegments')]]" ng-model="meshProperties.parameters.heightSegments" ng-model-options="{allowInvalid: (meshProperties.type == 'SphereGeometry' || meshProperties.type == 'HalfsphereGeometry')}" step="1" type="number"></input></span></div></div><div class="pyramid-inspector-v1-mini-control inspector-thumb-value-row" ng-if="meshProperties.type != 'CylinderGeometry' && meshProperties.type != 'ConeGeometry' && meshProperties.type != 'PrismapoligonaleGeometry' && meshProperties.type != 'SphereGeometry' && meshProperties.type != 'HalfsphereGeometry'"><label id="pyramid-depth-segments-v1-label" for="pyramid-depth-segments-v1">[[i18n.t(meshProperties.type == 'RoofGeometry' ? 'meshProperties.resolution.depthSubdivisions' : 'meshProperties.parameter.depth')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-depthSegments1" max="100" min="1" ng-model="meshProperties.parameters.depthSegments" step="1" aria-labelledby="pyramid-depth-segments-v1-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input class="inspector-thumb-value-number" id="pyramid-depth-segments-v1" max="100" min="1" ng-model="meshProperties.parameters.depthSegments" step="1" type="number"></input></span></div></div></div></section>
<section class="pyramid-inspector-v1-section" aria-labelledby="roundedroof-inspector-resolution" ng-if="meshProperties.type == 'RoundedroofGeometry'"><h4 id="roundedroof-inspector-resolution">[[i18n.t('meshProperties.section.geometryResolution')]]</h4><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="roundedroof-profile-subdivisions-v2-label" for="roundedroof-profile-subdivisions-v2">[[i18n.t('meshProperties.resolution.profileSubdivisions')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="3" max="100" step="1" ng-model="meshProperties.parameters.radialSegments" aria-labelledby="roundedroof-profile-subdivisions-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="roundedroof-profile-subdivisions-v2" class="inspector-thumb-value-number" min="3" max="100" step="1" ng-model="meshProperties.parameters.radialSegments" type="number"/></span></div></div><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="roundedroof-depth-subdivisions-v2-label" for="roundedroof-depth-subdivisions-v2">[[i18n.t('meshProperties.resolution.depthSubdivisions')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="1" max="100" step="1" ng-model="meshProperties.parameters.depthSegments" aria-labelledby="roundedroof-depth-subdivisions-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="roundedroof-depth-subdivisions-v2" class="inspector-thumb-value-number" min="1" max="100" step="1" ng-model="meshProperties.parameters.depthSegments" type="number"/></span></div></div></section>
<section class="pyramid-inspector-v1-section" aria-labelledby="torus-inspector-resolution" ng-if="meshProperties.type == 'TorusGeometry'"><h4 id="torus-inspector-resolution">[[i18n.t('meshProperties.section.geometryResolution')]]</h4><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="torus-radial-segments-v2-label" for="torus-radial-segments-v2">[[i18n.t('meshProperties.torus.sectionSubdivisions')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="3" max="100" step="1" ng-model="meshProperties.parameters.radialSegments" ng-model-options="{allowInvalid:true}" aria-labelledby="torus-radial-segments-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="torus-radial-segments-v2" class="inspector-thumb-value-number" min="3" max="100" step="1" ng-model="meshProperties.parameters.radialSegments" ng-model-options="{allowInvalid:true}" type="number"/></span></div></div><div class="pyramid-inspector-v1-dimension-row"><label class="pyramid-inspector-v1-label" id="torus-tubular-segments-v2-label" for="torus-tubular-segments-v2">[[i18n.t('meshProperties.torus.ringSubdivisions')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" min="3" max="100" step="1" ng-model="meshProperties.parameters.tubularSegments" ng-model-options="{allowInvalid:true}" aria-labelledby="torus-tubular-segments-v2-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input id="torus-tubular-segments-v2" class="inspector-thumb-value-number" min="3" max="100" step="1" ng-model="meshProperties.parameters.tubularSegments" ng-model-options="{allowInvalid:true}" type="number"/></span></div></div></section>
<section class="pyramid-inspector-v1-section" aria-labelledby="pyramid-inspector-modifiers" ng-if="meshProperties.drawingFamily ? meshProperties.drawingEditable : (!getDerivedMeshInspectorCapabilities(actualObject).finalMesh || getDerivedMeshInspectorCapabilities(actualObject).modifiers)"><h4 id="pyramid-inspector-modifiers">[[i18n.t('meshProperties.section.modifiers')]]</h4>
<div class="pyramid-inspector-v2-modifier-list">
<p class="text-muted small" ng-if="meshProperties.type == 'SimpleSetSquareGeometry'" id="ss-settings-v2-transform-warning">[[i18n.t('meshProperties.setSquare.transformWarning')]]</p>
<p class="text-muted small" ng-if="meshProperties.type == 'SimpleRulerGeometry'" id="ruler-settings-v2-transform-warning">[[i18n.t('meshProperties.ruler.transformWarning')]]</p>
<div class="pyramid-inspector-v1-modifier pyramid-inspector-v2-modifier" data-pyramid-modifier="twist" ng-if=":meshPropertiesBurp:!meshProperties.twisted">
<button class="pyramid-inspector-v2-modifier-enable" type="button" aria-labelledby="pyramid-modifier-twist-label" aria-pressed="false" ng-click="meshProperties.twisted = true; noteDrawingSettingsEdit()"><span id="pyramid-modifier-twist-label">[[i18n.t('meshProperties.transform.twist')]]</span><span class="pyramid-inspector-v2-modifier-mark" aria-hidden="true">+</span></button>
</div>
<div class="pyramid-inspector-v1-modifier pyramid-inspector-v2-modifier is-active" data-pyramid-modifier="twist" ng-if=":meshPropertiesBurp:meshProperties.twisted">
<details class="pyramid-inspector-v2-modifier-disclosure" open><summary><span id="pyramid-modifier-twist-label">[[i18n.t('meshProperties.transform.twist')]]</span></summary>
<div class="pyramid-inspector-v2-modifier-editor">
<div class="pyramid-inspector-v1-mini-control inspector-thumb-value-row"><label id="pyramid-twist-angle-v1-label" for="pyramid-twist-angle-v1">[[i18n.t('meshProperties.transform.twistAmount')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-twistAngle" max="360" min="-360" ng-model="meshProperties.twistAngle" ng-change="noteDrawingSettingsEdit()" step="1" aria-labelledby="pyramid-twist-angle-v1-label" type="range"/><span class="inspector-thumb-value-box"><input class="inspector-thumb-value-number" id="pyramid-twist-angle-v1" max="360" min="-360" ng-model="meshProperties.twistAngle" ng-change="noteDrawingSettingsEdit()" step="1" string-to-number="" type="number"></input><span class="pyramid-inspector-v1-unit">°</span></span></div></div>
<div class="pyramid-inspector-v1-mini-control pyramid-inspector-v2-axis-control"><div class="pyramid-inspector-v2-choice-group" role="group" ng-attr-aria-label="[[i18n.t('meshProperties.transform.twist')]]"><button class="pyramid-inspector-v2-choice" data-axis="X" type="button" ng-class="{'is-selected': meshProperties.twistAxis.s === 0 && meshProperties.twistAxis.t === 90}" ng-attr-aria-pressed="[[meshProperties.twistAxis.s === 0 && meshProperties.twistAxis.t === 90]]" ng-click="meshProperties.twistAxis.s = 0; meshProperties.twistAxis.t = 90; noteDrawingSettingsEdit()">X</button><button class="pyramid-inspector-v2-choice" data-axis="Y" type="button" ng-class="{'is-selected': meshProperties.twistAxis.s === 90 && meshProperties.twistAxis.t === 90}" ng-attr-aria-pressed="[[meshProperties.twistAxis.s === 90 && meshProperties.twistAxis.t === 90]]" ng-click="meshProperties.twistAxis.s = 90; meshProperties.twistAxis.t = 90; noteDrawingSettingsEdit()">Y</button><button class="pyramid-inspector-v2-choice" data-axis="Z" type="button" ng-class="{'is-selected': meshProperties.twistAxis.s === 0 && meshProperties.twistAxis.t === 0}" ng-attr-aria-pressed="[[meshProperties.twistAxis.s === 0 && meshProperties.twistAxis.t === 0]]" ng-click="meshProperties.twistAxis.s = 0; meshProperties.twistAxis.t = 0; noteDrawingSettingsEdit()">Z</button></div></div>
<details class="pyramid-inspector-v2-modifier-advanced"><summary>[[i18n.t('meshProperties.transform.twistCustomAxis')]]</summary><div class="pyramid-inspector-v2-modifier-advanced-content">
<div class="pyramid-inspector-v1-mini-control inspector-thumb-value-row"><label id="pyramid-twist-axis-t-v1-label" for="pyramid-twist-axis-t-v1">[[i18n.t('meshProperties.transform.twistInclination')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-twistAxist" max="360" min="-360" ng-model="meshProperties.twistAxis.t" ng-change="noteDrawingSettingsEdit()" step="1" aria-labelledby="pyramid-twist-axis-t-v1-label" type="range"/><span class="inspector-thumb-value-box"><input class="inspector-thumb-value-number" id="pyramid-twist-axis-t-v1" max="360" min="-360" ng-model="meshProperties.twistAxis.t" ng-change="noteDrawingSettingsEdit()" step="1" string-to-number="" type="number"></input><span class="pyramid-inspector-v1-unit">°</span></span></div></div>
<div class="pyramid-inspector-v1-mini-control inspector-thumb-value-row"><label id="pyramid-twist-axis-s-v1-label" for="pyramid-twist-axis-s-v1">[[i18n.t('meshProperties.transform.twistDirection')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-twistAxisx" max="360" min="-360" ng-model="meshProperties.twistAxis.s" ng-change="noteDrawingSettingsEdit()" step="1" aria-labelledby="pyramid-twist-axis-s-v1-label" type="range"/><span class="inspector-thumb-value-box"><input class="inspector-thumb-value-number" id="pyramid-twist-axis-s-v1" max="360" min="-360" ng-model="meshProperties.twistAxis.s" ng-change="noteDrawingSettingsEdit()" step="1" string-to-number="" type="number"></input><span class="pyramid-inspector-v1-unit">°</span></span></div></div>
</div></details>
</div></details>
<button class="pyramid-inspector-v2-modifier-disable" type="button" aria-labelledby="pyramid-modifier-twist-label" aria-pressed="true" ng-click="meshProperties.twisted = false; noteDrawingSettingsEdit()"><span aria-hidden="true">×</span></button>
</div>

<div class="pyramid-inspector-v1-modifier pyramid-inspector-v2-modifier" data-pyramid-modifier="taper" ng-if=":meshPropertiesBurp:!meshProperties.taped">
<button class="pyramid-inspector-v2-modifier-enable" type="button" aria-labelledby="pyramid-modifier-taper-label" aria-pressed="false" ng-click="meshProperties.taped = true; noteDrawingSettingsEdit()"><span id="pyramid-modifier-taper-label">[[i18n.t('meshProperties.transform.taper')]]</span><span class="pyramid-inspector-v2-modifier-mark" aria-hidden="true">+</span></button>
</div>
<div class="pyramid-inspector-v1-modifier pyramid-inspector-v2-modifier is-active" data-pyramid-modifier="taper" ng-if=":meshPropertiesBurp:meshProperties.taped">
<details class="pyramid-inspector-v2-modifier-disclosure" open><summary><span id="pyramid-modifier-taper-label">[[i18n.t('meshProperties.transform.taper')]]</span></summary>
<div class="pyramid-inspector-v2-modifier-editor">
<div class="pyramid-inspector-v1-mini-control inspector-thumb-value-row"><label id="pyramid-taper-force-v1-label" for="pyramid-taper-force-v1">[[i18n.t('meshProperties.transform.taperAmount')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-taperForce" max="20" min="-1" ng-model="meshProperties.taperForce" ng-change="noteDrawingSettingsEdit()" step="0.05" aria-labelledby="pyramid-taper-force-v1-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input class="inspector-thumb-value-number" id="pyramid-taper-force-v1" max="20" min="-1" ng-model="meshProperties.taperForce" ng-change="noteDrawingSettingsEdit()" step="0.05" string-to-number="" type="number"></input></span></div></div>
<div class="pyramid-inspector-v1-mini-control pyramid-inspector-v2-axis-control"><label>[[i18n.t('meshProperties.transform.taperVariationAxis')]]</label><div class="pyramid-inspector-v2-choice-group" role="group" aria-label="[[i18n.t('meshProperties.transform.taperVariationAxis')]]"><button class="pyramid-inspector-v2-choice" data-axis="X" type="button" ng-class="{'is-selected': meshProperties.taperNormal === 'X'}" ng-attr-aria-pressed="[[meshProperties.taperNormal === 'X']]" ng-click="meshProperties.taperNormal = 'X'; noteDrawingSettingsEdit()">X</button><button class="pyramid-inspector-v2-choice" data-axis="Y" type="button" ng-class="{'is-selected': meshProperties.taperNormal === 'Y'}" ng-attr-aria-pressed="[[meshProperties.taperNormal === 'Y']]" ng-click="meshProperties.taperNormal = 'Y'; noteDrawingSettingsEdit()">Y</button><button class="pyramid-inspector-v2-choice" data-axis="Z" type="button" ng-class="{'is-selected': meshProperties.taperNormal === 'Z'}" ng-attr-aria-pressed="[[meshProperties.taperNormal === 'Z']]" ng-click="meshProperties.taperNormal = 'Z'; noteDrawingSettingsEdit()">Z</button></div></div>
<div class="pyramid-inspector-v1-mini-control"><label>[[i18n.t('meshProperties.transform.taperAffects')]]</label><select class="cad-select" ng-model="meshProperties.taperDimensions" ng-change="noteDrawingSettingsEdit()" required=""><option ng-repeat="(dimensions,values) in $parent.taperDimensions" value="[[::dimensions]]">[[translateLabel(dimensions)]]</option></select></div>
<details class="pyramid-inspector-v2-modifier-advanced"><summary>[[i18n.t('meshProperties.transform.taperProfile')]]</summary><div class="pyramid-inspector-v2-modifier-advanced-content"><div class="pyramid-inspector-v1-mini-control inspector-thumb-value-row"><label id="pyramid-taper-power-v1-label" for="pyramid-taper-power-v1">[[i18n.t('meshProperties.transform.taperCurvature')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-taperPower" max="10" min="1" ng-model="meshProperties.taperPower" ng-change="noteDrawingSettingsEdit()" step="0.5" aria-labelledby="pyramid-taper-power-v1-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input class="inspector-thumb-value-number" id="pyramid-taper-power-v1" max="10" min="1" ng-model="meshProperties.taperPower" ng-change="noteDrawingSettingsEdit()" step="0.5" string-to-number="" type="number"></input></span></div></div></div></details>
</div></details>
<button class="pyramid-inspector-v2-modifier-disable" type="button" aria-labelledby="pyramid-modifier-taper-label" aria-pressed="true" ng-click="meshProperties.taped = false; noteDrawingSettingsEdit()"><span aria-hidden="true">×</span></button>
</div>

<div class="pyramid-inspector-v1-modifier pyramid-inspector-v2-modifier" data-pyramid-modifier="bend" ng-if=":meshPropertiesBurp:!meshProperties.bended">
<button class="pyramid-inspector-v2-modifier-enable" type="button" aria-labelledby="pyramid-modifier-bend-label" aria-pressed="false" ng-click="meshProperties.bended = true; noteDrawingSettingsEdit()"><span id="pyramid-modifier-bend-label">[[i18n.t('meshProperties.transform.bend')]]</span><span class="pyramid-inspector-v2-modifier-mark" aria-hidden="true">+</span></button>
</div>
<div class="pyramid-inspector-v1-modifier pyramid-inspector-v2-modifier is-active" data-pyramid-modifier="bend" ng-if=":meshPropertiesBurp:meshProperties.bended">
<details class="pyramid-inspector-v2-modifier-disclosure" open><summary><span id="pyramid-modifier-bend-label">[[i18n.t('meshProperties.transform.bend')]]</span></summary>
<div class="pyramid-inspector-v2-modifier-editor">
<div class="pyramid-inspector-v1-mini-control inspector-thumb-value-row"><label id="pyramid-bend-force-v1-label" for="pyramid-bend-force-v1">[[i18n.t('meshProperties.transform.bendAmount')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-bendForce" max="2" min="-2" ng-model="meshProperties.bendForce" ng-change="noteDrawingSettingsEdit()" step="0.05" aria-labelledby="pyramid-bend-force-v1-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input class="inspector-thumb-value-number" id="pyramid-bend-force-v1" max="2" min="-2" ng-model="meshProperties.bendForce" ng-change="noteDrawingSettingsEdit()" step="0.05" string-to-number="" type="number"></input></span></div></div>
<details class="pyramid-inspector-v2-modifier-advanced"><summary>[[i18n.t('meshProperties.advancedSettings')]]</summary><div class="pyramid-inspector-v2-modifier-advanced-content">
<div class="pyramid-inspector-v1-mini-control inspector-thumb-value-row"><label id="pyramid-bend-angle-v1-label" for="pyramid-bend-angle-v1">[[i18n.t('meshProperties.transform.bendOrientation')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-bendAngle" max="180" min="-180" ng-model="meshProperties.bendAngle" ng-change="noteDrawingSettingsEdit()" step="1" aria-labelledby="pyramid-bend-angle-v1-label" type="range"/><span class="inspector-thumb-value-box"><input class="inspector-thumb-value-number" id="pyramid-bend-angle-v1" max="180" min="-180" ng-model="meshProperties.bendAngle" ng-change="noteDrawingSettingsEdit()" step="1" string-to-number="" type="number"></input><span class="pyramid-inspector-v1-unit">°</span></span></div></div>
<div class="pyramid-inspector-v1-mini-control inspector-thumb-value-row"><label id="pyramid-bend-offset-v1-label" for="pyramid-bend-offset-v1">[[i18n.t('meshProperties.transform.bendPosition')]]</label><div class="inspector-thumb-value" inspector-thumb-value><input class="range-slider__range" id="range-input-bendOffset" max="1" min="0" ng-model="meshProperties.bendOffset" ng-change="noteDrawingSettingsEdit()" step="0.05" aria-labelledby="pyramid-bend-offset-v1-label" type="range"/><span class="inspector-thumb-value-box is-unitless"><input class="inspector-thumb-value-number" id="pyramid-bend-offset-v1" max="1" min="0" ng-model="meshProperties.bendOffset" ng-change="noteDrawingSettingsEdit()" step="0.1" string-to-number="" type="number"></input></span></div></div>
</div></details>
</div></details>
<button class="pyramid-inspector-v2-modifier-disable" type="button" aria-labelledby="pyramid-modifier-bend-label" aria-pressed="true" ng-click="meshProperties.bended = false; noteDrawingSettingsEdit()"><span aria-hidden="true">×</span></button>
</div>
</div>
<button class="pyramid-inspector-v2-remove-all" type="button" ng-disabled="!meshProperties.twisted && !meshProperties.taped && !meshProperties.bended" ng-click="meshProperties.twisted = false; meshProperties.taped = false; meshProperties.bended = false; noteDrawingSettingsEdit()">[[i18n.t('meshProperties.modifiers.removeAll')]]</button>
</section>
</div>
</details>

</div>
</div>
<div aria-multiselectable="true" class="panel-group" id="accordion" role="tablist" ng-if=":mainBurp:!isInspectorV2Object(actualObject)">
<div class="panel panel-default">
<div class="panel-heading" role="tab">
<h4 class="panel-title">
<a aria-controls="base-settings" aria-expanded="true" data-parent="#accordion" data-toggle="collapse" href="#base-settings" role="button">
									  [[i18n.t('meshProperties.basicSettings')]]
									</a>
</h4>
</div>
<div aria-labelledby="headingOne" class="panel-collapse collapse in" id="base-settings" role="tabpanel">
<div class="panel-body">
<form class="form-horizontal">
			<div class="form-group" ng-if=":mainBurp:meshProperties.type == 'ExtrudeGeometry'">
				<h5>[[i18n.t('meshProperties.solidSection')]]</h5>
				<div class="slice-preview-svg">
					<div class="canvas"></div>
				</div>
			</div>
			<div class="form-group">
				<label class="col-sm-12 control-label">[[i18n.t('meshProperties.color')]]</label>
				<div class="col-sm-12">
					<color-picker color-picker-alpha="false" color-picker-case="'lower'" color-picker-format="'hex'" color-picker-on-change="updateColor($event, color)" ng-model="meshProperties.color"></color-picker>
				</div>
			</div>
			<div class="form-group">
				<label class="col-sm-12 control-label">[[i18n.t('meshProperties.opacity')]]</label>
				<div class="col-sm-11 range-slider">
					<input class="range-slider__range" max="1" min="0" ng-model="::meshProperties.opacity" step="0.1" type="range"/>
				</div>
				<label class="col-sm-1 control-label">
					<input class="meshproperty-value" data-original-value="[[::originalParameters.opacity]]" max="1" min="0" ng-model="::meshProperties.opacity" step="0.1" type="number">
				</input></label>
			</div>
			<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'PrismapoligonaleGeometry')">
				<label class="col-sm-12 control-label">[[i18n.t('meshProperties.sideCount')]]</label>
				<div class="col-sm-11 range-slider">
					<input class="range-slider__range" id="range-input-radialSegmentsPrisma" max="12" min="3" ng-init="inputRangeReset('radialSegmentsPrisma',meshProperties.parameters.radialSegments);" ng-model="meshProperties.parameters.radialSegments" step="1" type="range"/>
				</div>
				<label class="col-sm-1 control-label">
					<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.radialSegments]]" max="12" min="3" ng-model="meshProperties.parameters.radialSegments" step="1" type="number">
				</input></label>
			</div>
			<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'PyramidGeometry')">
				<label class="col-sm-12 control-label">[[i18n.t('meshProperties.sideCount')]]</label>
				<div class="col-sm-11 range-slider">
					<input class="range-slider__range" id="range-input-baseSidesPyramid" max="12" min="3" ng-init="meshProperties.parameters.baseSides = (meshProperties.parameters.baseSides >= 3 && meshProperties.parameters.baseSides <= 12 && meshProperties.parameters.baseSides % 1 === 0) ? meshProperties.parameters.baseSides : 4; inputRangeReset('baseSidesPyramid',meshProperties.parameters.baseSides);" ng-change="syncPyramidRegularBase('sides')" ng-model="meshProperties.parameters.baseSides" step="1" type="range"/>
				</div>
				<label class="col-sm-1 control-label">
					<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.baseSides]]" max="12" min="3" ng-change="syncPyramidRegularBase('sides')" ng-model="meshProperties.parameters.baseSides" step="1" type="number">
				</input></label>
			</div>
			<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'PyramidGeometry')">
				<label class="col-sm-12 control-label" for="pyramid-regular-base">[[i18n.t('meshProperties.regularBase')]]</label>
				<div class="col-sm-12">
					<div class="checkbox"><label for="pyramid-regular-base"><input id="pyramid-regular-base" type="checkbox" ng-change="syncPyramidRegularBase('width')" ng-init="meshProperties.parameters.regularBase = meshProperties.parameters.regularBase === true" ng-model="meshProperties.parameters.regularBase"><span class="checkbox-material"><span class="check"></span></span></label></div>
				</div>
			</div>
			<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'ScholafabraLogoGeometry')">
				<label class="col-sm-12 control-label">[[i18n.t('meshProperties.showPictogram')]]</label>
				<div class="col-sm-12">
					<input type="checkbox" ng-model="meshProperties.parameters.showPittogramma" ng-init="meshProperties.parameters.showPittogramma = meshProperties.parameters.showPittogramma !== undefined ? meshProperties.parameters.showPittogramma : true">
				</div>
			</div>

			<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'ScholafabraLogoGeometry')">
				<label class="col-sm-12 control-label">[[i18n.t('meshProperties.showLettering')]]</label>
				<div class="col-sm-12">
					<input type="checkbox" ng-model="meshProperties.parameters.showLettering" ng-init="meshProperties.parameters.showLettering = meshProperties.parameters.showLettering !== undefined ? meshProperties.parameters.showLettering : true">
				</div>
			</div>
			<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'ExtrudeGeometry' && !meshProperties.splineVertices)">
				<label class="col-sm-12 control-label">[[translateLabel("steps")]]</label>
				<div class="col-sm-11 range-slider">
					<input class="range-slider__range" id="range-input-stepsExtrude" max="100" min="3" ng-init="inputRangeReset('stepsExtrude',meshProperties.parameters.options.steps);" ng-model="::meshProperties.parameters.options.steps" step="1" string-to-number="" type="range"/>
				</div>
				<label class="col-sm-1 control-label">
					<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.options.steps]]" max="100" min="3" ng-model="::meshProperties.parameters.options.steps" step="1" string-to-number="" type="number">
				</input></label>
			</div>
			<div class="form-group" ng-if=":mainBurp:meshProperties.type == 'TubegeometryGeometry'">
<label class="col-sm-12 control-label">[[translateLabel("segments")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-segments1" max="100" min="3" ng-init="inputRangeReset('segments1',meshProperties.parameters.segments);" ng-model="::meshProperties.parameters.segments" step="1" string-to-number="" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.segments]]" max="100" min="3" ng-model="::meshProperties.parameters.segments" step="1" string-to-number="" type="number">
</input></label>
</div>
<!-- parametri custom solo per le userdefined geometries -->
<div class="form-group" ng-if=":mainBurp:meshProperties.type=='UserdefinedGeometry'" ng-repeat="param in :mainBurp:meshProperties.parametersMap track by $index">
<label class="col-sm-12 control-label userdefined-settings-label">[[ userDefinedLabel(param.labels, param.id) ]]</label>
<div class="col-sm-11 range-slider" ng-if=":mainBurp:param.type == 'number'">
<input class="range-slider__range" id="range-input-[[$index]]" max="[[::param.max]]" min="[[::param.min]]" ng-init="inputRangeReset($index,meshProperties.parameters[param.id]);" ng-model="::meshProperties.parameters[param.id]" step="[[::param.step]]" type="range"/>
</div>
<label class="col-sm-1 control-label" ng-if=":mainBurp:(param.type == 'number')">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters[param.id] ]]" max="[[::param.max]]" min="[[::param.min]]" ng-model="meshProperties.parameters[param.id]" step="[[::param.step]]" type="number">
</input></label>
<div class="col-sm-12" ng-if=":mainBurp:(param.type == 'select')">
<select class="cad-select" ng-model="meshProperties.parameters[param.id]">
<option ng-repeat="opt in param.choices track by $index" value="[[opt.value]]">[[userDefinedLabel(opt.label, opt.value)]]</option>
</select>
</div>
<div class="col-sm-10" ng-if=":mainBurp:(param.type == 'boolean')">
<div class="checkbox">
<label>
<input ng-model="::meshProperties.parameters[param.id]" type="checkbox"/>
<span class="checkbox-material">
<span class="check"></span>
</span>
</label>
</div>
</div>
<div class="col-sm-12" ng-if="param.type == 'string'">
<input class="form-control" ng-model="::meshProperties.parameters[param.id]" type="text"/>
</div>
</div>
<!-- fine parametri custom solo per le userdefined geometries -->
<div class="form-group" ng-if=":mainBurp:meshProperties.type=='TubesegmentGeometry'">
<label class="col-sm-12 control-label">[[translateLabel("outerRadius")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-outerRadius1" max="[[getMaxRadiusLimit()]]" min="[[toFloat(meshProperties.parameters.innerRadius) + toFloat($parent.modelerSettings.scaleSnap)]]" ng-init="inputRangeReset('outerRadius1',meshProperties.parameters.outerRadius);" ng-model="::meshProperties.parameters.outerRadius" step="[[::$parent.modelerSettings.scaleSnap]]" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.outerRadius]]" max="[[getMaxRadiusLimit()]]" min="[[toFloat(meshProperties.parameters.innerRadius) + toFloat($parent.modelerSettings.scaleSnap)]]" ng-model="::meshProperties.parameters.outerRadius" step="[[::$parent.modelerSettings.scaleSnap]]" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:meshProperties.type=='TubesegmentGeometry'">
<label class="col-sm-12 control-label">[[translateLabel("innerRadius")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-innerRadius1" max="[[toFloat(meshProperties.parameters.outerRadius) - toFloat($parent.modelerSettings.scaleSnap)]]" min="0" ng-init="inputRangeReset('innerRadius1',meshProperties.parameters.innerRadius);" ng-model="::meshProperties.parameters.innerRadius" step="[[::$parent.modelerSettings.scaleSnap]]" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.innerRadius]]" max="[[toFloat(meshProperties.parameters.outerRadius) - toFloat($parent.modelerSettings.scaleSnap)]]" min="0" ng-model="::meshProperties.parameters.innerRadius" step="[[::$parent.modelerSettings.scaleSnap]]" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SphereGeometry') 
							                    || (meshProperties.type == 'ConeGeometry') 
								                || (meshProperties.type == 'DodecahedronGeometry') 
									            || (meshProperties.type == 'IcosahedronGeometry') 
										        || (meshProperties.type == 'TetrahedronGeometry') 
											    || (meshProperties.type == 'OctahedronGeometry') 
											    || (meshProperties.type == 'TorusGeometry')
												|| (meshProperties.type == 'HalfsphereGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("radius")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-radius1" max="[[getMaxRadiusLimit()]]" min="0" ng-init="inputRangeReset('radius1',meshProperties.parameters.radius);" ng-model="::meshProperties.parameters.radius" step="[[::$parent.modelerSettings.scaleSnap]]" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.radius]]" max="[[getMaxRadiusLimit()]]" min="0" ng-model="::meshProperties.parameters.radius" step="[[::$parent.modelerSettings.scaleSnap]]" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TorusGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("tube")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-tube" max="[[getMaxRadiusLimit()]]" min="0" ng-init="inputRangeReset('tube',meshProperties.parameters.tube);" ng-model="::meshProperties.parameters.tube" step="[[::$parent.modelerSettings.scaleSnap]]" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.tube]]" max="[[getMaxRadiusLimit()]]" min="0" ng-model="::meshProperties.parameters.tube" step="[[::$parent.modelerSettings.scaleSnap]]" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'DodecahedronGeometry') || (meshProperties.type == 'IcosahedronGeometry') || (meshProperties.type == 'TetrahedronGeometry') || (meshProperties.type == 'OctahedronGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("detail")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-detail1" max="5" min="0" ng-init="inputRangeReset('detail1',meshProperties.parameters.detail);" ng-model="::meshProperties.parameters.detail" step="[[::$parent.modelerSettings.scaleSnap]]" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.detail]]" max="32" min="0" ng-model="::meshProperties.parameters.detail" step="[[::$parent.modelerSettings.scaleSnap]]" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("length")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-rulerlength" max="300" min="10" ng-init="inputRangeReset('rulerlength',meshProperties.parameters.length);" ng-model="meshProperties.parameters.length" ng-model-options="{ debounce: 150 }" step="10" numeric-range-model type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.length]]" max="300" min="10" ng-model="meshProperties.parameters.length" ng-model-options="{ debounce: 150 }" step="10" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("width")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-rulerwidth" max="60" min="15" ng-init="meshProperties.parameters.width = (meshProperties.parameters.width === undefined || meshProperties.parameters.width === null) ? 25 : meshProperties.parameters.width; inputRangeReset('rulerwidth',meshProperties.parameters.width);" ng-model="meshProperties.parameters.width" ng-model-options="{ debounce: 150 }" step="1" numeric-range-model type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.width]]" max="60" min="15" ng-model="meshProperties.parameters.width" ng-model-options="{ debounce: 150 }" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'BoxGeometry') || (meshProperties.type == 'RoofGeometry') || (meshProperties.type == 'RoundedroofGeometry') || (meshProperties.type == 'PyramidGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("width")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-width1" max="[[$parent.modelerSettings.gridSize.w]]" min="0" ng-change="syncPyramidRegularBase('width')" ng-init="inputRangeReset('width1',meshProperties.parameters.width);" ng-model="::meshProperties.parameters.width" step="[[::$parent.modelerSettings.scaleSnap]]" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.width]]" max="[[$parent.modelerSettings.gridSize.w]]" min="0" ng-change="syncPyramidRegularBase('width')" ng-model="::meshProperties.parameters.width" step="[[::$parent.modelerSettings.scaleSnap]]" type="number">
</input></label>
</div>
			<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'CylinderGeometry')
							                    || (meshProperties.type == 'ConeGeometry')
								                || (meshProperties.type == 'BoxGeometry')
									            || (meshProperties.type == 'RoofGeometry')
											    || (meshProperties.type == 'PyramidGeometry')
												|| (meshProperties.type == 'TubesegmentGeometry')
											    || (meshProperties.type == 'HeartGeometry')
												|| (meshProperties.type == 'StarGeometry')
												|| (meshProperties.type == 'ScholafabraLogoGeometry')
												|| (meshProperties.type == 'PrismapoligonaleGeometry')">
				<label class="col-sm-12 control-label">[[translateLabel("height")]]</label>
				<div class="col-sm-11 range-slider">
					<input class="range-slider__range" id="range-input-height1" max="[[$parent.modelerSettings.maxPlaneHeight]]" min="[[((meshProperties.type == 'HeartGeometry' || meshProperties.type == 'StarGeometry' || meshProperties.type == 'ScholafabraLogoGeometry') && meshProperties.parameters.height !== 0) ? $parent.modelerSettings.scaleSnap : 0]]" ng-init="inputRangeReset('height1',meshProperties.parameters.height);" ng-model="::meshProperties.parameters.height" step="[[$parent.modelerSettings.scaleSnap]]" type="range"/>
				</div>
				<label class="col-sm-1 control-label">
					<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.height]]" max="[[$parent.modelerSettings.maxPlaneHeight]]" min="[[((meshProperties.type == 'HeartGeometry' || meshProperties.type == 'StarGeometry' || meshProperties.type == 'ScholafabraLogoGeometry') && meshProperties.parameters.height !== 0) ? $parent.modelerSettings.scaleSnap : 0]]" ng-model="::meshProperties.parameters.height" step="[[$parent.modelerSettings.scaleSnap]]" type="number">
				</input></label>
			</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("height")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-rulerheight" min="1" max="10" step="0.5" ng-init="meshProperties.parameters.height = meshProperties.parameters.height || 2.5; inputRangeReset('rulerheight',meshProperties.parameters.height);" ng-model="meshProperties.parameters.height" ng-model-options="{ debounce: 150 }" numeric-range-model type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.height]]" min="1" max="10" step="0.5" ng-model="meshProperties.parameters.height" ng-model-options="{ debounce: 150 }" type="number">
</input></label>
</div>
<!-- UNITÀ COMMENTATO PER ORA
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("units")]]</label>
<div class="col-sm-12">
<select class="cad-select" ng-model="meshProperties.parameters.units">
<option value="centimeters">[[i18n.t('meshProperties.ruler.unitCentimeters')]]</option>
<option value="inches">[[i18n.t('meshProperties.ruler.unitInches')]]</option>
</select>
</div>
</div>
-->
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("showNumbers")]]</label>
<div class="col-sm-12">
<input type="checkbox" ng-model="meshProperties.parameters.showNumbers" ng-disabled="meshPropertiesBusy" ng-init="meshProperties.parameters.showNumbers = meshProperties.parameters.showNumbers !== undefined ? meshProperties.parameters.showNumbers : false">
</div>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.ruler.topScale')]]</label>
<div class="col-sm-12">
<input type="checkbox" ng-model="meshProperties.parameters.reversed" ng-init="meshProperties.parameters.reversed = meshProperties.parameters.reversed !== undefined ? meshProperties.parameters.reversed : false">
</div>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.measurement.negativeMarksNumbers')]]</label>
<div class="col-sm-12">
<input type="checkbox" ng-model="meshProperties.parameters.negativeMarks" ng-init="meshProperties.parameters.negativeMarks = meshProperties.parameters.negativeMarks !== undefined ? meshProperties.parameters.negativeMarks : false">
</div>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.measurement.notchGroove')]]</label>
<div class="col-sm-12">
<input type="checkbox" ng-model="meshProperties.parameters.enableChamfer" ng-init="meshProperties.parameters.enableChamfer = meshProperties.parameters.enableChamfer !== undefined ? meshProperties.parameters.enableChamfer : false">
</div>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')" ng-show="meshProperties.parameters.enableChamfer">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.measurement.notchGrooveDepth')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-chamferDepth" min="2" max="5" step="0.5" ng-init="meshProperties.parameters.chamferDepth = meshProperties.parameters.chamferDepth || 3; inputRangeReset('chamferDepth',meshProperties.parameters.chamferDepth);" ng-model="meshProperties.parameters.chamferDepth" ng-model-options="{ debounce: 150 }" numeric-range-model type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.chamferDepth]]" min="2" max="5" step="0.5" ng-model="meshProperties.parameters.chamferDepth" ng-model-options="{ debounce: 150 }" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("roundCorners")]]</label>
<div class="col-sm-12">
<input type="checkbox" ng-model="meshProperties.parameters.roundCornersEnabled" ng-init="meshProperties.parameters.roundCornersEnabled = meshProperties.parameters.roundCorners > 0">
</div>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')" ng-show="meshProperties.parameters.roundCornersEnabled">
<label class="col-sm-12 control-label">[[translateLabel("cornerRadius")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-roundCorners" min="0.5" max="5" step="0.5" ng-init="meshProperties.parameters.roundCorners = meshProperties.parameters.roundCorners || 2; inputRangeReset('roundCorners',meshProperties.parameters.roundCorners);" ng-model="meshProperties.parameters.roundCorners" ng-model-options="{ debounce: 150 }" numeric-range-model type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.roundCorners]]" min="0.5" max="5" step="0.5" ng-model="meshProperties.parameters.roundCorners" ng-model-options="{ debounce: 150 }" type="number">
</input></label>
</div>













<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'StarGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("peaks")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-peaks" max="32" min="4" ng-init="inputRangeReset('peaks',meshProperties.parameters.peaks);" ng-model="meshProperties.parameters.peaks" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.peaks]]" max="32" min="4" ng-model="meshProperties.parameters.peaks" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'BoxGeometry') || (meshProperties.type == 'RoofGeometry') || (meshProperties.type == 'RoundedroofGeometry') || (meshProperties.type == 'PyramidGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("depth")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-depth1" max="[[$parent.modelerSettings.gridSize.h]]" min="0" ng-change="syncPyramidRegularBase('depth')" ng-init="inputRangeReset('depth1',meshProperties.parameters.depth);" ng-model="meshProperties.parameters.depth" step="[[::$parent.modelerSettings.scaleSnap]]" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.depth]]" max="[[$parent.modelerSettings.gridSize.h]]" min="0" ng-change="syncPyramidRegularBase('depth')" ng-model="meshProperties.parameters.depth" step="[[::$parent.modelerSettings.scaleSnap]]" type="number">
</input></label>
</div>
			<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'CylinderGeometry') || (meshProperties.type == 'PrismapoligonaleGeometry')">
				<label class="col-sm-12 control-label">[[translateLabel("radiusTop")]]</label>
				<div class="col-sm-11 range-slider">
					<input class="range-slider__range" id="range-input-radiusTop1" max="[[getMaxRadiusLimit()]]" min="0" ng-init="inputRangeReset('radiusTop1',meshProperties.parameters.radiusTop);" ng-model="meshProperties.parameters.radiusTop" step="[[::$parent.modelerSettings.scaleSnap]]" type="range"/>
				</div>
				<label class="col-sm-1 control-label">
					<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.radiusTop]]" max="[[getMaxRadiusLimit()]]" min="0" ng-model="meshProperties.parameters.radiusTop" step="[[::$parent.modelerSettings.scaleSnap]]" type="number">
				</input></label>
			</div>
			<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'CylinderGeometry') || (meshProperties.type == 'PrismapoligonaleGeometry')">
				<label class="col-sm-12 control-label">[[translateLabel("radiusBottom")]]</label>
				<div class="col-sm-11 range-slider">
					<input class="range-slider__range" id="range-input-radiusBottom1" max="[[getMaxRadiusLimit()]]" min="0" ng-init="inputRangeReset('radiusBottom1',meshProperties.parameters.radiusBottom);" ng-model="meshProperties.parameters.radiusBottom" step="[[::$parent.modelerSettings.scaleSnap]]" type="range"/>
				</div>
				<label class="col-sm-1 control-label">
					<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.radiusBottom]]" max="[[getMaxRadiusLimit()]]" min="0" ng-model="meshProperties.parameters.radiusBottom" step="[[::$parent.modelerSettings.scaleSnap]]" type="number">
				</input></label>
			</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TextGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("text")]]</label>
<div class="col-sm-12">
<input class="form-control" ng-model="meshProperties.textParams.text" type="text"/>
</div>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TextGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("size")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-size1" min="0" ng-init="inputRangeReset('size1',meshProperties.textParams.size);" ng-model="meshProperties.textParams.size" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.textParams.size]]" min="0" ng-model="meshProperties.textParams.size" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'HeartGeometry') || (meshProperties.type == 'StarGeometry') || (meshProperties.type == 'ScholafabraLogoGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("size")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-size2" max="200" min="1" ng-init="inputRangeReset('size2',meshProperties.parameters.size);" ng-model="meshProperties.parameters.size" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.size]]" max="200" min="1" ng-model="meshProperties.parameters.size" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TextGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("height")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-height2" max="[[$parent.modelerSettings.maxPlaneHeight]]" min="0" ng-init="inputRangeReset('height2',meshProperties.textParams.height);" ng-model="meshProperties.textParams.height" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.textParams.height]]" max="[[$parent.modelerSettings.maxPlaneHeight]]" min="0" ng-model="meshProperties.textParams.height" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TextGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("font")]]</label>
<div class="col-sm-12">
<select class="cad-select" ng-model="meshProperties.textParams.fontName">
<option ng-repeat="(name,fontProp) in getFilteredFonts() track by name" value="[[name]]">[[fontProp.name]]</option>
</select>
</div>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TextGeometry') &amp;&amp; (objLength(fonts[meshProperties.textParams.fontName].weights) &gt; 1)">
<label class="col-sm-12 control-label">[[translateLabel("weight")]]</label>
<div class="col-sm-12">
<select class="cad-select" ng-model="::meshProperties.textParams.fontWeight">
<option ng-repeat="(name,label) in fonts[meshProperties.textParams.fontName].weights track by name" value="[[::name]]">[[i18n.t(label)]]</option>
</select>
</div>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TextGeometry') &amp;&amp; (objLength(fonts[meshProperties.textParams.fontName].styles) &gt; 0)">
<label class="col-sm-12 control-label">[[translateLabel("style")]]</label>
<div class="col-sm-12">
<select class="cad-select" ng-model="::meshProperties.textParams.fontStyle">
<option ng-repeat="(name,label) in fonts[meshProperties.textParams.fontName].styles track by name" value="[[::name]]">[[i18n.t(label)]]</option>
</select>
</div>
</div>
<!-- arrotondamento -->
<div class="form-group" ng-if=":mainBurp:checkRoundable(meshProperties.type)">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.roundSize')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-round-size" max="[[getMaxDimension(meshProperties.sizes)]]" min="0" ng-init="inputRangeReset('round-size',meshProperties.roundSize);" ng-model="meshProperties.roundSize" step="0.1" string-to-number="" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.roundSize]]" max="[[getMaxDimension(meshProperties.sizes)]]" min="0" ng-model="meshProperties.roundSize" step="0.1" string-to-number="" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:checkRoundable(meshProperties.type)">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.roundPrecision')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-round-precision" max="64" min="4" ng-init="inputRangeReset('round-precision',meshProperties.roundPrecision);" ng-model="meshProperties.roundPrecision" step="1" string-to-number="" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.roundPrecision]]" max="64" min="4" ng-model="meshProperties.roundPrecision" step="1" string-to-number="" type="number">
</input></label>
</div>
<!-- fine arrotondamento -->
</form>
</div>
</div>
</div>
<div class="panel panel-default">
<div class="panel-heading" role="tab">
<h4 class="panel-title">
<a aria-controls="advanced-settings" aria-expanded="false" class="collapsed" data-parent="#accordion" data-toggle="collapse" href="#position" role="button">
									  [[i18n.t('meshProperties.position')]]
									</a>
</h4>
</div>
<div aria-labelledby="headingTwo" class="panel-collapse collapse" id="position" role="tabpanel">
<div class="panel-body">
<form class="form-horizontal">
<div class="form-group">
<label class="col-sm-12 control-label">x</label>
<div class="col-sm-10 range-slider">
<input class="range-slider__range" id="range-input-x" max="[[bounds.max.x]]" min="[[bounds.min.x]]" ng-init="inputRangeReset('x',meshProperties.position.x);" ng-model="meshProperties.position.x" step="[[::$parent.modelerSettings.translationSnap]]" type="range"/>
</div>
<label class="col-sm-2 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.position.x]]" max="[[bounds.max.x]]" min="[[bounds.min.x]]" ng-model="meshProperties.position.x" step="[[::$parent.modelerSettings.translationSnap]]" type="number">
</input></label>
</div>
<div class="form-group">
<label class="col-sm-12 control-label">y</label>
<div class="col-sm-10 range-slider">
<input class="range-slider__range" id="range-input-z" max="[[bounds.max.z]]" min="[[bounds.min.z]]" ng-init="inputRangeReset('z',meshProperties.position.z);" ng-model="meshProperties.position.z" step="[[::$parent.modelerSettings.translationSnap]]" type="range"/>
</div>
<label class="col-sm-2 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.position.z]]" max="[[bounds.max.z]]" min="[[bounds.min.z]]" ng-model="meshProperties.position.z" step="[[::$parent.modelerSettings.translationSnap]]" type="number">
</input></label>
</div>
<div class="form-group">
<label class="col-sm-12 control-label">z</label>
<div class="col-sm-10 range-slider">
<input class="range-slider__range" id="range-input-y" max="[[bounds.max.y]]" min="[[bounds.min.y]]" ng-init="inputRangeReset('y',meshProperties.position.y);" ng-model="meshProperties.position.y" step="[[::$parent.modelerSettings.translationSnap]]" type="range"/>
</div>
<label class="col-sm-2 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.position.y]]" max="[[bounds.max.y]]" min="[[bounds.min.y]]" ng-model="meshProperties.position.y" step="[[::$parent.modelerSettings.translationSnap]]" type="number">
</input></label>
</div>
</form>
</div>
</div>
</div>
<div class="panel panel-default">
<div class="panel-heading" role="tab">
<h4 class="panel-title">
<a aria-controls="advanced-settings" aria-expanded="false" class="collapsed" data-parent="#accordion" data-toggle="collapse" href="#rotation" role="button">
									  [[i18n.t('meshProperties.rotation')]]
									</a>
</h4>
</div>
<div aria-labelledby="headingTwo" class="panel-collapse collapse" id="rotation" role="tabpanel">
<div class="panel-body">
<span>[[i18n.t('meshProperties.rotationDegreesNote')]]</span>
<form class="form-horizontal">
<div class="form-group">
<label class="col-sm-12 control-label">x</label>
<div class="col-sm-10 range-slider">
<input class="range-slider__range" id="range-input-rotx" max="360" min="-360" ng-init="inputRangeReset('rotx',meshProperties.rotation.x);" ng-model="meshProperties.rotation.x" step="[[::$parent.modelerSettings.rotationSnap]]" type="range"/>
</div>
<label class="col-sm-2 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.rotation.x]]" max="360" min="-360" ng-model="meshProperties.rotation.x" step="[[::$parent.modelerSettings.rotationSnap]]" type="number">
</input></label>
</div>
<div class="form-group">
<label class="col-sm-12 control-label">y</label>
<div class="col-sm-10 range-slider">
<input class="range-slider__range" id="range-input-roty" max="360" min="-360" ng-init="inputRangeReset('roty',meshProperties.rotation.y);" ng-model="meshProperties.rotation.y" step="[[::$parent.modelerSettings.rotationSnap]]" type="range"/>
</div>
<label class="col-sm-2 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.rotation.y]]" max="360" min="-360" ng-model="meshProperties.rotation.y" step="[[::$parent.modelerSettings.rotationSnap]]" type="number">
</input></label>
</div>
<div class="form-group">
<label class="col-sm-12 control-label">z</label>
<div class="col-sm-10 range-slider">
<input class="range-slider__range" id="range-input-rotz" max="360" min="-360" ng-init="inputRangeReset('rotz',meshProperties.rotation.z);" ng-model="meshProperties.rotation.z" step="[[::$parent.modelerSettings.rotationSnap]]" type="range"/>
</div>
<label class="col-sm-2 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.rotation.z]]" max="360" min="-360" ng-model="meshProperties.rotation.z" step="[[::$parent.modelerSettings.rotationSnap]]" type="number">
</input></label>
</div>
</form>
</div>
</div>
</div>
<div class="panel panel-default">
<div class="panel-heading" id="headingTwo" role="tab">
<h4 class="panel-title">
<a aria-controls="collapseTwo" aria-expanded="false" class="collapsed" data-parent="#accordion" data-toggle="collapse" href="#advanced-settings" role="button">
										[[i18n.t('meshProperties.advancedSettings')]]
									</a>
</h4>
</div>
<div aria-labelledby="headingTwo" class="panel-collapse collapse" id="advanced-settings" role="tabpanel">
<div class="panel-body">
<form class="form-horizontal">
<div class="form-group">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.wireframe')]]</label>
<div class="col-sm-12">
<div class="checkbox">
<label>
<input ng-model="meshProperties.edgesHelper" type="checkbox"/>
<span class="checkbox-material">
<span class="check"></span>
</span>
</label>
</div>
</div>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.ruler.notchThickness')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-rulerTickWidth" min="0.2" max="0.6" step="0.05" ng-init="meshProperties.parameters.tickWidth = meshProperties.parameters.tickWidth || 0.4; inputRangeReset('rulerTickWidth',meshProperties.parameters.tickWidth);" ng-model="meshProperties.parameters.tickWidth" ng-model-options="{ debounce: 150 }" numeric-range-model type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.tickWidth]]" min="0.2" max="0.6" step="0.05" ng-model="meshProperties.parameters.tickWidth" ng-model-options="{ debounce: 150 }" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')" ng-show="meshProperties.parameters.negativeMarks">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.ruler.negativeNotchDepth')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-negativeDepth" min="0.4" max="1.5" step="0.1" ng-init="meshProperties.parameters.negativeDepth = meshProperties.parameters.negativeDepth || 0.8; inputRangeReset('negativeDepth',meshProperties.parameters.negativeDepth);" ng-model="meshProperties.parameters.negativeDepth" ng-model-options="{ debounce: 150 }" numeric-range-model type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.negativeDepth]]" min="0.4" max="1.5" step="0.1" ng-model="meshProperties.parameters.negativeDepth" ng-model-options="{ debounce: 150 }" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.ruler.notchExtension')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-mmTickExtra" min="0" max="2" step="0.5" ng-init="meshProperties.parameters.mmTickExtra = meshProperties.parameters.mmTickExtra || 0; inputRangeReset('mmTickExtra',meshProperties.parameters.mmTickExtra);" ng-model="meshProperties.parameters.mmTickExtra" ng-model-options="{ debounce: 150 }" numeric-range-model type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.mmTickExtra]]" min="0" max="2" step="0.5" ng-model="meshProperties.parameters.mmTickExtra" ng-model-options="{ debounce: 150 }" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SimpleRulerGeometry')" ng-show="meshProperties.parameters.enableChamfer">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.ruler.notchBaseHeight')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-baseWall" min="0.1" max="1" step="0.1" ng-init="meshProperties.parameters.baseWall = meshProperties.parameters.baseWall || 1; inputRangeReset('baseWall',meshProperties.parameters.baseWall);" ng-model="meshProperties.parameters.baseWall" ng-model-options="{ debounce: 150 }" numeric-range-model type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.baseWall]]" min="0.1" max="1" step="0.1" ng-model="meshProperties.parameters.baseWall" ng-model-options="{ debounce: 150 }" type="number">
</input></label>
</div>


<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'CylinderGeometry') || (meshProperties.type == 'ConeGeometry') || (meshProperties.type == 'PrismapoligonaleGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("openEnded")]]</label>
<div class="col-sm-12">
<div class="checkbox">
<label>
<input ng-model="meshProperties.parameters.openEnded" type="checkbox"/>
<span class="checkbox-material">
<span class="check"></span>
</span>
</label>
</div>
</div>
</div>
			<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TorusGeometry') || (meshProperties.type == 'CylinderGeometry')  || (meshProperties.type == 'ConeGeometry')  || (meshProperties.type == 'RoundedroofGeometry')">
				<label class="col-sm-12 control-label" ng-if=":mainBurp:(meshProperties.type != 'RoundedroofGeometry')">[[translateLabel("radialSegments")]]</label>
				<label class="col-sm-12 control-label" ng-if=":mainBurp:(meshProperties.type == 'RoundedroofGeometry')">[[i18n.t('meshProperties.roundedRoof.bevelResolution')]]</label>
				<div class="col-sm-11 range-slider">
					<input class="range-slider__range" id="range-input-radialSegments1" max="100" min="3" ng-init="inputRangeReset('radialSegments1',meshProperties.parameters.radialSegments);" ng-model="meshProperties.parameters.radialSegments" step="1" type="range"/>
				</div>
				<label class="col-sm-1 control-label">
					<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.radialSegments]]" max="100" min="3" ng-model="meshProperties.parameters.radialSegments" step="1" type="number">
				</input></label>
			</div>
			<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TubesegmentGeometry')">
				<label class="col-sm-12 control-label">[[translateLabel("radialSegments")]]</label>
				<div class="col-sm-11 range-slider">
					<input class="range-slider__range" id="range-input-tubeSegments1" max="100" min="3" ng-init="meshProperties.parameters.segments = meshProperties.parameters.segments || 48; inputRangeReset('tubeSegments1',meshProperties.parameters.segments);" ng-model="meshProperties.parameters.segments" step="1" type="range"/>
				</div>
				<label class="col-sm-1 control-label">
					<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.segments]]" max="100" min="3" ng-model="meshProperties.parameters.segments" step="1" type="number">
				</input></label>
			</div>
			<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'PrismapoligonaleGeometry')">
				<label class="col-sm-12 control-label">[[translateLabel("heightSegments")]]</label>
				<div class="col-sm-11 range-slider">
					<input class="range-slider__range" id="range-input-heightSegmentsPrisma" max="100" min="1" ng-init="inputRangeReset('heightSegmentsPrisma',meshProperties.parameters.heightSegments);" ng-model="meshProperties.parameters.heightSegments" step="1" type="range"/>
				</div>
				<label class="col-sm-1 control-label">
					<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.heightSegments]]" max="100" min="1" ng-model="meshProperties.parameters.heightSegments" step="1" type="number">
				</input></label>
			</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TorusGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("tubularSegments")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-tubularSegments1" max="100" min="1" ng-init="inputRangeReset('tubularSegments1',meshProperties.parameters.tubularSegments);" ng-model="meshProperties.parameters.tubularSegments" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">[[meshProperties.parameters.tubularSegments]]</label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TorusGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("arc")]] (°)</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-arc1" max="360" min="0" ng-init="inputRangeReset('arc1',meshProperties.parameters.arc);" ng-model="meshProperties.parameters.arc" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.arc]]" max="360" min="0" ng-model="meshProperties.parameters.arc" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SphereGeometry') 
							                    || (meshProperties.type == 'BoxGeometry') 
								                || (meshProperties.type == 'RoofGeometry') 
									            || (meshProperties.type == 'RoundedroofGeometry') 
										        || (meshProperties.type == 'HalfsphereGeometry')
											    || (meshProperties.type == 'PyramidGeometry')" ng-show="meshProperties.type != 'PyramidGeometry' || meshProperties.parameters.baseSides == 4">
<label class="col-sm-12 control-label">[[translateLabel("widthSegments")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-widthSegments1" max="100" min="1" ng-init="inputRangeReset('widthSegments1',meshProperties.parameters.widthSegments);" ng-model="meshProperties.parameters.widthSegments" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.arc]]" max="100" min="1" ng-model="meshProperties.parameters.widthSegments" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:meshProperties.type == 'TubegeometryGeometry'">
<label class="col-sm-12 control-label">[[translateLabel("segments")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-segments1" max="100" min="3" ng-init="inputRangeReset('segments1',meshProperties.parameters.segments);" ng-model="meshProperties.parameters.segments" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.segments]]" max="100" min="3" ng-model="meshProperties.parameters.segments" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'HeartGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("segments")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-segments2" max="100" min="1" ng-init="inputRangeReset('segments2',meshProperties.parameters.segments);" ng-model="meshProperties.parameters.segments" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.segments]]" max="100" min="1" ng-model="meshProperties.parameters.segments" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'SphereGeometry') 
							                    	|| (meshProperties.type == 'CylinderGeometry') 
							                    	|| (meshProperties.type == 'ConeGeometry')  
								                    || (meshProperties.type == 'BoxGeometry') 
									                || (meshProperties.type == 'RoofGeometry')
										            || (meshProperties.type == 'HalfsphereGeometry')
											        || (meshProperties.type == 'PyramidGeometry')
												    || (meshProperties.type == 'HeartGeometry')
													|| (meshProperties.type == 'StarGeometry')
										    " ng-show="meshProperties.type != 'PyramidGeometry' || meshProperties.parameters.baseSides == 4">
<label class="col-sm-12 control-label">[[translateLabel("heightSegments")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-heightSegments1" max="100" min="1" ng-init="inputRangeReset('heightSegments1',meshProperties.parameters.heightSegments);" ng-model="meshProperties.parameters.heightSegments" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.heightSegments]]" max="100" min="1" ng-model="meshProperties.parameters.heightSegments" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'BoxGeometry') 
							                    	|| (meshProperties.type == 'RoofGeometry') 
													|| (meshProperties.type == 'RoundedroofGeometry') 
													|| (meshProperties.type == 'PyramidGeometry')" ng-show="meshProperties.type != 'PyramidGeometry' || meshProperties.parameters.baseSides == 4">
<label class="col-sm-12 control-label">[[translateLabel("depthSegments")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-depthSegments1" max="100" min="1" ng-init="inputRangeReset('depthSegments1',meshProperties.parameters.depthSegments);" ng-model="meshProperties.parameters.depthSegments" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.depthSegments]]" max="100" min="1" ng-model="meshProperties.parameters.depthSegments" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TextGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("curveSegments")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-curveSegments1" max="12" min="1" ng-init="inputRangeReset('curveSegments1',meshProperties.textParams.curveSegments);" ng-model="meshProperties.textParams.curveSegments" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.textParams.curveSegments]]" max="12" min="1" ng-model="meshProperties.textParams.curveSegments" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TextGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("bevelEnabled")]]</label>
<div class="col-sm-12">
<div class="checkbox">
<label>
<input ng-model="meshProperties.textParams.bevelEnabled" type="checkbox"/>
<span class="checkbox-material">
<span class="check"></span>
</span>
</label>
</div>
</div>
</div>
<div class="form-group" ng-if=":mainBurp:(meshProperties.type == 'TubesegmentGeometry') || (meshProperties.type == 'HeartGeometry') || (meshProperties.type == 'StarGeometry') || (meshProperties.type == 'ScholafabraLogoGeometry')">
<label class="col-sm-12 control-label">[[translateLabel("bevelEnabled")]]</label>
<div class="col-sm-12">
<div class="checkbox">
<label>
<input ng-model="meshProperties.parameters.bevelEnabled" type="checkbox"/>
<span class="checkbox-material">
<span class="check"></span>
</span>
</label>
</div>
</div>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:(meshProperties.type == 'TubesegmentGeometry') &amp;&amp; (meshProperties.parameters.bevelEnabled)">
<label class="col-sm-12 control-label">[[translateLabel("heightSegments")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-heightSegments2" max="100" min="1" ng-init="inputRangeReset('heightSegments2',meshProperties.parameters.heightSegments);" ng-model="meshProperties.parameters.heightSegments" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.heightSegments]]" max="100" min="1" ng-model="meshProperties.parameters.heightSegments" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:((meshProperties.type == 'TextGeometry') &amp;&amp; (meshProperties.textParams.bevelEnabled))">
<label class="col-sm-12 control-label">[[translateLabel("bevelSize")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-bevelSize1" ng-attr-max="[[actualObject.geometry.textParams.bevelSize > 10 ? actualObject.geometry.textParams.bevelSize : 10]]" min="0" ng-init="inputRangeReset('bevelSize1',meshProperties.textParams.bevelSize);" ng-model="meshProperties.textParams.bevelSize" step="0.1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.textParams.bevelSize]]" ng-attr-max="[[actualObject.geometry.textParams.bevelSize > 10 ? actualObject.geometry.textParams.bevelSize : 10]]" min="0" ng-model="meshProperties.textParams.bevelSize" step="0.1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:((meshProperties.type == 'TubesegmentGeometry') &amp;&amp; (meshProperties.parameters.bevelEnabled))
							                    || ((meshProperties.type == 'HeartGeometry') &amp;&amp; (meshProperties.parameters.bevelEnabled))
								                || ((meshProperties.type == 'StarGeometry') &amp;&amp; (meshProperties.parameters.bevelEnabled))">
<label class="col-sm-12 control-label">[[translateLabel("bevelSize")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-bevelSize2" max="10" min="0" ng-init="inputRangeReset('bevelSize2',meshProperties.parameters.bevelSize);" ng-model="meshProperties.parameters.bevelSize" step="0.1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.bevelSize]]" max="100" min="0" ng-model="meshProperties.parameters.bevelSize" step="0.1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:((meshProperties.type == 'TextGeometry') &amp;&amp; (meshProperties.textParams.bevelEnabled))">
<label class="col-sm-12 control-label">[[translateLabel("bevelThickness")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-bevelThickness1" ng-attr-max="[[actualObject.geometry.textParams.bevelThickness > 20 ? actualObject.geometry.textParams.bevelThickness : 20]]" min="0" ng-init="inputRangeReset('bevelThickness1',meshProperties.textParams.bevelThickness);" ng-model="meshProperties.textParams.bevelThickness" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.textParams.bevelThickness]]" ng-attr-max="[[actualObject.geometry.textParams.bevelThickness > 20 ? actualObject.geometry.textParams.bevelThickness : 20]]" min="0" ng-model="meshProperties.textParams.bevelThickness" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:((meshProperties.type == 'TubesegmentGeometry') &amp;&amp; (meshProperties.parameters.bevelEnabled))
							                    || ((meshProperties.type == 'HeartGeometry') &amp;&amp; (meshProperties.parameters.bevelEnabled))
								                || ((meshProperties.type == 'StarGeometry') &amp;&amp; (meshProperties.parameters.bevelEnabled))
								                || ((meshProperties.type == 'ScholafabraLogoGeometry') &amp;&amp; (meshProperties.parameters.bevelEnabled))">
<label class="col-sm-12 control-label">[[translateLabel("bevelSegments")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-bevelSegments1" max="100" min="0" ng-init="inputRangeReset('bevelSegments1',meshProperties.parameters.bevelSegments);" ng-model="meshProperties.parameters.bevelSegments" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.bevelSegments]]" max="100" min="0" ng-model="meshProperties.parameters.bevelSegments" step="1" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:((meshProperties.type == 'TubesegmentGeometry') &amp;&amp; (meshProperties.parameters.bevelEnabled))
							                    || ((meshProperties.type == 'HeartGeometry') &amp;&amp; (meshProperties.parameters.bevelEnabled))
								                || ((meshProperties.type == 'StarGeometry') &amp;&amp; (meshProperties.parameters.bevelEnabled))
								                || ((meshProperties.type == 'ScholafabraLogoGeometry') &amp;&amp; (meshProperties.parameters.bevelEnabled))">
<label class="col-sm-12 control-label">[[translateLabel("bevelThickness")]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-bevelThickness2" max="20" min="0" ng-init="inputRangeReset('bevelThickness2',meshProperties.parameters.bevelThickness);" ng-model="meshProperties.parameters.bevelThickness" step="1" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.parameters.bevelThickness]]" max="100" min="0" ng-model="meshProperties.parameters.bevelThickness" step="1" type="number">
</input></label>
</div>
<div>
<div class="form-group">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.transform.twist')]]</label>
<div class="col-sm-12">
<div class="checkbox">
<label>
<input ng-model="meshProperties.twisted" type="checkbox"/>
<span class="checkbox-material">
<span class="check"></span>
</span>
</label>
</div>
</div>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:meshProperties.twisted">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.transform.twistAngle')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-twistAngle" max="360" min="-360" ng-init="inputRangeReset('twistAngle',meshProperties.twistAngle);" ng-model="meshProperties.twistAngle" step="1" string-to-number="" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.twistAngle]]" max="360" min="-360" ng-model="meshProperties.twistAngle" step="1" string-to-number="" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:meshProperties.twisted">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.transform.twistAxisAngleT')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-twistAxist" max="360" min="-360" ng-init="inputRangeReset('twistAxist',meshProperties.twistAxis.t);" ng-model="meshProperties.twistAxis.t" step="1" string-to-number="" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.twistAxis.t]]" max="360" min="-360" ng-model="meshProperties.twistAxis.t" step="1" string-to-number="" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:meshProperties.twisted">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.transform.twistAxisAngleS')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-twistAxisx" max="360" min="-360" ng-init="inputRangeReset('twistAxisx',meshProperties.twistAxis.x);" ng-model="meshProperties.twistAxis.s" step="1" string-to-number="" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.twistAxis.s]]" max="360" min="-360" ng-model="meshProperties.twistAxis.s" step="1" string-to-number="" type="number">
</input></label>
</div>
<div class="form-group">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.transform.taper')]]</label>
<div class="col-sm-12">
<div class="checkbox">
<label>
<input ng-model="meshProperties.taped" type="checkbox"/>
<span class="checkbox-material">
<span class="check"></span>
</span>
</label>
</div>
</div>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:meshProperties.taped">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.transform.taperForce')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-taperForce" max="20" min="-1" ng-init="inputRangeReset('taperForce',meshProperties.taperForce);" ng-model="meshProperties.taperForce" step="0.05" string-to-number="" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.taperForce]]" max="20" min="-1" ng-model="meshProperties.taperForce" step="0.05" string-to-number="" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:meshProperties.taped">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.transform.taperPower')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-taperPower" max="10" min="1" ng-init="inputRangeReset('taperPower',meshProperties.taperPower);" ng-model="meshProperties.taperPower" step="0.5" string-to-number="" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.taperPower]]" max="10" min="1" ng-model="meshProperties.taperPower" step="0.5" string-to-number="" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:meshProperties.taped">
<label class="col-sm-2 control-label">[[i18n.t('meshProperties.transform.taperAxis')]]</label>
<div class="col-sm-10">
<select class="cad-select" ng-model="meshProperties.taperNormal" required="">
<option ng-repeat="(axis,normal) in $parent.taperNormals" value="[[axis]]">[[axis]]</option>
</select>
</div>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:meshProperties.taped">
<label class="col-sm-2 control-label">[[i18n.t('meshProperties.transform.taperIn')]]</label>
<div class="col-sm-10">
<select class="cad-select" ng-model="meshProperties.taperDimensions" required="">
<option ng-repeat="(dimensions,values) in $parent.taperDimensions" value="[[::dimensions]]">[[translateLabel(dimensions)]]</option>
</select>
</div>
</div>
<div class="form-group">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.transform.bend')]]</label>
<div class="col-sm-12">
<div class="checkbox">
<label>
<input ng-model="meshProperties.bended" type="checkbox"/>
<span class="checkbox-material">
<span class="check"></span>
</span>
</label>
</div>
</div>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:meshProperties.bended">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.transform.bendForce')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-bendForce" max="2" min="-2" ng-init="inputRangeReset('bendForce',meshProperties.bendForce);" ng-model="meshProperties.bendForce" step="0.05" string-to-number="" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.bendForce]]" max="2" min="-2" ng-model="meshProperties.bendForce" step="0.05" string-to-number="" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:meshProperties.bended">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.transform.bendAngle')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-bendAngle" max="180" min="-180" ng-init="inputRangeReset('bendAngle',meshProperties.bendAngle);" ng-model="meshProperties.bendAngle" step="1" string-to-number="" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.bendAngle]]" max="180" min="-180" ng-model="meshProperties.bendAngle" step="1" string-to-number="" type="number">
</input></label>
</div>
<div class="form-group" ng-if=":meshPropertiesBurp:meshProperties.bended">
<label class="col-sm-12 control-label">[[i18n.t('meshProperties.transform.bendOffset')]]</label>
<div class="col-sm-11 range-slider">
<input class="range-slider__range" id="range-input-bendForce" max="1" min="0" ng-init="inputRangeReset('bendOffset',meshProperties.bendOffset);" ng-model="meshProperties.bendOffset" step="0.05" string-to-number="" type="range"/>
</div>
<label class="col-sm-1 control-label">
<input class="meshproperty-value" data-original-value="[[::originalParameters.bendOffset]]" max="1" min="0" ng-model="meshProperties.bendOffset" step="0.1" string-to-number="" type="number">
</input></label>
</div>
</div>
</form>
</div>
</div>
</div>
</div>
</div>
</div>
<div id="grid">
<div class="ghost-select"><span></span></div>
</div>
<!-- Modal -->
<script id="userdefinedParameterModal.html" type="text/ng-template">
					<form class="form-horizontal userdefined-insertParameter" ng-submit="ok();">	
				        <div class="modal-header">
				            <h4 class="modal-title">[[i18n.t(modalTitleKey)]]<button type="button" class="close" ng-click="cancel()"><span aria-hidden="true">&times;</span></button></h4>
				            
				        </div>
				        <div class="modal-body">
				            
								<div class="form-group">
									<label class="col-sm-2 control-label">Id</label>
									<div class="col-sm-10">
										<input type="text" class="form-control" required ng-model="parameter.id">
									</div>
								</div>
								<div class="form-group">
									<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.labelItalian')]]</label>
									<div class="col-sm-10">
										<input type="text" class="form-control" required ng-model="parameter.labels.it">
									</div>
								</div>
								<div class="form-group">
									<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.labelEnglish')]]</label>
									<div class="col-sm-10">
										<input type="text" class="form-control" required ng-model="parameter.labels.en">
									</div>
								</div>
								<div class="form-group">
									<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.type')]]</label>
									<div class="col-sm-10">
										<select ng-model="parameter.type" required class="cad-select">
											<option value=""></option>
											<option ng-repeat="(val,label) in parametersTypes" value="[[val]]">[[i18n.t(label)]]</option>
										</select>
									</div>
								</div>
								<div class="form-group" ng-if="parameter.type == 'string'">
									<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.defaultValue')]]</label>
									<div class="col-sm-10">
										<input type="text" required class="form-control" ng-model="parameter.value">
									</div>
								</div>
								<div class="form-group" ng-if="parameter.type == 'number'">
									<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.defaultValue')]]</label>
									<div class="col-sm-10">
										<input type="number" required class="form-control" ng-model="parameter.value" step="0.01">
									</div>
								</div>
								<div class="form-group" ng-if="parameter.type == 'boolean'">
									<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.choiceValue')]] di default</label>
									<div class="col-sm-10">
										<select ng-model="parameter.value" required class="cad-select">
											<option value="true">[[i18n.t('meshProperties.userDefined.booleanTrue')]]</option>
											<option value="false">[[i18n.t('meshProperties.userDefined.booleanFalse')]]</option>
										</select>
									</div>
								</div>
								<div class="form-group" ng-if="parameter.type == 'number'" >
									<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.minimumValue')]]</label>
									<div class="col-sm-10">
										<input type="number" class="form-control" ng-model="parameter.min" step="0.01">
									</div>
								</div>
								<div class="form-group" ng-if="parameter.type == 'number'">
									<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.maximumValue')]]</label>
									<div class="col-sm-10">
										<input type="number" class="form-control" ng-model="parameter.max" step="0.01">
									</div>
								</div>
								<div class="form-group" ng-if="parameter.type == 'number'">
									<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.step')]]</label>
									<div class="col-sm-10">
										<input type="number" class="form-control" ng-model="parameter.step" step="0.01">
									</div>
								</div>
								<div ng-if="parameter.type == 'select'">
									<h3 class="col-sm-12 control-label">[[i18n.t('meshProperties.userDefined.choiceHeading')]]</h3>
									<div class="col-sm-12 " ng-repeat="choice in parameter.choices track by $index">
										<div class="form-group">
											<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.choiceValue')]]</label>
											<div class="col-sm-10">
												<input type="text" required class="form-control" ng-model="choice.value">
											</div>
										</div>
										<div class="form-group">
											<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.labelItalian')]]</label>
											<div class="col-sm-10">
												<input type="text" required class="form-control" ng-model="choice.label.it">
											</div>
										</div>
										<div class="form-group">
											<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.labelEnglish')]]</label>
											<div class="col-sm-10">
												<input type="text" required class="form-control" ng-model="choice.label.en">
											</div>
										</div>
										<div class="form-group">
											<label class="col-sm-2 control-label">[[i18n.t('meshProperties.userDefined.defaultValue')]]</label>
											<div class="col-sm-10">
												<input type="radio" required name="parameterDefault" class="form-control" ng-value="true" ng-model="choice.def">
											</div>
										</div>
										<a class="btn btn-raised btn-danger pull-right" ng-click="removeChoice($index);">[[i18n.t('meshProperties.userDefined.removeChoice')]]</a>
										<div class="clearfix"></div>
										<hr/>
									</div>
									<div class="clearfix"></div>
									<a class="btn btn-raised btn-primary pull-right" ng-click="addChoice();">[[i18n.t('meshProperties.userDefined.addChoice')]]</a>
								</div>
								<div class="clearfix"></div>
				           
				        </div>
				        <div class="modal-footer">
				            <button class="btn btn-default" type="button" ng-click="cancel()">[[i18n.t('overlay.cancel')]]</button>
				            <button class="btn btn-primary" type="submit">[[i18n.t('preferences.save')]]</button>
				        </div>
			        </form>
			    </script>
<script id="preferencesModal.html" type="text/ng-template">
			        <div class="modal-header">
			            <h4 class="modal-title"><span data-sch-i18n-text="preferences.title">[[i18n.t('preferences.title')]]</span><button type="button" class="close" ng-click="cancel()"><span aria-hidden="true">&times;</span></button></h4>
			            
			        </div>
			        <div class="modal-body" style="padding-bottom: 10px;">
			            <ul>
			                <li ng-repeat="item in :preferencesModalBurp:items">
			                    <a href="#" ng-click="$event.preventDefault(); selected.item = item;burp();">[[ item ]]</a>
			                </li>
			            </ul>
<form class="form-horizontal preferences-form">
  <div class="preferences-layout">
    <div class="preferences-column preferences-column--left">
      <div class="preferences-group preferences-group--project">
        <h5 class="preferences-group-title" data-sch-i18n-text="preferences.section.project">[[i18n.t('preferences.section.project')]]</h5>
        <div class="form-group"><label class="col-sm-4 control-label" for="preferences-project-name" data-sch-i18n-text="preferences.name">[[i18n.t('preferences.name')]]</label><div class="col-sm-8"><input id="preferences-project-name" type="text" class="form-control cad-field" ng-model="preferences.projectName"></div></div>
        <div class="form-group"><label class="col-sm-4 control-label" for="preferences-interface-locale" data-sch-i18n-text="preferences.interfaceLanguage">[[i18n.t('preferences.interfaceLanguage')]]</label><div class="col-sm-8"><div class="interface-locale-control"><div class="preferences-select-wrap"><select id="preferences-interface-locale" class="cad-select preferences-select" ng-model="interfaceLocale" ng-options="locale.code as (locale.labelKey ? i18n.t(locale.labelKey) : locale.label) for locale in interfaceLocales" ng-change="setInterfaceLocale()"></select></div><span class="interface-locale-flag" aria-hidden="true" ng-class="'interface-locale-flag--' + interfaceLocale"></span></div></div></div>
        <div class="form-group"><label class="col-sm-4 control-label" for="preferences-autosave" data-sch-i18n-text="preferences.autosave">[[i18n.t('preferences.autosave')]]</label><div class="col-sm-8 preferences-autosave-control"><div class="checkbox"><label for="preferences-autosave"><input class="cad-choice" id="preferences-autosave" type="checkbox" ng-model="preferences.autosave" ng-change="validateAutoSaveInterval()"></label></div><span ng-class="{'text-muted': !preferences.autosave}" data-sch-i18n-text="preferences.autosaveEvery">[[i18n.t('preferences.autosaveEvery')]]</span><input id="preferences-autosave-interval" type="number" class="form-control cad-field" ng-model="preferences.autoSaveInterval" min="5" step="1" ng-disabled="!preferences.autosave" ng-change="validateAutoSaveInterval()" ng-style="!preferences.autosave && {'opacity': '0.5', 'cursor': 'not-allowed', 'background-color': '#f5f5f5'}"><span ng-class="{'text-muted': !preferences.autosave}" data-sch-i18n-text="preferences.autosaveSeconds">[[i18n.t('preferences.autosaveSeconds')]]</span></div></div>
      </div>
      <div class="preferences-group preferences-group--movement">
        <h5 class="preferences-group-title" data-sch-i18n-text="preferences.section.gridPrecision">[[i18n.t('preferences.section.gridPrecision')]]</h5>
        <div class="form-group preferences-toggle-row"><label class="col-sm-4 control-label" for="preferences-grid-snap" data-sch-i18n-text="preferences.gridSnap">[[i18n.t('preferences.gridSnap')]]</label><div class="col-sm-8"><div class="checkbox"><label for="preferences-grid-snap"><input class="cad-choice" id="preferences-grid-snap" type="checkbox" ng-model="preferences.snap" ng-change="burp()"></label></div></div></div>
        <div class="preferences-compact-grid preferences-compact-grid--steps" ng-if=":preferencesModalBurp:preferences.snap">
          <div class="preferences-micro-field"><label for="preferences-translation-step" data-sch-i18n-text="preferences.translationStep">[[i18n.t('preferences.translationStep')]]</label><div class="preferences-input-suffix"><input id="preferences-translation-step" type="number" class="form-control" ng-model="preferences.translationSnap" min="0.1" step="0.1"><span>mm</span></div></div>
          <div class="preferences-micro-field"><label for="preferences-scale-step" data-sch-i18n-text="preferences.scaleStep">[[i18n.t('preferences.scaleStep')]]</label><div class="preferences-input-suffix"><input id="preferences-scale-step" aria-describedby="preferences-scale-help" type="number" class="form-control" ng-model="scaleStepDraft.value" min="0.01" step="0.01" required><span>mm</span></div></div>
          <div class="preferences-micro-field"><label for="preferences-rotation-step" data-sch-i18n-text="preferences.rotationStep">[[i18n.t('preferences.rotationStep')]]</label><div class="preferences-input-suffix"><input id="preferences-rotation-step" type="number" class="form-control" ng-model="preferences.rotationSnap" min="0" max="360" step="0.1"><span>&deg;</span></div></div>
          <div id="preferences-scale-help" class="small preferences-help">
            <strong data-sch-i18n-text="preferences.scaleMinimum">[[i18n.t('preferences.scaleMinimum')]]</strong>
            <span data-sch-i18n-text="preferences.scaleMinimumHelp">[[i18n.t('preferences.scaleMinimumHelp')]]</span>
            <strong data-sch-i18n-text="preferences.scalePrintStep">[[i18n.t('preferences.scalePrintStep')]]</strong>
            <span data-sch-i18n-text="preferences.scalePrintHelp">[[i18n.t('preferences.scalePrintHelp')]]</span>
          </div>
        </div>
        <div class="form-group preferences-toggle-row"><label class="col-sm-4 control-label" for="preferences-plane-bounds" data-sch-i18n-text="preferences.constrainShapes">[[i18n.t('preferences.constrainShapes')]]</label><div class="col-sm-8"><div class="checkbox"><label for="preferences-plane-bounds"><input class="cad-choice" id="preferences-plane-bounds" type="checkbox" ng-model="preferences.planeBounds"></label></div></div></div>
      </div>
    </div>
    <div class="preferences-column preferences-column--right">
      <div class="preferences-group preferences-group--workspace">
        <h5 class="preferences-group-title" data-sch-i18n-text="preferences.section.workspace">[[i18n.t('preferences.section.workspace')]]</h5>
        <div class="form-group"><label class="col-sm-4 control-label" for="preferences-workspace-preset" data-sch-i18n-text="preferences.workspaceDimensions">[[i18n.t('preferences.workspaceDimensions')]]</label><div class="col-sm-8"><div class="preferences-select-wrap"><select id="preferences-workspace-preset" class="cad-select preferences-select" ng-options="preset as (preset.id === 1 ? i18n.t('preferences.workspacePreset.custom') : preset.printer_name) for preset in presets track by preset.id" ng-change="burp()" ng-model="preferences.selected_preset"></select></div></div></div>
        <div class="preferences-compact-grid preferences-compact-grid--dimensions">
          <div class="preferences-micro-field"><label for="preferences-workplane-width" data-sch-i18n-text="preferences.workplaneWidth">[[i18n.t('preferences.workplaneWidth')]]</label><div class="preferences-input-suffix"><input id="preferences-workplane-width" type="number" class="form-control" ng-model="preferences.gridSize.w" min="0" ng-disabled=":preferencesModalBurp:preferences.selected_preset.id != 1"><span>mm</span></div></div>
          <div class="preferences-micro-field"><label for="preferences-workplane-depth" data-sch-i18n-text="preferences.workplaneDepth">[[i18n.t('preferences.workplaneDepth')]]</label><div class="preferences-input-suffix"><input id="preferences-workplane-depth" type="number" class="form-control" ng-model="preferences.gridSize.h" min="0" ng-disabled=":preferencesModalBurp:preferences.selected_preset.id != 1"><span>mm</span></div></div>
          <div class="preferences-micro-field"><label for="preferences-maximum-height" data-sch-i18n-text="preferences.maximumHeight">[[i18n.t('preferences.maximumHeight')]]</label><div class="preferences-input-suffix"><input id="preferences-maximum-height" type="number" class="form-control" ng-model="preferences.maxPlaneHeight" min="0" ng-disabled=":preferencesModalBurp:preferences.selected_preset.id != 1"><span>mm</span></div></div>
        </div>
        <div class="form-group"><label class="col-sm-4 control-label" for="preferences-max-isometry-copies" data-sch-i18n-text="preferences.maxIsometryCopies">[[i18n.t('preferences.maxIsometryCopies')]]</label><div class="col-sm-8"><input id="preferences-max-isometry-copies" type="number" class="form-control cad-field" ng-model="preferences.maxIsometryCopies" min="2" max="500" step="1" ng-init="preferences.maxIsometryCopies = preferences.maxIsometryCopies || 50"></div></div>
      </div>
      <div class="preferences-group preferences-group--visualization">
        <h5 class="preferences-group-title" data-sch-i18n-text="preferences.section.visualization">[[i18n.t('preferences.section.visualization')]]</h5>
        <div class="form-group preferences-toggle-row"><label class="col-sm-4 control-label" for="preferences-show-millimeters" data-sch-i18n-text="preferences.showMillimeters">[[i18n.t('preferences.showMillimeters')]]</label><div class="col-sm-8"><div class="checkbox"><label for="preferences-show-millimeters"><input class="cad-choice" id="preferences-show-millimeters" type="checkbox" ng-model="preferences.decimals"></label></div></div></div>
        <div class="form-group preferences-toggle-row"><label class="col-sm-4 control-label" for="preferences-show-maximum-height" data-sch-i18n-text="preferences.showMaximumHeight">[[i18n.t('preferences.showMaximumHeight')]]</label><div class="col-sm-8"><div class="checkbox"><label for="preferences-show-maximum-height"><input class="cad-choice" id="preferences-show-maximum-height" type="checkbox" ng-model="preferences.maxPlaneVisible"></label></div></div></div>
      </div>
      <details class="preferences-group preferences-group--advanced">
        <summary class="preferences-group-title" data-sch-i18n-text="preferences.section.advanced">[[i18n.t('preferences.section.advanced')]]</summary>
        <div class="preferences-advanced-content">
          <div class="form-group preferences-toggle-row"><label class="col-sm-4 control-label" for="preferences-antialias" data-sch-i18n-text="preferences.antialias">[[i18n.t('preferences.antialias')]]</label><div class="col-sm-8"><div class="checkbox"><label for="preferences-antialias"><input class="cad-choice" id="preferences-antialias" type="checkbox" ng-model="preferences.antialias" ng-init="preferences.antialias = preferences.antialias !== undefined ? preferences.antialias : true"></label></div></div></div>
          <div class="form-group"><label class="col-sm-4 control-label" for="preferences-share-enabled" data-sch-i18n-text="preferences.share.title">[[i18n.t('preferences.share.title')]]</label><div class="col-sm-8"><div class="checkbox"><label for="preferences-share-enabled"><input class="cad-choice" id="preferences-share-enabled" type="checkbox" ng-model="shareAccess.enabled" ng-change="onShareAccessToggle()"></label></div><p class="text-muted small preferences-help" data-sch-i18n-text="preferences.share.help">[[i18n.t('preferences.share.help')]]</p></div></div>
          <div class="form-group preferences-share-unlock" ng-if=":preferencesModalBurp:shareAccess.enabled"><label class="col-sm-4 control-label" for="preferences-share-password" data-sch-i18n-text="preferences.share.passwordLabel">[[i18n.t('preferences.share.passwordLabel')]]</label><div class="col-sm-8"><div class="input-group"><input id="preferences-share-password" type="password" class="form-control" ng-if=":preferencesModalBurp:!shareAccessUi.showPassword" ng-model="shareAccessUi.password" autocomplete="off" ng-attr-placeholder="[[i18n.t('preferences.share.passwordPlaceholder')]]" ng-keydown="$event.keyCode === 13 && unlockShareAccess()"><input id="preferences-share-password" type="text" class="form-control" ng-if=":preferencesModalBurp:shareAccessUi.showPassword" ng-model="shareAccessUi.password" autocomplete="off" ng-attr-placeholder="[[i18n.t('preferences.share.passwordPlaceholder')]]" ng-keydown="$event.keyCode === 13 && unlockShareAccess()"><span class="input-group-btn"><button class="btn btn-default" type="button" ng-click="toggleShareAccessPasswordVisibility()" ng-attr-title="[[shareAccessUi.showPassword ? i18n.t('preferences.share.hidePassword') : i18n.t('preferences.share.showPassword')]]" ng-attr-aria-label="[[shareAccessUi.showPassword ? i18n.t('preferences.share.hidePassword') : i18n.t('preferences.share.showPassword')]]"><svg ng-if="!shareAccessUi.showPassword" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:block;"><path d="M1.5 12s3.8-6 10.5-6 10.5 6 10.5 6-3.8 6-10.5 6S1.5 12 1.5 12z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"></circle></svg><svg ng-if="shareAccessUi.showPassword" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:block;"><path d="M1.5 12s3.8-6 10.5-6 10.5 6 10.5 6-3.8 6-10.5 6S1.5 12 1.5 12z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"></circle><line x1="3" y1="21" x2="21" y2="3" stroke="currentColor" stroke-width="2" stroke-linecap="round"></line></svg></button></span><span class="input-group-btn"><button class="btn btn-default" type="button" ng-click="unlockShareAccess()" ng-disabled="shareAccessUnlocking"><span ng-if="!shareAccessUnlocking" data-sch-i18n-text="preferences.share.unlock">[[i18n.t('preferences.share.unlock')]]</span><span ng-if="shareAccessUnlocking" data-sch-i18n-text="preferences.share.verifying">[[i18n.t('preferences.share.verifying')]]</span></button></span></div><p class="text-success small preferences-help" ng-if=":preferencesModalBurp:shareAccess.enabled && shareAccess.unlocked" data-sch-i18n-text="preferences.share.active">[[i18n.t('preferences.share.active')]]</p><p class="text-danger small preferences-help" ng-if=":preferencesModalBurp:(shareAccessErrorKey || shareAccessError)">[[shareAccessErrorKey ? i18n.t(shareAccessErrorKey) : shareAccessError]]</p></div></div>
          <div class="form-group journal-reminder-interval-setting"><label class="col-sm-4 control-label" for="journal-reminder-interval" data-sch-i18n-text="preferences.journal.reminderLabel">[[i18n.t('preferences.journal.reminderLabel')]]</label><div class="col-sm-8"><select id="journal-reminder-interval" class="cad-select" ng-model="journalReminderIntervalMinutes" ng-options="minutes as (i18n.t('preferences.journal.after') + ' ' + minutes + ' ' + i18n.t('preferences.journal.minutes')) for minutes in journalReminderIntervalOptions" aria-describedby="journal-reminder-interval-help"></select><p id="journal-reminder-interval-help" class="text-muted small" data-sch-i18n-text="preferences.journal.reminderHelp">[[i18n.t('preferences.journal.reminderHelp')]]</p></div></div>
          <div class="form-group journal-recoverable-copies-setting"><label class="col-sm-4 control-label" for="journal-recoverable-copies-enabled" data-sch-i18n-text="preferences.journal.recoverableLabel">[[i18n.t('preferences.journal.recoverableLabel')]]</label><div class="col-sm-8"><div class="checkbox"><label for="journal-recoverable-copies-enabled"><input class="cad-choice" id="journal-recoverable-copies-enabled" type="checkbox" ng-model="journalRecoverableCopiesEnabled" ng-change="onJournalRecoverableCopiesToggle()" aria-describedby="journal-recoverable-copies-help"></label></div><p id="journal-recoverable-copies-help" class="text-muted small journal-recoverable-copies-warning" data-sch-i18n-text="preferences.journal.recoverableWarning">[[i18n.t('preferences.journal.recoverableWarning')]] <a class="journal-recoverable-copies-info" href="javascript:void(0);" data-animation="false" data-placement="top" data-toggle="tooltip" data-trigger="hover focus" data-sch-i18n-tooltip="preferences.journal.recoverableTooltip" data-sch-i18n-tooltip-aria="preferences.journal.recoverableAria"><i class="ti-info-alt" aria-hidden="true"></i></a></p></div></div>
        </div>
      </details>
    </div>
  </div>
</form>
			        </div>
			        <div class="modal-footer">
			            <button class="btn btn-default" type="button" ng-click="cancel()" data-sch-i18n-text="preferences.cancel">[[i18n.t('preferences.cancel')]]</button>
			            <button class="btn btn-primary" type="button" ng-click="ok()" ng-disabled="preferences.snap && !scaleStepDraft.value" data-sch-i18n-text="preferences.save">[[i18n.t('preferences.save')]]</button>
			        </div>
			    </script>
<script id="importProjectModal.html" type="text/ng-template">
			        <div class="modal-header">
			            <h4 class="modal-title"><span data-sch-i18n-text="import.title">[[i18n.t('import.title')]]</span><button type="button" class="close" ng-click="cancel()"><span aria-hidden="true">&times;</span></button></h4>
			            
			        </div>
			        <div class="modal-body">
			        	<p>
			<span data-sch-i18n-text="import.instructions">[[i18n.t('import.instructions')]]</span><br/><span data-sch-i18n-text="import.formats">[[i18n.t('import.formats')]]</span>
			        	</p>
			        	<!-- <div class="flexbox-container">
				        	<a class="export-option" ng-repeat="(id,format) in formats track by $index" ng-class="{selected: id == formatSelected}" ng-click="selectFormat(id)">
								[[format.name]]
							</a>
						</div> -->
						<div ng-show=":importBurp:uploader.isHTML5">
							<div id="importerstl" nv-file-drop="" uploader="uploader">
	                            <div nv-file-over="" uploader="uploader" nv-file-select="" ng-click="openFileWindow()" over-class="uploader-over-class" class="my-drop-zone" style="min-height:60px;padding:8px;" ng-if=":importBurp:uploader.queue.length <= 0">
	                                <div class="importer-sup" data-sch-i18n-text="import.dropzone">[[i18n.t('import.dropzone')]]</div>
	                            </div>
	                            <div ng-if=":importBurp:(uploader.queue.length > 0)" style="padding:8px;">
	                            	<div class="importer-sup">[[:importBurp:fileInfo.name]] ([[:importBurp:formatBytes(fileInfo.size)]])</div>
	                            	<div ng-if="svgPreviewUrl" style="margin-top:8px;">
	                            		<img ng-attr-src="[[svgPreviewUrl]]" style="max-width:100%; max-height:180px; display:block; border:1px solid #e0e0e0; background:#fafafa;">
	                            	</div>
	                            </div>
	                        </div>
						</div>
						<input type="file" id="importInput" nv-file-select="" uploader="uploader" style="display:none;">
						<div ng-if="formatSelected == 'svg'" style="margin-top: 10px;">
							<div class="alert alert-info" ng-if="svgScaledSize">
								<strong data-sch-i18n-text="import.svg.dimensions">[[i18n.t('import.svg.dimensions')]]</strong>
								<span ng-bind="svgScaledSize.width | number:2"></span> ×
								<span ng-bind="svgScaledSize.height | number:2"></span> mm
							</div>
							<div class="alert alert-warning" ng-if="svgWarning" ng-bind="svgWarning"></div>

							<div class="form-group" style="margin-bottom: 8px;">
								<label class="control-label" data-sch-i18n-text="import.svg.scale">[[i18n.t('import.svg.scale')]]</label>
								<select class="cad-select" ng-model="svgOptions.scaleMode">
									<option value="percent" data-sch-i18n-text="import.svg.scaleMode.percent">[[i18n.t('import.svg.scaleMode.percent')]]</option>
									<option value="width" data-sch-i18n-text="import.svg.scaleMode.width">[[i18n.t('import.svg.scaleMode.width')]]</option>
									<option value="height" data-sch-i18n-text="import.svg.scaleMode.height">[[i18n.t('import.svg.scaleMode.height')]]</option>
								</select>
							</div>

							<div class="form-group" ng-if="svgOptions.scaleMode == 'percent'" style="margin-bottom: 8px;">
								<label class="control-label" data-sch-i18n-text="import.svg.scalePercent">[[i18n.t('import.svg.scalePercent')]]</label>
								<div class="range-slider">
									<input class="range-slider__range" type="range" min="1" max="400" step="1" ng-model="svgOptions.scalePercent" string-to-number="">
									<input class="meshproperty-value" type="number" min="1" max="400" step="1" ng-model="svgOptions.scalePercent" string-to-number="">
									<span>%</span>
								</div>
							</div>

							<div class="form-group" ng-if="svgOptions.scaleMode == 'width'" style="margin-bottom: 8px;">
								<label class="control-label" data-sch-i18n-text="import.svg.width">[[i18n.t('import.svg.width')]]</label>
								<input class="form-control" type="number" min="1" ng-model="svgOptions.targetWidth" string-to-number="">
							</div>

							<div class="form-group" ng-if="svgOptions.scaleMode == 'height'" style="margin-bottom: 8px;">
								<label class="control-label" data-sch-i18n-text="import.svg.height">[[i18n.t('import.svg.height')]]</label>
								<input class="form-control" type="number" min="1" ng-model="svgOptions.targetHeight" string-to-number="">
							</div>

							<div class="checkbox" style="margin-bottom: 8px;">
								<label>
									<input type="checkbox" ng-model="svgOptions.maintainAspectRatio">
									<span class="checkbox-material">
										<span class="check"></span>
									</span>
									<span data-sch-i18n-text="import.svg.maintainAspectRatio">[[i18n.t('import.svg.maintainAspectRatio')]]</span>
								</label>
							</div>

							<div class="form-group" style="margin-bottom: 8px;">
								<label class="control-label" data-sch-i18n-text="import.svg.extrusion">[[i18n.t('import.svg.extrusion')]]</label>
								<div class="range-slider">
									<input class="range-slider__range" type="range" min="1" max="100" step="1" ng-model="svgOptions.extrude" string-to-number="">
									<input class="meshproperty-value" type="number" min="1" max="100" step="1" ng-model="svgOptions.extrude" string-to-number="">
								</div>
							</div>

							<div class="checkbox">
								<label>
									<input type="checkbox" ng-model="svgOptions.stencil">
									<span class="checkbox-material">
										<span class="check"></span>
									</span>
									<span data-sch-i18n-text="import.svg.stencil">[[i18n.t('import.svg.stencil')]]</span>
								</label>
							</div>
						</div>
			        </div>
			         <div class="modal-footer">
			            <button class="btn btn-default" type="button" ng-click="cancel()" data-sch-i18n-text="import.cancel">[[i18n.t('import.cancel')]]</button>
			            <button ng-class=":importBurp:{'btn':true,'btn-primary':true,'disabled':uploader.queue.length <= 0}" type="button" ng-click="upload()" data-sch-i18n-text="import.confirm">[[i18n.t('import.confirm')]]</button>
			        </div>			    
				</script>
<script id="shareUrlModal.html" type="text/ng-template">
			        <div class="modal-header">
			            <h4 class="modal-title"><span data-sch-i18n-text="share.title">[[i18n.t('share.title')]]</span><button type="button" class="close" ng-click="cancel()"><span aria-hidden="true">&times;</span></button></h4>
			        </div>
			        <div class="modal-body">
			        	<div ng-if="!shareUrlLoading && !shareUrl">
			        		<p>
								<span data-sch-i18n-text="share.introPrefix">[[i18n.t('share.introPrefix')]]</span> <strong>[[getShareExpiryLabel(shareExpiry)]]</strong>.
							</p>
							<div class="form-group">
								<label for="shareExpirySelect" data-sch-i18n-text="share.expiryLabel">[[i18n.t('share.expiryLabel')]]</label>
								<select class="cad-select" id="shareExpirySelect" ng-model="shareExpiry" ng-options="option.value as option.label for option in shareExpiryOptions"></select>
							</div>
							<button class="btn btn-primary" ng-click="generateShareUrl()" ng-disabled="shareUrlGenerating">
								<span ng-if="!shareUrlGenerating" data-sch-i18n-text="share.generate">[[i18n.t('share.generate')]]</span>
								<span ng-if="shareUrlGenerating" data-sch-i18n-text="share.generatingButton">[[i18n.t('share.generatingButton')]]</span>
							</button>
						</div>
						<div ng-if="shareUrlLoading" class="text-center">
							<div class="sk-cube-grid">
								<div class="sk-cube sk-cube1"></div>
								<div class="sk-cube sk-cube2"></div>
								<div class="sk-cube sk-cube3"></div>
								<div class="sk-cube sk-cube4"></div>
								<div class="sk-cube sk-cube5"></div>
								<div class="sk-cube sk-cube6"></div>
								<div class="sk-cube sk-cube7"></div>
								<div class="sk-cube sk-cube8"></div>
								<div class="sk-cube sk-cube9"></div>
							</div>
							<p data-sch-i18n-text="share.generatingLoading">[[i18n.t('share.generatingLoading')]]</p>
						</div>
						<div ng-if="shareUrl && !shareUrlLoading">
							<p class="alert alert-info">
								<strong data-sch-i18n-text="share.successTitle">[[i18n.t('share.successTitle')]]</strong><br/>
								<span data-sch-i18n-text="share.successExpiryPrefix">[[i18n.t('share.successExpiryPrefix')]]</span> <strong>[[getShareExpiryLabel(generatedShareExpiry || shareExpiry)]]</strong>.
							</p>
							<div class="form-group">
								<label data-sch-i18n-text="share.urlLabel">[[i18n.t('share.urlLabel')]]</label>
								<div class="input-group">
									<input type="text" class="form-control" id="shareUrlInput" ng-model="shareUrl" readonly>
									<span class="input-group-btn">
										<button class="btn btn-default" type="button" ng-click="copyShareUrl()" data-sch-i18n-tooltip="share.copyTooltip" ng-attr-title="[[i18n.t('share.copyTooltip')]]" ng-attr-aria-label="[[i18n.t('share.copyTooltip')]]">
											<i class="ti-files"></i> <span data-sch-i18n-text="share.copy">[[i18n.t('share.copy')]]</span>
										</button>
									</span>
								</div>
							</div>
							<p class="text-muted small">
								<i class="ti-info-alt"></i> <span data-sch-i18n-text="share.info">[[i18n.t('share.info')]]</span>
							</p>
						</div>
						<div ng-if="shareUrlError" class="alert alert-danger">
							<strong data-sch-i18n-text="share.errorLabel">[[i18n.t('share.errorLabel')]]</strong> [[shareUrlError]]
						</div>
			        </div>
			        <div class="modal-footer">
			            <button class="btn btn-default" type="button" ng-click="cancel()" data-sch-i18n-text="share.close">[[i18n.t('share.close')]]</button>
			        </div>
</script>
<script id="exportModal.html" type="text/ng-template">
			        <div class="modal-header">
		            <h4 class="modal-title" id="export-project-title"><span data-sch-i18n-text="export.title">[[i18n.t('export.title')]]</span><button type="button" class="close" ng-attr-aria-label="[[i18n.t('export.cancel')]]" ng-click="cancel()"><span aria-hidden="true">&times;</span></button></h4>
			            
			        </div>
			        <div class="modal-body sc-file-panel">
			        <div class="diagnostic-export-view" ng-show="diagnosticSessionReport.view === 'export'">
<p class="file-panel-intro">[[i18n.t('export.refine.projectIntro')]]</p>
<div class="file-priorities">
<section class="file-purpose file-purpose-primary" aria-label="[[i18n.t('export.refine.continue')]]">
  <h5 class="file-purpose-title">[[i18n.t('export.refine.continue')]]</h5>
  <button type="button" class="export-option file-main-action" data-format="spj" ng-class="{selected: options.format == 'spj'}" ng-click="options.format = 'spj';ok();">
    <strong>[[i18n.t('export.action.spj')]]</strong>
    <small>[[i18n.t('export.refine.projectSPJ')]]</small>
  </button>
</section>
<section class="file-purpose" aria-label="[[i18n.t('export.refine.print')]]">
  <h5 class="file-purpose-title">[[i18n.t('export.refine.print')]]</h5>
  <button type="button" class="export-option file-main-action" data-format="stl" ng-class="{selected: options.format == 'stl'}" ng-click="isGeometryToolAllowed(sceneObjects) && (options.format = 'stl') && ok();">
    <strong>[[i18n.t('export.action.stl')]]</strong>
    <small>[[i18n.t('export.refine.stl')]]</small>
  </button>
</section>
</div>
<details class="sc-saving-help"><summary>[[i18n.t('export.storage.title')]]</summary><p>[[i18n.t('export.storage.body')]]</p><p>[[i18n.t('export.storage.browser')]]</p></details>
<section class="file-other-formats" aria-labelledby="project-other-formats">
  <h5 class="file-purpose-title" id="project-other-formats">[[i18n.t('export.refine.other')]]</h5>
  <div class="file-format-list">
<?php if ($export3mfEnabled): ?>
    <button type="button" class="export-option file-format-row" data-format="3mf" ng-click="options.format = '3mf';ok();" ng-attr-aria-label="[[i18n.t('export.action.3mf')]]"><strong>3MF</strong><small>[[i18n.t('export.help.3mf')]]</small></button>
<?php endif; ?>
    <button type="button" class="export-option file-format-row" data-format="obj" ng-class=":exportModalBurp:{selected: 'obj' == options.format}" ng-click="isGeometryToolAllowed(sceneObjects) && (options.format = 'obj') && ok();" ng-attr-aria-label="[[i18n.t('export.action.obj')]]"><strong>OBJ</strong><small>[[i18n.t('export.help.obj')]]</small></button>
    <button type="button" class="export-option file-format-row" data-format="png" ng-class=":exportModalBurp:{selected: 'png' == options.format}" ng-click="options.format = 'png';ok();" ng-attr-aria-label="[[i18n.t('export.action.png')]]"><strong>PNG</strong><small>[[i18n.t('export.help.png')]]</small></button>
    <button type="button" class="export-option file-format-row" data-format="schematic" ng-class=":exportModalBurp:{selected: 'schematic' == options.format}" ng-click="options.format = 'schematic';burp();" ng-attr-aria-label="[[i18n.t('export.action.schematic')]]"><strong>SCHEMATIC</strong><small>[[i18n.t('export.help.schematic')]]</small></button>
  </div>
</section>
<div class="mining-meshes alert alert-info" ng-show=":exportModalBurp:miningMeshes">
							<div class="sk-cube-grid">
								<div class="sk-cube sk-cube1"></div>
								<div class="sk-cube sk-cube2"></div>
								<div class="sk-cube sk-cube3"></div>
								<div class="sk-cube sk-cube4"></div>
								<div class="sk-cube sk-cube5"></div>
								<div class="sk-cube sk-cube6"></div>
								<div class="sk-cube sk-cube7"></div>
								<div class="sk-cube sk-cube8"></div>
								<div class="sk-cube sk-cube9"></div>
							</div>
							<span data-sch-i18n-text="export.mining">[[i18n.t('export.mining')]]</span><br/><span data-sch-i18n-text="export.longOperationWarning">[[i18n.t('export.longOperationWarning')]]</span>
						</div>
						<div id="minecraft-draw-area" class="minecraft-visualizer" ng-show="options.format == 'schematic' && !miningMeshes" ng-click="clickListen($event);">
							<div class="sizes" ng-show="!miningMeshes">
								<span data-sch-i18n-text="export.resolution">[[i18n.t('export.resolution')]]</span>
								<ul>
									<li><a href="javascript:void(0)" ng-click="changeResolution('low')" ng-class=":exportModalBurp:{selected: selectedRes == 'low'}" data-sch-i18n-text="export.resolution.low">[[i18n.t('export.resolution.low')]]</a></li>
									<li><a href="javascript:void(0)" ng-click="changeResolution('mid')" ng-class=":exportModalBurp:{selected: selectedRes == 'mid'}" data-sch-i18n-text="export.resolution.mid">[[i18n.t('export.resolution.mid')]]</a></li>
									<li><a href="javascript:void(0)" ng-click="changeResolution('hi')" ng-class=":exportModalBurp:{selected: selectedRes == 'hi'}" data-sch-i18n-text="export.resolution.high">[[i18n.t('export.resolution.high')]]</a></li>
								</ul>
							</div>
							<div class="mined-colors">
								<ul class="main-list">
									<li ng-repeat="mined in :exportModalBurp:minedObjects track by $index" ng-class=":exportModalBurp:{'active':(toggledMesh == $index)}">
										<a href="javascript:void(0);" ng-click="openColorList($index);" ng-mouseover=":exportModalBurp:hoverIn($index)" ng-mouseleave=":exportModalBurp:hoverOut($index)">
											<div class="mined-color-circle" ng-style=":exportModalBurp:{'background-color':mined.color.color}"></div>
											<div class="mined-color-text">[[:exportModalBurp:$parent.mineColors[mined.color.color] ]]</div>
										</a>
									</li>
								</ul>
								<ul ng-class=":exportModalBurp:{'color-selection-list':true,opened:(toggledMesh != null)}" ng-if=":exportModalBurp:(toggledMesh != null)">
									<li ng-repeat="(hex,label) in :exportModalBurp:$parent.mineColors track by $index">
										<a href="javascript:void(0);" ng-click="setMineColor(hex);">
											<div class="mined-color-circle" ng-style=":exportModalBurp:{'background-color':hex}"></div>
											<div class="mined-color-text">[[:exportModalBurp:label]]</div>
										</a>
									</li>
								</ul>
							</div>
							<div class="canvas">
								<div class="btn-group-vertical panels-buttons" role="group" ng-attr-aria-label="[[i18n.t('accessibility.export.previewControls')]]">
									<button type="button" ng-click="goHome();" data-tool="home" class="btn btn-default tools-button ti-home home" data-toggle="tooltip" data-animation="false" data-placement="right" data-sch-i18n-tooltip="export.preview.home" ng-attr-title="[[i18n.t('export.preview.home')]]" ng-attr-aria-label="[[i18n.t('export.preview.home')]]"></button>
									<button type="button" ng-click="zoomGrid('+');" class="btn btn-default tools-button zoom-button ti-zoom-in" data-toggle="tooltip" data-animation="false" data-placement="right" data-sch-i18n-tooltip="export.preview.zoomIn" ng-attr-title="[[i18n.t('export.preview.zoomIn')]]" ng-attr-aria-label="[[i18n.t('export.preview.zoomIn')]]"></button>
									<button type="button" ng-click="zoomGrid('-');" class="btn btn-default tools-button zoom-button ti-zoom-out" data-toggle="tooltip" data-animation="false" data-placement="right" data-sch-i18n-tooltip="export.preview.zoomOut" ng-attr-title="[[i18n.t('export.preview.zoomOut')]]" ng-attr-aria-label="[[i18n.t('export.preview.zoomOut')]]"></button>
								</div>
							</div>
						</div>
						</div>
						<section class="diagnostic-session-report" ng-show="diagnosticSessionReport.view === 'report'" aria-labelledby="diagnostic-session-report-title">
							<h5 id="diagnostic-session-report-title"><svg class="diagnostic-heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.2 4.3 12.8A5 5 0 0 1 11.4 5.8L12 6.4l.6-.6a5 5 0 0 1 7.1 7Z"/></svg><span data-sch-i18n-text="export.diagnostic.title">[[i18n.t('export.diagnostic.title')]]</span></h5>
							<p class="diagnostic-session-intro" data-sch-i18n-text="export.diagnostic.intro">[[i18n.t('export.diagnostic.intro')]]</p>
							<div class="diagnostic-choice-box"><h6 data-sch-i18n-text="export.diagnostic.choiceTitle">[[i18n.t('export.diagnostic.choiceTitle')]]</h6><p data-sch-i18n-text="export.diagnostic.choiceBody">[[i18n.t('export.diagnostic.choiceBody')]]</p></div>
							<div class="diagnostic-download-card diagnostic-download-card-primary">
								<div><h6 data-sch-i18n-text="export.diagnostic.sessionTitle">[[i18n.t('export.diagnostic.sessionTitle')]]</h6><p data-sch-i18n-text="export.diagnostic.sessionBody">[[i18n.t('export.diagnostic.sessionBody')]]</p></div>
								<button id="diagnostic-session-report-download" class="btn btn-primary" type="button" ng-click="downloadDiagnosticSessionReport()" data-sch-i18n-text="export.diagnostic.download">[[i18n.t('export.diagnostic.download')]]</button>
							</div>
							<div id="diagnostic-session-report-preview" ng-show="diagnosticSessionReport.previewOpen">
								<div><h6 data-sch-i18n-text="export.diagnostic.containsTitle">[[i18n.t('export.diagnostic.containsTitle')]]</h6><ul><li data-sch-i18n-text="export.diagnostic.contains.versionBrowser">[[i18n.t('export.diagnostic.contains.versionBrowser')]]</li><li data-sch-i18n-text="export.diagnostic.contains.operations">[[i18n.t('export.diagnostic.contains.operations')]]</li><li data-sch-i18n-text="export.diagnostic.contains.errors">[[i18n.t('export.diagnostic.contains.errors')]]</li><li data-sch-i18n-text="export.diagnostic.contains.booleansIsometries">[[i18n.t('export.diagnostic.contains.booleansIsometries')]]</li></ul></div>
								<div><h6 data-sch-i18n-text="export.diagnostic.excludesTitle">[[i18n.t('export.diagnostic.excludesTitle')]]</h6><ul><li data-sch-i18n-text="export.diagnostic.excludes.project">[[i18n.t('export.diagnostic.excludes.project')]]</li><li data-sch-i18n-text="export.diagnostic.excludes.geometry">[[i18n.t('export.diagnostic.excludes.geometry')]]</li><li data-sch-i18n-text="export.diagnostic.excludes.paths">[[i18n.t('export.diagnostic.excludes.paths')]]</li><li data-sch-i18n-text="export.diagnostic.excludes.media">[[i18n.t('export.diagnostic.excludes.media')]]</li></ul></div>
								<p class="diagnostic-preview-closing" data-sch-i18n-text="export.diagnostic.closing">[[i18n.t('export.diagnostic.closing')]]</p>
							</div>
							<div class="file-data-disclosures">
<button id="diagnostic-session-report-preview-toggle" class="btn btn-link diagnostic-preview-toggle" type="button" ng-click="toggleDiagnosticSessionReportPreview()" aria-controls="diagnostic-session-report-preview" aria-expanded="[[diagnosticSessionReport.previewOpen ? 'true' : 'false']]" data-sch-i18n-text="export.diagnostic.previewToggle">[[i18n.t('export.diagnostic.previewToggle')]]</button>
  <button id="diagnostic-session-send-toggle" class="btn btn-link diagnostic-preview-toggle" type="button" ng-click="diagnosticSessionReport.sendHelpOpen = !diagnosticSessionReport.sendHelpOpen" aria-controls="diagnostic-session-send-help" ng-attr-aria-expanded="[[diagnosticSessionReport.sendHelpOpen ? 'true' : 'false']]" data-sch-i18n-text="export.diagnostic.sendHelp">[[i18n.t('export.diagnostic.sendHelp')]]</button>
</div>
<div id="diagnostic-session-send-help" class="file-send-help" ng-show="diagnosticSessionReport.sendHelpOpen" role="region" aria-labelledby="diagnostic-session-send-toggle">
  <h6 data-sch-i18n-text="export.diagnostic.sendClassTitle">[[i18n.t('export.diagnostic.sendClassTitle')]]</h6>
  <p data-sch-i18n-text="export.diagnostic.sendClassBody">[[i18n.t('export.diagnostic.sendClassBody')]]</p>
  <h6 data-sch-i18n-text="export.diagnostic.sendIndividualTitle">[[i18n.t('export.diagnostic.sendIndividualTitle')]]</h6>
  <p><span data-sch-i18n-text="export.diagnostic.sendIndividualBody">[[i18n.t('export.diagnostic.sendIndividualBody')]]</span> <a href="mailto:info@scholafabra.com">info@scholafabra.com</a>.</p>
</div>
							<p id="diagnostic-session-report-status" aria-live="polite">[[diagnosticSessionReport.status]]</p>
							<div class="diagnostic-isometry-case" ng-if="hasDiagnosticIsometryCase()">
								<div><h6 data-sch-i18n-text="export.diagnostic.isometryTitle">[[i18n.t('export.diagnostic.isometryTitle')]]</h6><p data-sch-i18n-text="export.diagnostic.isometryBody">[[i18n.t('export.diagnostic.isometryBody')]]</p></div>
								<button id="diagnostic-isometry-case-download" class="btn btn-default" type="button" ng-click="downloadDiagnosticIsometryCase()" data-sch-i18n-text="export.diagnostic.isometryDownload">[[i18n.t('export.diagnostic.isometryDownload')]]</button>
								<p id="diagnostic-isometry-case-status" aria-live="polite">[[diagnosticSessionReport.caseStatus]]</p>
							</div>
						</section>
			        </div>
			         <div class="modal-footer diagnostic-export-footer">
			         <div class="diagnostic-report-entry" ng-show="diagnosticSessionReport.view === 'export'">
			         <button id="diagnostic-session-report-open" class="diagnostic-report-banner file-data-entry" type="button" ng-click="showDiagnosticSessionReport()">
  <span><strong>[[i18n.t('export.diagnostic.title')]]</strong><small>[[i18n.t('export.refine.dataIntro')]]</small></span>
  <span aria-hidden="true" class="file-data-arrow">›</span>
</button>
			         </div>
			         <div ng-show="diagnosticSessionReport.view === 'export'">
			            <button class="btn btn-default" type="button" ng-click="cancel()" data-sch-i18n-text="export.cancel">[[i18n.t('export.cancel')]]</button>
			            <button ng-show="options.format == 'schematic'" ng-class=":exportModalBurp:{'btn':true,'btn-primary':true,'disabled':options.format == null || miningMeshes}" type="button" ng-click="ok()" data-sch-i18n-text="export.downloadClose">[[i18n.t('export.downloadClose')]]</button>
			            </div>
			            <div ng-show="diagnosticSessionReport.view === 'report'">
			            <button id="diagnostic-session-report-back" class="btn btn-link" type="button" ng-click="showExportProjectView()" data-sch-i18n-text="export.back">[[i18n.t('export.back')]]</button>
			            </div>
			        </div>			    
				</script>
<script id="backgroundImageModal.html" type="text/ng-template">
			        <div class="modal-header">
			            <h4 class="modal-title"><span data-sch-i18n-text="background.title">[[i18n.t('background.title')]]</span><button type="button" class="close" ng-click="cancel()"><span aria-hidden="true">&times;</span></button></h4>
			        </div>
			        <div class="modal-body" ng-init="imageSettings = imageSettings || {horizontal: {opacity: 50, anchor: 'center', maintainAspectRatio: true, scale: 100}, vertical: {opacity: 50, anchor: 'center', maintainAspectRatio: true, scale: 100}}">
			            <div class="alert alert-info" role="alert" style="margin-bottom: 20px;font-size:11px">
			                <span data-sch-i18n-text="background.instructions">[[i18n.t('background.instructions')]]</span><br>
			                <strong data-sch-i18n-text="background.currentDimensions">[[i18n.t('background.currentDimensions')]]</strong> <span ng-bind="currentWidth"></span> × <span ng-bind="currentDepth"></span> × <span ng-bind="currentHeight"></span> mm<br>
			                <span data-sch-i18n-text="background.preferencesPrefix">[[i18n.t('background.preferencesPrefix')]]</span> <a href="#" ng-click="openPreferences(); $event.preventDefault();" style="text-decoration: underline; cursor: pointer; color: #31708f; font-weight: bold;" data-sch-i18n-text="background.preferencesLink">[[i18n.t('background.preferencesLink')]]</a> <span data-sch-i18n-text="background.preferencesSuffix">[[i18n.t('background.preferencesSuffix')]]</span>
			            </div>
			            <form class="form-horizontal">
			                <div class="form-group">
			                    <label class="col-sm-4 control-label background-plane-label"><span class="background-plane-icon background-plane-icon--horizontal" aria-hidden="true"></span><span data-sch-i18n-text="background.horizontal.image">[[i18n.t('background.horizontal.image')]]</span></label>
			                    <div class="col-sm-8">
			                        <input type="file" accept="image/*" id="background-image-horizontal" onchange="(function(e) { var input = e.target || e.currentTarget || document.getElementById('background-image-horizontal'); if(!input || !input.files || input.files.length === 0) return; var scope = angular.element(document.querySelector('#background-image-horizontal')).scope() || angular.element(document.querySelector('#background-image-horizontal')).isolateScope(); if(scope && scope.handleFileSelect) { scope.handleFileSelect(e, 'horizontal'); } else { console.error('Scope non trovato o handleFileSelect non disponibile'); } })(event || window.event);" style="display: none;">
			                        <button type="button" class="btn btn-default" onclick="document.getElementById('background-image-horizontal').click()" data-sch-i18n-text="background.horizontal.choose">[[i18n.t('background.horizontal.choose')]]</button>
			                        <button type="button" class="btn btn-danger" ng-click="removeBackgroundImage('horizontal')" ng-if="hasBackgroundImage('horizontal')" data-sch-i18n-text="background.horizontal.remove">[[i18n.t('background.horizontal.remove')]]</button>
			                        <div ng-if="hasBackgroundImage('horizontal') && imagePreviews.horizontal" class="preview-container" style="margin-top: 10px;">
			                            <div ng-style="getPreviewStyle('horizontal')"></div>
			                        </div>
			                        <div ng-if="hasBackgroundImage('horizontal')" style="margin-top: 15px;">
			                            <div class="form-group" style="margin-bottom: 10px;">
			                                <label class="col-sm-4 control-label" style="padding-top: 5px;" data-sch-i18n-text="background.horizontal.alignment">[[i18n.t('background.horizontal.alignment')]]</label>
			                                <div class="col-sm-8">
			                                    <select class="cad-select" ng-model="imageSettings.horizontal.anchor" ng-init="imageSettings.horizontal.anchor = imageSettings.horizontal.anchor || 'center'">
			                                        <option value="center" data-sch-i18n-text="background.horizontal.anchor.center">[[i18n.t('background.horizontal.anchor.center')]]</option>
			                                        <option value="top-left" data-sch-i18n-text="background.horizontal.anchor.topLeft">[[i18n.t('background.horizontal.anchor.topLeft')]]</option>
			                                        <option value="top-center" data-sch-i18n-text="background.horizontal.anchor.topCenter">[[i18n.t('background.horizontal.anchor.topCenter')]]</option>
			                                        <option value="top-right" data-sch-i18n-text="background.horizontal.anchor.topRight">[[i18n.t('background.horizontal.anchor.topRight')]]</option>
			                                        <option value="left-center" data-sch-i18n-text="background.horizontal.anchor.leftCenter">[[i18n.t('background.horizontal.anchor.leftCenter')]]</option>
			                                        <option value="right-center" data-sch-i18n-text="background.horizontal.anchor.rightCenter">[[i18n.t('background.horizontal.anchor.rightCenter')]]</option>
			                                        <option value="bottom-left" data-sch-i18n-text="background.horizontal.anchor.bottomLeft">[[i18n.t('background.horizontal.anchor.bottomLeft')]]</option>
			                                        <option value="bottom-center" data-sch-i18n-text="background.horizontal.anchor.bottomCenter">[[i18n.t('background.horizontal.anchor.bottomCenter')]]</option>
			                                        <option value="bottom-right" data-sch-i18n-text="background.horizontal.anchor.bottomRight">[[i18n.t('background.horizontal.anchor.bottomRight')]]</option>
			                                    </select>
			                                </div>
			                            </div>
			                            <div class="form-group" style="margin-bottom: 10px;">
			                                <label id="cad-background-horizontal-opacity-label" for="cad-background-horizontal-opacity" class="col-sm-4 control-label" style="padding-top: 5px;" data-sch-i18n-text="background.horizontal.opacity">[[i18n.t('background.horizontal.opacity')]]</label>
			                                <div class="col-sm-8">
			                                    <div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
			                                        <input class="range-slider__range" type="range" aria-labelledby="cad-background-horizontal-opacity-label" ng-model="imageSettings.horizontal.opacity" min="0" max="100" step="1" numeric-range-model>
			                                        <span class="inspector-thumb-value-box"><input id="cad-background-horizontal-opacity" class="inspector-thumb-value-number" type="number" min="0" max="100" step="1"><span class="pyramid-inspector-v1-unit">%</span></span>
			                                    </div>
			                                </div>
			                            </div>
			                            <div class="form-group" style="margin-bottom: 10px;">
			                                <label id="cad-background-horizontal-scale-label" for="cad-background-horizontal-scale" class="col-sm-4 control-label" style="padding-top: 5px;" data-sch-i18n-text="background.horizontal.scale">[[i18n.t('background.horizontal.scale')]]</label>
			                                <div class="col-sm-8">
			                                    <div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
			                                        <input class="range-slider__range" type="range" aria-labelledby="cad-background-horizontal-scale-label" ng-model="horizontalScaleControl.value" ng-change="horizontalScaleControl.update()" ng-attr-min="[[horizontalScaleControl.min]]" ng-attr-max="[[horizontalScaleControl.max]]" step="any" ng-disabled="!horizontalScaleControl.ready" numeric-range-model>
			                                        <span class="inspector-thumb-value-box"><input id="cad-background-horizontal-scale" class="inspector-thumb-value-number" type="number" ng-attr-min="[[horizontalScaleControl.min]]" ng-attr-max="[[horizontalScaleControl.max]]" step="any" ng-disabled="!horizontalScaleControl.ready"><span class="pyramid-inspector-v1-unit">%</span></span>
			                                    </div>
			                                </div>
			                            </div>
			                            <div class="form-group" style="margin-bottom: 10px;">
			                                <label class="col-sm-4 control-label" style="padding-top: 5px;"></label>
			                                <div class="col-sm-8">
			                                    <label>
			                                        <input type="checkbox" ng-model="imageSettings.horizontal.maintainAspectRatio" ng-init="imageSettings.horizontal.maintainAspectRatio = imageSettings.horizontal.maintainAspectRatio !== false">
			                                        <span data-sch-i18n-text="background.horizontal.maintainAspectRatio">[[i18n.t('background.horizontal.maintainAspectRatio')]]</span>
			                                    </label>
			                                </div>
			                            </div>
			                        </div>
			                    </div>
			                </div>
			                <div class="form-group">
			                    <label class="col-sm-4 control-label background-plane-label"><span class="background-plane-icon background-plane-icon--vertical" aria-hidden="true"></span><span data-sch-i18n-text="background.vertical.image">[[i18n.t('background.vertical.image')]]</span></label>
			                    <div class="col-sm-8">
			                        <input type="file" accept="image/*" id="background-image-vertical" onchange="(function(e) { var input = e.target || e.currentTarget || document.getElementById('background-image-vertical'); if(!input || !input.files || input.files.length === 0) return; var scope = angular.element(document.querySelector('#background-image-vertical')).scope() || angular.element(document.querySelector('#background-image-vertical')).isolateScope(); if(scope && scope.handleFileSelect) { scope.handleFileSelect(e, 'vertical'); } else { console.error('Scope non trovato o handleFileSelect non disponibile'); } })(event || window.event);" style="display: none;">
			                        <button type="button" class="btn btn-default" onclick="document.getElementById('background-image-vertical').click()" data-sch-i18n-text="background.vertical.choose">[[i18n.t('background.vertical.choose')]]</button>
			                        <button type="button" class="btn btn-danger" ng-click="removeBackgroundImage('vertical')" ng-if="hasBackgroundImage('vertical')" data-sch-i18n-text="background.vertical.remove">[[i18n.t('background.vertical.remove')]]</button>
			                        <div ng-if="hasBackgroundImage('vertical') && imagePreviews.vertical" class="preview-container" style="margin-top: 10px;">
			                            <div ng-style="getPreviewStyle('vertical')"></div>
			                        </div>
			                        <div ng-if="hasBackgroundImage('vertical')" style="margin-top: 15px;">
			                            <div class="form-group" style="margin-bottom: 10px;">
			                                <label class="col-sm-4 control-label" style="padding-top: 5px;" data-sch-i18n-text="background.vertical.alignment">[[i18n.t('background.vertical.alignment')]]</label>
			                                <div class="col-sm-8">
			                                    <select class="cad-select" ng-model="imageSettings.vertical.anchor" ng-init="imageSettings.vertical.anchor = imageSettings.vertical.anchor || 'center'">
			                                        <option value="center" data-sch-i18n-text="background.vertical.anchor.center">[[i18n.t('background.vertical.anchor.center')]]</option>
			                                        <option value="top-left" data-sch-i18n-text="background.vertical.anchor.topLeft">[[i18n.t('background.vertical.anchor.topLeft')]]</option>
			                                        <option value="top-center" data-sch-i18n-text="background.vertical.anchor.topCenter">[[i18n.t('background.vertical.anchor.topCenter')]]</option>
			                                        <option value="top-right" data-sch-i18n-text="background.vertical.anchor.topRight">[[i18n.t('background.vertical.anchor.topRight')]]</option>
			                                        <option value="left-center" data-sch-i18n-text="background.vertical.anchor.leftCenter">[[i18n.t('background.vertical.anchor.leftCenter')]]</option>
			                                        <option value="right-center" data-sch-i18n-text="background.vertical.anchor.rightCenter">[[i18n.t('background.vertical.anchor.rightCenter')]]</option>
			                                        <option value="bottom-left" data-sch-i18n-text="background.vertical.anchor.bottomLeft">[[i18n.t('background.vertical.anchor.bottomLeft')]]</option>
			                                        <option value="bottom-center" data-sch-i18n-text="background.vertical.anchor.bottomCenter">[[i18n.t('background.vertical.anchor.bottomCenter')]]</option>
			                                        <option value="bottom-right" data-sch-i18n-text="background.vertical.anchor.bottomRight">[[i18n.t('background.vertical.anchor.bottomRight')]]</option>
			                                    </select>
			                                </div>
			                            </div>
			                            <div class="form-group" style="margin-bottom: 10px;">
			                                <label id="cad-background-vertical-opacity-label" for="cad-background-vertical-opacity" class="col-sm-4 control-label" style="padding-top: 5px;" data-sch-i18n-text="background.vertical.opacity">[[i18n.t('background.vertical.opacity')]]</label>
			                                <div class="col-sm-8">
			                                    <div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
			                                        <input class="range-slider__range" type="range" aria-labelledby="cad-background-vertical-opacity-label" ng-model="imageSettings.vertical.opacity" min="0" max="100" step="1" numeric-range-model>
			                                        <span class="inspector-thumb-value-box"><input id="cad-background-vertical-opacity" class="inspector-thumb-value-number" type="number" min="0" max="100" step="1"><span class="pyramid-inspector-v1-unit">%</span></span>
			                                    </div>
			                                </div>
			                            </div>
			                            <div class="form-group" style="margin-bottom: 10px;">
			                                <label id="cad-background-vertical-scale-label" for="cad-background-vertical-scale" class="col-sm-4 control-label" style="padding-top: 5px;" data-sch-i18n-text="background.vertical.scale">[[i18n.t('background.vertical.scale')]]</label>
			                                <div class="col-sm-8">
			                                    <div class="inspector-thumb-value cad-thumb" inspector-thumb-value inspector-use-range-model>
			                                        <input class="range-slider__range" type="range" aria-labelledby="cad-background-vertical-scale-label" ng-model="verticalScaleControl.value" ng-change="verticalScaleControl.update()" ng-attr-min="[[verticalScaleControl.min]]" ng-attr-max="[[verticalScaleControl.max]]" step="any" ng-disabled="!verticalScaleControl.ready" numeric-range-model>
			                                        <span class="inspector-thumb-value-box"><input id="cad-background-vertical-scale" class="inspector-thumb-value-number" type="number" ng-attr-min="[[verticalScaleControl.min]]" ng-attr-max="[[verticalScaleControl.max]]" step="any" ng-disabled="!verticalScaleControl.ready"><span class="pyramid-inspector-v1-unit">%</span></span>
			                                    </div>
			                                </div>
			                            </div>
			                            <div class="form-group" style="margin-bottom: 10px;">
			                                <label class="col-sm-4 control-label" style="padding-top: 5px;"></label>
			                                <div class="col-sm-8">
			                                    <label>
			                                        <input type="checkbox" ng-model="imageSettings.vertical.maintainAspectRatio" ng-init="imageSettings.vertical.maintainAspectRatio = imageSettings.vertical.maintainAspectRatio !== false">
			                                        <span data-sch-i18n-text="background.vertical.maintainAspectRatio">[[i18n.t('background.vertical.maintainAspectRatio')]]</span>
			                                    </label>
			                                </div>
			                            </div>
			                        </div>
			                    </div>
			                </div>
			            </form>
			        </div>
			        <div class="modal-footer">
			            <button type="button" class="btn btn-default" ng-click="cancel()" data-sch-i18n-text="background.cancel">[[i18n.t('background.cancel')]]</button>
			            <button type="button" class="btn btn-primary" ng-click="applyBackgroundImages()" data-sch-i18n-text="background.apply">[[i18n.t('background.apply')]]</button>
			        </div>
			    </script>
<script id="exportSelectedModal.html" type="text/ng-template">
			        <div class="modal-header">
		            <h4 class="modal-title" id="export-selection-title"><span data-sch-i18n-text="exportSelected.title">[[i18n.t('exportSelected.title')]]</span><button type="button" class="close" ng-attr-aria-label="[[i18n.t('export.cancel')]]" ng-click="cancel()"><span aria-hidden="true">&times;</span></button></h4>
			            
			        </div>
			        <div class="modal-body sc-file-panel">
<p class="file-panel-intro">[[i18n.t('export.refine.selectionIntro')]]</p>
<div class="file-priorities">
<section class="file-purpose file-purpose-primary" aria-label="[[i18n.t('export.refine.continue')]]">
  <h5 class="file-purpose-title">[[i18n.t('export.refine.continue')]]</h5>
  <button type="button" class="export-option file-main-action" data-format="spj" ng-class="{selected: options.format == 'spj'}" ng-click="selectFormat('spj');">
    <strong>[[i18n.t('export.selected.spj')]]</strong>
    <small>[[i18n.t('export.refine.selectionSPJ')]]</small>
  </button>
</section>
<section class="file-purpose" aria-label="[[i18n.t('export.refine.print')]]">
  <h5 class="file-purpose-title">[[i18n.t('export.refine.print')]]</h5>
  <button type="button" class="export-option file-main-action" data-format="stl" ng-class="{selected: options.format == 'stl'}" ng-click="selectFormat('stl');">
    <strong>[[i18n.t('export.selected.stl')]]</strong>
    <small>[[i18n.t('export.refine.stl')]]</small>
  </button>
</section>
</div>
<section class="file-other-formats" aria-labelledby="selection-other-formats">
  <h5 class="file-purpose-title" id="selection-other-formats">[[i18n.t('export.refine.other')]]</h5>
  <div class="file-format-list">
    <button type="button" class="export-option file-format-row" ng-repeat="id in [<?php if ($export3mfEnabled) echo "'3mf',"; ?>'obj','png','schematic']" ng-attr-data-format="[[id]]" ng-class=":exportSelectedModalBurp:{selected: id == options.format}" ng-click="selectFormat(id);" ng-attr-aria-label="[[i18n.t('export.selected.' + id)]]">
      <strong>[[id.toUpperCase()]]</strong><small>[[i18n.t('export.help.' + id)]]</small>
    </button>
  </div>
</section>
<p class="file-scope-note">[[i18n.t('exportSelected.formats')]]</p>
<div class="mining-meshes alert alert-info" ng-if=":exportSelectedModalBurp:miningMeshes">
							<div class="sk-cube-grid">
								<div class="sk-cube sk-cube1"></div>
								<div class="sk-cube sk-cube2"></div>
								<div class="sk-cube sk-cube3"></div>
								<div class="sk-cube sk-cube4"></div>
								<div class="sk-cube sk-cube5"></div>
								<div class="sk-cube sk-cube6"></div>
								<div class="sk-cube sk-cube7"></div>
								<div class="sk-cube sk-cube8"></div>
								<div class="sk-cube sk-cube9"></div>
							</div>
							<span data-sch-i18n-text="exportSelected.mining">[[i18n.t('exportSelected.mining')]]</span><br/><span data-sch-i18n-text="exportSelected.longOperationWarning">[[i18n.t('exportSelected.longOperationWarning')]]</span>
						</div>
						<div id="minecraft-draw-area-single" class="minecraft-visualizer" ng-show="options.format == 'schematic' && !miningMeshes" ng-click="clickListen($event);">
							<div class="sizes" ng-show="!miningMeshes">
								<span data-sch-i18n-text="exportSelected.resolution">[[i18n.t('exportSelected.resolution')]]</span>
								<ul>
									<li><a href="javascript:void(0)" ng-click="changeResolution('low')" ng-class=":exportSelectedModalBurp:{selected: selectedRes == 'low'}" data-sch-i18n-text="exportSelected.resolution.low">[[i18n.t('exportSelected.resolution.low')]]</a></li>
									<li><a href="javascript:void(0)" ng-click="changeResolution('mid')" ng-class=":exportSelectedModalBurp:{selected: selectedRes == 'mid'}" data-sch-i18n-text="exportSelected.resolution.mid">[[i18n.t('exportSelected.resolution.mid')]]</a></li>
									<li><a href="javascript:void(0)" ng-click="changeResolution('hi')" ng-class=":exportSelectedModalBurp:{selected: selectedRes == 'hi'}" data-sch-i18n-text="exportSelected.resolution.high">[[i18n.t('exportSelected.resolution.high')]]</a></li>
								</ul>
							</div>
							<div class="mined-colors">
								<ul class="main-list">
									<li ng-repeat="mined in :exportSelectedModalBurp:minedObjects track by $index" ng-class=":exportSelectedModalBurp:{'active':(toggledMesh == $index)}">
										<a href="javascript:void(0);" ng-click="openColorList($index);" ng-mouseover=":exportSelectedModalBurp:hoverIn($index)" ng-mouseleave=":exportSelectedModalBurp:hoverOut($index)">
											<div class="mined-color-circle" ng-style=":exportSelectedModalBurp:{'background-color':mined.color.color}"></div>
											<div class="mined-color-text">[[:exportSelectedModalBurp:$parent.mineColors[mined.color.color] ]]</div>
										</a>
									</li>
								</ul>
								<ul ng-class=":exportSelectedModalBurp:{'color-selection-list':true,opened:(toggledMesh != null)}" ng-if=":exportSelectedModalBurp:(toggledMesh != null)">
									<li ng-repeat="(hex,label) in :exportSelectedModalBurp:$parent.mineColors track by $index">
										<a href="javascript:void(0);" ng-click="setMineColor(hex);">
											<div class="mined-color-circle" ng-style=":exportSelectedModalBurp:{'background-color':hex}"></div>
											<div class="mined-color-text">[[label]]</div>
										</a>
									</li>
								</ul>
								
							</div>
							<div class="canvas">
								<div class="btn-group-vertical panels-buttons" role="group" ng-attr-aria-label="[[i18n.t('accessibility.exportSelected.previewControls')]]">
									<button type="button" ng-click="goHome();" data-tool="home" class="btn btn-default tools-button ti-home home" data-toggle="tooltip" data-animation="false" data-placement="right" data-sch-i18n-tooltip="exportSelected.preview.home" ng-attr-title="[[i18n.t('exportSelected.preview.home')]]" ng-attr-aria-label="[[i18n.t('exportSelected.preview.home')]]"></button>
									<button type="button" ng-click="zoomGrid('+');" class="btn btn-default tools-button zoom-button ti-zoom-in" data-toggle="tooltip" data-animation="false" data-placement="right" data-sch-i18n-tooltip="exportSelected.preview.zoomIn" ng-attr-title="[[i18n.t('exportSelected.preview.zoomIn')]]" ng-attr-aria-label="[[i18n.t('exportSelected.preview.zoomIn')]]"></button>
									<button type="button" ng-click="zoomGrid('-');" class="btn btn-default tools-button zoom-button ti-zoom-out" data-toggle="tooltip" data-animation="false" data-placement="right" data-sch-i18n-tooltip="exportSelected.preview.zoomOut" ng-attr-title="[[i18n.t('exportSelected.preview.zoomOut')]]" ng-attr-aria-label="[[i18n.t('exportSelected.preview.zoomOut')]]"></button>
								</div>
							</div>
						</div>

			        </div>
			         <div class="modal-footer">
			            <button class="btn btn-default" type="button" ng-click="cancel()" data-sch-i18n-text="exportSelected.cancel">[[i18n.t('exportSelected.cancel')]]</button>
			            <button ng-show="options.format == 'schematic'" ng-class=":exportSelectedModalBurp:{'btn':true,'btn-primary':true,'disabled':options.format == null}" type="button" ng-click="ok()" data-sch-i18n-text="exportSelected.downloadClose">[[i18n.t('exportSelected.downloadClose')]]</button>
			        </div>			    
				</script>
</div>
<!-- Footer rimosso per guadagnare spazio -->
<div class="sugar-bar-container">
<div class="cell">
<h2 data-sch-i18n-text="overlay.wait">[[i18n.t('overlay.wait')]]</h2>
<div id="sugar-bar-container"></div>
</div>
</div>
<div class="exact-export-progress sc-operation-loader" ng-class=":overlaysBurp:{'sugar-modal-message':true,'visible':exactExportBusy}" role="status" aria-live="polite" aria-atomic="true" ng-attr-aria-hidden="[[!exactExportBusy]]">
<div class="cell">
<div class="sc-operation-indicator" aria-hidden="true"><span></span><span></span><span></span></div>
<h2 data-sch-i18n-text="export.exact.progress">[[i18n.t('export.exact.progress')]]</h2>
<h5 data-sch-i18n-text="overlay.longOperationWarning">[[i18n.t('overlay.longOperationWarning')]]</h5>
<button class="btn btn-default" ng-click="cancelExactExport()" ng-keydown="($event.keyCode === 13 || $event.keyCode === 32) && $event.stopPropagation()" data-sch-i18n-text="overlay.cancel">[[i18n.t('overlay.cancel')]]</button>
</div>
</div>
<div class="sc-operation-loader" ng-class=":overlaysBurp:{'sugar-modal-message':true,'visible':booling}" role="status" aria-live="polite" aria-atomic="true" ng-attr-aria-hidden="[[!booling]]">
<div class="cell">
<div class="sc-operation-indicator" aria-hidden="true"><span></span><span></span><span></span></div>
<h2>[[:overlaysBurp:boolMessage]]</h2>
<h5 data-sch-i18n-text="overlay.longOperationWarning">[[i18n.t('overlay.longOperationWarning')]]</h5>
<button class="btn btn-default" ng-click="cancelBooling()" ng-keydown="($event.keyCode === 13 || $event.keyCode === 32) && $event.stopPropagation()" data-sch-i18n-text="overlay.cancel">[[i18n.t('overlay.cancel')]]</button>
</div>
</div>
<div class="sc-operation-loader" ng-class=":overlaysBurp:{'sugar-modal-message':true,'visible':hammering}" role="status" aria-live="polite" aria-atomic="true" ng-attr-aria-hidden="[[!hammering]]">
<div class="cell">
<div class="sc-operation-indicator" aria-hidden="true"><span></span><span></span><span></span></div>
<h2 data-sch-i18n-text="overlay.prepareManual">[[i18n.t('overlay.prepareManual')]]</h2>
</div>
</div>
<div class="sc-operation-loader" ng-class=":overlaysBurp:{'sugar-modal-message':true,'visible':generating}" role="status" aria-live="polite" aria-atomic="true" ng-attr-aria-hidden="[[!generating]]">
<div class="cell">
<div class="sc-operation-indicator" aria-hidden="true"><span></span><span></span><span></span></div>
<h2 data-sch-i18n-text="overlay.generateShape">[[i18n.t('overlay.generateShape')]]</h2>
</div>
</div>
<div class="sc-operation-loader" ng-class=":overlaysBurp:{'sugar-modal-message':true,'visible':blockling}" role="status" aria-live="polite" aria-atomic="true" ng-attr-aria-hidden="[[!blockling]]">
<div class="cell">
<div class="sc-operation-indicator" aria-hidden="true"><span></span><span></span><span></span></div>
<h2 data-sch-i18n-text="overlay.saveShape">[[i18n.t('overlay.saveShape')]]</h2>
</div>
</div>
<div class="sc-operation-loader" ng-class=":overlaysBurp:{'sugar-modal-message':true,'visible':importing}" role="status" aria-live="polite" aria-atomic="true" ng-attr-aria-hidden="[[!importing]]">
<div class="cell">
<div class="sc-operation-indicator" aria-hidden="true"><span></span><span></span><span></span></div>
<h2 data-sch-i18n-text="overlay.generateSolid">[[i18n.t('overlay.generateSolid')]]</h2>
<p class="sc-operation-detail" data-sch-i18n-text="overlay.processGeometry">[[i18n.t('overlay.processGeometry')]]</p>
</div>
</div>
<div class="sc-operation-loader" ng-class=":overlaysBurp:{'sugar-modal-message':true,'visible':importingOBJ}" role="status" aria-live="polite" aria-atomic="true" ng-attr-aria-hidden="[[!importingOBJ]]">
<div class="cell">
<div class="sc-operation-indicator" aria-hidden="true"><span></span><span></span><span></span></div>
<h2 data-sch-i18n-text="overlay.importObj">[[i18n.t('overlay.importObj')]]</h2>
</div>
</div>
<div class="sc-operation-loader" ng-class=":overlaysBurp:{'sugar-modal-message':true,'visible':importingSPJ}" role="status" aria-live="polite" aria-atomic="true" ng-attr-aria-hidden="[[!importingSPJ]]">
<div class="cell">
<div class="sc-operation-indicator" aria-hidden="true"><span></span><span></span><span></span></div>
<h2 data-sch-i18n-text="overlay.importSpj">[[i18n.t('overlay.importSpj')]]</h2>
</div>
</div>
<div class="sc-operation-loader" ng-class=":overlaysBurp:{'sugar-modal-message':true,'visible':importingSVG}" role="status" aria-live="polite" aria-atomic="true" ng-attr-aria-hidden="[[!importingSVG]]">
<div class="cell">
<div class="sc-operation-indicator" aria-hidden="true"><span></span><span></span><span></span></div>
<h2 data-sch-i18n-text="overlay.importSvg">[[i18n.t('overlay.importSvg')]]</h2>
</div>
</div>
<div ng-class=":overlaysBurp:{'sugar-modal-message':true,'visible':updateOpened}">
<div class="cell">
<h2 ng-if=":overlaysBurp:!updateEnded" data-sch-i18n-text="update.availableTitle">[[i18n.t('update.availableTitle')]]</h2>
<h2 ng-if=":overlaysBurp:updateEnded" data-sch-i18n-text="update.completedTitle">[[i18n.t('update.completedTitle')]]</h2>
<br/>
<br/>
<div ng-if=":overlaysBurp:(!updating &amp;&amp; !updateEnded)">
<div class="container">
<p>
							<span data-sch-i18n-text="update.availableIntroPrefix">[[i18n.t('update.availableIntroPrefix')]]</span> [[:updatesBurp:updateOldVersion]] <span data-sch-i18n-text="update.availableIntroMiddle">[[i18n.t('update.availableIntroMiddle')]]</span> <strong>[[:updatesBurp:updateNewVersion]]</strong>
</p>
<p>
							<span data-sch-i18n-text="update.instruction">[[i18n.t('update.instruction')]]</span><br/><div class="alert alert-success" data-sch-i18n-text="update.warning">[[i18n.t('update.warning')]]</div>
</p>
</div>
<br/><br/>
<a class="btn btn-raised btn-primary" href="javascript:void(0);" ng-click="performUpdate();" data-sch-i18n-text="update.confirm">[[i18n.t('update.confirm')]]</a> <a class="btn btn-link" href="javascript:void(0);" ng-click="updateOpened = false;" data-sch-i18n-text="update.defer">[[i18n.t('update.defer')]]</a>
</div>
<div ng-if=":overlaysBurp:(updating &amp;&amp; !updateEnded)">
<div class="container">
<p>
							<span data-sch-i18n-text="update.inProgress">[[i18n.t('update.inProgress')]]</span>
						</p>
</div>
</div>
<div ng-if=":overlaysBurp:updateEnded">
<div class="container" ng-if=":overlaysBurp:(updateResponse != null)">
<p>
<div class="alert alert-danger">
								<span data-sch-i18n-text="update.failurePrefix">[[i18n.t('update.failurePrefix')]]</span> <br/><br/>
								[[:overlaysBurp:updateResponse]]
							</div>
</p>
</div>
<a class="btn btn-raised btn-primary" href="javascript:void(0);" ng-click="updateOpened = false;" ng-if=":overlaysBurp:(updateResponse != null)" data-sch-i18n-text="update.closeFailure">[[i18n.t('update.closeFailure')]]</a>
<a class="btn btn-raised btn-primary" href="." ng-if=":overlaysBurp:(updateResponse == null)" data-sch-i18n-text="update.closeSuccess">[[i18n.t('update.closeSuccess')]]</a>
</div>
</div>
</div>
<div class="remodal" data-remodal-id="code-modal" data-remodal-options="hashTracking: false, closeOnOutsideClick: false" id="remodal-code">
<button class="remodal-close" data-remodal-action="close"></button>
<h1 class="shape-name"></h1>
<div class="divider"></div>
<h4 class="remodal-shape-parameters-title" data-sch-i18n-text="code.parametersTitle">[[i18n.t('code.parametersTitle')]]</h4>
<div class="table-responsive remodal-shape-parameters-table">
<table class="table-condensed table-striped" id="shape-parameters-table">
<thead>
<th>Id</th>
<th data-sch-i18n-text="code.column.name">[[i18n.t('code.column.name')]]</th>
<th data-sch-i18n-text="code.column.type">[[i18n.t('code.column.type')]]</th>
<th data-sch-i18n-text="code.column.default">[[i18n.t('code.column.default')]]</th>
</thead>
<tbody>
</tbody>
</table>
</div>
<div class="divider remodal-shape-parameters-divider"></div>
<h4 data-sch-i18n-text="code.source">[[i18n.t('code.source')]]</h4>
<div id="shape-code"></div>
<button class="remodal-confirm pull-right" data-remodal-action="confirm" data-sch-i18n-text="code.close">[[i18n.t('code.close')]]</button>
</div>
<div class="remodal" data-remodal-id="code-modal-blockly" data-remodal-options="hashTracking: false, closeOnOutsideClick: false" id="remodal-code-blockly">
<button class="remodal-close" data-remodal-action="close"></button>
<h1 class="shape-name"></h1>
<div class="divider"></div>
<div id="shape-blocks"></div>
<button class="remodal-confirm pull-right" data-remodal-action="confirm" data-sch-i18n-text="codeBlockly.close">[[i18n.t('codeBlockly.close')]]</button>
</div>
<div class="remodal" data-remodal-id="credits-modal" data-remodal-options="hashTracking: false, closeOnOutsideClick: false">
<button class="remodal-close" data-remodal-action="close"></button>
<h1 data-sch-i18n-text="credits.title">[[i18n.t('credits.title')]]</h1>
<span class="version"><span data-sch-i18n-text="credits.versionPrefix">[[i18n.t('credits.versionPrefix')]]</span> <?php echo get_version(); ?></span>
<br/>
<p>
				<span data-sch-i18n-text="credits.description">[[i18n.t('credits.description')]]</span><br>
				<span data-sch-i18n-text="credits.basedOnPrefix">[[i18n.t('credits.basedOnPrefix')]]</span> SugarCAD - Copyright (C) 2017 Alessandro Ferrini (INDIRE) - a.ferrini@indire.it<br>
				ScholastiCAD - Copyright (C) 2026 Stefano Colarelli - stefano.colarelli@educational.city
				<span data-sch-i18n-text="credits.licensesPrefix">[[i18n.t('credits.licensesPrefix')]]</span> <a href="LIBRERIE_E_LICENZE.md" target="_blank">LIBRERIE_E_LICENZE.md</a> <span data-sch-i18n-text="credits.licensesSuffix">[[i18n.t('credits.licensesSuffix')]]</span>
</p>
<br/>
<button class="remodal-confirm pull-right" data-remodal-action="confirm" data-sch-i18n-text="credits.close">[[i18n.t('credits.close')]]</button>
</div>
<div class="remodal" data-remodal-id="license-modal" data-remodal-options="hashTracking: false, closeOnOutsideClick: false">
<button class="remodal-close" data-remodal-action="close"></button>
<h1 data-sch-i18n-text="license.title">[[i18n.t('license.title')]]</h1>
<br/>
<p>
				<span data-sch-i18n-text="license.introPrefix">[[i18n.t('license.introPrefix')]]</span> <strong>GNU Affero General Public License v3 (GNU AGPL v3)</strong> (<a href="https://www.gnu.org/licenses/agpl-3.0.en.html" target="_blank">https://www.gnu.org/licenses/agpl-3.0.en.html</a>). <span data-sch-i18n-text="license.textPrefix">[[i18n.t('license.textPrefix')]]</span> <a href="LIBRERIE_E_LICENZE.md" target="_blank">LIBRERIE_E_LICENZE.md</a> <span data-sch-i18n-text="license.textSuffix">[[i18n.t('license.textSuffix')]]</span>
			</p>
<p><a href="https://github.com/colarelli/scholasticad" target="_blank" rel="noopener noreferrer">Codice sorgente / Source code</a></p>
<iframe class="license-frame" src="license.html"></iframe>
<br/>
<button class="remodal-confirm pull-right" data-remodal-action="confirm" data-sch-i18n-text="license.close">[[i18n.t('license.close')]]</button>
</div>
<div class="remodal" data-remodal-id="isometrie-modal" data-remodal-options="hashTracking: false, closeOnOutsideClick: false">
<button class="remodal-close" data-remodal-action="close"></button>
<h1 data-sch-i18n-text="isometry.single.title">[[i18n.t('isometry.single.title')]]</h1>
<div class="divider"></div>
<p>
<span data-sch-i18n-text="isometry.single.toolPrefix">[[i18n.t('isometry.single.toolPrefix')]]</span> <strong>[[i18n.t('sidebar.item.isometries')]]</strong> <span data-sch-i18n-text="isometry.single.description">[[i18n.t('isometry.single.description')]]</span><br>
<span data-sch-i18n-text="isometry.single.selectionRequired">[[i18n.t('isometry.single.selectionRequired')]]</span>
</p>
<br/>
<button class="remodal-confirm pull-right" data-remodal-action="confirm" data-sch-i18n-text="isometry.single.close">[[i18n.t('isometry.single.close')]]</button>
</div>
<div class="remodal" data-remodal-id="isometrie-separation-safety-modal" data-remodal-options="hashTracking: false, closeOnOutsideClick: false">
<button class="remodal-close" data-remodal-action="close"></button>
<h1 data-sch-i18n-text="isometry.safety.title">[[i18n.t('isometry.safety.title')]]</h1>
<div class="divider"></div>
<p>
<span data-sch-i18n-text="isometry.safety.body">[[i18n.t('isometry.safety.body')]]</span>
</p>
<br/>
<button type="button" class="remodal-cancel pull-left" id="isometrie-separation-confirm-discard" data-remodal-action="cancel" data-sch-i18n-text="isometry.safety.discard">[[i18n.t('isometry.safety.discard')]]</button>
<button class="remodal-confirm pull-right" data-remodal-action="confirm" data-sch-i18n-text="isometry.safety.back">[[i18n.t('isometry.safety.back')]]</button>
</div>
<div class="remodal" data-remodal-id="isometrie-multiple-modal" data-remodal-options="hashTracking: false, closeOnOutsideClick: false">
<button class="remodal-close" data-remodal-action="close"></button>
<h1 data-sch-i18n-text="isometry.multiple.title">[[i18n.t('isometry.multiple.title')]]</h1>
<div class="divider"></div>
<p>
<span data-sch-i18n-text="isometry.multiple.toolPrefix">[[i18n.t('isometry.multiple.toolPrefix')]]</span> <strong>[[i18n.t('sidebar.item.isometries')]]</strong> <span data-sch-i18n-text="isometry.multiple.description">[[i18n.t('isometry.multiple.description')]]</span><br>
<span data-sch-i18n-text="isometry.multiple.instructionPrefix">[[i18n.t('isometry.multiple.instructionPrefix')]]</span> <strong>[[i18n.t('context.union')]]</strong>.
</p>
<br/>
<button class="remodal-confirm pull-right" data-remodal-action="confirm" data-sch-i18n-text="isometry.multiple.close">[[i18n.t('isometry.multiple.close')]]</button>
</div>
<?php script_tag('lib/bootstrap/js/bootstrap.min.js'); ?>
<?php script_tag('js/scripts.js'); ?>
</div>
<section id="journal-print-document" ng-if="journalPrintMode" aria-hidden="true">
	<header class="journal-print-header">
		<div class="journal-print-heading">
			<p class="journal-print-eyebrow">ScholastiCAD</p>
			<h1>[[i18n.t('journal.panel.title')]]</h1>
			<p class="journal-print-project-name" ng-if="modelerSettings.projectName">[[modelerSettings.projectName]]</p>
			<dl class="journal-print-summary">
				<div>
					<dt>[[i18n.t('journal.print.savedEntries')]]</dt>
					<dd>[[journalPrintEntries.length]]</dd>
				</div>
			</dl>
		</div>
		<div class="journal-print-page-brand">
			<img src="assets/journal/print/scholasticad-wordmark.svg" alt="ScholastiCAD">
		</div>
	</header>
	<article class="journal-print-entry" ng-repeat="entry in journalPrintEntries track by entry.id">
		<header>
			<time ng-if="journalReaderHasValidDate(entry)">[[formatJournalDate(entry.createdAt)]]</time>
			<h2>[[journalReaderAuthorLabel(entry)]]</h2>
		</header>
		<p class="journal-print-text" ng-if="entry.text">[[entry.text]]</p>
		<img class="journal-print-image" ng-if="entry.image" ng-src="[[entry.image.dataUrl]]" ng-attr-alt="[[i18n.t('journal.reader.imageAlt')]]">
		<p class="journal-print-audio" ng-if="entry.audio && entry.audio.durationSeconds > 0">[[i18n.t('journal.print.audioWithDuration', { duration: formatJournalDuration(entry.audio.durationSeconds) })]]</p>
		<p class="journal-print-audio" ng-if="entry.audio && !(entry.audio.durationSeconds > 0)">[[i18n.t('journal.print.audioWithoutDuration')]]</p>
		<p class="journal-print-snapshot" ng-if="entry.spjSnapshot">[[i18n.t('journal.print.snapshotNotice')]]</p>
	</article>
</section>
</body>
</html>






