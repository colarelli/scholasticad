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

sugarcadApp.controller('replicaController',function($scope, $rootScope,localStorageService,$http,$timeout){
	
	$scope.selectedObjects = [];
	$scope.referenceObjectIndex = 0;
	$scope.gridSize = {		//dimensioni della griglia (in decimi di mm)
		x:250,
		y:200,
		z:200
	};
	$scope.gridStep = 1;
	$scope.initialPositions = [];
	$scope.referenceBB = null;
	$scope.referenceSize = null;
	$scope.selectionColor = new THREE.Color("rgb(236,196,90)");
	$scope.startingColor = new THREE.Color("rgb(138,210,230)");		
	$scope.replicaType = "grid";
	$scope.referenceMesh = null;
	$scope.originalMesh = null;
	$scope.replicaHelper = null;
	$scope.startingPosition = new THREE.Vector3();
	$scope.helperPrevSizes = new THREE.Vector3();
	$scope.tmpReplicas = [];
	$scope.maxes = {};
	$scope.unwatch = null;


	$scope.replicaModel = {
		"selected" 		: null,
		"types"			: {
			"grid" : {
				"label" : ScholastiCADI18n.t("replica.type.grid"),
				"params" : {
					num : {
						x : 1,
						y : 0,
						z : 1
					},
					gap : {
						x : 0,
						y : 0,
						z : 0
					}
				}
			},
			"circle" : {
				"label" : ScholastiCADI18n.t("replica.type.circle"),
				"params" : {
					gap : {
						x : 0,
						y : 0,
						z : 0
					},
					levels : 1,
					arc : 360,
					num : 0,
					radius : 10,
					keepRotation : false
				}
			},
		},
		"rotation" : {
			x : 0,
			y : 0,
			z : 0
		},
		"link" : true,
		"follow" : false,
		"transformations" : []
	};
	$scope.originalParameters = null;

	$scope.init = function(object,model){

		//aggiungo la mesh di riferimento
		var mesh = object;
		$scope.originalMesh = object.clone();
		$scope.originalMesh.geometry = object.geometry.clone();
		//cloneMesh.material = mesh.material.clone();
		
		$scope.referenceBB = $scope.getBoundingBox(object);
		$scope.referenceMesh = object;
		$scope.referenceSize =  $scope.computeMeshSizes($scope.referenceMesh);
		$scope.referenceMesh.material.color.set($scope.selectionColor.clone());
		
		$scope.startingPosition = $scope.referenceMesh.position.clone();
	
		


		//aggiorno il model e forzo un watch per fare il render
		$timeout(function(){

			if(model != null){
				_.each(model.replicas,function(replica){
					$scope.$parent.deleteObject(replica);
				});

				$scope.replicaModel = model.model;
				$scope.replicaHelper = new THREE.ReplicaHelper(
					superClone($scope.replicaModel),
					$scope.referenceMesh,
					true
				);
				$scope.helperPrevSizes = $scope.computeMeshSizes($scope.replicaHelper);
				$scope.$parent.scene.remove($scope.$parent.scene.getObjectByName("replica-helper",true));
				$scope.$parent.scene.add($scope.replicaHelper);
				$scope.addWatcher(true);
			}else{
				$scope.replicaModel = {
					"selected" 		: "grid",
					"types"			: {
						"grid" : {
							"label" : ScholastiCADI18n.t("replica.type.grid"),
							"params" : {
								num : {
									x : 1,
									y : 1,
									z : 1
								},
								gap : {
									x : $scope.formatNumber($scope.referenceSize.x,1),
									y : $scope.formatNumber($scope.referenceSize.y,1),
									z : $scope.formatNumber($scope.referenceSize.z,1)
								}
							}
						},
						"circle" : {
							"label" : ScholastiCADI18n.t("replica.type.circle"),
							"params" : {
								gap : {
									x : $scope.formatNumber($scope.referenceSize.x,1),
									y : $scope.formatNumber($scope.referenceSize.y,1),
									z : $scope.formatNumber($scope.referenceSize.z,1) 
								},
								levels : 1,
								arc : 360,
								num : 1,
								radius : $scope.referenceSize.x,
								keepRotation : false
							}
						},
					},
					"rotation" : {
						x : 0,
						y : 0,
						z : 0
					},
					"link" : true,
					"follow" : false,
					"transformations" : []
				};
				//aggiungo l'helper per la replica
				$scope.replicaHelper = new THREE.ReplicaHelper(
					superClone($scope.replicaModel),
					$scope.referenceMesh
				);

				$scope.helperPrevSizes = $scope.computeMeshSizes($scope.replicaHelper);

				$scope.$parent.scene.add($scope.replicaHelper);
				$scope.addWatcher();

			}
			$scope.originalParameters = superClone($scope.replicaModel);
			$scope.burp();
	        
		},0);
	}
	$scope.burp = function(){
		$rootScope.$broadcast("$$rebind::" + "replicaBurp");
	}
	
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
		$scope.camera.aspect = $("#replica-panel .preview-area").width()/$("#replica-panel .preview-area").height();
		$scope.camera.updateProjectionMatrix();
		$scope.renderer.setSize( $("#replica-panel .preview-area").width(), $("#replica-panel .preview-area").height() );
		if($scope.scene != null){
			$scope.render();	
		}
	}

	//calcola le dimensioni del boundingbox della mesh
	$scope.computeMeshSizes = function(mesh){
		var workableBox = $scope.getBoundingBox(mesh);
		
	    return workableBox.max.sub(workableBox.min);
	}
	
	$scope.getBoundingBox = function(mesh){
		mesh.geometry.computeBoundingBox();
		var workableBox = mesh.geometry.boundingBox.clone();
	    workableBox.applyMatrix4(mesh.matrixWorld);
	    
	    return workableBox;
	}

	$scope.zoomGrid = function(dir){
		$scope.startAnimation();
		$scope.controls.zoomStep(dir);
	}

	$scope.goHome = function(){
		$scope.startAnimation();
		$scope.controls.rotateStep("H");
	}

	$scope.updateHelper = function(model,rotdiff){
		$scope.replicaHelper.update(model,rotdiff);
		$scope.replicaHelper.position.add($scope.referenceMesh.parent.position.clone());
		$scope.$parent.render();
	}

	$scope.iterate = function(obj){
    	for(var key in obj){
	    	if(typeof(obj[key]) == "object"){
            	obj[key] = $scope.iterate(obj[key]);
        	}
			else{
				if(!isNaN(parseFloat(obj[key]))){
					obj[key] = parseFloat(obj[key]);
				}	
        	}
    	}
    	
    	return obj;
	}

	$scope.inputRangeReset = function(index,value){
		$timeout(function(){
			angular.element("#"+index).val(value);
		},0);
	}

	$scope.computeMaxes = function(){
		$scope.maxes.columns = parseInt(Math.ceil($scope.$parent.gridSize.w / $scope.replicaModel.types.grid.params.gap.x));
		$scope.maxes.rows = parseInt(Math.ceil($scope.$parent.gridSize.h / $scope.replicaModel.types.grid.params.gap.z));
		$scope.maxes.levels = parseInt(Math.ceil(($scope.$parent.maxPlaneHeight - $scope.referenceSize.y) / $scope.replicaModel.types.grid.params.gap.y));
		$scope.maxes.distanceRows = parseInt(Math.ceil(($scope.$parent.gridSize.h - $scope.referenceSize.z) / ($scope.replicaModel.types.grid.params.num.z - 1) ));
		$scope.maxes.distanceColumns = parseInt(Math.ceil(($scope.$parent.gridSize.w - $scope.referenceSize.x) / ($scope.replicaModel.types.grid.params.num.x - 1) ));
		$scope.maxes.distanceLevels = parseInt(($scope.$parent.maxPlaneHeight - $scope.referenceSize.y) / ($scope.replicaModel.types.grid.params.num.y - 1) );
		$scope.maxes.radius = Math.min(parseInt(($scope.$parent.gridSize.h - $scope.referenceSize.z)/2) , parseInt(($scope.$parent.gridSize.w - $scope.referenceSize.x)/2));

		if(isNaN($scope.maxes.distanceRows)){
			$scope.maxes.distanceRows = $scope.$parent.gridSize.h;
		}
		if(isNaN($scope.maxes.distanceColumns)){
			$scope.maxes.distanceColumns = $scope.$parent.gridSize.w;
		}
		if(isNaN($scope.maxes.distanceLevels)){
			$scope.maxes.distanceLevels = $scope.$parent.maxPlaneHeight;
		}
	}
    
    $scope.addWatcher = function(force) {
        $scope.unwatch = $scope.$watch('replicaModel', function(newValue,oldValue) {
        	
        	newValue = $scope.iterate(newValue);
			if($scope.$parent.scene){
				if(!angular.equals(newValue, oldValue) || force) {
					var rotDiff = new THREE.Euler(
						THREE.Math.degToRad(newValue.rotation.x - oldValue.rotation.x),
						THREE.Math.degToRad(newValue.rotation.y - oldValue.rotation.y),
						THREE.Math.degToRad(newValue.rotation.z - oldValue.rotation.z),
						"XYZ"
					);

					

					if(newValue.follow){
						$scope.referenceMesh.geometry.applyMatrix(
							new THREE.Matrix4().compose(
								new THREE.Vector3(0,0,0),
								new THREE.Quaternion().setFromEuler(
									new THREE.Euler(
										rotDiff.x,
										rotDiff.y,
										rotDiff.z,
										"XYZ"
									)
								),
								new THREE.Vector3(1,1,1)
							)
						);

						$scope.referenceMesh.updateMatrix();
						$scope.referenceMesh.geometry.computeBoundingBox();
						$scope.referenceMesh.geometry.center();
						
					}

					$scope.referenceSize = $scope.computeMeshSizes($scope.referenceMesh);
					
	
					
					var boxH = new THREE.BoxHelper( $scope.referenceMesh, 0xff0000 );
					var referenceMeshBB = $scope.getBoundingBox(boxH);
					
					$scope.updateHelper(newValue,rotDiff);

					var meshSizes = $scope.referenceSize;
					var box = new THREE.BoxHelper( $scope.replicaHelper, 0xff0000 );

					var gridOrigin = $scope.referenceMesh.position.clone();

					$scope.replicaHelper.position.copy(gridOrigin);

					var offsets = new THREE.Vector3();
					var helperBB = $scope.getBoundingBox($scope.replicaHelper);
					var helperSizes = $scope.computeMeshSizes($scope.replicaHelper);
					
					var helperBBCoords = $scope.getBoundingBox(box);
					helperBBCoords.max.add(meshSizes.clone().divideScalar(2));
					helperBBCoords.min.sub(meshSizes.clone().divideScalar(2));

					var bounds = {
						max : new THREE.Vector3(
							$scope.$parent.gridSize.w/2,
							$scope.$parent.maxPlaneHeight,
							$scope.$parent.gridSize.h/2
						),
						min : new THREE.Vector3(
							-$scope.$parent.gridSize.w/2,
							0,
							-$scope.$parent.gridSize.h/2
						)
					}



					var helperCoords = {
						max : new THREE.Vector3(
							gridOrigin.x + helperSizes.x,
							gridOrigin.y + helperSizes.y,
							gridOrigin.z + helperSizes.z
						),
						min : new THREE.Vector3(
							gridOrigin.x,
							gridOrigin.y,
							gridOrigin.z
						)
					}

					helperSizes.add(meshSizes);


					//controllo se spostare la griglia
					if(helperBBCoords.max.x > bounds.max.x){
						offsets.x = bounds.max.x - helperBBCoords.max.x;
					}

					if(helperBBCoords.min.x < bounds.min.x){
						offsets.x = bounds.min.x - helperBBCoords.min.x;
					}

					if(helperBBCoords.max.y > bounds.max.y){
						offsets.y = bounds.max.y - helperBBCoords.max.y;
					}

					if(helperBBCoords.min.y < bounds.min.y){
						offsets.y = bounds.min.y - helperBBCoords.min.y;
					}

					if(helperBBCoords.max.z > bounds.max.z){
						offsets.z = bounds.max.z - helperBBCoords.max.z;
					}

					if(helperBBCoords.min.z < bounds.min.z){
						offsets.z = bounds.min.z - helperBBCoords.min.z;
					}

					//console.log(offsets);

					
					if( (helperSizes.x > $scope.$parent.gridSize.w) || (helperSizes.z > $scope.$parent.gridSize.h) || (helperSizes.y > $scope.$parent.maxPlaneHeight) ){
						$scope.replicaModel = oldValue;
						$scope.updateHelper(oldValue,rotDiff,true);

						$scope.replicaHelper.position.copy($scope.referenceMesh.position.clone());
					}else{
						//var newOffsets = $scope.referenceMesh.position.clone().add(offsets);
						var newOffsets = $scope.startingPosition.clone().add(offsets);
						$scope.referenceMesh.position.copy(newOffsets);
						$scope.replicaHelper.position.copy(newOffsets);
					}
					//console.log(helperBB);
					


					var hotPoints = $scope.replicaHelper.getHotPoints();
					_.each($scope.tmpReplicas,function(replica){
						$scope.$parent.deleteObject(replica);
					});
					$scope.tmpReplicas = [];

					//var plane = new THREE.Plane(new THREE.Vector3(0,1,0));
					//console.log(plane.normal);
					var model = $scope.replicaModel;


					_.each(hotPoints,function(points,indexOuter){
						_.each(points,function(point,index){

							
							var meshClone = $scope.referenceMesh.clone();
							meshClone.geometry.dispose();
							meshClone.geometry = $scope.referenceMesh.geometry.clone();
							meshClone.material = $scope.referenceMesh.material.clone();
							meshClone.material.color.set($scope.startingColor.clone());
							meshClone.position.copy(point).add($scope.referenceMesh.position.clone());
							meshClone.name += "_replica_"+indexOuter+"_"+index;
							
							if($scope.replicaModel.selected == "circle" && $scope.replicaModel.types["circle"].params.keepRotation){
								var indexForRotation = index;
								if(indexOuter > 0){
									indexForRotation--;
								}

								var num = $scope.replicaModel.types["circle"].params.num;
								var angle = $scope.replicaModel.types["circle"].params.arc / num;
								var rot = -(THREE.Math.degToRad((indexForRotation+1) * angle));

							

								meshClone.geometry.applyMatrix(
									new THREE.Matrix4().compose(
										new THREE.Vector3(0,0,0),
										new THREE.Quaternion().setFromAxisAngle($scope.replicaHelper.basePlane.normal,rot),
										new THREE.Vector3(1,1,1)
									)
								);

								
							}

							$scope.tmpReplicas.push(meshClone);
							$scope.$parent.scene.add(meshClone);
						});
					});
					$scope.helperPrevSizes = helperSizes;
					$scope.$parent.updateProjections($scope.referenceMesh);
					$scope.$parent.updateWireframes($scope.referenceMesh);
					$scope.$parent.render();
					$scope.unwatch();
	                $scope.addWatcher();
	                $scope.computeMaxes();
	            }
			}
		},true);
    }



	$scope.placeReplica = function(){
		var toDel = $scope.scene.getObjectByName("replica-helper");
		$scope.$parent.deleteObject(toDel);
		var label = $scope.referenceMesh.name;

		if($scope.replicaModel.link){
			if(!$scope.$parent.replicas.hasOwnProperty(label)){
				$scope.$parent.replicas[label] = {
					model : superClone($scope.replicaModel),
					replicas : []
				}
			}
			$scope.$parent.replicas[label].replicas = [];
		};

		_.each($scope.tmpReplicas,function(mesh){

			var oldObject = mesh;
			var newObject = mesh.clone();
			newObject.geometry = mesh.geometry.clone();
			newObject.geometry.type = mesh.geometry.type;
			
			newObject.scale.copy(oldObject.scale.clone());
			newObject.rotation.copy(oldObject.rotation.clone());
			newObject.transformations = [];
			newObject.children = [];
			
			var params = [];
			if(mesh.geometry.hasOwnProperty("parameters")){
				if(!newObject.geometry.hasOwnProperty("parameters")){
					newObject.geometry.parameters = [];
				}
				for(paramName in mesh.geometry.parameters){
					newObject.geometry.parameters[paramName] = mesh.geometry.parameters[paramName];
				}
			}

			if(oldObject.geometry.type == "TextGeometry"){
				newObject.geometry.textParams = {
					font			: $scope.$parent.loadedFonts[$scope.referenceMesh.geometry.textParams.font],
					size			: $scope.referenceMesh.geometry.textParams.size,
					height			: $scope.referenceMesh.geometry.textParams.height,
					curveSegments	: $scope.referenceMesh.geometry.textParams.curveSegments,
					bevelEnabled	: $scope.referenceMesh.geometry.textParams.bevelEnabled,
					bevelThickness	: $scope.referenceMesh.geometry.textParams.bevelThickness,
					bevelSize		: $scope.referenceMesh.geometry.textParams.bevelSize
				};
			}
			
			if(oldObject.geometry.type == "BooledGeometry" || oldObject.geometry.type == "ImportedGeometry"){
				newObject.traverse(function(child){
					var originalChild = $scope.$parent.scene.getObjectByName(child.name,true);
					child.rawTransform = $scope.referenceMesh.rawTransform;
					child.hole = $scope.referenceMesh.hole;
					child.originalHex = $scope.referenceMesh.originalHex.clone();
				});
			}
			
			if(newObject.geometry.type == "HammeredGeometry"){
				newObject.children = [];
			}
			
			if(oldObject.geometry.type == "ExtrudeGeometry"){
				var params = [];
				
				var shapeSources = JSON.parse($scope.referenceMesh.geometry.shapeSources);
				var directionSources = JSON.parse($scope.referenceMesh.geometry.directionSources);
				var drawAreaSizes = $scope.referenceMesh.geometry.drawAreaSizes;
				var curveType = $scope.referenceMesh.geometry.curveType;
				var geometryParams = $scope.$parent.computeExtrudeParams(shapeSources,directionSources,drawAreaSizes,curveType);
				
				params.push(geometryParams.shape);
				params.push(geometryParams.extrudeSettings);

				
				
				newObject.geometry.slicesSources = $scope.referenceMesh.geometry.slicesSources;
				newObject.geometry.shapeSources = $scope.referenceMesh.geometry.shapeSources;
				newObject.geometry.directionSources = $scope.referenceMesh.geometry.directionSources;
				newObject.geometry.drawAreaSizes = drawAreaSizes;
				newObject.geometry.curveType = curveType;
				newObject.geometry.center();
				
			}else if(oldObject.geometry.type == "FreehandGeometry"){
				newObject.geometry.curvePoints = $scope.referenceMesh.geometry.curvePoints;
				newObject.geometry.center();
			}else if(oldObject.geometry.type == "LatheGeometry"){
				newObject.geometry.slicesSources = $scope.referenceMesh.geometry.slicesSources;
			}
			
			newObject.hole = $scope.referenceMesh.hole;
			newObject.material = $scope.referenceMesh.material.clone();
			newObject.originalHex = $scope.referenceMesh.originalHex.clone();
			newObject.material.color = $scope.referenceMesh.originalHex.clone();


			if($scope.replicaModel.link){
				newObject.replicaOf = $scope.referenceMesh.name;
				var exploded = newObject.name.split("_");
				newObject.replicaCoords = {
					level : exploded[2],
					num : exploded[3]
				}

				$scope.referenceMesh.replicaMaster = true;

				var meshHex = newObject.material.color.getHexString();
				var chromaColor = chroma('#'+meshHex);

				if(chromaColor.luminance() <= 0.5){
					var replicaHex = chroma('#'+meshHex).brighten(1.5).rgb();
				}else{
					var replicaHex = chroma('#'+meshHex).darken(1.5).rgb();
				}

				newObject.material.color = new THREE.Color("rgb("+replicaHex[0]+","+replicaHex[1]+","+replicaHex[2]+")");
				newObject.originalHex = new THREE.Color("rgb("+replicaHex[0]+","+replicaHex[1]+","+replicaHex[2]+")");

				$scope.$parent.replicas[label].replicas.push(newObject);
			}else{
				delete($scope.referenceMesh.replicaMaster);
				delete($scope.$parent.replicas[label]);
				/*console.log(newObject.rotation.clone());
				$scope.propagateTransformation(newObject,newObject.scale.clone(),newObject.rotation.clone());*/
			}

			
			newObject.name = "";
			//$scope.addObject(newObject,newObject.rawTransform);
			//$scope.applyTransformation(newObject);

			/*newObject.geometry.applyMatrix(
				new THREE.Matrix4().compose(
					new THREE.Vector3(0,0,0),
					new THREE.Quaternion().setFromEuler(
						newObject.rotation.clone()
					),
					new THREE.Vector3(1,1,1)
				)
			);*/

			
			$scope.$parent.deleteObject(mesh);
			$scope.$parent.addObject(newObject);
			$scope.$parent.updateProjections(newObject);
			$scope.$parent.updateWireframes(newObject);
			$scope.tmpReplicas = [];
		});

		$scope.unwatch();

 		
		
		//reset ai valori di default
		$scope.replicaModel = {
			"selected" 		: null,
			"types"			: {
				"grid" : {
					"label" : ScholastiCADI18n.t("replica.type.grid"),
					"params" : {
						num : {
							x : 1,
							y : 0,
							z : 1
						},
						gap : {
							x : 0,
							y : 0,
							z : 0
						}
					}
				},
				"circle" : {
					"label" : ScholastiCADI18n.t("replica.type.circle"),
					"params" : {
						gap : {
							x : 0,
							y : 0,
							z : 0
						},
						levels : 1,
						arc : 360,
						num : 0,
						radius : 10,
						keepRotation : false
					}
				},
			},
			"rotation" : {
				x : 0,
				y : 0,
				z : 0
			},
			"link" : true,
			"follow" : false,
			"transformations" : []
		};
		$scope.originalParameters = null;
		//stacco il watcher



		$scope.$parent.render();
	}

	$scope.$on("closeReplicaPanel",function(event,args){
		$scope.tmpReplicas = [];
		$scope.originalParameters = null;
	});

	$scope.$on("initReplica",function(e,params){
		$scope.init(params.object,params.model);
	});

	$scope.$on("placeReplica",function(){
		$scope.placeReplica();
	});
});
	
	