sugarcadApp.controller('meshPropertiesController',function($scope, $rootScope,localStorageService,$http,$timeout) {
	$scope.actualObject = null;
	$scope.bounds = new THREE.Box3();
	$scope.initialScale = new THREE.Vector3(1,1,1);
	$scope.fonts = $scope.$parent.fonts;
	$scope.currentLanguage = currentLanguage;
	$scope.lastParamsUpdates = moment();
	$scope.updateTransformationsTimeout;
	$scope.meshPropertiesBusy = false;
	$scope.meshPropertiesBusyReleaseTimeout = null;
	$scope.meshProperties = {
		type : "",
		color : "",
		opacity : 0,
		wireframe : false,
		edgesHelper : null,
		twisted : false,
		twistAngle : 0,
		tiwstAxis : {
			s : 0,
			t : 0
		},
		bended : false,
		bendAngle : 0,
		bendForce : 0,
		bendOffset : 0.5,
		taped : false,
		taperForce : 0,
		taperPower : 1,
		taperNormal : "Z",
		taperDimensions : "widthDepth",
		position: new THREE.Vector3(),
		rotation: new THREE.Vector3(),
		minY : 0,
		sizes : new THREE.Vector3(),
		initialScale : new THREE.Vector3(),
		roundSize : 0,
		roundPrecision : 4
	};
	
	$scope.originalParameters = {};
	$scope.originalGeometry = null;
	
	$scope.convertRadDeg = {
		"arc" : {
			"TorusGeometry" : Math.PI * 2
		},
		"phiStart" : {
			"SphereGeometry" : 0,
			"LatheGeometry" : 0
		},
		"phiLength" : {
			"SphereGeometry" : Math.PI * 2,
			"LatheGeometry" : Math.PI * 2
		},
		"thetaStart" : {
			"SphereGeometry" : 0,
			"CylinderGeometry" : 0,
			"RingGeometry" : 0,
			"ConeGeometry" : 0,
			"PrismapoligonaleGeometry" : 0
		},
		"thetaLength" : {
			"SphereGeometry" : Math.PI,
			"CylinderGeometry" : 2*Math.PI,
			"RingGeometry" : 2*Math.PI,
			"ConeGeometry" : 2*Math.PI,
			"PrismapoligonaleGeometry" : 2*Math.PI
		}
	};
	
	function usesExactConstructionDimensions(type){
		return type === "PyramidGeometry" || type === "PrismapoligonaleGeometry" ||
			type === "CylinderGeometry" || type === "ConeGeometry" || type === "BoxGeometry" || type === "SphereGeometry";
	}

	$scope.refactorUnits = {
		"width" 		: "x",
		"height" 		: "y",
		"depth"			: "z",
		"radius"		: "x",
		"radiusTop"		: "x",
		"radiusBottom"	: "x",
		"innerRadius"	: "x",
		"outerRadius"	: "x",
		"tube"			: "x"
	};
	
	var meshPropertyLabelKeys = {
  "steps": "meshProperties.parameter.steps",
  "segments": "meshProperties.parameter.segments",
  "outerRadius": "meshProperties.parameter.outerRadius",
  "innerRadius": "meshProperties.parameter.innerRadius",
  "radius": "meshProperties.parameter.radius",
  "tube": "meshProperties.parameter.tube",
  "detail": "meshProperties.parameter.detail",
  "length": "meshProperties.parameter.length",
  "width": "meshProperties.parameter.width",
  "height": "meshProperties.parameter.height",
  "units": "meshProperties.parameter.units",
  "showNumbers": "meshProperties.parameter.showNumbers",
  "roundCorners": "meshProperties.parameter.roundCorners",
  "cornerRadius": "meshProperties.parameter.cornerRadius",
  "peaks": "meshProperties.parameter.peaks",
  "depth": "meshProperties.parameter.depth",
  "radiusTop": "meshProperties.parameter.radiusTop",
  "radiusBottom": "meshProperties.parameter.radiusBottom",
  "text": "meshProperties.parameter.text",
  "size": "meshProperties.parameter.size",
  "font": "meshProperties.parameter.font",
  "weight": "meshProperties.parameter.weight",
  "style": "meshProperties.parameter.style",
  "openEnded": "meshProperties.parameter.openEnded",
  "radialSegments": "meshProperties.parameter.radialSegments",
  "heightSegments": "meshProperties.parameter.heightSegments",
  "tubularSegments": "meshProperties.parameter.tubularSegments",
  "arc": "meshProperties.parameter.arc",
  "widthSegments": "meshProperties.parameter.widthSegments",
  "depthSegments": "meshProperties.parameter.depthSegments",
  "curveSegments": "meshProperties.parameter.curveSegments",
  "bevelEnabled": "meshProperties.parameter.bevelEnabled",
  "bevelSize": "meshProperties.parameter.bevelSize",
  "bevelThickness": "meshProperties.parameter.bevelThickness",
  "bevelSegments": "meshProperties.parameter.bevelSegments",
  "widthDepth": "meshProperties.transform.taperWidthDepth",
  "phiStart": "meshProperties.parameter.phiStart",
  "phiSegments": "meshProperties.parameter.phiSegments",
  "phiLength": "meshProperties.parameter.phiLength",
  "thetaStart": "meshProperties.parameter.thetaStart",
  "thetaSegments": "meshProperties.parameter.thetaSegments",
  "thetaLength": "meshProperties.parameter.thetaLength",
  "reversed": "meshProperties.parameter.reversed"
};
	$scope.translateLabel = function(property){
		return meshPropertyLabelKeys[property] ? ScholastiCADI18n.t(meshPropertyLabelKeys[property]) : property;
	}
	
	$scope.toFloat = function(str){
		return parseFloat(str);
	}

	$scope.getCircularResolutionMinimum = function(){
		// Preserve the generator's effective segment count for historical recipes.
		var segments = Math.floor($scope.actualObject?.geometry?.parameters?.radialSegments) || 8;
		return segments < 13 ? 3 : 13;
	};

	$scope.getSphereSubdivisionMinimum = function(axis){
		var aroundAxis = axis === "widthSegments";
		var generatorMinimum = aroundAxis ? 3 : 2;
		if($scope.meshProperties.type !== "SphereGeometry"){
			return $scope.meshProperties.type === "HalfsphereGeometry" ? generatorMinimum : 1;
		}

		var published = $scope.actualObject?.geometry?.parameters?.[axis];
		var effective = Math.max(generatorMinimum, Math.floor(published) || (aroundAxis ? 8 : 6));
		var minimum = aroundAxis ? 16 : 12;
		return effective < minimum ? generatorMinimum : minimum;
	};

	$scope.getMaxRadiusLimit = function(){
		var grid = null;
		if($scope.$parent){
			if($scope.$parent.gridSize){
				grid = $scope.$parent.gridSize;
			}else if($scope.$parent.modelerSettings && $scope.$parent.modelerSettings.gridSize){
				grid = $scope.$parent.modelerSettings.gridSize;
			}
		}

		var width = (grid && isFinite(grid.w)) ? parseFloat(grid.w) : 200;
		var depth = (grid && isFinite(grid.h)) ? parseFloat(grid.h) : 200;
		return Math.max(0, Math.min(width, depth) / 2);
	}

	$scope.twistBendTape = function(){
		if(THREE.MeasurementCalibration.protects($scope.actualObject)) return;
		// Developer exact carriers have no qualified deformation path yet.
		if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
			ScholastiCADGeometryAuthority.assertLegacyMutation($scope.actualObject, 'MOD3');
		}
		$scope.$parent.scene.remove($scope.$parent.scene.getObjectByName("twistNormal")); //0x166F2E  
		$scope.$parent.scene.remove($scope.$parent.scene.getObjectByName("bendNormal")); //0x00a5b6
		$scope.$parent.scene.remove($scope.$parent.scene.getObjectByName("taperNormal")); //0xE67E22

		if(
			//($scope.actualObject.geometry.type == 'ExtrudeGeometry') || 
			($scope.actualObject.geometry.type == 'BooledGeometry') || 
			($scope.actualObject.geometry.type == 'HammeredGeometry') ||
			($scope.actualObject.geometry.type == 'ImportedGeometry')
		){
			$scope.actualObject.geometry = $scope.$parent.cloneGeometry($scope.originalGeometry);

		}

			//torci eventualmente
		if($scope.meshProperties.twisted){
			//$scope.$parent.twisters[$scope.actualObject.name] = new MOD3.ModifierStack( MOD3.LibraryThree, $scope.actualObject );

			
			
			var twister = new MOD3.ModifierStack( MOD3.LibraryThree, $scope.actualObject );
			var s = THREE.Math.degToRad($scope.meshProperties.twistAxis.s);
			var t = THREE.Math.degToRad($scope.meshProperties.twistAxis.t);

			var normal = new THREE.Vector3(
				Math.cos(s) * Math.sin(t),
				Math.cos(t),
				Math.sin(s) * Math.sin(t)
			);

			var centerPos = $scope.actualObject.position.clone();
			var direction = normal.clone();
			var distance = 100;

			var startPos = new THREE.Vector3();
			startPos.addVectors ( centerPos.clone(), direction.clone().multiplyScalar( distance ) );

			var endPos = new THREE.Vector3();
			endPos.addVectors ( centerPos.clone(), direction.clone().negate().multiplyScalar( distance ) );

			//console.log(startPos,endPos);

			var geometry = new THREE.Geometry();
			geometry.vertices.push(startPos);
			geometry.vertices.push(endPos);
			var material = new THREE.LineDashedMaterial( {
				color: 0x166F2E,
				linewidth: 1,
				scale: 1,
				dashSize: 4,
				gapSize: 4,
			} );
			
			var line = new THREE.Line(geometry, material);
			line.computeLineDistances();
			line.name = "twistNormal";

			

			$scope.$parent.scene.add(line);

			mod = new MOD3.Twist( 0 );
			mod.vector.xyz[0] = normal.x;
			mod.vector.xyz[1] = normal.y;
			mod.vector.xyz[2] = normal.z;

		
        	mod.angle = THREE.Math.degToRad($scope.meshProperties.twistAngle);
        	twister.addModifier( mod );
        	twister.apply();

        	$scope.actualObject.geometry.twist = {
        		angle : $scope.meshProperties.twistAngle,
        		s : $scope.meshProperties.twistAxis.s,
        		t : $scope.meshProperties.twistAxis.t
        	}

        	$scope.$parent.updateWireframes($scope.actualObject);

        	if($scope.actualObject.replicaMaster){
        		_.each($scope.$parent.replicas[$scope.actualObject.name].replicas,function(replica){
        			var twister = new MOD3.ModifierStack( MOD3.LibraryThree, replica );
					var s = THREE.Math.degToRad($scope.meshProperties.twistAxis.s);
					var t = THREE.Math.degToRad($scope.meshProperties.twistAxis.t);

					var normal = new THREE.Vector3(
						Math.cos(s) * Math.sin(t),
						Math.cos(t),
						Math.sin(s) * Math.sin(t)
					);

					mod = new MOD3.Twist( 0 );
					mod.vector.xyz[0] = normal.x;
					mod.vector.xyz[1] = normal.y;
					mod.vector.xyz[2] = normal.z;

				
	            	mod.angle = THREE.Math.degToRad($scope.meshProperties.twistAngle);
	            	twister.addModifier( mod );
	            	twister.apply();
	            	$scope.$parent.updateWireframes(replica);
        		})
        	}
		}

		if($scope.meshProperties.taped){
			//$scope.$parent.twisters[$scope.actualObject.name] = new MOD3.ModifierStack( MOD3.LibraryThree, $scope.actualObject );
			if(!twister){
				var twister = new MOD3.ModifierStack( MOD3.LibraryThree, $scope.actualObject );
			}

			var normal = new THREE.Vector3(
				$scope.$parent.taperNormals[$scope.meshProperties.taperNormal][0],
				$scope.$parent.taperNormals[$scope.meshProperties.taperNormal][1],
				$scope.$parent.taperNormals[$scope.meshProperties.taperNormal][2]
			);

			

			var centerPos = $scope.actualObject.position.clone();
			var direction = normal.clone();
			var distance = 100;
			
			centerPos.y = (twister.modifiable.minY + centerPos.y) + ($scope.meshProperties.bendOffset * twister.modifiable.height);
			
			var startPos = new THREE.Vector3();
			startPos.addVectors ( centerPos.clone(), direction.clone().multiplyScalar( distance ) );

			var endPos = new THREE.Vector3();
			endPos.addVectors ( centerPos.clone(), direction.clone().negate().multiplyScalar( distance ) );

			//console.log(startPos,endPos);

			var geometry = new THREE.Geometry();
			geometry.vertices.push(startPos);
			geometry.vertices.push(endPos);
			var material = new THREE.LineDashedMaterial( {
				color: 0xE67E22,
				linewidth: 1,
				scale: 1,
				dashSize: 2,
				gapSize: 2,
			} );
			
			var line = new THREE.Line(geometry, material);
			line.name = "taperNormal";
			line.computeLineDistances();

			$scope.$parent.scene.add(line);

			mod = new MOD3.Taper(0);
			//mod.angle = THREE.Math.degToRad($scope.meshProperties.bendAngle);
			mod.force = $scope.meshProperties.taperForce;
			mod.power = $scope.meshProperties.taperPower;

			mod.vector.xyz[0] = $scope.$parent.taperDimensions[$scope.meshProperties.taperDimensions][0];
			mod.vector.xyz[1] = $scope.$parent.taperDimensions[$scope.meshProperties.taperDimensions][1];
			mod.vector.xyz[2] = $scope.$parent.taperDimensions[$scope.meshProperties.taperDimensions][2];

			mod.vector2.xyz[0] = $scope.$parent.taperNormals[$scope.meshProperties.taperNormal][0];
			mod.vector2.xyz[1] = $scope.$parent.taperNormals[$scope.meshProperties.taperNormal][1];
			mod.vector2.xyz[2] = $scope.$parent.taperNormals[$scope.meshProperties.taperNormal][2];

			//mod.offset = $scope.meshProperties.bendOffset;
			//mod.constraint = 0;
			
			twister.addModifier( mod );
        	twister.apply();

        	$scope.actualObject.geometry.taper = {
        		taperForce : $scope.meshProperties.taperForce,
        		taperPower : $scope.meshProperties.taperPower,
        		taperNormal : $scope.meshProperties.taperNormal,
        		taperDimensions : $scope.meshProperties.taperDimensions,
        	}

        	$scope.$parent.updateWireframes($scope.actualObject);

        	if($scope.actualObject.replicaMaster){
        		_.each($scope.$parent.replicas[$scope.actualObject.name].replicas,function(replica){
        			var twister = new MOD3.ModifierStack( MOD3.LibraryThree, replica );
					
					mod = new MOD3.Taper(0);
					//mod.angle = THREE.Math.degToRad($scope.meshProperties.bendAngle);
					mod.force = $scope.meshProperties.taperForce;
					/*mod.offset = $scope.meshProperties.bendOffset;
					mod.constraint = 0;*/

	            	twister.addModifier( mod );
	            	twister.apply();
	            	$scope.$parent.updateWireframes(replica);
        		})
        	}
		}

		if($scope.meshProperties.bended){
			//$scope.$parent.twisters[$scope.actualObject.name] = new MOD3.ModifierStack( MOD3.LibraryThree, $scope.actualObject );
			if(!twister){
				var twister = new MOD3.ModifierStack( MOD3.LibraryThree, $scope.actualObject );
			}
			
			var s = 0;
			var t = THREE.Math.degToRad(-$scope.meshProperties.bendAngle);

			var normal = new THREE.Vector3(
				Math.cos(s) * Math.sin(t),
				Math.sin(s) * Math.sin(t),
				Math.cos(t)
			);

			

			var centerPos = $scope.actualObject.position.clone();
			var direction = normal.clone();
			var distance = 100;
			
			centerPos.y = (twister.modifiable.minY + centerPos.y) + ($scope.meshProperties.bendOffset * twister.modifiable.height);
			
			var startPos = new THREE.Vector3();
			startPos.addVectors ( centerPos.clone(), direction.clone().multiplyScalar( distance ) );

			var endPos = new THREE.Vector3();
			endPos.addVectors ( centerPos.clone(), direction.clone().negate().multiplyScalar( distance ) );

			//console.log(startPos,endPos);

			var geometry = new THREE.Geometry();
			geometry.vertices.push(startPos);
			geometry.vertices.push(endPos);
			var material = new THREE.LineDashedMaterial( {
				color: 0x00a5b6,
				linewidth: 1,
				scale: 1,
				dashSize: 3,
				gapSize: 3,
			} );
			
			var line = new THREE.Line(geometry, material);
			line.name = "bendNormal";
			line.computeLineDistances();

			$scope.$parent.scene.add(line);

			mod = new MOD3.Bend();
			mod.angle = THREE.Math.degToRad($scope.meshProperties.bendAngle);
			mod.force = $scope.meshProperties.bendForce;
			mod.offset = $scope.meshProperties.bendOffset;
			mod.constraint = 0;
			
			twister.addModifier( mod );
        	twister.apply();

        	$scope.actualObject.geometry.bend = {
        		angle : $scope.meshProperties.bendAngle,
        		force : $scope.meshProperties.bendForce,
        		offset : $scope.meshProperties.bendOffset
        	}

        	$scope.$parent.updateWireframes($scope.actualObject);

        	if($scope.actualObject.replicaMaster){
        		_.each($scope.$parent.replicas[$scope.actualObject.name].replicas,function(replica){
        			var twister = new MOD3.ModifierStack( MOD3.LibraryThree, replica );
					
					mod = new MOD3.Bend();
					mod.angle = THREE.Math.degToRad($scope.meshProperties.bendAngle);
					mod.force = $scope.meshProperties.bendForce;
					mod.offset = $scope.meshProperties.bendOffset;
					mod.constraint = 0;

	            	twister.addModifier( mod );
	            	twister.apply();
	            	$scope.$parent.updateWireframes(replica);
        		})
        	}
		}

		if($scope.actualObject && THREE.ScholafabraLogoGeometry.invalidateBooleanBody){
			THREE.ScholafabraLogoGeometry.invalidateBooleanBody($scope.actualObject.geometry);
		}
	}
	
	var drawingSettings = null;
	var drawingLabels = {spline: "sidebar.item.pointPath", freehand: "sidebar.item.freehand",
		lathe: "sidebar.item.solidOfRevolution", arch: "arch.title", line: "line.title"};
	var drawingGeometryControls = ["manualWidth","manualHeight","junctorWidth","junctorHeight","smoothness",
		"twisted","twistAngle","twistAxis","taped","taperForce","taperPower","taperNormal","taperDimensions",
		"bended","bendAngle","bendForce","bendOffset"];

	function canEditDrawing(family, geometry){
		var parameters = geometry.parameters;
		if(family === "spline"){
			var depth = parameters && parameters.options && Number(parameters.options.depth);
			return geometry.type === "ExtrudeGeometry" && Number.isFinite(depth) && depth > 0;
		}
		if(family === "lathe"){
			var segments = parameters && Number(parameters.segments);
			return geometry.type === "LatheGeometry" && Number.isInteger(segments) && segments >= 3 &&
				Array.isArray(parameters.points) && parameters.points.length > 1;
		}
		var curves = geometry.curvePoints;
		return geometry.type === "FreehandGeometry" && Array.isArray(curves) && curves.length > 0 &&
			curves[0].role === undefined && curves.every(function(stroke){
				return Array.isArray(stroke.points) && stroke.points.length > 1;
			});
	}

	function hasSplinePreview(geometry){
		var points = geometry.splineVertices;
		function finitePoint(point){
			return point && Number.isFinite(point.x) && Number.isFinite(point.y);
		}
		return Array.isArray(points) && points.length >= 2 && points.every(function(point){
			return finitePoint(point) && (point.type !== "bezier" ||
				(finitePoint(point.cp1) && finitePoint(point.cp2)));
		});
	}

	function lathePreviewProfiles(geometry){
		var source = geometry.latheSource;
		if(!source || source.coordinates !== "workplane-cm-axis-x0" || !Array.isArray(source.profiles)) return [];
		return source.profiles.filter(function(profile){
			return Array.isArray(profile) && profile.length >= 2 && profile.every(function(point){
				return point && Number.isFinite(point.x) && Number.isFinite(point.y);
			});
		});
	}

	function drawingFormValues(form){
		var parameters = form.parameters || {};
		var values = {
			position: form.position, rotation: form.rotation, color: form.color,
			opacity: form.opacity, edgesHelper: form.edgesHelper,
			parameters: { segments: parameters.segments, depth: parameters.options && parameters.options.depth }
		};
		drawingGeometryControls.forEach(function(key){ values[key] = form[key]; });
		return $scope.iterate(angular.copy(values));
	}

	$scope.noteDrawingSettingsEdit = function(){
		var drawing = drawingSettings;
		if(!drawing || !drawing.ready || drawing.requested) return;
		drawing.requested = true;
		$scope.$$postDigest(function(){ drawing.requested = false; });
	};

	function drawingState(mesh){
		var g = mesh.geometry;
		mesh.updateMatrixWorld(true);
		return JSON.stringify([
			mesh.matrixWorld.elements, mesh.rawTransform, mesh.transformations, mesh.userData,
			mesh.originalHex.getHex(), mesh.material.opacity, mesh.material.transparent, mesh.material.wireframe,
			g.type, g.vertices, g.faces, g.faceVertexUvs,
			g.parameters, g.splineVertices, g.splineClosedPath, g.splineRecipe, g.freehandRecipe, g.curvePoints, g.latheRecipe,
			g.shapeCenter, g.slicesSources, g.twist, g.bend, g.taper, g.latheSource, g.userData
		]);
	}

	function buildFreehandSettingsGeometry(points, settings){
		var curvePoints = angular.copy(points);
		var geometry = null;
		var firstStrokeBounds;
		for(var p=0;p<curvePoints.length;p++){
			var simplifiedCurvePoints = curvePoints[p].points;
			if(!curvePoints[p].hasOwnProperty("role") && settings.smoothness > 0){
				simplifiedCurvePoints = simplify(curvePoints[p].points,settings.smoothness/10,false);
			}
			var path = new THREE.CatmullRomCurve3(simplifiedCurvePoints);
			var tube;
			if(curvePoints[p].hasOwnProperty("role")){
				tube = new THREE.FreehandGeometry(path, curvePoints[p].precision, settings.junctorWidth, settings.junctorHeight);
				curvePoints[p].width = settings.junctorWidth;
				curvePoints[p].height = settings.junctorHeight;
				tube.computeBoundingBox();
				var junctorBB = tube.boundingBox;
				var junctorSizes = junctorBB.max.sub(junctorBB.min);
				var junctorMatrix = new THREE.Matrix4();
				var quaternion = new THREE.Quaternion();
				var translation = new THREE.Vector3(0,0,firstStrokeBounds.max.z - junctorSizes.z/2);
				var scale = new THREE.Vector3(1,1,1);
				junctorMatrix.compose(translation,quaternion,scale);
				tube.applyMatrix( junctorMatrix );
			}else{
				tube = new THREE.FreehandGeometry(path, curvePoints[p].precision, settings.manualWidth, settings.manualHeight);
				curvePoints[p].width = settings.manualWidth;
				curvePoints[p].height = settings.manualHeight;
				curvePoints[p].smoothness = settings.smoothness;
			}
			if(p==0){
				geometry = tube;
				tube.computeBoundingBox();
				firstStrokeBounds = tube.boundingBox.clone();
			}else{
				geometry.merge(tube);
			}
		}
		geometry.applyMatrix(new THREE.Matrix4().makeRotationX(Math.PI/2));
		geometry.curvePoints = curvePoints;
		return geometry;
	}

	function alignDrawingFrame(geometry){
		if($scope.originalGeometry.shapeCenter && geometry.splineVertices) return;
		// Determine which axes were centered before the saved geometric transforms.
		var inverse = new THREE.Matrix4().getInverse(drawingSettings.frame);
		var previous = new THREE.Box3().setFromPoints($scope.originalGeometry.vertices.map(function(vertex){
			return vertex.clone().applyMatrix4(inverse);
		})).getCenter(new THREE.Vector3());
		geometry.computeBoundingBox();
		var center = geometry.boundingBox.getCenter(new THREE.Vector3());
		var offset = new THREE.Vector3();
		if(drawingSettings.family === "freehand"){
			// The curves are stored in the construction frame, which can differ
			// from the installed vertices. Recover that offset from the original
			// recipe before applying any new width or smoothing.
			if(!drawingSettings.freehandOffset){
				var reference = buildFreehandSettingsGeometry($scope.originalGeometry.curvePoints, drawingSettings.initialForm);
				reference.computeBoundingBox();
				drawingSettings.freehandOffset = previous.clone().sub(reference.boundingBox.getCenter(new THREE.Vector3()));
				reference.dispose();
			}
			offset.copy(drawingSettings.freehandOffset);
		}
		geometry.translate(Math.abs(previous.x) < 1e-7 ? -center.x : offset.x,
			drawingSettings.family !== "freehand" && Math.abs(previous.y) < 1e-7 ? -center.y : offset.y,
			Math.abs(previous.z) < 1e-7 ? -center.z : offset.z);
	}

	$scope.updateGroupGeometry = function(mesh,geometry,rotation,scale){
		if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
			ScholastiCADGeometryAuthority.assertLegacyMutation(mesh, 'Geometry regeneration');
		}
		var slicesSources = null;
		var rulerGeometry = mesh.geometry.type === "SimpleRulerGeometry";
		var preserveRulerBottom = rulerGeometry &&
			rotation.x === mesh.rawTransform.rotation.x &&
			rotation.y === mesh.rawTransform.rotation.y &&
			rotation.z === mesh.rawTransform.rotation.z;
		var previousRulerBottom;
		if(preserveRulerBottom){
			mesh.geometry.computeBoundingBox();
			previousRulerBottom = mesh.geometry.boundingBox.min.y;
		}

		var scale = new THREE.Vector3(1,1,1);
		
		if(mesh.geometry.type == "LatheGeometry"){
			slicesSources = mesh.geometry.slicesSources;
			if(!geometry.latheSource) geometry.scale(-1,1,1);
		}
		var drawing = drawingSettings && drawingSettings.mesh === mesh;
		if(drawing){
			if(geometry.freehandRecipe){
				var offset = geometry.freehandRecipe.offset;
				if(offset.some(function(value){ return value !== 0; })) geometry.translate(offset[0], offset[1], offset[2]);
			}else if(geometry.splineRecipe) $scope.$parent.applySplineLocalFrame(geometry, geometry.splineRecipe, []);
			else if(!geometry.latheSource) alignDrawingFrame(geometry);
			if(mesh.geometry.shapeCenter && geometry.splineVertices){
				geometry.computeBoundingBox();
				geometry.shapeCenter = geometry.boundingBox.getCenter(new THREE.Vector3());
			}
		}
		
		if(!$scope.$parent.isDefined(scale)){
			var scale = new THREE.Vector3(1,1,1);
		}
		
		// Lettering changes do not request a new pose, including imported Logos slightly below the ground bound.
		var preserveLogoPosition = mesh.geometry.type === "ScholafabraLogoGeometry" &&
			geometry.type === "ScholafabraLogoGeometry" &&
			mesh.geometry.parameters.showLettering !== geometry.parameters.showLettering && angular.equals(
				angular.extend({}, mesh.geometry.parameters, {showLettering: null}),
				angular.extend({}, geometry.parameters, {showLettering: null})
			);

		var previousWorkerGeometry = geometry.canonicalDirectWorker ? mesh.geometry : null;
        if(!previousWorkerGeometry) mesh.geometry.dispose();
        mesh.geometry = geometry;
		if(mesh.geometry.type != "LatheGeometry"){
			mesh.geometry.computeFlatVertexNormals();
		}
		mesh.geometry.computeFaceNormals();

		
		var edgesVisible = $scope.$parent.wireframes[mesh.name]["visible"];

		if(mesh.geometry.type == "LatheGeometry" && !drawing){
			mesh.geometry.center();
			$scope.wireframes[mesh.name].geometry.center();
			$scope.outlines[mesh.name].geometry.center();
			mesh.geometry.slicesSources = slicesSources;
			var objectBB = mesh.geometry.boundingBox;			
			var objSizes = objectBB.max.sub(objectBB.min);
						
			if(mesh.position.y - objSizes.y/2 < 0){
				mesh.position.y = objSizes.y/2;
			}
		}
		if(drawing && mesh.geometry.type === "LatheGeometry") mesh.geometry.slicesSources = slicesSources;

		if(mesh.geometry.type == "TextGeometry" || mesh.geometry.type == "TorusGeometry"){
			var rotationMatrix = new THREE.Matrix4();
				
			//quaterna di base
			var quaternion = new THREE.Quaternion();
			
			//traslazione di base
			var translation = new THREE.Vector3(0,0,0);
			
			//setto la scala a seconda della scala della mesh
			var scale = new THREE.Vector3(1,1,1);
			
			//setto la quaterna a seconda della rotazione della mesh
			quaternion.setFromEuler(new THREE.Euler(
				Math.PI * 1.5,
				0,
				0,
				"XYZ"	
			));
			//compongo la matrice ed aggiornaro la mesh
			rotationMatrix.compose(translation,quaternion,scale);
			mesh.geometry.applyMatrix( rotationMatrix );
			// Text creation and ObjectLoader center AFTER the base rotation. The
			// order matters at binary64 precision; replay transforms come later.
			if(mesh.geometry.type === "TextGeometry") mesh.geometry.center();
		}
		
		var meshRotation = new THREE.Euler(
			rotation.x,
			rotation.y,
			rotation.z,
			"XYZ"
		);
		
		var meshScale = new THREE.Vector3(
			scale.x,
			scale.y,
			scale.z
		);

		//applico le trasformazioni passate
		_.each(mesh.transformations,function(matrix){
			mesh.updateMatrix();
			mesh.geometry.applyMatrix( matrix );
		});

		$scope.twistBendTape();
		
		//applico una eventuale rotazione aggiuntiva
		var diffRotation = new THREE.Euler(
			meshRotation.x - mesh.rawTransform.rotation.x,
			meshRotation.y - mesh.rawTransform.rotation.y,
			meshRotation.z - mesh.rawTransform.rotation.z,
			"XYZ"
		);

		
		
		var rotationMatrix = new THREE.Matrix4();
		var quaternion = new THREE.Quaternion();
		quaternion.setFromEuler(diffRotation);
		var translation = new THREE.Vector3(0,0,0);
		
		rotationMatrix.compose(translation,quaternion,scale);
		mesh.updateMatrix();
		mesh.geometry.applyMatrix( rotationMatrix );

		//crea un'unica matrice di trasfromazione e mettila in fondo all'array delle trasformazioni
		if(!rotationMatrix.equals(new THREE.Matrix4())){
			if(mesh.transformations.length == (drawing ? drawingSettings.transformationsCount : mesh.transformationsCount)){
				mesh.transformations.push(rotationMatrix);			
			}else{
				mesh.transformations[mesh.transformations.length-1].multiply(rotationMatrix);			
			}
		}

		if($scope.$parent.checkRoundable(mesh.geometry.type)){
			if($scope.meshProperties.roundSize > 0){
				mesh = $scope.$parent.roundMesh(mesh,$scope.meshProperties.roundSize,$scope.meshProperties.roundPrecision);
			}
		}

		mesh.rotation.set( 0, 0, 0 );
		mesh.scale.set( 1, 1, 1 );
		mesh.updateMatrix(); 
		mesh.updateMatrixWorld();
		
		mesh.rawTransform.rotation = meshRotation;
		mesh.rawTransform.scale = meshScale;
		
		var meshBB = $scope.$parent.computeMeshBB(mesh);
		
		var meshSizes = $scope.$parent.computeMeshSizes(mesh);
		
		if(preserveRulerBottom){
			// Keep the existing support level after replaying the same baked transforms.
			// This also preserves an intentional or historical gap above the workplane.
			mesh.geometry.computeBoundingBox();
			mesh.position.y += previousRulerBottom - mesh.geometry.boundingBox.min.y;
			$scope.bounds.copy($scope.getBounds());
			// Only the height can move here. Leave alone a height still being typed, and the other fields.
			if(Number.isFinite($scope.meshProperties.position.y)) $scope.meshProperties.position.y = mesh.position.y;
		}else if(!drawing && !rulerGeometry && !preserveLogoPosition && mesh.position.y - (meshSizes.y/2) <= 0){
			mesh.position.y = meshSizes.y/2;
		}
		
		$scope.wireframes[mesh.name].invalidateGeometry(mesh);
		$scope.wireframes[mesh.name].position.copy(mesh.position.clone());

		$scope.$parent.syncObjectOutline(mesh)?.rebuildGeometry();
		
		if(mesh.replicaMaster){
			var master = $scope.$parent.cloneMesh(mesh);
			var uuid = mesh.name;
			var model = $scope.replicas[uuid].model;

			if(!rotationMatrix.equals(new THREE.Matrix4()) && model.follow){
				model.transformations.push(rotationMatrix.toArray());
				model.rotation.x += parseInt(THREE.Math.radToDeg(diffRotation.x));
				model.rotation.y += parseInt(THREE.Math.radToDeg(diffRotation.y));
				model.rotation.z += parseInt(THREE.Math.radToDeg(diffRotation.z));
			}

						
			var replicaHelper = new THREE.ReplicaHelper(
				superClone(model),
				master,
				true
			);
			var tragetVector = new THREE.Vector3();
			mesh.getWorldPosition(tragetVector);
			replicaHelper.position.copy(tragetVector);
			var selectionGroupBB = new THREE.Box3().setFromObject(replicaHelper);

			var hotPoints = replicaHelper.getHotPoints();

			var meshHex = master.material.color.getHexString();
			var chromaColor = chroma('#'+meshHex);

			if(chromaColor.luminance() <= 0.5){
				var replicaHex = chroma('#'+meshHex).brighten(1.5).rgb();
			}else{
				var replicaHex = chroma('#'+meshHex).darken(1.5).rgb();
			}

			_.each(hotPoints,function(points,level){
				_.each(points,function(point,num){
					var replica = $scope.getReplicaFromCoords(uuid,level,num);
					replica.geometry.dispose();
					replica.geometry = $scope.$parent.cloneGeometry(master.geometry);
					var tragetVector = new THREE.Vector3();
					mesh.getWorldPosition(tragetVector);
					replica.position.copy(point.add(tragetVector));

					replica.geometry.applyMatrix(
						new THREE.Matrix4().compose(
							new THREE.Vector3(0,0,0),
							new THREE.Quaternion(),
							new THREE.Vector3(1,1,1)
						)
					);

					replica.material.color = new THREE.Color("rgb("+replicaHex[0]+","+replicaHex[1]+","+replicaHex[2]+")");
					replica.originalHex = new THREE.Color("rgb("+replicaHex[0]+","+replicaHex[1]+","+replicaHex[2]+")");
					
					if(model.selected == "circle" && model.types["circle"].params.keepRotation){
						var indexForRotation = num;
						if(level > 0){
							indexForRotation--;
						}

						var num = model.types["circle"].params.num;
						var angle = model.types["circle"].params.arc / num;
						var rot = -(THREE.Math.degToRad((indexForRotation+1) * angle));

					

						replica.geometry.applyMatrix(
							new THREE.Matrix4().compose(
								new THREE.Vector3(0,0,0),
								new THREE.Quaternion().setFromAxisAngle(replicaHelper.basePlane.normal,rot),
								new THREE.Vector3(1,1,1)
							)
						);
						replica.updateMatrix();
					}
					$scope.$parent.updateProjections(replica);
				});
			});

			var masterSizes = $scope.$parent.computeMeshSizes(master);

					
			selectionGroupBB.max.add(masterSizes.clone().divideScalar(2));
			selectionGroupBB.min.sub(masterSizes.clone().divideScalar(2));

			
			var bbbox = new THREE.Box3Helper( new THREE.Box3(
				new THREE.Vector3(
					selectionGroupBB.min.x,
					selectionGroupBB.min.y,
					selectionGroupBB.min.z
				),
				new THREE.Vector3(
					selectionGroupBB.max.x,
					selectionGroupBB.max.y,
					selectionGroupBB.max.z
				)
			), 0xff0000 );
			
			var replicasBox = $scope.$parent.computeMeshBB(bbbox);
			
			

			if($scope.$parent.modelerSettings.planeBounds){
				var boundsMax = new THREE.Vector3(
					$scope.$parent.gridSize.w/2,
					$scope.$parent.modelerSettings.maxPlaneHeight,
					$scope.$parent.gridSize.h/2
				);

				var boundsMin = new THREE.Vector3(
					- $scope.$parent.gridSize.w/2,
					0,
					- $scope.$parent.gridSize.h/2
				);
			}else{
				var boundsMax = new THREE.Vector3(
					5000,
					$scope.$parent.modelerSettings.maxPlaneHeight,
					5000
				);

				var boundsMin = new THREE.Vector3(
					- 5000,
					0,
					- 5000
				);
			}


			var offsets = new THREE.Vector3();
			//sposto eventualmente il gruppo di selezione
			if(replicasBox.max.x > boundsMax.x){
				offsets.x = boundsMax.x - replicasBox.max.x;
			}

			if(replicasBox.min.x < boundsMin.x){
				offsets.x = boundsMin.x - replicasBox.min.x;
			}

			if(replicasBox.max.y > boundsMax.y){
				offsets.y = boundsMax.y - replicasBox.max.y;
			}

			if(replicasBox.min.y < 0){
				offsets.y = boundsMin.y - replicasBox.min.y;
			}

			if(replicasBox.max.z > boundsMax.z){
				offsets.z = boundsMax.z - replicasBox.max.z;
			}

			if(replicasBox.min.z < boundsMin.z){
				offsets.z = boundsMin.z - replicasBox.min.z;
			}
			mesh.position.add(offsets.clone());
			_.each($scope.replicas[uuid].replicas,function(replica){
				replica.position.add(offsets.clone());
				$scope.updateProjections(replica);
				$scope.updateWireframes(replica);
			});


		}
		// Worker client disposes the previous geometry only after this publication returns.
        $scope.$parent.render();
    }

    var referenceLocale, referenceNumber;
    $scope.formatReferenceNumber=function(value){
        var locale=window.ScholastiCADI18n.getLocale();
        if(locale!==referenceLocale || !referenceNumber){
            referenceLocale=locale;
            referenceNumber=new Intl.NumberFormat(locale,{maximumFractionDigits:2});
        }
        return referenceNumber.format(value);
    };
    function lessonRoundsToZero(value){
        return Number.isFinite(value) && value!==0 && Number(value.toFixed(2))===0;
    }
    $scope.formatLessonResult=function(value){
        if(lessonRoundsToZero(value)){
            return (value>0?'< ':'> ')+$scope.formatReferenceNumber(value>0?0.01:-0.01);
        }
        return $scope.formatReferenceNumber(value);
    };
    $scope.formatLessonOperand=function(value){
        return lessonRoundsToZero(value)?$scope.formatLessonInput(value):$scope.formatReferenceNumber(value);
    };
    $scope.formatLessonInput=function(value,scientific){
        return new Intl.NumberFormat(window.ScholastiCADI18n.getLocale(),{
            maximumFractionDigits:2,useGrouping:false,notation:scientific||lessonRoundsToZero(value)?'scientific':'standard'
        }).format(value);
    };
    $scope.parseLessonNumber=window.ScholastiCADLessonDimensionDraft.parse;
    $scope.submitLessonOnEnter=function(event,apply){
        if(event.key!=='Enter'||event.isComposing)return;
        event.preventDefault();
        event.stopPropagation();
        apply();
    };

    $scope.referenceEquality=function(){
        return Array.prototype.every.call(arguments,function(value){return Number(value.toFixed(2))===value;})?'=':'≈';
    };
    $scope.formatDimensionOperand=value=>value>=1e9?$scope.formatLessonInput(value,true):$scope.formatLessonOperand(value);
    $scope.dimensionOperandExact=number=>number>=1e9||(number>0&&number<0.005)
        ? Number(number.toExponential(2))===number
        : $scope.referenceEquality(number)==='=';
    $scope.formatDimensionLimit=value=>new Intl.NumberFormat(window.ScholastiCADI18n.getLocale(),{
        maximumSignificantDigits:17
    }).format(value);
    $scope.isDimensionDraftInvalid=window.ScholastiCADLessonDimensionDraft.invalid;
    var squareReferenceGeometry, squareReferenceRows=[];
    const squareSceneEdit=$scope.squareSceneEdit={highlight:null};
    let squareSceneKey, squareSceneLesson;
    const squareReferences=window.ScholastiCADLessonReferences;
    $scope.toggleSquareSceneMeasure=function(symbol){
        squareSceneEdit.highlight=squareSceneEdit.highlight===symbol?null:symbol;
        if(symbol==='square-area')squareSceneEdit.observe();
    };
    $scope.$watch('actualObject',function(mesh,previous){
        if(mesh!==previous) squareSceneEdit.highlight=null;
    });
    $scope.getSquareSceneLesson=function(){
        const mesh=$scope.actualObject, geometry=mesh?.geometry;
        const p=geometry?.parameters, triangle=$scope.setSquareReference()[0];
        if(!triangle?.outerContract || p.setSquareGenerator!=='csg-v1' ||
            geometry.twist || geometry.bend || geometry.taper) return null;
        const key=[geometry.uuid,...mesh.matrixWorld.elements,
            ...(mesh.transformations||[]).flatMap(matrix=>matrix.elements)].join('|');
        if(key===squareSceneKey) return squareSceneLesson;
        const frame=squareReferences.frame(mesh);
        const axes=[0,4,8].map(i=>frame.elements.slice(i,i+3));
        const scale=window.ScholastiCADPyramidLesson.rightScale(axes);
        squareSceneKey=key;
        squareSceneLesson=scale&&[scale[0],scale[2]].every(value=>Math.abs(value-1)<1e-8)
            ? {referenceFrame:frame,reference:symbol=>squareReferences.setSquare(triangle,p.thickness,symbol)}
            : null;
        return squareSceneLesson;
    };
    window.ScholastiCADLessonOverlay.bind($scope,squareSceneEdit,symbol=>
        squareReferences.worldReference($scope.getSquareSceneLesson(),symbol));
    $scope.setSquareReference=function(){
        var geometry=$scope.actualObject?.geometry;
        if(geometry===squareReferenceGeometry)return squareReferenceRows;
        squareReferenceGeometry=geometry;
        var reference=geometry?.type==='SimpleSetSquareGeometry' && window.ScholastiCADSetSquareReference.measure(
            geometry.parameters,window.ScholastiCADSetSquareCSG);
        squareReferenceRows=reference?[reference]:[];
        return squareReferenceRows;
    };
    $scope.setSquareLegLabel=function(side){
        var p=$scope.meshProperties.parameters;
        var prefix='meshProperties.setSquare.';
        if(!window.ScholastiCADSetSquareCSG.hasOuterProfile(p))return prefix+side;
        if(side==='legA' && p.type==='30-60-90')return prefix+'outerLongA';
        if(side==='legA' && p.type==='60-30-90')return prefix+'outerShortA';
        return prefix+(side==='legA'?'outerA':'outerB');
    };
    var squareLimitsKey, squareLimits;
    $scope.setSquareLegLimit=function(side,index){
        var p=$scope.meshProperties.parameters;
        if(p?.setSquareGenerator!=='csg-v1')return index===0?30:300;
        var key=[p.setSquareProfileVersion,p.type,p.withWindow,p.border,p.type==='custom'?p.legA:null,p.type==='custom'?p.legB:null].join('|');
        if(key!==squareLimitsKey){
            var api=window.ScholastiCADSetSquareCSG;
            squareLimitsKey=key;
            squareLimits={legA:api.editorLegLimits(p,'legA'),legB:p.type==='custom'?api.editorLegLimits(p,'legB'):null};
        }
        return squareLimits[side]?.[index] ?? (index===0?40:160);
    };
    $scope.adjustSetSquarePreset=function(){
        var p=$scope.meshProperties.parameters;
        if(!window.ScholastiCADSetSquareCSG.hasOuterProfile(p))return;
        var previous=$scope.actualObject.geometry.parameters;
        if(p.type==='custom' && previous.type!=='custom'){
            p.legB=window.ScholastiCADSetSquareCSG.parameters(angular.extend({},p,{type:previous.type})).legB;
        }
        p.legA=Math.max($scope.setSquareLegLimit('legA',0),Math.min($scope.setSquareLegLimit('legA',1),p.legA));
    };
    $scope.setSquareCanUseHypotenuse=function(){
        var p=$scope.meshProperties?.parameters;
        return window.ScholastiCADSetSquareCSG.hasOuterProfile(p) && p.type!=='custom';
    };
    const hypotenuseEdit=$scope.squareHypotenuseEdit={text:'',initial:''};
    const squareDimensions=window.ScholastiCADSetSquareCSG;
    const squareReference=window.ScholastiCADSetSquareReference;
    const dimensionDrafts=window.ScholastiCADLessonDimensionDraft;
    const squareAdmissionMessages={
        WINDOW:'window',WINDOW_CLEARANCE:'windowClearance',RELIEF_CLEARANCE:'reliefClearance',
        CUT_FLOOR:'cutFloor',CHAMFER_WALL:'chamferWall'
    };
    $scope.updateSquareHypotenuseDraft=function(){
        if(!$scope.setSquareCanUseHypotenuse())return;
        const recipe=$scope.meshProperties.parameters;
        hypotenuseEdit.draft=dimensionDrafts.evaluate(hypotenuseEdit.text,hypotenuseEdit.initial,
            $scope.parseLessonNumber,value=>squareReference.hypotenuseDraft(value,recipe,squareDimensions,
                [$scope.setSquareLegLimit('legA',0),$scope.setSquareLegLimit('legA',1)]));
        const reason=squareAdmissionMessages[hypotenuseEdit.draft.reason]||'recipe';
        hypotenuseEdit.admissionKey='meshProperties.squareDimension.'+reason;
    };
    $scope.$watchCollection(()=>Object.values($scope.meshProperties?.parameters||{}),$scope.updateSquareHypotenuseDraft);
    $scope.$watchGroup(['actualObject','actualObject.geometry',window.ScholastiCADI18n.getLocale],function(values,previous){
        const [mesh,geometry,locale]=values;
        const reset=mesh!==previous[0]||locale!==previous[2]||hypotenuseEdit.text===hypotenuseEdit.initial||
            hypotenuseEdit.text===hypotenuseEdit.submittedText;
        const c=$scope.setSquareReference()[0]?.hypotenuse;
        hypotenuseEdit.initial=Number.isFinite(c)?$scope.formatLessonInput(c):'';
        if(reset)hypotenuseEdit.text=hypotenuseEdit.initial;
        hypotenuseEdit.submittedText=undefined;
        $scope.updateSquareHypotenuseDraft();
    });
    $scope.squareHypotenuseUsesRecipeFrame=function(){
        const mesh=$scope.actualObject;
        if(!mesh)return false;
        const frame=squareReferences.frame(mesh);
        const local=mesh.userData.setSquareCSGLocalFrame;
        if(local?.length===16)frame.multiply(new THREE.Matrix4().fromArray(local));
        const scale=window.ScholastiCADPyramidLesson.rightScale([0,4,8].map(i=>frame.elements.slice(i,i+3)));
        return !scale||[scale[0],scale[2]].some(value=>Math.abs(value-1)>1e-8);
    };
    $scope.canApplySetSquareHypotenuse=function(){
        if(!$scope.setSquareCanUseHypotenuse()||hypotenuseEdit.draft?.state!=='ready')return false;
        return hypotenuseEdit.draft.a!==$scope.meshProperties.parameters.legA;
    };
    $scope.applySetSquareHypotenuse=function(){
        $scope.updateSquareHypotenuseDraft();
        if(!$scope.canApplySetSquareHypotenuse())return;
        hypotenuseEdit.submittedText=hypotenuseEdit.text;
        $scope.meshProperties.parameters.legA=hypotenuseEdit.draft.a;
    };
    $scope.getSetSquareWorkerState=function(){return window.ScholastiCADSetSquareWorker && window.ScholastiCADSetSquareWorker.status($scope.actualObject)||{};};
    $scope.getSetSquareDraftState=function(){return window.ScholastiCADSetSquareDraft && window.ScholastiCADSetSquareDraft.status($scope.actualObject)||{};};
    $scope.applySetSquareDraft=function(){return window.ScholastiCADSetSquareDraft.apply($scope.actualObject);};
    $scope.revertSetSquareDraft=function(){window.ScholastiCADSetSquareDraft.revert($scope.actualObject);};
    $scope.confirmSetSquareDraft=function(){window.ScholastiCADSetSquareDraft.confirm($scope.actualObject);};
    $scope.cancelSetSquareBarrier=function(){window.ScholastiCADSetSquareDraft.cancelBarrier($scope.actualObject);};
    $scope.$on('setsquareDraftStateChanged',function(){ $scope.setSquareBetaError=null; });
    $scope.$on('setsquareDraftParametersChanged',function(event,data){if($scope.actualObject && $scope.actualObject.uuid===data.uuid && $scope.meshProperties.parameters)$scope.meshProperties.parameters=angular.copy(data.parameters);});
    $scope.$on('setsquareWorkerStateChanged',function(){var s=$scope.getSetSquareWorkerState();$scope.setSquareBetaError=s.error||null;});
    $scope.objLength = function(obj){
		return Object.keys(obj).length;
	}
	
	$scope.getFilteredFonts = function(){
		var filtered = {};
		var currentFontName = $scope.meshProperties.textParams ? $scope.meshProperties.textParams.fontName : null;
		
		if(currentFontName === "notosansbengali" || currentFontName === "notoserifbengali"){
			// Se il font corrente è bengali, mostra solo i font bengali
			if($scope.fonts.hasOwnProperty("notosansbengali")){
				filtered["notosansbengali"] = $scope.fonts["notosansbengali"];
			}
			if($scope.fonts.hasOwnProperty("notoserifbengali")){
				filtered["notoserifbengali"] = $scope.fonts["notoserifbengali"];
			}
		}else if(currentFontName === "notosansarabic"){
			// Se il font corrente è arabo, mostra solo i font arabi
			if($scope.fonts.hasOwnProperty("notosansarabic")){
				filtered["notosansarabic"] = $scope.fonts["notosansarabic"];
			}
		}else if(currentFontName === "notosanssimpchinese"){
			// Se il font corrente è cinese, mostra solo i font cinesi
			if($scope.fonts.hasOwnProperty("notosanssimpchinese")){
				filtered["notosanssimpchinese"] = $scope.fonts["notosanssimpchinese"];
			}
		}else{
			// Altrimenti, mostra tutti i font tranne bengali, arabi e cinesi
			for(var name in $scope.fonts){
				if(name !== "notosansbengali" && name !== "notoserifbengali" && name !== "notosansarabic" && name !== "notosanssimpchinese"){
					filtered[name] = $scope.fonts[name];
				}
			}
		}
		
		return filtered;
	}
	
	$scope.$on("reactivateMain",function(){
		mainVisible = true;	});
	
	$scope.$on("computeSVGSlice",function(){
		$scope.computeSVGSlice();	
	});
	
	$scope.computeMeshSizes = function(mesh){
		if(mesh && mesh.geometry){
			if(typeof(mesh.geometry.hammered) != "undefined" && mesh.geometry.hammered){
				var realMesh = mesh.clone();
				_.each(realMesh.children,function(child){
					if(typeof(child) != "undefined" && typeof(child.geometry.role) != "undefined" && child.geometry.role == "modifier"){
						realMesh.remove(child);
					}
				});
				realMesh.geometry.computeBoundingBox();
				var workableBox = realMesh.geometry.boundingBox.clone();
				workableBox.applyMatrix4(realMesh.matrixWorld);
				return workableBox.max.sub(workableBox.min);
			}
			if(!mesh.geometry.boundingBox){
				mesh.geometry.computeBoundingBox();
			}
			var box = mesh.geometry.boundingBox.clone();
			box.applyMatrix4(mesh.matrixWorld);
			return box.max.sub(box.min);
		}
		return new THREE.Vector3(0,0,0);
	}
	
	$scope.computeSVGSlice = function(){
		if($scope.actualObject != null){
			
			var profiles = lathePreviewProfiles($scope.actualObject.geometry);
			if(profiles.length || ($scope.actualObject.geometry.hasOwnProperty("slicesSources")) || ($scope.actualObject.geometry.hasOwnProperty("curvePoints")) || ($scope.actualObject.geometry.hasOwnProperty("splineVertices"))){
				$scope.canvas = $("#mesh-properties-box .slice-preview-svg .canvas");
				if(!$scope.canvas.length) return;
				$scope.canvas.empty();
				var svgString = "";
					
				var vertices = {
					x : {
						min : 0,
						max : 0
					},
					y : {
						min : 0,
						max : 0
					}
				}
				
				var maxBoundaries = {
					x : $("#mesh-properties-box").width() - 30,
					y : $("#mesh-properties-box .slice-preview-svg").height()
				};
				
				if(profiles.length){
					profiles.forEach(function(profile){
						profile.forEach(function(point, index){
							// The Lathe canvas and SVG both increase Y downwards.
							svgString += (index === 0 ? "M" : "L") + point.x + "," + point.y;
						});
					});
				}else if(!hasSplinePreview($scope.actualObject.geometry) && $scope.actualObject.geometry.slicesSources){
					
					
					var savedSource = JSON.parse($scope.actualObject.geometry.slicesSources);
					var paths = [];
					for(var s = 0;s<savedSource.length;s++){
						var el = savedSource[s];
						if(el.data.role == "line" || el.data.role == "curve"){
							paths.push(el);	
						}
					}
					
					_.each(paths,function(path,index){
		
						var p = path["attrs"]["path"];
						if(index == 0){
							svgString += "M"+p[0][1]+","+p[0][2];
							vertices.x.min = p[0][1];
							vertices.y.min = p[0][2];
						}
						
						
						switch(path.data.role){
							case "line":
								svgString += "L"+p[1][1]+","+p[1][2];						
								break;
							case "curve":
								svgString += "C"+
									p[1][1]+","+p[1][2]+","+
									p[1][3]+","+p[1][4]+","+
									p[1][5]+","+p[1][6]+"";
								break;
						}
					});
				}else if($scope.actualObject.geometry.hasOwnProperty("curvePoints")){
					$scope.canvas = $("#mesh-properties-box .slice-preview-svg .canvas");
					$scope.canvas.empty();
					
					var savedSource = $scope.actualObject.geometry.curvePoints;

					//console.log(savedSource);
					var paths = [];
					for(var s = 0;s<savedSource.length;s++){
						var el = savedSource[s];
						if(!el.hasOwnProperty("role")){
							paths.push(el.points);	
						}
					}
					
					_.each(paths,function(path,index){

						_.each(path,function(p,indexInt){
							if(indexInt == 0){
								svgString += "M"+(p.x*5)+","+(p.y*5);
							}else{
								svgString += "L"+(p.x*5)+","+(p.y*5);	
							}
							vertices.x.min = (p.y*5);
							vertices.y.min = (p.y*5);
						});
					});
				}else if(hasSplinePreview($scope.actualObject.geometry)){
					// Spline object - convert vertices to SVG path
					$scope.canvas = $("#mesh-properties-box .slice-preview-svg .canvas");
					$scope.canvas.empty();
					
					var splineVertices = $scope.actualObject.geometry.splineVertices;
					var closedPath = $scope.actualObject.geometry.splineClosedPath !== undefined ? $scope.actualObject.geometry.splineClosedPath : false;
					
					// Convert vertices to SVG path
					// Vertices are in cm, convert to SVG coordinates (multiply by 5 like freehand)
					for(var i = 0; i < splineVertices.length; i++){
						var v = splineVertices[i];
						var svgX = v.x * 5;
						var svgY = v.y * 5;
						
						if(i === 0){
							svgString += "M" + svgX + "," + svgY;
							vertices.x.min = svgX;
							vertices.y.min = svgY;
						} else {
							var prev = splineVertices[i - 1];
							
							// Handle Bezier curves
							if(prev.type === 'bezier' && v.type === 'bezier'){
								var cp2X = prev.cp2.x * 5;
								var cp2Y = prev.cp2.y * 5;
								var cp1X = v.cp1.x * 5;
								var cp1Y = v.cp1.y * 5;
								svgString += "C" + cp2X + "," + cp2Y + "," + cp1X + "," + cp1Y + "," + svgX + "," + svgY;
							} else if(prev.type === 'bezier'){
								var cp2X = prev.cp2.x * 5;
								var cp2Y = prev.cp2.y * 5;
								svgString += "Q" + cp2X + "," + cp2Y + "," + svgX + "," + svgY;
							} else if(v.type === 'bezier'){
								var cp1X = v.cp1.x * 5;
								var cp1Y = v.cp1.y * 5;
								svgString += "Q" + cp1X + "," + cp1Y + "," + svgX + "," + svgY;
							} else {
								svgString += "L" + svgX + "," + svgY;
							}
						}
					}
					
					// Close path if needed
					if(closedPath && splineVertices.length > 2){
						var first = splineVertices[0];
						var last = splineVertices[splineVertices.length - 1];
						
						if(last.type === 'bezier' && first.type === 'bezier'){
							var cp2X = last.cp2.x * 5;
							var cp2Y = last.cp2.y * 5;
							var cp1X = first.cp1.x * 5;
							var cp1Y = first.cp1.y * 5;
							var firstX = first.x * 5;
							var firstY = first.y * 5;
							svgString += "C" + cp2X + "," + cp2Y + "," + cp1X + "," + cp1Y + "," + firstX + "," + firstY;
						} else if(last.type === 'bezier'){
							var cp2X = last.cp2.x * 5;
							var cp2Y = last.cp2.y * 5;
							var firstX = first.x * 5;
							var firstY = first.y * 5;
							svgString += "Q" + cp2X + "," + cp2Y + "," + firstX + "," + firstY;
						} else if(first.type === 'bezier'){
							var cp1X = first.cp1.x * 5;
							var cp1Y = first.cp1.y * 5;
							var firstX = first.x * 5;
							var firstY = first.y * 5;
							svgString += "Q" + cp1X + "," + cp1Y + "," + firstX + "," + firstY;
						} else {
							var firstX = first.x * 5;
							var firstY = first.y * 5;
							svgString += "L" + firstX + "," + firstY;
						}
						svgString += "Z";
					}
				}

				//console.log($scope.meshProperties.parameters,$scope.actualObject.geometry.parameters);

				if(!drawingSettings && $scope.meshProperties.type == "LatheGeometry"){
					$scope.meshProperties.parameters.segments = parseInt($scope.actualObject.geometry.parameters.segments);
				}

				if(!drawingSettings && $scope.meshProperties.type == "ExtrudeGeometry"){
					// For spline objects, use depth instead of steps
					if($scope.actualObject.geometry.hasOwnProperty("splineVertices")){
						// Spline object - ensure parameters.options.depth exists
						if(!$scope.meshProperties.parameters.options){
							$scope.meshProperties.parameters.options = {};
						}
						if($scope.actualObject.geometry.parameters && $scope.actualObject.geometry.parameters.options && $scope.actualObject.geometry.parameters.options.depth !== undefined){
							$scope.meshProperties.parameters.options.depth = parseFloat($scope.actualObject.geometry.parameters.options.depth);
						} else {
							// Default extrusion length for spline
							$scope.meshProperties.parameters.options.depth = 10;
						}
					} else {
						// Regular extrusion object
						$scope.meshProperties.parameters.options.steps = parseInt($scope.actualObject.geometry.parameters.options.steps);
					}
				}
				
				//svgString += "Z";
				
				var thumbnail = $scope.canvas.closest(".drawing-thumbnail");
				if(thumbnail.length && svgString){
					$scope.raphael = Raphael($scope.canvas.get(0), "100%", "100%");
					var thumbnailPath = $scope.raphael.path(svgString).attr({
						"stroke": "#666", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round"
					});
					var bounds = thumbnailPath.getBBox();
					var padding = Math.max(bounds.width, bounds.height, 0.01) * 0.08;
					thumbnailPath.node.setAttribute("vector-effect", "non-scaling-stroke");
					$scope.raphael.canvas.setAttribute("viewBox", [
						bounds.x - padding, bounds.y - padding, bounds.width + 2 * padding, bounds.height + 2 * padding
					].join(" "));
					$scope.raphael.canvas.setAttribute("preserveAspectRatio", "xMidYMid meet");
				}else if(svgString){
					$scope.raphael = Raphael($scope.canvas.get(0),maxBoundaries.x,maxBoundaries.y);
					var preview = $scope.raphael.path(svgString).attr({"stroke": "#666", "stroke-width": 2, "stroke-linecap": "round"});
					var bbox = preview.getBBox();
					//$scope.raphael.setViewBox(bbox.x,bbox.y,bbox.width,bbox.height,false);


					var svgWidth = bbox.width;
					var svgHeight = bbox.height;

					var factor = 1;
					if(svgWidth >= svgHeight){
						if(svgWidth > maxBoundaries.x){
							factor = maxBoundaries.x/svgWidth;
							svgWidth = maxBoundaries.x;
						}
						svgHeight = svgHeight*factor;
					}else{
						if(svgHeight > maxBoundaries.y){
							factor = maxBoundaries.y/svgHeight;
							svgHeight = maxBoundaries.y;
						}
						svgWidth = svgWidth*factor;
					}



					$scope.canvas.empty();

					$scope.canvas.parent().width(svgWidth);
					$scope.canvas.parent().height(svgHeight);
					$scope.raphael = Raphael($scope.canvas.get(0),svgWidth,svgHeight);
					var preview = $scope.raphael.path(svgString).attr({"stroke": "#666", "stroke-width": 2, "stroke-linecap": "round"});
					var bbox = preview.getBBox();
					$scope.raphael.setViewBox(bbox.x,bbox.y,bbox.width,bbox.height,false);
				}
			}

			if($scope.actualObject.replicaMaster){
				var master = $scope.$parent.cloneMesh($scope.actualObject);
				var uuid = $scope.actualObject.name;
				var model = $scope.replicas[uuid].model;

							
				var replicaHelper = new THREE.ReplicaHelper(
					superClone(model),
					master,
					true
				);
				var tragetVector = new THREE.Vector3();
				$scope.actualObject.getWorldPosition(tragetVector);
				replicaHelper.position.copy(tragetVector);
				var selectionGroupBB = new THREE.Box3().setFromObject(replicaHelper);

				var hotPoints = replicaHelper.getHotPoints();

				_.each(hotPoints,function(points,level){
					_.each(points,function(point,num){
						var replica = $scope.getReplicaFromCoords(uuid,level,num);
						replica.geometry.dispose();
						replica.geometry = $scope.$parent.cloneGeometry(master.geometry);
						var tragetVector = new THREE.Vector3();
						$scope.actualObject.getWorldPosition(tragetVector)
						replica.position.copy(point.add(tragetVector));

						replica.geometry.applyMatrix(
							new THREE.Matrix4().compose(
								new THREE.Vector3(0,0,0),
								new THREE.Quaternion(),
								new THREE.Vector3(1,1,1)
							)
						);
						
						if(model.selected == "circle" && model.types["circle"].params.keepRotation){
							var indexForRotation = num;
							if(level > 0){
								indexForRotation--;
							}

							var num = model.types["circle"].params.num;
							var angle = model.types["circle"].params.arc / num;
							var rot = -(THREE.Math.degToRad((indexForRotation+1) * angle));

						

							replica.geometry.applyMatrix(
								new THREE.Matrix4().compose(
									new THREE.Vector3(0,0,0),
									new THREE.Quaternion().setFromAxisAngle(replicaHelper.basePlane.normal,rot),
									new THREE.Vector3(1,1,1)
								)
							);
							replica.updateMatrix();
						}
						$scope.$parent.updateProjections(replica);
					});
				});
			}
			
		}
	}
	
	$scope.getBounds = function(){
		var bbox = null;
		if($scope.actualObject && $scope.actualObject.geometry &&
			(!$scope.actualObject.geometry.parameters || !$scope.actualObject.children || $scope.actualObject.children.length === 0)){
			$scope.actualObject.updateMatrixWorld(true);
			if(!$scope.actualObject.geometry.boundingBox){
				$scope.actualObject.geometry.computeBoundingBox();
			}
			bbox = $scope.actualObject.geometry.boundingBox.clone();
			bbox.applyMatrix4($scope.actualObject.matrixWorld);
		}else{
			bbox = new THREE.Box3().setFromObject($scope.actualObject);
		}
		var sizes = bbox.max.sub(bbox.min);
		
		var toReturn = new THREE.Box3(
			new THREE.Vector3(
				$scope.$parent.modelerSettings.planeBounds? -$scope.$parent.modelerSettings.gridSize.w/2 + sizes.x/2 : -1000 + sizes.x/2,
				sizes.y/2,
				$scope.$parent.modelerSettings.planeBounds? -$scope.$parent.modelerSettings.gridSize.h/2 + sizes.z/2 : -1000 + sizes.z/2
			),
			new THREE.Vector3(
				$scope.$parent.modelerSettings.planeBounds? $scope.$parent.modelerSettings.gridSize.w/2 - sizes.x/2 : 1000 - sizes.x/2,
				$scope.$parent.modelerSettings.planeBounds? $scope.$parent.modelerSettings.maxPlaneHeight - sizes.y/2 : 1000 - sizes.y/2,
				$scope.$parent.modelerSettings.planeBounds? $scope.$parent.modelerSettings.gridSize.h/2 - sizes.z/2 : 1000 - sizes.z/2
			)
		);
		if($scope.actualObject && ($scope.actualObject.geometry.type === "SimpleRulerGeometry" ||
			$scope.actualObject.userData?.depthRelief)){
			$scope.actualObject.geometry.computeBoundingBox();
			toReturn.min.y = -$scope.actualObject.geometry.boundingBox.min.y;
			toReturn.max.y = ($scope.$parent.modelerSettings.planeBounds ?
				$scope.$parent.modelerSettings.maxPlaneHeight : 1000) - $scope.actualObject.geometry.boundingBox.max.y;
		}
		// The binary dust of the sizes (5.000000000000002) would refuse the very number shown in the field.
		["x","y","z"].forEach(function(axis){
			toReturn.min[axis] = roundCoordinate(toReturn.min[axis]);
			toReturn.max[axis] = roundCoordinate(toReturn.max[axis]);
		});
		// A solid may stand outside today's placement bounds, like a final mesh or an editable Logo
		// with an off-centre local frame or a legacy pose. Reading Settings must not invalidate it.
		toReturn.min.min($scope.actualObject.position);
		toReturn.max.max($scope.actualObject.position);
		
		return toReturn;
	}

	$scope.getMaxDimension = function(sizes){
		if(!sizes){
			sizes = {
				x : 0, 
				y : 0,
				z : 0
			};
		}

		var min = Infinity;
		min = Math.min(min,sizes.x/2);
		min = Math.min(min,sizes.y/2);
		min = Math.min(min,sizes.z/2);

		return min;
	}
	
	$scope.restoreRegularSphere = function(mesh, frame){
		if(mesh !== $scope.actualObject || mesh.geometry.type !== "SphereGeometry") return;

		var p = mesh.geometry.parameters;
		var geometry = new THREE.SphereGeometry(p.radius, p.widthSegments, p.heightSegments,
			p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);

		// Preserve the orientation of the meridians and any reflection. Reset the
		// length of each orthogonal axis to one, returning to the recipe radius.
		var e = frame.elements;
		[0,4,8].forEach(function(i){
			var length = Math.hypot(e[i], e[i+1], e[i+2]);
			for(var k=0;k<3;k++) e[i+k] /= length;
		});
		mesh.transformations = frame.equals(new THREE.Matrix4()) ? [] : [frame];
		mesh.transformationsCount = mesh.transformations.length;
		$scope.updateGroupGeometry(mesh, geometry, mesh.rawTransform.rotation.clone(), new THREE.Vector3(1,1,1));
		$scope.settingsConstructionEdited = true;
		$scope.meshProperties = {};
		$scope.getMeshParams();
		$scope.$parent.render();
	};

	$scope.getMeshParams = function(){
		var target = $scope.actualObject;
		var drawing = drawingSettings;
		if(drawing) drawing.ready = false;
		$scope.setSquareBetaError = $scope.getSetSquareWorkerState().error || null;
		//actualObject.material.color.set(actualObject.originalHex); 
		if(!drawing) _.each($scope.actualObject.children,function(child){
			if(child.visible && (typeof(child.geometry.role) == "undefined" || child.geometry.role != "modifier" )){
				child.material.color.set(child.originalHex); 
			}
		});
		//$scope.actualObject = actualObject;
		$scope.initialScale = $scope.actualObject.scale.clone();
		
		$scope.bounds.copy($scope.getBounds());
		
		$timeout(function(){
			if(!target || $scope.actualObject !== target || (drawing && drawingSettings !== drawing)) return;
			var bbox = new THREE.Box3().setFromObject($scope.actualObject);
			// Hidden source operands are provenance, not the final solid's bounds.
			if(!$scope.actualObject.geometry.parameters){
				$scope.actualObject.geometry.computeBoundingBox();
				bbox = $scope.actualObject.geometry.boundingBox.clone().applyMatrix4($scope.actualObject.matrixWorld);
			}
			
			bbox.min.sub($scope.actualObject.position);
			bbox.max.sub($scope.actualObject.position);
			var objHeight = bbox.max.y-bbox.min.y;
			$scope.meshProperties = {
				type : $scope.actualObject.geometry.type,
				color : "#"+$scope.actualObject.material.color.getHexString()+"",
				opacity : $scope.actualObject.material.opacity,
				wireframe : $scope.actualObject.material.wireframe,
				edgesHelper : $scope.$parent.wireframes[$scope.actualObject.name]["visible"],
				twisted : $scope.actualObject.geometry.hasOwnProperty("twist"),
				twistAngle : 0,
				twistAxis : {
					s : 0,
					t : 0
				},
				bended : $scope.actualObject.geometry.hasOwnProperty("bend"),
				bendAngle : 0,
				bendForce : 0,
				bendOffset : 0.5,
				taped : $scope.actualObject.geometry.hasOwnProperty("taper"),
				taperForce : 0,
				taperPower : 1,
				taperNormal : "Z",
				taperDimensions : "widthDepth",
				// Reading the construction model must not round its existing world pose.
				position: target.position.clone(),
				rotation: new THREE.Vector3(
					THREE.Math.radToDeg($scope.actualObject.rawTransform.rotation.clone().x),
					THREE.Math.radToDeg($scope.actualObject.rawTransform.rotation.clone().y),
					THREE.Math.radToDeg($scope.actualObject.rawTransform.rotation.clone().z)
				),
				minY : parseFloat((objHeight/2).toFixed(2)),
				sizes : $scope.computeMeshSizes($scope.actualObject),
				initialScale : $scope.actualObject.scale.clone(),
				matrix : {
					scale : new THREE.Vector3(1,1,1),
					quaternion : new THREE.Quaternion(),
					position : new THREE.Vector3()
				},
				roundSize : 0,
				roundPrecision : 4
			};

			if($scope.meshProperties.twisted){
				$scope.meshProperties.twistAngle = $scope.actualObject.geometry.twist.angle;
				$scope.meshProperties.twistAxis.s = $scope.actualObject.geometry.twist.s;
				$scope.meshProperties.twistAxis.t = $scope.actualObject.geometry.twist.t;
			}

			if($scope.meshProperties.bended){
				$scope.meshProperties.bendAngle = $scope.actualObject.geometry.bend.angle;
				$scope.meshProperties.bendForce = $scope.actualObject.geometry.bend.force;
				$scope.meshProperties.bendOffset = $scope.actualObject.geometry.bend.offset;
			}

			if($scope.meshProperties.taped){
				$scope.meshProperties.taperForce = $scope.actualObject.geometry.taper.taperForce;
				$scope.meshProperties.taperPower = $scope.actualObject.geometry.taper.taperPower;
				$scope.meshProperties.taperNormal = $scope.actualObject.geometry.taper.taperNormal;
				$scope.meshProperties.taperDimensions = $scope.actualObject.geometry.taper.taperDimensions;
			}

			if($scope.actualObject.geometry.roundSize){
				$scope.meshProperties.roundSize = $scope.actualObject.geometry.roundSize;
			}

			if($scope.actualObject.geometry.roundPrecision){
				$scope.meshProperties.roundPrecision = $scope.actualObject.geometry.roundPrecision;
			}

			var matr = new THREE.Matrix4();
			_.each($scope.actualObject.transformations,function(matrix){
				matr.multiply( matrix );
			});

			matr.decompose(
				$scope.meshProperties.matrix.position,
				$scope.meshProperties.matrix.quaternion,
				$scope.meshProperties.matrix.scale,
			);
			
			if($scope.actualObject.geometry.hasOwnProperty("parameters")){
				$scope.meshProperties.parameters = window.ScholastiCADSetSquareWorker && window.ScholastiCADSetSquareWorker.has($scope.actualObject) ? window.ScholastiCADSetSquareWorker.desiredParameters($scope.actualObject) : $scope.actualObject.geometry.parameters;
                if(window.ScholastiCADSetSquareDraft && window.ScholastiCADSetSquareDraft.eligible($scope.actualObject))$scope.meshProperties.parameters=window.ScholastiCADSetSquareDraft.parameters($scope.actualObject);
				if(drawing || usesExactConstructionDimensions($scope.actualObject.geometry.type) || $scope.actualObject.geometry.type === "ScholafabraLogoGeometry" || $scope.actualObject.geometry.type === "SimpleRulerGeometry" || $scope.actualObject.geometry.type === "SimpleSetSquareGeometry" || $scope.actualObject.geometry.type === "BoxGeometry" || $scope.actualObject.geometry.type === "HeartGeometry"){
					// Construction Settings owns its view, not the source recipe.
					$scope.meshProperties.parameters = angular.copy($scope.meshProperties.parameters);
					if($scope.actualObject.geometry.type === "SimpleRulerGeometry" || $scope.actualObject.geometry.type === "SimpleSetSquareGeometry"){
						$scope.meshProperties.parameters.roundCornersEnabled = $scope.meshProperties.parameters.roundCorners > 0;
					}
				}
				for(propertyName in $scope.refactorUnits){
					if($scope.actualObject.geometry.type !== "SimpleRulerGeometry" && $scope.meshProperties.parameters.hasOwnProperty(propertyName)){
						// Ruler fields are constructor dimensions, like length and notch/chamfer depths.
						var axis = $scope.refactorUnits[propertyName];
						var exactDimensions = usesExactConstructionDimensions($scope.actualObject.geometry.type);
						$scope.meshProperties.parameters[propertyName] *= exactDimensions ?
							Math.abs($scope.meshProperties.matrix.scale[axis]) : $scope.meshProperties.matrix.scale[axis];
						if(!exactDimensions)$scope.meshProperties.parameters[propertyName] = $scope.formatNumber($scope.meshProperties.parameters[propertyName],1);
					}
				}
				
				/*for(propertyName in $scope.refactorUnits){
					if($scope.meshProperties.parameters.hasOwnProperty(propertyName)){
						var axis = $scope.refactorUnits[propertyName];
						$scope.meshProperties.parameters[propertyName] *= $scope.actualObject.rawTransform.scale[axis];
					}
				}*/
				
				for(propertyName in $scope.convertRadDeg){
					if($scope.meshProperties.parameters.hasOwnProperty(propertyName)){
						if(isNaN($scope.meshProperties.parameters[propertyName])){
							$scope.meshProperties.parameters[propertyName] = THREE.Math.radToDeg($scope.convertRadDeg[propertyName][$scope.actualObject.geometry.type]);
						}else{
							$scope.meshProperties.parameters[propertyName] = THREE.Math.radToDeg($scope.meshProperties.parameters[propertyName]);	
						}
					}
				}
			}
			
			if($scope.actualObject.geometry.type == "UserdefinedGeometry"){
				$scope.meshProperties.meshName = $scope.actualObject.name;
				$scope.meshProperties.geometryId = $scope.actualObject.geometry.geometryId;
				$scope.meshProperties.geometryColor = $scope.actualObject.geometry.geometryColor;
				$scope.meshProperties.geometryName = $scope.actualObject.geometry.geometryName;
				$scope.meshProperties.visibility = $scope.actualObject.geometry.visibility;
				$scope.meshProperties.parametersMap = $scope.actualObject.geometry.parametersMap;
				$scope.meshProperties.renderFunction = $scope.actualObject.geometry.renderFunction;
			}

			if($scope.actualObject.geometry.type == "BlocklyGeometry"){
				$scope.meshProperties.meshName = $scope.actualObject.name;
				$scope.meshProperties.geometryId = $scope.actualObject.geometry.geometryId;
				$scope.meshProperties.geometryColor = $scope.actualObject.geometry.geometryColor;
				$scope.meshProperties.geometryName = $scope.actualObject.geometry.geometryName;
				$scope.meshProperties.visibility = $scope.actualObject.geometry.visibility;
				$scope.meshProperties.center_on_plane = $scope.actualObject.geometry.center_on_plane;
			}
			
			
			if($scope.actualObject.geometry.type == "FreehandGeometry"){
				$scope.meshProperties.curvePoints = angular.copy($scope.actualObject.geometry.curvePoints);
				$scope.meshProperties.manualWidth = 0;
				$scope.meshProperties.manualHeight = 0;
				$scope.meshProperties.junctorWidth = 0;
				$scope.meshProperties.junctorHeight = 0;
				$scope.meshProperties.smoothness = 0;
				_.each($scope.meshProperties.curvePoints,function(curve){
					if(curve.hasOwnProperty("role")){
						$scope.meshProperties.junctorWidth = curve.width;
						$scope.meshProperties.junctorHeight = curve.height;		
					}else{
						$scope.meshProperties.manualWidth = curve.width;
						$scope.meshProperties.manualHeight = curve.height;		
						$scope.meshProperties.smoothness = curve.smoothness;
					}
				});
				if($scope.$parent.canEditFreehandSource(target)){
					var settings = target.geometry.freehandRecipe.settings;
					$scope.meshProperties.manualWidth = settings.drawWidth;
					$scope.meshProperties.manualHeight = settings.drawHeight;
					$scope.meshProperties.smoothness = settings.drawSmoothness;
					$scope.meshProperties.junctorWidth = settings.junctorWidth;
					$scope.meshProperties.junctorHeight = settings.junctorHeight;
				}
			}
			
			// Handle spline objects (ExtrudeGeometry with splineVertices)
			if($scope.actualObject.geometry.type == "ExtrudeGeometry" && $scope.actualObject.geometry.hasOwnProperty("splineVertices")){
				$scope.meshProperties.splineVertices = angular.copy($scope.actualObject.geometry.splineVertices);
				$scope.meshProperties.splineClosedPath = $scope.actualObject.geometry.splineClosedPath !== undefined ? $scope.actualObject.geometry.splineClosedPath : false;
			}
			
			if($scope.actualObject.geometry.hasOwnProperty("textParams")){
				$scope.meshProperties.textParams = angular.copy($scope.actualObject.geometry.textParams);
				var fontExploded = $scope.meshProperties.textParams.font.split("-");
				$scope.meshProperties.textParams.fontName = fontExploded[0];
				$scope.meshProperties.textParams.fontWeight = (typeof(fontExploded[1]) != "undefined")?fontExploded[1]:null;
				$scope.meshProperties.textParams.fontStyle = (typeof(fontExploded[2]) != "undefined")?fontExploded[2]:null;
			}

			if(drawing){
				var geometry = target.geometry;
				$scope.meshProperties.drawingFamily = drawing.family;
				$scope.meshProperties.drawingLabel = drawingLabels[drawing.family];
				$scope.meshProperties.drawingEditable = canEditDrawing(drawing.family, geometry);
				$scope.meshProperties.latheSourceEditable = drawing.family === "lathe" && $scope.$parent.matchesLatheSource(target);
				$scope.meshProperties.freehandSourceEditable = drawing.family === "freehand" && $scope.$parent.canEditFreehandSource(target);
				$scope.meshProperties.splineSourceEditable = drawing.family === "spline" && $scope.$parent.matchesSplineSource(target);
				if(drawing.family === "spline"){
					$scope.meshProperties.splineDepthEditable = $scope.meshProperties.splineSourceEditable ||
						($scope.meshProperties.drawingEditable && !geometry.splineRecipe && hasSplinePreview(geometry));
					if($scope.meshProperties.splineSourceEditable){
						var parameters = $scope.meshProperties.parameters || {};
						parameters.options = parameters.options || {};
						parameters.options.depth = geometry.splineRecipe.depth;
						$scope.meshProperties.parameters = parameters;
					}
				}
				$scope.meshProperties.drawingPreview = drawing.family === "spline" ? hasSplinePreview(geometry) :
					drawing.family === "lathe" ? (lathePreviewProfiles(geometry).length > 0 || !!geometry.slicesSources) :
					$scope.meshProperties.drawingEditable;
				drawing.form = drawingFormValues($scope.meshProperties);
				if(!drawing.initialForm) drawing.initialForm = drawing.form;
			}
			$timeout(function(){
				if($scope.actualObject !== target || drawingSettings !== drawing) return;
				try{
					$scope.computeSVGSlice();
				}finally{
					if(drawing) $timeout(function(){
						if(drawingSettings !== drawing) return;
						drawing.form = drawingFormValues($scope.meshProperties);
						drawing.ready = true;
					},0);
				}
			},10);

			$scope.$parent.safeApply();
			$scope.originalParameters = superClone($scope.meshProperties);

			$rootScope.$broadcast("$$rebind::"+"mainBurp");
			
		},100);
		
	}
	
	$scope.$on("reloadMeshParams",function(){
		$scope.getMeshParams();
	});
	
	$scope.createGeometry = function(constructor,args){

		function F(){

	        return constructor.apply(this, args);
	    }
	    
	    F.prototype = constructor.prototype;
	    return new F();
	}
	
	$scope.updateColor = function($event, color){
		if(drawingSettings && $scope.actualObject.originalHex.getHexString() !== color.replace("#","")) drawingSettings.edited = true;
		$scope.actualObject.material.color.setHex("0x"+color.replace("#","")); 
		$scope.actualObject.originalHex.setHex("0x"+color.replace("#","")); 
	}

	$scope.canOpenSplineSourceEditor = function(){
		return $scope.$parent.canEditSplineSource($scope.actualObject);
	};

	$scope.openSplineSourceEditor = function(){
		var target = $scope.actualObject;
		if(!$scope.$parent.matchesSplineSource(target)) return;
		finishDrawingSettings(true);
		$rootScope.$broadcast("editSplineSource", target);
	};

	$scope.$on("splineSourceChanged", function(event, mesh){
		if($scope.actualObject !== mesh) return;
		$scope.actualObject = null;
		$scope.$emit("pointToMesh", {mesh: mesh.name});
	});

	$scope.openFreehandSourceEditor = function(){
		var target = $scope.actualObject;
		if(!$scope.$parent.canEditFreehandSource(target)) return;
		finishDrawingSettings(true);
		$rootScope.$broadcast("editFreehandSource", target);
	};

	$scope.$on("freehandSourceChanged", function(event, mesh){
		if($scope.actualObject !== mesh) return;
		$scope.actualObject = null;
		$scope.$emit("pointToMesh", {mesh: mesh.name});
	});

	$scope.openLatheSourceEditor = function(){
		var target = $scope.actualObject;
		if(!$scope.$parent.matchesLatheSource(target)) return;
		finishDrawingSettings(true);
		$rootScope.$broadcast("editLatheSource", target);
	};

	$scope.openArchSourceEditor = function(opener){
		var target = $scope.actualObject;
		if(!$scope.$parent.canEditArch(target)) return;
		finishDrawingSettings(true);
		$scope.$parent.addArch(target, opener);
	};

	$scope.lineSourceLength = function(mesh){
		var recipe = mesh?.geometry?.parameters;
		return recipe ? THREE.LineSolidGeometry.lengthOf(recipe.a, recipe.b) : 0;
	};

	$scope.openLineSourceEditor = function(opener){
		var target = $scope.actualObject;
		if(!$scope.$parent.canEditLine(target)) return;
		finishDrawingSettings(true);
		$scope.$parent.addLine(target, opener);
	};

	$scope.$on("archSourceChanged", function(event, mesh){
		if($scope.actualObject !== mesh) return;
		$scope.actualObject = null;
		$scope.$emit("pointToMesh", {mesh: mesh.name});
	});

	$scope.$on("latheSourceChanged", function(event, mesh){
		if($scope.actualObject !== mesh) return;
		$scope.actualObject = null;
		$scope.$emit("pointToMesh", {mesh: mesh.name});
	});

	function finishDrawingSettings(immediate){
		if(!drawingSettings) return false;
		var changed = drawingSettings.edited && drawingSettings.initial !== drawingState(drawingSettings.mesh);
		if(immediate){
			if(changed) $scope.$parent.initHistory(undefined, undefined, {commitImmediately: true});
			drawingSettings.initial = drawingState(drawingSettings.mesh);
			drawingSettings.edited = false;
		}else{
			drawingSettings = null;
			if(changed) $scope.$parent.initHistory();
		}
		return true;
	}

	function isReliefConstruction(mesh){
		if(mesh?.geometry?.type === "ImportedGeometry" && mesh.userData?.depthRelief) return true;
		return typeof reliefGeometry === 'function' && mesh?.geometry?.type === "ImportedGeometry" &&
			!!mesh.userData?.vectorRelief && !mesh.userData.vectorRelief.parameters?.split;
	}

	$scope.applyDepthConstruction = function(mesh,geometry,recipe){
		// Generic modifiers in this panel must start from the newly applied relief.
		var original = $scope.$parent.cloneGeometry(geometry);
		$scope.$parent.replaceDrawingGeometry(mesh, geometry, {...mesh.userData,depthRelief:recipe});
		$scope.originalGeometry = original;
		$scope.bounds.copy($scope.getBounds());
		$scope.settingsConstructionEdited = false;
	};

	$scope.measurementConversion = {confirm: false};
	$scope.measurementScaleInherited = function(object){
		return !!(object && object.geometry.type === "BooledGeometry" && THREE.MeasurementCalibration.protects(object));
	};
	$scope.measurementState = function(object){ return THREE.MeasurementCalibration.state(object); };
	var closingAfterMeasurementConversion = false;
	$scope.convertMeasurementTool = function(){
		if(!$scope.measurementConversion.confirm) return;
		closingAfterMeasurementConversion = true;
		try {
			if($scope.$parent.convertMeasurementTool($scope.actualObject)){
				$scope.$parent._suppressGroundClampOnNextModeSwitch = true;
				$rootScope.$broadcast("fireSwitchTool", {tool: "settings"});
			}
		} finally {
			closingAfterMeasurementConversion = false;
			$scope.measurementConversion.confirm = false;
		}
	};

	$scope.$on("closeSettings",function(event,args){
		if(closingAfterMeasurementConversion){
			$scope.actualObject = null;
			return;
		}
		if(finishDrawingSettings()){
			$scope.actualObject = null;
			return;
		}
		var readOnlyConstruction = $scope.actualObject &&
			(isReliefConstruction($scope.actualObject) || $scope.actualObject.geometry.type === "TextGeometry" || $scope.actualObject.geometry.type === "SimpleRulerGeometry" || $scope.actualObject.geometry.type === "SimpleSetSquareGeometry" || usesExactConstructionDimensions($scope.actualObject.geometry.type) || $scope.actualObject.geometry.type === "BoxGeometry" || $scope.actualObject.geometry.type === "ScholafabraLogoGeometry" || $scope.actualObject.geometry.type === "BooledGeometry" || $scope.actualObject.geometry.type === "HeartGeometry") &&
			!$scope.settingsConstructionEdited;
		var draftPrototype=window.ScholastiCADSetSquareDraft && window.ScholastiCADSetSquareDraft.eligible($scope.actualObject);
        var csgSquare=$scope.actualObject?.geometry.parameters?.setSquareGenerator === "csg-v1";
		$scope.actualObject = null;
		if(!readOnlyConstruction && !csgSquare){ if(!draftPrototype)$scope.$parent.initHistory(); }
	});
	
	$scope.$on("pointToMesh",function(event,args){
		var target = $scope.$parent.getSceneObjectByName(args.mesh);
		if(target && $scope.actualObject !== target){
			finishDrawingSettings();
			$scope.meshProperties = {};
		
			$scope.actualObject = target;
			var family = $scope.$parent.getDrawingSettingsFamily($scope.actualObject.geometry);
			drawingSettings = family ? {family: family, mesh: $scope.actualObject, initial: drawingState($scope.actualObject),
				frame: new THREE.Matrix4(), transformationsCount: $scope.actualObject.transformations.length} : null;
			if(drawingSettings) $scope.actualObject.transformations.forEach(function(matrix){ drawingSettings.frame.premultiply(matrix); });
			$scope.settingsConstructionEdited = false;
			$scope.measurementConversion.confirm = false;
			if(!drawingSettings) $scope.actualObject.transformationsCount = $scope.actualObject.transformations.length;
			$scope.originalGeometry = $scope.$parent.cloneGeometry($scope.actualObject.geometry);
			$scope.getMeshParams();	
		}
		
	});
	
	$scope.getModelerSettingsParameter = function(parameter){
		//return getModelerSettingsParameter(parameter);
	}
	
	$scope.editSlice = function(){

		if($scope.actualObject.geometry.type == "ExtrudeGeometry"){
			$scope.$parent.showExtrusionPanelFlag = true;
			$rootScope.$broadcast("$$rebind::mainBurp");
			$("#extrusion-geometry-panel").addClass("on animated2 fadeInDown");
			$timeout(function(){
				$rootScp.$broadcast("initDrawerExtrusion",$scope.actualObject);
			},10);
		}else if($scope.actualObject.geometry.type == "LatheGeometry"){
			$scope.$parent.showLathePanelFlag = true;
			$rootScope.$broadcast("$$rebind::mainBurp");
			$("#lathe-geometry-panel").addClass("on animated2 fadeInDown");
			$timeout(function(){
				$rootScp.$broadcast("initDrawerLathe",$scope.actualObject);
			},10);	
		}else if($scope.actualObject.geometry.type == "FreehandGeometry"){
			if($scope.$parent.getUserLevel() != 0){
				$scope.$parent.showFreehandPanelFlag = true;
				$rootScope.$broadcast("$$rebind::mainBurp");
				$("#freehand-geometry-panel").addClass("on animated2 fadeInDown");
				$timeout(function(){
					$rootScp.$broadcast("initDrawerFreehand",$scope.actualObject);	
				},10);
			}else{
				$scope.$parent.setKidInterface("freehand",$scope.actualObject);	
				$rootScope.$broadcast("fireSwitchTool",{tool:"settings"});
				$scope.$parent.deselectAll();
			}
		}
	}
	
	$scope.inputRangeReset = function(index,value){
		$timeout(function(){
			angular.element("#range-input-"+index).val(value);
		},0);
	}
	
	// Where the form asks the solid to be. A coordinate without a number, or the one its field already shows,
	// leaves the solid exactly where it is.
	function requestedPosition(coordinates){
		var position = $scope.actualObject.position.clone();
		["x","y","z"].forEach(function(axis){
			var value = parseFloat(coordinates[axis]);
			if(!isNaN(value) && roundCoordinate(value) !== roundCoordinate(position[axis])) position[axis] = value;
		});
		return position;
	}

	$scope.iterate = function(obj){
    	for(var key in obj){
	    	if(obj[key] instanceof THREE.Vector3){
				["x","y","z"].forEach(function(axis){
					var value = parseFloat(obj[key][axis]);
					// A number still being typed has no value yet. Writing NaN in its place would empty the field.
					if(!isNaN(value)) obj[key][axis] = value;
				});
	    	}
        	else if(typeof(obj[key]) == "object"){
            	$scope.iterate(obj[key]);
        	}
			else{
				if(key != "text" && key != "type"){
					if(!isNaN(parseFloat(obj[key]))){
						obj[key] = parseFloat(obj[key]);
					}
				}
        	}
    	}
    	
    	return obj;
	}
	
	/*$scope.iterate = function(f) {
		return Object.keys(obj).reduce(function(acc, k) {
			if ({}.toString.call(obj[k]) == '[object Object]') {
				acc[k] = $scope.iterate(f);
    		} else {
	    		if(!isNaN(parseFloat(acc[k]))){
					acc[k] = parseFloat(acc[k]);
				}
    		}
			return acc;
  		},{});
	}
*/	
	function applyTextGeometry(targetMesh, textParams, rotation, scale, explicitRecipeEdit){
		var oldFont = textParams.fontName + "-" + (textParams.fontWeight || "regular");
		var migrated = ScholastiCADLegacyTextFonts.resolve(oldFont, textParams.text);
		if (migrated.font !== oldFont) {
			var parts = migrated.font.split("-");
			textParams.fontName = parts[0];
			textParams.fontWeight = parts[1];
			textParams.fontStyle = null;
			textParams.text = migrated.text;
			delete textParams.reconstruction;
		}
		var font = textParams.fontName;
		if((typeof textParams.fontWeight != "undefined") && textParams.fontWeight != null){
			if($scope.$parent.fonts[textParams.fontName]["weights"].hasOwnProperty(textParams.fontWeight)){
				font += "-"+textParams.fontWeight;
			}else{
				font += "-regular";
				textParams.fontWeight = "regular";
			}
		}
		if((typeof textParams.fontStyle != "undefined") && textParams.fontStyle != null && textParams.fontStyle.length > 0){
			if($scope.$parent.fonts[textParams.fontName]["styles"].hasOwnProperty(textParams.fontStyle)){
				font += "-"+textParams.fontStyle;
			}else{
				textParams.fontStyle = null;
			}
		}

		var loader = new THREE.FontLoader();

		if(typeof($scope.$parent.loadedFonts[font]) != "undefined"){
			var textDefaults = {
				font			: $scope.$parent.loadedFonts[font],
				size			: textParams.size,
				height			: textParams.height,
				curveSegments	: textParams.curveSegments,
				bevelEnabled	: textParams.bevelEnabled,
				bevelThickness	: textParams.bevelThickness,
				bevelSize		: textParams.bevelSize
			};

			var geometry = new THREE.TextGeometry( textParams.text, textDefaults );
			textDefaults.font = font;
			textDefaults.text = textParams.text;
			geometry.textParams = textDefaults;
			ScholastiCADTextReconstruction.edited(geometry,$scope.$parent.loadedFonts[font],font,textParams,explicitRecipeEdit);
			$scope.updateGroupGeometry(targetMesh,geometry,rotation,scale);
			$rootScope.$broadcast("meshPropertiesUpdated",{mesh:targetMesh.name});
		}else{
			// Mappatura per gestire nomi di file diversi
			var fontFileName = font;
			if(textParams.fontName === "notosansbengali"){
				// Mappa i nomi per Noto Sans Bengali
				if(font === "notosansbengali-thin"){
					fontFileName = "NotoSansBengali_Thin_Regular";
				}else if(font === "notosansbengali-light"){
					fontFileName = "NotoSansBengali_Light_Regular";
				}else if(font === "notosansbengali-regular"){
					fontFileName = "NotoSansBengali_Regular";
				}else if(font === "notosansbengali-semibold"){
					fontFileName = "NotoSansBengali_SemiBold_Regular";
				}else if(font === "notosansbengali-bold"){
					fontFileName = "NotoSansBengali_Bold";
				}else if(font === "notosansbengali-extrabold"){
					fontFileName = "NotoSansBengali_ExtraBold_Regular";
				}
			}else if(textParams.fontName === "notoserifbengali"){
				// Mappa i nomi per Noto Serif Bengali
				if(font === "notoserifbengali-thin"){
					fontFileName = "NotoSerifBengali_Thin_Regular";
				}else if(font === "notoserifbengali-light"){
					fontFileName = "NotoSerifBengali_Light_Regular";
				}else if(font === "notoserifbengali-regular"){
					fontFileName = "NotoSerifBengali_Regular";
				}else if(font === "notoserifbengali-semibold"){
					fontFileName = "NotoSerifBengali_SemiBold_Regular";
				}else if(font === "notoserifbengali-bold"){
					fontFileName = "NotoSerifBengali_Bold";
				}else if(font === "notoserifbengali-extrabold"){
					fontFileName = "NotoSerifBengali_ExtraBold_Regular";
				}
			}else if(textParams.fontName === "notosansarabic"){
				// Mappa i nomi per Noto Sans Arabic
				if(font === "notosansarabic-thin"){
					fontFileName = "NotoSansArabicThin_Regular";
				}else if(font === "notosansarabic-light"){
					fontFileName = "NotoSansArabicLight_Regular";
				}else if(font === "notosansarabic-regular"){
					fontFileName = "NotoSansArabic_Regular";
				}else if(font === "notosansarabic-semibold"){
					fontFileName = "NotoSansArabicSemiBold_Regular";
				}else if(font === "notosansarabic-bold"){
					fontFileName = "NotoSansArabic_Bold";
				}else if(font === "notosansarabic-extrabold"){
					fontFileName = "NotoSansArabicExtraBold_Regular";
				}else if(font === "notosansarabic-black"){
					fontFileName = "NotoSansArabicBlack_Regular";
				}
			}else if(textParams.fontName === "notosanssimpchinese"){
				// Mappa i nomi per Noto Sans SC
				if(font === "notosanssimpchinese-regular"){
					fontFileName = "NotoSansSC_Regular";
				}else if(font === "notosanssimpchinese-bold"){
					fontFileName = "NotoSansSC_Bold";
				}else if(font === "notosanssimpchinese-black"){
					fontFileName = "NotoSansSCBlack_Regular";
				}
			}
			loader.load( $scope.$parent.fontFolder+textParams.fontName+"/"+fontFileName+'.json', function ( fontLoaded ) {
				var textDefaults = {
					font			: fontLoaded,
					size			: textParams.size,
					height			: textParams.height,
					curveSegments	: textParams.curveSegments,
					bevelEnabled	: textParams.bevelEnabled,
					bevelThickness	: textParams.bevelThickness,
					bevelSize		: textParams.bevelSize
				};

				var geometry = new THREE.TextGeometry( textParams.text, textDefaults );
				textDefaults.font = font;
				textDefaults.text = textParams.text;
				geometry.textParams = textDefaults;
				ScholastiCADTextReconstruction.edited(geometry,fontLoaded,font,textParams,explicitRecipeEdit);
				$scope.updateGroupGeometry(targetMesh,geometry,rotation,scale);
				$scope.$parent.loadedFonts[font] = fontLoaded;
				window.loadedFonts[font] = fontLoaded;
				$rootScope.$broadcast("meshPropertiesUpdated",{mesh:targetMesh.name});
			});
		}
	}

