/**   Software di modellazione 3D ScholastiCAD
 *    
 *    Basato su: SugarCAD - Copyright (C) 2017 Alessandro Ferrini (INDIRE) - a.ferrini@indire.it
 *    ScholastiCAD - Copyright (C) 2026 Stefano Colarelli - stefano.colarelli@educational.city
 *    Licenza: GNU Affero General Public License v3
 *    Vedi LIBRERIE_E_LICENZE.md per dettagli completi su licenze e riferimenti
 *
 *    This program is free software: you can redistribute it and/or modify
 *    it under the terms of the GNU Affero General Public License as
 *    published by the Free Software Foundation, either version 3 of the
 *    License, or (at your option) any later version.
 *
 *    This program is distributed in the hope that it will be useful,
 *    but WITHOUT ANY WARRANTY; without even the implied warranty of
 *    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *    GNU Affero General Public License for more details.
 *
 *    You should have received a copy of the GNU Affero General Public License
 *    along with this program.  If not, see <http://www.gnu.org/licenses/>.
**/

// Shared construction for the canvas editor and versioned freehand settings.
function buildFreehandDrawing(pieces, params, screenToWorld){
	var connections = [];
	var pointsCount = 0;
	var curvePoints = [];
	var toSaveCurvePoints = [];
	var simplifiedPathPieces = []

	for(var p=0 ; p < pieces.length ; p++){
		var piece = pieces[p];
		if(params.drawSmoothness > 0){
			// Limita il valore di arrotondamento a 1 (massimo)
			var smoothnessValue = Math.min(parseFloat(params.drawSmoothness), 1);
			var piece = simplify(pieces[p], smoothnessValue, false);
		}

		curvePoints[p] = [];
		simplifiedPathPieces[p] = [];
		for(var i=1 ; i < piece.length ; i++){
			// piece[i].x e piece[i].y sono in coordinate mondo (cm)
			// Il sistema 3D usa mm, quindi convertiamo da cm a mm moltiplicando per 10
			var point = [
				piece[i].x * 10,  // Converti da cm a mm
				piece[i].y * 10,  // Converti da cm a mm
				0
			]

			curvePoints[p].push(new THREE.Vector3( point[0],point[1],point[2] ));

			simplifiedPathPieces[p].push({
				x : piece[i].x,
				y : piece[i].y
			});
			pointsCount++;
		}

	};



	// Crea giunture automatiche solo se abilitate
	// IMPORTANTE: Le giunture vengono ricalcolate ogni volta che cambia l'arrotondamento
	// perché i punti semplificati possono cambiare
	if(params.enableJunctions && simplifiedPathPieces.length > 1){
		//var startingPoint = pieces[pieces.length - 1][0];
		var neighbors = [];
		for(var p=1;p<(simplifiedPathPieces.length);p++){
			//trova le curve precedenti
			if(simplifiedPathPieces[p].length > 1){
				for(var x=0;x<p;x++){
					var previousPiece = simplifiedPathPieces[x];

					for(var y=0;y<previousPiece.length;y++){
						neighbors.push(previousPiece[y]);
					}
				}

				var piece = simplifiedPathPieces[p];
				/*for(var i=0;i<piece.length;i++){
					neighbors.push(piece[i]);
				}*/

				var nearestPoints = findFreehandJunction(
					//pieces[pieces.length - 1],
					piece,
					neighbors
				);

				// Valida ulteriormente la giuntura prima di aggiungerla
				if(nearestPoints.length === 2){
					var p1 = nearestPoints[0];
					var p2 = nearestPoints[1];

					// Verifica che i punti siano definiti e validi
					if(p1 && p2 &&
					   typeof(p1.x) !== 'undefined' && typeof(p1.y) !== 'undefined' &&
					   typeof(p2.x) !== 'undefined' && typeof(p2.y) !== 'undefined' &&
					   !isNaN(p1.x) && !isNaN(p1.y) && !isNaN(p2.x) && !isNaN(p2.y)){
						connections.push(nearestPoints);
					}
				}
			}
		}
	}


	var path = new THREE.Path();
	var fGeom = null;
	var drawGeom = null;

	for(var c=0;c<curvePoints.length;c++){
		if(curvePoints[c].length > 1){

			var simplifiedCurvePoints = curvePoints[c];
			/*if(params.drawSmoothness > 0){
				var simplifiedCurvePoints = simplify(curvePoints[c],parseFloat(params.drawSmoothness),false);
			}*/

			path = new THREE.CatmullRomCurve3(simplifiedCurvePoints);
			var tube = new THREE.FreehandGeometry(path, 100, params.drawWidth, params.drawHeight);
			if(c == 0){
				fGeom = tube;
				drawGeom = tube.clone();
			}else{
				if(fGeom){
					fGeom.merge(tube);
				}else{
					fGeom = tube;
					drawGeom = tube.clone();
				}
			}


			var realPoints = [];

			// pathPieces sono in cm, ma per il salvataggio convertiamo in mm per coerenza con il sistema 3D
			for(var rp=0 ; rp < pieces[c].length; rp++){
				realPoints.push(
					new THREE.Vector3(
						pieces[c][rp].x * 10,  // Converti da cm a mm
						pieces[c][rp].y * 10,  // Converti da cm a mm
						0
					)
				);
			}

			toSaveCurvePoints.push({
				points 		: realPoints,
				precision 	: 100,
				width 		: params.drawWidth,
				height		: params.drawHeight,
				smoothness	: params.drawSmoothness
			});
		}
	}

	// Processa giunture solo se abilitate
	if(params.enableJunctions){
		for(var c=0;c<connections.length;c++){
			// Verifica che la connection sia valida
			if(!connections[c] || connections[c].length < 2){
				continue; // Salta connection non valida
			}

			// Verifica che i punti esistano e abbiano coordinate valide
			if(!connections[c][0] || !connections[c][1] ||
			   typeof(connections[c][0].x) === 'undefined' || typeof(connections[c][0].y) === 'undefined' ||
			   typeof(connections[c][1].x) === 'undefined' || typeof(connections[c][1].y) === 'undefined'){
				continue; // Salta connection con punti non validi
			}

			// connections devono essere convertite da pixel a mondo se non lo sono già
			// Verifica se sono già in formato mondo (valori tipicamente tra -20 e +20)
			var isWorldCoords = Math.abs(connections[c][0].x) < 100 && Math.abs(connections[c][0].y) < 100;

			var p1, p2;
			if(isWorldCoords || !screenToWorld){
				// Già in coordinate mondo
				p1 = {x: connections[c][0].x, y: connections[c][0].y};
				p2 = {x: connections[c][1].x, y: connections[c][1].y};
			} else {
				// Converti da pixel a mondo
				p1 = screenToWorld(connections[c][0].x, connections[c][0].y);
				p2 = screenToWorld(connections[c][1].x, connections[c][1].y);
			}

			// Validazione aggiuntiva: verifica che i punti siano validi
			// Controllo solo coordinate NaN/invalide, non il range (per permettere più giunture)
			if(isNaN(p1.x) || isNaN(p1.y) || isNaN(p2.x) || isNaN(p2.y) ||
			   !isFinite(p1.x) || !isFinite(p1.y) || !isFinite(p2.x) || !isFinite(p2.y)){
				continue; // Salta giunture con coordinate invalide
			}

			// Controllo solo per valori estremi che potrebbero causare problemi (oltre 50cm)
			var MAX_SAFE_COORD = 50.0; // 50 cm = 500mm, limite molto permissivo
			if(Math.abs(p1.x) > MAX_SAFE_COORD || Math.abs(p1.y) > MAX_SAFE_COORD ||
			   Math.abs(p2.x) > MAX_SAFE_COORD || Math.abs(p2.y) > MAX_SAFE_COORD){
				continue; // Salta solo giunture con coordinate estremamente fuori range
			}

			// Converti da cm a mm per il sistema 3D
			var junctionPoints = [
				new THREE.Vector3(p1.x * 10, p1.y * 10, 0),
				new THREE.Vector3(p2.x * 10, p2.y * 10, 0)
			];

			path = new THREE.CatmullRomCurve3(junctionPoints);
			var junctorTube = new THREE.FreehandGeometry(path, 2, params.junctorWidth, params.junctorHeight);

			junctorTube.computeBoundingBox();
			drawGeom.computeBoundingBox();

			var drawBB = drawGeom.boundingBox;
			var junctorBB = junctorTube.boundingBox;
			var junctorSizes = junctorBB.max.sub(junctorBB.min);


			var junctorMatrix = new THREE.Matrix4();
			var quaternion = new THREE.Quaternion();
			//var translation = new THREE.Vector3(0,drawBB.min.y + junctorSizes.y/2,0);
			var translation = new THREE.Vector3(0,0,drawBB.max.z - junctorSizes.z/2);
			var scale = new THREE.Vector3(1,1,1);
			junctorMatrix.compose(translation,quaternion,scale);

			junctorTube.applyMatrix( junctorMatrix );
			if(fGeom != null){
				fGeom.merge(junctorTube);
			}
			toSaveCurvePoints.push({
				points 		: junctionPoints,
				precision 	: 2,
				width 		: params.junctorWidth,
			height		:  params.junctorHeight,
			role		: "junctor"
		});
		}
	}

	if(fGeom){
		fGeom.computeFlatVertexNormals();
		fGeom.applyMatrix(new THREE.Matrix4().makeRotationX(Math.PI/2));
		fGeom.curvePoints = toSaveCurvePoints;
	}
	return {geometry: fGeom, connections: connections};
}

