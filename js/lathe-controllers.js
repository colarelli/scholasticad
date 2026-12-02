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

sugarcadApp.controller('latheGeometryController',function($scope, $rootScope,localStorageService,$http,$timeout){
	
	// Funzione helper per verificare se può inserire
	$scope.canInsert = function(){
		return $scope.toInsertMesh !== null;
	};
	
	$scope.minimiumOffset = 0;
	$scope.startingPoint = [$scope.minimiumOffset+10,$scope.minimiumOffset+10];
	$scope.paint = false;
	$scope.clickX = new Array();
	$scope.clickY = new Array();
	$scope.clickDrag = new Array();
	$scope.profilePoints = new Array(); // Array per i punti del profilo (equivalente a pathPieces)
	$scope.profilePointsIndex = 0;
	$scope.outerProfileIndex = -1; // Indice del profilo più esterno (usato per la visualizzazione)

	// Parametri per LatheGeometry
	$scope.params = {
		drawSmoothness 	: 0.1, // Arrotondamento per la rivoluzione (default: 0.1)
		segments 		: LATHE_DEFAULT_SEGMENTS,  // Numero di segmenti per la rotazione (default: 24)
		wallThickness 	: 1,   // Spessore pareti in mm (default: 1mm, minimo: 1mm)
		solidFill		: false, // Genera solido completamente pieno (default: false)
		autoCenter		: true   // Flag per abilitare/disabilitare autocentramento
	}

	$scope.toInsertMesh = null;
	$scope.erasing = false;
	$scope.erasingFunction = null;
	
	// Modalità strumenti: matita (disegno) e drag (sposta tracciato)
	$scope.drawMode = true; // Default: matita attiva
	$scope.dragMode = false;
	$scope.draggingProfile = false;
	$scope.dragStartX = 0;
	$scope.dragStartY = 0;
	$scope.profilePointsOriginal = []; // Copia originale dei punti per il drag (deep copy)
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
		if(typeof TWEEN !== 'undefined'){
			TWEEN.update();
		}
		$scope.render();	
	}
	
	//stoppa l'animazione
	$scope.stopAnimation = function(){
		if($scope.animationframe){
			window.cancelAnimationFrame($scope.animationframe);
			$scope.animationframe = undefined;
		}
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
			materialTag: "latheSceneReference",
			nameSuffix: "_lathe_scene_ref",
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

	
	$scope.initPreview = function(profileData,transformations){
		removeSceneReferenceObjects();
		$scope.previewSourceObjectName = $scope.meshToEdit && $scope.meshToEdit.name ? $scope.meshToEdit.name : null;
		var lightPositions = [
			[0, 10000, 0], 		//sole
			[0, -10000, 0]		//inferi
		];
		var previewAreaSizes = {
			w : $("#lathe-geometry-panel .preview-area").width(),
			h : $("#lathe-geometry-panel .preview-area").height()
		}
		var drawAreaSizes = {
			w : $("#lathe-geometry-panel .draw-shape-area").width(),
			h : $("#lathe-geometry-panel .draw-shape-area").height()
		}
		
		var gridSize = 200;
		var gridStep = 1;

		$scope.canvas = $("#lathe-geometry-panel .draw-shape-area .canvas");
		
		// Inizializza WorkplaneCanvas2D per lathe (con specificità)
		if(typeof WorkplaneCanvas2D !== 'undefined') {
			// Ottieni gridSize dal parent (per il piano verticale: w = larghezza, h = altezza verticale)
			// Per il lathe, il piano è verticale (xz), quindi usiamo w e maxPlaneHeight
			var gridSize = {
				w: $scope.$parent.gridSize ? $scope.$parent.gridSize.w : 250,
				h: $scope.$parent.modelerSettings && $scope.$parent.modelerSettings.maxPlaneHeight ? $scope.$parent.modelerSettings.maxPlaneHeight : 200
			};
			
			$scope.canvas2D = new WorkplaneCanvas2D({
				canvasId: 'lathe-canvas',
				canvasSelector: '#lathe-geometry-panel .draw-shape-area .canvas',
				gridSize: gridSize, // Per piano verticale: w = larghezza, h = altezza verticale
				viewport: {
					zoom: 7,
					minZoom: 0.1,
					maxZoom: 10.0
				},
				customDraw: {
					latheMode: true, // Modalità lathe: divide canvas a metà
					centerLine: true // Linea centrale verticale (asse di rotazione)
				},
				onRedraw: function(context, helpers) {
					// Disegna l'immagine di sfondo verticale se presente (prima del contenuto)
					if(typeof window.drawVerticalBackgroundImageOnCanvas2D === 'function') {
						window.drawVerticalBackgroundImageOnCanvas2D(context, helpers, $scope.$parent, gridSize, $scope.backgroundVisible, function() {
							// Callback per ridisegnare quando l'immagine è caricata
							if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
								$scope.canvas2D.redraw();
							}
						});
					}
					
					// Disegna il profilo a sinistra
					context.strokeStyle = "#666";
					context.lineJoin = "round";
					context.lineWidth = 2;

					var centerX = context.canvas.width / 2;

					// Trova e mostra solo il profilo più esterno
					var outerProfileIndex = -1;
					if($scope.profilePoints && $scope.profilePoints.length > 0){
						var validProfiles = [];
						for(var p=0; p < $scope.profilePoints.length; p++){
							if($scope.profilePoints[p] && $scope.profilePoints[p].length >= 2){
								var avgRadius = 0;
								for(var i=0; i < $scope.profilePoints[p].length; i++){
									avgRadius += Math.abs($scope.profilePoints[p][i].x);
								}
								avgRadius /= $scope.profilePoints[p].length;
								validProfiles.push({
									index: p,
									avgRadius: avgRadius
								});
							}
						}
						if(validProfiles.length > 0){
							var maxRadius = 0;
							for(var i=0; i < validProfiles.length; i++){
								if(validProfiles[i].avgRadius > maxRadius){
									maxRadius = validProfiles[i].avgRadius;
									outerProfileIndex = validProfiles[i].index;
								}
							}
						}
					}

					// Mostra solo il profilo più esterno (o quello che stiamo disegnando se non è ancora completo)
					var profileToShow = outerProfileIndex;
					if($scope.paint && $scope.profilePointsIndex >= 0 && 
					   $scope.profilePoints[$scope.profilePointsIndex] && 
					   $scope.profilePoints[$scope.profilePointsIndex].length > 0){
						// Se stiamo disegnando, mostra quello che stiamo disegnando
						profileToShow = $scope.profilePointsIndex;
					}
					
					if(profileToShow >= 0 && $scope.profilePoints[profileToShow] && $scope.profilePoints[profileToShow].length > 0){
						context.strokeStyle = "#666";
						context.beginPath();
						
						// Primo punto - converti da mondo a pixel
						var firstScreen = helpers.worldToScreen($scope.profilePoints[profileToShow][0].x, $scope.profilePoints[profileToShow][0].y);
						// Limita alla metà sinistra
						if(firstScreen.x <= centerX){
							context.moveTo(firstScreen.x, firstScreen.y);
							
							// Altri punti
							for(var x=1; x < $scope.profilePoints[profileToShow].length; x++){
								// Per il piano verticale: x mondo -> x schermo, z mondo -> y schermo
								var screen = helpers.worldToScreen($scope.profilePoints[profileToShow][x].x, $scope.profilePoints[profileToShow][x].z || $scope.profilePoints[profileToShow][x].y);
								// Limita alla metà sinistra
								if(screen.x <= centerX){
									context.lineTo(screen.x, screen.y);
								}
							}
							context.stroke();
							
							// Disegna versione speculare a destra
							context.strokeStyle = "rgba(102, 102, 102, 0.15)"; // Colore molto chiaro
							context.beginPath();
							
							// Primo punto speculare
							var mirrorX1 = centerX + (centerX - firstScreen.x);
							context.moveTo(mirrorX1, firstScreen.y);
							
							// Altri punti speculari
							for(var x=1; x < $scope.profilePoints[profileToShow].length; x++){
								// Per il piano verticale: x mondo -> x schermo, z mondo -> y schermo
								var screen = helpers.worldToScreen($scope.profilePoints[profileToShow][x].x, $scope.profilePoints[profileToShow][x].z || $scope.profilePoints[profileToShow][x].y);
								if(screen.x <= centerX){
									var mirrorX = centerX + (centerX - screen.x);
									context.lineTo(mirrorX, screen.y);
								}
							}
							context.stroke();
						}
					}
					context.strokeStyle = "#666"; // Reset colore
				}
			});
			
			// Inizializza il canvas
			if($scope.canvas2D.init()) {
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
				$(window).on('resize.lathe', updateCanvasSize);
				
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
				canvas.setAttribute('id', 'lathe-canvas');
				$scope.canvas.append(canvas);
			}
		} else {
			// Fallback se la libreria non è disponibile
			console.warn('WorkplaneCanvas2D non disponibile, uso sistema originale');
			$scope.canvas.empty();
			var canvas = document.createElement('canvas');
			canvas.setAttribute('width', $scope.canvas.width());
			canvas.setAttribute('height', $scope.canvas.height());
			canvas.setAttribute('id', 'lathe-canvas');
			$scope.canvas.append(canvas);
		}
		
		$scope.inserting = false;
		$scope.scene = new THREE.Scene();
		$scope.camera = new THREE.PerspectiveCamera(45, previewAreaSizes.w/previewAreaSizes.h, 1, 100000);
		$scope.renderer = new THREE.WebGLRenderer( { antialias: true,preserveDrawingBuffer:false,alpha: true } ); 
		$scope.gridHelper = new THREE.Workplane( {w:$scope.$parent.gridSize.w,h:$scope.$parent.gridSize.h}, gridStep, $scope.$parent.loadedFonts["lato-regular"]  );
		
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
		
		// Listener per resize della finestra: aggiorna il renderer quando il container cambia dimensione
		var resizeLathePreview3D = function() {
			if(!$scope.renderer || !$scope.camera) return;
			
			var previewArea = $("#lathe-geometry-panel .preview-area");
			if(previewArea.length === 0) return;
			
			var newWidth = previewArea.width();
			var newHeight = previewArea.height();
			
			if(newWidth > 0 && newHeight > 0) {
				$scope.camera.aspect = newWidth / newHeight;
				$scope.camera.updateProjectionMatrix();
				$scope.renderer.setSize(newWidth, newHeight);
				
				// Aggiorna anche lo stile del canvas per evitare stretching
				if($scope.renderer.domElement) {
					$scope.renderer.domElement.style.width = newWidth + 'px';
					$scope.renderer.domElement.style.height = newHeight + 'px';
					$scope.renderer.domElement.style.display = 'block';
					$scope.renderer.domElement.style.boxSizing = 'border-box';
				}
				
				$scope.render();
			}
		};
		
		// Usa ResizeObserver se disponibile, altrimenti fallback a window resize
		if(typeof ResizeObserver !== 'undefined') {
			var previewResizeObserver = $scope.previewResizeObserver = new ResizeObserver(function(entries) {
				resizeLathePreview3D();
			});
			var previewAreaElement = $("#lathe-geometry-panel .preview-area").get(0);
			if(previewAreaElement) {
				previewResizeObserver.observe(previewAreaElement);
			}
		} else {
			// Fallback: ascolta resize del window
			$(window).on('resize.lathePreview3D', resizeLathePreview3D);
		}
		
		// Listener per aggiornare le immagini di sfondo quando vengono applicate
		$scope.stopListeningForBackground = $scope.$on('backgroundImagesUpdated', function(event, data) {
			// Verifica che il tool sia completamente inizializzato prima di applicare le immagini
			if(typeof window.applyBackgroundImagesToPreview === 'function' && $scope.scene && $scope.gridHelper) {
				// Imposta backgroundVisible a true prima di applicare le immagini
				$scope.backgroundVisible = true;
				window.applyBackgroundImagesToPreview($scope, $scope.gridHelper, $scope.maxHeightPlane, $scope.$parent.gridSize);
			}
			
			// Aggiorna anche il canvas2D se disponibile
			if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
				$timeout(function(){
					$scope.canvas2D.redraw();
				}, 0);
			}
		});

		$("#lathe-geometry-panel .preview-area .canvas").empty().append( $scope.renderer.domElement );
		
		// Inizializza stato visibilità background (visibile di default)
		$scope.backgroundVisible = true;
		
		// Applica immagini di sfondo alla preview 3D
		if(typeof window.applyBackgroundImagesToPreview === 'function') {
			window.applyBackgroundImagesToPreview($scope, $scope.gridHelper, $scope.maxHeightPlane, $scope.$parent.gridSize);
		}
		
		// Funzione per nascondere le immagini di sfondo (quando il pulsante è premuto)
		$scope.hideBackground = function() {
			$scope.backgroundVisible = false;
			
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
			var previewMesh = $scope.scene.getObjectByName("lathe-preview", true);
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
			var previewMesh = $scope.scene.getObjectByName("lathe-preview", true);
			if(previewMesh) {
				previewMesh.visible = true;
			}
			$scope.render();
		};
		
		// Se ci sono dati del profilo salvati, caricarli
		if(typeof(profileData) != "undefined" && profileData){
			// TODO: Implementare caricamento profilo esistente
			// Per ora inizializziamo vuoto
		}
		
		if(sniff.mobile == null){
			$('[data-toggle="tooltip"]').tooltip({container:'body'});
		}
		$scope.render();
	}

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

	// Zoom per canvas 2D (chiamato dai pulsanti nel menu del canvas)
	$scope.zoomCanvas2D = function(dir){
		// Se WorkplaneCanvas2D è disponibile, usa quella per zoom canvas 2D
		if($scope.canvas2D && typeof $scope.canvas2D.zoom === 'function') {
			$scope.canvas2D.zoom(dir);
			return;
		}
		
		console.warn('zoomCanvas2D: libreria non disponibile');
	}
	
	// Zoom per preview 3D (chiamato dai pulsanti nella preview)
	$scope.zoomGrid = function(dir){
		// Zoom solo sulla preview 3D
		$scope.startAnimation();
		if($scope.controls){
			$scope.controls.zoomStep(dir);
		}
	}

	$scope.goHome = function(){
		$scope.startAnimation();
		if($scope.controls){
			$scope.controls.rotateStep("H");
		}
	}

	$scope.addClick = function(x, y, dragging){
		if(typeof($scope.profilePoints[$scope.profilePointsIndex]) == "undefined"){
			$scope.profilePoints[$scope.profilePointsIndex] = [];
		}
		
		// Se WorkplaneCanvas2D è disponibile, converti da pixel a coordinate mondo
		if($scope.canvas2D && typeof $scope.canvas2D.screenToWorld === 'function') {
			var world = $scope.canvas2D.screenToWorld(x, y);
			$scope.profilePoints[$scope.profilePointsIndex].push({x: world.x, y: world.y});
		} else {
			// Fallback: salva in pixel
			$scope.profilePoints[$scope.profilePointsIndex].push({x:x,y:y});
		}
		
		$scope.safeApply();
		$scope.clickDrag.push(dragging);
	}
	
	// Toggle modalità matita (disegno)
	$scope.toggleDrawMode = function(){
		$scope.drawMode = true;
		$scope.dragMode = false;
		$scope.draggingProfile = false;
		// Forza l'aggiornamento del binding nel prossimo ciclo di digest
		$timeout(function(){
			$scope.$broadcast("$$rebind::latheBurp");
		}, 0);
	}
	
	// Toggle modalità drag (sposta tracciato)
	$scope.toggleDragMode = function(){
		$scope.drawMode = false;
		$scope.dragMode = true;
		$scope.draggingProfile = false;
		// Forza l'aggiornamento del binding nel prossimo ciclo di digest
		$timeout(function(){
			$scope.$broadcast("$$rebind::latheBurp");
		}, 0);
	}
	
	$scope.redraw = function(){
		// Se WorkplaneCanvas2D è disponibile, usa quella
		if($scope.canvas2D && typeof $scope.canvas2D.redraw === 'function') {
			$scope.canvas2D.redraw();
			return;
		}
		
		// Fallback al sistema originale
		var canvasElement = $('#lathe-canvas').get(0);
		if(!canvasElement){
			return;
		}
		var context = canvasElement.getContext("2d");
		
		context.clearRect(0, 0, context.canvas.width, context.canvas.height); // Clears the canvas
  
		// Disegna linea verticale al centro (asse di rotazione)
		var centerX = context.canvas.width / 2;
		context.strokeStyle = "#999";
		context.lineWidth = 1;
		context.setLineDash([5, 5]); // Linea tratteggiata
		context.beginPath();
		context.moveTo(centerX, 0);
		context.lineTo(centerX, context.canvas.height);
		context.stroke();
		context.setLineDash([]); // Reset line dash
		
		// Disegna il profilo
		context.strokeStyle = "#666";
		context.lineJoin = "round";
		context.lineWidth = 2;

		// Trova e mostra solo il profilo più esterno (o quello che stiamo disegnando)
		var outerProfileIndex = -1;
		if($scope.profilePoints && $scope.profilePoints.length > 0){
			var validProfiles = [];
			for(var p=0; p < $scope.profilePoints.length; p++){
				if($scope.profilePoints[p] && $scope.profilePoints[p].length >= 2){
					var avgRadius = 0;
					for(var i=0; i < $scope.profilePoints[p].length; i++){
						avgRadius += Math.abs($scope.profilePoints[p][i].x);
					}
					avgRadius /= $scope.profilePoints[p].length;
					validProfiles.push({
						index: p,
						avgRadius: avgRadius
					});
				}
			}
			if(validProfiles.length > 0){
				var maxRadius = 0;
				for(var i=0; i < validProfiles.length; i++){
					if(validProfiles[i].avgRadius > maxRadius){
						maxRadius = validProfiles[i].avgRadius;
						outerProfileIndex = validProfiles[i].index;
					}
				}
			}
		}

		// Mostra solo il profilo più esterno (o quello che stiamo disegnando se non è ancora completo)
		var profileToShow = outerProfileIndex;
		if($scope.paint && $scope.profilePointsIndex >= 0 && 
		   $scope.profilePoints[$scope.profilePointsIndex] && 
		   $scope.profilePoints[$scope.profilePointsIndex].length > 0){
			// Se stiamo disegnando, mostra quello che stiamo disegnando
			profileToShow = $scope.profilePointsIndex;
		}
		
		if(profileToShow >= 0 && $scope.profilePoints[profileToShow] && $scope.profilePoints[profileToShow].length > 0){
			context.strokeStyle = "#666";
			context.beginPath();
			context.moveTo($scope.profilePoints[profileToShow][0].x, $scope.profilePoints[profileToShow][0].y);
			for(var x=0;x<$scope.profilePoints[profileToShow].length;x++){
				context.lineTo($scope.profilePoints[profileToShow][x].x, $scope.profilePoints[profileToShow][x].y);
			}
			context.stroke();
			
			// Disegna versione speculare a destra
			context.strokeStyle = "rgba(102, 102, 102, 0.15)"; // Colore molto chiaro
			context.beginPath();
			var mirrorX1 = centerX + (centerX - $scope.profilePoints[profileToShow][0].x);
			context.moveTo(mirrorX1, $scope.profilePoints[profileToShow][0].y);
			for(var x=1;x<$scope.profilePoints[profileToShow].length;x++){
				var mirrorX = centerX + (centerX - $scope.profilePoints[profileToShow][x].x);
				context.lineTo(mirrorX, $scope.profilePoints[profileToShow][x].y);
			}
			context.stroke();
		}
		context.strokeStyle = "#666"; // Reset colore
	}
	
	$scope.$on("editLatheSource", function(event, mesh){
		var main = $scope.$parent;
		if($scope.latheEdit || !main.matchesLatheSource(mesh)) return;
		mesh.updateMatrixWorld(true);
		var edit = $scope.latheEdit = {
			source: angular.copy(mesh.geometry.latheSource),
			geometry: mesh.geometry,
			history: main.history,
			transforms: mesh.transformations.map(function(matrix){ return matrix.clone(); }),
			worldMatrix: mesh.matrixWorld.clone(),
			previousParams: angular.copy($scope.params),
			disableRender: main.disableRender,
			wasAnimating: main.animationframe !== undefined,
			orbitEnabled: main.orbit && main.orbit.enabled
		};
		$scope.meshToEdit = mesh;
		$scope.profilePoints = angular.copy(edit.source.profiles);
		$scope.profilePointsIndex = $scope.profilePoints.length;
		$scope.paint = false;
		$scope.drawMode = true;
		$scope.dragMode = false;
		$scope.draggingProfile = false;
		$scope.objectTransformations = [];
		angular.extend($scope.params, edit.source.settings, {autoCenter: false});
		main.disableRender = true;
		main.stopAnimation();
		main.showLathePanelFlag = true;
		if(main.orbit) main.orbit.disable();
		$("#lathe-geometry-panel").addClass("on animated2 fadeInDown");
		$rootScope.$broadcast("$$rebind::mainBurp");
		$timeout(function(){
			if($scope.latheEdit !== edit) return;
			$scope.initPreview();
			$scope.preview();
			$scope.redraw();
			$scope.$broadcast("$$rebind::latheBurp");
		}, 100);
	});

	function confirmLatheEdit(){
		var edit = $scope.latheEdit;
		var main = $scope.$parent;
		var mesh = $scope.meshToEdit;
		if(main.history !== edit.history || mesh.geometry !== edit.geometry || !main.canEditLatheSource(mesh) ||
			mesh.transformations.length !== edit.transforms.length ||
			!mesh.transformations.every(function(matrix, index){ return matrix.equals(edit.transforms[index]); })){
			$scope.latheEditError = "unavailable";
			return;
		}
		if(angular.equals(latheDraft(edit.source.offset), edit.source)){
			$scope.cancel();
			return;
		}
		$scope.preview();
		if(!$scope.toInsertMesh) return;
		var geometry = main.cloneLatheDrawingGeometry($scope.toInsertMesh.geometry);
		geometry.name = mesh.geometry.name;
		try {
			main.replaceDrawingGeometry(mesh, geometry);
		} catch(error) {
			geometry.dispose();
			$scope.latheEditError = "failed";
			return;
		}
		$rootScope.$broadcast("latheSourceChanged", mesh);
		$rootScope.$broadcast("computeSVGSlice");
		$scope.cancel();
	}

	$scope.$on("initDrawerLathe",function(e,params){
		// Reset toInsertMesh quando si apre il pannello
		$scope.toInsertMesh = null;
		$scope.meshToEdit = null;
		$scope.previewSourceObjectName = null;
		removeSceneReferenceObjects();
		
		// Reset modalità strumenti: matita attiva di default
		$scope.drawMode = true;
		$scope.dragMode = false;
		$scope.draggingProfile = false;
		$scope.profilePointsOriginal = [];
		
		// Aggiorna binding dopo che il DOM è stato aggiornato
		$timeout(function(){
			$scope.$broadcast("$$rebind::latheBurp");
			if(!$scope.$$phase && !$scope.$root.$$phase){
				$scope.$apply();
			}
		}, 0);
		
		if(typeof(params) != "undefined"){
			$scope.meshToEdit = params;
			$scope.previewSourceObjectName = params && params.name ? params.name : null;
			// TODO: Caricare profilo esistente quando si modifica
			$scope.initPreview(null,params.transformations);		
		}else{
			$scope.previewSourceObjectName = null;
			$scope.initPreview();	
		}
	});
	
	// Listener per reset toInsertMesh quando si apre un altro pannello
	$scope.$on("resetToInsertMesh", function(){
		if($scope.latheEdit) $scope.cancel();
		$scope.toInsertMesh = null;
		$scope.meshToEdit = null;
		$scope.previewSourceObjectName = null;
		removeSceneReferenceObjects();
		$timeout(function(){
			$scope.$broadcast("$$rebind::latheBurp");
		}, 0);
	});
		
	$scope.ok = function(){
		if($scope.latheEdit) return confirmLatheEdit();
		if($scope.toInsertMesh != null){
			$scope.toInsertMesh.name = "";
			$scope.toInsertMesh.originalHex = new THREE.Color("rgb(26, 188, 156)");		
			$scope.toInsertMesh.castShadow = true;
			$scope.toInsertMesh.receiveShadow = false;
		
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
				$scope.meshToEdit.geometry.computeBoundingBox();

				var meshSizes = $scope.$parent.computeMeshSizes($scope.meshToEdit);
				if($scope.params.autoCenter){
					// Se centrato: Y = metà altezza per appoggiarla sul piano
					if($scope.meshToEdit.position.y - (meshSizes.y/2) < 0){
						$scope.meshToEdit.position.y = meshSizes.y/2;
					}
				} else {
					// Se non centrato: la geometria mantiene la sua posizione originale rispetto all'origine
					// Non applichiamo offset X e Z perché la geometria è già nella posizione corretta
					// Aggiungiamo solo un offset Y per appoggiarla sul piano
					var minY = $scope.meshToEdit.geometry.boundingBox.min.y;
					$scope.meshToEdit.position.x = 0;
					$scope.meshToEdit.position.y = -minY;
					$scope.meshToEdit.position.z = 0;
				}
				
				var rotationMatrix = new THREE.Matrix4();
				var quaternion = new THREE.Quaternion();
				var translation = new THREE.Vector3(0,0,0);
				var scale = $scope.meshToEdit.rawTransform.scale.clone();
				
				quaternion.setFromEuler($scope.meshToEdit.rawTransform.rotation.clone());
				rotationMatrix.compose(translation,quaternion,scale);
				$scope.meshToEdit.updateMatrix();
			
				$scope.meshToEdit.geometry.applyMatrix( rotationMatrix );
				$scope.meshToEdit.geometry.computeBoundingBox();	
				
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
			}
			
			$scope.$parent.initHistory();
		}
		
		$rootScope.$broadcast("computeSVGSlice");
		$scope.cancel();
	}
	
	$scope.cancel = function(){
		var edit = $scope.latheEdit;
		$scope.latheEdit = null;
		$scope.latheEditError = null;
		$scope.paint = false;
		$scope.erasing = false;
		clearTimeout($scope.eraseFunction);
		if($scope.previewResizeObserver) $scope.previewResizeObserver.disconnect();
		if($scope.stopListeningForAnimation) $scope.stopListeningForAnimation();
		if($scope.stopListeningForBackground) $scope.stopListeningForBackground();
		$(window).off('resize.lathe resize.lathePreview3D');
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
		
		$scope.toInsertMesh = null;
		$scope.clickX = new Array();
		$scope.clickY = new Array();
		$scope.clickDrag = new Array();
		$scope.profilePoints = new Array();
		$scope.profilePointsIndex = 0;
		$scope.outerProfileIndex = -1;
		$scope.objectTransformations = [];
		
		var canvasElement = $('#lathe-canvas').get(0);
		if(canvasElement){
			var context = canvasElement.getContext("2d");
			if(context) {
				context.clearRect(0, 0, context.canvas.width, context.canvas.height);
			}
		}
		
		$scope.meshToEdit = null;
		$scope.startingPoint = [$scope.minimiumOffset,$scope.minimiumOffset];
		if(edit){
			var main = $scope.$parent;
			angular.extend($scope.params, edit.previousParams);
			main.showLathePanelFlag = false;
			main.disableRender = edit.disableRender;
			if(main.orbit && edit.orbitEnabled) main.orbit.enable();
			if(edit.wasAnimating) main.startAnimation();
			else main.render();
			$("#lathe-geometry-panel").removeClass("on animated2 fadeOutUp fadeInDown");
			$rootScope.$broadcast("$$rebind::mainBurp");
			return;
		}
		$rootScope.$broadcast("reactivateMain",{select:false});
		
		$("#lathe-geometry-panel").removeClass("animated2").addClass("animated2 fadeOutUp");
		$("#lathe-geometry-panel").on('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend', function(){
			$("#lathe-geometry-panel").removeClass("on animated2 fadeOutUp fadeInDown");
			$("#lathe-geometry-panel").off('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend');
		});	
	}

	$scope.createLatheFromProfile = function(profiles, segments, smoothness, thickness, solidFill){
		return LatheDrawing.create(profiles, segments,
			smoothness === undefined ? $scope.params.drawSmoothness : smoothness,
			thickness === undefined ? $scope.params.wallThickness : thickness,
			solidFill === undefined ? $scope.params.solidFill : solidFill, $scope);
	};


	// Crea lathe da due profili separati (esterno e interno)
	$scope.createLatheFromTwoProfiles = function(outerProfilePoints, innerProfilePoints, segments, drawSmoothness, solidFill){
		if(!outerProfilePoints || outerProfilePoints.length < 2 || !innerProfilePoints || innerProfilePoints.length < 2){
			return null;
		}

		// Applica smoothing a entrambi i profili
		var smoothness = drawSmoothness !== undefined ? drawSmoothness : ($scope.params ? $scope.params.drawSmoothness : 0);
		var outerPoints = outerProfilePoints;
		var innerPoints = innerProfilePoints;
		if(smoothness > 0 && typeof simplify !== "undefined"){
			var smoothnessValue = Math.min(parseFloat(smoothness), 1);
			outerPoints = simplify(outerProfilePoints, smoothnessValue, false);
			innerPoints = simplify(innerProfilePoints, smoothnessValue, false);
		}

		// Converti punti da coordinate mondo (cm) a mm per LatheGeometry
		var outerLathePoints = [];
		var innerLathePoints = [];
		for(var i=0; i < outerPoints.length; i++){
			outerLathePoints.push({
				x: Math.abs(outerPoints[i].x) * 10,
				y: -outerPoints[i].y * 10,
				originalIndex: i
			});
		}
		for(var j=0; j < innerPoints.length; j++){
			innerLathePoints.push({
				x: Math.abs(innerPoints[j].x) * 10,
				y: -innerPoints[j].y * 10,
				originalIndex: j
			});
		}

		// Rimuovi punti duplicati
		var cleanedOuterPoints = [];
		var cleanedInnerPoints = [];
		var lastOuterPoint = null;
		var lastInnerPoint = null;
		for(var o=0; o < outerLathePoints.length; o++){
			if(!lastOuterPoint || Math.abs(outerLathePoints[o].y - lastOuterPoint.y) > 0.1 || Math.abs(outerLathePoints[o].x - lastOuterPoint.x) > 0.1){
				cleanedOuterPoints.push(outerLathePoints[o]);
				lastOuterPoint = outerLathePoints[o];
			}
		}
		for(var h=0; h < innerLathePoints.length; h++){
			if(!lastInnerPoint || Math.abs(innerLathePoints[h].y - lastInnerPoint.y) > 0.1 || Math.abs(innerLathePoints[h].x - lastInnerPoint.x) > 0.1){
				cleanedInnerPoints.push(innerLathePoints[h]);
				lastInnerPoint = innerLathePoints[h];
			}
		}
		if(cleanedOuterPoints.length < 2 || cleanedInnerPoints.length < 2){
			return null;
		}

		// Ordina per Y (altezza)
		cleanedOuterPoints.sort(function(a, b){
			var yDiff = a.y - b.y;
			if(Math.abs(yDiff) > 0.05){
				return yDiff;
			}
			return a.originalIndex - b.originalIndex;
		});
		cleanedInnerPoints.sort(function(a, b){
			var yDiff = a.y - b.y;
			if(Math.abs(yDiff) > 0.05){
				return yDiff;
			}
			return a.originalIndex - b.originalIndex;
		});

		// Converti in Vector2
		var outerFinalPoints = [];
		var innerFinalPoints = [];
		for(var oi=0; oi < cleanedOuterPoints.length; oi++){
			outerFinalPoints.push(new THREE.Vector2(cleanedOuterPoints[oi].x, cleanedOuterPoints[oi].y));
		}
		for(var ii=0; ii < cleanedInnerPoints.length; ii++){
			innerFinalPoints.push(new THREE.Vector2(cleanedInnerPoints[ii].x, cleanedInnerPoints[ii].y));
		}

		// Determina quale profilo ? esterno e quale interno basandosi sul raggio medio
		var outerAvgRadius = 0;
		var innerAvgRadius = 0;
		for(var oa=0; oa < outerFinalPoints.length; oa++){
			outerAvgRadius += outerFinalPoints[oa].x;
		}
		for(var ia=0; ia < innerFinalPoints.length; ia++){
			innerAvgRadius += innerFinalPoints[ia].x;
		}
		outerAvgRadius /= outerFinalPoints.length;
		innerAvgRadius /= innerFinalPoints.length;
		if(outerAvgRadius < innerAvgRadius){
			var temp = outerFinalPoints;
			outerFinalPoints = innerFinalPoints;
			innerFinalPoints = temp;
			var avgTemp = outerAvgRadius;
			outerAvgRadius = innerAvgRadius;
			innerAvgRadius = avgTemp;
		}

		// Costruisci un unico profilo chiuso (outer + inner inverso), evitando CSG.
		var minGap = Math.max(LATHE_AXIS_EPSILON_MM * 0.5, 0.05);
		var maxInnerAllowed = Math.max(LATHE_AXIS_EPSILON_MM, outerAvgRadius - minGap);
		var outerShellPoints = [];
		var innerShellPoints = [];
		for(var os=0; os < outerFinalPoints.length; os++){
			var outerX = Math.max(LATHE_AXIS_EPSILON_MM, outerFinalPoints[os].x);
			outerShellPoints.push(new THREE.Vector2(outerX, outerFinalPoints[os].y));
		}
		for(var ins=0; ins < innerFinalPoints.length; ins++){
			var innerX = Math.max(LATHE_AXIS_EPSILON_MM, innerFinalPoints[ins].x);
			innerX = Math.min(innerX, maxInnerAllowed);
			innerShellPoints.push(new THREE.Vector2(innerX, innerFinalPoints[ins].y));
		}

		var shellProfilePoints = LatheDrawing.buildShell(outerShellPoints, innerShellPoints);
		if(!shellProfilePoints){
			return null;
		}

		var resultGeometry = new THREE.LatheGeometry(
			shellProfilePoints,
			segments || LATHE_DEFAULT_SEGMENTS,
			0,
			Math.PI * 2
		);

		return LatheDrawing.finalize(resultGeometry);
	}

	// Eventi canvas per disegno e drag
	$('#lathe-geometry-panel').on("touchstart mousedown",".draw-shape-area .canvas",function(e){
		e.stopPropagation();

		// Ignora pan mode (tasto destro = button 2) - gestito da WorkplaneCanvas2D
		if(e.button === 2){
			return; // Gestito dalla libreria per il pan
		}

		// Ignora se si sta facendo pan
		if($scope.canvas2D && $scope.canvas2D.getViewport && $scope.canvas2D.getViewport().panning){
			return;
		}

		var canvasElement = $('#lathe-canvas').get(0);
		if(!canvasElement) return;

		var canvasRect = canvasElement.getBoundingClientRect();
		var pointX, pointY;

		var pointer = e.originalEvent || e;
		if(pointer.touches) e.preventDefault();
		if(pointer.touches || pointer.changedTouches){
			var touch = (pointer.touches && pointer.touches[0]) || (pointer.changedTouches && pointer.changedTouches[0]);
			pointX = touch.clientX - canvasRect.left;
			pointY = touch.clientY - canvasRect.top;
		}else{
			pointX = e.clientX - canvasRect.left;
			pointY = e.clientY - canvasRect.top;
		}

		// Modalità drag: sposta tutto il tracciato
		if($scope.dragMode && $scope.profilePoints.length > 0){
			$scope.draggingProfile = true;

			// Salva posizione iniziale del mouse
			if($scope.canvas2D && typeof $scope.canvas2D.screenToWorld === 'function') {
				var worldStart = $scope.canvas2D.screenToWorld(pointX, pointY);
				$scope.dragStartX = worldStart.x;
				$scope.dragStartY = worldStart.y;
			} else {
				$scope.dragStartX = pointX;
				$scope.dragStartY = pointY;
			}

			// Salva copia profonda dei punti originali
			$scope.profilePointsOriginal = [];
			for(var p=0; p < $scope.profilePoints.length; p++){
				if($scope.profilePoints[p] && $scope.profilePoints[p].length > 0){
					$scope.profilePointsOriginal[p] = [];
					for(var i=0; i < $scope.profilePoints[p].length; i++){
						$scope.profilePointsOriginal[p].push({
							x: $scope.profilePoints[p][i].x,
							y: $scope.profilePoints[p][i].y
						});
					}
				}
			}

			return;
		}

		// Modalità disegno (matita)
		if($scope.drawMode){
			// Limita il disegno alla metà sinistra del canvas
			var centerX = canvasElement.width / 2;
			if(pointX > centerX){
				// Se si clicca nella metà destra, non disegnare
				return;
			}

			// Converti punto click in coordinate mondo
			var worldPoint;
			if($scope.canvas2D && typeof $scope.canvas2D.screenToWorld === 'function') {
				worldPoint = $scope.canvas2D.screenToWorld(pointX, pointY);
			} else {
				// Fallback: usa coordinate pixel (da convertire)
				worldPoint = {x: pointX, y: pointY};
			}

			// Trova il profilo più esterno esistente
			var outerProfileIndex = -1;
			var outerProfileAvgRadius = 0;
			var outerProfilePoints = null;

			for(var p=0; p < $scope.profilePoints.length; p++){
				if($scope.profilePoints[p] && $scope.profilePoints[p].length >= 2){
					var avgRadius = 0;
					for(var i=0; i < $scope.profilePoints[p].length; i++){
						avgRadius += Math.abs($scope.profilePoints[p][i].x);
					}
					avgRadius /= $scope.profilePoints[p].length;
					if(avgRadius > outerProfileAvgRadius){
						outerProfileAvgRadius = avgRadius;
						outerProfileIndex = p;
						outerProfilePoints = $scope.profilePoints[p];
					}
				}
			}

			// Se esiste un profilo esterno, verifica se possiamo continuarlo o se dobbiamo bloccare
			if(outerProfileIndex >= 0 && outerProfilePoints){
				var clickRadius = Math.abs(worldPoint.x);
				var thresholdDistance = 0.5; // 5mm in coordinate mondo (cm)

				// Verifica se il punto click è vicino a un punto del profilo esistente
				var isNearExistingPoint = false;
				var minDistance = Infinity;
				for(var i=0; i < outerProfilePoints.length; i++){
					var dx = worldPoint.x - outerProfilePoints[i].x;
					var dy = worldPoint.y - outerProfilePoints[i].y;
					var distance = Math.sqrt(dx*dx + dy*dy);
					if(distance < thresholdDistance){
						isNearExistingPoint = true;
						break;
					}
					if(distance < minDistance){
						minDistance = distance;
					}
				}

				// Se il punto è vicino a un punto esistente, continua il profilo
				if(isNearExistingPoint){
					$scope.profilePointsIndex = outerProfileIndex;
					$scope.paint = true;
					$scope.addClick(pointX, pointY);
					$scope.redraw();
					return;
				}

				// Se il punto è lontano, verifica se è più interno o più esterno
				if(clickRadius < outerProfileAvgRadius - 0.1){
					// Il nuovo punto è più interno rispetto al profilo esistente
					// Blocca il disegno e mostra messaggio
					alert(ScholastiCADI18n.t("geometryEditors.lathe.innerProfileAlert"));
					return;
				} else {
					// Il nuovo punto è più esterno o simile, sostituisce il profilo precedente
					// Cancella il profilo precedente e inizia uno nuovo
					$scope.profilePoints[outerProfileIndex] = [];
					$scope.profilePointsIndex = outerProfileIndex;
				}
			} else {
				// Nessun profilo esistente, crea un nuovo profilo
				$scope.profilePointsIndex = $scope.profilePoints.length;
				$scope.profilePoints[$scope.profilePointsIndex] = [];
			}

			$scope.paint = true;
			$scope.addClick(pointX, pointY);
			$scope.redraw();
		}
	});

	$('#lathe-geometry-panel').on("touchmove mousemove",".content",function(e){
		var canvasElement = $('#lathe-canvas').get(0);
		if(!canvasElement) return;

		var canvasRect = canvasElement.getBoundingClientRect();
		var pointX, pointY;

		var pointer = e.originalEvent || e;
		if(pointer.touches || pointer.changedTouches){
			var touch = (pointer.touches && pointer.touches[0]) || (pointer.changedTouches && pointer.changedTouches[0]);
			pointX = touch.clientX - canvasRect.left;
			pointY = touch.clientY - canvasRect.top;
		}else{
			pointX = e.clientX - canvasRect.left;
			pointY = e.clientY - canvasRect.top;
		}


		// Modalità drag: sposta tutto il tracciato
		if($scope.draggingProfile && $scope.dragMode){
			e.preventDefault();
			e.stopPropagation();

			// Calcola posizione corrente del mouse in coordinate mondo
			var worldCurrent;
			if($scope.canvas2D && typeof $scope.canvas2D.screenToWorld === 'function') {
				worldCurrent = $scope.canvas2D.screenToWorld(pointX, pointY);
			} else {
				worldCurrent = {x: pointX, y: pointY};
			}

			// Calcola delta rispetto alla posizione iniziale
			var deltaX = worldCurrent.x - $scope.dragStartX;
			var deltaY = worldCurrent.y - $scope.dragStartY;

			// Applica offset a tutti i punti partendo dalla copia originale
			for(var p=0; p < $scope.profilePointsOriginal.length; p++){
				if($scope.profilePointsOriginal[p] && $scope.profilePointsOriginal[p].length > 0){
					if(!$scope.profilePoints[p]){
						$scope.profilePoints[p] = [];
					}
					for(var i=0; i < $scope.profilePointsOriginal[p].length; i++){
						if(!$scope.profilePoints[p][i]){
							$scope.profilePoints[p][i] = {};
						}
						$scope.profilePoints[p][i].x = $scope.profilePointsOriginal[p][i].x + deltaX;
						$scope.profilePoints[p][i].y = $scope.profilePointsOriginal[p][i].y + deltaY;
					}
				}
			}

			$scope.redraw();
			$scope.preview();
			return;
		}

		// Modalità disegno (matita)
		if($scope.paint && $scope.drawMode){
			e.preventDefault();
			e.stopPropagation();

			var stop = false;
			var centerX = canvasElement.width / 2;

			// Limita il disegno alla metà sinistra del canvas
			if(pointX > centerX || pointX < 0 || pointY < 0 || pointY > canvasElement.height){
				stop = true;
			}

			if(stop){
				$scope.paint = false;
				$('#lathe-geometry-panel .draw-shape-area .canvas').trigger("mouseup");
			}else{
				$scope.addClick(pointX, pointY, true);
			}

			$scope.redraw();
		}
	});

	$('#lathe-geometry-panel').on("touchend mouseup",".draw-shape-area .canvas",function(e){
		// Ferma drag se attivo
		if($scope.draggingProfile){
			$scope.draggingProfile = false;
			$scope.$broadcast("$$rebind::latheBurp");
			return;
		}

		// Ferma disegno se attivo
		if($scope.paint){
			$scope.paint = false;
			$scope.profilePointsIndex++;
			$scope.$broadcast("$$rebind::latheBurp");
			$scope.preview();
		}
	});

	// Eventi per slider parametri
	$("#main").on("input",".draw-prop",function(){
		$scope.preview();
	});

	// Funzione eraser (comportamento originale: undo continuo quando si tiene premuto)
	$('#lathe-geometry-panel').on("touchstart mousedown",'button[data-tool="eraser"]',function(e){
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

	$('#lathe-geometry-panel').on("touchend mouseup",'button[data-tool="eraser"]',function(e){
		$scope.safeApply(function(){
			$scope.erasing = false;
			clearTimeout($scope.eraseFunction);
			$scope.$broadcast("$$rebind::latheBurp");
			$scope.preview();
		});
	});

	$scope.erasePath = function(){
		$scope.safeApply(function(){
			if($scope.erasing){
				if($scope.profilePoints.length > 0){
					var lastIndex = $scope.profilePoints.length-1;
					$scope.profilePoints[lastIndex].pop();

					if($scope.profilePoints[lastIndex].length <= 0){
						$scope.profilePoints.pop();
						$scope.profilePointsIndex--;
						if($scope.profilePointsIndex < 0){
							$scope.profilePoints = [];
						}
					}
					$scope.redraw();
					$scope.eraseFunction = setTimeout(function(){
						$scope.erasePath();
					},50);
				}else{
					$scope.profilePoints = new Array();
					$scope.profilePointsIndex = 0;
					$scope.outerProfileIndex = -1;
					$scope.redraw();

					var toDel = $scope.scene ? $scope.scene.getObjectByName("lathe-preview",true) : null;
					if(toDel){
						$scope.scene.remove(toDel);
						toDel.geometry.dispose();
						toDel.material.dispose();
					}
					$scope.toInsertMesh = null;
					$scope.render();
					clearTimeout($scope.eraseFunction);
					$scope.redraw();
					$scope.$broadcast("$$rebind::latheBurp");
				}
			}else{
				clearTimeout($scope.eraseFunction);
				$scope.redraw();
			}
		});
	}

	$scope.trash = function(){
		if(confirm(ScholastiCADI18n.t("geometryEditors.profile.deleteAllConfirm"))){
			$scope.profilePoints = new Array();
			$scope.profilePointsIndex = 0;
			$scope.outerProfileIndex = -1;
			$scope.redraw();

			var toDel = $scope.scene ? $scope.scene.getObjectByName("lathe-preview",true) : null;
			if(toDel){
				$scope.scene.remove(toDel);
				toDel.geometry.dispose();
				toDel.material.dispose();
			}
			$scope.toInsertMesh = null;
			$scope.$broadcast("$$rebind::latheBurp");
			$scope.render();
		}
	}

	// Gestisce il cambio dello stato "solido pieno"
	$scope.onSolidFillChange = function(){
		if($scope.params.solidFill){
			// Quando si attiva, resetta lo spessore a 0
			$scope.params.wallThickness = 0;
		} else {
			// Quando si disattiva, ripristina lo spessore a 1
			if($scope.params.wallThickness === 0){
				$scope.params.wallThickness = 1;
			}
		}
		$scope.preview();
	}

	function latheDraft(offset){
		return {
			version: 1,
			coordinates: "workplane-cm-axis-x0",
			profiles: angular.copy($scope.profilePoints),
			settings: {
				segments: Number($scope.params.segments),
				drawSmoothness: Number($scope.params.drawSmoothness),
				wallThickness: Number($scope.params.wallThickness),
				solidFill: !!$scope.params.solidFill
			},
			offset: offset.slice()
		};
	}

	$scope.preview = function(){
		var edit = $scope.latheEdit;
		var geometry;
		if(edit){
			try {
				geometry = LatheDrawing.buildSource(latheDraft(edit.source.offset), edit.transforms, $scope);
			} catch(error) {
				geometry = null;
			}
		}else{
			geometry = $scope.createLatheFromProfile($scope.profilePoints, $scope.params.segments,
				$scope.params.drawSmoothness, $scope.params.wallThickness, $scope.params.solidFill);
		}
		var previous = $scope.scene && $scope.scene.getObjectByName("lathe-preview", true);
		if(previous){
			$scope.scene.remove(previous);
			previous.geometry.dispose();
			previous.material.dispose();
		}
		$scope.toInsertMesh = null;
		$scope.latheEditError = edit && !geometry ? "invalid" : null;
		if(geometry){
			var mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
				color: new THREE.Color("rgb(26, 188, 156)"), flatShading: true, side: THREE.FrontSide
			}));
			mesh.name = "lathe-preview";
			if(edit){
				mesh.matrix.copy(edit.worldMatrix);
				mesh.matrixAutoUpdate = false;
			}else{
				var offset = [0, 0, 0];
				if($scope.params.autoCenter){
					geometry.computeBoundingBox();
					offset = geometry.boundingBox.getCenter(new THREE.Vector3()).negate().toArray();
					geometry.center();
				}
				geometry.latheSource = latheDraft(offset);
				geometry.computeBoundingBox();
				var bounds = geometry.boundingBox;
				mesh.position.y = $scope.params.autoCenter ? (bounds.max.y - bounds.min.y) / 2 : -bounds.min.y;
			}
			if($scope.scene){
				$scope.scene.add(mesh);
				$scope.toInsertMesh = mesh;
			}
		}
		if($scope.scene){
			$timeout(function(){
				if(!$scope.$$phase && !$scope.$root.$$phase) $scope.$apply();
			}, 0);
			$scope.render();
		}
	};

	$scope.isDefined = function(value){
		return typeof(value) != "undefined" && value != null;
	}
});

