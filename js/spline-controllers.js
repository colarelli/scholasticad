/**   Software di modellazione 3D ScholastiCAD
 *    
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

sugarcadApp.controller('splineGeometryController',function($scope, $rootScope,localStorageService,$http,$timeout){
	
	// Funzione helper per verificare se può inserire
	$scope.canInsert = function(){
		return $scope.toInsertMesh !== null;
	};
	
	$scope.minimiumOffset = 0;
	$scope.startingPoint = [$scope.minimiumOffset+10,$scope.minimiumOffset+10];
	$scope.closedPath = false;
	$scope.paint = false;
	$scope.drawMode = true; // Modalità pennino attiva (default)
	$scope.selectMode = false; // Modalità selezione attiva
	$scope.eraserMode = false; // Modalità gomma attiva
	
	// Array di vertici: ogni vertice ha {x, y, type: 'linear'|'bezier', cp1: {x,y}, cp2: {x,y}}
	$scope.vertices = [];
	$scope.selectedVertexIndex = -1;
	$scope.selectedHandle = null; // 'cp1', 'cp2', o null per il vertice stesso
	$scope.dragging = false;
	$scope.dragStartPos = {x: 0, y: 0};
	$scope.hoveredVertexIndex = -1; // Vertice sotto il mouse quando eraserMode è attivo
	$scope.hoveredLineIndex = -1; // Linea (segmento) sotto il mouse quando eraserMode è attivo
	
	// Parametri per la conversione 3D
	$scope.params = {
		drawSmoothness : 0.5,
		segments : 32,
		extrudeLength : 10,
		autoCenter : false // Se true, centra automaticamente il solido sul piano (disattivato di default)
		// Nota: modalità 'lathe' rimossa - codice spostato in spline-lathe-mode.js per sviluppo futuro
	}

	$scope.toInsertMesh = null;
	$scope.meshToEdit = null;
	var editSession = null;
	$scope.sceneReferenceObjects = [];
	$scope.sceneReferenceHold = false;
	$scope.previewSourceObjectName = null;
	
	
	$scope.isTouch = 'ontouchstart' in document.documentElement;
	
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
	
	$scope.stopAnimation = function(){
		window.cancelAnimationFrame($scope.animationframe);
		$scope.animationframe = undefined;	
	}

	var sceneReferencePreview = null;
	var getPreviewScene = function() {
		return $scope.previewScene || null;
	};

	var renderPreviewScene = function() {
		if($scope.preview3D && typeof $scope.preview3D.render === "function") {
			$scope.preview3D.render();
			return;
		}
		if($scope.previewRenderer && $scope.previewScene && $scope.previewCamera) {
			$scope.previewRenderer.render($scope.previewScene, $scope.previewCamera);
		}
	};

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
			materialTag: "splineSceneReference",
			nameSuffix: "_spline_scene_ref",
			getScene: function() { return getPreviewScene(); },
			getSceneObjects: function() { return ($scope.$parent && $scope.$parent.sceneObjects) ? $scope.$parent.sceneObjects : []; },
			getSourceName: function() { return $scope.previewSourceObjectName; },
			isModifier: function(sceneObj) {
				return !!($scope.$parent && typeof $scope.$parent.isModifier === "function" && $scope.$parent.isModifier(sceneObj));
			},
			render: function() { renderPreviewScene(); }
		});
		syncSceneReferenceState();
		return sceneReferencePreview;
	};

	var removeSceneReferenceObjects = function(){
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

	// Inizializza il canvas di disegno
	$scope.initDrawer = function(){
		var drawArea = $("#spline-geometry-panel .draw-shape-area .canvas");
		if(drawArea.length == 0) return;
		
		// Inizializza WorkplaneCanvas2D (nuova libreria condivisa)
		if(typeof WorkplaneCanvas2D !== 'undefined') {
			$scope.canvas2D = new WorkplaneCanvas2D({
				canvasId: 'spline-canvas',
				canvasSelector: '#spline-geometry-panel .draw-shape-area .canvas',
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
					
					// Disegna i vertici e le curve usando le funzioni helper della libreria
					if($scope.vertices.length === 0) return;
					
					var worldToScreen = helpers.worldToScreen;
					
					// Disegna il tracciato completo
					context.strokeStyle = 'rgb(130,96,98)';
					context.lineWidth = 2;
					context.beginPath();
					
					for(var i = 0; i < $scope.vertices.length; i++){
						var v = $scope.vertices[i];
						var screen = worldToScreen(v.x, v.y);
						
						if(i === 0){
							context.moveTo(screen.x, screen.y);
						} else {
							var prev = $scope.vertices[i - 1];
							var prevScreen = worldToScreen(prev.x, prev.y);
							
							if(prev.type === 'bezier' && v.type === 'bezier'){
								// Curva Bezier cubica
								var cp2Screen = worldToScreen(prev.cp2.x, prev.cp2.y);
								var cp1Screen = worldToScreen(v.cp1.x, v.cp1.y);
								context.bezierCurveTo(cp2Screen.x, cp2Screen.y, cp1Screen.x, cp1Screen.y, screen.x, screen.y);
							} else if(prev.type === 'bezier'){
								// Curva quadratica da prev a v lineare
								var cp2Screen = worldToScreen(prev.cp2.x, prev.cp2.y);
								context.quadraticCurveTo(cp2Screen.x, cp2Screen.y, screen.x, screen.y);
							} else if(v.type === 'bezier'){
								// Curva quadratica da prev lineare a v
								var cp1Screen = worldToScreen(v.cp1.x, v.cp1.y);
								context.quadraticCurveTo(cp1Screen.x, cp1Screen.y, screen.x, screen.y);
							} else {
								// Linea retta
								context.lineTo(screen.x, screen.y);
							}
						}
					}
					
					// Chiudi il tracciato se necessario
					if($scope.closedPath && $scope.vertices.length > 2){
						var first = $scope.vertices[0];
						var last = $scope.vertices[$scope.vertices.length - 1];
						var firstScreen = worldToScreen(first.x, first.y);
						var lastScreen = worldToScreen(last.x, last.y);
						
						if(last.type === 'bezier' && first.type === 'bezier'){
							var lastCp2Screen = worldToScreen(last.cp2.x, last.cp2.y);
							var firstCp1Screen = worldToScreen(first.cp1.x, first.cp1.y);
							context.bezierCurveTo(lastCp2Screen.x, lastCp2Screen.y, firstCp1Screen.x, firstCp1Screen.y, firstScreen.x, firstScreen.y);
						} else if(last.type === 'bezier'){
							var lastCp2Screen = worldToScreen(last.cp2.x, last.cp2.y);
							context.quadraticCurveTo(lastCp2Screen.x, lastCp2Screen.y, firstScreen.x, firstScreen.y);
						} else if(first.type === 'bezier'){
							var firstCp1Screen = worldToScreen(first.cp1.x, first.cp1.y);
							context.quadraticCurveTo(firstCp1Screen.x, firstCp1Screen.y, firstScreen.x, firstScreen.y);
						} else {
							context.lineTo(firstScreen.x, firstScreen.y);
						}
					}
					
					context.stroke();
					
					// Se una linea è hovered in eraserMode, sovrascrivila in grigio chiaro
					if($scope.eraserMode && $scope.closedPath && $scope.hoveredLineIndex >= 0){
						context.strokeStyle = '#ccc'; // Grigio chiaro per hover
						context.lineWidth = 2;
						context.beginPath();
						
						if($scope.hoveredLineIndex < $scope.vertices.length - 1){
							// Linea tra due vertici consecutivi
							var v1 = $scope.vertices[$scope.hoveredLineIndex];
							var v2 = $scope.vertices[$scope.hoveredLineIndex + 1];
							var v1Screen = worldToScreen(v1.x, v1.y);
							var v2Screen = worldToScreen(v2.x, v2.y);
							
							context.moveTo(v1Screen.x, v1Screen.y);
							
							if(v1.type === 'bezier' && v2.type === 'bezier'){
								var cp2Screen = worldToScreen(v1.cp2.x, v1.cp2.y);
								var cp1Screen = worldToScreen(v2.cp1.x, v2.cp1.y);
								context.bezierCurveTo(cp2Screen.x, cp2Screen.y, cp1Screen.x, cp1Screen.y, v2Screen.x, v2Screen.y);
							} else if(v1.type === 'bezier'){
								var cp2Screen = worldToScreen(v1.cp2.x, v1.cp2.y);
								context.quadraticCurveTo(cp2Screen.x, cp2Screen.y, v2Screen.x, v2Screen.y);
							} else if(v2.type === 'bezier'){
								var cp1Screen = worldToScreen(v2.cp1.x, v2.cp1.y);
								context.quadraticCurveTo(cp1Screen.x, cp1Screen.y, v2Screen.x, v2Screen.y);
							} else {
								context.lineTo(v2Screen.x, v2Screen.y);
							}
						} else if($scope.closedPath && $scope.hoveredLineIndex === $scope.vertices.length - 1){
							// Linea di chiusura (dall'ultimo al primo vertice)
							var last = $scope.vertices[$scope.vertices.length - 1];
							var first = $scope.vertices[0];
							var lastScreen = worldToScreen(last.x, last.y);
							var firstScreen = worldToScreen(first.x, first.y);
							
							context.moveTo(lastScreen.x, lastScreen.y);
							
							if(last.type === 'bezier' && first.type === 'bezier'){
								var lastCp2Screen = worldToScreen(last.cp2.x, last.cp2.y);
								var firstCp1Screen = worldToScreen(first.cp1.x, first.cp1.y);
								context.bezierCurveTo(lastCp2Screen.x, lastCp2Screen.y, firstCp1Screen.x, firstCp1Screen.y, firstScreen.x, firstScreen.y);
							} else if(last.type === 'bezier'){
								var lastCp2Screen = worldToScreen(last.cp2.x, last.cp2.y);
								context.quadraticCurveTo(lastCp2Screen.x, lastCp2Screen.y, firstScreen.x, firstScreen.y);
							} else if(first.type === 'bezier'){
								var firstCp1Screen = worldToScreen(first.cp1.x, first.cp1.y);
								context.quadraticCurveTo(firstCp1Screen.x, firstCp1Screen.y, firstScreen.x, firstScreen.y);
							} else {
								context.lineTo(firstScreen.x, firstScreen.y);
							}
						}
						
						context.stroke();
					}
					
					// Disegna vertici e maniglie
					for(var i = 0; i < $scope.vertices.length; i++){
						var v = $scope.vertices[i];
						var screen = worldToScreen(v.x, v.y);
						
						// Disegna maniglie se è una curva
						if(v.type === 'bezier'){
							var cp1Screen = worldToScreen(v.cp1.x, v.cp1.y);
							var cp2Screen = worldToScreen(v.cp2.x, v.cp2.y);
							
							context.strokeStyle = 'rgb(164,110,100)';
							context.lineWidth = 1;
							context.setLineDash([5, 5]);
							
							// Linea da vertice a cp1
							context.beginPath();
							context.moveTo(screen.x, screen.y);
							context.lineTo(cp1Screen.x, cp1Screen.y);
							context.stroke();
							
							// Linea da vertice a cp2
							context.beginPath();
							context.moveTo(screen.x, screen.y);
							context.lineTo(cp2Screen.x, cp2Screen.y);
							context.stroke();
							
							context.setLineDash([]);
							
							// Disegna maniglie
							// Seleziona cp1
							if(i === $scope.selectedVertexIndex && $scope.selectedHandle === 'cp1' && $scope.selectMode){
								// Maniglia selezionata: interno bianco con bordo rosa
								context.fillStyle = '#fff';
								context.beginPath();
								context.arc(cp1Screen.x, cp1Screen.y, 4, 0, Math.PI * 2);
								context.fill();
								context.strokeStyle = '#e91e63'; // Rosa accent
								context.lineWidth = 2;
								context.stroke();
							} else {
								// Maniglia normale
								context.fillStyle = 'rgb(164,110,100)';
								context.beginPath();
								context.arc(cp1Screen.x, cp1Screen.y, 4, 0, Math.PI * 2);
								context.fill();
							}
							
							// Seleziona cp2
							if(i === $scope.selectedVertexIndex && $scope.selectedHandle === 'cp2' && $scope.selectMode){
								// Maniglia selezionata: interno bianco con bordo rosa
								context.fillStyle = '#fff';
								context.beginPath();
								context.arc(cp2Screen.x, cp2Screen.y, 4, 0, Math.PI * 2);
								context.fill();
								context.strokeStyle = '#e91e63'; // Rosa accent
								context.lineWidth = 2;
								context.stroke();
							} else {
								// Maniglia normale
								context.fillStyle = 'rgb(164,110,100)';
								context.beginPath();
								context.arc(cp2Screen.x, cp2Screen.y, 4, 0, Math.PI * 2);
								context.fill();
							}
						}
						
						// Disegna vertice
						// Se è selezionato e selectMode è attivo, usa bordo rosa e interno bianco
						if(i === $scope.selectedVertexIndex && $scope.selectMode){
							// Interno bianco
							context.fillStyle = '#fff';
							context.beginPath();
							context.arc(screen.x, screen.y, 6, 0, Math.PI * 2);
							context.fill();
							
							// Bordo rosa (accent color)
							context.strokeStyle = '#e91e63'; // Rosa accent
							context.lineWidth = 2;
							context.stroke();
						} else if(i === $scope.hoveredVertexIndex && $scope.eraserMode){
							// Vertice sotto il mouse quando eraserMode è attivo: grigio chiaro per indicare che verrà cancellato
							context.fillStyle = '#ccc'; // Grigio chiaro
							context.beginPath();
							context.arc(screen.x, screen.y, 6, 0, Math.PI * 2);
							context.fill();
							
							// Bordo bianco per evidenziare
							context.strokeStyle = '#fff';
							context.lineWidth = 2;
							context.stroke();
						} else {
							// Vertice normale
							// Se è l'ultimo vertice, usa il colore attivo #02456f (RGB: 2, 69, 111)
							var isLastVertex = (i === $scope.vertices.length - 1);
							if(isLastVertex){
								context.fillStyle = 'rgb(2, 69, 111)'; // #02456f - ultimo vertice attivo
							} else {
								context.fillStyle = i === $scope.selectedVertexIndex ? 'rgb(130,96,98)' : 'rgb(164,110,100)';
							}
							context.beginPath();
							context.arc(screen.x, screen.y, 6, 0, Math.PI * 2);
							context.fill();
							
							// Bordo bianco per evidenziare
							context.strokeStyle = '#fff';
							context.lineWidth = 2;
							context.stroke();
						}
					}
				}
			});
			
			// Inizializza il canvas
			if($scope.canvas2D.init()) {
				// Ottieni riferimenti per compatibilità
				$scope.drawCanvas = $scope.canvas2D.getCanvas();
				$scope.drawCtx = $scope.canvas2D.getContext();
				
				// Funzioni helper per compatibilità
				// Per spline, usiamo le coordinate mondo senza inversione Y (come freehand)
				// L'inversione Y verrà applicata solo nella conversione per il 3D
				$scope.screenToWorld = function(screenX, screenY) {
					return $scope.canvas2D.screenToWorld(screenX, screenY);
				};
				
				$scope.worldToScreen = function(worldX, worldY) {
					return $scope.canvas2D.worldToScreen(worldX, worldY);
				};
				
				// Migra vertici esistenti da pixel a coordinate mondo se necessario
				if(!editSession) $scope.migrateVerticesToWorld();
				
				// Ridisegna
				$scope.canvas2D.redraw();
				
				// Registra listener per resize
				var updateCanvasSize = function(){
					if($scope.canvas2D && typeof $scope.canvas2D.resizeCanvas === 'function') {
						$scope.canvas2D.resizeCanvas();
					}
				};
				
				updateCanvasSize();
				
				// Usa ResizeObserver se disponibile per rilevare cambiamenti di dimensione del container
				// più affidabile rispetto a window resize quando il container si espande/contrarre
				if(typeof ResizeObserver !== 'undefined') {
					var canvasResizeObserver = $scope.canvasResizeObserver = new ResizeObserver(function(entries) {
						updateCanvasSize();
					});
					var canvasContainerElement = drawArea[0];
					if(canvasContainerElement) {
						canvasResizeObserver.observe(canvasContainerElement);
					}
				}
				
				// Fallback: ascolta anche resize del window
				$(window).on('resize.spline', updateCanvasSize);
			} else {
				console.warn('WorkplaneCanvas2D: Fallback al sistema originale');
				// Fallback al sistema originale
				var canvas = drawArea[0];
				if(!canvas.getContext){
					canvas = document.createElement("canvas");
					drawArea.append(canvas);
				}
				
				$scope.drawCanvas = canvas;
				$scope.drawCtx = canvas.getContext("2d");
				
				var updateCanvasSize = function(){
					// Usa il metodo resizeCanvas di WorkplaneCanvas2D che mantiene le proporzioni
					if($scope.canvas2D && typeof $scope.canvas2D.resizeCanvas === 'function') {
						$scope.canvas2D.resizeCanvas();
					} else {
						// Fallback se il metodo non esiste
						var width = drawArea.width();
						var height = drawArea.height();
						canvas.width = width;
						canvas.height = height;
						$scope.redraw();
					}
				};
				
				updateCanvasSize();
				
				// Usa ResizeObserver se disponibile per rilevare cambiamenti di dimensione del container
				// più affidabile rispetto a window resize quando il container si espande/contrarre
				if(typeof ResizeObserver !== 'undefined') {
					var canvasResizeObserver = $scope.canvasResizeObserver = new ResizeObserver(function(entries) {
						updateCanvasSize();
					});
					var canvasContainerElement = drawArea[0];
					if(canvasContainerElement) {
						canvasResizeObserver.observe(canvasContainerElement);
					}
				}
				
				// Fallback: ascolta anche resize del window
				$(window).on('resize.spline', updateCanvasSize);
				$scope.redraw();
			}
		} else {
			// Fallback se la libreria non è disponibile
			console.warn('WorkplaneCanvas2D non disponibile, uso sistema originale');
			var canvas = drawArea[0];
			if(!canvas.getContext){
				canvas = document.createElement("canvas");
				drawArea.append(canvas);
			}
			
			$scope.drawCanvas = canvas;
			$scope.drawCtx = canvas.getContext("2d");
			
			var updateCanvasSize = function(){
				var width = drawArea.width();
				var height = drawArea.height();
				canvas.width = width;
				canvas.height = height;
				$scope.redraw();
			};
			
			updateCanvasSize();
			$(window).on('resize.spline', updateCanvasSize);
			$scope.redraw();
		}
	}
	
	// Migra vertici da coordinate pixel a coordinate mondo (cm)
	$scope.migrateVerticesToWorld = function(){
		if(!$scope.canvas2D || !$scope.drawCanvas) return;
		
		// Verifica se i vertici sono già in formato mondo (valori tipicamente tra -20 e +20)
		var needsMigration = false;
		for(var i = 0; i < $scope.vertices.length; i++){
			var v = $scope.vertices[i];
			if(Math.abs(v.x) > 100 || Math.abs(v.y) > 100){
				needsMigration = true;
				break;
			}
		}
		
		if(!needsMigration) return; // Già migrati
		
		// Converti da pixel a mondo
		var canvasWidth = $scope.drawCanvas.width;
		var canvasHeight = $scope.drawCanvas.height;
		
		for(var i = 0; i < $scope.vertices.length; i++){
			var v = $scope.vertices[i];
			// Converti da pixel a cm (come normalizePoint)
			var worldX = (v.x - canvasWidth/2) / 10;
			var worldY = -(v.y - canvasHeight/2) / 10; // Inverti Y
			
			v.x = worldX;
			v.y = worldY;
			
			// Converti anche le maniglie se presenti
			if(v.type === 'bezier'){
				v.cp1.x = (v.cp1.x - canvasWidth/2) / 10;
				v.cp1.y = -(v.cp1.y - canvasHeight/2) / 10;
				v.cp2.x = (v.cp2.x - canvasWidth/2) / 10;
				v.cp2.y = -(v.cp2.y - canvasHeight/2) / 10;
			}
		}
	}

	// Aggiunge un vertice al tracciato
	// x, y possono essere in pixel (se chiamato da event handler) o già in coordinate mondo
	$scope.addVertex = function(x, y, isCurve, isWorldCoords){
		// Se non sono già in coordinate mondo, convertile
		if(!isWorldCoords && $scope.canvas2D && typeof $scope.screenToWorld === 'function') {
			var worldCoords = $scope.screenToWorld(x, y);
			x = worldCoords.x;
			y = worldCoords.y;
		} else if(!isWorldCoords && $scope.drawCanvas) {
			// Fallback: normalizza manualmente (senza inversione Y, come freehand)
			var canvasWidth = $scope.drawCanvas.width;
			var canvasHeight = $scope.drawCanvas.height;
			x = (x - canvasWidth/2) / 10;
			y = (y - canvasHeight/2) / 10; // Non invertire Y (inversione solo nella conversione 3D)
		}
		
		// Calcola offset per le maniglie in coordinate mondo (circa 2cm)
		var handleOffset = 2.0;
		
		var vertex = {
			x: x,
			y: y,
			type: isCurve ? 'bezier' : 'linear',
			cp1: {x: x - handleOffset, y: y}, // handle sinistro
			cp2: {x: x + handleOffset, y: y}  // handle destro
		};
		$scope.vertices.push(vertex);
		
		if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
			$scope.canvas2D.redraw();
		} else {
			$scope.redraw();
		}
		$scope.preview();
		
		// Aggiorna binding per abilitare/disabilitare pulsanti
		$timeout(function(){
			$rootScope.$broadcast("$$rebind::splineBurp");
		}, 0);
	}

	// Trova il vertice più vicino a un punto (per selezione)
	// x, y sono in pixel, converte in mondo per confronto
	$scope.findNearestVertex = function(x, y, threshold){
		threshold = threshold || 10;
		
		// Converti threshold da pixel a cm (approssimativo)
		var worldThreshold = threshold / (10 * ($scope.canvas2D ? $scope.canvas2D.getViewport().zoom : 1));
		
		// Converti punto click in coordinate mondo
		var worldPoint;
		if($scope.canvas2D && typeof $scope.screenToWorld === 'function') {
			worldPoint = $scope.screenToWorld(x, y);
		} else if($scope.drawCanvas) {
			var canvasWidth = $scope.drawCanvas.width;
			var canvasHeight = $scope.drawCanvas.height;
			worldPoint = {
				x: (x - canvasWidth/2) / 10,
				y: -(y - canvasHeight/2) / 10
			};
		} else {
			worldPoint = {x: x, y: y};
		}
		
		var minDist = Infinity;
		var nearestIndex = -1;
		
		for(var i = 0; i < $scope.vertices.length; i++){
			var v = $scope.vertices[i];
			var dist = Math.sqrt(Math.pow(v.x - worldPoint.x, 2) + Math.pow(v.y - worldPoint.y, 2));
			if(dist < worldThreshold && dist < minDist){
				minDist = dist;
				nearestIndex = i;
			}
		}
		
		return nearestIndex;
	}

	// Trova la linea (segmento) più vicina a un punto
	// x, y sono in pixel, converte in mondo per confronto
	// Ritorna l'indice del primo vertice della linea (i, i+1) o -1 se non trovata
	$scope.findNearestLine = function(x, y, threshold){
		threshold = threshold || 15;
		if($scope.vertices.length < 2) return -1;
		
		// Converti threshold da pixel a cm
		// Con zoom 4.0, 15 pixel corrispondono a circa 0.375 cm
		// Aumentiamo la soglia per renderla più tollerante
		var zoom = $scope.canvas2D ? $scope.canvas2D.getViewport().zoom : 1;
		var worldThreshold = (threshold / 10) / zoom; // Più tollerante
		
		// Converti punto click in coordinate mondo
		var worldPoint;
		if($scope.canvas2D && typeof $scope.screenToWorld === 'function') {
			worldPoint = $scope.screenToWorld(x, y);
		} else if($scope.drawCanvas) {
			var canvasWidth = $scope.drawCanvas.width;
			var canvasHeight = $scope.drawCanvas.height;
			worldPoint = {
				x: (x - canvasWidth/2) / 10,
				y: (y - canvasHeight/2) / 10 // Non invertire Y (inversione solo nella conversione 3D)
			};
		} else {
			worldPoint = {x: x, y: y};
		}
		
		console.log("SPLINE DEBUG findNearestLine: click pixel:", x, y, "world:", worldPoint.x, worldPoint.y, "threshold:", worldThreshold, "zoom:", zoom);
		
		var minDist = Infinity;
		var nearestLineIndex = -1;
		var distances = [];
		
		// Controlla tutte le linee tra vertici consecutivi
		for(var i = 0; i < $scope.vertices.length - 1; i++){
			var v1 = $scope.vertices[i];
			var v2 = $scope.vertices[i + 1];
			
			// Calcola distanza dal punto al segmento di linea (o curva Bezier)
			var dist = $scope.distanceToLineSegment(worldPoint, v1, v2);
			distances.push({index: i, dist: dist, v1: v1, v2: v2});
			
			console.log("SPLINE DEBUG findNearestLine: linea", i, "->", i+1, "dist:", dist, "v1:", v1.x, v1.y, "v2:", v2.x, v2.y);
			
			if(dist < worldThreshold && dist < minDist){
				minDist = dist;
				nearestLineIndex = i;
			}
		}
		
		// Se il tracciato è chiuso, controlla anche la linea dall'ultimo al primo vertice
		if($scope.closedPath && $scope.vertices.length > 2){
			var last = $scope.vertices[$scope.vertices.length - 1];
			var first = $scope.vertices[0];
			var dist = $scope.distanceToLineSegment(worldPoint, last, first);
			
			console.log("SPLINE DEBUG findNearestLine: linea chiusura", $scope.vertices.length - 1, "-> 0", "dist:", dist, "last:", last.x, last.y, "first:", first.x, first.y);
			
			if(dist < worldThreshold && dist < minDist){
				minDist = dist;
				nearestLineIndex = $scope.vertices.length - 1; // Indice dell'ultimo vertice
			}
		}
		
		console.log("SPLINE DEBUG findNearestLine: risultato - nearestLineIndex:", nearestLineIndex, "minDist:", minDist, "worldThreshold:", worldThreshold);
		console.log("SPLINE DEBUG findNearestLine: tutte le distanze:", distances);
		
		return nearestLineIndex;
	}
	
	// Calcola la distanza da un punto a un segmento di linea
	// Per semplicità, calcola la distanza al segmento retto tra i due vertici
	// (approssimazione per le curve Bezier)
	$scope.distanceToLineSegment = function(point, v1, v2){
		// Vettore del segmento
		var dx = v2.x - v1.x;
		var dy = v2.y - v1.y;
		var segmentLengthSq = dx * dx + dy * dy;
		
		if(segmentLengthSq === 0){
			// I due vertici sono nello stesso punto
			var dist = Math.sqrt(Math.pow(point.x - v1.x, 2) + Math.pow(point.y - v1.y, 2));
			return dist;
		}
		
		// Proietta il punto sul segmento
		var t = ((point.x - v1.x) * dx + (point.y - v1.y) * dy) / segmentLengthSq;
		
		// Limita t tra 0 e 1 (sul segmento)
		t = Math.max(0, Math.min(1, t));
		
		// Punto più vicino sul segmento
		var closestX = v1.x + t * dx;
		var closestY = v1.y + t * dy;
		
		// Distanza dal punto al punto più vicino sul segmento
		var dist = Math.sqrt(Math.pow(point.x - closestX, 2) + Math.pow(point.y - closestY, 2));
		
		return dist;
	}

	// Trova la maniglia più vicina
	// x, y sono in pixel, converte in mondo per confronto
	$scope.findNearestHandle = function(x, y, vertexIndex, threshold){
		threshold = threshold || 8;
		if(vertexIndex < 0 || vertexIndex >= $scope.vertices.length) return null;
		
		var v = $scope.vertices[vertexIndex];
		if(v.type !== 'bezier') return null;
		
		// Converti threshold da pixel a cm
		var worldThreshold = threshold / (10 * ($scope.canvas2D ? $scope.canvas2D.getViewport().zoom : 1));
		
		// Converti punto click in coordinate mondo
		var worldPoint;
		if($scope.canvas2D && typeof $scope.screenToWorld === 'function') {
			worldPoint = $scope.screenToWorld(x, y);
		} else if($scope.drawCanvas) {
			var canvasWidth = $scope.drawCanvas.width;
			var canvasHeight = $scope.drawCanvas.height;
			worldPoint = {
				x: (x - canvasWidth/2) / 10,
				y: (y - canvasHeight/2) / 10 // Non invertire Y (inversione solo nella conversione 3D)
			};
		} else {
			worldPoint = {x: x, y: y};
		}
		
		var dist1 = Math.sqrt(Math.pow(v.cp1.x - worldPoint.x, 2) + Math.pow(v.cp1.y - worldPoint.y, 2));
		var dist2 = Math.sqrt(Math.pow(v.cp2.x - worldPoint.x, 2) + Math.pow(v.cp2.y - worldPoint.y, 2));
		
		if(dist1 < worldThreshold && dist1 < dist2) return 'cp1';
		if(dist2 < worldThreshold && dist2 < dist1) return 'cp2';
		return null;
	}

	// Verifica se il click è sul primo vertice (per chiudere il tracciato)
	// x, y sono in pixel, converte in mondo per confronto
	$scope.isClickOnFirstVertex = function(x, y, threshold){
		threshold = threshold || 10;
		if($scope.vertices.length < 3) return false;
		
		// Converti threshold da pixel a cm
		var worldThreshold = threshold / (10 * ($scope.canvas2D ? $scope.canvas2D.getViewport().zoom : 1));
		
		// Converti punto click in coordinate mondo
		var worldPoint;
		if($scope.canvas2D && typeof $scope.screenToWorld === 'function') {
			worldPoint = $scope.screenToWorld(x, y);
		} else if($scope.drawCanvas) {
			var canvasWidth = $scope.drawCanvas.width;
			var canvasHeight = $scope.drawCanvas.height;
			worldPoint = {
				x: (x - canvasWidth/2) / 10,
				y: (y - canvasHeight/2) / 10 // Non invertire Y (inversione solo nella conversione 3D)
			};
		} else {
			worldPoint = {x: x, y: y};
		}
		
		var first = $scope.vertices[0];
		var dist = Math.sqrt(Math.pow(first.x - worldPoint.x, 2) + Math.pow(first.y - worldPoint.y, 2));
		return dist < worldThreshold;
	}

	// Snap al primo vertice se si è vicini (per facilitare la chiusura)
	// x, y sono in pixel, ritorna coordinate mondo
	$scope.snapToFirstVertex = function(x, y, snapDistance){
		snapDistance = snapDistance || 20; // Distanza di snap più grande del threshold di click
		if($scope.vertices.length < 3) {
			// Converti in mondo e ritorna
			if($scope.canvas2D && typeof $scope.screenToWorld === 'function') {
				return $scope.screenToWorld(x, y);
			} else if($scope.drawCanvas) {
				var canvasWidth = $scope.drawCanvas.width;
				var canvasHeight = $scope.drawCanvas.height;
				return {
					x: (x - canvasWidth/2) / 10,
					y: (y - canvasHeight/2) / 10 // Non invertire Y (inversione solo nella conversione 3D)
				};
			}
			return {x: x, y: y};
		}
		
		// Converti punto click in coordinate mondo
		var worldPoint;
		if($scope.canvas2D && typeof $scope.screenToWorld === 'function') {
			worldPoint = $scope.screenToWorld(x, y);
		} else if($scope.drawCanvas) {
			var canvasWidth = $scope.drawCanvas.width;
			var canvasHeight = $scope.drawCanvas.height;
			worldPoint = {
				x: (x - canvasWidth/2) / 10,
				y: (y - canvasHeight/2) / 10 // Non invertire Y (inversione solo nella conversione 3D)
			};
		} else {
			worldPoint = {x: x, y: y};
		}
		
		// Converti snapDistance da pixel a cm
		var worldSnapDistance = snapDistance / (10 * ($scope.canvas2D ? $scope.canvas2D.getViewport().zoom : 1));
		
		var first = $scope.vertices[0];
		var dist = Math.sqrt(Math.pow(first.x - worldPoint.x, 2) + Math.pow(first.y - worldPoint.y, 2));
		
		if(dist < worldSnapDistance){
			// Snap al primo vertice (ritorna coordinate mondo)
			return {x: first.x, y: first.y};
		}
		
		return worldPoint;
	}

	// Converte un vertice lineare in curva
	$scope.convertToCurve = function(index){
		if(index < 0 || index >= $scope.vertices.length) return;
		
		var v = $scope.vertices[index];
		if(v.type === 'linear'){
			v.type = 'bezier';
			// Calcola posizioni iniziali delle maniglie
			var prev = index > 0 ? $scope.vertices[index - 1] : null;
			var next = index < $scope.vertices.length - 1 ? $scope.vertices[index + 1] : null;
			
			if(prev){
				var dx = v.x - prev.x;
				var dy = v.y - prev.y;
				v.cp1.x = v.x - dx * 0.3;
				v.cp1.y = v.y - dy * 0.3;
			}
			
			if(next){
				var dx = next.x - v.x;
				var dy = next.y - v.y;
				v.cp2.x = v.x + dx * 0.3;
				v.cp2.y = v.y + dy * 0.3;
			}
			
			$scope.redraw();
			$scope.preview();
		}
	}

	// Converte un vertice curva in lineare
	$scope.convertToLinear = function(index){
		if(index < 0 || index >= $scope.vertices.length) return;
		
		var v = $scope.vertices[index];
		if(v.type === 'bezier'){
			v.type = 'linear';
			$scope.redraw();
			$scope.preview();
		}
	}

	// Ridisegna il canvas
	$scope.redraw = function(){
		// Se la libreria è disponibile, usa quella (gestisce già tutto)
		if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
			$scope.canvas2D.redraw();
			return;
		}
		
		// Fallback al sistema originale
		if(!$scope.drawCtx || !$scope.drawCanvas) return;
		
		var ctx = $scope.drawCtx;
		var canvas = $scope.drawCanvas;
		
		// Pulisci canvas
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		
		if($scope.vertices.length === 0) return;
		
		// Disegna il tracciato
		ctx.strokeStyle = 'rgb(130,96,98)';
		ctx.lineWidth = 2;
		ctx.beginPath();
		
		for(var i = 0; i < $scope.vertices.length; i++){
			var v = $scope.vertices[i];
			
			if(i === 0){
				ctx.moveTo(v.x, v.y);
			} else {
				var prev = $scope.vertices[i - 1];
				
				if(prev.type === 'bezier' && v.type === 'bezier'){
					// Curva Bezier cubica
					ctx.bezierCurveTo(prev.cp2.x, prev.cp2.y, v.cp1.x, v.cp1.y, v.x, v.y);
				} else if(prev.type === 'bezier'){
					// Curva quadratica da prev a v lineare
					ctx.quadraticCurveTo(prev.cp2.x, prev.cp2.y, v.x, v.y);
				} else if(v.type === 'bezier'){
					// Curva quadratica da prev lineare a v
					ctx.quadraticCurveTo(v.cp1.x, v.cp1.y, v.x, v.y);
				} else {
					// Linea retta
					ctx.lineTo(v.x, v.y);
				}
			}
		}
		
		// Chiudi il tracciato se necessario
		if($scope.closedPath && $scope.vertices.length > 2){
			var first = $scope.vertices[0];
			var last = $scope.vertices[$scope.vertices.length - 1];
			
			if(last.type === 'bezier' && first.type === 'bezier'){
				ctx.bezierCurveTo(last.cp2.x, last.cp2.y, first.cp1.x, first.cp1.y, first.x, first.y);
			} else if(last.type === 'bezier'){
				ctx.quadraticCurveTo(last.cp2.x, last.cp2.y, first.x, first.y);
			} else if(first.type === 'bezier'){
				ctx.quadraticCurveTo(first.cp1.x, first.cp1.y, first.x, first.y);
			} else {
				ctx.lineTo(first.x, first.y);
			}
		}
		
		ctx.stroke();
		
		// Disegna vertici e maniglie
		for(var i = 0; i < $scope.vertices.length; i++){
			var v = $scope.vertices[i];
			
			// Disegna maniglie se è una curva
			if(v.type === 'bezier'){
				ctx.strokeStyle = 'rgb(164,110,100)';
				ctx.lineWidth = 1;
				ctx.setLineDash([5, 5]);
				
				// Linea da vertice a cp1
				ctx.beginPath();
				ctx.moveTo(v.x, v.y);
				ctx.lineTo(v.cp1.x, v.cp1.y);
				ctx.stroke();
				
				// Linea da vertice a cp2
				ctx.beginPath();
				ctx.moveTo(v.x, v.y);
				ctx.lineTo(v.cp2.x, v.cp2.y);
				ctx.stroke();
				
				ctx.setLineDash([]);
				
				// Disegna maniglie
				// Seleziona cp1
				if(i === $scope.selectedVertexIndex && $scope.selectedHandle === 'cp1' && $scope.selectMode){
					// Maniglia selezionata: interno bianco con bordo rosa
					ctx.fillStyle = '#fff';
					ctx.beginPath();
					ctx.arc(v.cp1.x, v.cp1.y, 4, 0, Math.PI * 2);
					ctx.fill();
					ctx.strokeStyle = '#e91e63'; // Rosa accent
					ctx.lineWidth = 2;
					ctx.stroke();
				} else {
					// Maniglia normale
					ctx.fillStyle = 'rgb(164,110,100)';
					ctx.beginPath();
					ctx.arc(v.cp1.x, v.cp1.y, 4, 0, Math.PI * 2);
					ctx.fill();
				}
				
				// Seleziona cp2
				if(i === $scope.selectedVertexIndex && $scope.selectedHandle === 'cp2' && $scope.selectMode){
					// Maniglia selezionata: interno bianco con bordo rosa
					ctx.fillStyle = '#fff';
					ctx.beginPath();
					ctx.arc(v.cp2.x, v.cp2.y, 4, 0, Math.PI * 2);
					ctx.fill();
					ctx.strokeStyle = '#e91e63'; // Rosa accent
					ctx.lineWidth = 2;
					ctx.stroke();
				} else {
					// Maniglia normale
					ctx.fillStyle = 'rgb(164,110,100)';
					ctx.beginPath();
					ctx.arc(v.cp2.x, v.cp2.y, 4, 0, Math.PI * 2);
					ctx.fill();
				}
			}
			
			// Disegna vertice
			// Se è selezionato e selectMode è attivo, usa bordo rosa e interno bianco
			if(i === $scope.selectedVertexIndex && $scope.selectMode){
				// Interno bianco
				ctx.fillStyle = '#fff';
				ctx.beginPath();
				ctx.arc(v.x, v.y, 6, 0, Math.PI * 2);
				ctx.fill();
				
				// Bordo rosa (accent color)
				ctx.strokeStyle = '#e91e63'; // Rosa accent
				ctx.lineWidth = 2;
				ctx.stroke();
			} else if(i === $scope.hoveredVertexIndex && $scope.eraserMode){
				// Vertice sotto il mouse quando eraserMode è attivo: grigio chiaro per indicare che verrà cancellato
				ctx.fillStyle = '#ccc'; // Grigio chiaro
				ctx.beginPath();
				ctx.arc(v.x, v.y, 6, 0, Math.PI * 2);
				ctx.fill();
				
				// Bordo bianco per evidenziare
				ctx.strokeStyle = '#fff';
				ctx.lineWidth = 2;
				ctx.stroke();
			} else {
				// Vertice normale
				// Se è l'ultimo vertice, usa il colore attivo #02456f (RGB: 2, 69, 111)
				var isLastVertex = (i === $scope.vertices.length - 1);
				if(isLastVertex){
					ctx.fillStyle = 'rgb(2, 69, 111)'; // #02456f - ultimo vertice attivo
				} else {
					ctx.fillStyle = i === $scope.selectedVertexIndex ? 'rgb(130,96,98)' : 'rgb(164,110,100)';
				}
				ctx.beginPath();
				ctx.arc(v.x, v.y, 6, 0, Math.PI * 2);
				ctx.fill();
				
				// Bordo del vertice
				ctx.strokeStyle = '#fff';
				ctx.lineWidth = 2;
				ctx.stroke();
			}
		}
		
		// Evidenzia la zona di snap al primo vertice se ci sono almeno 3 vertici e il tracciato non è chiuso
		if($scope.vertices.length >= 3 && !$scope.closedPath && $scope.vertices.length > 0){
			var first = $scope.vertices[0];
			ctx.strokeStyle = 'rgba(130,96,98,0.5)';
			ctx.lineWidth = 1;
			ctx.setLineDash([5, 5]);
			ctx.beginPath();
			ctx.arc(first.x, first.y, 20, 0, Math.PI * 2);
			ctx.stroke();
			ctx.setLineDash([]);
		}
	}

	// Crea geometria 3D dal tracciato
	$scope.createGeometryFromPath = function(){
		// Per tracciato chiuso servono almeno 3 vertici
		if($scope.closedPath && $scope.vertices.length < 3) return null;
		// Per tracciato aperto servono almeno 2 vertici
		if(!$scope.closedPath && $scope.vertices.length < 2) return null;
		
		// Converte i vertici in un array di punti per Three.js
		var points = [];
		var segments = $scope.params.segments;
		
		// Genera punti lungo il tracciato
		for(var i = 0; i <= segments; i++){
			var t = i / segments;
			var point = $scope.getPointOnPath(t);
			if(point){
				points.push(new THREE.Vector2(point.x, point.y));
			}
		}
		
		// Crea ExtrudeGeometry
			// I vertici sono già in coordinate mondo (cm), convertili in mm per il sistema 3D
			var shape = new THREE.Shape();
			
			// Funzione helper per convertire da cm a mm
			// Per spline, invertiamo Y qui (come nel sistema originale)
			var convertToMM = function(p){
				return {
					x: p.x * 10,      // Converti da cm a mm
					y: -p.y * 10      // Converti da cm a mm e inverti Y (come nel sistema originale)
				};
			};
			
			// Converte i vertici in un path per THREE.Shape
			for(var i = 0; i < $scope.vertices.length; i++){
				var v = $scope.vertices[i];
				var nv = convertToMM(v);
				
				if(i === 0){
					shape.moveTo(nv.x, nv.y);
				} else {
					var prev = $scope.vertices[i - 1];
					var nprev = convertToMM(prev);
					
					if(prev.type === 'bezier' && v.type === 'bezier'){
						var cp2 = convertToMM(prev.cp2);
						var cp1 = convertToMM(v.cp1);
						shape.bezierCurveTo(cp2.x, cp2.y, cp1.x, cp1.y, nv.x, nv.y);
					} else if(prev.type === 'bezier'){
						var cp2 = convertToMM(prev.cp2);
						shape.quadraticCurveTo(cp2.x, cp2.y, nv.x, nv.y);
					} else if(v.type === 'bezier'){
						var cp1 = convertToMM(v.cp1);
						shape.quadraticCurveTo(cp1.x, cp1.y, nv.x, nv.y);
					} else {
						shape.lineTo(nv.x, nv.y);
					}
				}
			}
			
			if($scope.closedPath){
				var first = $scope.vertices[0];
				var last = $scope.vertices[$scope.vertices.length - 1];
				var nfirst = convertToMM(first);
				var nlast = convertToMM(last);
				
				if(last.type === 'bezier' && first.type === 'bezier'){
					var cp2 = convertToMM(last.cp2);
					var cp1 = convertToMM(first.cp1);
					shape.bezierCurveTo(cp2.x, cp2.y, cp1.x, cp1.y, nfirst.x, nfirst.y);
				} else if(last.type === 'bezier'){
					var cp2 = convertToMM(last.cp2);
					shape.quadraticCurveTo(cp2.x, cp2.y, nfirst.x, nfirst.y);
				} else if(first.type === 'bezier'){
					var cp1 = convertToMM(first.cp1);
					shape.quadraticCurveTo(cp1.x, cp1.y, nfirst.x, nfirst.y);
				} else {
					shape.lineTo(nfirst.x, nfirst.y);
				}
			}
			
			// Calcola il centro dello Shape PRIMA della rotazione (in coordinate Shape 2D: X, Y in mm)
			// Questo è necessario per mantenere la posizione originale del disegno sul canvas quando non centriamo
			var shapeCenter2D = null;
			if(!$scope.params.autoCenter && $scope.vertices.length > 0){
				var minX = Infinity, maxX = -Infinity;
				var minY = Infinity, maxY = -Infinity;
				
				// Itera sui vertici convertiti per trovare min/max
				for(var i = 0; i < $scope.vertices.length; i++){
					var v = $scope.vertices[i];
					var nv = convertToMM(v);
					minX = Math.min(minX, nv.x);
					maxX = Math.max(maxX, nv.x);
					minY = Math.min(minY, nv.y);
					maxY = Math.max(maxY, nv.y);
					
					// Se è una curva Bezier, controlla anche i punti di controllo
					if(v.type === 'bezier'){
						if(v.cp1){
							var cp1 = convertToMM(v.cp1);
							minX = Math.min(minX, cp1.x);
							maxX = Math.max(maxX, cp1.x);
							minY = Math.min(minY, cp1.y);
							maxY = Math.max(maxY, cp1.y);
						}
						if(v.cp2){
							var cp2 = convertToMM(v.cp2);
							minX = Math.min(minX, cp2.x);
							maxX = Math.max(maxX, cp2.x);
							minY = Math.min(minY, cp2.y);
							maxY = Math.max(maxY, cp2.y);
						}
					}
				}
				
				// Centro nello Shape: (X, Y) in mm
				shapeCenter2D = {
					x: (minX + maxX) / 2,
					y: (minY + maxY) / 2
				};
				
				console.log("SPLINE DEBUG: Centro Shape 2D (mm):", shapeCenter2D);
				console.log("SPLINE DEBUG: Bounding box Shape 2D (mm):", {minX: minX, maxX: maxX, minY: minY, maxY: maxY});
				console.log("SPLINE DEBUG: Primo vertice originale (cm):", $scope.vertices[0]);
			}
			
			var extrudeSettings = {
				depth: Number($scope.params.extrudeLength),
				bevelEnabled: false
			};
			
			var geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
			
		// Per estrusione, ruota la geometria di -90 gradi attorno all'asse X per metterla orizzontale sul piano
		// (l'estrusione di default è verticale lungo Z)
		// Dopo la rotazione: X rimane X, Y dello Shape diventa Z, Z (altezza estrusione) diventa Y
		var rotationMatrix = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
		geometry.applyMatrix(rotationMatrix);
		
		// Trasforma il centro dello Shape nelle coordinate 3D dopo la rotazione
		if(!$scope.params.autoCenter && shapeCenter2D){
			// Il centro dello Shape è (x, y) in mm nel piano XY
			// Dopo rotazione di -90° attorno a X:
			// - X rimane X
			// - Y diventa Z (ma con segno negativo perché ruoto di -90°)
			// - Z (altezza) diventa Y, ma il centro in Z è a metà altezza (depth/2)
			var center3D = new THREE.Vector3(
				shapeCenter2D.x,                    // X rimane X
				$scope.params.extrudeLength / 2,    // Y è metà altezza (dopo rotazione, Z diventa Y)
				-shapeCenter2D.y                    // Z è -Y dello Shape (dopo rotazione, Y diventa Z ma invertito)
			);
			geometry.shapeCenter = center3D;
			console.log("SPLINE DEBUG: Centro 3D dopo rotazione (mm):", center3D);
			console.log("SPLINE DEBUG: Centro 3D dopo rotazione (cm):", center3D.clone().divideScalar(10));
		}
		
		return geometry;
	}

	// Ottiene un punto sul tracciato in base al parametro t (0-1)
	$scope.getPointOnPath = function(t){
		if($scope.vertices.length < 2) return null;
		
		var totalLength = $scope.getPathLength();
		var targetLength = t * totalLength;
		var currentLength = 0;
		
		for(var i = 0; i < $scope.vertices.length - 1; i++){
			var v1 = $scope.vertices[i];
			var v2 = $scope.vertices[i + 1];
			var segmentLength = $scope.getSegmentLength(v1, v2);
			
			if(currentLength + segmentLength >= targetLength){
				var localT = (targetLength - currentLength) / segmentLength;
				return $scope.getPointOnSegment(v1, v2, localT);
			}
			
			currentLength += segmentLength;
		}
		
		// Se il tracciato è chiuso, considera anche l'ultimo segmento
		if($scope.closedPath && $scope.vertices.length > 2){
			var last = $scope.vertices[$scope.vertices.length - 1];
			var first = $scope.vertices[0];
			var segmentLength = $scope.getSegmentLength(last, first);
			
			if(currentLength + segmentLength >= targetLength){
				var localT = (targetLength - currentLength) / segmentLength;
				return $scope.getPointOnSegment(last, first, localT);
			}
		}
		
		// Ritorna l'ultimo punto
		return {x: $scope.vertices[$scope.vertices.length - 1].x, y: $scope.vertices[$scope.vertices.length - 1].y};
	}

	// Calcola la lunghezza di un segmento
	$scope.getSegmentLength = function(v1, v2){
		if(v1.type === 'linear' && v2.type === 'linear'){
			return Math.sqrt(Math.pow(v2.x - v1.x, 2) + Math.pow(v2.y - v1.y, 2));
		}
		
		// Approssimazione per curve (semplificata)
		var steps = 10;
		var length = 0;
		var prev = {x: v1.x, y: v1.y};
		
		for(var i = 1; i <= steps; i++){
			var t = i / steps;
			var point = $scope.getPointOnSegment(v1, v2, t);
			length += Math.sqrt(Math.pow(point.x - prev.x, 2) + Math.pow(point.y - prev.y, 2));
			prev = point;
		}
		
		return length;
	}

	// Ottiene un punto su un segmento tra due vertici
	$scope.getPointOnSegment = function(v1, v2, t){
		if(v1.type === 'linear' && v2.type === 'linear'){
			return {
				x: v1.x + (v2.x - v1.x) * t,
				y: v1.y + (v2.y - v1.y) * t
			};
		}
		
		// Curva Bezier
		if(v1.type === 'bezier' && v2.type === 'bezier'){
			return $scope.bezierPoint(v1, v1.cp2, v2.cp1, v2, t);
		} else if(v1.type === 'bezier'){
			return $scope.quadraticBezierPoint(v1, v1.cp2, v2, t);
		} else if(v2.type === 'bezier'){
			return $scope.quadraticBezierPoint(v1, v2.cp1, v2, t);
		}
		
		return {x: v1.x + (v2.x - v1.x) * t, y: v1.y + (v2.y - v1.y) * t};
	}

	// Calcola un punto su una curva Bezier cubica
	$scope.bezierPoint = function(p0, p1, p2, p3, t){
		var u = 1 - t;
		var tt = t * t;
		var uu = u * u;
		var uuu = uu * u;
		var ttt = tt * t;
		
		return {
			x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
			y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
		};
	}

	// Calcola un punto su una curva Bezier quadratica
	$scope.quadraticBezierPoint = function(p0, p1, p2, t){
		var u = 1 - t;
		return {
			x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
			y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y
		};
	}

	// Calcola la lunghezza totale del tracciato
	$scope.getPathLength = function(){
		var length = 0;
		
		for(var i = 0; i < $scope.vertices.length - 1; i++){
			length += $scope.getSegmentLength($scope.vertices[i], $scope.vertices[i + 1]);
		}
		
		if($scope.closedPath && $scope.vertices.length > 2){
			length += $scope.getSegmentLength($scope.vertices[$scope.vertices.length - 1], $scope.vertices[0]);
		}
		
		return length;
	}

	// Preview 3D
	$scope.preview = function(){
		console.log("SPLINE DEBUG: preview() chiamato, vertices.length:", $scope.vertices.length, "closedPath:", $scope.closedPath);
		// Per tracciato chiuso servono almeno 3 vertici
		if($scope.closedPath && $scope.vertices.length < 3) {
			console.log("SPLINE DEBUG: troppo pochi vertici per tracciato chiuso");
			$scope.toInsertMesh = null;
			if(editSession) $scope.editError = "invalid";
			return;
		}
		// Per tracciato aperto servono almeno 2 vertici
		if(!$scope.closedPath && $scope.vertices.length < 2) {
			console.log("SPLINE DEBUG: troppo pochi vertici per tracciato aperto");
			$scope.toInsertMesh = null;
			if(editSession) $scope.editError = "invalid";
			return;
		}
		
		var geometry;
		try {
			geometry = $scope.createGeometryFromPath();
			if(editSession && geometry){
				if(!validSplineSolid(geometry)){
					geometry.dispose();
					geometry = null;
				}else{
					$scope.$parent.applySplineLocalFrame(geometry, editSession.recipe, editSession.transforms);
				}
			}
		} catch(error) {
			if(!editSession) throw error;
			if(geometry) geometry.dispose();
			geometry = null;
		}
		if(!geometry) {
			if(editSession) $scope.editError = "invalid";
			console.log("SPLINE DEBUG: createGeometryFromPath() ha restituito null");
			$scope.toInsertMesh = null;
			return;
		}
		console.log("SPLINE DEBUG: geometry creata con successo");
		$scope.editError = null;
		
		// Crea materiale
		var material = new THREE.MeshLambertMaterial({
			color: new THREE.Color("rgb(26, 188, 156)"),
			flatShading: true,
			side: THREE.FrontSide
		});
		
		// Crea mesh
		var mesh = new THREE.Mesh(geometry, material);
		
		// Calcola il bounding box per ottenere le dimensioni
		geometry.computeBoundingBox();
		
		$scope.previewOffset = [0, 0, 0];
		// Centra la geometria sull'origine solo se autoCenter è attivo
		if(!editSession && $scope.params.autoCenter && geometry.boundingBox){
			$scope.previewOffset = geometry.boundingBox.getCenter(new THREE.Vector3()).negate().toArray();
			geometry.center();
			geometry.computeBoundingBox();
		}
		// Se non centriamo, lo shapeCenter è già stato salvato dopo la rotazione ma prima del centramento
		
		$scope.toInsertMesh = mesh;
		console.log("SPLINE DEBUG: toInsertMesh impostato:", $scope.toInsertMesh !== null, "mesh:", mesh);
		console.log("SPLINE DEBUG: $scope.toInsertMesh valore:", $scope.toInsertMesh);
		console.log("SPLINE DEBUG: canInsert() restituisce:", $scope.canInsert());
		
		// Forza aggiornamento del binding
		$timeout(function(){
			if(!$scope.$$phase && !$scope.$root.$$phase){
				$scope.$apply();
				console.log("SPLINE DEBUG: $apply() chiamato");
			}
		}, 0);
		
		// Aggiorna preview 3D
		if(!$scope.preview3D && !$scope.previewScene){
			console.log("SPLINE DEBUG: preview non inizializzata, inizializzo preview");
			$scope.initPreview();
		}
		
		// Usa Preview3D se disponibile, altrimenti fallback
		if($scope.preview3D && typeof $scope.preview3D.addMesh === 'function') {
			console.log("SPLINE DEBUG: aggiornando preview 3D con Preview3D, mode:", $scope.params.mode);
			
			// Salva i riferimenti ai piani immagine prima di rimuovere le mesh
			var savedHorizontalPlane = $scope.horizontalImagePlane;
			var savedVerticalPlane = $scope.verticalImagePlane;
			
			// Rimuovi mesh precedenti (esclude i piani immagine di sfondo)
			$scope.preview3D.removeAllMeshes();
			
			// Verifica che i piani immagine siano ancora nella scena, altrimenti riaggiungili
			if(savedHorizontalPlane && $scope.previewScene) {
				var isInScene = false;
				for(var i = 0; i < $scope.previewScene.children.length; i++) {
					if($scope.previewScene.children[i] === savedHorizontalPlane) {
						isInScene = true;
						break;
					}
				}
				if(!isInScene) {
					$scope.previewScene.add(savedHorizontalPlane);
					$scope.horizontalImagePlane = savedHorizontalPlane;
				}
			}
			
			if(savedVerticalPlane && $scope.previewScene) {
				var isInScene = false;
				for(var i = 0; i < $scope.previewScene.children.length; i++) {
					if($scope.previewScene.children[i] === savedVerticalPlane) {
						isInScene = true;
						break;
					}
				}
				if(!isInScene) {
					$scope.previewScene.add(savedVerticalPlane);
					$scope.verticalImagePlane = savedVerticalPlane;
				}
			}
			
			// Calcola le dimensioni del mesh per posizionarlo correttamente sul piano
			mesh.geometry.computeBoundingBox();
			var meshSizes = mesh.geometry.boundingBox.max.clone().sub(mesh.geometry.boundingBox.min);
			
			// Posiziona la mesh sul piano
			if(editSession){
				mesh.matrix.copy(editSession.worldMatrix);
				mesh.matrixAutoUpdate = false;
			}else if($scope.params.autoCenter){
				// Se centrato: Y = metà altezza per appoggiarla sul piano
				mesh.position.set(0, meshSizes.y / 2, 0);
				console.log("SPLINE DEBUG: Mesh posizionata (centrato) a:", mesh.position);
			} else {
				// Se non centrato: la geometria mantiene la sua posizione originale rispetto all'origine
				// Non applichiamo offset X e Z perché la geometria è già nella posizione corretta
				// Aggiungiamo solo un offset Y per appoggiarla sul piano
				var minY = mesh.geometry.boundingBox.min.y;
				mesh.position.set(0, -minY, 0);
				console.log("SPLINE DEBUG: Mesh posizionata (non centrato) a:", mesh.position);
				console.log("SPLINE DEBUG: minY:", minY);
				console.log("SPLINE DEBUG: meshSizes.y:", meshSizes.y);
			}
			
			// Aggiungi nuova mesh alla preview
			$scope.preview3D.addMesh(mesh);
			
			// NON riposizionare la camera automaticamente (come in freehand)
			// La camera viene posizionata solo all'inizializzazione
			// L'utente può usare i controlli orbit per navigare
			
			console.log("SPLINE DEBUG: mesh aggiunta alla preview 3D");
		} else if($scope.previewScene){
			console.log("SPLINE DEBUG: aggiornando preview 3D (fallback), mode:", $scope.params.mode);
			
			// Rimuovi mesh precedente dalla preview
			var previewScene = $scope.previewScene;
			var previewMeshes = previewScene.children.filter(function(c){return c.type === 'Mesh';});
			previewMeshes.forEach(function(previewMesh){
				previewScene.remove(previewMesh);
				if(previewMesh.geometry) previewMesh.geometry.dispose();
				if(previewMesh.material) previewMesh.material.dispose();
			});
			
			// Clona la geometria per la preview (per evitare problemi di riferimento)
			var previewGeometry = geometry.clone();
			previewGeometry.computeBoundingBox();
			
			// Calcola le dimensioni del mesh per posizionarlo correttamente sul piano
			var meshSizes = previewGeometry.boundingBox.max.clone().sub(previewGeometry.boundingBox.min);
			
			// Aggiungi nuova mesh alla preview
			var previewMesh = new THREE.Mesh(previewGeometry, material.clone());
			// Posiziona la mesh sul piano
			if(editSession){
				mesh.matrix.copy(editSession.worldMatrix);
				mesh.matrixAutoUpdate = false;
			}else if($scope.params.autoCenter){
				// Se centrato: Y = metà altezza per appoggiarla sul piano
				previewMesh.position.set(0, meshSizes.y / 2, 0);
			} else {
				// Se non centrato: la geometria mantiene la sua posizione originale rispetto all'origine
				// Non applichiamo offset X e Z perché la geometria è già nella posizione corretta
				// Aggiungiamo solo un offset Y per appoggiarla sul piano
				var minY = previewGeometry.boundingBox.min.y;
				previewMesh.position.set(0, -minY, 0);
			}
			previewMesh.rotation.set(0, 0, 0);
			previewMesh.scale.set(1, 1, 1);
			previewScene.add(previewMesh);
			
			// NON riposizionare la camera automaticamente (come in freehand)
			// La camera viene posizionata solo all'inizializzazione
			// L'utente può usare i controlli orbit per navigare
			
			// Aggiungi luci se necessario
			if(previewScene.children.filter(function(c){return c.type === 'Light';}).length === 0){
				var light = new THREE.DirectionalLight(0xffffff, 0.8);
				light.position.set(200, 200, 200);
				previewScene.add(light);
				
				var ambient = new THREE.AmbientLight(0xffffff, 0.4);
				previewScene.add(ambient);
			}
			
			$scope.renderPreview();
		} else {
			console.log("SPLINE DEBUG: preview non disponibile!");
		}
	}

	// Inizializza preview 3D usando la libreria condivisa Preview3D
	$scope.initPreview = function(){
		console.log("SPLINE DEBUG: initPreview() chiamato");
		removeSceneReferenceObjects();
		$scope.previewSourceObjectName = $scope.meshToEdit && $scope.meshToEdit.name ? $scope.meshToEdit.name : null;
		
		// Se Preview3D è disponibile, usa quella
		if(typeof Preview3D !== 'undefined') {
			// Ottieni gridSize dal parent o usa default (identico a freehand)
			var gridSize = $scope.$parent.gridSize || {w: 250, h: 190};
			var gridStep = 1;
			// Ottieni font dal parent (identico a freehand)
			var font = null;
			if($scope.$parent && $scope.$parent.loadedFonts && $scope.$parent.loadedFonts["lato-regular"]) {
				font = $scope.$parent.loadedFonts["lato-regular"];
			}
			
			console.log("SPLINE DEBUG: inizializzo Preview3D con gridSize:", gridSize, "font:", font ? "presente" : "null");
			
			// Ottieni impostazioni del piano verticale dal parent
			var maxPlaneHeight = 200;
			var maxPlaneVisible = true;
			if($scope.$parent && $scope.$parent.modelerSettings){
				maxPlaneHeight = $scope.$parent.modelerSettings.maxPlaneHeight || 200;
				maxPlaneVisible = $scope.$parent.modelerSettings.maxPlaneVisible !== undefined ? $scope.$parent.modelerSettings.maxPlaneVisible : true;
			}
			
			$scope.preview3D = new Preview3D({
				containerSelector: '#spline-geometry-panel .preview-area .canvas',
				gridSize: gridSize,
				gridStep: gridStep,
				font: font,
				maxPlaneHeight: maxPlaneHeight,
				maxPlaneVisible: maxPlaneVisible
			});
			
			if($scope.preview3D.init()) {
				console.log("SPLINE DEBUG: Preview3D inizializzata con successo");
				// Salva riferimenti per compatibilità
				$scope.previewRenderer = $scope.preview3D.getRenderer();
				$scope.previewScene = $scope.preview3D.getScene();
				$scope.previewCamera = $scope.preview3D.getCamera();
				$scope.previewControls = $scope.preview3D.getControls();
				$scope.gridHelper = $scope.preview3D.getGridHelper();
				$scope.maxHeightPlane = $scope.preview3D.getMaxHeightPlane();
				
				// Inizializza stato visibilità background (visibile di default)
				$scope.backgroundVisible = true;
				
				// Applica immagini di sfondo alla preview 3D
				if(typeof window.applyBackgroundImagesToPreview === 'function') {
					// Crea uno scope temporaneo con i riferimenti necessari
					var previewScope = {
						scene: $scope.previewScene,
						render: function() { $scope.preview3D.render(); },
						$parent: $scope.$parent,
						$root: $scope.$root
					};
					window.applyBackgroundImagesToPreview(previewScope, $scope.gridHelper, $scope.maxHeightPlane, gridSize);
					// Salva i riferimenti ai piani immagine nello scope principale
					$scope.horizontalImagePlane = previewScope.horizontalImagePlane;
					$scope.verticalImagePlane = previewScope.verticalImagePlane;
				}
				
				// Funzione per nascondere le immagini di sfondo (quando il pulsante è premuto)
				$scope.hideBackground = function() {
					$scope.backgroundVisible = false;
					
					// Cerca sempre i piani immagine nella previewScene usando il nome
					// (i riferimenti potrebbero non essere aggiornati dopo removeAllMeshes)
					if($scope.previewScene) {
						$scope.previewScene.traverse(function(child) {
							if(child instanceof THREE.Mesh && child.name === "backgroundImagePlanePreview" && child.material) {
								// Identifica se è orizzontale o verticale in base alla rotazione/posizione
								if(Math.abs(child.rotation.x + Math.PI/2) < 0.1) {
									// Piano orizzontale (ruotato di -90°)
									$scope.horizontalImagePlane = child;
								} else if(Math.abs(child.rotation.y) > 0.1 || Math.abs(child.rotation.z) > 0.1) {
									// Piano verticale (ruotato diversamente)
									$scope.verticalImagePlane = child;
								} else if(!$scope.horizontalImagePlane) {
									// Fallback: se non abbiamo ancora trovato l'orizzontale, questo potrebbe essere quello
									$scope.horizontalImagePlane = child;
								} else {
									// Altrimenti è il verticale
									$scope.verticalImagePlane = child;
								}
							}
						});
					}
					
					if($scope.horizontalImagePlane && $scope.horizontalImagePlane.material) {
						$scope.horizontalImagePlane.material.opacity = 0;
					}
					
					if($scope.verticalImagePlane && $scope.verticalImagePlane.material) {
						$scope.verticalImagePlane.material.opacity = 0;
					}
					
					if($scope.preview3D) {
						$scope.preview3D.render();
					}
				};
				
				// Funzione per mostrare le immagini di sfondo (quando il pulsante è rilasciato)
				$scope.showBackground = function() {
					$scope.backgroundVisible = true;
					
					// Cerca sempre i piani immagine nella previewScene usando il nome
					// (i riferimenti potrebbero non essere aggiornati dopo removeAllMeshes)
					if($scope.previewScene) {
						$scope.previewScene.traverse(function(child) {
							if(child instanceof THREE.Mesh && child.name === "backgroundImagePlanePreview" && child.material) {
								// Identifica se è orizzontale o verticale in base alla rotazione/posizione
								if(Math.abs(child.rotation.x + Math.PI/2) < 0.1) {
									// Piano orizzontale (ruotato di -90°)
									$scope.horizontalImagePlane = child;
								} else if(Math.abs(child.rotation.y) > 0.1 || Math.abs(child.rotation.z) > 0.1) {
									// Piano verticale (ruotato diversamente)
									$scope.verticalImagePlane = child;
								} else if(!$scope.horizontalImagePlane) {
									// Fallback: se non abbiamo ancora trovato l'orizzontale, questo potrebbe essere quello
									$scope.horizontalImagePlane = child;
								} else {
									// Altrimenti è il verticale
									$scope.verticalImagePlane = child;
								}
							}
						});
					}
					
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
					
					if($scope.preview3D) {
						$scope.preview3D.render();
					}
				};

				// Funzione per nascondere l'oggetto (quando si tiene premuto)
				$scope.hideObject = function() {
					if($scope.toInsertMesh) {
						$scope.toInsertMesh.visible = false;
					}
					// Nascondi anche eventuali mesh preview nella scena
					if($scope.previewScene) {
						$scope.previewScene.traverse(function(child) {
							if(child instanceof THREE.Mesh && child.name && child.name.indexOf('preview') !== -1) {
								child.visible = false;
							}
						});
					}
					if($scope.preview3D) {
						$scope.preview3D.render();
					}
				};

				// Funzione per mostrare l'oggetto (quando il pulsante è rilasciato)
				$scope.showObject = function() {
					if($scope.toInsertMesh) {
						$scope.toInsertMesh.visible = true;
					}
					// Mostra anche eventuali mesh preview nella scena
					if($scope.previewScene) {
						$scope.previewScene.traverse(function(child) {
							if(child instanceof THREE.Mesh && child.name && child.name.indexOf('preview') !== -1) {
								child.visible = true;
							}
						});
					}
					if($scope.preview3D) {
						$scope.preview3D.render();
					}
				};
				
				// Listener per aggiornare le immagini di sfondo quando vengono applicate
				$scope.stopListeningForBackground = $scope.$on('backgroundImagesUpdated', function(event, data) {
					// Verifica che il tool sia completamente inizializzato prima di applicare le immagini
					if(typeof window.applyBackgroundImagesToPreview === 'function' && $scope.preview3D && $scope.gridHelper) {
						var previewScope = {
							scene: $scope.previewScene,
							render: function() { $scope.preview3D.render(); },
							$parent: $scope.$parent,
							$root: $scope.$root
						};
						window.applyBackgroundImagesToPreview(previewScope, $scope.gridHelper, $scope.maxHeightPlane, gridSize);
						$scope.horizontalImagePlane = previewScope.horizontalImagePlane;
						$scope.verticalImagePlane = previewScope.verticalImagePlane;
						// Ripristina la visibilità in base allo stato corrente
						if(!$scope.backgroundVisible) {
							$scope.toggleBackgroundVisibility();
						}
					}
				});
				
				// Listener per resize della finestra: aggiorna Preview3D quando il container cambia dimensione
				var resizePreview3D = function() {
					if($scope.preview3D && typeof $scope.preview3D.resizeCanvas === 'function') {
						$scope.preview3D.resizeCanvas();
					}
				};
				
				// Usa ResizeObserver se disponibile, altrimenti fallback a window resize
				if(typeof ResizeObserver !== 'undefined') {
					var previewResizeObserver = $scope.previewResizeObserver = new ResizeObserver(function(entries) {
						resizePreview3D();
					});
					var previewAreaElement = $("#spline-geometry-panel .preview-area").get(0);
					if(previewAreaElement) {
						previewResizeObserver.observe(previewAreaElement);
					}
				} else {
					// Fallback: ascolta resize del window
					$(window).on('resize.splinePreview3D', resizePreview3D);
				}
				
				return true;
			} else {
				console.warn("SPLINE DEBUG: Preview3D.init() fallito");
				return false;
			}
		} else {
			console.warn("SPLINE DEBUG: Preview3D non disponibile, fallback al sistema originale");
			// Fallback al sistema originale (codice precedente)
			var previewArea = $("#spline-geometry-panel .preview-area .canvas");
			if(previewArea.length === 0) return false;
			
			var width = previewArea.width() || 500;
			var height = previewArea.height() || 500;
			previewArea.empty();
			
			var renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
			renderer.setSize(width, height);
			renderer.setClearColor(0xffffff, 1);
			previewArea.append(renderer.domElement);
			
			var scene = new THREE.Scene();
			var camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 10000);
			camera.position.set(200, 200, 200);
			camera.lookAt(0, 0, 0);
			
			var controls = new THREE.OrbitControls(camera, renderer.domElement);
			controls.enableDamping = true;
			controls.dampingFactor = 0.05;
			controls.target.set(0, 0, 0);
			
			$scope.previewRenderer = renderer;
			$scope.previewScene = scene;
			$scope.previewCamera = camera;
			$scope.previewControls = controls;
			
			var renderPreview = function(){
				requestAnimationFrame(renderPreview);
				if(controls && camera && scene && renderer){
					controls.update();
					renderer.render(scene, camera);
				}
			};
			renderPreview();
			$scope.previewRenderLoop = renderPreview;
			
			return true;
		}
	}

	$scope.renderPreview = function(){
		if($scope.preview3D && typeof $scope.preview3D.render === 'function') {
			// Usa la libreria Preview3D
			$scope.preview3D.render();
		} else if($scope.previewRenderer && $scope.previewScene && $scope.previewCamera){
			// Fallback al sistema originale
			if($scope.previewControls){
				$scope.previewControls.update();
			}
			$scope.previewRenderer.render($scope.previewScene, $scope.previewCamera);
		}
	}

	// Event handlers per il disegno
	$('#spline-geometry-panel').on("mousedown touchstart", ".draw-shape-area .canvas", function(e){
		// Ignora pan mode (tasto destro = button 2) - gestito da WorkplaneCanvas2D
		if(e.button === 2){
			return; // Gestito dalla libreria per il pan
		}
		
		// Disegna solo con tasto sinistro (button 0) o touch
		if(e.button !== 0 && !(e.touches && e.touches[0])){
			return;
		}
		
		e.preventDefault();
		e.stopPropagation();
		
		var rect = $(this)[0].getBoundingClientRect();
		var x = (e.pageX || (e.touches && e.touches[0].pageX)) - rect.left;
		var y = (e.pageY || (e.touches && e.touches[0].pageY)) - rect.top;
		
		// Se la gomma è attiva, rimuovi il punto cliccato
		if($scope.eraserMode){
			// Prima controlla se si è cliccato su un vertice
			var vertexIndex = $scope.findNearestVertex(x, y, 15); // Tolleranza maggiore per la gomma
			if(vertexIndex >= 0){
				$scope.removeVertex(vertexIndex);
				return;
			}
			// Se il tracciato è chiuso, controlla se si è cliccato su una linea
			// Se è aperto, non cercare linee (non si possono cancellare)
			if($scope.closedPath){
				// Aumenta la soglia per rendere più facile cliccare sulle linee
				var lineIndex = $scope.findNearestLine(x, y, 20);
				console.log("SPLINE DEBUG ERASER: click su linea, lineIndex trovato:", lineIndex, "vertices.length:", $scope.vertices.length);
				if(lineIndex >= 0){
					console.log("SPLINE DEBUG ERASER: rimuovo linea con indice:", lineIndex);
					console.log("SPLINE DEBUG ERASER: linea corrisponde a:", 
						lineIndex === $scope.vertices.length - 1 ? 
							"chiusura (ultimo->primo)" : 
							"linea " + lineIndex + "->" + (lineIndex + 1));
					$scope.removeLine(lineIndex);
					return;
				} else {
					console.log("SPLINE DEBUG ERASER: nessuna linea trovata entro la soglia");
				}
			}
			// Se non c'è né un punto né una linea vicina, non fare nulla
			return;
		}
		
		// Se la modalità select è attiva, seleziona e prepara per drag
		if($scope.selectMode){
			// Prima cerca le maniglie (hanno priorità sui vertici)
			var nearestHandle = null;
			var nearestHandleVertexIndex = -1;
			var minHandleDist = Infinity;
			
			for(var i = 0; i < $scope.vertices.length; i++){
				var v = $scope.vertices[i];
				if(v.type === 'bezier'){
					var handle = $scope.findNearestHandle(x, y, i, 12); // Tolleranza maggiore per le maniglie
					if(handle){
						// Calcola la distanza dalla maniglia
						var worldPoint;
						if($scope.canvas2D && typeof $scope.screenToWorld === 'function') {
							worldPoint = $scope.screenToWorld(x, y);
						} else if($scope.drawCanvas) {
							var canvasWidth = $scope.drawCanvas.width;
							var canvasHeight = $scope.drawCanvas.height;
							worldPoint = {
								x: (x - canvasWidth/2) / 10,
								y: (y - canvasHeight/2) / 10
							};
						} else {
							worldPoint = {x: x, y: y};
						}
						
						var handlePos = handle === 'cp1' ? v.cp1 : v.cp2;
						var dist = Math.sqrt(Math.pow(handlePos.x - worldPoint.x, 2) + Math.pow(handlePos.y - worldPoint.y, 2));
						if(dist < minHandleDist){
							minHandleDist = dist;
							nearestHandle = handle;
							nearestHandleVertexIndex = i;
						}
					}
				}
			}
			
			// Se si è trovata una maniglia, usala
			if(nearestHandle){
				$scope.selectedVertexIndex = nearestHandleVertexIndex;
				$scope.selectedHandle = nearestHandle;
				$scope.dragging = true;
				// Salva la posizione iniziale della maniglia (non del click) per calcolare correttamente il delta
				var v = $scope.vertices[nearestHandleVertexIndex];
				if(nearestHandle === 'cp1'){
					$scope.dragStartPos = {x: v.cp1.x, y: v.cp1.y};
				} else if(nearestHandle === 'cp2'){
					$scope.dragStartPos = {x: v.cp2.x, y: v.cp2.y};
				}
				// Ridisegna per evidenziare la selezione
				if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
					$scope.canvas2D.redraw();
				} else {
					$scope.redraw();
				}
				return;
			}
			
			// Se non si è trovata una maniglia, cerca il vertice
			var vertexIndex = $scope.findNearestVertex(x, y, 15); // Tolleranza maggiore per la selezione
			if(vertexIndex >= 0){
				// Seleziona il vertice e prepara per drag
				$scope.selectedVertexIndex = vertexIndex;
				$scope.selectedHandle = null;
				$scope.dragging = true;
				// Salva la posizione iniziale in coordinate mondo per calcolare correttamente il delta
				if($scope.canvas2D && typeof $scope.screenToWorld === 'function') {
					$scope.dragStartPos = $scope.screenToWorld(x, y);
				} else if($scope.drawCanvas) {
					var canvasWidth = $scope.drawCanvas.width;
					var canvasHeight = $scope.drawCanvas.height;
					$scope.dragStartPos = {
						x: (x - canvasWidth/2) / 10,
						y: (y - canvasHeight/2) / 10
					};
				} else {
					$scope.dragStartPos = {x: x, y: y};
				}
				// Ridisegna per evidenziare la selezione
				if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
					$scope.canvas2D.redraw();
				} else {
					$scope.redraw();
				}
				return;
			}
			
			// Se non c'è un punto vicino, deseleziona
			$scope.selectedVertexIndex = -1;
			$scope.selectedHandle = null;
			if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
				$scope.canvas2D.redraw();
			} else {
				$scope.redraw();
			}
			return;
		}
		
		// Se il pennino non è attivo, non aggiungere punti
		if(!$scope.drawMode){
			return;
		}
		
		// Verifica se è un click su un vertice esistente
		var vertexIndex = $scope.findNearestVertex(x, y, 10);
		var handle = null;
		
		if(vertexIndex >= 0){
			// Click su un vertice esistente
			handle = $scope.findNearestHandle(x, y, vertexIndex, 8);
			
			if(handle){
				// Click su una maniglia
				$scope.selectedVertexIndex = vertexIndex;
				$scope.selectedHandle = handle;
				$scope.dragging = true;
				// Salva la posizione iniziale in coordinate mondo per calcolare correttamente il delta
				if($scope.canvas2D && typeof $scope.screenToWorld === 'function') {
					$scope.dragStartPos = $scope.screenToWorld(x, y);
				} else if($scope.drawCanvas) {
					var canvasWidth = $scope.drawCanvas.width;
					var canvasHeight = $scope.drawCanvas.height;
					$scope.dragStartPos = {
						x: (x - canvasWidth/2) / 10,
						y: (y - canvasHeight/2) / 10 // Non invertire Y (inversione solo nella conversione 3D)
					};
				} else {
					$scope.dragStartPos = {x: x, y: y};
				}
			} else if($scope.vertices.length >= 3 && vertexIndex === 0 && $scope.isClickOnFirstVertex(x, y, 10)){
				// Click sul primo vertice per chiudere/aprire il tracciato
				$scope.closedPath = !$scope.closedPath;
				if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
					$scope.canvas2D.redraw();
				} else {
					$scope.redraw();
				}
				// Forza l'aggiornamento dell'anteprima dopo la chiusura
				$timeout(function(){
					$scope.preview();
					$scope.$apply();
				}, 10);
			} else {
				// Click sul vertice stesso - seleziona per spostare
				$scope.selectedVertexIndex = vertexIndex;
				$scope.selectedHandle = null;
				$scope.dragging = true;
				// Salva la posizione iniziale in coordinate mondo per calcolare correttamente il delta
				if($scope.canvas2D && typeof $scope.screenToWorld === 'function') {
					$scope.dragStartPos = $scope.screenToWorld(x, y);
				} else if($scope.drawCanvas) {
					var canvasWidth = $scope.drawCanvas.width;
					var canvasHeight = $scope.drawCanvas.height;
					$scope.dragStartPos = {
						x: (x - canvasWidth/2) / 10,
						y: (y - canvasHeight/2) / 10 // Non invertire Y (inversione solo nella conversione 3D)
					};
				} else {
					$scope.dragStartPos = {x: x, y: y};
				}
			}
		} else {
			// Click su spazio vuoto - verifica snap al primo vertice
			if($scope.vertices.length >= 3){
				var snapped = $scope.snapToFirstVertex(x, y, 20);
				
				// Se siamo stati snappati al primo vertice, chiudi il tracciato
				if(snapped.x === $scope.vertices[0].x && snapped.y === $scope.vertices[0].y){
					// Snap al primo vertice - chiudi il tracciato
					$scope.closedPath = true;
					$scope.redraw();
					// Forza l'aggiornamento dell'anteprima dopo la chiusura
					$timeout(function(){
						$scope.preview();
						$scope.$apply();
					}, 10);
				} else {
					// Aggiungi nuovo vertice (con snap se applicabile)
					// snapped è già in coordinate mondo
					$scope.addVertex(snapped.x, snapped.y, false, true);
					$scope.selectedVertexIndex = $scope.vertices.length - 1;
				}
			} else {
				// Non ci sono abbastanza vertici per lo snap - aggiungi semplicemente un nuovo vertice
				// x, y sono in pixel, addVertex li convertirà
				$scope.addVertex(x, y, false, false);
				$scope.selectedVertexIndex = $scope.vertices.length - 1;
			}
		}
		
		if(!$scope.closedPath || vertexIndex >= 0){
			$scope.$apply();
		}
	});

	$('#spline-geometry-panel').on("mousemove touchmove", ".draw-shape-area .canvas", function(e){
		// Se si sta facendo pan (gestito dalla libreria), non disegnare
		if($scope.canvas2D && $scope.canvas2D.getViewport && $scope.canvas2D.getViewport().panning){
			return;
		}
		
		var rect = $(this)[0].getBoundingClientRect();
		var x = (e.pageX || (e.touches && e.touches[0].pageX)) - rect.left;
		var y = (e.pageY || (e.touches && e.touches[0].pageY)) - rect.top;
		
			if($scope.dragging){
				e.preventDefault();
				e.stopPropagation();
				
				if($scope.selectedVertexIndex >= 0 && $scope.selectedVertexIndex < $scope.vertices.length){
					var v = $scope.vertices[$scope.selectedVertexIndex];
					
					// Converti coordinate pixel in mondo
					var worldPoint;
					if($scope.canvas2D && typeof $scope.screenToWorld === 'function') {
						worldPoint = $scope.screenToWorld(x, y);
					} else if($scope.drawCanvas) {
						var canvasWidth = $scope.drawCanvas.width;
						var canvasHeight = $scope.drawCanvas.height;
						worldPoint = {
							x: (x - canvasWidth/2) / 10,
							y: (y - canvasHeight/2) / 10 // Non invertire Y (inversione solo nella conversione 3D)
						};
					} else {
						worldPoint = {x: x, y: y};
					}
					
					if($scope.selectedHandle === 'cp1'){
						// Per le maniglie, imposta direttamente la nuova posizione basata sul movimento del mouse
						// dragStartPos contiene la posizione iniziale della maniglia (salvata al click)
						var dx = worldPoint.x - $scope.dragStartPos.x;
						var dy = worldPoint.y - $scope.dragStartPos.y;
						// Applica il delta alla posizione iniziale della maniglia
						v.cp1.x = $scope.dragStartPos.x + dx;
						v.cp1.y = $scope.dragStartPos.y + dy;
					} else if($scope.selectedHandle === 'cp2'){
						// Per le maniglie, imposta direttamente la nuova posizione basata sul movimento del mouse
						// dragStartPos contiene la posizione iniziale della maniglia (salvata al click)
						var dx = worldPoint.x - $scope.dragStartPos.x;
						var dy = worldPoint.y - $scope.dragStartPos.y;
						// Applica il delta alla posizione iniziale della maniglia
						v.cp2.x = $scope.dragStartPos.x + dx;
						v.cp2.y = $scope.dragStartPos.y + dy;
					} else {
						// Sposta il vertice e le sue maniglie usando il delta dalla posizione iniziale
						// dragStartPos è già in coordinate mondo
						var dx = worldPoint.x - $scope.dragStartPos.x;
						var dy = worldPoint.y - $scope.dragStartPos.y;
						
						// Applica il delta al vertice
						v.x += dx;
						v.y += dy;
						v.cp1.x += dx;
						v.cp1.y += dy;
						v.cp2.x += dx;
						v.cp2.y += dy;
						
						// Aggiorna dragStartPos per il prossimo movimento
						$scope.dragStartPos = worldPoint;
					}
				
				if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
					$scope.canvas2D.redraw();
				} else {
					$scope.redraw();
				}
				$scope.preview();
			}
		} else {
			// Se eraserMode è attivo, mostra hover sui vertici
			if($scope.eraserMode){
				// Controlla prima i vertici (hanno priorità)
				var vertexIndex = $scope.findNearestVertex(x, y, 15);
				var lineIndex = -1;
				
				if(vertexIndex >= 0){
					// Se c'è un vertice vicino, usa quello e ignora le linee
					if(vertexIndex !== $scope.hoveredVertexIndex){
						$scope.hoveredVertexIndex = vertexIndex;
						$scope.hoveredLineIndex = -1; // Rimuovi hover linea
						// Ridisegna per mostrare l'hover
						if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
							$scope.canvas2D.redraw();
						} else {
							$scope.redraw();
						}
					}
				} else {
					// Se non c'è un vertice vicino, controlla le linee SOLO se il tracciato è chiuso
					if($scope.closedPath){
						lineIndex = $scope.findNearestLine(x, y, 15);
						if(lineIndex >= 0){
							// C'è una linea vicina
							if(lineIndex !== $scope.hoveredLineIndex){
								$scope.hoveredLineIndex = lineIndex;
								$scope.hoveredVertexIndex = -1; // Rimuovi hover vertice
								// Ridisegna per mostrare l'hover
								if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
									$scope.canvas2D.redraw();
								} else {
									$scope.redraw();
								}
							}
						} else {
							// Nessuna linea vicina, rimuovi hover linea
							if($scope.hoveredLineIndex >= 0){
								$scope.hoveredLineIndex = -1;
								if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
									$scope.canvas2D.redraw();
								} else {
									$scope.redraw();
								}
							}
						}
					} else {
						// Tracciato aperto: rimuovi hover linea se presente
						if($scope.hoveredLineIndex >= 0){
							$scope.hoveredLineIndex = -1;
							if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
								$scope.canvas2D.redraw();
							} else {
								$scope.redraw();
							}
						}
					}
					
					// Se non c'è né vertice né linea, rimuovi tutti gli hover
					if(vertexIndex < 0 && lineIndex < 0){
						if($scope.hoveredVertexIndex >= 0 || $scope.hoveredLineIndex >= 0){
							$scope.hoveredVertexIndex = -1;
							$scope.hoveredLineIndex = -1;
							if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
								$scope.canvas2D.redraw();
							} else {
								$scope.redraw();
							}
						}
					}
				}
			} else {
				// Se eraserMode non è attivo, rimuovi hover
				if($scope.hoveredVertexIndex >= 0 || $scope.hoveredLineIndex >= 0){
					$scope.hoveredVertexIndex = -1;
					$scope.hoveredLineIndex = -1;
					if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
						$scope.canvas2D.redraw();
					} else {
						$scope.redraw();
					}
				}
			}
			
			// Mostra snap visivo quando si è vicini al primo vertice (solo se non si sta trascinando)
			if($scope.vertices.length >= 3 && !$scope.closedPath && $scope.vertices[0]){
				var snapped = $scope.snapToFirstVertex(x, y, 20);
				if(snapped && snapped.x === $scope.vertices[0].x && snapped.y === $scope.vertices[0].y){
					// Cursore nella zona di snap - ridisegna per mostrare evidenziazione
					$scope.redraw();
				}
			}
		}
	});

	$('#spline-geometry-panel').on("mouseup touchend", ".draw-shape-area .canvas", function(e){
		// Ignora pan mode (tasto destro = button 2) - gestito da WorkplaneCanvas2D
		if(e.button === 2){
			return; // Gestito dalla libreria per il pan
		}
		
		$scope.dragging = false;
		$scope.selectedHandle = null;
		$scope.$apply();
	});

	// Doppio click per convertire in curva
	$('#spline-geometry-panel').on("dblclick", ".draw-shape-area .canvas", function(e){
		var rect = $(this)[0].getBoundingClientRect();
		var x = e.pageX - rect.left;
		var y = e.pageY - rect.top;
		
		var vertexIndex = $scope.findNearestVertex(x, y, 10);
		if(vertexIndex >= 0){
			var v = $scope.vertices[vertexIndex];
			if(v.type === 'linear'){
				$scope.convertToCurve(vertexIndex);
			} else {
				$scope.convertToLinear(vertexIndex);
			}
			$scope.$apply();
		}
	});

	// Cancella tutto
	$scope.trash = function(){
		if(confirm(ScholastiCADI18n.t("geometryEditors.spline.deleteAllConfirm"))){
			$scope.vertices = [];
			$scope.closedPath = false;
			$scope.selectedVertexIndex = -1;
			$scope.selectedHandle = null;
			$scope.hoveredVertexIndex = -1;
			$scope.hoveredLineIndex = -1;
			// Riattiva il pennino quando si cancella tutto
			$scope.drawMode = true;
			$scope.selectMode = false;
			$scope.eraserMode = false;
			if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
				$scope.canvas2D.redraw();
			} else {
				$scope.redraw();
			}
			$scope.preview();
			
			// Aggiorna binding per abilitare/disabilitare pulsanti
			$timeout(function(){
				$rootScope.$broadcast("$$rebind::splineBurp");
			}, 0);
		}
	}

	// Rimuovi un vertice specifico (usato dalla gomma)
	$scope.removeVertex = function(index){
		if(index >= 0 && index < $scope.vertices.length){
			$scope.vertices.splice(index, 1);
			
			// Se il tracciato era chiuso e rimangono meno di 3 vertici, aprilo
			if($scope.closedPath && $scope.vertices.length < 3){
				$scope.closedPath = false;
			}
			
			// Reset selezione se necessario
			if($scope.selectedVertexIndex >= $scope.vertices.length || $scope.selectedVertexIndex === index){
				$scope.selectedVertexIndex = -1;
				$scope.selectedHandle = null;
			} else if($scope.selectedVertexIndex > index){
				// Se il vertice rimosso era prima di quello selezionato, decrementa l'indice
				$scope.selectedVertexIndex--;
			}
			
			if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
				$scope.canvas2D.redraw();
			} else {
				$scope.redraw();
			}
			$scope.preview();
			
			// Aggiorna binding per abilitare/disabilitare pulsanti
			$timeout(function(){
				$rootScope.$broadcast("$$rebind::splineBurp");
			}, 0);
		}
	}
	
	// Attiva modalità pennino
	$scope.toggleDrawMode = function(){
		$scope.drawMode = true;
		$scope.selectMode = false; // Disattiva select quando si attiva pennino
		$scope.eraserMode = false; // Disattiva gomma quando si attiva pennino
		$scope.selectedVertexIndex = -1; // Deseleziona quando si cambia modalità
		// Aggiorna binding per evidenziare il pulsante
		$timeout(function(){
			$rootScope.$broadcast("$$rebind::splineBurp");
			if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
				$scope.canvas2D.redraw();
			} else {
				$scope.redraw();
			}
		}, 0);
	}
	
	// Attiva/disattiva modalità select
	$scope.toggleSelectMode = function(){
		$scope.selectMode = !$scope.selectMode;
		if($scope.selectMode){
			$scope.drawMode = false; // Disattiva pennino quando si attiva select
			$scope.eraserMode = false; // Disattiva gomma quando si attiva select
		} else {
			$scope.drawMode = true; // Riattiva pennino quando si disattiva select
			$scope.selectedVertexIndex = -1; // Deseleziona quando si disattiva select
			$scope.selectedHandle = null;
		}
		// Aggiorna binding per evidenziare il pulsante
		$timeout(function(){
			$rootScope.$broadcast("$$rebind::splineBurp");
			if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
				$scope.canvas2D.redraw();
			} else {
				$scope.redraw();
			}
		}, 0);
	}
	
	// Attiva/disattiva modalità gomma
	$scope.toggleEraserMode = function(){
		$scope.eraserMode = !$scope.eraserMode;
		if($scope.eraserMode){
			$scope.drawMode = false; // Disattiva pennino quando si attiva gomma
			$scope.selectMode = false; // Disattiva select quando si attiva gomma
			$scope.selectedVertexIndex = -1; // Deseleziona quando si attiva gomma
		} else {
			$scope.drawMode = true; // Riattiva pennino quando si disattiva gomma
			$scope.hoveredVertexIndex = -1; // Rimuovi hover quando si disattiva gomma
			$scope.hoveredLineIndex = -1; // Rimuovi hover linea quando si disattiva gomma
		}
		// Aggiorna binding per evidenziare il pulsante
		$timeout(function(){
			$rootScope.$broadcast("$$rebind::splineBurp");
			if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
				$scope.canvas2D.redraw();
			} else {
				$scope.redraw();
			}
		}, 0);
	}

	// Rimuove una linea (apre il tracciato in quel punto)
	// lineIndex è l'indice del primo vertice della linea (i, i+1) o vertices.length-1 per la linea di chiusura
	// Questa funzione funziona SOLO quando il tracciato è chiuso
	$scope.removeLine = function(lineIndex){
		console.log("SPLINE DEBUG removeLine: chiamata con lineIndex:", lineIndex, "closedPath:", $scope.closedPath, "vertices.length:", $scope.vertices.length);
		
		if($scope.vertices.length < 2 || !$scope.closedPath) {
			console.log("SPLINE DEBUG removeLine: uscita prematura - vertices.length:", $scope.vertices.length, "closedPath:", $scope.closedPath);
			return;
		}
		
		// Se lineIndex è la linea di chiusura (ultimo vertice), apriamo semplicemente il tracciato
		if(lineIndex === $scope.vertices.length - 1){
			console.log("SPLINE DEBUG removeLine: rimuovo linea di chiusura (ultimo->primo)");
			$scope.closedPath = false;
		} else {
			// Se lineIndex è una linea interna, dividiamo il tracciato in due parti separate
			// Ad esempio, se abbiamo [0,1,2,3] e clicchiamo sulla linea 1->2 (indice 1),
			// dividiamo in [0,1] e [2,3], ma manteniamo solo la prima parte [0,1,2,3...lineIndex+1]
			// Riordiniamo i vertici in modo che la linea cliccata diventi la fine del tracciato aperto
			// Prendiamo i vertici da lineIndex+1 alla fine, poi da 0 a lineIndex
			// Così quando apriamo il tracciato, la linea cliccata non viene più disegnata
			console.log("SPLINE DEBUG removeLine: riordino vertici per rimuovere linea interna", lineIndex, "->", lineIndex + 1);
			
			// Crea un nuovo array con i vertici riordinati
			// Prendi i vertici da lineIndex+1 alla fine, poi da 0 a lineIndex
			var reorderedVertices = [];
			for(var i = lineIndex + 1; i < $scope.vertices.length; i++){
				reorderedVertices.push($scope.vertices[i]);
			}
			for(var i = 0; i <= lineIndex; i++){
				reorderedVertices.push($scope.vertices[i]);
			}
			
			console.log("SPLINE DEBUG removeLine: vertici riordinati da", $scope.vertices.length, "a", reorderedVertices.length);
			$scope.vertices = reorderedVertices;
			
			// Ora apriamo il tracciato
			// La linea che era tra lineIndex e lineIndex+1 ora è tra l'ultimo e il primo vertice
			// e viene rimossa quando il tracciato viene aperto
			$scope.closedPath = false;
		}
		
		// Reset hover
		$scope.hoveredLineIndex = -1;
		$scope.hoveredVertexIndex = -1;
		
		if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
			$scope.canvas2D.redraw();
		} else {
			$scope.redraw();
		}
		$scope.preview();
		
		// Aggiorna binding per abilitare/disabilitare pulsanti
		$timeout(function(){
			$rootScope.$broadcast("$$rebind::splineBurp");
		}, 0);
	}

	// Cancella ultimo vertice (undo/indietro)
	$scope.erase = function(){
		if($scope.vertices.length > 0){
			// Se il tracciato è chiuso, il primo undo apre solo il tracciato (senza rimuovere punti)
			if($scope.closedPath){
				$scope.closedPath = false;
			} else {
				// Se il tracciato è già aperto, rimuovi l'ultimo vertice
				$scope.vertices.pop();
				
				// Reset selezione se necessario
				if($scope.selectedVertexIndex >= $scope.vertices.length){
					$scope.selectedVertexIndex = -1;
					$scope.selectedHandle = null;
				}
			}
			
			if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
				$scope.canvas2D.redraw();
			} else {
				$scope.redraw();
			}
			$scope.preview();
			
			// Aggiorna binding per abilitare/disabilitare pulsanti
			$timeout(function(){
				$rootScope.$broadcast("$$rebind::splineBurp");
			}, 0);
		}
	}

	// A closed, non-degenerate triangulation is required even for an open 2D path.
	function validSplineSolid(geometry){
		var edges = new Map();
		var first = geometry.vertices[0];
		var volume = 0;
		if(!first || !geometry.faces.length) return false;
		for(var i = 0; i < geometry.faces.length; i++){
			var face = geometry.faces[i];
			var indices = [face.a, face.b, face.c];
			var a = geometry.vertices[face.a].clone().sub(first);
			var b = geometry.vertices[face.b].clone().sub(first);
			var c = geometry.vertices[face.c].clone().sub(first);
			// Three.js can tessellate a straight portion of a Bézier into collinear
			// cap triangles. Validate the whole extrusion by volume and connectivity.
			volume += a.dot(b.cross(c));
			for(var j = 0; j < 3; j++){
				var start = indices[j];
				var end = indices[(j + 1) % 3];
				var edge = Math.min(start, end) + ":" + Math.max(start, end);
				edges.set(edge, (edges.get(edge) || 0) + 1);
			}
		}
		return Number.isFinite(volume) && Math.abs(volume) > 1e-8 &&
			Array.from(edges.values()).every(function(count){ return count === 2; });
	}

	function sameSplinePoints(points, original){
		function samePosition(a, b){
			return Math.abs(a.x - b.x) <= 1e-10 && Math.abs(a.y - b.y) <= 1e-10;
		}
		return points.length === original.length && points.every(function(point, index){
			var previous = original[index];
			return point.type === previous.type && samePosition(point, previous) &&
				samePosition(point.cp1, previous.cp1) && samePosition(point.cp2, previous.cp2);
		});
	}

	function confirmSplineEdit(){
		var main = $scope.$parent;
		var session = editSession;
		var mesh = $scope.meshToEdit;
		if(main.history !== session.history || mesh.geometry !== session.geometry || !main.matchesSplineSource(mesh)){
			$scope.editError = "unavailable";
			return;
		}
		if(sameSplinePoints($scope.vertices, session.vertices) &&
			$scope.closedPath === session.closedPath && Number($scope.params.extrudeLength) === session.recipe.depth){
			$scope.cancel();
			return;
		}
		$scope.preview();
		if(!$scope.toInsertMesh){
			$scope.editError = "invalid";
			return;
		}
		var geometry = $scope.toInsertMesh.geometry.clone();
		geometry.type = session.geometry.type;
		geometry.name = session.geometry.name;
		if(session.geometry.shapeCenter) geometry.shapeCenter = $scope.toInsertMesh.geometry.shapeCenter;
		if(geometry.type === "ExtrudeGeometry") geometry.parameters = $scope.toInsertMesh.geometry.parameters;
		$scope.storeSplineSource(geometry, session.recipe.offset, $scope.params.extrudeLength);
		try {
			main.replaceDrawingGeometry(mesh, geometry);
		} catch(error) {
			geometry.dispose();
			$scope.editError = "failed";
			return;
		}
		$rootScope.$broadcast("splineSourceChanged", mesh);
		$rootScope.$broadcast("computeSVGSlice");
		$scope.cancel();
	}

	// Annulla
	$scope.cancel = function(){
		var session = editSession;
		editSession = null;
		$scope.editError = null;
		if($scope.previewResizeObserver) $scope.previewResizeObserver.disconnect();
		if($scope.canvasResizeObserver) $scope.canvasResizeObserver.disconnect();
		if($scope.stopListeningForBackground) $scope.stopListeningForBackground();
		$(window).off('resize.spline resize.splinePreview3D');
		removeSceneReferenceObjects();
		// Rimuovi preview mesh se esiste
		if($scope.previewScene){
			var previewMeshes = $scope.previewScene.children.filter(function(c){return c.type === 'Mesh';});
			previewMeshes.forEach(function(previewMesh){
				$scope.previewScene.remove(previewMesh);
				if(previewMesh.geometry) previewMesh.geometry.dispose();
				if(previewMesh.material) previewMesh.material.dispose();
			});
		}
		
		// Dispone Preview3D per liberare il renderer WebGL
		if($scope.preview3D && typeof $scope.preview3D.dispose === 'function') {
			$scope.preview3D.dispose();
			$scope.preview3D = null;
			$scope.previewRenderer = null;
			$scope.previewScene = null;
			$scope.previewCamera = null;
			$scope.previewControls = null;
			$scope.gridHelper = null;
			$scope.maxHeightPlane = null;
			$scope.horizontalImagePlane = null;
			$scope.verticalImagePlane = null;
		}
		
		// Ferma l'animazione
		$scope.stopAnimation();
		
		$scope.vertices = [];
		$scope.closedPath = false;
		$scope.selectedVertexIndex = -1;
		$scope.toInsertMesh = null;
		$scope.meshToEdit = null;
		$scope.previewSourceObjectName = null;
		$scope.sceneReferenceObjects = [];
		$scope.sceneReferenceHold = false;
		
		$("#spline-geometry-panel").removeClass("on animated2 fadeInDown");
		var mainScope = angular.element(document.getElementById('main')).scope();
		mainScope.showSplinePanelFlag = false;
		$rootScope.$broadcast("$$rebind::mainBurp");
		$rootScope.$broadcast("$$rebind::splineBurp");
		mainScope.disableRender = session ? session.disableRender : false;
		if(session) angular.extend($scope.params, session.previousParams);
		if(!session || session.wasAnimating) mainScope.startAnimation();
		else mainScope.render();
		
		if(mainScope.orbit && (!session || session.orbitEnabled)){
			mainScope.orbit.enable();
		}
	}

	// Version 1 uses the workplane profile, bevel-free extrusion in mm and the
	// original local offset before any scene transformations.
	$scope.storeSplineSource = function(geometry, offset, depth){
		geometry.splineVertices = angular.copy($scope.vertices);
		geometry.splineClosedPath = $scope.closedPath;
		geometry.splineRecipe = {
			version: 1,
			coordinates: "workplane-cm-xz",
			depth: Number(depth === undefined ? geometry.parameters.options.depth : depth),
			offset: offset.slice()
		};
	};

	// OK - inserisci nella scena
	$scope.ok = function(){
		if(editSession) return confirmSplineEdit();
		if(!$scope.toInsertMesh) return;
		
		var mainScope = angular.element(document.getElementById('main')).scope();
		
		// Prepara la mesh per l'inserimento
		$scope.toInsertMesh.name = "";
		$scope.toInsertMesh.originalHex = new THREE.Color("rgb(26, 188, 156)");
		$scope.toInsertMesh.castShadow = true;
		$scope.toInsertMesh.receiveShadow = false;
		
		$scope.storeSplineSource($scope.toInsertMesh.geometry, $scope.previewOffset);

		// Calcola dimensioni e posiziona sul piano
		$scope.toInsertMesh.geometry.computeBoundingBox();
		var meshSizes = $scope.toInsertMesh.geometry.boundingBox.max.clone().sub($scope.toInsertMesh.geometry.boundingBox.min);
		
		// Posiziona la mesh sul piano
		if($scope.params.autoCenter){
			// Se centrato: Y = metà altezza per appoggiarla sul piano
			$scope.toInsertMesh.position.x = 0;
			$scope.toInsertMesh.position.y = meshSizes.y / 2;
			$scope.toInsertMesh.position.z = 0;
		} else {
			// Se non centrato: la geometria mantiene la sua posizione originale rispetto all'origine
			// Non applichiamo offset X e Z perché la geometria è già nella posizione corretta
			// Aggiungiamo solo un offset Y per appoggiarla sul piano
			var minY = $scope.toInsertMesh.geometry.boundingBox.min.y;
			$scope.toInsertMesh.position.x = 0;
			$scope.toInsertMesh.position.y = -minY;
			$scope.toInsertMesh.position.z = 0;
			console.log("SPLINE DEBUG: OK - Mesh inserita (non centrato) a:", $scope.toInsertMesh.position);
			console.log("SPLINE DEBUG: OK - minY:", minY);
		}
		
		// Inserisci nuova mesh
		// Pulisci selezione e transformer
		mainScope.selectionGroup.flush();
		mainScope.transformer.detach();

		// Prepara la mesh per l'inserimento
		$scope.toInsertMesh.rotation.set(0, 0, 0);
		$scope.toInsertMesh.scale.set(1, 1, 1);
		$scope.toInsertMesh.updateMatrix();

		// Usa addObject come gli altri strumenti
		mainScope.newMesh = mainScope.addObject($scope.toInsertMesh, $scope.toInsertMesh.rawTransform);
		mainScope.selectedObjects = [];

		mainScope.initHistory();

		$rootScope.$broadcast("computeSVGSlice");
		$scope.cancel();
	}

	// Zoom e home per preview
	$scope.goHome = function(){
		if($scope.preview3D && typeof $scope.preview3D.resetCamera === 'function') {
			$scope.preview3D.resetCamera();
		} else if($scope.previewControls){
			$scope.previewControls.reset();
		}
	}

	$scope.zoomGrid = function(direction){
		// Verifica che siamo effettivamente nel contesto spline
		// (il pannello spline deve essere visibile)
		var splinePanel = document.getElementById('spline-geometry-panel');
		if(!splinePanel || !splinePanel.classList.contains('on')) {
			// Non siamo in spline, non fare nulla (la funzione principale gestirà)
			return;
		}
		
		if($scope.preview3D && typeof $scope.preview3D.zoom === 'function') {
			$scope.preview3D.zoom(direction);
		} else if($scope.previewCamera){
			if(direction === '+'){
				$scope.previewCamera.position.multiplyScalar(0.9);
			} else {
				$scope.previewCamera.position.multiplyScalar(1.1);
			}
			$scope.previewCamera.updateProjectionMatrix();
			$scope.renderPreview();
		}
	}
	
	// Funzione per zoom del canvas 2D (viewport)
	$scope.zoomCanvas2D = function(dir){
		// Se la libreria è disponibile, usa quella
		if($scope.canvas2D && typeof $scope.canvas2D.zoom === 'function') {
			$scope.canvas2D.zoom(dir);
			return;
		}
		
		// Fallback: non fare nulla se la libreria non è disponibile
		console.warn('zoomCanvas2D: libreria non disponibile');
	}

	$scope.$on("editSplineSource", function(event, mesh){
		var main = $scope.$parent;
		if(editSession || !main.matchesSplineSource(mesh)) return;
		mesh.updateMatrixWorld(true);
		editSession = {
			geometry: mesh.geometry,
			vertices: angular.copy(mesh.geometry.splineVertices),
			closedPath: mesh.geometry.splineClosedPath,
			recipe: angular.copy(mesh.geometry.splineRecipe),
			transforms: mesh.transformations.map(function(matrix){ return matrix.clone(); }),
			history: main.history,
			worldMatrix: mesh.matrixWorld.clone(),
			disableRender: main.disableRender,
			wasAnimating: main.animationframe !== undefined,
			orbitEnabled: main.orbit && main.orbit.enabled,
			previousParams: angular.copy($scope.params)
		};
		$scope.meshToEdit = mesh;
		$scope.vertices = angular.copy(mesh.geometry.splineVertices);
		$scope.closedPath = mesh.geometry.splineClosedPath;
		$scope.params.extrudeLength = editSession.recipe.depth;
		$scope.params.autoCenter = false;
		$scope.selectMode = true;
		$scope.drawMode = false;
		$scope.eraserMode = false;
		$scope.selectedVertexIndex = -1;
		$scope.selectedHandle = null;
		$scope.dragging = false;
		$scope.hoveredLineIndex = -1;
		$scope.hoveredVertexIndex = -1;
		main.disableRender = true;
		main.stopAnimation();
		main.showSplinePanelFlag = true;
		$rootScope.$broadcast("$$rebind::mainBurp");
		if(main.orbit) main.orbit.disable();
		$("#spline-geometry-panel").addClass("on animated2 fadeInDown");
		var session = editSession;
		$timeout(function(){
			if(editSession !== session) return;
			$scope.initDrawer();
			$scope.initPreview();
			$scope.preview();
			$rootScope.$broadcast("$$rebind::splineBurp");
		}, 100);
	});

	// Listener per inizializzazione
	$rootScope.$on("initDrawerSpline", function(){
		// Reset toInsertMesh quando si apre il pannello
		$scope.toInsertMesh = null;
		$scope.meshToEdit = null;
		$scope.previewSourceObjectName = null;
		removeSceneReferenceObjects();
		$scope.vertices = [];
		$scope.closedPath = false;
		$scope.selectedVertexIndex = -1;
		$scope.hoveredVertexIndex = -1; // Reset hover
		$scope.drawMode = true; // Attiva pennino di default
		$scope.selectMode = false; // Reset modalità select
		$scope.eraserMode = false; // Reset modalità gomma
		
		// Aggiorna binding dopo che il DOM è stato aggiornato
		$timeout(function(){
			$rootScope.$broadcast("$$rebind::splineBurp");
			if(!$scope.$$phase && !$scope.$root.$$phase){
				$scope.$apply();
			}
		}, 0);
		
		$timeout(function(){
			console.log("SPLINE DEBUG: inizializzo drawer e preview");
			$scope.initDrawer();
			$scope.initPreview();
			$rootScope.$broadcast("$$rebind::splineBurp");
		}, 100); // Aumentato timeout per dare tempo al DOM di essere pronto
	});
	
	// Listener per reset toInsertMesh quando si apre un altro pannello
	$scope.$on("resetToInsertMesh", function(){
		if(editSession) $scope.cancel();
		console.log("SPLINE DEBUG: resetToInsertMesh chiamato");
		$scope.toInsertMesh = null;
		$scope.meshToEdit = null;
		$scope.previewSourceObjectName = null;
		removeSceneReferenceObjects();
		console.log("SPLINE DEBUG: toInsertMesh resettato a null (da resetToInsertMesh)");
		$timeout(function(){
			$rootScope.$broadcast("$$rebind::splineBurp");
			console.log("SPLINE DEBUG: broadcast $$rebind::splineBurp inviato (da resetToInsertMesh)");
		}, 0);
	});

	// Listener per input range
	$("#main").on("input", ".spline-prop", function(){
		$scope.preview();
	});
});
