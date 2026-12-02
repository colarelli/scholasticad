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

sugarcadApp.controller('exportAndSendModalController', function ($scope, $uibModalInstance, $http, $timeout) {
	$scope.animationframe = undefined;

	$scope.burp = function(){
		$scope.$broadcast("$$rebind::exportModalBurp");
		$scope.$broadcast("$$rebind::exportAndSendModalBurp");
		$scope.$broadcast("$$rebind::exportSelectedModalBurp");
	}

	$scope.zoomGrid = function(dir){
		$scope.startAnimation();
		$scope.orbit.zoomStep(dir);
	}

	$scope.goHome = function(){
		$scope.startAnimation();
		$scope.orbit.rotateStep("H");
	}

	$scope.startAnimation = function(){
		//$scope.togglePlane(false);
		$scope.stopAnimation();
		$scope.animationframe = window.requestAnimationFrame( $scope.startAnimation );
		//TWEEN.update();
		$scope.render();	
	}
	
	//stoppa l'animazione
	$scope.stopAnimation = function(){
		window.cancelAnimationFrame($scope.animationframe);
		$scope.animationframe = undefined;	
		//$scope.togglePlane(true);
	}

	$scope.render = function(){
		//if(!$scope.disableRender){
			if($scope.orbit && typeof $scope.orbit.getZoomConstraint === 'function'){
				$scope.camera.zoom = $scope.orbit.getZoomConstraint();
			}
			if($scope.orbit && typeof $scope.orbit.update === 'function'){
				$scope.orbit.update();
			}		
			$scope.steadyLight.position.copy($scope.camera.position);
			$scope.steadyLightCube.position.copy($scope.cameraCube.position);
			$scope.renderer.render( $scope.scene, $scope.camera );
		//}
	}

	$scope.onWindowResize = function(event) {
		if($scope.camera){
			$scope.camera.zoom = 1;
			$scope.camera.updateProjectionMatrix();
			if($scope.orbit && typeof $scope.orbit.update === 'function'){
				$scope.orbit.update();
			}
			$scope.render();
		}
	}

	$scope.onOrbitStart = function(){
		$scope.lastClick = moment();
		$scope.cameraPosStart = $scope.camera.position.clone();
		$scope.startAnimation();
	}

	$scope.onOrbitEnd = function(event){
		
		var now = moment();
		var clickDiff = now.diff($scope.lastClick);

		//se sto ruotando o zoomando fermo la propagazione dell'evento
		if(!$scope.camera.position.equals($scope.cameraPosStart) && clickDiff > 50){
			$scope.orbit.setStateNone();
			$scope.preventDeselct = true;
			//event.preventDefault();
			//event.stopPropagation();
		}else{
			$scope.preventDeselct = false;
		}
		$scope.stopAnimation();
	}

	$scope.onOrbitRunning = function(event){
		if(!$scope.transforming && !$scope.translateMode){
			$scope.safeApply(function(){
				if($scope.orbit && typeof $scope.orbit.getZoomConstraint === 'function'){
					$scope.cameraZoom = $scope.orbit.getZoomConstraint();
				}
				
				var initialPosition = $scope.cameraCube.position.clone();

				var offset = new THREE.Vector3();

				var phi = $scope.orbit.getConstraint().getPolarAngle();
				var theta = $scope.orbit.getConstraint().getAzimuthalAngle();
				var radius = initialPosition.distanceTo(new THREE.Vector3());


				offset.x = radius * Math.sin( phi ) * Math.sin( theta );
				offset.y = radius * Math.cos( phi );
				offset.z = radius * Math.sin( phi ) * Math.cos( theta );

				initialPosition.copy( new THREE.Vector3() ).add( offset );
			});
		}
	}


	$scope.renderer; 

	$scope.camera = new THREE.PerspectiveCamera(45, $("#minecraft-draw-area-send .canvas").width()/$("#minecraft-draw-area-send .canvas").height(), 1, 100000);
	$scope.camera.position.set( 0, 200, ($scope.$parent.gridSize.h/2 + 150) );
	$scope.camera.lookAt( new THREE.Vector3());

	$scope.scene = new THREE.Scene(); //creo la scena
	$scope.lights = [];
	_.each($scope.$parent.lightPositions,function(position,index){
		var light = new THREE.DirectionalLight( 0xffffff,0.5-(index*0.02));
		var lightCube = new THREE.DirectionalLight( 0xcccccc,0.05);
		
		if(index == 0){
			light.castShadow = true;
		}else{
			light.castShadow = false;
		}

		light.shadow.camera.visible = true;		
		light.shadow.camera.left = -$scope.gridSize.w/2;
		light.shadow.camera.right = $scope.gridSize.w/2;
		light.shadow.camera.top = $scope.gridSize.h/2;
		light.shadow.camera.bottom = -$scope.gridSize.h/2;
		light.shadow.soft = true;
		light.position.set( position[0], position[1], position[2] );
		light.shadow.bias = 0.0001;
		light.shadow.camera.near = 200;
		light.shadow.camera.far = $scope.camera.far;
		light.shadow.camera.fov = 50;
		light.shadow.bias = 0;
		light.shadow.mapSize.width = 2048;
		light.shadow.mapSize.height = 2048;

		$scope.lights.push(light);
		$scope.scene.add(light);
		//$scope.sceneCube.add(lightCube);
	}); 

	//aggiungo la luce mobile 
	$scope.steadyLight = new THREE.DirectionalLight(0xffffff,0.3);
	$scope.steadyLight.position.copy($scope.camera.position);
	$scope.lights.push($scope.steadyLight);
	$scope.scene.add($scope.steadyLight);

	//aggiungo la luce ambientale
	$scope.ambientLight = new THREE.AmbientLight(0x5A5A5A,1);
	$scope.lights.push($scope.ambientLight);
	$scope.scene.add($scope.ambientLight);

	//creo la griglia del piano di lavoro
	/*$scope.grid = new THREE.Workplane( $scope.$parent.gridSize, $scope.$parent.gridStep, $scope.$parent.loadedFonts["lato-regular"] );
	$scope.grid.position.y = 0;
	$scope.scene.add($scope.grid);*/
	$scope.grass = new THREE.Mesh(
		new THREE.BoxGeometry( $scope.$parent.gridSize.w, 2, $scope.$parent.gridSize.h),
		new THREE.MeshLambertMaterial( { visible: true,color:0x30cc71, side: THREE.FrontSide} )
	);
	$scope.ground = new THREE.Mesh(
		new THREE.BoxGeometry( $scope.$parent.gridSize.w, 6, $scope.$parent.gridSize.h),
		new THREE.MeshLambertMaterial( { visible: true,color:0xc69f7f, side: THREE.FrontSide} )
	);
	$scope.grass.position.y = 0;
	$scope.ground.position.y = -4;
	$scope.scene.add($scope.grass);
	$scope.scene.add($scope.ground);

	//aggiungo i piani alla scena
	$scope.plane = new THREE.Mesh(
		new THREE.PlaneBufferGeometry( window.innerWidth, window.innerHeight, 8, 8 ),
		new THREE.MeshBasicMaterial({visible: false})
	);
	
	/*$scope.plane2 = new THREE.Mesh(
		new THREE.PlaneBufferGeometry(  $scope.$parent.gridSize.w, $scope.$parent.gridSize.h, 1, 1 ),
		new THREE.MeshLambertMaterial( { visible: true,color:0xffffff, side: THREE.FrontSide,transparent: true, opacity: 0.1 } )
	);
	$scope.plane2.name = "secondPlane";
	$scope.plane2.receiveShadow = true;
	$scope.plane2.rotation.x = 270 * Math.PI / 180; //1.5708 - 90° in radianti*/

	$scope.scene.add($scope.plane);
	//$scope.scene.add($scope.plane2);
	
	$scope.renderer = new THREE.WebGLRenderer( { antialias: $scope.$parent.antialias,preserveDrawingBuffer:true,alpha: true } );
	$scope.renderer.setClearColor( 0xfafafa,0 );

	$scope.renderer.setSize( $("#minecraft-draw-area-send .canvas").width(), $("#minecraft-draw-area-send .canvas").height() );
	$scope.renderer.sortObjects = false;
	$scope.renderer.shadowMap.enabled = true;
	$scope.renderer.shadowMap.type = THREE.PCFShadowMap;
	$scope.renderer.setPixelRatio( window.devicePixelRatio );

	//console.log($scope.renderer.domElement);

	$("#minecraft-draw-area-send .canvas").append($scope.renderer.domElement);

	//creo il sistema di orbit
	$scope.orbit = new THREE.OrbitControls( $scope.camera, $scope.renderer.domElement );
	$scope.orbit.enableDamping = false;
	$scope.orbit.dampingFactor = 1;
	$scope.orbit.enableZoom = true;
	$scope.orbit.enableKeys = false;

	$scope.orbit.addEventListener("start",$scope.onOrbitStart,false);
	$scope.orbit.addEventListener("end",$scope.onOrbitEnd,false);
	$scope.orbit.addEventListener("change",$scope.onOrbitRunning,false);

	//$scope.onWindowResize();

	$scope.render();

	$scope.options = {
		format : null
	};

	$scope.formats = 
		{
			"stl" : {
				name : ".STL"
			},
			"obj" : {
				name : ".OBJ"
			},
			"spj" : {
				name : ".SPJ"
			},
			"schematic" : {
				name : ".SCHEMATIC"
			},
			"png" : {
				name : ".PNG"
			}
		};
	var cubes = [];
	var voxels = {
		"hi"	: {},
		"mid"	: {},
		"low"	: {}
	};
	var voxelsFake = {};
	var minX = Infinity;
	var minY = Infinity;
	var minZ = Infinity;
	var maxX = -Infinity;
	var maxY = -Infinity;
	var maxZ = -Infinity;
	var B = 100000000;
	var minX = B, maxX = -B, minY = B, maxY = -B, minZ = B, maxZ = -B;
	$scope.miningMeshes = false; 											//flag per la generazione dei blocchi di Minecraft
	$scope.minedObjects = [];
	$scope.resolutions = {
		"hi" 	: 1,
		"mid" 	: 3,
		"low" 	: 5
	};
	$scope.schematics = {
		"hi" 	: null,
		"mid" 	: null,
		"low" 	: null
	}

	$scope.pivot = new THREE.Group();
	$scope.pivotCenter = new THREE.Vector3();

	$scope.meshesColors = [];

	$scope.schematic = null;
	$scope.selectedRes = "low";
	$scope.step = $scope.resolutions[$scope.selectedRes];

	$scope.changeResolution = function(res){
		$scope.selectedRes = res;
		if(Object.keys(voxels[$scope.selectedRes]).length <= 0){
			$scope.miningMeshes = true;
		}

		$timeout(function(){
			var nu = false;
			for(var c=$scope.pivot.children.length;c > 0;c--){
				$scope.pivot.remove($scope.pivot.children[c-1]);
			}

			if(Object.keys(voxels[$scope.selectedRes]).length <= 0){
				nu = true;
				$scope.computeMines();
			}
			var resolution = $scope.resolutions[$scope.selectedRes];
			$scope.step = resolution;
			

			for(var c=$scope.pivot.children.length;c > 0;c--){
				var name = $scope.pivot.children[c-1].name;
				$scope.pivot.remove($scope.pivot.children[c-1]);

				//elimino la mesh se presente
				var toDel = $scope.scene.getObjectByName(name);

				if(toDel){
					$scope.scene.remove(toDel,true);
					toDel.material.dispose();
					toDel.geometry.dispose();	
				}
			}

			for(var m=0;m<$scope.minedObjects.length;m++){
				//elimino la mesh se presente
				//$scope.scene.remove($scope.scene.getObjectByName("mined-mesh-"+m),true);
				/*for(var c=$scope.pivot.children.length;c > 0;c--){
					$scope.pivot.remove($scope.pivot.children[c-1]);
				}*/

				//aggiungo le mesh a giusta risoluzione
				$scope.pivot.add($scope.minedObjects[m].meshes[$scope.selectedRes]);
				if(nu){
					$scope.minedObjects[m].meshes[$scope.selectedRes].position.sub($scope.pivot.position.clone());
				}
			}

			if(nu){
				$scope.pivot.quaternion.setFromEuler(new THREE.Euler(
					-Math.PI / 2,
					0,
					0,
					"XYZ"	
				));
				$scope.pivot.updateMatrix(); 
				$scope.pivot.updateMatrixWorld(); 
			}

			var rotatedPivotBB = new THREE.Box3().setFromObject($scope.pivot);
				
			minY = rotatedPivotBB.min.y;
			$scope.grass.position.y = minY - 1;
			$scope.ground.position.y = minY - 4;


			$scope.$parent.safeApply(function(){
				$scope.miningMeshes = false;	
			});

			var characterScale = $scope.resolutions[$scope.selectedRes]*2;
			$scope.character = $scope.scene.getObjectByName("minecraft-character",true);
			$scope.character.position.copy(new THREE.Vector3(-$scope.$parent.gridSize.w/2 + 8 ,minY,$scope.$parent.gridSize.h/2 - 8));
			$scope.character.scale.copy(new THREE.Vector3(characterScale,characterScale,characterScale))

			$scope.render();
			$scope.burp();
		},50);
	}

	$scope.hoverIn = function(m){
		var obj = $scope.scene.getObjectByName("mined-mesh-"+m);
		obj.material.color = obj.highlightHex.clone();
		$scope.burp();
		$scope.render();
	}

	$scope.hoverOut = function(m){
		var obj = $scope.scene.getObjectByName("mined-mesh-"+m);
		obj.material.color = obj.originalHex.clone();
		$scope.burp();
		$scope.render();
	}

	$scope.toggledMesh = null;

	$scope.openColorList = function(m){
		$scope.toggledMesh = m;
		$scope.burp();
	}

	$scope.clickListen = function(mah){
		var clickindexes = [
			$(mah.target).closest(".color-selection-list").length,
			$(mah.target).closest(".main-list").length
		];

		if((clickindexes[0] == 0) && (clickindexes[1] == 0)){
			$scope.toggledMesh = null;
		}

		$scope.burp();
	}

	$scope.setMineColor = function(color){

		var obj = $scope.scene.getObjectByName("mined-mesh-"+$scope.toggledMesh);
		var color = color.replace("#","");
		var mineColor = $scope.mapMineColor(color);
		$scope.meshesColors[$scope.toggledMesh] = mineColor;

		$scope.minedObjects[$scope.toggledMesh].color = mineColor;
		var meshHex = obj.material.color.getHexString();
		var objColor = chroma('#'+color).rgb();
		var objHighlightColor = chroma('#'+color).brighten(1).rgb();

		for(res in $scope.minedObjects[$scope.toggledMesh].meshes){
			var mesh = $scope.minedObjects[$scope.toggledMesh].meshes[res];

			mesh.material.color = new THREE.Color("rgb("+objColor[0]+","+objColor[1]+","+objColor[2]+")");
			mesh.originalHex = new THREE.Color("rgb("+objColor[0]+","+objColor[1]+","+objColor[2]+")");
			mesh.highlightHex = new THREE.Color("rgb("+objHighlightColor[0]+","+objHighlightColor[1]+","+objHighlightColor[2]+")");
		}


		for(res in $scope.minedObjects[$scope.toggledMesh].voxelsIndices){

			/*console.log(voxels[res]);
			for(voxels in voxels[res]){
				voxels.colorIndex = 
			}*/

			for(var i=0; i<$scope.minedObjects[$scope.toggledMesh].voxelsIndices[res].length; i++ ){
				var indices = $scope.minedObjects[$scope.toggledMesh].voxelsIndices[res][i];
				var idx = indices[0]+"_"+indices[1]+"_"+indices[2];

				voxels[res][idx].colorIndex = mineColor.mineIndex;
			}
		}

		$scope.toggledMesh = null;

		$scope.render();
	}

	$scope.computeFaceHotPoint = function (t, e) {
        var i = new THREE.Plane,
            n = [new THREE.Line3, new THREE.Line3, new THREE.Line3],
            o = new THREE.Vector3,
            r = new THREE.Vector3,
            l = new THREE.Vector3,
            s = 1 / 0;
        if (i.setFromCoplanarPoints(t.a, t.b, t.c), i.projectPoint(e, o), !0 === t.containsPoint(o)) l.copy(o);
        else {
            n[0].set(t.a, t.b), n[1].set(t.b, t.c), n[2].set(t.c, t.a);
            for (var q = 0; q < n.length; q++) {
                n[q].closestPointToPoint(o, !0, r);
                var h = o.distanceToSquared(r);
                h < s && (s = h, l.copy(r))
            }
        }
        return l;
    }

    $scope.getTriangleBounds = function(t) {
        var e = t.a.clone();
        e.x = t.b.x < e.x ? t.b.x : e.x, e.x = t.c.x < e.x ? t.c.x : e.x, e.y = t.b.y < e.y ? t.b.y : e.y, e.y = t.c.y < e.y ? t.c.y : e.y, e.z = t.b.z < e.z ? t.b.z : e.z, e.z = t.c.z < e.z ? t.c.z : e.z;
        var i = t.a.clone();
        return i.x = t.b.x > i.x ? t.b.x : i.x, i.x = t.c.x > i.x ? t.c.x : i.x, i.y = t.b.y > i.y ? t.b.y : i.y, i.y = t.c.y > i.y ? t.c.y : i.y, i.z = t.b.z > i.z ? t.b.z : i.z, i.z = t.c.z > i.z ? t.c.z : i.z, {
            min: e,
            max: i
        }
    }

	$scope.computeMines = function(){
		_.each($scope.$parent.sceneObjects,function(mesh){
			if($scope.$parent.isDefined(mesh.parent)){
				if(mesh.parent.type != "Mesh" && !mesh.hole){

					mesh.geometry.computeBoundingBox ();
			        var bBox = mesh.geometry.boundingBox;

			        // compute overall bbox
		            minX = Math.min (minX, bBox.min.x + mesh.position.x);
		            minY = Math.min (minY, bBox.min.y + mesh.position.y);
		            minZ = Math.min (minZ, bBox.min.z + mesh.position.z);
		            maxX = Math.max (maxX, bBox.max.x + mesh.position.x);
		            maxY = Math.max (maxY, bBox.max.y + mesh.position.y);
		            maxZ = Math.max (maxZ, bBox.max.z + mesh.position.z);
				}
			}
		});

		var w = maxX - minX;
		var d = maxZ - minZ;
		var h = maxY - minY;

		$scope.pivotCenter = new THREE.Vector3(
			minX + w/2,
			minY + h/2,
			minZ + d/2
		);

		
		$scope.pivot.position.copy($scope.pivotCenter.clone());

		//$scope.schematic = new Schematic(w,h,d);
		//$scope.minedObjects = [];

		_.each($scope.$parent.sceneObjects,function(mesh){
			if($scope.$parent.isDefined(mesh.parent)){
				if(mesh.parent.type != "Mesh" && !mesh.hole){
					var meshClone = mesh.clone();
					$scope.pivot.add(meshClone);
					meshClone.position.sub($scope.pivot.position.clone());
				}
			}
		});

		//ribalto il pivot per cambiare l'orientamento degli assi
		$scope.pivot.quaternion.setFromEuler(new THREE.Euler(
			Math.PI / 2,
			0,
			0,
			"XYZ"	
		));
		$scope.pivot.updateMatrix(); 
		$scope.pivot.updateMatrixWorld(); 

		var rotatedPivotBB = new THREE.Box3().setFromObject($scope.pivot);
		
		
		minX = rotatedPivotBB.min.x;
        minY = rotatedPivotBB.min.y;
        minZ = rotatedPivotBB.min.z;
        maxX = rotatedPivotBB.max.x;
        maxY = rotatedPivotBB.max.y;
        maxZ = rotatedPivotBB.max.z;

        if(minY < 0){
        	$scope.pivot.position.y += minY;
        	minY = 0;
        	maxY += minY;
        }

		$scope.schematics["hi"] = new Schematic(w,h,d);
		$scope.schematics["mid"] = new Schematic(w,h,d);
		$scope.schematics["low"] = new Schematic(w,h,d);

		_.each($scope.pivot.children,function(mesh,index){
			//if($scope.$parent.isDefined(mesh.parent)){
			//	if(mesh.parent.type != "Mesh" && !mesh.hole){
					var meshGeometry = mesh.geometry.clone();
	            	var meshMatrix = mesh.matrixWorld.clone();

	            	//var meshSizes = $scope.$parent.computeMeshSizes(mesh);

	            	if(!$scope.meshesColors[index]){
						var color = $scope.mapMineColor(mesh.material.color.getHexString());	
						$scope.meshesColors[index] = color;            		
	            	}else{
	            		var color = $scope.meshesColors[index];
	            	}

	            	//var color = $scope.mapMineColor(mesh.material.color.getHexString());

	            	var minedObject = {};
	            	minedObject.color = color;
	            	minedObject.voxels = {};
	            	minedObject.meshes = {};
	            	
	            	minedObject.voxelsIndices = {
	            		"hi"	: [],
	            		"mid"	: [],
	            		"low"	: []
	            	};



	            	//for(var res in $scope.resolutions){
	            		var res = $scope.selectedRes;
	            		minedObject.tmpVoxels = {};
	            		minedObject.voxels[res] = {};
						var resolution = $scope.resolutions[res];
						$scope.step = resolution;

						var vertices = meshGeometry.vertices;
                    	var faces = meshGeometry.faces;
                    	
                		for (fac = 0; fac < faces.length; fac++) {
		                    var face = faces[fac],
		                        u = vertices[face.a].clone(),
		                        p = vertices[face.b].clone(),
		                        d = vertices[face.c].clone();
		                    u.applyMatrix4(meshMatrix); 
		                    p.applyMatrix4(meshMatrix); 
		                    d.applyMatrix4(meshMatrix);
		                    var t = new THREE.Triangle(u, p, d);

		                    var i = $scope.getTriangleBounds(t),
					            n = i.min,
					            l = i.max;

					        //console.log(i);
					        for (x = Math.floor(n.x) - Math.floor(n.x) % $scope.step; x < Math.ceil(l.x + $scope.step) - Math.ceil(l.x) % $scope.step; x += $scope.step){
					            for (y = Math.floor(n.y) - Math.floor(n.y) % $scope.step; y < Math.ceil(l.y + $scope.step) - Math.ceil(l.y) % $scope.step; y += $scope.step){
					                for (z = Math.floor(n.z) - Math.floor(n.z) % $scope.step; z < Math.ceil(l.z + $scope.step) - Math.ceil(l.z) % $scope.step; z += $scope.step) {
					                    var s = new THREE.Vector3(x, y, z),
					                        q = $scope.computeFaceHotPoint(t, s),
					                        h = s.distanceTo(q);
					                    if (h < $scope.step - .1) {

					                    	var idx = s.x + "_" + s.y + "_" + s.z;

					                        var toAdd = {
				            					"x": s.x ,
				            					"y": s.y , 
				            					"z": s.z , 
				            					"color": color.color,
				            					"colorIndex" : color.mineIndex,
				            					"ix": s.x, 
				            					"iy": s.y, 
				            					"iz": s.z,
				            					"distance" : h
				            				};

					                        if(idx in voxels[res]) {
					                            var p = voxels[res][idx];
					                            if(h < p.distance){
					                            	voxels[res][idx] = toAdd;
					                            	minedObject.tmpVoxels[idx] = toAdd;
					                            	minedObject.voxelsIndices[res].push([toAdd.x,toAdd.y,toAdd.z]);
					                            	//$scope.schematics[res].setBlockID(toAdd.x,toAdd.y,toAdd.z,toAdd.colorIndex);
					                            }
					                             //h < p.distance && (voxels[res][idx] = toAdd)
					                        }else{
					                        	voxels[res][idx] = toAdd;
					                        	minedObject.tmpVoxels[idx] = toAdd;
					                        	minedObject.voxelsIndices[res].push([toAdd.x,toAdd.y,toAdd.z]);
					                        	//$scope.schematics[res].setBlockID(toAdd.x,toAdd.y,toAdd.z,toAdd.colorIndex);
					                        }
					                    }
					                }
					            }
					        }
						}

						var geometry = new THREE.Geometry();
			            var cubeColor = chroma(minedObject.color.color).rgb();
			            
			            for(t in minedObject.tmpVoxels){

			            	var vertCount = geometry.vertices.length;
			            	var pos = minedObject.tmpVoxels[t];
			            	//console.log(step);
							var cubeGeometry = new THREE.BoxGeometry($scope.step, $scope.step, $scope.step);
							cubeGeometry.translate(pos.x, pos.y, pos.z);

							/*for(var ver = 0; ver<cubeGeometry.vertices.length; ver++){
								geometry.vertices.push(cubeGeometry.vertices[ver]);
							}

							for(var fac = 0; fac<cubeGeometry.faces.length; fac++){
								var face = cubeGeometry.faces[fac];
								face.a = face.a+vertCount;
								face.b = face.b+vertCount;
								face.c = face.c+vertCount;
								geometry.faces.push(face);
							}*/

							geometry.merge(cubeGeometry);
			            }


			            geometry.mergeVertices();
			            geometry.computeBoundingBox();
			            geometry.center();

			            var wireMaterial = new THREE.MeshLambertMaterial( { 
							color 		: new THREE.Color("rgb("+cubeColor[0]+","+cubeColor[1]+","+cubeColor[2]+")"), 
							shading 	: THREE.FlatShading,
							side 		: THREE.DoubleSide,
							transparent : false
							
						} );
						var mined = new THREE.Mesh( geometry, wireMaterial );
						mined.name = "mined-mesh-"+index;
						var tragetVector = new THREE.Vector3();
						mesh.getWorldPosition(tragetVector)
						mined.position.copy(tragetVector);

						var meshHex = mined.material.color.getHexString();
						var objColor = chroma('#'+meshHex).brighten(1).rgb();

						mined.highlightHex = new THREE.Color("rgb("+objColor[0]+","+objColor[1]+","+objColor[2]+")");
						mined.originalHex = new THREE.Color("rgb("+cubeColor[0]+","+cubeColor[1]+","+cubeColor[2]+")");
						minedObject.meshes[res] = mined;

						//console.log(mined);
					//}
				//}

				if($scope.minedObjects[index]){
					for(r in $scope.resolutions){
						if(r == res){
							$scope.minedObjects[index].meshes[$scope.selectedRes] = minedObject.meshes[res];
						}else{
							minedObject.meshes[r] = $scope.minedObjects[index].meshes[r];
						}
					}
					//$scope.minedObjects[index].meshes[$scope.selectedRes] = minedObject.meshes[res];
					//minedObject = $scope.minedObjects[index];
					//minedObject = $scope.mergeObject(minedObject,$scope.minedObjects[index]);	
				}
				
				$scope.minedObjects[index] = minedObject;
				//$scope.minedObjects.push(minedObject);
			//}
		});
	}
	
	

	$scope.$watch("options",function(newValue,oldValue){
		if(newValue.format == "schematic" && $scope.minedObjects.length <= 0){
			$scope.miningMeshes = true;
			$scope.render();
			//$scope.renderer.setSize( $("#minecraft-draw-area").width(), $("#minecraft-draw-area").height() );
			$timeout(function(){
				//generazione forme minecraft
				$scope.computeMines();

				$scope.pivot.children = [];
				for(var m=0;m<$scope.minedObjects.length;m++){
					//elimino la mesh se presente
					var toDel = $scope.scene.getObjectByName("mined-mesh-"+m);

					if(toDel){
						$scope.scene.remove(toDel,true);
						toDel.material.dispose();
						toDel.geometry.dispose();	
					}

					//aggiungo le mesh a giusta risoluzione
					//$scope.scene.add($scope.minedObjects[m].meshes[$scope.selectedRes]);

					$scope.pivot.add($scope.minedObjects[m].meshes[$scope.selectedRes]);
					$scope.minedObjects[m].meshes[$scope.selectedRes].position.sub($scope.pivot.position.clone());

				}
				$scope.scene.add($scope.pivot);
				$scope.pivot.quaternion.setFromEuler(new THREE.Euler(
					-Math.PI / 2,
					0,
					0,
					"XYZ"	
				));
				$scope.pivot.updateMatrix(); 
				$scope.pivot.updateMatrixWorld(); 

				var rotatedPivotBB = new THREE.Box3().setFromObject($scope.pivot);
				
				minY = rotatedPivotBB.min.y;
				$scope.grass.position.y = minY - 1;
				$scope.ground.position.y = minY - 4;

				$scope.scene.remove($scope.scene.getObjectByName("minecraft-character",true));
				var characterScale = $scope.resolutions[$scope.selectedRes]*2;

        		$scope.character	= new THREEx.MinecraftChar("./lib/minecraft/images/agentsmith.png");
				$scope.character.root.name = "minecraft-character";
				$scope.character.root.position.copy(new THREE.Vector3(-$scope.$parent.gridSize.w/2 + 8 ,minY,$scope.$parent.gridSize.h/2 - 8));
				
				$scope.character.root.scale.copy(new THREE.Vector3(characterScale,characterScale,characterScale));
				
				$scope.scene.add($scope.character.root);
					
				$scope.$parent.safeApply(function(){
					$scope.miningMeshes = false;	
				});


				

				$scope.camera.aspect = ($("#minecraft-draw-area-send .canvas").width()/$("#minecraft-draw-area-send .canvas").height());
				$("#minecraft-draw-area-send .canvas").append($scope.renderer.domElement);
				$scope.renderer.setSize( $("#minecraft-draw-area-send .canvas").width(), $("#minecraft-draw-area-send .canvas").height() );
				$scope.onWindowResize();
				$scope.render();

			},10);
		}

		$scope.burp();
	},true);

    $scope.ok = function () {



    	if($scope.options.format == "schematic"){
    		/*var schematic = new Schematic(w,h,d);
    		var schematic = $scope.schematics[$scope.selectedRes].dump();*/

    		var o = Math.floor(minX) - Math.floor(minX) % $scope.step,
            r = Math.floor(minY) - Math.floor(minY) % $scope.step,
            l = Math.floor(minZ) - Math.floor(minZ) % $scope.step,
            a = Math.ceil(maxX + $scope.step) - Math.ceil(maxX) % $scope.step,
            s = Math.ceil(maxY + $scope.step) - Math.ceil(maxY) % $scope.step,
            q = Math.ceil(maxZ + $scope.step) - Math.ceil(maxZ) % $scope.step,
            u = Math.floor((a - o) / $scope.step),
            p = Math.floor((s - r) / $scope.step),
            m = Math.floor((q - l) / $scope.step),

            blocks = new Uint8Array(u * p * m);
            var v = 0;

    		for (z = l; z < q; z += $scope.step){
                for (y = s - $scope.step; y >= r; y -= $scope.step){
                    for (x = o; x < a; x += $scope.step) {
                        var g = x + "_" + y + "_" + z;
                        if (g in voxels[$scope.selectedRes]) {
                            blocks[v] = voxels[$scope.selectedRes][g].colorIndex;
                        }
                        v++;
                    }
                }
            }
            bdata = new Uint8Array(u * p * m);



    		var schematic = window.nbt.writeUncompressed({
                name: "Schematic",
                value: {
                    Width: {
                        type: "short",
                        value: u
                    },
                    Height: {
                        type: "short",
                        value: m
                    },
                    Length: {
                        type: "short",
                        value: p
                    },
                    Materials: {
                        type: "string",
                        value: "Alpha"
                    },
                    Blocks: {
                        type: "byteArray",
                        value: blocks
                    },
                    Data: {
                        type: "byteArray",
                        value: bdata
                    },
                    Entities: {
                        type: "list",
                        value: {
                            type: "int",
                            value: 0
                        }
                    },
                    TileEntities: {
                        type: "list",
                        value: {
                            type: "int",
                            value: 0
                        }
                    }
                }
            });



    		//$scope.options.schematic = $scope.schematics[$scope.selectedRes].dump();

    		var fileName = translations[currentLanguage]["file_name"];
    		blob = new Blob([schematic], {type: 'application/octet-stream'});
			if($scope.$parent.modelerSettings.projectName.length > 0){
				fileName = $scope.modelerSettings.$parent.projectName;
			}
			
			for(var m=0;m<$scope.minedObjects.length;m++){
						var toDel = $scope.scene.getObjectByName("mined-mesh-"+m);
						$scope.scene.remove(toDel,true);
						toDel.geometry.dispose();
						toDel.material.dispose();
					}
		    		
		    		$scope.miningMeshes = false; 											
					$scope.minedObjects = [];
					voxels = {
						"hi"	: {},
						"mid"	: {},
						"low"	: {}
					};
					voxelsFake = {};
					minX = Infinity;
					minY = Infinity;
					minZ = Infinity;
					maxX = -Infinity;
					maxY = -Infinity;
					maxZ = -Infinity;
					B = 100000000;
					minX = B, maxX = -B, minY = B, maxY = -B, minZ = B, maxZ = -B;
				
					$scope.schematics = {
						"hi" 	: null,
						"mid" 	: null,
						"low" 	: null
					}
					$scope.selectedRes = "low";
					var options = superClone($scope.options);
					$scope.options = {
						format : null
					};
		    		
			// Ora esporta sempre il file localmente
			saveAs(blob, fileName+".schematic");

    	}else{
    		var options = superClone($scope.options);
	    	$scope.options = {
				format : null
			};
    		//$uibModalInstance.close({ options: options });
    	}

    	$uibModalInstance.close({ options: options });    	
    	
  	};

    $scope.cancel = function () {
    	if($scope.options.format == "schematic"){
    		var schematic = $scope.schematics[$scope.selectedRes].dump();
    		$scope.options.schematics = new Blob([schematic], {type: 'application/octet-stream'});

    		for(var m=0;m<$scope.minedObjects.length;m++){
				var toDel = $scope.scene.getObjectByName("mined-mesh-"+m);
				$scope.scene.remove(toDel,true);
				toDel.geometry.dispose();
				toDel.material.dispose();
			}
    		
    		$scope.miningMeshes = false; 											
			$scope.minedObjects = [];
			voxels = {
				"hi"	: {},
				"mid"	: {},
				"low"	: {}
			};
			voxelsFake = {};
			minX = Infinity;
			minY = Infinity;
			minZ = Infinity;
			maxX = -Infinity;
			maxY = -Infinity;
			maxZ = -Infinity;
			B = 100000000;
			minX = B, maxX = -B, minY = B, maxY = -B, minZ = B, maxZ = -B;
		
			$scope.schematics = {
				"hi" 	: null,
				"mid" 	: null,
				"low" 	: null
			}
			$scope.selectedRes = "low";
    	}

    	$scope.options = {
			format : null
		};

    	$uibModalInstance.dismiss('cancel');
  	};

  	$scope.burp();
});