$scope.syncPyramidRegularBase = function(authority){
	if(!$scope.meshProperties || $scope.meshProperties.type !== "PyramidGeometry" || !$scope.meshProperties.parameters){
		return;
	}
	var parameters = $scope.meshProperties.parameters;
	parameters.regularBase = parameters.regularBase === true;
	if(!parameters.regularBase){
		return;
	}
	var ratio = THREE.PyramidGeometry.getRegularBaseRatio(parameters.baseSides);
	if(!isFinite(ratio) || ratio <= 0){
		return;
	}
	if(authority === "depth"){
		parameters.width = parameters.depth / ratio;
	}else{
		parameters.depth = parameters.width * ratio;
	}
};
var restoredSetSquareForm;
$scope.$watch('meshProperties', function(newValue, oldValue) {
        if(restoredSetSquareForm){
            var restoredForm = restoredSetSquareForm;
            restoredSetSquareForm = null;
            if(angular.equals(newValue, restoredForm))return;
        }
		if(!_.isEmpty(newValue)){
			if(drawingSettings){
				var controls = drawingFormValues(newValue);
				if(!drawingSettings.form) return;
				var requested = drawingSettings.requested;
				drawingSettings.requested = false;
				if(!requested){
					drawingSettings.form = controls;
					return;
				}
				if(angular.equals(controls, drawingSettings.form)) return;
				oldValue = drawingSettings.form;
				drawingSettings.form = controls;
				drawingSettings.edited = true;
			}
			var constructionView = $scope.actualObject &&
				(isReliefConstruction($scope.actualObject) || $scope.actualObject.geometry.type === "TextGeometry" || $scope.actualObject.geometry.type === "SimpleRulerGeometry" || $scope.actualObject.geometry.type === "SimpleSetSquareGeometry" || usesExactConstructionDimensions($scope.actualObject.geometry.type) || $scope.actualObject.geometry.type === "BoxGeometry" || $scope.actualObject.geometry.type === "ScholafabraLogoGeometry" || $scope.actualObject.geometry.type === "BooledGeometry" || $scope.actualObject.geometry.type === "HeartGeometry");
			// Populating a construction form is a read, not a geometry/History edit.
			if(constructionView && (_.isEmpty(oldValue) || angular.equals(newValue, oldValue))){ return; }
			// A position that leaves the solid where it is asks for nothing: a number still being typed or refused,
			// or the height reflected by the rebuilt Ruler, which keeps its support level.
			var newPosition = $scope.actualObject && newValue.position && requestedPosition(newValue.position);
			if(newPosition && newPosition.equals($scope.actualObject.position) &&
				angular.equals(angular.extend({}, newValue, {position: oldValue.position}), oldValue)){ return; }
			if(constructionView){ $scope.settingsConstructionEdited = true; }
			// Initialising a final mesh's generic form is not a geometry edit.
			// In particular, do not reapply its already baked modifiers/rotation.
			if($scope.actualObject && !$scope.actualObject.geometry.parameters &&
				(!$scope.actualObject.geometry.textParams) &&
				(_.isEmpty(oldValue) || angular.equals(newValue, oldValue))){
				return;
			}
			newValue = $scope.iterate(newValue);
			if(!newValue.type){
				return;
			}
            if(window.ScholastiCADSetSquareDraft && $scope.actualObject && newValue.parameters && window.ScholastiCADSetSquareDraft.edit($scope.actualObject,newValue.parameters)){return;}

			if($scope.actualObject != null){
				if(($scope.meshProperties.type === "HeartGeometry" || $scope.meshProperties.type === "StarGeometry" || $scope.meshProperties.type === "ScholafabraLogoGeometry") &&
					newValue.parameters && oldValue.parameters && oldValue.parameters.height !== undefined){
					var heightSnap = parseFloat($scope.$parent.modelerSettings.scaleSnap);
					var requestedHeight = Number(newValue.parameters.height);
					var previousHeight = Number(oldValue.parameters.height);
					var heightMinimum = requestedHeight === 0 && previousHeight === 0 ? 0 : heightSnap;
					var heightStep = (requestedHeight - heightMinimum) / heightSnap;
					// Editing another field must preserve the displayed height of a Logo or Heart.
					var unchangedExtrusionHeight = ($scope.meshProperties.type === "ScholafabraLogoGeometry" ||
						$scope.meshProperties.type === "HeartGeometry") && requestedHeight === previousHeight;
					if(!unchangedExtrusionHeight && (!isFinite(requestedHeight) || !isFinite(heightSnap) || heightSnap <= 0 || requestedHeight < heightMinimum ||
						Math.abs(heightStep - Math.round(heightStep)) > 1e-7)){
						// Keep historical zero readable and reject invalid explicit edits before geometry rebuild.
						$scope.meshProperties.parameters.height = oldValue.parameters.height;
						return;
					}
				}
				if($scope.meshPropertiesBusyReleaseTimeout){
					$timeout.cancel($scope.meshPropertiesBusyReleaseTimeout);
					$scope.meshPropertiesBusyReleaseTimeout = null;
				}
				$scope.meshPropertiesBusy = true;
				try {
				if((!drawingSettings || controls.opacity !== oldValue.opacity) && newValue.opacity < 1){
					$scope.actualObject.material.transparent = true;
					$scope.actualObject.material.opacity = newValue.opacity;
				}else if(!drawingSettings || controls.opacity !== oldValue.opacity){
					$scope.actualObject.material.transparent = false;
					$scope.actualObject.material.opacity = newValue.opacity;
				}
				$scope.actualObject.material.wireframe = newValue.wireframe;
				$scope.$parent.wireframes[$scope.actualObject.name]["visible"] = newValue.edgesHelper;
				
				var newRotation = new THREE.Euler(
					THREE.Math.degToRad(newValue.rotation.x),
					THREE.Math.degToRad(newValue.rotation.y),
					THREE.Math.degToRad(newValue.rotation.z),
					"XYZ");
					
				var newScale = new THREE.Vector3(
					$scope.actualObject.rawTransform.scale.x,
					$scope.actualObject.rawTransform.scale.y,
					$scope.actualObject.rawTransform.scale.z
				);

				//console.log(newScale);
				
				var drawingPositionChanged = drawingSettings && !angular.equals(controls.position, oldValue.position);
				if(!drawingSettings || drawingPositionChanged){
					$scope.actualObject.position.copy(newPosition);
				}
				if(drawingSettings && angular.equals(controls.rotation, oldValue.rotation)){
					newRotation = $scope.actualObject.rawTransform.rotation.clone();
				}
				var splineDepthChanged = drawingSettings && drawingSettings.family === "spline" &&
					newValue.splineDepthEditable && controls.parameters.depth !== oldValue.parameters.depth;
				if(drawingSettings && ((!newValue.drawingEditable && !splineDepthChanged) || (angular.equals(controls.parameters, oldValue.parameters) &&
					angular.equals(controls.rotation, oldValue.rotation) &&
					drawingGeometryControls.every(function(key){
						return angular.equals(controls[key],oldValue[key]);
					})))){
					if(drawingPositionChanged){
						var name = $scope.actualObject.name;
						$scope.actualObject.updateMatrixWorld(true);
						$scope.$parent.wireframes[name].update("translate");
						$scope.$parent.outlines[name].update("translate");
						$rootScope.$broadcast("meshPropertiesUpdated",{mesh:name});
					}
					$scope.$parent.render();
					return;
				}
				
				if(drawingSettings && drawingSettings.family === "spline"){
					var splineGeometry = $scope.actualObject.geometry;
					var depth = Number(controls.parameters.depth);
					var recipeMatches = $scope.$parent.matchesSplineSource($scope.actualObject);
					if(!Number.isFinite(depth) || depth <= 0 || (splineDepthChanged &&
						splineGeometry.splineRecipe && !recipeMatches)){
						$scope.meshProperties.parameters.options.depth = oldValue.parameters.depth;
						return;
					}
					newGeom = $scope.$parent.rebuildSplineGeometry(splineGeometry.splineVertices,
						!!splineGeometry.splineClosedPath, depth);
					if(!newGeom){
						$scope.meshProperties.parameters.options.depth = oldValue.parameters.depth;
						return;
					}
					if(recipeMatches && !newValue.twisted && !newValue.taped && !newValue.bended){
						newGeom.splineRecipe = angular.copy(splineGeometry.splineRecipe);
						newGeom.splineRecipe.depth = depth;
					}
					$scope.updateGroupGeometry($scope.actualObject, newGeom, newRotation);
					$scope.meshProperties.splineSourceEditable = $scope.$parent.matchesSplineSource($scope.actualObject);
				}else if($scope.actualObject.geometry.type == "ExtrudeGeometry"){
					// Check if this is a spline object (doesn't have shapeSources/slicesSources)
					// or a regular extrusion object
					if($scope.actualObject.geometry.shapeSources && $scope.actualObject.geometry.slicesSources && $scope.actualObject.geometry.directionSources){
						// Regular extrusion object
						var params = [];
						
						var slicesSources = JSON.parse($scope.actualObject.geometry.slicesSources);
						var shapeSources = JSON.parse($scope.actualObject.geometry.shapeSources);
						var directionSources = JSON.parse($scope.actualObject.geometry.directionSources);
						var drawAreaSizes = $scope.actualObject.geometry.drawAreaSizes;
						var curveType = $scope.actualObject.geometry.curveType;
						var geometryParams = $scope.$parent.computeExtrudeParams(shapeSources,directionSources,drawAreaSizes,curveType);
						
						geometryParams.extrudeSettings.steps = $scope.meshProperties.parameters.options.steps;

						params.push(geometryParams.shape);
						params.push(geometryParams.extrudeSettings);

						newGeom = $scope.$parent.createGeometry(THREE.ExtrudeGeometry,params);
					
						newGeom.slicesSources = JSON.stringify(slicesSources);
						newGeom.shapeSources = JSON.stringify(shapeSources);
						newGeom.directionSources = JSON.stringify(directionSources);
						newGeom.drawAreaSizes = drawAreaSizes;
						newGeom.curveType = curveType;
						newGeom.center();

						$scope.updateGroupGeometry( $scope.actualObject,newGeom,newRotation);
					}
				}else if(drawingSettings && $scope.actualObject.geometry.type === "LatheGeometry" &&
					$scope.$parent.matchesLatheSource($scope.actualObject) &&
					!newValue.twisted && !newValue.taped && !newValue.bended && angular.equals(controls.rotation, oldValue.rotation)){
					var source = angular.copy($scope.actualObject.geometry.latheSource);
					source.settings.segments = newValue.parameters.segments;
					var newLathe;
					try {
						newLathe = LatheDrawing.buildSource(source, []);
					} catch(error) {
						newLathe = null;
					}
					if(!newLathe){
						$scope.meshProperties.parameters.segments = oldValue.parameters.segments;
						return;
					}
					$scope.updateGroupGeometry($scope.actualObject, newLathe, newRotation);
				}else if($scope.actualObject.geometry.type == "FreehandGeometry"){
					
					var target = $scope.actualObject;
					var canKeepSource = $scope.$parent.canEditFreehandSource(target) &&
						!newValue.twisted && !newValue.taped && !newValue.bended &&
						angular.equals(controls.rotation, oldValue.rotation);
					var geometry;
					if(canKeepSource){
						var recipe = angular.copy(target.geometry.freehandRecipe);
						angular.extend(recipe.settings, {
							drawWidth: newValue.manualWidth,
							drawHeight: newValue.manualHeight,
							drawSmoothness: newValue.smoothness,
							junctorWidth: newValue.junctorWidth,
							junctorHeight: newValue.junctorHeight
						});
						try {
							geometry = buildFreehandDrawing(recipe.pieces, recipe.settings).geometry;
						} catch(error) {
							geometry = null;
						}
						if(!geometry || !THREE.BooleanGeometryUtils.validateBooleanResultGeometry(geometry).ok){
							if(geometry) geometry.dispose();
							["manualWidth", "manualHeight", "smoothness", "junctorWidth", "junctorHeight"].forEach(function(key){
								$scope.meshProperties[key] = oldValue[key];
							});
							return;
						}
						geometry.freehandRecipe = recipe;
					}else{
						geometry = buildFreehandSettingsGeometry(newValue.curvePoints, newValue);
					}
					$scope.meshProperties.freehandSourceEditable = canKeepSource;
					$scope.updateGroupGeometry(target, geometry, newRotation);
					
					$scope.actualObject.geometry.computeBoundingBox();
					meshSizes = $scope.$parent.computeMeshSizes($scope.actualObject);
				}else if($scope.actualObject.geometry.type == "UserdefinedGeometry"){
					/*console.log($scope.meshProperties);
					var parametersMap = $scope.actualObject.geometry.parametersMap;
					var renderFunction = $scope.actualObject.geometry.renderFunction;*/						

					var parameters = {};
					
					
					_.each($scope.meshProperties.parametersMap,function(parameter){
						if(!isNaN(parseFloat(newValue.parameters[parameter.id]))){	
							parameter.value = parseFloat(newValue.parameters[parameter.id]);
						}else if(newValue.parameters[parameter.id].type == "boolean"){
							parameter.value = JSON.parse(newValue.parameters[parameter.id]);
						}else{
							parameter.value = newValue.parameters[parameter.id];
						}
													
						parameters[parameter.id] = parameter.value;		
						$scope.meshProperties[parameter.id] = parameter.value;		
					});
					
					/*_.each($scope.meshProperties.parametersMap,function(param){
						if(param.type != "string" && param.type != "select"){
							parameters[param.id] = parseFloat($scope.meshProperties.parameters[param.id]);
						}else{
							parameters[param.id] = $scope.meshProperties.parameters[param.id];
						}
					});*/
					
					var totCode = 
					"this.geometryId = "+JSON.stringify($scope.meshProperties.geometryId)+";"+
					"this.geometryColor = "+JSON.stringify($scope.meshProperties.geometryColor)+";"+
					"this.geometryName = "+JSON.stringify($scope.meshProperties.geometryName)+";"+
					"this.visibility = "+JSON.stringify($scope.meshProperties.visibility)+";"+
					"this.parameters = "+JSON.stringify(parameters)+";"+
					"this.parametersMap = "+JSON.stringify($scope.meshProperties.parametersMap)+";"+
					"this.renderFunction = "+JSON.stringify($scope.meshProperties.renderFunction)+";"+
					$scope.meshProperties.renderFunction;
					
					var geometry = new THREE.UserDefinedGeometry(totCode);
					if(geometry && geometry.securityBlocked){
						if(typeof toastr !== "undefined" && toastr && typeof toastr.warning === "function"){
							toastr.warning(ScholastiCADI18n.t("meshProperties.userDefined.securityDisabled"));
						}
						return;
					}
					
					$scope.updateGroupGeometry( 
						$scope.actualObject,
						geometry,
						newRotation,
						newScale
					);
				}else if($scope.actualObject.geometry.hasOwnProperty("parameters") && !$scope.meshProperties.hasOwnProperty("textParams")){
					
					var params = [];
					
					// Per ScholafabraLogoGeometry, gestisci l'ordine dei parametri manualmente
					if($scope.meshProperties.type === "ScholafabraLogoGeometry"){
						var p = $scope.meshProperties.parameters;
						var logoValue = function(key, fallback){
							var value = p[key] !== undefined && p[key] !== null ? p[key] : fallback;
							if(key === "height"){
								// The panel displays scaled height, but reconstruction reapplies the stored transform.
								// Preserve the nominal scalar when only another setting changed (the view is rounded).
								if(oldValue.parameters && value === oldValue.parameters.height){
									return $scope.actualObject.geometry.parameters.height;
								}
								return value / newValue.matrix.scale.y;
							}
							return value;
						};
						params = [
							logoValue("size", 40),
							logoValue("height", 10),
							logoValue("segments", 10),
							logoValue("bevelEnabled", false),
							logoValue("bevelThickness", 0),
							logoValue("bevelSize", 0),
							logoValue("bevelSegments", 0),
							logoValue("heightSegments", 1),
							p.showPittogramma !== undefined ? p.showPittogramma : true,
							p.showLettering !== undefined ? p.showLettering : true,
							$scope.actualObject.geometry.parameters.logoGenerator
						];
					} else if($scope.meshProperties.type === "SimpleRulerGeometry"){
						// Per SimpleRulerGeometry: (length, width, height, units, showNumbers, reversed, roundCorners)
						var p = $scope.meshProperties.parameters;
						var rulerWidth = (p.width !== undefined && p.width !== null) ? p.width : 25;
						rulerWidth = Math.max(15, Math.min(60, rulerWidth));
						params = [
							p.length || 100,
							rulerWidth,
							p.height || 2.5,
							p.units || 'centimeters',
							p.showNumbers !== undefined ? p.showNumbers : false,
							p.reversed !== undefined ? p.reversed : false,
							p.roundCornersEnabled ? (p.roundCorners || 2) : 0,
							{
								negativeMarks: p.negativeMarks !== undefined ? p.negativeMarks : false,
								tickWidth: p.tickWidth !== undefined ? p.tickWidth : 0.4,
								enableChamfer: p.enableChamfer !== undefined ? p.enableChamfer : false,
								chamferDepth: p.chamferDepth !== undefined ? p.chamferDepth : 3,
								negativeDepth: p.negativeDepth !== undefined ? p.negativeDepth : 0.8,
								mmTickExtra: p.mmTickExtra !== undefined ? p.mmTickExtra : 0,
								baseWall: p.baseWall !== undefined ? p.baseWall : 1
							}
						];
					} else if($scope.meshProperties.type === "SimpleSetSquareGeometry"){
						var p = $scope.meshProperties.parameters;
						params = [
							p.legA || 100,
							p.legB || 100,
							p.thickness || 3,
							p.type || 'isosceles',
							p.withWindow !== undefined ? p.withWindow : true,
							p.showNumbers !== undefined ? p.showNumbers : false,
							p.negativeMarks !== undefined ? p.negativeMarks : true,
							{
								border: p.border !== undefined ? p.border : 15,
								tickWidth: p.tickWidth !== undefined ? p.tickWidth : 0.4,
								markDepth: p.markDepth !== undefined ? p.markDepth : 0.6,
								markSide: p.markSide !== undefined ? p.markSide : 'A+B',
								roundCorners: p.roundCornersEnabled ? (p.roundCorners || 2) : 0,
								mmTickExtra: p.mmTickExtra !== undefined ? p.mmTickExtra : 0,
								enableChamfer: p.enableChamfer !== undefined ? p.enableChamfer : false,
								chamferDepth: p.chamferDepth !== undefined ? p.chamferDepth : 3,
								baseWall: p.baseWall !== undefined ? p.baseWall : 1,
                                canonicalDirectBeta: p.canonicalDirectBeta === true
							}
						];
					} else if($scope.meshProperties.type === "PyramidGeometry"){
						var p = $scope.meshProperties.parameters;
						var baseSides = Number(p.baseSides);
						if(!isFinite(baseSides) || Math.floor(baseSides) !== baseSides || baseSides < 3 || baseSides > 12){
							baseSides = 4;
						}
						var pyramidParameter = function(name){
							if($scope.refactorUnits.hasOwnProperty(name)){
								var axis = $scope.refactorUnits[name];
								var currentGeometryValue = p[name] / Math.abs(newValue.matrix.scale[axis]);
								return Math.max(0.1,currentGeometryValue);
							}
							return p[name];
						};
						params = [
							pyramidParameter("width"),
							pyramidParameter("height"),
							pyramidParameter("depth"),
							p.widthSegments,
							p.heightSegments,
							p.depthSegments,
							baseSides,
							p.regularBase === true
						];
					} else if($scope.meshProperties.type === "BoxGeometry" || $scope.meshProperties.type === "RoofGeometry"){
						// Box/Roof share constructor order; dimensions use this edit, not the previous snapshot.
						var boxParameters = $scope.meshProperties.parameters;
						var boxDimension = function(name){
							var axis = $scope.refactorUnits[name];
							var scale = newValue.matrix.scale[axis];
							return Math.max(0.1,$scope.meshProperties.type === "BoxGeometry"
								? boxParameters[name] / Math.abs(scale) : $scope.formatNumber(boxParameters[name] / scale,1));
						};
						params = [boxDimension("width"), boxDimension("height"), boxDimension("depth"),
							boxParameters.widthSegments, boxParameters.heightSegments, boxParameters.depthSegments];
					} else if($scope.meshProperties.type === "RoundedroofGeometry"){
						// Rounded Roof has only width/depth dimensions; use current values in constructor order.
						var roundedRoofParameters = $scope.meshProperties.parameters;
						var roundedRoofDimension = function(name){
							var axis = $scope.refactorUnits[name];
							return Math.max(0.1,$scope.formatNumber(roundedRoofParameters[name] / newValue.matrix.scale[axis],1));
						};
						params = [roundedRoofDimension("width"), roundedRoofDimension("depth"),
							roundedRoofParameters.widthSegments, roundedRoofParameters.radialSegments, roundedRoofParameters.depthSegments];
					} else if($scope.meshProperties.type === "CylinderGeometry" || $scope.meshProperties.type === "ConeGeometry" ||
						$scope.meshProperties.type === "PrismapoligonaleGeometry"){
						_.each(Object.keys($scope.meshProperties.parameters),function(name){
							var value = $scope.meshProperties.parameters[name];
							if($scope.convertRadDeg.hasOwnProperty(name)){
								value = value === oldValue.parameters?.[name] && Number.isFinite($scope.actualObject.geometry.parameters[name])
									? $scope.actualObject.geometry.parameters[name] : THREE.Math.degToRad(value);
							}else if($scope.refactorUnits.hasOwnProperty(name)){
								var scale = Math.abs(newValue.matrix.scale[$scope.refactorUnits[name]]);
								value = value === 0 && name !== "height" ? 0 : Math.max(0.1,value / scale);
							}
							params.push(value);
						});
					} else if($scope.meshProperties.type === "TubesegmentGeometry"){
						// Current Tube dimensions; retain historical zero and hidden bevel parameters.
						_.each(Object.keys($scope.meshProperties.parameters),function(name){
							var value = $scope.meshProperties.parameters[name];
							if($scope.refactorUnits.hasOwnProperty(name) && !(name === "innerRadius" && value === 0)){
								value = Math.max(0.1,$scope.formatNumber(value / newValue.matrix.scale[$scope.refactorUnits[name]],1));
							}
							params.push(value);
						});
					} else if($scope.meshProperties.type === "SphereGeometry"){
						var sphere = $scope.meshProperties.parameters;
						var angles = ["phiStart","phiLength","thetaStart","thetaLength"].map(function(name){
							return sphere[name] === oldValue.parameters?.[name]
								? $scope.actualObject.geometry.parameters[name] : THREE.Math.degToRad(sphere[name]);
						});
						params = [Math.max(0.1,sphere.radius / Math.abs(newValue.matrix.scale.x)),
							sphere.widthSegments,sphere.heightSegments].concat(angles);
					} else if($scope.meshProperties.type === "HalfsphereGeometry" || $scope.meshProperties.type === "TorusGeometry"){
						// Sphere/Hemisphere radius uses the current edit, retaining existing conversions and clamping.
						_.each(Object.keys($scope.meshProperties.parameters),function(name){
							var value = $scope.meshProperties.parameters[name];
							if($scope.convertRadDeg.hasOwnProperty(name)){
								value = THREE.Math.degToRad(value);
							}else if($scope.refactorUnits.hasOwnProperty(name)){
								value = Math.max(0.1,$scope.formatNumber(value / newValue.matrix.scale[$scope.refactorUnits[name]],1));
							}
							params.push(value);
						});
					} else if($scope.meshProperties.type === "HeartGeometry" || $scope.meshProperties.type === "StarGeometry"){
						// Preserve historical zero height, but rebuild explicit edits from current values.
						var extrusionParameters = $scope.meshProperties.parameters;
						var currentExtrusionHeight = extrusionParameters.height;
						if($scope.meshProperties.type === "HeartGeometry" && oldValue.parameters &&
							currentExtrusionHeight === oldValue.parameters.height){
							// An unchanged displayed height can be scaled/rounded. Keep its nominal scalar.
							currentExtrusionHeight = $scope.actualObject.geometry.parameters.height;
						}else if($scope.refactorUnits.hasOwnProperty("height")){
							currentExtrusionHeight = currentExtrusionHeight / newValue.matrix.scale[$scope.refactorUnits.height];
							if(currentExtrusionHeight !== 0){
								currentExtrusionHeight = $scope.formatNumber(currentExtrusionHeight,1);
							}
						}
						if($scope.meshProperties.type === "HeartGeometry"){
							params = [extrusionParameters.size, currentExtrusionHeight, extrusionParameters.segments,
								extrusionParameters.bevelEnabled, extrusionParameters.bevelThickness, extrusionParameters.bevelSize,
								extrusionParameters.bevelSegments, extrusionParameters.heightSegments];
						}else{
							params = [extrusionParameters.peaks, extrusionParameters.size, currentExtrusionHeight,
								extrusionParameters.bevelEnabled, extrusionParameters.bevelThickness, extrusionParameters.bevelSize,
								extrusionParameters.bevelSegments, extrusionParameters.heightSegments];
						}
					} else {
						// Per le altre geometrie, usa il metodo standard
						_.each(Object.keys($scope.meshProperties.parameters),function(val){
							if($scope.convertRadDeg.hasOwnProperty(val)){
								params.push(THREE.Math.degToRad($scope.meshProperties.parameters[val]));
							}else if(oldValue.parameters && $scope.refactorUnits.hasOwnProperty(val)){

								var axis = $scope.refactorUnits[val];
								var realOldValue = oldValue.parameters[val] / oldValue.matrix.scale[axis];

								var value = $scope.formatNumber(realOldValue,1);
								params.push(Math.max(0.1,value));
							}else{
								params.push($scope.meshProperties.parameters[val]);
							}
						});
					}
					
					// Handle PrismapoligonaleGeometry as CylinderGeometry
					var geometryType = $scope.meshProperties.type;
					if(geometryType === "PrismapoligonaleGeometry"){
						geometryType = "CylinderGeometry";
					}
					
					// BETA-067 capture the edit; the worker client publishes only current generations.
                    if(geometryType === 'SimpleSetSquareGeometry' && window.ScholastiCADSetSquareWorker && window.ScholastiCADSetSquareWorker.isDirect($scope.meshProperties.parameters)){
                        var targetWorkerMesh=$scope.actualObject, workerDraft=angular.copy($scope.meshProperties), workerRotation=newRotation.clone(), workerScale=newScale.clone();
                        window.ScholastiCADSetSquareWorker.request(targetWorkerMesh,workerDraft.parameters,{publish:function(geometry){
                            var selected=$scope.actualObject, draft=$scope.meshProperties;
                            try{$scope.actualObject=targetWorkerMesh;$scope.meshProperties=workerDraft;$scope.updateGroupGeometry(targetWorkerMesh,geometry,workerRotation,workerScale);}
                            finally{$scope.actualObject=selected;$scope.meshProperties=draft;}
                            $rootScope.$broadcast('meshPropertiesUpdated',{mesh:targetWorkerMesh.name});$rootScope.$broadcast('$$rebind::meshPropertiesBurp');
                        }}).then(function(result){$scope.$evalAsync(function(){
                            if(result.status === 'published' && workerDraft.parameters.setSquareGenerator === 'csg-v1' &&
                                $scope.$parent.sceneObjects.includes(targetWorkerMesh) && targetWorkerMesh.geometry === result.geometry){
                                $scope.$parent.initHistory(undefined, undefined, {commitImmediately:true});
                            }
                            if($scope.actualObject===targetWorkerMesh){
                                var buildState=window.ScholastiCADSetSquareWorker.status(targetWorkerMesh)||{};
                                $scope.setSquareBetaError=buildState.error||null;
                                if(result.status==='error' && buildState.error && !buildState.pending &&
                                    workerDraft.parameters.setSquareGenerator==='csg-v1' &&
                                    angular.equals($scope.meshProperties.parameters,workerDraft.parameters)){
                                    $scope.meshProperties.parameters=angular.copy(targetWorkerMesh.geometry.parameters);
                                    $scope.meshProperties.parameters.roundCornersEnabled=targetWorkerMesh.geometry.parameters.roundCorners>0;
                                    restoredSetSquareForm=angular.copy($scope.meshProperties);
                                }
                            }
                        });});
                        return;
                    }
                    // BETA-057 retain last valid geometry for an invalid draft.
					if(geometryType === "SimpleSetSquareGeometry" && window.ScholastiCADSetSquareBeta && window.ScholastiCADSetSquareBeta.isDirect($scope.meshProperties.parameters)){
						var betaValidation = window.ScholastiCADSetSquareBeta.validate($scope.meshProperties.parameters);
						$scope.setSquareBetaError = betaValidation.valid ? null : betaValidation.message;
						if(!betaValidation.valid){ return; }
					}
					var newGeom;
                    try { newGeom = $scope.createGeometry(THREE[ geometryType ],params); } catch(betaError) {
                        // BETA-057 construction reject retains the last valid mesh.
                        if(geometryType === "SimpleSetSquareGeometry" && window.ScholastiCADSetSquareBeta && window.ScholastiCADSetSquareBeta.isDirect($scope.meshProperties.parameters)){ $scope.setSquareBetaError = betaError.message; return; }
                        throw betaError;
                    }
					// Preserve the custom type for PrismapoligonaleGeometry
					if($scope.meshProperties.type === "PrismapoligonaleGeometry"){
						newGeom.type = "PrismapoligonaleGeometry";
					}
					
					$scope.updateGroupGeometry( $scope.actualObject,
						newGeom,
						newRotation,
						newScale
					);
				}else{
					if($scope.actualObject.geometry.type == "BooledGeometry" || $scope.actualObject.geometry.type == "HammeredGeometry" || $scope.actualObject.geometry.type == "ImportedGeometry"){
						$scope.twistBendTape();
						$scope.actualObject.rotation.copy(newRotation);
					}
				}
				//}
				
				if($scope.meshProperties.hasOwnProperty("textParams")){
					var recipeEdit = oldValue.textParams && ScholastiCADTextReconstruction.fields.concat(['fontName','fontWeight','fontStyle']).some(function(key){
						return newValue.textParams[key] !== oldValue.textParams[key];
					});
					applyTextGeometry($scope.actualObject, $scope.meshProperties.textParams, newRotation, newScale, recipeEdit);
				}


				$scope.$parent.render();

				
				
				if(drawingSettings && drawingSettings.family === "lathe"){
					$scope.meshProperties.latheSourceEditable = $scope.$parent.matchesLatheSource($scope.actualObject);
				}
				$rootScope.$broadcast("meshPropertiesUpdated",{mesh:$scope.actualObject.name});
				$rootScope.$broadcast("$$rebind::"+"meshPropertiesBurp");
				} finally {
					if(drawingSettings) drawingSettings.form = drawingFormValues($scope.meshProperties);
					$scope.meshPropertiesBusyReleaseTimeout = $timeout(function(){
						$scope.meshPropertiesBusy = false;
						$scope.meshPropertiesBusyReleaseTimeout = null;
					}, 250, false);
				}
			}

		}		
		
	},true);
});

