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

sugarcadApp.controller('extrusionGeometryController',function($scope, $rootScope,localStorageService,$http,$timeout){
	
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
	$scope.shapePoints = new Array(); // Array per i punti del profilo 2D (shape)
	$scope.shapePointsIndex = 0;

	// Parametri per ExtrudeGeometry
	$scope.params = {
		drawSmoothness 	: 0.5,
		steps 			: 32,  // Numero di step per l'estrusione
		extrudeLength	: 10   // Lunghezza estrusione (semplificato: estrusione lineare lungo Z)
	}

	$scope.toInsertMesh = null;
	$scope.erasing = false;
	$scope.erasingFunction = null;
	$scope.objectTransformations = [];
	
	$scope.isTouch = 'ontouchstart' in document.documentElement;
	
	$scope.meshToEdit = null;
	
	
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

	
	$scope.initPreview = function(extrusionData,transformations){
		var lightPositions = [
			[0, 10000, 0], 		//sole
			[0, -10000, 0]		//inferi
		];
		var previewAreaSizes = {
			w : $("#extrusion-geometry-panel .preview-area").width(),
			h : $("#extrusion-geometry-panel .preview-area").height()
		}
		var drawAreaSizes = {
			w : $("#extrusion-geometry-panel .draw-shape-area").width(),
			h : $("#extrusion-geometry-panel .draw-shape-area").height()
		}
		
		var gridSize = 200;
		var gridStep = 1;

		$scope.canvas = $("#extrusion-geometry-panel .draw-shape-area .canvas");
		$scope.canvas.empty();
		
		//creo il canvas
		var canvas = document.createElement('canvas');
		canvas.setAttribute('width', $scope.canvas.width());
		canvas.setAttribute('height', $scope.canvas.height());
		canvas.setAttribute('id', 'extrusion-canvas');
		$scope.canvas.append(canvas);
		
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

		$scope.$on("stopAnimation",function(){
			$scope.stopAnimation();
		});

		$("#extrusion-geometry-panel .preview-area .canvas").empty().append( $scope.renderer.domElement );
		
		// Se ci sono dati del profilo salvati, caricarli
		if(typeof(extrusionData) != "undefined" && extrusionData){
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

	$scope.zoomGrid = function(dir){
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
		if(typeof($scope.shapePoints[$scope.shapePointsIndex]) == "undefined"){
			$scope.shapePoints[$scope.shapePointsIndex] = [];
		}
		$scope.shapePoints[$scope.shapePointsIndex].push({x:x,y:y});	
		$scope.safeApply();
		$scope.clickDrag.push(dragging);
	}
	
	$scope.redraw = function(){
		var canvasElement = $('#extrusion-canvas').get(0);
		if(!canvasElement){
			return;
		}
		var context = canvasElement.getContext("2d");
		
		context.clearRect(0, 0, context.canvas.width, context.canvas.height); // Clears the canvas
  
		// Disegna il profilo
		context.strokeStyle = "#666";
		context.lineJoin = "round";
		context.lineWidth = 2;

		for(var p=0;p<$scope.shapePoints.length;p++){
			if($scope.shapePoints[p] && $scope.shapePoints[p].length > 0){
				context.beginPath();
				context.moveTo($scope.shapePoints[p][0].x, $scope.shapePoints[p][0].y);
				for(var x=0;x<$scope.shapePoints[p].length;x++){
					context.lineTo($scope.shapePoints[p][x].x, $scope.shapePoints[p][x].y);
				}
				// Chiudi il path se ci sono almeno 2 punti
				if($scope.shapePoints[p].length >= 2){
					context.closePath();
				}
				context.stroke();
			}
		}
	}
	
	$scope.$on("initDrawerExtrusion",function(e,params){
		// Reset toInsertMesh quando si apre il pannello
		$scope.toInsertMesh = null;
		$scope.meshToEdit = null;
		
		// Aggiorna binding dopo che il DOM è stato aggiornato
		$timeout(function(){
			$scope.$broadcast("$$rebind::extrusionBurp");
			if(!$scope.$$phase && !$scope.$root.$$phase){
				$scope.$apply();
			}
		}, 0);
		
		if(typeof(params) != "undefined"){
			$scope.meshToEdit = params;
			// TODO: Caricare profilo esistente quando si modifica
			$scope.initPreview(null,params.transformations);		
		}else{
			$scope.initPreview();	
		}
	});
	
	// Listener per reset toInsertMesh quando si apre un altro pannello
	$scope.$on("resetToInsertMesh", function(){
		$scope.toInsertMesh = null;
		$scope.meshToEdit = null;
		$timeout(function(){
			$scope.$broadcast("$$rebind::extrusionBurp");
		}, 0);
	});
		
	$scope.ok = function(){
		if($scope.toInsertMesh != null){
			$scope.toInsertMesh.name = "";
			$scope.toInsertMesh.originalHex = new THREE.Color("rgb(26, 188, 156)");		
			$scope.toInsertMesh.castShadow = true;
			$scope.toInsertMesh.receiveShadow = false;
		
			var meshSizes = $scope.toInsertMesh.geometry.boundingBox.max.sub($scope.toInsertMesh.geometry.boundingBox.min);
			
			$scope.toInsertMesh.position.x = 0;
			$scope.toInsertMesh.position.y = meshSizes.y/2;
			$scope.toInsertMesh.position.z = 0;
			
			$scope.$parent.selectionGroup.flush();
			$scope.$parent.transformer.detach();
			
			SELECTED = $scope.toInsertMesh;
			if($scope.meshToEdit != null){
				$scope.meshToEdit.geometry = $scope.toInsertMesh.geometry;

				var meshSizes = $scope.$parent.computeMeshSizes($scope.meshToEdit);
				if($scope.meshToEdit.position.y - (meshSizes.y/2) < 0){
					$scope.meshToEdit.position.y = meshSizes.y/2;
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
		$scope.toInsertMesh = null;
		$scope.clickX = new Array();
		$scope.clickY = new Array();
		$scope.clickDrag = new Array();
		$scope.shapePoints = new Array();
		$scope.shapePointsIndex = 0;
		$scope.objectTransformations = [];
		
		var canvasElement = $('#extrusion-canvas').get(0);
		if(canvasElement){
			var context = canvasElement.getContext("2d");
			context.clearRect(0, 0, context.canvas.width, context.canvas.height);
		}
		
		$scope.meshToEdit = null;
		$scope.startingPoint = [$scope.minimiumOffset,$scope.minimiumOffset];
		$rootScope.$broadcast("reactivateMain",{select:false});
		
		$("#extrusion-geometry-panel").removeClass("animated2").addClass("animated2 fadeOutUp");
		$("#extrusion-geometry-panel").on('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend', function(){
			$("#extrusion-geometry-panel").removeClass("on animated2 fadeOutUp fadeInDown");
			$("#extrusion-geometry-panel").off('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend');
		});	
	}

	// Funzione per creare ExtrudeGeometry dal profilo
	$scope.createExtrudeFromProfile = function(shapePoints, steps, extrudeLength){
		if(!shapePoints || shapePoints.length === 0){
			return null;
		}

		// Unisci tutti i pezzi del profilo in un unico array
		var allPoints = [];
		for(var p=0; p < shapePoints.length; p++){
			if(shapePoints[p] && shapePoints[p].length > 0){
				for(var i=0; i < shapePoints[p].length; i++){
					allPoints.push(shapePoints[p][i]);
				}
			}
		}

		if(allPoints.length < 3){
			return null; // Serve almeno 3 punti per un profilo chiuso
		}

		// Converti punti canvas in Vector2 normalizzati
		var canvasElement = $('#extrusion-canvas').get(0);
		if(!canvasElement){
			return null;
		}
		var canvasWidth = canvasElement.width;
		var canvasHeight = canvasElement.height;
		
		var shapePoints2D = [];
		for(var i=0; i < allPoints.length; i++){
			var normalizedX = (allPoints[i].x - canvasWidth/2) / 10;
			var normalizedY = (allPoints[i].y - canvasHeight/2) / 10;
			
			// Per ExtrudeGeometry: creiamo un Shape 2D chiuso
			shapePoints2D.push(new THREE.Vector2(normalizedX, normalizedY));
		}

		// Rimuovi punti duplicati o troppo vicini
		var cleanedPoints = [];
		var lastPoint = null;
		for(var i=0; i < shapePoints2D.length; i++){
			if(!lastPoint || Math.abs(shapePoints2D[i].y - lastPoint.y) > 0.01 || Math.abs(shapePoints2D[i].x - lastPoint.x) > 0.01){
				cleanedPoints.push(shapePoints2D[i]);
				lastPoint = shapePoints2D[i];
			}
		}

		// Assicurati che il profilo sia chiuso (primo e ultimo punto coincidono)
		if(cleanedPoints.length >= 3){
			var firstPoint = cleanedPoints[0];
			var lastPoint = cleanedPoints[cleanedPoints.length - 1];
			var distance = Math.sqrt(Math.pow(firstPoint.x - lastPoint.x, 2) + Math.pow(firstPoint.y - lastPoint.y, 2));
			if(distance > 0.1){
				cleanedPoints.push(new THREE.Vector2(firstPoint.x, firstPoint.y));
			}
		}

		if(cleanedPoints.length < 3){
			return null;
		}

		// Crea Shape 2D
		var shape = new THREE.Shape(cleanedPoints);

		// Crea percorso di estrusione lineare lungo Z (semplificato)
		// In futuro si può estendere per percorsi più complessi
		var extrudePath = new THREE.LineCurve3(
			new THREE.Vector3(0, 0, 0),
			new THREE.Vector3(0, 0, extrudeLength || 10)
		);

		// Crea ExtrudeGeometry
		var extrudeSettings = {
			steps: steps || 32,
			extrudePath: extrudePath,
			bevelEnabled: false,
			curveSegments: 32
		};

		var geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);

		// Salva i dati sorgente per permettere la modifica successiva
		// Formato semplificato: creiamo shapeSources e directionSources base
		var canvasElement = $('#extrusion-canvas').get(0);
		var drawAreaSizes = {
			w: canvasElement ? canvasElement.width : 501,
			h: canvasElement ? canvasElement.height : 501
		};

		// Crea shapeSources formato semplificato (solo linee per ora)
		var shapeSources = [];
		for(var i = 0; i < cleanedPoints.length - 1; i++){
			var p1 = cleanedPoints[i];
			var p2 = cleanedPoints[i + 1];
			shapeSources.push({
				role: "line",
				attrs: {
					path: [
						["M", (p1.x * 10) + drawAreaSizes.w/2, (p1.y * 10) + drawAreaSizes.h/2],
						["L", (p2.x * 10) + drawAreaSizes.w/2, (p2.y * 10) + drawAreaSizes.h/2]
					]
				}
			});
		}

		// Crea directionSources formato semplificato (linea lungo Z)
		var directionSources = [[{
			type: "line",
			points: [
				0, 0, 0,  // start x, y, z
				0, 0, 0,  // cp1 x, y, z
				0, 0, extrudeLength || 10,  // end x, y, z
				0, 0, extrudeLength || 10   // cp2 x, y, z
			]
		}]];

		geometry.shapeSources = JSON.stringify(shapeSources);
		geometry.directionSources = JSON.stringify(directionSources);
		geometry.drawAreaSizes = drawAreaSizes;
		geometry.curveType = "2d"; // Semplificato: solo 2D per ora

		return geometry;
	}

	// Eventi canvas per disegno
	$('#extrusion-geometry-panel').on("touchstart mousedown",".draw-shape-area .canvas",function(e){
		e.stopPropagation();	
		$scope.paint = true;
		
		if($scope.isTouch && event.touches){
			var touch = event.touches[0] || event.changedTouches[0];
			var pointX = touch.pageX - $('#extrusion-geometry-panel .draw-shape-area .canvas').offset().left;	
			var pointY = touch.pageY - $('#extrusion-geometry-panel .draw-shape-area .canvas').offset().top;	
		}else{
			var pointX = e.pageX - $('#extrusion-geometry-panel .draw-shape-area .canvas').offset().left;	
			var pointY = e.pageY - $('#extrusion-geometry-panel .draw-shape-area .canvas').offset().top;	
		}
		
		$scope.shapePointsIndex = $scope.shapePoints.length;
		$scope.shapePoints[$scope.shapePointsIndex] = [];
		$scope.addClick(pointX,pointY);
		
		$scope.redraw();
	});
	
	$('#extrusion-geometry-panel').on("touchmove mousemove",".content",function(e){
		if($scope.paint){
			e.preventDefault();
			e.stopPropagation();
			
			if($scope.isTouch && event.touches){
				var touch = event.touches[0] || event.changedTouches[0];
				var pointX = touch.pageX - $('#extrusion-geometry-panel .draw-shape-area .canvas').offset().left;	
				var pointY = touch.pageY - $('#extrusion-geometry-panel .draw-shape-area .canvas').offset().top;	
			}else{
				var pointX = e.pageX - $('#extrusion-geometry-panel .draw-shape-area .canvas').offset().left;	
				var pointY = e.pageY - $('#extrusion-geometry-panel .draw-shape-area .canvas').offset().top;	
			}
			
			var stop = false;
			
			if(
				(pointX >= $('#extrusion-geometry-panel .draw-shape-area .canvas').width()) || 
				(pointX <= 0)
			){
				stop = true;
			}
			
			if(
				(pointY >= $('#extrusion-geometry-panel .draw-shape-area .canvas').height()) || 
				(pointY <= 0 )
			){
				stop = true;
			}
			
			if(stop){
				$scope.paint = false;
				$('#extrusion-geometry-panel .draw-shape-area .canvas').trigger("mouseup");
			}else{
				$scope.addClick(pointX,pointY,true);	
			}

			$scope.redraw();	
		}
	});
	
	$('#extrusion-geometry-panel').on("touchend mouseup",".draw-shape-area .canvas",function(e){
		$scope.paint = false; // IMPORTANTE: ferma il disegno
		
		if($scope.isTouch && event.touches){
			var touch = event.touches[0] || event.changedTouches[0];
			var pointX = touch.pageX - $('#extrusion-geometry-panel .draw-shape-area .canvas').offset().left;	
			var pointY = touch.pageY - $('#extrusion-geometry-panel .draw-shape-area .canvas').offset().top;	
		}else{
			var pointX = e.pageX - $('#extrusion-geometry-panel .draw-shape-area .canvas').offset().left;	
			var pointY = e.pageY - $('#extrusion-geometry-panel .draw-shape-area .canvas').offset().top;	
		}
		
		$scope.shapePointsIndex++;
		$scope.$broadcast("$$rebind::extrusionBurp");
		$scope.preview();	
	});

	// Eventi per slider parametri
	$("#main").on("input",".draw-prop",function(){
		$scope.preview();
	});

	// Funzione eraser
	$('#extrusion-geometry-panel').on("touchstart mousedown",'button[data-tool="eraser"]',function(e){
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
	
	$('#extrusion-geometry-panel').on("touchend mouseup",'button[data-tool="eraser"]',function(e){
		$scope.safeApply(function(){
			$scope.erasing = false;
			clearTimeout($scope.eraseFunction);
			$scope.$broadcast("$$rebind::extrusionBurp");
			$scope.preview();
		});
	});

	$scope.erasePath = function(){
		$scope.safeApply(function(){
			if($scope.erasing){
				if($scope.shapePoints.length > 0){
					var lastIndex = $scope.shapePoints.length-1;			
					$scope.shapePoints[lastIndex].pop();
					
					if($scope.shapePoints[lastIndex].length <= 0){
						$scope.shapePoints.pop();
						$scope.shapePointsIndex--;
						if($scope.shapePointsIndex < 0){
							$scope.shapePoints = [];
						}
					}
					$scope.redraw();
					$scope.eraseFunction = setTimeout(function(){
						$scope.erasePath();
					},50);
				}else{
					$scope.shapePoints = new Array();
					$scope.shapePointsIndex = 0;
					$scope.redraw();

					var toDel = $scope.scene ? $scope.scene.getObjectByName("extrusion-preview",true) : null;
					if(toDel){
						$scope.scene.remove(toDel);
						toDel.geometry.dispose();
						toDel.material.dispose();
					}
					$scope.toInsertMesh = null;
					$scope.render();
					clearTimeout($scope.eraseFunction);
					$scope.redraw();
					$scope.$broadcast("$$rebind::extrusionBurp");
				}
			}else{
				clearTimeout($scope.eraseFunction);
				$scope.redraw();
			}
		});
	}

	$scope.trash = function(){
		if(confirm(ScholastiCADI18n.t("geometryEditors.profile.deleteAllConfirm"))){
			$scope.shapePoints = new Array();
			$scope.shapePointsIndex = 0;
			$scope.redraw();

			var toDel = $scope.scene ? $scope.scene.getObjectByName("extrusion-preview",true) : null;
			if(toDel){
				$scope.scene.remove(toDel);
				toDel.geometry.dispose();
				toDel.material.dispose();
			}
			$scope.toInsertMesh = null;
			$scope.$broadcast("$$rebind::extrusionBurp");
			$scope.render();
		}	
	}

	// Funzione preview
	$scope.preview = function(){
		var geometry = $scope.createExtrudeFromProfile($scope.shapePoints, $scope.params.steps, $scope.params.extrudeLength);
		if(geometry){
			var toDel = $scope.scene ? $scope.scene.getObjectByName("extrusion-preview",true) : null;
			if(toDel){
				$scope.scene.remove(toDel);
				toDel.geometry.dispose();
				toDel.material.dispose();
			}
			
			var mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
				color:new THREE.Color("rgb(26, 188, 156)"),
				flatShading:true,
				side:THREE.FrontSide
			}));
			mesh.name = "extrusion-preview";
			mesh.geometry.center();
			mesh.geometry.computeBoundingBox();
			
			if($scope.scene){
				$scope.scene.add(mesh);
				$scope.toInsertMesh = mesh;
			
			// Forza aggiornamento del binding
			$timeout(function(){
				if(!$scope.$$phase && !$scope.$root.$$phase){
					$scope.$apply();
				}
			}, 0);
				$scope.render();
			}
		}
	}

	$scope.isDefined = function(value){
		return typeof(value) != "undefined" && value != null;
	}
});