//controller per l'esportazione del progetto
sugarcadApp.controller('exportModalController', function ($scope, $uibModalInstance, $http, $timeout) {
	
	$scope.animationframe = undefined;

	$scope.burp = function(){
		$scope.$broadcast("$$rebind::exportModalBurp");
		$scope.$broadcast("$$rebind::exportAndSendModalBurp");
		$scope.$broadcast("$$rebind::exportSelectedModalBurp");
	}

	$scope.startAnimation = function(){
		//$scope.togglePlane(false);
		$scope.stopAnimation();
		$scope.animationframe = window.requestAnimationFrame( $scope.startAnimation );
		//TWEEN.update();
		$scope.render();	
	}
	
	//stoppa l'animazione
	$scope.stopAnimation = function(){
		window.cancelAnimationFrame($scope.animationframe);
		$scope.animationframe = undefined;	
		//$scope.togglePlane(true);
	}

	$scope.render = function(){
		//if(!$scope.disableRender){
			if($scope.orbit && typeof $scope.orbit.getZoomConstraint === 'function'){
				$scope.camera.zoom = $scope.orbit.getZoomConstraint();
			}
			if($scope.orbit && typeof $scope.orbit.update === 'function'){
				$scope.orbit.update();
			}		
			$scope.steadyLight.position.copy($scope.camera.position);
			$scope.steadyLightCube.position.copy($scope.cameraCube.position);
			$scope.renderer.render( $scope.scene, $scope.camera );
		//}
	}

	$scope.onWindowResize = function(event) {
		if($scope.camera){
			$scope.camera.zoom = 1;
			$scope.camera.updateProjectionMatrix();
			if($scope.orbit && typeof $scope.orbit.update === 'function'){
				$scope.orbit.update();
			}
			$scope.render();
		}
	}

	$scope.onOrbitStart = function(){
		$scope.lastClick = moment();
		$scope.cameraPosStart = $scope.camera.position.clone();
		$scope.startAnimation();
	}

	$scope.onOrbitEnd = function(event){
		
		var now = moment();
		var clickDiff = now.diff($scope.lastClick);

		//se sto ruotando o zoomando fermo la propagazione dell'evento
		if(!$scope.camera.position.equals($scope.cameraPosStart) && clickDiff > 50){
			$scope.orbit.setStateNone();
			$scope.preventDeselct = true;
			//event.preventDefault();
			//event.stopPropagation();
		}else{
			$scope.preventDeselct = false;
		}
		$scope.stopAnimation();
	}

	$scope.onOrbitRunning = function(event){
		if(!$scope.transforming && !$scope.translateMode){
			$scope.safeApply(function(){
				if($scope.orbit && typeof $scope.orbit.getZoomConstraint === 'function'){
					$scope.cameraZoom = $scope.orbit.getZoomConstraint();
				}
				
				var initialPosition = $scope.cameraCube.position.clone();

				var offset = new THREE.Vector3();

				var phi = $scope.orbit.getConstraint().getPolarAngle();
				var theta = $scope.orbit.getConstraint().getAzimuthalAngle();
				var radius = initialPosition.distanceTo(new THREE.Vector3());


				offset.x = radius * Math.sin( phi ) * Math.sin( theta );
				offset.y = radius * Math.cos( phi );
				offset.z = radius * Math.sin( phi ) * Math.cos( theta );

				initialPosition.copy( new THREE.Vector3() ).add( offset );
			});
		}
	}


	$scope.renderer; 

	$scope.camera = new THREE.PerspectiveCamera(45, $("#minecraft-draw-area").width()/$("#minecraft-draw-area").height(), 1, 100000);
	$scope.camera.position.set( 0, 200, ($scope.$parent.gridSize.h/2 + 150) );
	$scope.camera.lookAt( new THREE.Vector3());

	$scope.scene = new THREE.Scene(); //creo la scena
	$scope.lights = [];
	_.each($scope.$parent.lightPositions,function(position,index){
		var light = new THREE.DirectionalLight( 0xffffff,0.5-(index*0.02));
		var lightCube = new THREE.DirectionalLight( 0xcccccc,0.05);
		
		if(index == 0){
			light.castShadow = true;
		}else{
			light.castShadow = false;
		}

		light.shadow.camera.visible = true;		
		light.shadow.camera.left = -$scope.gridSize.w/2;
		light.shadow.camera.right = $scope.gridSize.w/2;
		light.shadow.camera.top = $scope.gridSize.h/2;
		light.shadow.camera.bottom = -$scope.gridSize.h/2;
		light.shadow.soft = true;
		light.position.set( position[0], position[1], position[2] );
		light.shadow.bias = 0.0001;
		light.shadow.camera.near = 200;
		light.shadow.camera.far = $scope.camera.far;
		light.shadow.camera.fov = 50;
		light.shadow.bias = 0;
		light.shadow.mapSize.width = 2048;
		light.shadow.mapSize.height = 2048;

		$scope.lights.push(light);
		$scope.scene.add(light);
		//$scope.sceneCube.add(lightCube);
	}); 

	//aggiungo la luce mobile 
	$scope.steadyLight = new THREE.DirectionalLight(0xffffff,0.3);
	$scope.steadyLight.position.copy($scope.camera.position);
	$scope.lights.push($scope.steadyLight);
	$scope.scene.add($scope.steadyLight);

	//aggiungo la luce ambientale
	$scope.ambientLight = new THREE.AmbientLight(0x5A5A5A,1);
	$scope.lights.push($scope.ambientLight);
	$scope.scene.add($scope.ambientLight);

	//creo la griglia del piano di lavoro
	/*$scope.grid = new THREE.Workplane( $scope.$parent.gridSize, $scope.$parent.gridStep, $scope.$parent.loadedFonts["lato-regular"] );
	$scope.grid.position.y = 0;
	$scope.scene.add($scope.grid);*/
	$scope.grass = new THREE.Mesh(
		new THREE.BoxGeometry( $scope.$parent.gridSize.w, 2, $scope.$parent.gridSize.h),
		new THREE.MeshLambertMaterial( { visible: true,color:0x30cc71, side: THREE.FrontSide} )
	);
	$scope.ground = new THREE.Mesh(
		new THREE.BoxGeometry( $scope.$parent.gridSize.w, 6, $scope.$parent.gridSize.h),
		new THREE.MeshLambertMaterial( { visible: true,color:0xc69f7f, side: THREE.FrontSide} )
	);
	$scope.grass.position.y = 0;
	$scope.ground.position.y = -4;
	$scope.scene.add($scope.grass);
	$scope.scene.add($scope.ground);

	//aggiungo i piani alla scena
	$scope.plane = new THREE.Mesh(
		new THREE.PlaneBufferGeometry( window.innerWidth, window.innerHeight, 8, 8 ),
		new THREE.MeshBasicMaterial({visible: false})
	);
	
	/*$scope.plane2 = new THREE.Mesh(
		new THREE.PlaneBufferGeometry(  $scope.$parent.gridSize.w, $scope.$parent.gridSize.h, 1, 1 ),
		new THREE.MeshLambertMaterial( { visible: true,color:0xffffff, side: THREE.FrontSide,transparent: true, opacity: 0.1 } )
	);
	$scope.plane2.name = "secondPlane";
	$scope.plane2.receiveShadow = true;
	$scope.plane2.rotation.x = 270 * Math.PI / 180; //1.5708 - 90° in radianti*/

	$scope.scene.add($scope.plane);
	//$scope.scene.add($scope.plane2);
	
	$scope.renderer = new THREE.WebGLRenderer( { antialias: $scope.$parent.antialias,preserveDrawingBuffer:true,alpha: true } );
	$scope.renderer.setClearColor( 0xfafafa,0 );

	$scope.renderer.setSize( $("#minecraft-draw-area").width(), $("#minecraft-draw-area").height() );
	$scope.renderer.sortObjects = false;
	$scope.renderer.shadowMap.enabled = true;
	$scope.renderer.shadowMap.type = THREE.PCFShadowMap;
	$scope.renderer.setPixelRatio( window.devicePixelRatio );

	//console.log($scope.renderer.domElement);

	$("#minecraft-draw-area .canvas").append($scope.renderer.domElement);

	//creo il sistema di orbit
	$scope.orbit = new THREE.OrbitControls( $scope.camera, $scope.renderer.domElement );
	$scope.orbit.enableDamping = false;
	$scope.orbit.dampingFactor = 1;
	$scope.orbit.enableZoom = true;
	$scope.orbit.enableKeys = false;

	$scope.orbit.addEventListener("start",$scope.onOrbitStart,false);
	$scope.orbit.addEventListener("end",$scope.onOrbitEnd,false);
	$scope.orbit.addEventListener("change",$scope.onOrbitRunning,false);

	//$scope.onWindowResize();

	$scope.render();

	$scope.options = {
		format : null
	};

	$scope.formats = 
		{
			"stl" : {
				name : ".STL"
			},
			"obj" : {
				name : ".OBJ"
			},
			"spj" : {
				name : ".SPJ"
			},
			"schematic" : {
				name : ".SCHEMATIC"
			},
			"png" : {
				name : ".PNG"
			}
		};
	var cubes = [];
	var voxels = {
		"hi"	: {},
		"mid"	: {},
		"low"	: {}
	};
	var voxelsFake = {};
	var minX = Infinity;
	var minY = Infinity;
	var minZ = Infinity;
	var maxX = -Infinity;
	var maxY = -Infinity;
	var maxZ = -Infinity;
	var B = 100000000;
	var minX = B, maxX = -B, minY = B, maxY = -B, minZ = B, maxZ = -B;
	$scope.miningMeshes = false; 											//flag per la generazione dei blocchi di Minecraft
	$scope.minedObjects = [];
	$scope.resolutions = {
		"hi" 	: 1,
		"mid" 	: 3,
		"low" 	: 5
	};
	$scope.schematics = {
		"hi" 	: null,
		"mid" 	: null,
		"low" 	: null
	}

	$scope.pivot = new THREE.Group();
	$scope.pivotCenter = new THREE.Vector3();

	$scope.meshesColors = [];

	$scope.schematic = null;
	$scope.selectedRes = "low";
	$scope.step = $scope.resolutions[$scope.selectedRes];

	$scope.changeResolution = function(res){
		$scope.selectedRes = res;
		if(Object.keys(voxels[$scope.selectedRes]).length <= 0){
			$scope.miningMeshes = true;
		}

		$timeout(function(){
			var nu = false;
			for(var c=$scope.pivot.children.length;c > 0;c--){
				$scope.pivot.remove($scope.pivot.children[c-1]);
			}

			if(Object.keys(voxels[$scope.selectedRes]).length <= 0){
				nu = true;
				$scope.computeMines();
			}

			var resolution = $scope.resolutions[$scope.selectedRes];
			$scope.step = resolution;
			

			for(var c=$scope.pivot.children.length;c > 0;c--){
				var name = $scope.pivot.children[c-1].name;
				$scope.pivot.remove($scope.pivot.children[c-1]);

				//elimino la mesh se presente
				var toDel = $scope.scene.getObjectByName(name);

				if(toDel){
					$scope.scene.remove(toDel,true);
					toDel.material.dispose();
					toDel.geometry.dispose();	
				}
			}

			for(var m=0;m<$scope.minedObjects.length;m++){
				//elimino la mesh se presente
				//$scope.scene.remove($scope.scene.getObjectByName("mined-mesh-"+m),true);
				/*for(var c=$scope.pivot.children.length;c > 0;c--){
					$scope.pivot.remove($scope.pivot.children[c-1]);
				}*/

				//aggiungo le mesh a giusta risoluzione
				$scope.pivot.add($scope.minedObjects[m].meshes[$scope.selectedRes]);
				if(nu){
					$scope.minedObjects[m].meshes[$scope.selectedRes].position.sub($scope.pivot.position.clone());
				}
			}

			if(nu){
				$scope.pivot.quaternion.setFromEuler(new THREE.Euler(
					-Math.PI / 2,
					0,
					0,
					"XYZ"	
				));
				$scope.pivot.updateMatrix(); 
				$scope.pivot.updateMatrixWorld(); 
			}

			var rotatedPivotBB = new THREE.Box3().setFromObject($scope.pivot);
				
			minY = rotatedPivotBB.min.y;
			$scope.grass.position.y = minY - 1;
			$scope.ground.position.y = minY - 4;


			$scope.$parent.safeApply(function(){
				$scope.miningMeshes = false;	
			});

			var characterScale = $scope.resolutions[$scope.selectedRes]*2;
			$scope.character = $scope.scene.getObjectByName("minecraft-character",true);
			$scope.character.position.copy(new THREE.Vector3(-$scope.$parent.gridSize.w/2 + 8 ,minY,$scope.$parent.gridSize.h/2 - 8));
			$scope.character.scale.copy(new THREE.Vector3(characterScale,characterScale,characterScale))

			$scope.render();
			$scope.burp();
		},50);
	}

	$scope.hoverIn = function(m){
		var obj = $scope.scene.getObjectByName("mined-mesh-"+m);
		obj.material.color = obj.highlightHex.clone();
		$scope.burp();
		$scope.render();
	}

	$scope.hoverOut = function(m){
		var obj = $scope.scene.getObjectByName("mined-mesh-"+m);
		obj.material.color = obj.originalHex.clone();
		$scope.burp();
		$scope.render();
	}

	$scope.toggledMesh = null;

	$scope.openColorList = function(m){
		$scope.toggledMesh = m;
		$scope.burp();
	}

	$scope.clickListen = function(mah){
		var clickindexes = [
			$(mah.target).closest(".color-selection-list").length,
			$(mah.target).closest(".main-list").length
		];

		if((clickindexes[0] == 0) && (clickindexes[1] == 0)){
			$scope.toggledMesh = null;
		}

		$scope.burp();
	}

	$scope.setMineColor = function(color){

		var obj = $scope.scene.getObjectByName("mined-mesh-"+$scope.toggledMesh);
		var color = color.replace("#","");
		var mineColor = $scope.mapMineColor(color);
		$scope.meshesColors[$scope.toggledMesh] = mineColor;

		$scope.minedObjects[$scope.toggledMesh].color = mineColor;
		var meshHex = obj.material.color.getHexString();
		var objColor = chroma('#'+color).rgb();
		var objHighlightColor = chroma('#'+color).brighten(1).rgb();



		for(res in $scope.minedObjects[$scope.toggledMesh].meshes){
			var mesh = $scope.minedObjects[$scope.toggledMesh].meshes[res];

			mesh.material.color = new THREE.Color("rgb("+objColor[0]+","+objColor[1]+","+objColor[2]+")");
			mesh.originalHex = new THREE.Color("rgb("+objColor[0]+","+objColor[1]+","+objColor[2]+")");
			mesh.highlightHex = new THREE.Color("rgb("+objHighlightColor[0]+","+objHighlightColor[1]+","+objHighlightColor[2]+")");
		}


		for(res in $scope.minedObjects[$scope.toggledMesh].voxelsIndices){

			/*console.log(voxels[res]);
			for(voxels in voxels[res]){
				voxels.colorIndex = 
			}*/

			for(var i=0; i<$scope.minedObjects[$scope.toggledMesh].voxelsIndices[res].length; i++ ){
				var indices = $scope.minedObjects[$scope.toggledMesh].voxelsIndices[res][i];
				var idx = indices[0]+"_"+indices[1]+"_"+indices[2];

				voxels[res][idx].colorIndex = mineColor.mineIndex;
			}
		}

		$scope.toggledMesh = null;
		$scope.burp();

		$scope.render();
	}

	$scope.computeFaceHotPoint = function (t, e) {
        var i = new THREE.Plane,
            n = [new THREE.Line3, new THREE.Line3, new THREE.Line3],
            o = new THREE.Vector3,
            r = new THREE.Vector3,
            l = new THREE.Vector3,
            s = 1 / 0;
        if (i.setFromCoplanarPoints(t.a, t.b, t.c), i.projectPoint(e, o), !0 === t.containsPoint(o)) l.copy(o);
        else {
            n[0].set(t.a, t.b), n[1].set(t.b, t.c), n[2].set(t.c, t.a);
            for (var q = 0; q < n.length; q++) {
                n[q].closestPointToPoint(o, !0, r);
                var h = o.distanceToSquared(r);
                h < s && (s = h, l.copy(r))
            }
        }
        return l;
    }

    $scope.getTriangleBounds = function(t) {
        var e = t.a.clone();
        e.x = t.b.x < e.x ? t.b.x : e.x, e.x = t.c.x < e.x ? t.c.x : e.x, e.y = t.b.y < e.y ? t.b.y : e.y, e.y = t.c.y < e.y ? t.c.y : e.y, e.z = t.b.z < e.z ? t.b.z : e.z, e.z = t.c.z < e.z ? t.c.z : e.z;
        var i = t.a.clone();
        return i.x = t.b.x > i.x ? t.b.x : i.x, i.x = t.c.x > i.x ? t.c.x : i.x, i.y = t.b.y > i.y ? t.b.y : i.y, i.y = t.c.y > i.y ? t.c.y : i.y, i.z = t.b.z > i.z ? t.b.z : i.z, i.z = t.c.z > i.z ? t.c.z : i.z, {
            min: e,
            max: i
        }
    }

	$scope.computeMines = function(){
		_.each($scope.$parent.sceneObjects,function(mesh){
			if($scope.$parent.isDefined(mesh.parent)){
				if(mesh.parent.type != "Mesh" && !mesh.hole){

					mesh.geometry.computeBoundingBox ();
			        var bBox = mesh.geometry.boundingBox;

			        // compute overall bbox
		            minX = Math.min (minX, bBox.min.x + mesh.position.x);
		            minY = Math.min (minY, bBox.min.y + mesh.position.y);
		            minZ = Math.min (minZ, bBox.min.z + mesh.position.z);
		            maxX = Math.max (maxX, bBox.max.x + mesh.position.x);
		            maxY = Math.max (maxY, bBox.max.y + mesh.position.y);
		            maxZ = Math.max (maxZ, bBox.max.z + mesh.position.z);
				}
			}
		});

		var w = maxX - minX;
		var d = maxZ - minZ;
		var h = maxY - minY;

		$scope.pivotCenter = new THREE.Vector3(
			minX + w/2,
			minY + h/2,
			minZ + d/2
		);

		
		$scope.pivot.position.copy($scope.pivotCenter.clone());

		//$scope.schematic = new Schematic(w,h,d);
		//$scope.minedObjects = [];

		_.each($scope.$parent.sceneObjects,function(mesh){
			if($scope.$parent.isDefined(mesh.parent)){
				if(mesh.parent.type != "Mesh" && !mesh.hole){
					var meshClone = mesh.clone();
					$scope.pivot.add(meshClone);
					meshClone.position.sub($scope.pivot.position.clone());
				}
			}
		});

		//ribalto il pivot per cambiare l'orientamento degli assi
		$scope.pivot.quaternion.setFromEuler(new THREE.Euler(
			Math.PI / 2,
			0,
			0,
			"XYZ"	
		));
		$scope.pivot.updateMatrix(); 
		$scope.pivot.updateMatrixWorld(); 

		var rotatedPivotBB = new THREE.Box3().setFromObject($scope.pivot);
		
		
		minX = rotatedPivotBB.min.x;
        minY = rotatedPivotBB.min.y;
        minZ = rotatedPivotBB.min.z;
        maxX = rotatedPivotBB.max.x;
        maxY = rotatedPivotBB.max.y;
        maxZ = rotatedPivotBB.max.z;

        if(minY < 0){
        	$scope.pivot.position.y += minY;
        	minY = 0;
        	maxY += minY;
        }

		$scope.schematics["hi"] = new Schematic(w,h,d);
		$scope.schematics["mid"] = new Schematic(w,h,d);
		$scope.schematics["low"] = new Schematic(w,h,d);

		_.each($scope.pivot.children,function(mesh,index){
			//if($scope.$parent.isDefined(mesh.parent)){
			//	if(mesh.parent.type != "Mesh" && !mesh.hole){
					var meshGeometry = mesh.geometry.clone();
	            	var meshMatrix = mesh.matrixWorld.clone();

	            	//var meshSizes = $scope.$parent.computeMeshSizes(mesh);

	            	if(!$scope.meshesColors[index]){
						var color = $scope.mapMineColor(mesh.material.color.getHexString());	
						$scope.meshesColors[index] = color;            		
	            	}else{
	            		var color = $scope.meshesColors[index];
	            	}

	            	//var color = $scope.mapMineColor(mesh.material.color.getHexString());

	            	var minedObject = {};
	            	minedObject.color = color;
	            	minedObject.voxels = {};
	            	minedObject.meshes = {};
	            	
	            	minedObject.voxelsIndices = {
	            		"hi"	: [],
	            		"mid"	: [],
	            		"low"	: []
	            	};



	            	//for(var res in $scope.resolutions){
	            		var res = $scope.selectedRes;
	            		minedObject.tmpVoxels = {};
	            		minedObject.voxels[res] = {};
						var resolution = $scope.resolutions[res];
						$scope.step = resolution;

						var vertices = meshGeometry.vertices;
                    	var faces = meshGeometry.faces;
                    	
                		for (fac = 0; fac < faces.length; fac++) {
		                    var face = faces[fac],
		                        u = vertices[face.a].clone(),
		                        p = vertices[face.b].clone(),
		                        d = vertices[face.c].clone();
		                    u.applyMatrix4(meshMatrix); 
		                    p.applyMatrix4(meshMatrix); 
		                    d.applyMatrix4(meshMatrix);
		                    var t = new THREE.Triangle(u, p, d);

		                    var i = $scope.getTriangleBounds(t),
					            n = i.min,
					            l = i.max;

					        //console.log(i);
					        for (x = Math.floor(n.x) - Math.floor(n.x) % $scope.step; x < Math.ceil(l.x + $scope.step) - Math.ceil(l.x) % $scope.step; x += $scope.step){
					            for (y = Math.floor(n.y) - Math.floor(n.y) % $scope.step; y < Math.ceil(l.y + $scope.step) - Math.ceil(l.y) % $scope.step; y += $scope.step){
					                for (z = Math.floor(n.z) - Math.floor(n.z) % $scope.step; z < Math.ceil(l.z + $scope.step) - Math.ceil(l.z) % $scope.step; z += $scope.step) {
					                    var s = new THREE.Vector3(x, y, z),
					                        q = $scope.computeFaceHotPoint(t, s),
					                        h = s.distanceTo(q);
					                    if (h < $scope.step - .1) {

					                    	var idx = s.x + "_" + s.y + "_" + s.z;

					                        var toAdd = {
				            					"x": s.x ,
				            					"y": s.y , 
				            					"z": s.z , 
				            					"color": color.color,
				            					"colorIndex" : color.mineIndex,
				            					"ix": s.x, 
				            					"iy": s.y, 
				            					"iz": s.z,
				            					"distance" : h
				            				};

					                        if(idx in voxels[res]) {
					                            var p = voxels[res][idx];
					                            if(h < p.distance){
					                            	voxels[res][idx] = toAdd;
					                            	minedObject.tmpVoxels[idx] = toAdd;
					                            	minedObject.voxelsIndices[res].push([toAdd.x,toAdd.y,toAdd.z]);
					                            	//$scope.schematics[res].setBlockID(toAdd.x,toAdd.y,toAdd.z,toAdd.colorIndex);
					                            }
					                             //h < p.distance && (voxels[res][idx] = toAdd)
					                        }else{
					                        	voxels[res][idx] = toAdd;
					                        	minedObject.tmpVoxels[idx] = toAdd;
					                        	minedObject.voxelsIndices[res].push([toAdd.x,toAdd.y,toAdd.z]);
					                        	//$scope.schematics[res].setBlockID(toAdd.x,toAdd.y,toAdd.z,toAdd.colorIndex);
					                        }
					                    }
					                }
					            }
					        }
						}

						var geometry = new THREE.Geometry();
			            var cubeColor = chroma(minedObject.color.color).rgb();
			            
			            for(t in minedObject.tmpVoxels){

			            	var vertCount = geometry.vertices.length;
			            	var pos = minedObject.tmpVoxels[t];
			            	//console.log(step);
							var cubeGeometry = new THREE.BoxGeometry($scope.step, $scope.step, $scope.step);
							cubeGeometry.translate(pos.x, pos.y, pos.z);

							/*for(var ver = 0; ver<cubeGeometry.vertices.length; ver++){
								geometry.vertices.push(cubeGeometry.vertices[ver]);
							}

							for(var fac = 0; fac<cubeGeometry.faces.length; fac++){
								var face = cubeGeometry.faces[fac];
								face.a = face.a+vertCount;
								face.b = face.b+vertCount;
								face.c = face.c+vertCount;
								geometry.faces.push(face);
							}*/

							geometry.merge(cubeGeometry);
			            }


			            geometry.mergeVertices();
			            geometry.computeBoundingBox();
			            geometry.center();

			            var wireMaterial = new THREE.MeshLambertMaterial( { 
							color 		: new THREE.Color("rgb("+cubeColor[0]+","+cubeColor[1]+","+cubeColor[2]+")"), 
							shading 	: THREE.FlatShading,
							side 		: THREE.DoubleSide,
							transparent : false
							
						} );
						var mined = new THREE.Mesh( geometry, wireMaterial );
						mined.name = "mined-mesh-"+index;
						var tragetVector = new THREE.Vector3();
						mesh.getWorldPosition(tragetVector)
						mined.position.copy(tragetVector);

						var meshHex = mined.material.color.getHexString();
						var objColor = chroma('#'+meshHex).brighten(1).rgb();

						mined.highlightHex = new THREE.Color("rgb("+objColor[0]+","+objColor[1]+","+objColor[2]+")");
						mined.originalHex = new THREE.Color("rgb("+cubeColor[0]+","+cubeColor[1]+","+cubeColor[2]+")");
						minedObject.meshes[res] = mined;

						//console.log(mined);
					//}
				//}



				if($scope.minedObjects[index]){
					for(r in $scope.resolutions){
						if(r == res){
							$scope.minedObjects[index].meshes[$scope.selectedRes] = minedObject.meshes[res];
						}else{
							minedObject.meshes[r] = $scope.minedObjects[index].meshes[r];
						}
					}
					//$scope.minedObjects[index].meshes[$scope.selectedRes] = minedObject.meshes[res];
					//minedObject = $scope.minedObjects[index];
					//minedObject = $scope.mergeObject(minedObject,$scope.minedObjects[index]);	
				}
				
				$scope.minedObjects[index] = minedObject;
				//$scope.minedObjects[index].voxelsIndices[$scope.selectedRes] = minedObject.voxelsIndices[$scope.selectedRes];
				//$scope.minedObjects.push(minedObject);
			//}
		});
		$scope.burp();
	}

	$scope.zoomGrid = function(dir){
		$scope.startAnimation();
		$scope.orbit.zoomStep(dir);
	}

	$scope.goHome = function(){
		$scope.startAnimation();
		$scope.orbit.rotateStep("H");
	}



	$scope.$watch("options",function(newValue,oldValue){
		if(newValue.format == "schematic" && $scope.minedObjects.length <= 0){
			$scope.miningMeshes = true;
			$scope.render();
			//$scope.renderer.setSize( $("#minecraft-draw-area").width(), $("#minecraft-draw-area").height() );
			$timeout(function(){
				//generazione forme minecraft
				$scope.computeMines();

				$scope.pivot.children = [];
				for(var m=0;m<$scope.minedObjects.length;m++){
					//elimino la mesh se presente
					var toDel = $scope.scene.getObjectByName("mined-mesh-"+m);

					if(toDel){
						$scope.scene.remove(toDel,true);
						toDel.material.dispose();
						toDel.geometry.dispose();	
					}

					$scope.pivot.add($scope.minedObjects[m].meshes[$scope.selectedRes]);
					$scope.minedObjects[m].meshes[$scope.selectedRes].position.sub($scope.pivot.position.clone());

				}
				$scope.scene.add($scope.pivot);
				$scope.pivot.quaternion.setFromEuler(new THREE.Euler(
					-Math.PI / 2,
					0,
					0,
					"XYZ"	
				));
				$scope.pivot.updateMatrix(); 
				$scope.pivot.updateMatrixWorld(); 

				var rotatedPivotBB = new THREE.Box3().setFromObject($scope.pivot);
				
				minY = rotatedPivotBB.min.y;
				$scope.grass.position.y = minY - 1;
				$scope.ground.position.y = minY - 4;

				$scope.scene.remove($scope.scene.getObjectByName("minecraft-character",true));
				var characterScale = $scope.resolutions[$scope.selectedRes]*2;

        		$scope.character	= new THREEx.MinecraftChar("./lib/minecraft/images/agentsmith.png");
				$scope.character.root.name = "minecraft-character";
				$scope.character.root.position.copy(new THREE.Vector3(-$scope.$parent.gridSize.w/2 + 8 ,minY,$scope.$parent.gridSize.h/2 - 8));
				
				$scope.character.root.scale.copy(new THREE.Vector3(characterScale,characterScale,characterScale));
				
				$scope.scene.add($scope.character.root);
					
				$scope.$parent.safeApply(function(){
					$scope.miningMeshes = false;	
				});


				

				$scope.camera.aspect = ($("#minecraft-draw-area .canvas").width()/$("#minecraft-draw-area .canvas").height());
				$("#minecraft-draw-area .canvas").append($scope.renderer.domElement);
				$scope.renderer.setSize( $("#minecraft-draw-area .canvas").width(), $("#minecraft-draw-area .canvas").height() );
				$scope.onWindowResize();
				$scope.render();

			},10);
		}
		$scope.burp();
	},true);

    $scope.ok = function () {


    	if($scope.options.format == "schematic"){
    		/*var schematic = new Schematic(w,h,d);
    		var schematic = $scope.schematics[$scope.selectedRes].dump();*/

    		var o = Math.floor(minX) - Math.floor(minX) % $scope.step,
            r = Math.floor(minY) - Math.floor(minY) % $scope.step,
            l = Math.floor(minZ) - Math.floor(minZ) % $scope.step,
            a = Math.ceil(maxX + $scope.step) - Math.ceil(maxX) % $scope.step,
            s = Math.ceil(maxY + $scope.step) - Math.ceil(maxY) % $scope.step,
            q = Math.ceil(maxZ + $scope.step) - Math.ceil(maxZ) % $scope.step,
            u = Math.floor((a - o) / $scope.step),
            p = Math.floor((s - r) / $scope.step),
            m = Math.floor((q - l) / $scope.step),

            blocks = new Uint8Array(u * p * m);
            var v = 0;

    		for (z = l; z < q; z += $scope.step){
                for (y = s - $scope.step; y >= r; y -= $scope.step){
                    for (x = o; x < a; x += $scope.step) {
                        var g = x + "_" + y + "_" + z;
                        if (g in voxels[$scope.selectedRes]) {
                            blocks[v] = voxels[$scope.selectedRes][g].colorIndex;
                        }
                        v++;
                    }
                }
            }
            bdata = new Uint8Array(u * p * m);



    		var schematic = window.nbt.writeUncompressed({
                name: "Schematic",
                value: {
                    Width: {
                        type: "short",
                        value: u
                    },
                    Height: {
                        type: "short",
                        value: m
                    },
                    Length: {
                        type: "short",
                        value: p
                    },
                    Materials: {
                        type: "string",
                        value: "Alpha"
                    },
                    Blocks: {
                        type: "byteArray",
                        value: blocks
                    },
                    Data: {
                        type: "byteArray",
                        value: bdata
                    },
                    Entities: {
                        type: "list",
                        value: {
                            type: "int",
                            value: 0
                        }
                    },
                    TileEntities: {
                        type: "list",
                        value: {
                            type: "int",
                            value: 0
                        }
                    }
                }
            });



    		//$scope.options.schematic = $scope.schematics[$scope.selectedRes].dump();

    		var fileName = translations[currentLanguage]["file_name"];
    		blob = new Blob([schematic], {type: 'application/octet-stream'});
			if($scope.$parent.modelerSettings.projectName.length > 0){
				fileName = $scope.modelerSettings.$parent.projectName;
			}
			
			saveAs(blob, fileName+".schematic");
			
			
			

    		for(var m=0;m<$scope.minedObjects.length;m++){
				var toDel = $scope.scene.getObjectByName("mined-mesh-"+m);
				$scope.scene.remove(toDel,true);
				toDel.geometry.dispose();
				toDel.material.dispose();
			}
    		
    		$scope.miningMeshes = false; 											
			$scope.minedObjects = [];
			voxels = {
				"hi"	: {},
				"mid"	: {},
				"low"	: {}
			};
			voxelsFake = {};
			minX = Infinity;
			minY = Infinity;
			minZ = Infinity;
			maxX = -Infinity;
			maxY = -Infinity;
			maxZ = -Infinity;
			B = 100000000;
			minX = B, maxX = -B, minY = B, maxY = -B, minZ = B, maxZ = -B;
		
			$scope.schematics = {
				"hi" 	: null,
				"mid" 	: null,
				"low" 	: null
			}
			$scope.selectedRes = "low";
    	}

    	var options = superClone($scope.options);
    	
		$scope.options = {
			format : null
		};

		
		

		

    	$uibModalInstance.close({ options: options });
    	
  	};

    $scope.cancel = function () {
    	if($scope.options.format == "schematic"){
    		var schematic = $scope.schematics[$scope.selectedRes].dump();
    		$scope.options.schematics = new Blob([schematic], {type: 'application/octet-stream'});

    		for(var m=0;m<$scope.minedObjects.length;m++){
				var toDel = $scope.scene.getObjectByName("mined-mesh-"+m);
				$scope.scene.remove(toDel,true);
				toDel.geometry.dispose();
				toDel.material.dispose();
			}
    		
    		$scope.miningMeshes = false; 											
			$scope.minedObjects = [];
			voxels = {
				"hi"	: {},
				"mid"	: {},
				"low"	: {}
			};
			voxelsFake = {};
			minX = Infinity;
			minY = Infinity;
			minZ = Infinity;
			maxX = -Infinity;
			maxY = -Infinity;
			maxZ = -Infinity;
			B = 100000000;
			minX = B, maxX = -B, minY = B, maxY = -B, minZ = B, maxZ = -B;
		
			$scope.schematics = {
				"hi" 	: null,
				"mid" 	: null,
				"low" 	: null
			}
			$scope.selectedRes = "low";
    	}

    	$scope.options = {
			format : null
		};

    	$uibModalInstance.dismiss('cancel');
  	};

  	$scope.burp();
});

