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

sugarcadApp.controller('alignController',function($scope, $rootScope,localStorageService,$http,$timeout){
	
	$scope.selectedObjects = [];
	$scope.referenceObjectIndex = 0;
	$scope.gridSize = {		//dimensioni della griglia (in decimi di mm)
		w:250,
		h:200
	};
	$scope.gridStep = 1;
	$scope.initialPositions = [];
	$scope.referenceBB = null;
	$scope.referenceSize = null;
	$scope.selectionColor = new THREE.Color("#F8448F");
	$scope.startingColor = new THREE.Color("rgb(138,210,230)");
	$scope.axes = ["x","y","z"];
	$scope.touch = false;

	$scope.normalizeAlignPreviewMaterial = function(mat, color){
		if(!mat){
			return;
		}
		if(color && mat.color){
			if(typeof mat.color.copy === "function"){
				mat.color.copy(color);
			}else{
				mat.color = color.clone ? color.clone() : color;
			}
		}
		mat.transparent = false;
		mat.opacity = 1.0;
		mat.visible = true;
		if(mat.emissive && typeof mat.emissive.setHex === "function"){
			mat.emissive.setHex(0x000000);
		}
		if(mat.specular && typeof mat.specular.setHex === "function"){
			mat.specular.setHex(0x000000);
		}
		if(typeof mat.shininess === "number"){
			mat.shininess = 0;
		}
		if(mat.type === "MeshLambertMaterial" || mat.type === "MeshPhongMaterial"){
			mat.flatShading = true;
			mat.side = THREE.FrontSide;
		}
		mat.needsUpdate = true;
	};

	$scope.normalizeAlignPreviewMaterialSet = function(materialSet, color){
		if(!materialSet){
			return;
		}
		if(Array.isArray(materialSet)){
			for(var i = 0; i < materialSet.length; i++){
				$scope.normalizeAlignPreviewMaterial(materialSet[i], color);
			}
		}else{
			$scope.normalizeAlignPreviewMaterial(materialSet, color);
		}
	};

	$scope.cloneAlignPreviewMaterialSet = function(materialSet, color){
		if(!materialSet){
			return materialSet;
		}
		var clonedSet;
		if(Array.isArray(materialSet)){
			clonedSet = materialSet.map(function(mat){
				return mat ? mat.clone() : mat;
			});
		}else{
			clonedSet = materialSet.clone ? materialSet.clone() : materialSet;
		}
		$scope.normalizeAlignPreviewMaterialSet(clonedSet, color);
		return clonedSet;
	};

	$scope.setAlignPreviewMeshColor = function(mesh, color){
		if(!mesh){
			return;
		}
		$scope.normalizeAlignPreviewMaterialSet(mesh.material, color);
	};
	
	
	$scope.render = function() {
		$scope.controls.update();
		$scope.steadyLight.position.copy($scope.camera.position);
		$scope.renderer.render( $scope.scene, $scope.camera );
	}

	$scope.startAnimation = function(){
		//$scope.togglePlane(false);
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
	
	$scope.resizePreviewArea = function(){
		if($scope.camera && $scope.renderer) {
			$scope.camera.aspect = $("#align-panel .preview-area").width()/$("#align-panel .preview-area").height();
			$scope.camera.updateProjectionMatrix();
			$scope.renderer.setSize( $("#align-panel .preview-area").width(), $("#align-panel .preview-area").height() );
			if($scope.scene != null){
				$scope.render();
			}
		}
	}
	
	$scope.getBoundingBox = function(mesh){
		mesh.geometry.computeBoundingBox();
		var workableBox = mesh.geometry.boundingBox.clone();
	    workableBox.applyMatrix4(mesh.matrixWorld);
	    
	    return workableBox;
	}
	
	$scope.switchAlignement = function(axis,side){
		$scope.referenceMesh = $scope.selectedObjects[$scope.referenceObjectIndex];
		_.each($scope.selectedObjects,function(mesh,index){
			if(index != $scope.referenceObjectIndex){
				var meshBB = $scope.getBoundingBox(mesh);
				var objSize = meshBB.max.sub(meshBB.min);
				switch(axis){
					case "x":
						
						switch(side){
							case "no":
								mesh.position.x = $scope.initialPositions[index].x;
								break;
							case "center":
								mesh.position.x = $scope.referenceMesh.position.x;
								break;
							case "left":
								mesh.position.x = $scope.referenceMesh.position.x - ($scope.referenceSize.x / 2) + (objSize.x / 2);
								break;
							case "right":
								mesh.position.x = $scope.referenceMesh.position.x + ($scope.referenceSize.x / 2) - (objSize.x / 2);
								break;
							case "stick":
								var left  = Math.abs(mesh.position.x - ( $scope.referenceMesh.position.x - ($scope.referenceSize.x / 2) ));
								var right = Math.abs(mesh.position.x - ( $scope.referenceMesh.position.x + ($scope.referenceSize.x / 2) ));
								
								if(left <= right){
									mesh.position.x = $scope.referenceMesh.position.x - ($scope.referenceSize.x / 2) - (objSize.x / 2);	
								}else{
									mesh.position.x = $scope.referenceMesh.position.x + ($scope.referenceSize.x / 2) + (objSize.x / 2);
								}
								break;
						}
						break;
					case "y":
						switch(side){
							case "no":
								mesh.position.y = $scope.initialPositions[index].y;
								break;
							case "center":
								mesh.position.y = $scope.referenceMesh.position.y;
								break;
							case "top":
								mesh.position.y = $scope.referenceMesh.position.y + ($scope.referenceSize.y / 2) - (objSize.y / 2);
								break;
							case "bottom":
								mesh.position.y = $scope.referenceMesh.position.y - ($scope.referenceSize.y / 2) + (objSize.y / 2);
								break;
							case "stick":
								var top 	= Math.abs(mesh.position.y - ( $scope.referenceMesh.position.y + ($scope.referenceSize.y / 2) ));
								var bottom 	= Math.abs(mesh.position.y - ( $scope.referenceMesh.position.y - ($scope.referenceSize.y / 2) ));
								
								if(top <= bottom){
									mesh.position.y = $scope.referenceMesh.position.y + ($scope.referenceSize.y / 2) + (objSize.y / 2);	
								}else{
									mesh.position.y = $scope.referenceMesh.position.y - ($scope.referenceSize.y / 2) - (objSize.y / 2);
								}
								break;
						}
						break;
					case "z":
						switch(side){
							case "no":
								mesh.position.z = $scope.initialPositions[index].z;
								break;
							case "center":
								mesh.position.z = $scope.referenceMesh.position.z;
								break;
							case "front":
								mesh.position.z = $scope.referenceMesh.position.z + ($scope.referenceSize.z / 2) - (objSize.z / 2);
								break;
							case "back":
								mesh.position.z = $scope.referenceMesh.position.z - ($scope.referenceSize.z / 2) + (objSize.z / 2);
								break;
							case "stick":
								var front = Math.abs(mesh.position.z - ( $scope.referenceMesh.position.z + ($scope.referenceSize.z / 2) ));
								var back  = Math.abs(mesh.position.z - ( $scope.referenceMesh.position.z - ($scope.referenceSize.z / 2) ));
								
								if(front <= back){
									mesh.position.z = $scope.referenceMesh.position.z + ($scope.referenceSize.z / 2) + (objSize.z / 2);	
								}else{
									mesh.position.z = $scope.referenceMesh.position.z - ($scope.referenceSize.z / 2) - (objSize.z / 2);
								}
								break;
						}
						break;
				}
			}
		});
		$scope.render();
	}

	$scope.toggleTouch = function(){
		$scope.touch = !$scope.touch;
		$scope.$broadcast("$$rebind::alignBurp");
	}

	$scope.zoomGrid = function(dir){
		$scope.startAnimation();
		$scope.controls.zoomStep(dir);
	}

	$scope.goHome = function(){
		$scope.startAnimation();
		$scope.controls.rotateStep("H");
	}
	
	$scope.switchReferenceMesh = function(){
		$scope.referenceObjectIndex = ($scope.referenceObjectIndex+1) % $scope.selectedObjects.length;
		
		_.each($scope.selectedObjects,function(mesh,index){
			if(index == $scope.referenceObjectIndex){
				$scope.referenceBB = $scope.getBoundingBox(mesh);
				$scope.referenceSize = $scope.referenceBB.max.sub($scope.referenceBB.min);
				$scope.setAlignPreviewMeshColor(mesh, $scope.selectionColor);
				$scope.computeHelpPlanes();
			}else{
				$scope.setAlignPreviewMeshColor(mesh, $scope.startingColor);
			}
		});
		$(".plane-preview").removeClass("eyeActive");
		$scope.render();
	}
	
	$scope.computeHelpPlanes = function(){
		for(axis in $scope.helpPlanes){

			var toDel = $scope.scene.getObjectByName("helpPlane-"+axis);
			if(typeof(toDel) != "undefined"){
				$scope.scene.remove(toDel);
				toDel.geometry.dispose();
				toDel.material.dispose();
			}
			
			var toDel = $scope.scene.getObjectByName("stickHelpPlane-"+axis);
			if(typeof(toDel) != "undefined"){
				$scope.scene.remove(toDel);
				toDel.geometry.dispose();
				toDel.material.dispose();
			}
			//console.log(toDel);
		}
		
		var cloneMesh = $scope.selectedObjects[$scope.referenceObjectIndex];
		//piano x
		var geometry = new THREE.PlaneGeometry( $scope.gridSize.h, $scope.referenceSize.y);
		var material = new THREE.MeshBasicMaterial( {color: 0x166F2E, side: THREE.DoubleSide,transparent:true,opacity:0.3} );
		var plane = new THREE.Mesh( geometry, material );
		plane.rotation.y = 90 * Math.PI / 180;
		plane.position.x = cloneMesh.position.x;
		plane.position.y = cloneMesh.position.y;
		plane.name = "helpPlane-x";
		plane.visible = false;
		$scope.helpPlanes.x = plane;
		$scope.scene.add( plane );
		
		var stickPlane = plane.clone();
		stickPlane.name = "stickHelpPlane-x";
		stickPlane.material = plane.material.clone();
		$scope.stickHelpPlanes.x = stickPlane;
		stickPlane.visible = false;
		$scope.scene.add( stickPlane );
		
		//piano y
		var geometry = new THREE.PlaneGeometry( $scope.gridSize.w, $scope.referenceSize.y);
		var material = new THREE.MeshBasicMaterial( {color: 0x00a5b6, side: THREE.DoubleSide,transparent:true,opacity:0.3} );
		var plane = new THREE.Mesh( geometry, material );
		plane.rotation.x = 90 * Math.PI / 180;
		plane.position.y = cloneMesh.position.y;
		plane.position.z = cloneMesh.position.z;
		plane.name = "helpPlane-y";
		$scope.helpPlanes.y = plane;
		plane.visible = false;
		$scope.scene.add( plane );
		
		var stickPlane = plane.clone();
		stickPlane.name = "stickHelpPlane-y";
		stickPlane.material = plane.material.clone();
		$scope.stickHelpPlanes.y = stickPlane;
		stickPlane.visible = false;
		$scope.scene.add( stickPlane );
		
		//piano z
		var geometry = new THREE.PlaneGeometry( $scope.gridSize.w, $scope.referenceSize.y);
		var material = new THREE.MeshBasicMaterial( {color: 0xE67E22, side: THREE.DoubleSide,transparent:true,opacity:0.3} );
		var plane = new THREE.Mesh( geometry, material );
		plane.position.z = cloneMesh.position.z;
		plane.position.y = cloneMesh.position.y;
		plane.name = "helpPlane-z";
		$scope.helpPlanes.z = plane;
		plane.visible = false;
		$scope.scene.add( plane );
		
		var stickPlane = plane.clone();
		stickPlane.name = "stickHelpPlane-z";
		stickPlane.material = plane.material.clone();
		$scope.stickHelpPlanes.z = stickPlane;
		stickPlane.visible = false;
		$scope.scene.add( stickPlane );
		
		$scope.render();
	}
		
	$scope.init = function(objects,gridSize){
		$scope.gridSize = gridSize;
		$scope.previewAreaSizes = {
			w : $("#align-panel .preview-area").width(),
			h : $("#align-panel .preview-area").height()
		};
		
		$scope.selectedObjects = [];
		$scope.initialPositions = [];
		
		$scope.scene = new THREE.Scene();
		$scope.scene.fog = null;
		$scope.camera = new THREE.PerspectiveCamera(45, $scope.previewAreaSizes.w/$scope.previewAreaSizes.h, 1, 100000);
		$scope.renderer = new THREE.WebGLRenderer( { antialias: true,preserveDrawingBuffer:false } ); 
		$scope.camera.position.set( 0, 200, 400 );
		$scope.camera.lookAt( new THREE.Vector3() );
		$scope.scene.add($scope.camera);
		$scope.lightPositions = [
			[0, 10000, 0], 		//sole
			[0, -10000, 0]		//inferi
		];

		$scope.grid = new THREE.Workplane( $scope.gridSize, $scope.gridStep, $scope.$parent.loadedFonts["lato-regular"] );
		$scope.grid.position.y = -1;
		$scope.helpPlanes = {
			x : null,
			y : null,
			z : null
		};
		
		$scope.stickHelpPlanes = {
			x : null,
			y : null,
			z : null
		};
		$scope.axishelper = new THREE.AlignAxisHelper(50,$scope.camera,$scope.$parent.loadedFonts["lato-regular"]);
		
			
		_.each($scope.lightPositions,function(position,index){
			var light = new THREE.DirectionalLight( 0xffffff,0.5-(index*0.02));
			
			if(index == 0){
				light.castShadow = true;
			}else{
				light.castShadow = false;
			}
			light.shadow.camera.visible = true;		
			light.shadow.camera.left = -$scope.previewAreaSizes.w/2;
			light.shadow.camera.right = $scope.previewAreaSizes.w/2;
			light.shadow.camera.top = $scope.previewAreaSizes.w/2;
			light.shadow.camera.bottom = -$scope.previewAreaSizes.w/2;
			light.position.set( position[0], position[1], position[2] );
			light.shadow.camera.near = 200;
			light.shadow.camera.far = $scope.camera.far;
			light.shadow.camera.fov = 50;
			light.shadow.bias = 0;
			light.shadow.mapSize.width = 2048;
			light.shadow.mapSize.height = 2048;
			
			$scope.scene.add(light);	
			//$scope.directionScene.add(light);	
		});
		$scope.ambientLight = new THREE.AmbientLight( 0x5A5A5A ); // soft white light
		$scope.directionAmbientLight = new THREE.AmbientLight( 0x5A5A5A ); // soft white light
		$scope.steadyLight = new THREE.DirectionalLight( 0xffffff,0.3);
		$scope.steadyLight.position.copy($scope.camera.position);
		$scope.scene.add($scope.axishelper);
		
		
		$scope.scene.add($scope.steadyLight);
		$scope.scene.add($scope.ambientLight);
		$scope.scene.add($scope.grid);
		//$scope.scene.add($scope.axisHelper);
		$scope.renderer.setClearColor( 0xffffff );
		if(sniff.mobile != null){
			$scope.renderer.setPixelRatio( 1 );
		}else{
			$scope.renderer.setPixelRatio( window.devicePixelRatio );
		}
		$scope.renderer.setSize($scope.previewAreaSizes.w, $scope.previewAreaSizes.h );
		
		$scope.controls = new THREE.OrbitControls( $scope.camera, $scope.renderer.domElement );
		$scope.controls.enableDamping = false;
		$scope.controls.dampingFactor = 1;
		$scope.controls.enableZoom = true;
		$scope.controls.enableKeys = false;
		$scope.controls.addEventListener( 'change', function(event){
			_.each($scope.axishelper.children,function(child,index){
				var zoom = ($scope.controls && typeof $scope.controls.getZoomConstraint === 'function') ? 1/$scope.controls.getZoomConstraint() : 1;
				var bb = $scope.getBoundingBox(child);
				var childSizes = bb.max.sub(bb.min);

				child.rotation.x = $scope.camera.rotation.x;
				child.rotation.y = $scope.camera.rotation.y;
				child.rotation.z = $scope.camera.rotation.z;
				child.scale.set(zoom,zoom,zoom);
				if(index == 1){
					child.position.y = $scope.axishelper.size + childSizes.y/2 + 3;
				}else{
					child.position.y = childSizes.y/2;	
				}
				
				
			});
			$scope.render();
		} );

		$scope.$on("stopAnimation", function(event){
			$scope.stopAnimation();
		} );

		window.addEventListener( 'resize', $scope.resizePreviewArea, false );		
		$("#align-panel .preview-area .canvas").empty().append( $scope.renderer.domElement );
		
		// Inizializza stato visibilità background (visibile di default)
		$scope.backgroundVisible = true;
		
		// Listener per aggiornare le immagini di sfondo quando vengono applicate
		$scope.$on('backgroundImagesUpdated', function(event, data) {
			// Verifica che il tool sia completamente inizializzato prima di applicare le immagini
			if(typeof window.applyBackgroundImagesToPreview === 'function' && $scope.scene && $scope.grid) {
				window.applyBackgroundImagesToPreview($scope, $scope.grid, null, $scope.gridSize);
				// Ripristina la visibilità in base allo stato corrente
				if(!$scope.backgroundVisible) {
					$scope.toggleBackgroundVisibility();
				}
			}
		});
		
		// Applica immagini di sfondo alla preview 3D
		// Nota: align usa $scope.grid invece di $scope.gridHelper
		if(typeof window.applyBackgroundImagesToPreview === 'function') {
			window.applyBackgroundImagesToPreview($scope, $scope.grid, null, $scope.gridSize);
		}
		
		// Funzione per mostrare/nascondere le immagini di sfondo
		// Nasconde/mostra solo le immagini, non la griglia
		$scope.toggleBackgroundVisibility = function() {
			$scope.backgroundVisible = !$scope.backgroundVisible;
			
			if($scope.horizontalImagePlane && $scope.horizontalImagePlane.material) {
				if($scope.backgroundVisible && $scope.horizontalImagePlane._originalOpacity !== undefined) {
					$scope.horizontalImagePlane.material.opacity = $scope.horizontalImagePlane._originalOpacity;
				} else {
					$scope.horizontalImagePlane.material.opacity = 0;
				}
			}
			
			if($scope.verticalImagePlane && $scope.verticalImagePlane.material) {
				if($scope.backgroundVisible && $scope.verticalImagePlane._originalOpacity !== undefined) {
					$scope.verticalImagePlane.material.opacity = $scope.verticalImagePlane._originalOpacity;
				} else {
					$scope.verticalImagePlane.material.opacity = 0;
				}
			}
			
			$scope.render();
		};
		
		// Funzione per nascondere il background (quando si tiene premuto)
		// Nasconde solo le immagini di sfondo, non la griglia
		$scope.hideBackground = function() {
			$scope.backgroundVisible = false;
			
			// Nascondi solo le immagini se esistono
			if($scope.horizontalImagePlane && $scope.horizontalImagePlane.material) {
				$scope.horizontalImagePlane.material.opacity = 0;
			}
			
			if($scope.verticalImagePlane && $scope.verticalImagePlane.material) {
				$scope.verticalImagePlane.material.opacity = 0;
			}
			
			$scope.render();
		};
		
		// Funzione per mostrare il background (quando il pulsante è rilasciato)
		// Mostra solo le immagini di sfondo, la griglia rimane sempre visibile
		$scope.showBackground = function() {
			$scope.backgroundVisible = true;
			
			// Mostra solo le immagini se esistono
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
		
		// Funzione per nascondere gli oggetti/solidi (quando si tiene premuto)
		$scope.hideObject = function() {
			if($scope.selectedObjects && $scope.selectedObjects.length > 0) {
				_.each($scope.selectedObjects, function(mesh) {
					if(mesh) {
						mesh.visible = false;
					}
				});
			}
			$scope.render();
		};
		
		// Funzione per mostrare gli oggetti/solidi (quando il pulsante è rilasciato)
		$scope.showObject = function() {
			if($scope.selectedObjects && $scope.selectedObjects.length > 0) {
				_.each($scope.selectedObjects, function(mesh) {
					if(mesh) {
						mesh.visible = true;
					}
				});
			}
			$scope.render();
		};
		
		_.each(objects,function(mesh,index){
			var cloneMesh = mesh.clone();
			cloneMesh.material = $scope.cloneAlignPreviewMaterialSet(
				mesh.material,
				(index == 0) ? $scope.selectionColor : $scope.startingColor
			);
			
			if(index == 0){
				$scope.referenceBB = $scope.getBoundingBox(cloneMesh);
				$scope.referenceSize = $scope.referenceBB.max.sub($scope.referenceBB.min);
			}
			
			cloneMesh.position.add(mesh.parent.position.clone());
			
			$scope.scene.add(cloneMesh);
			$scope.selectedObjects.push(cloneMesh);
			$scope.initialPositions.push(cloneMesh.position.clone());
			$scope.computeHelpPlanes();
		});
		
		$scope.highlightPlanes = function(axis,side){
			var plane = $scope.scene.getObjectByName("helpPlane-"+axis);
			var stickPlane = $scope.scene.getObjectByName("stickHelpPlane-"+axis);
			var cloneMesh = $scope.selectedObjects[$scope.referenceObjectIndex];
			$scope.referenceMesh = $scope.selectedObjects[$scope.referenceObjectIndex];
			
			switch(side){
				case "center":
					switch(axis){
						case "x":
							plane.position.x = cloneMesh.position.x;
							plane.position.y = cloneMesh.position.y;
							break;	
						case "y":
							plane.position.y = cloneMesh.position.y;
							plane.position.z = cloneMesh.position.z;
							break;
						case "z":
							plane.position.z = cloneMesh.position.z;
							plane.position.y = cloneMesh.position.y;
							break;
					}
					plane.visible = true;
					stickPlane.visible = false;
					break;
				case "left":
					plane.position.x = cloneMesh.position.x - ($scope.referenceSize.x/2);
					plane.position.y = cloneMesh.position.y;
					plane.visible = true;
					stickPlane.visible = false;
					break;
				case "right":
					plane.position.x = cloneMesh.position.x + ($scope.referenceSize.x/2);
					plane.position.y = cloneMesh.position.y;
					plane.visible = true;
					stickPlane.visible = false;
					break;
				case "top":
					plane.position.y = cloneMesh.position.y + ($scope.referenceSize.y/2);
					plane.position.z = cloneMesh.position.z;
					plane.visible = true;
					stickPlane.visible = false;
					break;
				case "bottom":
					plane.position.y = cloneMesh.position.y - ($scope.referenceSize.y/2);
					plane.position.z = cloneMesh.position.z;
					plane.visible = true;
					stickPlane.visible = false;
					break;
				case "front":
					plane.position.z = cloneMesh.position.z + ($scope.referenceSize.z/2);
					plane.position.y = cloneMesh.position.y;
					plane.visible = true;
					stickPlane.visible = false;
					break;
				case "back":
					plane.position.z = cloneMesh.position.z - ($scope.referenceSize.z/2);
					plane.position.y = cloneMesh.position.y;
					plane.visible = true;
					stickPlane.visible = false;
					break;
				case "stick":
					switch(axis){
						case "x":
							var faces = {
								"left" 	: false,
								"right"	: false
							}
						
							_.each($scope.selectedObjects,function(mesh,index){
								if(index != $scope.referenceObjectIndex){
									var left  = Math.abs(mesh.position.x - ( $scope.referenceMesh.position.x - ($scope.referenceSize.x / 2) ));
									var right = Math.abs(mesh.position.x - ( $scope.referenceMesh.position.x + ($scope.referenceSize.x / 2) ));
									
									if(left <= right){
										faces.left = true;
									}else{
										faces.right = true;
									}
								}
							});
							
							if(faces.left && faces.right){
								plane.position.x = cloneMesh.position.x - ($scope.referenceSize.x/2);
								plane.position.y = cloneMesh.position.y;
								plane.visible = true;
								
								stickPlane.position.x = cloneMesh.position.x + ($scope.referenceSize.x/2);
								stickPlane.position.y = cloneMesh.position.y;
								stickPlane.visible = true;
							}else if(faces.left){
								plane.position.x = cloneMesh.position.x - ($scope.referenceSize.x/2);
								plane.position.y = cloneMesh.position.y;
								plane.visible = true;
							}else if(faces.right){
								plane.position.x = cloneMesh.position.x + ($scope.referenceSize.x/2);
								plane.position.y = cloneMesh.position.y;
								plane.visible = true;
							}else{
								plane.visible = false;
								stickPlane.visible = false;
							}
							
							break;	
						case "y":
							var faces = {
								"top" 		: false,
								"bottom"	: false
							}
						
							_.each($scope.selectedObjects,function(mesh,index){
								if(index != $scope.referenceObjectIndex){
									var top 	= Math.abs(mesh.position.y - ( $scope.referenceMesh.position.y + ($scope.referenceSize.y / 2) ));
									var bottom 	= Math.abs(mesh.position.y - ( $scope.referenceMesh.position.y - ($scope.referenceSize.y / 2) ));
								
									if(top <= bottom){
										faces.top = true;
									}else{
										faces.bottom = true;
									}
								}
							});
							
							if(faces.top && faces.bottom){
								plane.position.y = cloneMesh.position.y + ($scope.referenceSize.y/2);
								plane.position.z = cloneMesh.position.z;
								plane.visible = true;
								
								stickPlane.position.y = cloneMesh.position.y - ($scope.referenceSize.y/2);
								stickPlane.position.z = cloneMesh.position.z;
								stickPlane.visible = true;
							}else if(faces.top){
								plane.position.y = cloneMesh.position.y + ($scope.referenceSize.y/2);
								plane.position.z = cloneMesh.position.z;
								plane.visible = true;
							}else if(faces.bottom){
								plane.position.y = cloneMesh.position.y - ($scope.referenceSize.y/2);
								plane.position.z = cloneMesh.position.z;
								plane.visible = true;
							}else{
								plane.visible = false;
								stickPlane.visible = false;
							}
							
							break;
						case "z":
							var faces = {
								"front"	: false,
								"back"	: false
							}
						
							_.each($scope.selectedObjects,function(mesh,index){
								if(index != $scope.referenceObjectIndex){
									var front = Math.abs(mesh.position.z - ( $scope.referenceMesh.position.z + ($scope.referenceSize.z / 2) ));
									var back  = Math.abs(mesh.position.z - ( $scope.referenceMesh.position.z - ($scope.referenceSize.z / 2) ));
									
									if(front <= back){
										faces.front = true;
									}else{
										faces.back = true;
									}
								}
							});
							
							if(faces.front && faces.back){
								plane.position.z = cloneMesh.position.z + ($scope.referenceSize.z/2);
								plane.position.y = cloneMesh.position.y;
								plane.visible = true;
								
								stickPlane.position.z = cloneMesh.position.z - ($scope.referenceSize.z/2);
								stickPlane.position.y = cloneMesh.position.y;
								stickPlane.visible = true;
							}else if(faces.front){
								plane.position.z = cloneMesh.position.z + ($scope.referenceSize.z/2);
								plane.position.y = cloneMesh.position.y;
								plane.visible = true;
							}else if(faces.back){
								plane.position.z = cloneMesh.position.z - ($scope.referenceSize.z/2);
								plane.position.y = cloneMesh.position.y;
								plane.visible = true;
							}else{
								plane.visible = false;
								stickPlane.visible = false;
							}
							
							break;
					}
					break;
				default:
					plane.visible = false;
					stickPlane.visible = false;
					break;
			}
			$scope.render();
			
		}
		
		//listeners per la preview
		$(".align-radios .hover-sensible").on("mouseenter",function(){
			$(this).closest(".align-radios").find(".plane-preview").removeClass("eyeActive");
			$(this).closest(".radio").find(".plane-preview").addClass("eyeActive");
			var axis = $(this).closest(".radio").data("axis");
			var side = $(this).closest(".radio").data("side");
			$scope.highlightPlanes(axis,side);
		});
		
		$(".align-radios").on("mouseleave",function(){
			$(this).find(".plane-preview").removeClass("eyeActive");
			var axis = $(this).data("axis");
			var plane = $scope.scene.getObjectByName("helpPlane-"+axis);
			var stickPlane = $scope.scene.getObjectByName("stickHelpPlane-"+axis);
			plane.visible = false;
			stickPlane.visible = false;
			$scope.render();
			//console.log($(this).data());
		});
		
		$(".align-radios .radio .plane-preview").on("touchstart mousedown",function(event){
			event.preventDefault();
			
			var axis = $(this).closest(".radio").data("axis");
			var side = $(this).closest(".radio").data("side");
			
			if(!$(this).hasClass("eyeActive")){
				$(this).closest(".align-radios").find(".plane-preview").removeClass("eyeActive");
				$(this).addClass("eyeActive");
				$scope.highlightPlanes(axis,side);
			}else{
				$scope.turnOffEyes();
			}
		});
		
		$(".align-radios .radio .plane-preview").on("blur",function(){
			$scope.turnOffEyes();
		});

		$.material.init();
		$scope.$broadcast("$$rebind::alignBurp");
		$rootScope.$broadcast("$$rebind::mainBurp");
	}
	
	$scope.turnOffEyes = function(){
		$(".plane-preview").removeClass("eyeActive");
		_.each($scope.axes,function(axis){
			var plane = $scope.scene.getObjectByName("helpPlane-"+axis);
			var stickPlane = $scope.scene.getObjectByName("stickHelpPlane-"+axis);
			plane.visible = false;
			stickPlane.visible = false;	
		});
		
		$scope.render();
	}
	
	$scope.$on("initAlign",function(e,params){
		$scope.init(params.objects,params.gridSize);
	});
	
	$scope.ok = function(){
		
		$scope.$parent.selectedObjects = [];
		$scope.$parent.selectionGroup.flush();
		$scope.$parent.transformer.detach();
		
		_.each($scope.selectedObjects,function(obj){
			var sceneObj = $scope.$parent.scene.getObjectByName(obj.name,true);
			sceneObj.position.copy(obj.position.clone());
			$scope.$parent.selectedObjects.push(sceneObj);
			
		});
		$scope.initHistory();
		$scope.cancel();
	}
	
	$scope.cancel = function(){
		// Ferma l'animazione
		$scope.stopAnimation();
		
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
		$scope.grid = null;
		$scope.horizontalImagePlane = null;
		$scope.verticalImagePlane = null;
		$scope.referenceBB = null;
		$scope.referenceSize = null;
		
		$scope.selectedObjects = [];
		$scope.referenceObjectIndex = 0;
		$scope.initialPositions = [];
		$rootScope.$broadcast("reactivateMain",{"select":true});
		
		$("#align-panel").removeClass("animated2").addClass("animated2 fadeOutUp");
		$("#align-panel").on('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend', function(){
			$("#align-panel").removeClass("on animated2 fadeOutUp fadeInDown");
			$("#align-panel").off('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend');
			$(".radio-x input,radio-y input,.radio-z input").prop("checked",false);
			$(".radio-x input").first().prop("checked",true);
			$(".radio-y input").first().prop("checked",true);
			$(".radio-z input").first().prop("checked",true);
		});	
	}
});
	
	