var LATHE_DEFAULT_SEGMENTS = 24;
var LATHE_AXIS_EPSILON_MM = 0.1;
var LatheDrawing = (function(){
	function getBooleanGeometryUtils(){
		if(typeof THREE === "undefined" || !THREE){
			return null;
		}
		return THREE.BooleanGeometryUtils || null;
	}

	function latheTopologyScore(report){
		if(!report){
			return Number.MAX_SAFE_INTEGER;
		}
		return (
			((report.invalidVertices || 0) * 1000000) +
			((report.degenerateFaces || 0) * 100000) +
			((report.nonManifoldEdges || 0) * 1000) +
			((report.coordOver2Edges || 0) * 100) +
			((report.coordBoundaryEdges || 0) * 50) +
			((report.boundaryEdges || 0) * 10)
		);
	}

	function pushDistinctLathePoint(target, point, epsilon){
		if(!target || !point){
			return;
		}
		var tol = (typeof epsilon === "number" && epsilon > 0) ? epsilon : 1e-6;
		var px = point.x;
		var py = point.y;
		if(!isFinite(px) || !isFinite(py)){
			return;
		}
		if(target.length > 0){
			var last = target[target.length - 1];
			if(Math.abs(last.x - px) <= tol && Math.abs(last.y - py) <= tol){
				return;
			}
		}
		target.push(new THREE.Vector2(px, py));
	}

	function buildClosedLatheShellProfile(outerPoints, innerPoints){
		if(!outerPoints || !innerPoints || outerPoints.length < 2 || innerPoints.length < 2){
			return null;
		}
		var profile = [];
		var tol = 1e-6;
		for(var i = 0; i < outerPoints.length; i++){
			pushDistinctLathePoint(profile, outerPoints[i], tol);
		}
		for(var j = innerPoints.length - 1; j >= 0; j--){
			pushDistinctLathePoint(profile, innerPoints[j], tol);
		}
		if(profile.length < 3){
			return null;
		}
		var first = profile[0];
		var last = profile[profile.length - 1];
		if(Math.abs(first.x - last.x) > tol || Math.abs(first.y - last.y) > tol){
			profile.push(first.clone());
		}
		return profile.length >= 4 ? profile : null;
	}

	function repairLatheGeometryTopology(geometry){
		if(!geometry){
			return geometry;
		}
		var utils = getBooleanGeometryUtils();
		if(!utils || typeof utils.buildTopologyReport !== "function"){
			return geometry;
		}

		var reportBefore = utils.buildTopologyReport(geometry);
		if(!reportBefore){
			return geometry;
		}

		var hasTopologyIssues =
			(reportBefore.boundaryEdges || 0) > 0 ||
			(reportBefore.nonManifoldEdges || 0) > 0 ||
			(reportBefore.coordBoundaryEdges || 0) > 0 ||
			(reportBefore.coordOver2Edges || 0) > 0;

		if(!hasTopologyIssues){
			return geometry;
		}

		var candidate = typeof geometry.clone === "function" ? geometry.clone() : null;
		if(!candidate){
			return geometry;
		}

		try{
			if(typeof utils.closePlanarBoundaryHoles === "function"){
				utils.closePlanarBoundaryHoles(candidate, {
					maxPlaneRange: 1e-2,
					maxLoopVertices: 4096
				});
			}
			if(typeof utils.closeBoundaryHolesByCentroid === "function" && (reportBefore.boundaryEdges || 0) > 0){
				utils.closeBoundaryHolesByCentroid(candidate, {
					maxLoopVertices: 384,
					maxLoops: Math.min(1024, Math.max(128, reportBefore.boundaryEdges || 0))
				});
			}
			if(typeof utils.cleanupGeometry === "function"){
				utils.cleanupGeometry(candidate, {
					weldTolerance: 1e-6,
					degenerateEpsilon: 1e-12
				});
			}

			var reportAfter = utils.buildTopologyReport(candidate);
			var introducesNonManifold = (reportAfter.nonManifoldEdges || 0) > (reportBefore.nonManifoldEdges || 0);
			var worsensCoordOver2 = (reportAfter.coordOver2Edges || 0) > (reportBefore.coordOver2Edges || 0);
			var accepted = !introducesNonManifold && !worsensCoordOver2 && (latheTopologyScore(reportAfter) < latheTopologyScore(reportBefore));

			console.warn("[Lathe] repair topology", {
				beforeBoundary: reportBefore.boundaryEdges,
				afterBoundary: reportAfter ? reportAfter.boundaryEdges : null,
				beforeNonManifold: reportBefore.nonManifoldEdges,
				afterNonManifold: reportAfter ? reportAfter.nonManifoldEdges : null,
				beforeCoordOver2: reportBefore.coordOver2Edges,
				afterCoordOver2: reportAfter ? reportAfter.coordOver2Edges : null,
				accepted: accepted
			});

			if(accepted){
				if(candidate !== geometry && typeof geometry.dispose === "function"){
					geometry.dispose();
				}
				return candidate;
			}
		}catch(repairError){
			console.warn("[Lathe] repair error:", repairError.message);
		}

		if(candidate && typeof candidate.dispose === "function"){
			candidate.dispose();
		}
		return geometry;
	}

	function finalizeLatheGeometry(geometry){
		if(!geometry){
			return null;
		}

		var utils = getBooleanGeometryUtils();
		if(utils && typeof utils.cleanupGeometry === "function"){
			utils.cleanupGeometry(geometry, {
				weldTolerance: 1e-6,
				degenerateEpsilon: 1e-12
			});
		}else{
			if(typeof geometry.mergeVertices === "function"){
				geometry.mergeVertices(1e-6);
			}
			if(typeof geometry.computeFaceNormals === "function"){
				geometry.computeFaceNormals();
			}
			if(typeof geometry.computeVertexNormals === "function"){
				geometry.computeVertexNormals();
			}
			if(typeof geometry.computeBoundingBox === "function"){
				geometry.computeBoundingBox();
			}
			if(typeof geometry.computeBoundingSphere === "function"){
				geometry.computeBoundingSphere();
			}
		}

		var repairedGeometry = repairLatheGeometryTopology(geometry);
		if(!repairedGeometry){
			return null;
		}

		if(typeof repairedGeometry.computeFaceNormals === "function"){
			repairedGeometry.computeFaceNormals();
		}
		if(typeof repairedGeometry.computeVertexNormals === "function"){
			repairedGeometry.computeVertexNormals();
		}

		if(repairedGeometry.faces && repairedGeometry.faces.length === 0){
			if(typeof repairedGeometry.dispose === "function"){
				repairedGeometry.dispose();
			}
			return null;
		}
		// The topology repair can return a plain THREE.Geometry.
		if(repairedGeometry.type !== "LatheGeometry"){
			repairedGeometry._handDrawnLathe = true;
			repairedGeometry.latheRecipe = geometry.parameters;
		}
		return repairedGeometry;
	}

	// Funzione per creare LatheGeometry dal profilo (con supporto per pareti spesse)
	function createProfile(profilePoints, segments, drawSmoothness, wallThickness, solidFill, editor){
		if(!profilePoints || profilePoints.length === 0){
			return null;
		}

		// Conta quanti profili validi ci sono
		var validProfiles = [];
		for(var p=0; p < profilePoints.length; p++){
			if(profilePoints[p] && profilePoints[p].length >= 2){
				validProfiles.push({
					points: profilePoints[p],
					index: p
				});
			}
		}

		if(validProfiles.length === 0){
			return null; // Nessun profilo valido
		}

		// Se ci sono più profili, trova quello più esterno (raggio medio maggiore)
		var outerProfile = validProfiles[0];
		if(validProfiles.length > 1){
			var maxAvgRadius = 0;
			for(var p=0; p < validProfiles.length; p++){
				var avgRadius = 0;
				for(var i=0; i < validProfiles[p].points.length; i++){
					avgRadius += Math.abs(validProfiles[p].points[i].x);
				}
				avgRadius /= validProfiles[p].points.length;
				if(avgRadius > maxAvgRadius){
					maxAvgRadius = avgRadius;
					outerProfile = validProfiles[p];
				}
			}
		}

		// Salva l'indice del profilo esterno per la visualizzazione
		if(editor) editor.outerProfileIndex = outerProfile.index;

		var allPoints = outerProfile.points.slice();
		var firstY = allPoints[0].y;
		var lastY = allPoints[allPoints.length - 1].y;
		var minCanvasY = Math.min(firstY, lastY);
		var maxCanvasY = Math.max(firstY, lastY);
		var spansHeight = firstY !== lastY && allPoints.every(function(point){
			return point.y >= minCanvasY && point.y <= maxCanvasY;
		});
		// Opposite height extrema identify the ends used to close the solid.
		// Orient the whole stroke, preserving its drawn connections and shelves.
		if(spansHeight && firstY < lastY){
			allPoints.reverse();
		}

		// Applica smoothing/semplificazione PRIMA della conversione (come in freehand)
		var smoothness = drawSmoothness;
		if(smoothness > 0 && allPoints.length >= 2 && typeof simplify !== 'undefined'){
			// Limita il valore di arrotondamento a 1 (massimo)
			var smoothnessValue = Math.min(parseFloat(smoothness), 1);
			// Usa la stessa funzione simplify di freehand (Douglas-Peucker algorithm)
			// Applica sui punti originali in coordinate mondo (cm)
			allPoints = simplify(allPoints, smoothnessValue, false);
		}

		// Converti punti da coordinate mondo (cm) a mm per LatheGeometry
		// I punti sono già in coordinate mondo se usiamo WorkplaneCanvas2D
		var lathePoints = [];
		for(var i=0; i < allPoints.length; i++){
			// I punti sono in cm, convertiamo in mm per LatheGeometry
			// X è la distanza dall'asse Y (raggio), Y è l'altezza
			// Per LatheGeometry: X deve essere positivo (distanza dall'asse)
			// Y va da basso a alto (invertiamo perché nel canvas Y va da alto a basso)
			var x_mm = Math.abs(allPoints[i].x) * 10; // cm -> mm, valore assoluto per il raggio
			var y_mm = -allPoints[i].y * 10; // cm -> mm, invertiamo Y

			lathePoints.push({
				x: x_mm,
				y: y_mm,
				originalIndex: i // Manteniamo l'indice originale per riferimento
			});
		}

		// Rimuovi punti duplicati o troppo vicini mantenendo l'ordine
		var cleanedPoints = [];
		var lastPoint = null;
		for(var i=0; i < lathePoints.length; i++){
			if(!lastPoint || Math.abs(lathePoints[i].y - lastPoint.y) > 0.01 || Math.abs(lathePoints[i].x - lastPoint.x) > 0.01){
				cleanedPoints.push(lathePoints[i]);
				lastPoint = lathePoints[i];
			}
		}

		if(cleanedPoints.length < 2){
			return null;
		}

		var monotone = spansHeight && cleanedPoints.every(function(point, index){
			return index === 0 || point.y >= cleanedPoints[index - 1].y;
		});
		// Keep the existing treatment of backtracking strokes. Following a fold
		// directly can make the radially offset inner wall cross the outer wall.
		if(!monotone){
			cleanedPoints.sort(function(a, b){
				var yDiff = a.y - b.y;
				return Math.abs(yDiff) > 0.05 ? yDiff : a.originalIndex - b.originalIndex;
			});
		}

		// Converti in Vector2 per LatheGeometry
		var finalPoints = [];
		for(var i=0; i < cleanedPoints.length; i++){
			finalPoints.push(new THREE.Vector2(cleanedPoints[i].x, cleanedPoints[i].y));
		}

		// Verifica che ci siano almeno 2 punti diversi
		if(finalPoints.length < 2){
			return null;
		}

		// Verifica che i punti non siano tutti sulla stessa linea verticale (X uguale)
		var allSameX = true;
		var firstX = finalPoints[0].x;
		for(var i = 1; i < finalPoints.length; i++){
			if(Math.abs(finalPoints[i].x - firstX) > 0.1){
				allSameX = false;
				break;
			}
		}

		if(allSameX){
			// Se tutti i punti sono sulla stessa X, aggiungi una piccola variazione per evitare geometria invalida
			for(var i = 0; i < finalPoints.length; i++){
				finalPoints[i].x = Math.max(LATHE_AXIS_EPSILON_MM, finalPoints[i].x + LATHE_AXIS_EPSILON_MM);
			}
		}

		// Gestisci solido pieno o con pareti spesse
		var isSolidFill = solidFill;
		var thickness = 0;

		if(!isSolidFill){
			// Crea solido con pareti spesse (come freehand: tracci un profilo e diventa un solido con spessore)
			thickness = wallThickness;
			// Assicura che lo spessore sia almeno 1mm
			thickness = Math.max(1, thickness);
		}

		// Trova Y minimo e massimo (estremità inferiore e superiore)
		var minY = finalPoints[0].y;
		var maxY = finalPoints[0].y;
		var outerRadiusBottom = finalPoints[0].x;
		var outerRadiusTop = finalPoints[finalPoints.length - 1].x;

		for(var i=0; i < finalPoints.length; i++){
			if(finalPoints[i].y < minY){
				minY = finalPoints[i].y;
				outerRadiusBottom = finalPoints[i].x;
			}
			if(finalPoints[i].y > maxY){
				maxY = finalPoints[i].y;
				outerRadiusTop = finalPoints[i].x;
			}
		}

		if(isSolidFill){
			// Solido pieno reale: profilo aperto che tocca l'asse (r=0) in basso e in alto.
			// Non chiudiamo tornando al primo punto per evitare la creazione di un tunnel centrale.
			var solidPoints = [];
			solidPoints.push(new THREE.Vector2(0, minY));
			for(var i=0; i < finalPoints.length; i++){
				solidPoints.push(new THREE.Vector2(Math.max(0, finalPoints[i].x), finalPoints[i].y));
			}
			solidPoints.push(new THREE.Vector2(0, maxY));
			
			var resultGeometry = new THREE.LatheGeometry(
				solidPoints,
				segments || LATHE_DEFAULT_SEGMENTS,
				0,
				Math.PI * 2
			);
		} else {
			// Profilo chiuso diretto (outer + inner inverso): evita CSG e riduce seam/non-manifold.
			var minGap = Math.max(LATHE_AXIS_EPSILON_MM * 0.5, 0.05);
			var outerShellPoints = [];
			var innerShellPoints = [];
			for(var i=0; i < finalPoints.length; i++){
				var outerX = Math.max(LATHE_AXIS_EPSILON_MM, finalPoints[i].x);
				var innerX = Math.max(LATHE_AXIS_EPSILON_MM, outerX - thickness);
				if(innerX >= outerX){
					innerX = Math.max(LATHE_AXIS_EPSILON_MM, outerX - minGap);
				}
				outerShellPoints.push(new THREE.Vector2(outerX, finalPoints[i].y));
				innerShellPoints.push(new THREE.Vector2(innerX, finalPoints[i].y));
			}

			var shellProfilePoints = buildClosedLatheShellProfile(outerShellPoints, innerShellPoints);
			if(!shellProfilePoints){
				return null;
			}

			resultGeometry = new THREE.LatheGeometry(
				shellProfilePoints,
				segments || LATHE_DEFAULT_SEGMENTS,
				0,
				Math.PI * 2
			);
		}

		return finalizeLatheGeometry(resultGeometry);
	}

	function hasVolume(geometry){
		var origin = geometry.vertices[0];
		if(!origin) return false;
		var a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
		var volume = geometry.faces.reduce(function(total, face){
			a.subVectors(geometry.vertices[face.a], origin);
			b.subVectors(geometry.vertices[face.b], origin);
			c.subVectors(geometry.vertices[face.c], origin);
			return total + a.dot(b.cross(c));
		}, 0);
		return Number.isFinite(volume) && Math.abs(volume) > 1e-12;
	}

	function buildSource(source, transforms, editor){
		var settings = source.settings;
		var geometry = createProfile(source.profiles, settings.segments, settings.drawSmoothness,
			settings.wallThickness, settings.solidFill, editor);
		if(!geometry) return null;
		if(geometry.type !== "LatheGeometry"){
			geometry.dispose();
			return null;
		}
		var offset = source.offset;
		if(offset.some(function(value){ return value !== 0; })) geometry.translate(offset[0], offset[1], offset[2]);
		transforms.forEach(function(matrix){ geometry.applyMatrix(matrix); });
		var utils = getBooleanGeometryUtils();
		if(!utils.validateBooleanResultGeometry(geometry).ok || !utils.inspectBoundaryIncidence(geometry).ok || !hasVolume(geometry)){
			geometry.dispose();
			return null;
		}
		geometry.latheSource = angular.copy(source);
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();
		return geometry;
	}

	return {create: createProfile, buildShell: buildClosedLatheShellProfile, finalize: finalizeLatheGeometry, buildSource: buildSource};
})();