// Coordinates go down to a tenth of a micron. Below that there is only the binary dust of the geometry.
function roundCoordinate(value){
	return Math.round(value * 1e4) / 1e4;
}

// A position field shows the rounded coordinate, while its model keeps the exact pose of the solid.
sugarcadApp.directive('positionValue', function() {
	return {require: 'ngModel', link: function(scope, element, attrs, ngModel) {
		ngModel.$formatters.push(function(value) {
			var number = parseFloat(value);
			return isNaN(number) ? value : roundCoordinate(number);
		});
	}};
});

// Mount only for saved height fields. Keep the samples outside Angular's digest.
sugarcadApp.directive('depthReliefSettings', function($timeout) {
    return {scope:true,link(scope) {
        let session;
        function active(s) {
            return !scope.$$destroyed && s === session && s.object === scope.actualObject &&
                s.geometry === s.object.geometry && s.recipe === s.object.userData.depthRelief &&
                scope.sceneObjects.includes(s.object);
        }
        scope.$watch(()=>scope.actualObject?.geometry,geometry=>{
            const object = scope.actualObject;
            const recipe = object?.userData?.depthRelief;
            const linked = session?.object === object ? scope.depthDraft?.linked : true;
            session = null;
            scope.depthDraft = null;
            if (!recipe || geometry?.type !== 'ImportedGeometry' || object.replicaMaster || object.isReplica) return;
            const s = session = {object,geometry,recipe,linked};
            const draft = scope.depthDraft = {busy:true};
            import(versionedUrl('./helpers/srelief-cad.mjs')).then(api=>{
                if (!active(s)) return;
                s.api = api;
                s.grids = api.readConstruction(recipe);
                if (!api.matchesConstruction(THREE,object,recipe,s.grids.current)) throw new Error('mismatch');
                scope.$evalAsync(()=>{ if (active(s)) scope.resetDepthDraft(); });
            }).catch(()=>scope.$evalAsync(()=>{
                if (active(s)) {
                    draft.busy = false;
                    draft.error = 'relief.rebuildMismatch';
                }
            }));
        });

        scope.resetDepthDraft = function(){
            const {recipe,grids} = session;
            const {width,depth,base,relief} = recipe;
            scope.depthDraft = {
                ready:true,width,depth,base,linked:session.linked ?? true,ratio:width/depth,
                light:grids.current === grids.reduced, canReduce:!!grids.reduced,
                amplitude:relief*grids.current.peak, relief,
                maxBase:Math.max(base,30), maxAmplitude:Math.max(relief,60)
            };
            scope.depthChanged();
        };

        scope.depthChanged = function(field){
            const d = scope.depthDraft;
            const {recipe,grids} = session;
            const grid = d.light ? grids.reduced : grids.full;
            if (field === 'link') d.ratio = d.width/d.depth;
            if (d.linked && field === 'width') d.depth = d.width/d.ratio;
            if (d.linked && field === 'depth') d.width = d.depth*d.ratio;
            if (field === 'light') d.amplitude = grid.peak*d.relief;
            if (field === 'amplitude' && grid.peak) d.relief = d.amplitude/grid.peak;
            d.total = (d.base+d.amplitude).toLocaleString(ScholastiCADI18n.getLocale(),
                {minimumFractionDigits:2,maximumFractionDigits:2});
            d.hasPeak = grid.peak > 0;
            d.columns = grid.w;
            d.rows = grid.h;
            d.error = '';
            // A linked dimension may legitimately exceed the corresponding workplane side.
            d.maxWidth = Math.max(recipe.width,scope.gridSize.w,d.width);
            d.maxDepth = Math.max(recipe.depth,scope.gridSize.h,d.depth);
            d.changed = grid !== grids.current || ['width','depth','base','relief'].some(key=>d[key] !== recipe[key]);
            d.valid = [d.width,d.depth,d.base,d.relief].every(n=>Number.isFinite(n) && n>=1e-6 && n<=1e7) &&
                d.width <= 2000 && d.depth <= Math.max(2000,recipe.depth);
            if (!d.valid) d.error = 'srelief.bounds';
        };

        scope.depthWidthChanged = () => scope.depthChanged('width');
        scope.depthLengthChanged = () => scope.depthChanged('depth');
        scope.depthAmplitudeChanged = () => scope.depthChanged('amplitude');

        scope.applyDepthDraft = function(){
            const s = session, d = scope.depthDraft;
            if (!s || !active(s) || d.busy || !d.changed || !d.valid) return;
            const {api,object,recipe,grids} = s;
            const grid = d.light ? grids.reduced : grids.full;
            if (grid !== grids.current && grid === grids.full &&
                !confirm(ScholastiCADI18n.t('import.complexShapeConfirm',{faces:grid.faces}))) return;
            d.busy = true;
            const next = {...recipe,width:d.width,depth:d.depth,base:d.base,relief:d.relief,
                grid:{columns:grid.w,rows:grid.h}};
            $timeout(function(){
                if (!active(s)) return;
                d.busy = false;
                let geometry;
                try {
                    if (!api.matchesConstruction(THREE,object,recipe,grids.current)) {
                        d.error = 'relief.rebuildMismatch';
                        return;
                    }
                    if (typeof ScholastiCADGeometryAuthority !== 'undefined')
                        ScholastiCADGeometryAuthority.assertLegacyMutation(object,'Depth relief settings');
                    geometry = api.rebuildGeometry(THREE,next,grid,object.transformations);
                    scope.applyDepthConstruction(object,geometry,next);
                } catch (error) {
                    if (geometry && object.geometry !== geometry) geometry.dispose();
                    console.error('Depth relief settings', error);
                    d.error = 'relief.rebuildKept';
                    return;
                }
                scope.render();
            }, 30);
        };
    }};
});