//controller per l'esportazione delle figure selezionate
sugarcadApp.controller('exportSelectedModalController', function ($scope, $uibModalInstance, $http, $timeout) {
	
	$scope.animationframe = undefined;
	
	$scope.burp = function(){
		$scope.$broadcast("$$rebind::exportModalBurp");
		$scope.$broadcast("$$rebind::exportAndSendModalBurp");
		$scope.$broadcast("$$rebind::exportSelectedModalBurp");
	}

	$scope.startAnimation = function(){
		//$scope.togglePlane(false);
		$scope.stopAnimation();
		$scope.animationframe = window.requestAnimationFrame( $scope.startAnimation );
		//TWEEN.update();
		$scope.render();	
	}
	
	//stoppa l'animazione
	$scope.stopAnimation = function(){
		window.cancelAnimationFrame($scope.animationframe);
		$scope.animationframe = undefined;	
		//$scope.togglePlane(true);
	}

	$scope.render = function(){
		//if(!$scope.disableRender){
			if($scope.orbit && typeof $scope.orbit.getZoomConstraint === 'function'){
				$scope.camera.zoom = $scope.orbit.getZoomConstraint();
			}
			if($scope.orbit && typeof $scope.orbit.update === 'function'){
				$scope.orbit.update();
			}		
			$scope.steadyLight.position.copy($scope.camera.position);
			$scope.steadyLightCube.position.copy($scope.cameraCube.position);
			$scope.renderer.render( $scope.scene, $scope.camera );
		//}
	}

	$scope.onWindowResize = function(event) {
		if($scope.camera){
			$scope.camera.zoom = 1;
			$scope.camera.updateProjectionMatrix();
			if($scope.orbit && typeof $scope.orbit.update === 'function'){
				$scope.orbit.update();
			}
			$scope.render();
		}
	}

	$scope.onOrbitStart = function(){
		$scope.lastClick = moment();
		$scope.cameraPosStart = $scope.camera.position.clone();
		$scope.startAnimation();
	}

	$scope.onOrbitEnd = function(event){
		
		var now = moment();
		var clickDiff = now.diff($scope.lastClick);

		//se sto ruotando o zoomando fermo la propagazione dell'evento
		if(!$scope.camera.position.equals($scope.cameraPosStart) && clickDiff > 50){
			$scope.orbit.setStateNone();
			$scope.preventDeselct = true;
			//event.preventDefault();
			//event.stopPropagation();
		}else{
			$scope.preventDeselct = false;
		}
		$scope.stopAnimation();
	}

	$scope.onOrbitRunning = function(event){
		if(!$scope.transforming && !$scope.translateMode){
			$scope.safeApply(function(){
				if($scope.orbit && typeof $scope.orbit.getZoomConstraint === 'function'){
					$scope.cameraZoom = $scope.orbit.getZoomConstraint();
				}
				
				var initialPosition = $scope.cameraCube.position.clone();

				var offset = new THREE.Vector3();

				var phi = $scope.orbit.getConstraint().getPolarAngle();
				var theta = $scope.orbit.getConstraint().getAzimuthalAngle();
				var radius = initialPosition.distanceTo(new THREE.Vector3());


				offset.x = radius * Math.sin( phi ) * Math.sin( theta );
				offset.y = radius * Math.cos( phi );
				offset.z = radius * Math.sin( phi ) * Math.cos( theta );

				initialPosition.copy( new THREE.Vector3() ).add( offset );
			});
		}
	}


	$scope.renderer; 

	$scope.camera = new THREE.PerspectiveCamera(45, $("#minecraft-draw-area-single").width()/$("#minecraft-draw-area-single").height(), 1, 100000);
	$scope.camera.position.set( 0, 200, ($scope.$parent.gridSize.h/2 + 150) );
	$scope.camera.lookAt( new THREE.Vector3());

	$scope.scene = new THREE.Scene(); //creo la scena
	$scope.lights = [];
	_.each($scope.$parent.lightPositions,function(position,index){
		var light = new THREE.DirectionalLight( 0xffffff,0.5-(index*0.02));
		var lightCube = new THREE.DirectionalLight( 0xcccccc,0.05);
		
		if(index == 0){
			light.castShadow = true;
		}else{
			light.castShadow = false;
		}

		light.shadow.camera.visible = true;		
		light.shadow.camera.left = -$scope.gridSize.w/2;
		light.shadow.camera.right = $scope.gridSize.w/2;
		light.shadow.camera.top = $scope.gridSize.h/2;
		light.shadow.camera.bottom = -$scope.gridSize.h/2;
		light.shadow.soft = true;
		light.position.set( position[0], position[1], position[2] );
		light.shadow.bias = 0.0001;
		light.shadow.camera.near = 200;
		light.shadow.camera.far = $scope.camera.far;
		light.shadow.camera.fov = 50;
		light.shadow.bias = 0;
		light.shadow.mapSize.width = 2048;
		light.shadow.mapSize.height = 2048;

		$scope.lights.push(light);
		$scope.scene.add(light);
		//$scope.sceneCube.add(lightCube);
	}); 

	//aggiungo la luce mobile 
	$scope.steadyLight = new THREE.DirectionalLight(0xffffff,0.3);
	$scope.steadyLight.position.copy($scope.camera.position);
	$scope.lights.push($scope.steadyLight);
	$scope.scene.add($scope.steadyLight);

	//aggiungo la luce ambientale
	$scope.ambientLight = new THREE.AmbientLight(0x5A5A5A,1);
	$scope.lights.push($scope.ambientLight);
	$scope.scene.add($scope.ambientLight);

	//creo la griglia del piano di lavoro
	/*$scope.grid = new THREE.Workplane( $scope.$parent.gridSize, $scope.$parent.gridStep, $scope.$parent.loadedFonts["lato-regular"] );
	$scope.grid.position.y = 0;
	$scope.scene.add($scope.grid);*/
	$scope.grass = new THREE.Mesh(
		new THREE.BoxGeometry( $scope.$parent.gridSize.w, 2, $scope.$parent.gridSize.h),
		new THREE.MeshLambertMaterial( { visible: true,color:0x30cc71, side: THREE.FrontSide} )
	);
	$scope.ground = new THREE.Mesh(
		new THREE.BoxGeometry( $scope.$parent.gridSize.w, 6, $scope.$parent.gridSize.h),
		new THREE.MeshLambertMaterial( { visible: true,color:0xc69f7f, side: THREE.FrontSide} )
	);
	$scope.grass.position.y = 0;
	$scope.ground.position.y = -4;
	$scope.scene.add($scope.grass);
	$scope.scene.add($scope.ground);

	//aggiungo i piani alla scena
	$scope.plane = new THREE.Mesh(
		new THREE.PlaneBufferGeometry( window.innerWidth, window.innerHeight, 8, 8 ),
		new THREE.MeshBasicMaterial({visible: false})
	);
	
	/*$scope.plane2 = new THREE.Mesh(
		new THREE.PlaneBufferGeometry(  $scope.$parent.gridSize.w, $scope.$parent.gridSize.h, 1, 1 ),
		new THREE.MeshLambertMaterial( { visible: true,color:0xffffff, side: THREE.FrontSide,transparent: true, opacity: 0.1 } )
	);
	$scope.plane2.name = "secondPlane";
	$scope.plane2.receiveShadow = true;
	$scope.plane2.rotation.x = 270 * Math.PI / 180; //1.5708 - 90° in radianti*/

	$scope.scene.add($scope.plane);
	//$scope.scene.add($scope.plane2);
	
	$scope.renderer = new THREE.WebGLRenderer( { antialias: $scope.$parent.antialias,preserveDrawingBuffer:true,alpha: true } );
	$scope.renderer.setClearColor( 0xfafafa,0 );

	$scope.renderer.setSize( $("#minecraft-draw-area-single").width(), $("#minecraft-draw-area-single").height() );
	$scope.renderer.sortObjects = false;
	$scope.renderer.shadowMap.enabled = true;
	$scope.renderer.shadowMap.type = THREE.PCFShadowMap;
	$scope.renderer.setPixelRatio( window.devicePixelRatio );

	//console.log($scope.renderer.domElement);

	$("#minecraft-draw-area-single .canvas").append($scope.renderer.domElement);

	//creo il sistema di orbit
	$scope.orbit = new THREE.OrbitControls( $scope.camera, $scope.renderer.domElement );
	$scope.orbit.enableDamping = false;
	$scope.orbit.dampingFactor = 1;
	$scope.orbit.enableZoom = true;
	$scope.orbit.enableKeys = false;

	$scope.orbit.addEventListener("start",$scope.onOrbitStart,false);
	$scope.orbit.addEventListener("end",$scope.onOrbitEnd,false);
	$scope.orbit.addEventListener("change",$scope.onOrbitRunning,false);

	//$scope.onWindowResize();

	$scope.render();

	$scope.options = {
		format : null
	};

	// Funzione per gestire il click sul formato: se non è schematic, scarica e chiudi automaticamente
	$scope.selectFormat = function(formatId) {
		if(formatId === 'schematic' && !$scope.isGeometryToolAllowed($scope.selectedObjects))return;
		$scope.options.format = formatId;
		$scope.burp();
		// Se non è schematic, scarica e chiudi automaticamente
		if(formatId !== 'schematic') {
			$scope.ok();
		}
	};

	$scope.formats = 
		{
			"stl" : {
				name : ".STL"
			},
			"obj" : {
				name : ".OBJ"
			},
			"spj" : {
				name : ".SPJ"
			},
			"schematic" : {
				name : ".SCHEMATIC"
			},
			"png" : {
				name : ".PNG"
			}
		};
	var cubes = [];
	var voxels = {
		"hi"	: {},
		"mid"	: {},
		"low"	: {}
	};
	var voxelsFake = {};
	var minX = Infinity;
	var minY = Infinity;
	var minZ = Infinity;
	var maxX = -Infinity;
	var maxY = -Infinity;
	var maxZ = -Infinity;
	var B = 100000000;
	var minX = B, maxX = -B, minY = B, maxY = -B, minZ = B, maxZ = -B;
	$scope.miningMeshes = false; 											//flag per la generazione dei blocchi di Minecraft
	$scope.minedObjects = [];
	$scope.resolutions = {
		"hi" 	: 1,
		"mid" 	: 3,
		"low" 	: 5
	};
	$scope.schematics = {
		"hi" 	: null,
		"mid" 	: null,
		"low" 	: null
	}

	$scope.pivot = new THREE.Group();
	$scope.pivotCenter = new THREE.Vector3();

	$scope.meshesColors = [];

	$scope.schematic = null;
	$scope.selectedRes = "low";
	$scope.step = $scope.resolutions[$scope.selectedRes];

	$scope.changeResolution = function(res){
		$scope.selectedRes = res;
		if(Object.keys(voxels[$scope.selectedRes]).length <= 0){
			$scope.miningMeshes = true;
		}

		$timeout(function(){
			var nu = false;
			for(var c=$scope.pivot.children.length;c > 0;c--){
				$scope.pivot.remove($scope.pivot.children[c-1]);
			}

			if(Object.keys(voxels[$scope.selectedRes]).length <= 0){
				nu = true;
				$scope.computeMines();
			}
			var resolution = $scope.resolutions[$scope.selectedRes];
			$scope.step = resolution;
			

			for(var c=$scope.pivot.children.length;c > 0;c--){
				var name = $scope.pivot.children[c-1].name;
				$scope.pivot.remove($scope.pivot.children[c-1]);

				//elimino la mesh se presente
				var toDel = $scope.scene.getObjectByName(name);

				if(toDel){
					$scope.scene.remove(toDel,true);
					toDel.material.dispose();
					toDel.geometry.dispose();	
				}
			}

			for(var m=0;m<$scope.minedObjects.length;m++){
				//elimino la mesh se presente
				//$scope.scene.remove($scope.scene.getObjectByName("mined-mesh-"+m),true);
				/*for(var c=$scope.pivot.children.length;c > 0;c--){
					$scope.pivot.remove($scope.pivot.children[c-1]);
				}*/

				//aggiungo le mesh a giusta risoluzione
				$scope.pivot.add($scope.minedObjects[m].meshes[$scope.selectedRes]);
				if(nu){
					$scope.minedObjects[m].meshes[$scope.selectedRes].position.sub($scope.pivot.position.clone());
				}
			}

			if(nu){
				$scope.pivot.quaternion.setFromEuler(new THREE.Euler(
					-Math.PI / 2,
					0,
					0,
					"XYZ"	
				));
				$scope.pivot.updateMatrix(); 
				$scope.pivot.updateMatrixWorld(); 
			}

			var rotatedPivotBB = new THREE.Box3().setFromObject($scope.pivot);
				
			minY = rotatedPivotBB.min.y;
			$scope.grass.position.y = minY - 1;
			$scope.ground.position.y = minY - 4;


			$scope.$parent.safeApply(function(){
				$scope.miningMeshes = false;	
			});

			var characterScale = $scope.resolutions[$scope.selectedRes]*2;
			$scope.character = $scope.scene.getObjectByName("minecraft-character",true);
			$scope.character.position.copy(new THREE.Vector3(-$scope.$parent.gridSize.w/2 + 8 ,minY,$scope.$parent.gridSize.h/2 - 8));
			$scope.character.scale.copy(new THREE.Vector3(characterScale,characterScale,characterScale))

			$scope.render();
			$scope.burp();
		},50);
	}

	$scope.hoverIn = function(m){
		var obj = $scope.scene.getObjectByName("mined-mesh-"+m);
		obj.material.color = obj.highlightHex.clone();
		$scope.burp();
		$scope.render();
	}

	$scope.hoverOut = function(m){
		var obj = $scope.scene.getObjectByName("mined-mesh-"+m);
		obj.material.color = obj.originalHex.clone();
		$scope.burp();
		$scope.render();
	}

	$scope.toggledMesh = null;

	$scope.openColorList = function(m){
		$scope.toggledMesh = m;
		$scope.burp();
	}

	$scope.clickListen = function(mah){
		var clickindexes = [
			$(mah.target).closest(".color-selection-list").length,
			$(mah.target).closest(".main-list").length
		];

		if((clickindexes[0] == 0) && (clickindexes[1] == 0)){
			$scope.toggledMesh = null;
		}
		$scope.burp();
	}

	$scope.setMineColor = function(color){

		var obj = $scope.scene.getObjectByName("mined-mesh-"+$scope.toggledMesh);
		var color = color.replace("#","");
		var mineColor = $scope.mapMineColor(color);
		$scope.meshesColors[$scope.toggledMesh] = mineColor;

		$scope.minedObjects[$scope.toggledMesh].color = mineColor;
		var meshHex = obj.material.color.getHexString();
		var objColor = chroma('#'+color).rgb();
		var objHighlightColor = chroma('#'+color).brighten(1).rgb();

		for(res in $scope.minedObjects[$scope.toggledMesh].meshes){
			var mesh = $scope.minedObjects[$scope.toggledMesh].meshes[res];

			mesh.material.color = new THREE.Color("rgb("+objColor[0]+","+objColor[1]+","+objColor[2]+")");
			mesh.originalHex = new THREE.Color("rgb("+objColor[0]+","+objColor[1]+","+objColor[2]+")");
			mesh.highlightHex = new THREE.Color("rgb("+objHighlightColor[0]+","+objHighlightColor[1]+","+objHighlightColor[2]+")");
		}


		for(res in $scope.minedObjects[$scope.toggledMesh].voxelsIndices){

			/*console.log(voxels[res]);
			for(voxels in voxels[res]){
				voxels.colorIndex = 
			}*/

			for(var i=0; i<$scope.minedObjects[$scope.toggledMesh].voxelsIndices[res].length; i++ ){
				var indices = $scope.minedObjects[$scope.toggledMesh].voxelsIndices[res][i];
				var idx = indices[0]+"_"+indices[1]+"_"+indices[2];

				voxels[res][idx].colorIndex = mineColor.mineIndex;
			}
		}

		$scope.toggledMesh = null;
		$scope.burp();
		$scope.render();
	}

	$scope.computeFaceHotPoint = function (t, e) {
        var i = new THREE.Plane,
            n = [new THREE.Line3, new THREE.Line3, new THREE.Line3],
            o = new THREE.Vector3,
            r = new THREE.Vector3,
            l = new THREE.Vector3,
            s = 1 / 0;
        if (i.setFromCoplanarPoints(t.a, t.b, t.c), i.projectPoint(e, o), !0 === t.containsPoint(o)) l.copy(o);
        else {
            n[0].set(t.a, t.b), n[1].set(t.b, t.c), n[2].set(t.c, t.a);
            for (var q = 0; q < n.length; q++) {
                n[q].closestPointToPoint(o, !0, r);
                var h = o.distanceToSquared(r);
                h < s && (s = h, l.copy(r))
            }
        }
        return l;
    }

    $scope.getTriangleBounds = function(t) {
        var e = t.a.clone();
        e.x = t.b.x < e.x ? t.b.x : e.x, e.x = t.c.x < e.x ? t.c.x : e.x, e.y = t.b.y < e.y ? t.b.y : e.y, e.y = t.c.y < e.y ? t.c.y : e.y, e.z = t.b.z < e.z ? t.b.z : e.z, e.z = t.c.z < e.z ? t.c.z : e.z;
        var i = t.a.clone();
        return i.x = t.b.x > i.x ? t.b.x : i.x, i.x = t.c.x > i.x ? t.c.x : i.x, i.y = t.b.y > i.y ? t.b.y : i.y, i.y = t.c.y > i.y ? t.c.y : i.y, i.z = t.b.z > i.z ? t.b.z : i.z, i.z = t.c.z > i.z ? t.c.z : i.z, {
            min: e,
            max: i
        }
    }

	$scope.computeMines = function(){
		_.each($scope.$parent.selectedObjects,function(mesh){
			if($scope.$parent.isDefined(mesh.parent)){
				if(mesh.parent.type != "Mesh" && !mesh.hole){

					mesh.geometry.computeBoundingBox ();
			        var bBox = mesh.geometry.boundingBox;

			        // compute overall bbox
		            /*minX = Math.min (minX, bBox.min.x + mesh.position.x);
		            minY = Math.min (minY, bBox.min.y + mesh.position.y);
		            minZ = Math.min (minZ, bBox.min.z + mesh.position.z);
		            maxX = Math.max (maxX, bBox.max.x + mesh.position.x);
		            maxY = Math.max (maxY, bBox.max.y + mesh.position.y);
		            maxZ = Math.max (maxZ, bBox.max.z + mesh.position.z);*/
		            minX = $scope.selectionGroup.bb.min.x;
		            minY = $scope.selectionGroup.bb.min.y;
		            minZ = $scope.selectionGroup.bb.min.z;
		            maxX = $scope.selectionGroup.bb.max.x;
		            maxY = $scope.selectionGroup.bb.max.y;
		            maxZ = $scope.selectionGroup.bb.max.z;

				}
			}
		});

		var w = maxX - minX;
		var d = maxZ - minZ;
		var h = maxY - minY;

		$scope.pivotCenter = new THREE.Vector3(
			minX + w/2,
			minY + h/2,
			minZ + d/2
		);

		//console.log($scope.pivotCenter)

		
		$scope.pivot.position.copy($scope.pivotCenter.clone());

		//$scope.schematic = new Schematic(w,h,d);
		//$scope.minedObjects = [];

		_.each($scope.$parent.selectedObjects,function(mesh){
			if($scope.$parent.isDefined(mesh.parent)){
				if(mesh.parent.type != "Mesh" && !mesh.hole){
					var meshClone = mesh.clone();
					meshClone.material = mesh.material.clone();
					meshClone.material.color.set(mesh.originalHex.clone());
					$scope.pivot.add(meshClone);
					//meshClone.position.sub($scope.pivot.position.clone());
				}
			}
		});
	

		//ribalto il pivot per cambiare l'orientamento degli assi
		$scope.pivot.quaternion.setFromEuler(new THREE.Euler(
			Math.PI / 2,
			0,
			0,
			"XYZ"	
		));
		$scope.pivot.updateMatrix(); 
		$scope.pivot.updateMatrixWorld(); 

		var rotatedPivotBB = new THREE.Box3().setFromObject($scope.pivot);
		
		minX = rotatedPivotBB.min.x;
        minY = rotatedPivotBB.min.y;
        minZ = rotatedPivotBB.min.z;
        maxX = rotatedPivotBB.max.x;
        maxY = rotatedPivotBB.max.y;
        maxZ = rotatedPivotBB.max.z;

        if(minY < 0){
        	$scope.pivot.position.y += minY;
        	minY = 0;
        	maxY += minY;
        }

		$scope.schematics["hi"] = new Schematic(w,h,d);
		$scope.schematics["mid"] = new Schematic(w,h,d);
		$scope.schematics["low"] = new Schematic(w,h,d);

		_.each($scope.pivot.children,function(mesh,index){
			//if($scope.$parent.isDefined(mesh.parent)){
			//	if(mesh.parent.type != "Mesh" && !mesh.hole){
					var meshGeometry = mesh.geometry.clone();
	            	var meshMatrix = mesh.matrixWorld.clone();

	            	//var meshSizes = $scope.$parent.computeMeshSizes(mesh);

	            	if(!$scope.meshesColors[index]){
						var color = $scope.mapMineColor(mesh.material.color.getHexString());	
						$scope.meshesColors[index] = color;            		
	            	}else{
	            		var color = $scope.meshesColors[index];
	            	}

	            	//var color = $scope.mapMineColor(mesh.material.color.getHexString());

	            	var minedObject = {};
	            	minedObject.color = color;
	            	minedObject.voxels = {};
	            	minedObject.meshes = {};
	            	
	            	minedObject.voxelsIndices = {
	            		"hi"	: [],
	            		"mid"	: [],
	            		"low"	: []
	            	};



	            	//for(var res in $scope.resolutions){
	            		var res = $scope.selectedRes;
	            		minedObject.tmpVoxels = {};
	            		minedObject.voxels[res] = {};
						var resolution = $scope.resolutions[res];
						$scope.step = resolution;

						var vertices = meshGeometry.vertices;
                    	var faces = meshGeometry.faces;
                    	
                		for (fac = 0; fac < faces.length; fac++) {
		                    var face = faces[fac],
		                        u = vertices[face.a].clone(),
		                        p = vertices[face.b].clone(),
		                        d = vertices[face.c].clone();
		                    u.applyMatrix4(meshMatrix); 
		                    p.applyMatrix4(meshMatrix); 
		                    d.applyMatrix4(meshMatrix);
		                    var t = new THREE.Triangle(u, p, d);

		                    var i = $scope.getTriangleBounds(t),
					            n = i.min,
					            l = i.max;

					        //console.log(i);
					        for (x = Math.floor(n.x) - Math.floor(n.x) % $scope.step; x < Math.ceil(l.x + $scope.step) - Math.ceil(l.x) % $scope.step; x += $scope.step){
					            for (y = Math.floor(n.y) - Math.floor(n.y) % $scope.step; y < Math.ceil(l.y + $scope.step) - Math.ceil(l.y) % $scope.step; y += $scope.step){
					                for (z = Math.floor(n.z) - Math.floor(n.z) % $scope.step; z < Math.ceil(l.z + $scope.step) - Math.ceil(l.z) % $scope.step; z += $scope.step) {
					                    var s = new THREE.Vector3(x, y, z),
					                        q = $scope.computeFaceHotPoint(t, s),
					                        h = s.distanceTo(q);
					                    if (h < $scope.step - .1) {

					                    	var idx = s.x + "_" + s.y + "_" + s.z;

					                        var toAdd = {
				            					"x": s.x ,
				            					"y": s.y , 
				            					"z": s.z , 
				            					"color": color.color,
				            					"colorIndex" : color.mineIndex,
				            					"ix": s.x, 
				            					"iy": s.y, 
				            					"iz": s.z,
				            					"distance" : h
				            				};

					                        if(idx in voxels[res]) {
					                            var p = voxels[res][idx];
					                            if(h < p.distance){
					                            	voxels[res][idx] = toAdd;
					                            	minedObject.tmpVoxels[idx] = toAdd;
					                            	minedObject.voxelsIndices[res].push([toAdd.x,toAdd.y,toAdd.z]);
					                            	//$scope.schematics[res].setBlockID(toAdd.x,toAdd.y,toAdd.z,toAdd.colorIndex);
					                            }
					                             //h < p.distance && (voxels[res][idx] = toAdd)
					                        }else{
					                        	voxels[res][idx] = toAdd;
					                        	minedObject.tmpVoxels[idx] = toAdd;
					                        	minedObject.voxelsIndices[res].push([toAdd.x,toAdd.y,toAdd.z]);
					                        	//$scope.schematics[res].setBlockID(toAdd.x,toAdd.y,toAdd.z,toAdd.colorIndex);
					                        }
					                    }
					                }
					            }
					        }
						}

						var geometry = new THREE.Geometry();
			            var cubeColor = chroma(minedObject.color.color).rgb();
			            
			            for(t in minedObject.tmpVoxels){

			            	var vertCount = geometry.vertices.length;
			            	var pos = minedObject.tmpVoxels[t];
			            	//console.log(step);
							var cubeGeometry = new THREE.BoxGeometry($scope.step, $scope.step, $scope.step);
							cubeGeometry.translate(pos.x, pos.y, pos.z);

							/*for(var ver = 0; ver<cubeGeometry.vertices.length; ver++){
								geometry.vertices.push(cubeGeometry.vertices[ver]);
							}

							for(var fac = 0; fac<cubeGeometry.faces.length; fac++){
								var face = cubeGeometry.faces[fac];
								face.a = face.a+vertCount;
								face.b = face.b+vertCount;
								face.c = face.c+vertCount;
								geometry.faces.push(face);
							}*/

							geometry.merge(cubeGeometry);
			            }


			            geometry.mergeVertices();
			            geometry.computeBoundingBox();
			            geometry.center();

			            var wireMaterial = new THREE.MeshLambertMaterial( { 
							color 		: new THREE.Color("rgb("+cubeColor[0]+","+cubeColor[1]+","+cubeColor[2]+")"), 
							shading 	: THREE.FlatShading,
							side 		: THREE.DoubleSide,
							transparent : false
							
						} );
						var mined = new THREE.Mesh( geometry, wireMaterial );
						mined.name = "mined-mesh-"+index;
						var tragetVector = new THREE.Vector3();
						mesh.getWorldPosition(tragetVector);
						mined.position.copy(tragetVector);

						var meshHex = mined.material.color.getHexString();
						var objColor = chroma('#'+meshHex).brighten(1).rgb();

						mined.highlightHex = new THREE.Color("rgb("+objColor[0]+","+objColor[1]+","+objColor[2]+")");
						mined.originalHex = new THREE.Color("rgb("+cubeColor[0]+","+cubeColor[1]+","+cubeColor[2]+")");
						minedObject.meshes[res] = mined;

						//console.log(mined);
					//}
				//}

				if($scope.minedObjects[index]){
					for(r in $scope.resolutions){
						if(r == res){
							$scope.minedObjects[index].meshes[$scope.selectedRes] = minedObject.meshes[res];
						}else{
							minedObject.meshes[r] = $scope.minedObjects[index].meshes[r];
						}
					}
					//$scope.minedObjects[index].meshes[$scope.selectedRes] = minedObject.meshes[res];
					//minedObject = $scope.minedObjects[index];
					//minedObject = $scope.mergeObject(minedObject,$scope.minedObjects[index]);	
				}
				
				$scope.minedObjects[index] = minedObject;				//$scope.minedObjects.push(minedObject);
			//}
		});
	
		$scope.burp();
	}

	$scope.zoomGrid = function(dir){
		$scope.startAnimation();
		$scope.orbit.zoomStep(dir);
	}

	$scope.goHome = function(){
		$scope.startAnimation();
		$scope.orbit.rotateStep("H");
	}



	$scope.$watch("options",function(newValue,oldValue){
		if(newValue.format == "schematic" && $scope.minedObjects.length <= 0){
			$scope.miningMeshes = true;
			$scope.render();
			//$scope.renderer.setSize( $("#minecraft-draw-area").width(), $("#minecraft-draw-area").height() );
			$timeout(function(){
				//generazione forme minecraft
				$scope.computeMines();

				$scope.pivot.children = [];
				for(var m=0;m<$scope.minedObjects.length;m++){
					//elimino la mesh se presente
					var toDel = $scope.scene.getObjectByName("mined-mesh-"+m);

					if(toDel){
						$scope.scene.remove(toDel,true);
						toDel.material.dispose();
						toDel.geometry.dispose();	
					}

					//aggiungo le mesh a giusta risoluzione
					//$scope.scene.add($scope.minedObjects[m].meshes[$scope.selectedRes]);

					$scope.pivot.add($scope.minedObjects[m].meshes[$scope.selectedRes]);
					$scope.minedObjects[m].meshes[$scope.selectedRes].position.sub($scope.pivot.position.clone());

				}
				$scope.scene.add($scope.pivot);
				$scope.pivot.quaternion.setFromEuler(new THREE.Euler(
					-Math.PI / 2,
					0,
					0,
					"XYZ"	
				));
				$scope.pivot.updateMatrix(); 
				$scope.pivot.updateMatrixWorld(); 

				var rotatedPivotBB = new THREE.Box3().setFromObject($scope.pivot);
				
				minY = rotatedPivotBB.min.y;
				$scope.grass.position.y = minY - 1;
				$scope.ground.position.y = minY - 4;

				$scope.scene.remove($scope.scene.getObjectByName("minecraft-character",true));
				var characterScale = $scope.resolutions[$scope.selectedRes]*2;

        		$scope.character	= new THREEx.MinecraftChar("./lib/minecraft/images/agentsmith.png");
				$scope.character.root.name = "minecraft-character";
				$scope.character.root.position.copy(new THREE.Vector3(-$scope.$parent.gridSize.w/2 + 8 ,minY,$scope.$parent.gridSize.h/2 - 8));
				
				$scope.character.root.scale.copy(new THREE.Vector3(characterScale,characterScale,characterScale));
				
				$scope.scene.add($scope.character.root);
					
				$scope.$parent.safeApply(function(){
					$scope.miningMeshes = false;	
				});


				

				$scope.camera.aspect = ($("#minecraft-draw-area-single .canvas").width()/$("#minecraft-draw-area-single .canvas").height());
				$("#minecraft-draw-area-single .canvas").append($scope.renderer.domElement);
				$scope.renderer.setSize( $("#minecraft-draw-area-single .canvas").width(), $("#minecraft-draw-area-single .canvas").height() );
				$scope.onWindowResize();
				$scope.render();

			},10);

		}
		$scope.burp();
	},true);

    $scope.ok = function () {

    	if($scope.options.format == "schematic"){
    		/*var schematic = new Schematic(w,h,d);
    		var schematic = $scope.schematics[$scope.selectedRes].dump();*/

    		var o = Math.floor(minX) - Math.floor(minX) % $scope.step,
            r = Math.floor(minY) - Math.floor(minY) % $scope.step,
            l = Math.floor(minZ) - Math.floor(minZ) % $scope.step,
            a = Math.ceil(maxX + $scope.step) - Math.ceil(maxX) % $scope.step,
            s = Math.ceil(maxY + $scope.step) - Math.ceil(maxY) % $scope.step,
            q = Math.ceil(maxZ + $scope.step) - Math.ceil(maxZ) % $scope.step,
            u = Math.floor((a - o) / $scope.step),
            p = Math.floor((s - r) / $scope.step),
            m = Math.floor((q - l) / $scope.step),

            blocks = new Uint8Array(u * p * m);
            var v = 0;

    		for (z = l; z < q; z += $scope.step){
                for (y = s - $scope.step; y >= r; y -= $scope.step){
                    for (x = o; x < a; x += $scope.step) {
                        var g = x + "_" + y + "_" + z;
                        if (g in voxels[$scope.selectedRes]) {
                            blocks[v] = voxels[$scope.selectedRes][g].colorIndex;
                        }
                        v++;
                    }
                }
            }
            bdata = new Uint8Array(u * p * m);



    		var schematic = window.nbt.writeUncompressed({
                name: "Schematic",
                value: {
                    Width: {
                        type: "short",
                        value: u
                    },
                    Height: {
                        type: "short",
                        value: m
                    },
                    Length: {
                        type: "short",
                        value: p
                    },
                    Materials: {
                        type: "string",
                        value: "Alpha"
                    },
                    Blocks: {
                        type: "byteArray",
                        value: blocks
                    },
                    Data: {
                        type: "byteArray",
                        value: bdata
                    },
                    Entities: {
                        type: "list",
                        value: {
                            type: "int",
                            value: 0
                        }
                    },
                    TileEntities: {
                        type: "list",
                        value: {
                            type: "int",
                            value: 0
                        }
                    }
                }
            });



    		//$scope.options.schematic = $scope.schematics[$scope.selectedRes].dump();

    		var fileName = translations[currentLanguage]["file_name"];
    		blob = new Blob([schematic], {type: 'application/octet-stream'});
			if($scope.$parent.modelerSettings.projectName.length > 0){
				fileName = $scope.modelerSettings.$parent.projectName;
			}

			saveAs(blob, fileName+".schematic");
			
			

    		for(var m=0;m<$scope.minedObjects.length;m++){
				var toDel = $scope.scene.getObjectByName("mined-mesh-"+m);
				$scope.scene.remove(toDel,true);
				toDel.geometry.dispose();
				toDel.material.dispose();
			}
    		
    		$scope.miningMeshes = false; 											
			$scope.minedObjects = [];
			voxels = {
				"hi"	: {},
				"mid"	: {},
				"low"	: {}
			};
			voxelsFake = {};
			minX = Infinity;
			minY = Infinity;
			minZ = Infinity;
			maxX = -Infinity;
			maxY = -Infinity;
			maxZ = -Infinity;
			B = 100000000;
			minX = B, maxX = -B, minY = B, maxY = -B, minZ = B, maxZ = -B;
		
			$scope.schematics = {
				"hi" 	: null,
				"mid" 	: null,
				"low" 	: null
			}
			$scope.selectedRes = "low";
    	}

    	var options = superClone($scope.options);
    	$scope.options = {
			format : null,
			send   : false
		};

    	$uibModalInstance.close({ options: options });
    	
  	};

    $scope.cancel = function () {
    	if($scope.options.format == "schematic"){
    		var schematic = $scope.schematics[$scope.selectedRes].dump();
    		$scope.options.schematics = new Blob([schematic], {type: 'application/octet-stream'});

    		for(var m=0;m<$scope.minedObjects.length;m++){
				var toDel = $scope.scene.getObjectByName("mined-mesh-"+m);
				$scope.scene.remove(toDel,true);
				toDel.geometry.dispose();
				toDel.material.dispose();
			}
    		
    		$scope.miningMeshes = false; 											
			$scope.minedObjects = [];
			voxels = {
				"hi"	: {},
				"mid"	: {},
				"low"	: {}
			};
			voxelsFake = {};
			minX = Infinity;
			minY = Infinity;
			minZ = Infinity;
			maxX = -Infinity;
			maxY = -Infinity;
			maxZ = -Infinity;
			B = 100000000;
			minX = B, maxX = -B, minY = B, maxY = -B, minZ = B, maxZ = -B;
		
			$scope.schematics = {
				"hi" 	: null,
				"mid" 	: null,
				"low" 	: null
			}
			$scope.selectedRes = "low";
    	}

    	$scope.options = {
			format 	: null,
			send 	: false 
		};

    	$uibModalInstance.dismiss('cancel');
  	};

  	$scope.burp();
});