function findFreehandJunction(actual, neighbors){
	var bestPoints = [];
	var bestDistance = null;

	// Limite massimo di distanza per le giunture (in cm)
	// Aumentato a 10cm per permettere più giunture, ma evita quelle troppo lunghe
	var MAX_JUNCTION_DISTANCE = 10.0; // 10 cm = 100mm

	for(var a=0;a<actual.length;a++){
		var point = actual[a];
		for(var n=0;n<neighbors.length;n++){
			var dx = point.x - neighbors[n].x;
			var dy = point.y - neighbors[n].y;
			var distance = Math.sqrt(dx * dx + dy * dy);

			// Salta giunture invalide o troppo distanti
			if(distance <= 0 || distance > MAX_JUNCTION_DISTANCE){
				continue;
			}

			if(bestDistance != null){
				if(distance < bestDistance){
					bestDistance = distance;
					bestPoints = [point,neighbors[n]];
				}
			}else{
				bestDistance = distance;
				bestPoints = [point,neighbors[n]];
			}
		}
	}

	// Rimuoviamo il controllo delle coordinate qui - lo facciamo solo nel processamento
	// per evitare di scartare troppe giunture valide

	return bestPoints;
}

sugarcadApp.controller('freehandGeometryController',function($scope, $rootScope,localStorageService,$http,$timeout){
	
	$scope.minimiumOffset = 0;
	$scope.startingPoint = [$scope.minimiumOffset+10,$scope.minimiumOffset+10];
	$scope.closedPath = false;
	$scope.paint = false;
	$scope.clickX = new Array();
	$scope.clickY = new Array();
	$scope.clickDrag = new Array();
	$scope.pathPieces = new Array();
	$scope.pathPiecesIndex = 0;
	$scope.connections = new Array();


	$scope.params = {
		drawSmoothness 	: 0.08,
		drawWidth 		: 1,
		drawHeight 		: 10,
		junctorWidth 	: 1,
		junctorHeight	: 1,
		enableJunctions : false,  // Flag per abilitare/disabilitare giunture automatiche
		autoCenter 		: false   // Flag per abilitare/disabilitare autocentramento (disattivato di default)
	}

	/*$scope.drawSmoothness = 0.5;
	$scope.drawWidth = 1;
	$scope.drawHeight = 10;
	$scope.junctorWidth = 1;
	$scope.junctorHeight = 1;*/
	$scope.toInsertMesh = null;
	$scope.erasing = false;
	$scope.erasingFunction = null;
	$scope.objectTransformations = [];
	
	$scope.isTouch = 'ontouchstart' in document.documentElement;
	
	$scope.meshToEdit = null;
	$scope.sceneReferenceObjects = [];
	$scope.sceneReferenceHold = false;
	$scope.previewSourceObjectName = null;
	
	
	$scope.render = function() {
		if($scope.controls){
			$scope.controls.update();
		}
		if($scope.steadyLight && $scope.camera){
			$scope.steadyLight.position.copy($scope.camera.position);
		}
		if($scope.renderer && $scope.scene && $scope.camera){
			$scope.renderer.render( $scope.scene, $scope.camera );
		}
	}

	$scope.startAnimation = function(){
		
		$scope.stopAnimation();
		$scope.animationframe = window.requestAnimationFrame( $scope.startAnimation );
		TWEEN.update();
		$scope.render();	
	}
	
	//stoppa l'animazione
	$scope.stopAnimation = function(){
		
		window.cancelAnimationFrame($scope.animationframe);
		$scope.animationframe = undefined;	
		//$scope.togglePlane(true);
	}

	var sceneReferencePreview = null;
	var syncSceneReferenceState = function() {
		if(sceneReferencePreview) {
			$scope.sceneReferenceObjects = sceneReferencePreview.references;
			$scope.sceneReferenceHold = sceneReferencePreview.hold;
		} else {
			$scope.sceneReferenceObjects = [];
			$scope.sceneReferenceHold = false;
		}
	};

	var getSceneReferencePreview = function() {
		if(sceneReferencePreview) {
			return sceneReferencePreview;
		}
		if(typeof SceneReferencePreview !== "function") {
			return null;
		}
		sceneReferencePreview = new SceneReferencePreview({
			materialTag: "freehandSceneReference",
			nameSuffix: "_freehand_scene_ref",
			getScene: function() { return $scope.scene; },
			getSceneObjects: function() { return ($scope.$parent && $scope.$parent.sceneObjects) ? $scope.$parent.sceneObjects : []; },
			getSourceName: function() { return $scope.previewSourceObjectName; },
			isModifier: function(sceneObj) {
				return !!($scope.$parent && typeof $scope.$parent.isModifier === "function" && $scope.$parent.isModifier(sceneObj));
			},
			render: function() { $scope.render(); }
		});
		syncSceneReferenceState();
		return sceneReferencePreview;
	};

	var removeSceneReferenceObjects = function() {
		var manager = getSceneReferencePreview();
		if(manager) {
			manager.hide();
		}
		syncSceneReferenceState();
	};

	$scope.showFullScene = function() {
		var manager = getSceneReferencePreview();
		if(!manager) {
			return;
		}
		manager.show();
		syncSceneReferenceState();
	};

	$scope.hideFullScene = function() {
		removeSceneReferenceObjects();
	};

	$scope.$on('$destroy', function() {
		removeSceneReferenceObjects();
		sceneReferencePreview = null;
	});

	
	// Struttura viewport per gestire zoom e pan
	$scope.viewport = {
		zoom: 6.0,  // Zoom iniziale maggiore per vedere meglio il piano di lavoro
		offsetX: 0,
		offsetY: 0,
		minZoom: 0.1,
		maxZoom: 10.0,
		panning: false,
		panStartX: 0,
		panStartY: 0
	};
	
	// Funzioni helper per conversione coordinate pixel <-> mondo
	// Coordinate mondo: in cm, centrate sull'origine (0,0)
	// Coordinate pixel: coordinate canvas, con origine in alto a sinistra
	// Tiene conto del viewport (zoom e pan)
	$scope.screenToWorld = function(screenX, screenY){
		var canvas = $('#freehand-canvas').get(0);
		if(!canvas) return {x: 0, y: 0};
		
		// Converti da pixel a coordinate mondo considerando zoom e pan
		var worldX = (screenX - canvas.width/2) / (10 * $scope.viewport.zoom) - $scope.viewport.offsetX;
		var worldY = (screenY - canvas.height/2) / (10 * $scope.viewport.zoom) - $scope.viewport.offsetY;
		
		return {x: worldX, y: worldY};
	};
	
	$scope.worldToScreen = function(worldX, worldY){
		var canvas = $('#freehand-canvas').get(0);
		if(!canvas) return {x: 0, y: 0};
		
		// Converti da coordinate mondo a pixel considerando zoom e pan
		var screenX = (worldX + $scope.viewport.offsetX) * 10 * $scope.viewport.zoom + canvas.width/2;
		var screenY = (worldY + $scope.viewport.offsetY) * 10 * $scope.viewport.zoom + canvas.height/2;
		
		return {x: screenX, y: screenY};
	};
	
	// Funzione per migrare punti vecchi da formato pixel a formato mondo
	// Rileva automaticamente se i punti sono in formato vecchio (pixel) o nuovo (mondo)
	$scope.migrateOldPoints = function(){
		if($scope.freehandEdit) return;
		if($scope.pathPieces.length === 0) {
			return; // Nessun punto da migrare
		}
		
		var canvas = $('#freehand-canvas').get(0);
		if(!canvas) return;
		
		// Controlla se i punti sono in formato vecchio (coordinate pixel molto grandi)
		// o nuovo (coordinate mondo, tipicamente tra -30 e +30 cm)
		var needsMigration = false;
		var sampleChecked = false;
		
		for(var p = 0; p < $scope.pathPieces.length && !sampleChecked; p++){
			if($scope.pathPieces[p].length > 0){
				var firstPoint = $scope.pathPieces[p][0];
				// Se le coordinate sono molto grandi (> 100), probabilmente sono pixel
				// Le coordinate mondo per un canvas di 250x250px sarebbero circa -25 a +25 cm
				if(Math.abs(firstPoint.x) > 100 || Math.abs(firstPoint.y) > 100){
					needsMigration = true;
					sampleChecked = true;
				} else {
					// Se sono piccole, probabilmente sono già in formato mondo
					sampleChecked = true;
				}
			}
		}
		
		if(needsMigration){
			// Converti tutti i punti da pixel a coordinate mondo
			for(var p = 0; p < $scope.pathPieces.length; p++){
				for(var i = 0; i < $scope.pathPieces[p].length; i++){
					var oldX = $scope.pathPieces[p][i].x;
					var oldY = $scope.pathPieces[p][i].y;
					// Converti da pixel a coordinate mondo
					var worldX = (oldX - canvas.width/2) / 10;
					var worldY = (oldY - canvas.height/2) / 10;
					$scope.pathPieces[p][i].x = worldX;
					$scope.pathPieces[p][i].y = worldY;
				}
			}
			
			// Migra anche le connections se presenti
			for(var c = 0; c < $scope.connections.length; c++){
				if($scope.connections[c].length >= 2){
					// Verifica se sono in formato pixel
					if(Math.abs($scope.connections[c][0].x) > 100 || Math.abs($scope.connections[c][0].y) > 100){
						// Converti entrambi i punti della connection
						var p1 = $scope.screenToWorld($scope.connections[c][0].x, $scope.connections[c][0].y);
						var p2 = $scope.screenToWorld($scope.connections[c][1].x, $scope.connections[c][1].y);
						$scope.connections[c][0] = p1;
						$scope.connections[c][1] = p2;
					}
				}
			}
		}
	};

	$scope.initPreview = function(curvePoints,transformations){
		removeSceneReferenceObjects();
		$scope.previewSourceObjectName = $scope.meshToEdit && $scope.meshToEdit.name ? $scope.meshToEdit.name : null;
		var lightPositions = [
			[0, 10000, 0], 		//sole
			[0, -10000, 0]		//inferi
		];
		var previewAreaSizes = {
			w : $("#freehand-geometry-panel .preview-area").width(),
			h : $("#freehand-geometry-panel .preview-area").height()
		}
		var drawAreaSizes = {
			w : $("#freehand-geometry-panel .draw-shape-area").width(),
			h : $("#freehand-geometry-panel .draw-shape-area").height()
		}
		
		var gridSize = 200;
		var gridStep = 1;

		$scope.cpReference = {};
		$scope.sets = [];
		$scope.paths = [];
		$scope.lastCp = [];
		$scope.segments = [];
		$scope.setsId = [];
		$scope.canvas = $("#freehand-geometry-panel .draw-shape-area .canvas");
		
		// Inizializza WorkplaneCanvas2D (nuova libreria condivisa)
		if(typeof WorkplaneCanvas2D !== 'undefined') {
			$scope.canvas2D = new WorkplaneCanvas2D({
				canvasId: 'freehand-canvas',
				canvasSelector: '#freehand-geometry-panel .draw-shape-area .canvas',
				gridSize: $scope.$parent.gridSize || {w: 250, h: 190},
				viewport: {
					zoom: 6.0, // Zoom aumentato per vedere meglio il piano di lavoro
					minZoom: 0.1,
					maxZoom: 10.0
				},
				onRedraw: function(context, helpers) {
					// Disegna l'immagine di sfondo orizzontale se presente (prima del contenuto)
					if(typeof window.drawBackgroundImageOnCanvas2D === 'function') {
						window.drawBackgroundImageOnCanvas2D(context, helpers, $scope.$parent, $scope.$parent.gridSize, $scope.backgroundVisible, function() {
							// Callback per ridisegnare quando l'immagine è caricata
							if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
								$scope.canvas2D.redraw();
							}
						});
					}
					
					// Disegna i pathPieces usando le funzioni helper della libreria
					context.strokeStyle = "#666";
					context.lineJoin = "round";
					context.lineWidth = 2;

					for(var p=0; p < $scope.pathPieces.length; p++){
						if($scope.pathPieces[p].length === 0) continue;
						
						context.beginPath();
						
						// Converti il primo punto da mondo a pixel usando la libreria
						var firstScreen = helpers.worldToScreen($scope.pathPieces[p][0].x, $scope.pathPieces[p][0].y);
						context.moveTo(firstScreen.x, firstScreen.y);
						
						// Converti tutti gli altri punti da mondo a pixel
						for(var x=1; x < $scope.pathPieces[p].length; x++){
							var screen = helpers.worldToScreen($scope.pathPieces[p][x].x, $scope.pathPieces[p][x].y);
							context.lineTo(screen.x, screen.y);
						}
						context.stroke();
					}
				}
			});
			
			// Inizializza il canvas
			if($scope.canvas2D.init()) {
				// Migra punti vecchi se presenti
				$scope.migrateOldPoints();
				
				// Aggiorna le funzioni screenToWorld/worldToScreen per usare la libreria
				$scope.screenToWorld = function(screenX, screenY) {
					return $scope.canvas2D.screenToWorld(screenX, screenY);
				};
				
				$scope.worldToScreen = function(worldX, worldY) {
					return $scope.canvas2D.worldToScreen(worldX, worldY);
				};
				
				// Aggiorna viewport per compatibilità
				$scope.viewport = $scope.canvas2D.getViewport();
				
				// Handler per resize della finestra - mantiene le proporzioni della griglia
				var updateCanvasSize = function(){
					if($scope.canvas2D && typeof $scope.canvas2D.resizeCanvas === 'function') {
						$scope.canvas2D.resizeCanvas();
					}
				};
				$(window).on('resize.freehand', updateCanvasSize);
				
				// Ridisegna dopo inizializzazione
				$timeout(function(){
					$scope.canvas2D.redraw();
				}, 0);
			} else {
				console.warn('WorkplaneCanvas2D: Fallback al sistema originale');
				// Fallback al sistema originale
				$scope.canvas.empty();
				var canvas = document.createElement('canvas');
				canvas.setAttribute('width', $scope.canvas.width());
				canvas.setAttribute('height', $scope.canvas.height());
				canvas.setAttribute('id', 'freehand-canvas');
				canvas.setAttribute('tabindex', '0');
				$scope.canvas.append(canvas);
				
				$scope.viewport.zoom = 6.0;
				$scope.viewport.offsetX = 0;
				$scope.viewport.offsetY = 0;
				$scope.viewport.panning = false;
				
				$scope.migrateOldPoints();
				$scope.setupViewportHandlers();
				
				$timeout(function(){
					$scope.redraw();
				}, 0);
			}
		} else {
			// Fallback se la libreria non è disponibile
			console.warn('WorkplaneCanvas2D non disponibile, uso sistema originale');
			$scope.canvas.empty();
			var canvas = document.createElement('canvas');
			canvas.setAttribute('width', $scope.canvas.width());
			canvas.setAttribute('height', $scope.canvas.height());
			canvas.setAttribute('id', 'freehand-canvas');
			canvas.setAttribute('tabindex', '0');
			$scope.canvas.append(canvas);
			
			$scope.viewport.zoom = 6.0;
			$scope.viewport.offsetX = 0;
			$scope.viewport.offsetY = 0;
			$scope.viewport.panning = false;
			
			$scope.migrateOldPoints();
			$scope.setupViewportHandlers();
			
			$timeout(function(){
				$scope.redraw();
			}, 0);
		}
		
		$scope.inserting = false;
		$scope.cpMoving = false;
		$scope.scene = new THREE.Scene();
		$scope.camera = new THREE.PerspectiveCamera(45, previewAreaSizes.w/previewAreaSizes.h, 1, 100000);
		$scope.renderer = new THREE.WebGLRenderer( { antialias: true,preserveDrawingBuffer:false,alpha: true } ); 
		$scope.gridHelper = new THREE.Workplane( {w:$scope.$parent.gridSize.w,h:$scope.$parent.gridSize.h}, gridStep, $scope.$parent.loadedFonts["lato-regular"]  );
		//$scope.axisHelper = new THREE.AxisHelper( 100 );
		
		$scope.camera.position.set( 0, 130, 130 );
		$scope.camera.lookAt( new THREE.Vector3() );

		if(typeof(transformations) != "undefined"){
			$scope.objectTransformations = transformations;
		}
		
		
		$scope.scene.add($scope.camera);
			
		_.each(lightPositions,function(position,index){
			var light = new THREE.DirectionalLight( 0xffffff,0.5-(index*0.02));
			
			if(index == 0){
				light.castShadow = true;
			}else{
				light.castShadow = false;
			}
			light.shadow.camera.visible = true;		
			light.shadow.camera.left = -gridSize.w/2;
			light.shadow.camera.right = gridSize.w/2;
			light.shadow.camera.top = gridSize.w/2;
			light.shadow.camera.bottom = -gridSize.w/2;
			light.position.set( position[0], position[1], position[2] );
			light.shadow.camera.near = 200;
			light.shadow.camera.far = $scope.camera.far;
			light.shadow.camera.fov = 50;
			light.shadow.bias = 0;
			light.shadow.mapSize.width = 2048;
			light.shadow.mapSize.height = 2048;
			
			$scope.scene.add(light);	
		});
		$scope.ambientLight = new THREE.AmbientLight( 0x5A5A5A ); // soft white light
		$scope.steadyLight = new THREE.DirectionalLight( 0xffffff,0.3);
		$scope.steadyLight.position.copy($scope.camera.position);
		
		$scope.scene.add($scope.steadyLight);
		$scope.scene.add($scope.ambientLight);
		$scope.scene.add($scope.gridHelper);
		//$scope.scene.add($scope.axisHelper);
		
		// Aggiungi piano verticale (maxHeightPlane) se è visibile nelle impostazioni
		if(typeof THREE.MaxHeightPlane !== 'undefined' && $scope.$parent && $scope.$parent.modelerSettings && $scope.$parent.modelerSettings.maxPlaneVisible){
			$scope.maxHeightPlane = new THREE.MaxHeightPlane(
				{w: $scope.$parent.gridSize.w, h: $scope.$parent.modelerSettings.maxPlaneHeight},
				$scope.$parent.loadedFonts["lato-regular"]
			);
			$scope.maxHeightPlane.position.copy(new THREE.Vector3(
				0,
				$scope.$parent.modelerSettings.maxPlaneHeight/2,
				-$scope.$parent.gridSize.h/2
			));
			$scope.maxHeightPlane.visible = true;
			$scope.scene.add($scope.maxHeightPlane);
		}
		
		$scope.renderer.setClearColor( 0xffffff );
		if(sniff.mobile != null){
			$scope.renderer.setPixelRatio( 1 );
		}else{
			$scope.renderer.setPixelRatio( window.devicePixelRatio );
		}
		$scope.renderer.setSize( previewAreaSizes.w, previewAreaSizes.h );
		
		$scope.controls = new THREE.OrbitControls( $scope.camera, $scope.renderer.domElement );
		$scope.controls.enableDamping = false;
		$scope.controls.dampingFactor = 1;
		$scope.controls.enableZoom = true;
		$scope.controls.enableKeys = false;
		$scope.controls.addEventListener( 'change', function(){
			$scope.render();
		} );

		$scope.stopListeningForAnimation = $scope.$on("stopAnimation",function(){
			$scope.stopAnimation();
		});
		
		// Listener per aggiornare le immagini di sfondo quando vengono applicate
		$scope.stopListeningForBackground = $scope.$on('backgroundImagesUpdated', function(event, data) {
			// Verifica che il tool sia completamente inizializzato prima di applicare le immagini
			if(typeof window.applyBackgroundImagesToPreview === 'function' && $scope.scene && $scope.gridHelper) {
				// Imposta backgroundVisible a true prima di applicare le immagini
				$scope.backgroundVisible = true;
				window.applyBackgroundImagesToPreview($scope, $scope.gridHelper, $scope.maxHeightPlane, $scope.$parent.gridSize);
			}
		});

		$("#freehand-geometry-panel .preview-area .canvas").empty().append( $scope.renderer.domElement );
		
		// Listener per resize della finestra: aggiorna il renderer quando il container cambia dimensione
		var resizePreview3D = function() {
			if(!$scope.renderer || !$scope.camera) return;
			
			var previewArea = $("#freehand-geometry-panel .preview-area");
			if(previewArea.length === 0) return;
			
			var newWidth = previewArea.width();
			var newHeight = previewArea.height();
			
			if(newWidth > 0 && newHeight > 0) {
				$scope.camera.aspect = newWidth / newHeight;
				$scope.camera.updateProjectionMatrix();
				$scope.renderer.setSize(newWidth, newHeight);
				$scope.render();
			}
		};
		
		// Usa ResizeObserver se disponibile, altrimenti fallback a window resize
		if(typeof ResizeObserver !== 'undefined') {
			var previewResizeObserver = $scope.previewResizeObserver = new ResizeObserver(function(entries) {
				resizePreview3D();
			});
			var previewAreaElement = $("#freehand-geometry-panel .preview-area").get(0);
			if(previewAreaElement) {
				previewResizeObserver.observe(previewAreaElement);
			}
		} else {
			// Fallback: ascolta resize del window
			$(window).on('resize.freehandPreview3D', resizePreview3D);
		}
		
		// Inizializza stato visibilità background (visibile di default)
		$scope.backgroundVisible = true;
		
		// Applica immagini di sfondo alla preview 3D
		if(typeof window.applyBackgroundImagesToPreview === 'function') {
			window.applyBackgroundImagesToPreview($scope, $scope.gridHelper, $scope.maxHeightPlane, $scope.$parent.gridSize);
		}
		
		// Funzione per nascondere le immagini di sfondo (quando il pulsante è premuto)
		$scope.hideBackground = function() {
			$scope.backgroundVisible = false;
			
			// Nascondi le immagini se esistono
			if($scope.horizontalImagePlane && $scope.horizontalImagePlane.material) {
				$scope.horizontalImagePlane.material.opacity = 0;
			}
			
			if($scope.verticalImagePlane && $scope.verticalImagePlane.material) {
				$scope.verticalImagePlane.material.opacity = 0;
			}
			
			$scope.render();
		};
		
		// Funzione per mostrare le immagini di sfondo (quando il pulsante è rilasciato)
		$scope.showBackground = function() {
			$scope.backgroundVisible = true;
			
			// Mostra le immagini se esistono
			if($scope.horizontalImagePlane && $scope.horizontalImagePlane.material) {
				if($scope.horizontalImagePlane._originalOpacity !== undefined) {
					$scope.horizontalImagePlane.material.opacity = $scope.horizontalImagePlane._originalOpacity;
				} else {
					$scope.horizontalImagePlane.material.opacity = 1;
				}
			}
			
			if($scope.verticalImagePlane && $scope.verticalImagePlane.material) {
				if($scope.verticalImagePlane._originalOpacity !== undefined) {
					$scope.verticalImagePlane.material.opacity = $scope.verticalImagePlane._originalOpacity;
				} else {
					$scope.verticalImagePlane.material.opacity = 1;
				}
			}
			
			$scope.render();
		};

		// Funzione per nascondere l'oggetto (quando si tiene premuto)
		$scope.hideObject = function() {
			if($scope.toInsertMesh) {
				$scope.toInsertMesh.visible = false;
			}
			// Nascondi anche eventuali mesh preview con nome
			var previewMesh = $scope.scene.getObjectByName("freehand-preview", true);
			if(previewMesh) {
				previewMesh.visible = false;
			}
			$scope.render();
		};

		// Funzione per mostrare l'oggetto (quando il pulsante è rilasciato)
		$scope.showObject = function() {
			if($scope.toInsertMesh) {
				$scope.toInsertMesh.visible = true;
			}
			// Mostra anche eventuali mesh preview con nome
			var previewMesh = $scope.scene.getObjectByName("freehand-preview", true);
			if(previewMesh) {
				previewMesh.visible = true;
			}
			$scope.render();
		};
		if(typeof(curvePoints) != "undefined"){
			var drawSizes = false;
			var junctorSizes = false;
			var drawSmoothness = false;
			
			_.each(curvePoints,function(curve,index){
				if(!curve.hasOwnProperty("role")){
					$scope.pathPiecesIndex = index;
					$scope.pathPieces[$scope.pathPiecesIndex] = [];
					
					// I punti salvati sono in mm (dal sistema 3D), convertiamoli in cm per pathPieces
					_.each(curve.points,function(point,indexInt){
						if(typeof($scope.pathPieces[$scope.pathPiecesIndex]) == "undefined"){
							$scope.pathPieces[$scope.pathPiecesIndex] = [];
						}
						
						// Converti da mm a cm per il sistema interno pathPieces
						var x_cm = point.x / 10;
						var y_cm = point.y / 10;
						
						if(indexInt == 0){
							$scope.pathPieces[$scope.pathPiecesIndex].push({x: x_cm, y: y_cm});
							$scope.clickDrag.push(false);
						}else{
							$scope.pathPieces[$scope.pathPiecesIndex].push({x: x_cm, y: y_cm});
							$scope.clickDrag.push(true);
						}
						
						
						/*$scope.pathPieces[$scope.pathPieces.length-1].push([
							point.x*10,
							point.y*10
						]);*/
						
					});

					if(!drawSizes){
						drawSizes = true;
						$scope.params.drawWidth = curve.width;
						$scope.params.drawHeight = curve.height;
					}
					
					if(!drawSmoothness){
						drawSmoothness = true;
						// Limita il valore di arrotondamento a 1 (massimo) quando viene caricato da una curva esistente
						$scope.params.drawSmoothness = Math.min(curve.smoothness || 0.08, 1);
					}
				}else{
					// Carica giuntura esistente
					// curve.points contiene un array di THREE.Vector3 in mm (dal sistema 3D)
					if(curve.points && curve.points.length >= 2){
						// Converti da mm a cm per il sistema interno connections
						var connectionIndex = $scope.connections.length;
						$scope.connections[connectionIndex] = [
							{x: curve.points[0].x / 10, y: curve.points[0].y / 10},
							{x: curve.points[1].x / 10, y: curve.points[1].y / 10}
						];
					} else {
						// Fallback: crea array vuoto se i punti non sono disponibili
						$scope.connections[$scope.connections.length] = [];
					}
					
					if(!junctorSizes){
						junctorSizes = true;
						$scope.params.junctorWidth = curve.width;
						$scope.params.junctorHeight = curve.height;
					}
				}
			});
			//$scope.pathPiecesIndex++;
			//$.material.init();
			
			// Migra punti vecchi se necessario (dopo il caricamento)
			$scope.migrateOldPoints();
			
			$scope.redraw();
			$scope.preview();
		} else {
			// Se non ci sono curvePoints da caricare, disegna comunque la griglia
			$scope.redraw();
		}
		if(sniff.mobile == null){
			$('[data-toggle="tooltip"]').tooltip({container:'body'});
		}
		$scope.render();
		
		// Assicurati che la griglia venga disegnata dopo che tutto è inizializzato
		$timeout(function(){
			$scope.redraw();
		}, 200);
	}
	
	// Setup event handlers per viewport (zoom e pan)
	$scope.setupViewportHandlers = function(){
		var canvas = $('#freehand-canvas').get(0);
		if(!canvas) return;
		
		// Rimuovi eventuali handler precedenti per evitare duplicati
		$(canvas).off('wheel mousewheel');
		$(canvas).off('mousedown.pan touchstart.pan');
		$(canvas).off('mousemove.pan touchmove.pan');
		$(canvas).off('mouseup.pan touchend.pan');
		
		// Zoom con rotella mouse
		$(canvas).on('wheel mousewheel', function(e){
			e.preventDefault();
			e.stopPropagation();
			
			var delta = e.originalEvent.deltaY || e.originalEvent.wheelDelta || 0;
			var zoomFactor = delta > 0 ? 0.9 : 1.1;
			
			// Calcola il punto del mouse in coordinate mondo prima dello zoom
			var rect = canvas.getBoundingClientRect();
			var mouseX = (e.clientX || e.originalEvent.clientX) - rect.left;
			var mouseY = (e.clientY || e.originalEvent.clientY) - rect.top;
			var worldBeforeZoom = $scope.screenToWorld(mouseX, mouseY);
			
			// Applica zoom
			$scope.viewport.zoom *= zoomFactor;
			$scope.viewport.zoom = Math.max($scope.viewport.minZoom, Math.min($scope.viewport.maxZoom, $scope.viewport.zoom));
			
			// Calcola il punto del mouse in coordinate mondo dopo lo zoom
			var worldAfterZoom = $scope.screenToWorld(mouseX, mouseY);
			
			// Aggiusta l'offset per mantenere il punto del mouse fisso
			$scope.viewport.offsetX += worldBeforeZoom.x - worldAfterZoom.x;
			$scope.viewport.offsetY += worldBeforeZoom.y - worldAfterZoom.y;
			
			$scope.redraw();
		});
		
		// Pan con tasto destro del mouse
		$(canvas).on('mousedown.pan touchstart.pan', function(e){
			// Verifica se è pan mode (tasto destro = button 2)
			var isPanButton = e.button === 2;
			if(!isPanButton && !$scope.isTouch) return;
			
			e.preventDefault();
			e.stopPropagation();
			
			$scope.viewport.panning = true;
			
			if($scope.isTouch && e.touches){
				var touch = e.touches[0];
				$scope.viewport.panStartX = touch.clientX;
				$scope.viewport.panStartY = touch.clientY;
			} else {
				$scope.viewport.panStartX = e.clientX;
				$scope.viewport.panStartY = e.clientY;
			}
		});
		
		// Previeni il menu contestuale del browser con tasto destro
		$(canvas).on('contextmenu', function(e){
			e.preventDefault();
			return false;
		});
		
		$(canvas).on('mousemove.pan touchmove.pan', function(e){
			if(!$scope.viewport.panning) return;
			
			e.preventDefault();
			e.stopPropagation();
			
			var currentX, currentY;
			if($scope.isTouch && e.touches){
				var touch = e.touches[0];
				currentX = touch.clientX;
				currentY = touch.clientY;
			} else {
				currentX = e.clientX;
				currentY = e.clientY;
			}
			
			// Calcola lo spostamento in pixel
			var deltaX = currentX - $scope.viewport.panStartX;
			var deltaY = currentY - $scope.viewport.panStartY;
			
			// Converti lo spostamento in coordinate mondo
			var worldDeltaX = deltaX / (10 * $scope.viewport.zoom);
			var worldDeltaY = deltaY / (10 * $scope.viewport.zoom);
			
			// Aggiorna l'offset (invertito: trascinare a destra muove il piano a destra)
			$scope.viewport.offsetX += worldDeltaX;
			$scope.viewport.offsetY += worldDeltaY;
			
			// Aggiorna il punto di inizio per il prossimo movimento
			$scope.viewport.panStartX = currentX;
			$scope.viewport.panStartY = currentY;
			
			$scope.redraw();
		});
		
		$(canvas).on('mouseup.pan touchend.pan mouseleave.pan', function(e){
			$scope.viewport.panning = false;
		});
	};
	
	$('#freehand-geometry-panel').on("touchstart mousedown",".draw-shape-area .canvas",function(e){
		// Ignora pan mode (tasto destro = button 2)
		if(e.button === 2){
			return; // Gestito da setupViewportHandlers per il pan
		}
		
		// Disegna solo con tasto sinistro (button 0) o touch
		if(e.button !== 0 && !$scope.isTouch){
			return;
		}
		
		var pointerEvent = e.originalEvent || e;
		if(pointerEvent.touches) e.preventDefault();
		e.stopPropagation();
		$scope.paint = true;
		
		if(pointerEvent.touches && pointerEvent.touches.length){
			var touch = pointerEvent.touches[0];
			var pointX = touch.pageX - $('#freehand-geometry-panel .draw-shape-area .canvas').offset().left;	
			var pointY = touch.pageY - $('#freehand-geometry-panel .draw-shape-area .canvas').offset().top;	
		}else{
			var pointX = e.pageX - $('#freehand-geometry-panel .draw-shape-area .canvas').offset().left;	
			var pointY = e.pageY - $('#freehand-geometry-panel .draw-shape-area .canvas').offset().top;	
		}
		
		$scope.pathPiecesIndex = $scope.pathPieces.length;
		$scope.pathPieces[$scope.pathPiecesIndex] = [];
		$scope.addClick(pointX,pointY);
		
		$scope.redraw();
	});
	

	$('#freehand-geometry-panel').on("touchmove mousemove",".content",function(e){
		// Se si sta facendo pan, non disegnare
		if($scope.viewport.panning){
			return;
		}
		
		if($scope.paint){
			e.preventDefault();
			e.stopPropagation();
			
			var pointerEvent = e.originalEvent || e;
			if(pointerEvent.touches && pointerEvent.touches.length){
				var touch = pointerEvent.touches[0];
				var pointX = touch.pageX - $('#freehand-geometry-panel .draw-shape-area .canvas').offset().left;	
				var pointY = touch.pageY - $('#freehand-geometry-panel .draw-shape-area .canvas').offset().top;	
			}else{
				var pointX = e.pageX - $('#freehand-geometry-panel .draw-shape-area .canvas').offset().left;	
				var pointY = e.pageY - $('#freehand-geometry-panel .draw-shape-area .canvas').offset().top;	
			}
			
			var stop = false;
			
			if(
				(pointX >= $('#freehand-geometry-panel .draw-shape-area .canvas').width()) || 
				(pointX <= 0)
			){
				stop = true;
			}
			
			if(
				(pointY >= $('#freehand-geometry-panel .draw-shape-area .canvas').height()) || 
				(pointY <= 0 )
			){
				stop = true;
			}
			
			if(stop){
				$scope.paint = false;
				$('#freehand-geometry-panel .draw-shape-area .canvas').trigger("mouseup");
			}else{
				$scope.addClick(pointX,pointY,true);	
			}

			$scope.redraw();	
		}
	});
	
	$('#freehand-geometry-panel').on("touchend mouseup",".draw-shape-area .canvas",function(e){
		// Se si stava facendo pan, non fare nulla (il pan handler gestisce già il mouseup)
		if($scope.viewport.panning){
			return;
		}
		
		// Se era tasto destro, non disegnare
		if(e.button === 2){
			return;
		}
		
		$scope.pathPiecesIndex++;
		$scope.$broadcast("$$rebind::freehandBurp");
		$scope.preview();	
	});
	
	
	$("#main").on("input",".draw-prop",function(){
		
		$scope.preview();
	});

	$scope.inputRangeReset = function(index,value){
		$timeout(function(){
			angular.element("#"+index).val(value);
		},0);
	}
	
	$scope.buildFreehandPreview = function(){
		var drawing = buildFreehandDrawing($scope.pathPieces, $scope.params, $scope.screenToWorld);
		$scope.connections = drawing.connections;
		$scope.paint = false;
		var fGeom = drawing.geometry;
		if(fGeom != null && fGeom){
			var mesh = new THREE.Mesh(fGeom,new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(26, 188, 156)"),flatShading:true,side:THREE.FrontSide} ));
			mesh.name = "freehand-preview";
			
			mesh.rawTransform = {
				rotation : new THREE.Euler(
					0,
					0,
					0,
					"XYZ"
				),
				scale : new THREE.Vector3(1,1,1),
				translation : new THREE.Vector3(0,0,0)
			}
			

			if($scope.objectTransformations.length > 0){
				_.each($scope.objectTransformations,function(matrix){
					mesh.updateMatrix();
					mesh.geometry.applyMatrix( matrix );
				});
			}

			mesh.transformations = $scope.objectTransformations;
			
			// Calcola bounding box prima di qualsiasi trasformazione
			mesh.geometry.computeBoundingBox();
			var bb = mesh.geometry.boundingBox;
			var localOffset = [0, 0, 0];
			
			// Centra la geometria solo sul piano orizzontale (X e Z) se autoCenter è attivo
			if($scope.freehandEdit){
				localOffset = $scope.freehandEdit.recipe.offset.slice();
				if(localOffset.some(function(value){ return value !== 0; })){
					mesh.geometry.translate(localOffset[0], localOffset[1], localOffset[2]);
				}
				$scope.freehandEdit.transforms.forEach(function(matrix){ mesh.geometry.applyMatrix(matrix); });
				mesh.geometry.computeBoundingBox();
				mesh.geometry.computeBoundingSphere();
			}else if($scope.params.autoCenter){
				// Calcola il centro solo su X e Z
				var centerX = (bb.min.x + bb.max.x) / 2;
				var centerZ = (bb.min.z + bb.max.z) / 2;
				
				// Trasla la geometria solo su X e Z per centrarla sul piano orizzontale
				// Manteniamo Y al minimo (appoggiato sul piano)
				localOffset = [-centerX, 0, -centerZ];
				var translation = new THREE.Matrix4().makeTranslation(-centerX, 0, -centerZ);
				mesh.geometry.applyMatrix(translation);
				
				// Ricalcola bounding box dopo la traslazione
				mesh.geometry.computeBoundingBox();
			}
			
			var meshSizes = $scope.$parent.computeMeshSizes(mesh);

			// Posiziona la mesh sul piano
			if($scope.freehandEdit){
				mesh.matrix.copy($scope.freehandEdit.worldMatrix);
				mesh.matrixAutoUpdate = false;
			}else if($scope.params.autoCenter){
				// Se centrato: Y = metà altezza per appoggiarla sul piano
				mesh.position.y = meshSizes.z / 2;
			} else {
				// Se non centrato: la geometria mantiene la sua posizione originale rispetto all'origine
				// Non applichiamo offset X e Z perché la geometria è già nella posizione corretta
				// Aggiungiamo solo un offset Y per appoggiarla sul piano
				var minY = mesh.geometry.boundingBox.min.y;
				mesh.position.y = -minY;
			}
			if(mesh.matrixAutoUpdate) mesh.updateMatrix();
			// World centimetres as displayed on the original canvas, before simplification.
			mesh.geometry.freehandRecipe = {
				version: 1,
				coordinates: "workplane-cm",
				pieces: angular.copy($scope.pathPieces),
				settings: {
					drawWidth: Number($scope.params.drawWidth),
					drawHeight: Number($scope.params.drawHeight),
					drawSmoothness: Number($scope.params.drawSmoothness),
					junctorWidth: Number($scope.params.junctorWidth),
					junctorHeight: Number($scope.params.junctorHeight),
					enableJunctions: !!$scope.params.enableJunctions
				},
				offset: localOffset
			};
			
			return mesh;
		}
		return null;
	};

	$scope.preview = function(){
		if(!$scope.scene) return;
		var mesh;
		try {
			mesh = $scope.buildFreehandPreview();
		} catch(error) {
			if(!$scope.freehandEdit) throw error;
		}
		var edit = $scope.freehandEdit;
		if(mesh || edit){
			var previous = $scope.scene.getObjectByName("freehand-preview", true);
			if(previous){
				$scope.scene.remove(previous);
				previous.geometry.dispose();
				previous.material.dispose();
			}
			if(mesh) $scope.scene.add(mesh);
			$scope.safeApply(function(){
				$scope.toInsertMesh = mesh || null;
				$scope.freehandEditError = edit && edit.frameMismatch ? "unavailable" : edit && !mesh ? "invalid" : null;
			});
		}
		$scope.render();
	}
	
	$('#freehand-geometry-panel').on("touchstart mousedown",'button[data-tool="eraser"]',function(e){
		$scope.safeApply(function(){
			$scope.erasing = true;
		});
		$scope.erasePath();
		$scope.safeApply(function(){
			$scope.eraseFunction = setTimeout(function(){
				$scope.erasePath();
			},50);		
		});
	});
	
	$('#freehand-geometry-panel').on("touchend mouseup",'button[data-tool="eraser"]',function(e){
		$scope.safeApply(function(){
			$scope.erasing = false;
			clearTimeout($scope.eraseFunction);
			$scope.$broadcast("$$rebind::freehandBurp");

			$scope.preview();
		});
	});

	$scope.safeApply = function(fn) {
		var phase = this.$root.$$phase;
		if(phase == '$apply' || phase == '$digest') {
			if(fn && (typeof(fn) === 'function')) {
				fn();
    		}
  		} else {
  			this.$apply(fn);
  		}
	};

	$scope.zoomGrid = function(dir){
		// Verifica che siamo effettivamente nel contesto freehand
		// (il pannello freehand deve essere visibile)
		var freehandPanel = document.getElementById('freehand-geometry-panel');
		if(!freehandPanel || !freehandPanel.classList.contains('on')) {
			// Non siamo in freehand, non fare nulla (la funzione principale gestirà)
			return;
		}
		
		if(!$scope.controls) {
			console.warn('Freehand: controls non disponibili per zoomGrid');
			return;
		}
		$scope.startAnimation();
		$scope.controls.zoomStep(dir);
	}

	// Funzione per zoom del canvas 2D (viewport)
	$scope.zoomCanvas2D = function(dir){
		var zoomFactor = 1.2; // Fattore di zoom per ogni click
		var canvas = $('#freehand-canvas').get(0);
		if(!canvas) return;
		
		// Calcola il centro del canvas in coordinate mondo prima dello zoom
		var centerX = canvas.width / 2;
		var centerY = canvas.height / 2;
		var worldBeforeZoom = $scope.screenToWorld(centerX, centerY);
		
		// Applica zoom
		if(dir === '+'){
			$scope.viewport.zoom *= zoomFactor;
		} else if(dir === '-'){
			$scope.viewport.zoom /= zoomFactor;
		}
		
		// Limita lo zoom ai valori min/max
		$scope.viewport.zoom = Math.max($scope.viewport.minZoom, Math.min($scope.viewport.maxZoom, $scope.viewport.zoom));
		
		// Calcola il punto centrale in coordinate mondo dopo lo zoom
		var worldAfterZoom = $scope.screenToWorld(centerX, centerY);
		
		// Aggiusta l'offset per mantenere il centro del canvas fisso
		$scope.viewport.offsetX += (worldBeforeZoom.x - worldAfterZoom.x);
		$scope.viewport.offsetY += (worldBeforeZoom.y - worldAfterZoom.y);
		
		// Ridisegna il canvas
		$scope.redraw();
	}

	$scope.goHome = function(){
		if($scope.controls && typeof $scope.controls.rotateStep === 'function'){
			$scope.startAnimation();
			$scope.controls.rotateStep("H");
		}
	}
	
	$scope.erasePath = function(){
		$scope.safeApply(function(){
			if($scope.erasing){
				if($scope.pathPieces.length > 0){
					var lastIndex = $scope.pathPieces.length-1;			
					$scope.pathPieces[lastIndex].pop();
					
					if($scope.pathPieces[lastIndex].length <= 0){
						
						$scope.pathPieces.pop();
						$scope.pathPiecesIndex--;
						if($scope.pathPiecesIndex < 0){
							$scope.pathPieces = [];
						}
					}
					$scope.redraw();
					$scope.eraseFunction = setTimeout(function(){
						$scope.erasePath();
					},50);
				}else{
					$scope.pathPieces = new Array();
					$scope.pathPiecesIndex = 0;
					$scope.connections = new Array();
					if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
						$scope.canvas2D.redraw();
					} else {
						$scope.redraw();
					}

					var toDel = $scope.scene.getObjectByName("freehand-preview",true);
					$scope.scene.remove(toDel);
					if(toDel){ toDel.geometry.dispose(); toDel.material.dispose(); }
					$scope.toInsertMesh = null;
					$scope.render();
					clearTimeout($scope.eraseFunction);
					$scope.redraw();
					$scope.$broadcast("$$rebind::freehandBurp");
				}
			}else{
				clearTimeout($scope.eraseFunction);
				$scope.redraw();
			}
		});
		
	}

	$scope.trash = function(){
		if(confirm(ScholastiCADI18n.t("geometryEditors.freehand.deleteAllConfirm"))){
			$scope.pathPieces = new Array();
			$scope.pathPiecesIndex = 0;
			$scope.connections = new Array();
			$scope.redraw();

			var toDel = $scope.scene.getObjectByName("freehand-preview",true);
			$scope.scene.remove(toDel);
			if(toDel){ toDel.geometry.dispose(); toDel.material.dispose(); }
			$scope.toInsertMesh = null;
			$scope.$broadcast("$$rebind::freehandBurp");
			$scope.render();
		}	
	}
	
	
	$scope.pointsDistance = function(x, y, x0, y0){
    	return Math.sqrt((x -= x0) * x + (y -= y0) * y);
	};
	
	$scope.addClick = function(x, y, dragging){
		// x, y sono coordinate pixel del canvas
		// Convertiamo in coordinate mondo prima di salvare
		var worldCoords = $scope.screenToWorld(x, y);
		
		if(typeof($scope.pathPieces[$scope.pathPiecesIndex]) == "undefined"){
			$scope.pathPieces[$scope.pathPiecesIndex] = [];
		}
		// Salva in coordinate mondo (cm)
		$scope.pathPieces[$scope.pathPiecesIndex].push({x: worldCoords.x, y: worldCoords.y});

		$scope.safeApply();
		$scope.clickDrag.push(dragging);
		
		// Ridisegna usando la libreria se disponibile
		if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
			$scope.canvas2D.redraw();
		} else {
			$scope.redraw();
		}
	}
	
	$scope.redraw = function(){
		// Se WorkplaneCanvas2D è disponibile, usa quella per il ridisegno (include lo sfondo)
		if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
			$scope.canvas2D.redraw();
			return;
		}
		
		var canvas = $('#freehand-canvas').get(0);
		if(!canvas) return; // Se il canvas non esiste ancora, esci
		
		var context = canvas.getContext("2d");
		if(!context) return; // Se il contesto non esiste, esci
		
		context.clearRect(0, 0, context.canvas.width, context.canvas.height); // Clears the canvas
		
		// Disegna il piano di lavoro se disponibile
		if($scope.$parent && $scope.$parent.gridSize){
			var gridW = $scope.$parent.gridSize.w || 200; // mm
			var gridH = $scope.$parent.gridSize.h || 200; // mm
			
			// Converti da mm a cm per le coordinate mondo
			var gridW_cm = gridW / 10;
			var gridH_cm = gridH / 10;
			
			// Calcola i quattro angoli del piano di lavoro (centrato sull'origine)
			var topLeft = $scope.worldToScreen(-gridW_cm/2, -gridH_cm/2);
			var topRight = $scope.worldToScreen(gridW_cm/2, -gridH_cm/2);
			var bottomRight = $scope.worldToScreen(gridW_cm/2, gridH_cm/2);
			var bottomLeft = $scope.worldToScreen(-gridW_cm/2, gridH_cm/2);
			
			// Disegna PRIMA l'area del piano di lavoro con riempimento semi-trasparente
			context.beginPath();
			context.fillStyle = "rgba(135, 206, 235, 0.1)"; // Azzurrino semi-trasparente (sky blue)
			context.moveTo(topLeft.x, topLeft.y);
			context.lineTo(topRight.x, topRight.y);
			context.lineTo(bottomRight.x, bottomRight.y);
			context.lineTo(bottomLeft.x, bottomLeft.y);
			context.closePath();
			context.fill();
			
			// Salva il contesto per il clipping
			context.save();
			
			// Crea un path di clipping per il piano di lavoro
			context.beginPath();
			context.moveTo(topLeft.x, topLeft.y);
			context.lineTo(topRight.x, topRight.y);
			context.lineTo(bottomRight.x, bottomRight.y);
			context.lineTo(bottomLeft.x, bottomLeft.y);
			context.closePath();
			context.clip();
			
			// Disegna la griglia solo all'interno del piano di lavoro
			// Ogni quadretto = 1cm, basato sulle coordinate mondo reali
			context.setLineDash([]);
			
			// Calcola il range visibile in coordinate mondo (considerando zoom e pan)
			// Converti gli angoli dello schermo in coordinate mondo per vedere cosa è visibile
			var canvas = $('#freehand-canvas').get(0);
			if(canvas){
				var screenTopLeft = $scope.screenToWorld(0, 0);
				var screenBottomRight = $scope.screenToWorld(canvas.width, canvas.height);
				
				// Calcola il range di coordinate mondo visibili
				var minX = Math.max(-gridW_cm/2, Math.min(screenTopLeft.x, screenBottomRight.x) - 1);
				var maxX = Math.min(gridW_cm/2, Math.max(screenTopLeft.x, screenBottomRight.x) + 1);
				var minY = Math.max(-gridH_cm/2, Math.min(screenTopLeft.y, screenBottomRight.y) - 1);
				var maxY = Math.min(gridH_cm/2, Math.max(screenTopLeft.y, screenBottomRight.y) + 1);
				
				// PRIMA: Disegna linee principali ogni cm (più spesse e azzurre)
				context.strokeStyle = "rgba(135, 206, 235, 0.5)"; // Azzurro più visibile
				context.lineWidth = 1.0; // Linea più spessa
				
				var startX1 = Math.floor(minX);
				var endX1 = Math.ceil(maxX);
				for(var i = startX1; i <= endX1; i += 1){
					var x = $scope.worldToScreen(i, 0).x;
					context.beginPath();
					context.moveTo(x, topLeft.y);
					context.lineTo(x, bottomLeft.y);
					context.stroke();
				}
				
				var startY1 = Math.floor(minY);
				var endY1 = Math.ceil(maxY);
				for(var i = startY1; i <= endY1; i += 1){
					var y = $scope.worldToScreen(0, i).y;
					context.beginPath();
					context.moveTo(topLeft.x, y);
					context.lineTo(topRight.x, y);
					context.stroke();
				}
				
				// POI: Disegna linee secondarie ogni mm (più chiare e sottili)
				context.strokeStyle = "rgba(135, 206, 235, 0.25)"; // Molto più chiaro
				context.lineWidth = 0.5; // Linea più sottile
				
				// Disegna ogni 0.1cm (1mm), saltando i multipli di 1cm (già disegnati sopra)
				var startX_mm = Math.floor(minX * 10) / 10;
				var endX_mm = Math.ceil(maxX * 10) / 10;
				for(var i = startX_mm; i <= endX_mm; i += 0.1){
					// Salta le linee ogni cm (già disegnate sopra)
					if(Math.abs(i % 1) < 0.01) continue;
					
					var x = $scope.worldToScreen(i, 0).x;
					context.beginPath();
					context.moveTo(x, topLeft.y);
					context.lineTo(x, bottomLeft.y);
					context.stroke();
				}
				
				var startY_mm = Math.floor(minY * 10) / 10;
				var endY_mm = Math.ceil(maxY * 10) / 10;
				for(var i = startY_mm; i <= endY_mm; i += 0.1){
					// Salta le linee ogni cm (già disegnate sopra)
					if(Math.abs(i % 1) < 0.01) continue;
					
					var y = $scope.worldToScreen(0, i).y;
					context.beginPath();
					context.moveTo(topLeft.x, y);
					context.lineTo(topRight.x, y);
					context.stroke();
				}
			}
			
			// Ripristina il contesto (rimuove il clipping)
			context.restore();
			
			// Disegna il bordo del piano di lavoro (solido)
			context.beginPath();
			context.strokeStyle = "#87CEEB"; // Azzurrino (sky blue) come il workplane 3D
			context.lineWidth = 2;
			context.setLineDash([]); // Linea solida (non tratteggiata)
			context.moveTo(topLeft.x, topLeft.y);
			context.lineTo(topRight.x, topRight.y);
			context.lineTo(bottomRight.x, bottomRight.y);
			context.lineTo(bottomLeft.x, bottomLeft.y);
			context.closePath();
			context.stroke();
			
			// Disegna i valori e le unità di misura sui 4 bordi del workplane
			var unitText = "mm";
			var unitFontSize = 10; // Font piccolo
			var unitColor = "#999"; // Grigio
			var unitOffset = 15; // Offset dal bordo in pixel (maggiore per essere fuori)
			
			// Valori delle dimensioni in mm
			var widthValue = gridW; // già in mm
			var heightValue = gridH; // già in mm
			
			context.font = unitFontSize + "px Arial";
			context.fillStyle = unitColor;
			context.textAlign = "center";
			context.textBaseline = "middle";
			
			// Bordo superiore (larghezza) - valore + unità
			var topCenterX = topLeft.x + (topRight.x - topLeft.x) / 2;
			var topCenterY = topLeft.y - unitOffset;
			var topText = widthValue + " " + unitText;
			context.fillText(topText, topCenterX, topCenterY);
			
			// Bordo inferiore (larghezza) - valore + unità
			var bottomCenterX = bottomLeft.x + (bottomRight.x - bottomLeft.x) / 2;
			var bottomCenterY = bottomLeft.y + unitOffset;
			var bottomText = widthValue + " " + unitText;
			context.fillText(bottomText, bottomCenterX, bottomCenterY);
			
			// Bordo sinistro (altezza) - valore + unità, sul bordo esterno
			context.save();
			var leftCenterX = topLeft.x - unitOffset;
			var leftCenterY = topLeft.y + (bottomLeft.y - topLeft.y) / 2;
			context.translate(leftCenterX, leftCenterY);
			context.rotate(-Math.PI / 2); // Ruota di -90 gradi
			var leftText = heightValue + " " + unitText;
			context.fillText(leftText, 0, 0);
			context.restore();
			
			// Bordo destro (altezza) - valore + unità, sul bordo esterno
			context.save();
			var rightCenterX = topRight.x + unitOffset;
			var rightCenterY = topRight.y + (bottomRight.y - topRight.y) / 2;
			context.translate(rightCenterX, rightCenterY);
			context.rotate(Math.PI / 2); // Ruota di +90 gradi
			var rightText = heightValue + " " + unitText;
			context.fillText(rightText, 0, 0);
			context.restore();
		}
  
		context.strokeStyle = "#666";
		context.lineJoin = "round";
		context.lineWidth = 2;

		for(var p=0;p<$scope.pathPieces.length;p++){
			if($scope.pathPieces[p].length === 0) continue;
			
			context.beginPath();
			
			// Converti il primo punto da mondo a pixel
			var firstScreen = $scope.worldToScreen($scope.pathPieces[p][0].x, $scope.pathPieces[p][0].y);
			context.moveTo(firstScreen.x, firstScreen.y);
			
			// Converti tutti gli altri punti da mondo a pixel
			for(var x=1;x<$scope.pathPieces[p].length;x++){
				var screen = $scope.worldToScreen($scope.pathPieces[p][x].x, $scope.pathPieces[p][x].y);
				context.lineTo(screen.x, screen.y);
			}
			context.stroke();
		}
	}
	
	
	
	function matchesFreehandGeometry(mesh, candidate){
		var original = mesh.geometry;
		return candidate && original.vertices.length === candidate.vertices.length &&
			original.faces.length === candidate.faces.length && candidate.vertices.every(function(vertex, index){
				return vertex.distanceToSquared(original.vertices[index]) < 1e-12;
			}) && candidate.faces.every(function(face, index){
				var other = original.faces[index];
				return face.a === other.a && face.b === other.b && face.c === other.c;
			});
	}

	$scope.$on("editFreehandSource", function(event, mesh){
		var main = $scope.$parent;
		if($scope.freehandEdit || !main.canEditFreehandSource(mesh)) return;
		mesh.updateMatrixWorld(true);
		var edit = $scope.freehandEdit = {
			recipe: angular.copy(mesh.geometry.freehandRecipe),
			geometry: mesh.geometry,
			history: main.history,
			transforms: mesh.transformations.map(function(matrix){ return matrix.clone(); }),
			worldMatrix: mesh.matrixWorld.clone(),
			previousParams: angular.copy($scope.params),
			disableRender: main.disableRender,
			wasAnimating: main.animationframe !== undefined,
			orbitEnabled: main.orbit && main.orbit.enabled,
			verified: false
		};
		$scope.meshToEdit = mesh;
		$scope.pathPieces = angular.copy(edit.recipe.pieces);
		$scope.pathPiecesIndex = $scope.pathPieces.length;
		angular.extend($scope.params, edit.recipe.settings, {autoCenter: false});
		$scope.objectTransformations = [];
		main.disableRender = true;
		main.stopAnimation();
		main.showFreehandPanelFlag = true;
		if(main.orbit) main.orbit.disable();
		$("#freehand-geometry-panel").addClass("on animated2 fadeInDown");
		$rootScope.$broadcast("$$rebind::mainBurp");
		$timeout(function(){
			if($scope.freehandEdit !== edit) return;
			$scope.initPreview();
			$scope.preview();
			edit.verified = matchesFreehandGeometry(mesh, $scope.toInsertMesh && $scope.toInsertMesh.geometry);
			edit.frameMismatch = !edit.verified;
			if(edit.frameMismatch) $scope.freehandEditError = "unavailable";
			$scope.$broadcast("$$rebind::freehandBurp");
		}, 100);
	});

	$scope.confirmFreehandEdit = function(){
		var edit = $scope.freehandEdit;
		var main = $scope.$parent;
		var mesh = $scope.meshToEdit;
		if(!edit || !edit.verified || main.history !== edit.history || mesh.geometry !== edit.geometry ||
			!main.canEditFreehandSource(mesh) || mesh.transformations.length !== edit.transforms.length ||
			!mesh.transformations.every(function(matrix, index){ return matrix.equals(edit.transforms[index]); })){
			$scope.freehandEditError = "unavailable";
			return;
		}
		$scope.preview();
		if(!$scope.toInsertMesh) return;
		var draft = $scope.toInsertMesh.geometry;
		if(angular.equals(draft.freehandRecipe, edit.recipe)){
			$scope.cancel();
			return;
		}
		var report = THREE.BooleanGeometryUtils.validateBooleanResultGeometry(draft);
		if(!report.ok || !report.triangleCount){
			$scope.freehandEditError = "invalid";
			return;
		}
		var geometry = main.cloneFreehandDrawingGeometry(draft);
		geometry.name = mesh.geometry.name;
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();
		try {
			main.replaceDrawingGeometry(mesh, geometry);
		} catch(error) {
			geometry.dispose();
			$scope.freehandEditError = "failed";
			return;
		}
		$rootScope.$broadcast("freehandSourceChanged", mesh);
		$rootScope.$broadcast("computeSVGSlice");
		$scope.cancel();
	};

	$scope.$on("initDrawerFreehand",function(e,params){
		// Reset toInsertMesh quando si apre il pannello
		$scope.toInsertMesh = null;
		$scope.meshToEdit = null;
		$scope.previewSourceObjectName = null;
		removeSceneReferenceObjects();
		
		// Aggiorna binding dopo che il DOM è stato aggiornato
		$timeout(function(){
			$scope.$broadcast("$$rebind::freehandBurp");
			if(!$scope.$$phase && !$scope.$root.$$phase){
				$scope.$apply();
			}
			// Disegna la griglia dopo che il DOM è pronto
			$timeout(function(){
				$scope.redraw();
			}, 50);
		}, 0);
		
		if(typeof(params) != "undefined"){
			$scope.meshToEdit = params;
			$scope.previewSourceObjectName = params && params.name ? params.name : null;
			$scope.initPreview(params.geometry.curvePoints,params.transformations);		
		}else{
			$scope.previewSourceObjectName = null;
			$scope.initPreview();	
		}
	});
	
	// Listener per reset toInsertMesh quando si apre un altro pannello
	$scope.$on("resetToInsertMesh", function(){
		if($scope.freehandEdit) $scope.cancel();
		$scope.toInsertMesh = null;
		$scope.meshToEdit = null;
		$scope.previewSourceObjectName = null;
		removeSceneReferenceObjects();
		$timeout(function(){
			$scope.$broadcast("$$rebind::freehandBurp");
		}, 0);
	});
		
	
	
	
	
	
	$scope.ok = function(){
		if($scope.freehandEdit) return $scope.confirmFreehandEdit();
		if($scope.toInsertMesh != null){
			$scope.toInsertMesh.name = "";
			$scope.toInsertMesh.originalHex = new THREE.Color("rgb(26, 188, 156)");		
			$scope.toInsertMesh.castShadow = true;
			$scope.toInsertMesh.receiveShadow = false;
			//mesh[0].geometry.center();
		
			_.each($scope.toInsertMesh.children,function(child){
				child.originalHex = new THREE.Color("rgb(26, 188, 156)");		
				child.castShadow = true;
				child.receiveShadow = false;
			});
			
			var meshSizes = $scope.toInsertMesh.geometry.boundingBox.max.sub($scope.toInsertMesh.geometry.boundingBox.min);
			
			// Posiziona la mesh sul piano
			if($scope.params.autoCenter){
				// Se centrato: Y = metà altezza per appoggiarla sul piano
				$scope.toInsertMesh.position.x = 0;
				$scope.toInsertMesh.position.y = meshSizes.y/2;
				$scope.toInsertMesh.position.z = 0;
			} else {
				// Se non centrato: la geometria mantiene la sua posizione originale rispetto all'origine
				// Non applichiamo offset X e Z perché la geometria è già nella posizione corretta
				// Aggiungiamo solo un offset Y per appoggiarla sul piano
				var minY = $scope.toInsertMesh.geometry.boundingBox.min.y;
				$scope.toInsertMesh.position.x = 0;
				$scope.toInsertMesh.position.y = -minY;
				$scope.toInsertMesh.position.z = 0;
			}
			
			$scope.$parent.selectionGroup.flush();
			$scope.$parent.transformer.detach();
			
			SELECTED = $scope.toInsertMesh;
			if($scope.meshToEdit != null){
				$scope.meshToEdit.geometry = $scope.toInsertMesh.geometry;
				//$scope.meshToEdit.geometry.center();

				var meshSizes = $scope.$parent.computeMeshSizes($scope.meshToEdit);
				if($scope.meshToEdit.position.y - (meshSizes.y/2) < 0){
					$scope.meshToEdit.position.y = meshSizes.y/2;
				}
				
				//applico le rawTransform alla geometria
				//matrice di rotazione di base
				var rotationMatrix = new THREE.Matrix4();
				
				//quaterna di base
				var quaternion = new THREE.Quaternion();
				
				//traslazione di base
				var translation = new THREE.Vector3(0,0,0);
				
				//setto la scala a seconda della scala della mesh
				var scale = $scope.meshToEdit.rawTransform.scale.clone();
				
				
				//setto la quaterna a seconda della rotazione della mesh
				quaternion.setFromEuler($scope.meshToEdit.rawTransform.rotation.clone());
				//compongo la matrice ed aggiornaro la mesh
				rotationMatrix.compose(translation,quaternion,scale);
				$scope.meshToEdit.updateMatrix();
			
				$scope.meshToEdit.geometry.applyMatrix( rotationMatrix );
				$scope.meshToEdit.geometry.computeBoundingBox();	
				
				//resetto rotazione e scala ai valori di default
				$scope.meshToEdit.rotation.set( 0, 0, 0 );
				$scope.meshToEdit.scale.set( 1, 1, 1 );
				$scope.meshToEdit.updateMatrix();
				
				
				
				$scope.$parent.selectedObjects = [];
				$scope.$parent.selectedObjects.push($scope.meshToEdit);
				$scope.$parent.render();
			}else{
				$scope.toInsertMesh.rotation.set( 0, 0, 0 );
				$scope.toInsertMesh.scale.set( 1, 1, 1 );
				$scope.toInsertMesh.updateMatrix();
				
				$scope.$parent.newMesh = $scope.$parent.addObject($scope.toInsertMesh,$scope.toInsertMesh.rawTransform);		
				$scope.$parent.selectedObjects = [];
				/*$scope.$parent.insertMode = true;
				$scope.$parent.stopAnimation();
				$scope.$parent.startAnimation();*/
				//$scope.$parent.render();
								
				//addObject($scope.toInsertMesh,$scope.toInsertMesh.rawTransform);		
				//insertMode = true;
			}
			
			//objectPlaneProjection.createProjection(scene,mesh[0]);
			$scope.$parent.initHistory();
		}
		//animate();
		
		$rootScope.$broadcast("computeSVGSlice");
		$scope.cancel();
		
		
		//$rootScope.$broadcast("addLathe",toReturn);
	}
	
	$scope.cancel = function(){
		var edit = $scope.freehandEdit;
		$scope.freehandEdit = null;
		$scope.freehandEditError = null;
		$scope.paint = false;
		$scope.erasing = false;
		clearTimeout($scope.eraseFunction);
		if($scope.previewResizeObserver) $scope.previewResizeObserver.disconnect();
		if($scope.stopListeningForAnimation) $scope.stopListeningForAnimation();
		if($scope.stopListeningForBackground) $scope.stopListeningForBackground();
		$(window).off('resize.freehand resize.freehandPreview3D');
		// Ferma l'animazione
		$scope.stopAnimation();
		removeSceneReferenceObjects();
		
		// Dispone il renderer WebGL per liberare il contesto
		if($scope.renderer) {
			// Rimuovi il DOM element del renderer
			if($scope.renderer.domElement && $scope.renderer.domElement.parentNode) {
				$scope.renderer.domElement.parentNode.removeChild($scope.renderer.domElement);
			}
			// Dispone il renderer
			$scope.renderer.dispose();
			$scope.renderer = null;
		}
		
		// Pulisci la scena
		if($scope.scene) {
			// Rimuovi tutti gli oggetti dalla scena
			while($scope.scene.children.length > 0) {
				var child = $scope.scene.children[0];
				$scope.scene.remove(child);
				if(child.geometry) child.geometry.dispose();
				if(child.material) {
					if(Array.isArray(child.material)) {
						child.material.forEach(function(mat) { mat.dispose(); });
					} else {
						child.material.dispose();
					}
				}
			}
			$scope.scene = null;
		}
		
		// Pulisci riferimenti
		$scope.camera = null;
		$scope.controls = null;
		$scope.gridHelper = null;
		$scope.maxHeightPlane = null;
		$scope.horizontalImagePlane = null;
		$scope.verticalImagePlane = null;
		$scope.previewSourceObjectName = null;
		$scope.sceneReferenceObjects = [];
		$scope.sceneReferenceHold = false;
		
		//animate();
		$scope.toInsertMesh = null;
		$scope.clickX = new Array();
		$scope.clickY = new Array();
		$scope.clickDrag = new Array();
		$scope.pathPieces = new Array();
		$scope.pathPiecesIndex = 0;
		$scope.connections = new Array();
		$scope.objectTransformations = [];
		
		var canvas = $('#freehand-canvas').get(0);
		if(canvas) {
			var context = canvas.getContext("2d");
			if(context) {
				context.clearRect(0, 0, context.canvas.width, context.canvas.height);
			}
		}
		
		$scope.closedPath = false;
		$scope.meshToEdit = null;
		$scope.startingPoint = [$scope.minimiumOffset,$scope.minimiumOffset];
		if(edit){
			var main = $scope.$parent;
			angular.extend($scope.params, edit.previousParams);
			main.showFreehandPanelFlag = false;
			main.disableRender = edit.disableRender;
			if(main.orbit && edit.orbitEnabled) main.orbit.enable();
			if(edit.wasAnimating) main.startAnimation();
			else main.render();
			$("#freehand-geometry-panel").removeClass("on animated2 fadeOutUp fadeInDown");
			$rootScope.$broadcast("$$rebind::mainBurp");
			return;
		}
		$rootScope.$broadcast("reactivateMain",{select:false});
		
		$("#freehand-geometry-panel").removeClass("animated2").addClass("animated2 fadeOutUp");
		$("#freehand-geometry-panel").on('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend', function(){
			$("#freehand-geometry-panel").removeClass("on animated2 fadeOutUp fadeInDown");
			$("#freehand-geometry-panel").off('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend');
			
		});	
	}
});
