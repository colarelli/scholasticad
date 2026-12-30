/**   Software di modellazione 3D ScholastiCAD
 *
 *    Split tool controller.
**/

sugarcadApp.controller('splitController', function($scope, $rootScope, $timeout){
	var currentStatus = { key: "split.status.preparingPreview" };

	function translate(key, params){
		return ScholastiCADI18n.t(key, params);
	}

	function setStatus(key, params){
		currentStatus = { key: key, params: params };
		$scope.statusMessage = translate(key, params);
	}

	function refreshLocalizedPresentation(){
		$scope.rotationAxes = [
			{ key: "x", label: translate("split.rotation.axisX") },
			{ key: "y", label: translate("split.rotation.axisY") },
			{ key: "z", label: translate("split.rotation.axisZ") }
		];
		setStatus(currentStatus.key, currentStatus.params);
	}

	$scope.previewSourceObjectName = null;
	$scope.selectedObject = null;
	$scope.sourceObjectName = null;
	$scope.sceneReferenceObjects = [];
	$scope.sceneReferenceHold = false;
	$scope.statusMessage = translate(currentStatus.key);
	$scope.splitType = "plane";
	$scope.splitDropdownOpen = false;
	$scope.keepMode = "both";
	$scope.rotationAxes = [];
	$scope.planeOffset = { value: 0 };
	$scope.planeRotation = { x: -90, y: 0, z: 0 };
	$scope.gridSize = { w: 250, h: 200 };
	$scope.gridStep = 1;
	$scope.backgroundVisible = true;
	$scope.objectVisible = true;
	$scope.previewBusy = false;
	$scope.previewValid = false;
	$scope.previewPartA = null;
	$scope.previewPartB = null;
	$scope.previewGeometryCache = null;
	$scope.planeHelper = null;
	$scope.horizontalImagePlane = null;
	$scope.verticalImagePlane = null;
	$scope.homeCameraPosition = new THREE.Vector3(0, 200, 400);
	$scope.homeTarget = new THREE.Vector3(0, 0, 0);

	var sceneReferencePreview = null;
	var previewTimer = null;
	var previewToken = 0;
	var previewRunning = false;
	var previewQueued = false;
	var previewQueuedSignature = null;
	var previewRunningSignature = null;
	var previewAppliedSignature = null;
	var splitDropdownClickHandler = null;
	var planeAnchorCenter = new THREE.Vector3(0, 0, 0);
	var planeDragState = null;
	var planeDragHandlersBound = false;
	var planeRaycaster = new THREE.Raycaster();
	var planeTransformerSyncing = false;
	var planeInteractionActive = false;
	var unregisterLocaleChange = ScholastiCADI18n.onLocaleChanged(function(){
		$scope.$evalAsync(refreshLocalizedPresentation);
	});
	refreshLocalizedPresentation();

	function disposeMaterial(material){
		if(!material){ return; }
		if(Array.isArray(material)){
			for(var i = 0; i < material.length; i++){ if(material[i] && material[i].dispose){ material[i].dispose(); } }
			return;
		}
		if(material.dispose){ material.dispose(); }
	}

	function disposeGeometry(geometry){ if(geometry && geometry.dispose){ geometry.dispose(); } }

	function disposeObject(object){
		if(!object){ return; }
		object.traverse(function(node){
			if(node.geometry){ disposeGeometry(node.geometry); }
			if(node.material){ disposeMaterial(node.material); }
		});
	}

	function cloneRawTransform(rawTransform){
		return {
			rotation: rawTransform && rawTransform.rotation ? rawTransform.rotation.clone() : new THREE.Euler(0,0,0,"XYZ"),
			scale: rawTransform && rawTransform.scale ? rawTransform.scale.clone() : new THREE.Vector3(1,1,1),
			translation: rawTransform && rawTransform.translation ? rawTransform.translation.clone() : new THREE.Vector3(0,0,0)
		};
	}

	function cloneGeometry(geometry){
		if(!geometry){ return null; }
		// The type stays with the copy: the engine prepares texts and rulers in their own way.
		if($scope.$parent && $scope.$parent.cloneGeometry){ return $scope.$parent.cloneGeometry(geometry); }
		return geometry.clone ? geometry.clone() : null;
	}

	function cloneMaterialSet(material){
		if(!material){ return material; }
		if(Array.isArray(material)){
			var cloned = [];
			for(var i = 0; i < material.length; i++){ cloned.push(material[i] && material[i].clone ? material[i].clone() : material[i]); }
			return cloned;
		}
		return material.clone ? material.clone() : material;
	}

	function applyFlatFaceNormals(geometry){
		if(!geometry || !geometry.faces){ return geometry; }
		if(geometry.computeFaceNormals){ geometry.computeFaceNormals(); }
		for(var i = 0; i < geometry.faces.length; i++){
			var face = geometry.faces[i];
			if(!face || !face.normal){ continue; }
			face.vertexNormals = [
				face.normal.clone(),
				face.normal.clone(),
				face.normal.clone()
			];
		}
		return geometry;
	}

	function normalizePreviewGeometry(geometry){
		if(!geometry){ return geometry; }
		applyFlatFaceNormals(geometry);
		if(geometry.computeBoundingBox){ geometry.computeBoundingBox(); }
		if(geometry.computeBoundingSphere){ geometry.computeBoundingSphere(); }
		return geometry;
	}

	function normalizePreviewMaterialSet(material){
		var materials = Array.isArray(material) ? material : [material];
		for(var i = 0; i < materials.length; i++){
			var current = materials[i];
			if(!current){ continue; }
			current.vertexColors = THREE.FaceColors;
			current.transparent = false;
			current.opacity = 1;
			current.visible = true;
			if(current.emissive && typeof current.emissive.setHex === "function"){ current.emissive.setHex(0x000000); }
			if(current.specular && typeof current.specular.setHex === "function"){ current.specular.setHex(0x000000); }
			if(typeof current.shininess === "number"){ current.shininess = 0; }
			if(current.type === "MeshLambertMaterial" || current.type === "MeshPhongMaterial"){
				current.flatShading = true;
				current.side = THREE.FrontSide;
			}
			current.needsUpdate = true;
		}
		return material;
	}

	function selectedObjectBox(){
		return $scope.selectedObject ? new THREE.Box3().setFromObject($scope.selectedObject) : null;
	}

	function objectCenter(object){
		if(!object){ return new THREE.Vector3(0, 0, 0); }
		object.updateMatrixWorld(true);
		var bbox = new THREE.Box3().setFromObject(object);
		return bbox.getCenter(new THREE.Vector3());
	}

	function planeQuaternionFromRotation(){
		return new THREE.Quaternion().setFromEuler(new THREE.Euler(
			THREE.Math.degToRad(parseFloat($scope.planeRotation.x) || 0),
			THREE.Math.degToRad(parseFloat($scope.planeRotation.y) || 0),
			THREE.Math.degToRad(parseFloat($scope.planeRotation.z) || 0),
			"XYZ"
		));
	}

	function currentPlaneAnchorCenter(){
		planeAnchorCenter.copy(objectCenter($scope.selectedObject));
		return planeAnchorCenter.clone();
	}

	function roundToPrecision(value, precision){
		var factor = Math.pow(10, precision || 0);
		return Math.round(value * factor) / factor;
	}

	function sanitizePlaneOffsetValue(value, limit){
		var parsed = parseFloat(value);
		var safeLimit = isFinite(limit) ? Math.max(limit, 0.001) : 0.001;
		if(!isFinite(parsed)){ parsed = 0; }
		parsed = Math.max(-safeLimit, Math.min(safeLimit, parsed));
		return roundToPrecision(parsed, 3);
	}

	function currentPlanePreviewSignature(){
		return [
			$scope.splitType || "plane",
			sanitizePlaneOffsetValue($scope.planeOffset && $scope.planeOffset.value, $scope.getPositionLimit()),
			roundToPrecision(parseFloat($scope.planeRotation && $scope.planeRotation.x) || 0, 3),
			roundToPrecision(parseFloat($scope.planeRotation && $scope.planeRotation.y) || 0, 3),
			roundToPrecision(parseFloat($scope.planeRotation && $scope.planeRotation.z) || 0, 3)
		].join("|");
	}

	function applyScopeChanges(fn){
		if(typeof fn !== "function"){ return; }
		if(!$scope || typeof $scope.$evalAsync !== "function"){
			fn();
			return;
		}
		$scope.$evalAsync(fn);
	}

	function hasUsablePreviewGeometry(){
		if(!$scope.previewGeometryCache){ return false; }
		if($scope.keepMode === "a"){ return faceCount($scope.previewGeometryCache.partA) > 0; }
		if($scope.keepMode === "b"){ return faceCount($scope.previewGeometryCache.partB) > 0; }
		return faceCount($scope.previewGeometryCache.partA) > 0 && faceCount($scope.previewGeometryCache.partB) > 0;
	}

	function hasCurrentAppliedPreview(){
		return !!($scope.previewValid && previewAppliedSignature && currentPlanePreviewSignature() === previewAppliedSignature);
	}

	function settlePreviewStateIfCurrent(signature){
		if(signature !== currentPlanePreviewSignature()){ return false; }
		if(previewRunning || previewTimer){ return false; }
		previewQueued = false;
		previewQueuedSignature = null;
		$scope.previewBusy = false;
		if($scope.previewValid){
			setStatus("split.status.previewReady");
		}
		applyScopeChanges(function(){});
		return true;
	}

	function applyPlaneHelperTransform(){
		if(!$scope.planeHelper){ return; }
		var anchorCenter = currentPlaneAnchorCenter();
		var quaternion = planeQuaternionFromRotation();
		var offset = sanitizePlaneOffsetValue($scope.planeOffset.value, $scope.getPositionLimit());
		$scope.planeOffset.value = offset;
		var normal = new THREE.Vector3(0, 0, 1).applyQuaternion(quaternion).normalize();
		$scope.planeHelper.quaternion.copy(quaternion);
		$scope.planeHelper.position.copy(anchorCenter.add(normal.multiplyScalar(offset)));
	}

	function syncPlaneRotationFromHelper(){
		if(!$scope.planeHelper){ return; }
		planeTransformerSyncing = true;
		$scope.planeRotation.x = roundToPrecision(THREE.Math.radToDeg($scope.planeHelper.rotation.x), 3);
		$scope.planeRotation.y = roundToPrecision(THREE.Math.radToDeg($scope.planeHelper.rotation.y), 3);
		$scope.planeRotation.z = roundToPrecision(THREE.Math.radToDeg($scope.planeHelper.rotation.z), 3);
		planeTransformerSyncing = false;
	}

	function previewDomElement(){
		return $scope.renderer && $scope.renderer.domElement ? $scope.renderer.domElement : null;
	}

	function getPreviewPointer(event){
		var dom = previewDomElement();
		if(!dom){ return null; }
		var rect = dom.getBoundingClientRect();
		return {
			rect: rect,
			x: event.clientX - rect.left,
			y: event.clientY - rect.top
		};
	}

	function pointerToNdc(event){
		var pointer = getPreviewPointer(event);
		if(!pointer || !pointer.rect.width || !pointer.rect.height){ return null; }
		return new THREE.Vector2(
			(pointer.x / pointer.rect.width) * 2 - 1,
			-(pointer.y / pointer.rect.height) * 2 + 1
		);
	}

	function projectWorldToPreview(point, rect){
		var projected = point.clone().project($scope.camera);
		return new THREE.Vector2(
			(projected.x + 1) * 0.5 * rect.width,
			(-projected.y + 1) * 0.5 * rect.height
		);
	}

	function intersectPlaneHelper(event){
		var dom = previewDomElement();
		var ndc;
		if(!dom || !$scope.camera || !$scope.planeHelper){ return null; }
		ndc = pointerToNdc(event);
		if(!ndc){ return null; }
		planeRaycaster.setFromCamera(ndc, $scope.camera);
		var hits = planeRaycaster.intersectObject($scope.planeHelper, true);
		return hits && hits.length ? hits[0] : null;
	}

	function intersectPlaneTransformer(event){
		var dom = previewDomElement();
		var ndc, gizmos, mode, activeGizmo, pickers, hits;
		if(!dom || !$scope.camera || !$scope.planeTransformer || typeof $scope.planeTransformer.getGizmos !== "function" || typeof $scope.planeTransformer.getMode !== "function"){
			return null;
		}
		ndc = pointerToNdc(event);
		if(!ndc){ return null; }
		gizmos = $scope.planeTransformer.getGizmos();
		mode = $scope.planeTransformer.getMode();
		activeGizmo = gizmos && mode ? gizmos[mode] : null;
		pickers = activeGizmo && activeGizmo.pickers ? activeGizmo.pickers.children : null;
		if(!pickers || !pickers.length){ return null; }
		planeRaycaster.setFromCamera(ndc, $scope.camera);
		hits = planeRaycaster.intersectObjects(pickers, true);
		return hits && hits.length ? hits[0] : null;
	}

	function setPlaneCursor(state){
		var dom = previewDomElement();
		if(!dom){ return; }
		if(state === "dragging"){
			dom.style.cursor = "grabbing";
			return;
		}
		if(state === "hover"){
			dom.style.cursor = "grab";
			return;
		}
		dom.style.cursor = "";
	}

	function beginPlaneDrag(event){
		if(intersectPlaneTransformer(event)){ return false; }
		var hit = intersectPlaneHelper(event);
		if(!hit || !$scope.planeHelper || !$scope.camera){ return false; }
		var pointer = getPreviewPointer(event);
		var rect = pointer ? pointer.rect : null;
		if(!rect){ return false; }
		var planeCenter = $scope.planeHelper.position.clone();
		var planeNormal = new THREE.Vector3(0, 0, 1).applyQuaternion($scope.planeHelper.quaternion.clone()).normalize();
		var sampleDistance = Math.max($scope.getPositionLimit() * 0.25, 10);
		var screenStart = projectWorldToPreview(planeCenter, rect);
		var screenEnd = projectWorldToPreview(planeCenter.clone().add(planeNormal.clone().multiplyScalar(sampleDistance)), rect);
		var screenVector = screenEnd.clone().sub(screenStart);
		var screenLength = screenVector.length();
		if(screenLength < 4){ return false; }
		var pixelsPerUnit = screenLength / sampleDistance;
		if(!isFinite(pixelsPerUnit) || pixelsPerUnit <= 0){ return false; }
		planeDragState = {
			startMouse: new THREE.Vector2(event.clientX, event.clientY),
			startOffset: sanitizePlaneOffsetValue($scope.planeOffset.value, $scope.getPositionLimit()),
			screenDirection: screenVector.normalize(),
			pixelsPerUnit: pixelsPerUnit
		};
		planeInteractionActive = true;
		if($scope.controls){ $scope.controls.enabled = false; }
		setPlaneCursor("dragging");
		event.preventDefault();
		event.stopPropagation();
		return true;
	}

	function updatePlaneDrag(event){
		if(!planeDragState){ return; }
		var delta = new THREE.Vector2(
			event.clientX - planeDragState.startMouse.x,
			event.clientY - planeDragState.startMouse.y
		);
		var projectedPixels = delta.dot(planeDragState.screenDirection);
		var nextOffset = planeDragState.startOffset + (projectedPixels / planeDragState.pixelsPerUnit);
		var limit = $scope.getPositionLimit();
		nextOffset = sanitizePlaneOffsetValue(nextOffset, limit);
		if(Math.abs(nextOffset - $scope.planeOffset.value) < 0.0001){ return; }
		$scope.$evalAsync(function(){
			$scope.planeOffset.value = nextOffset;
			$scope.updatePlane();
		});
	}

	function endPlaneDrag(skipPreview){
		if(!planeDragState){ return; }
		planeDragState = null;
		planeInteractionActive = false;
		if($scope.controls){ $scope.controls.enabled = true; }
		setPlaneCursor("idle");
		if(!skipPreview && $scope.splitType === "plane"){
			schedulePreview(true);
		}
	}

	function handlePlaneHover(event){
		if(planeDragState){ return; }
		if(intersectPlaneTransformer(event)){
			setPlaneCursor("idle");
			return;
		}
		setPlaneCursor(intersectPlaneHelper(event) ? "hover" : "idle");
	}

	function bindPlaneDragHandlers(){
		var dom = previewDomElement();
		if(!dom || planeDragHandlersBound){ return; }
		dom.addEventListener('mousedown', $scope.onPlaneMouseDown, true);
		dom.addEventListener('mousemove', $scope.onPlaneMouseMove, true);
		dom.addEventListener('mouseleave', $scope.onPlaneMouseLeave, true);
		window.addEventListener('mousemove', $scope.onPlaneWindowMove, true);
		window.addEventListener('mouseup', $scope.onPlaneMouseUp, true);
		planeDragHandlersBound = true;
	}

	function unbindPlaneDragHandlers(){
		var dom = previewDomElement();
		if(!planeDragHandlersBound){ return; }
		if(dom){
			dom.removeEventListener('mousedown', $scope.onPlaneMouseDown, true);
			dom.removeEventListener('mousemove', $scope.onPlaneMouseMove, true);
			dom.removeEventListener('mouseleave', $scope.onPlaneMouseLeave, true);
			dom.style.cursor = "";
		}
		window.removeEventListener('mousemove', $scope.onPlaneWindowMove, true);
		window.removeEventListener('mouseup', $scope.onPlaneMouseUp, true);
		planeDragHandlersBound = false;
		planeDragState = null;
	}

	function baseColor(){
		if($scope.selectedObject && $scope.selectedObject.originalHex){ return $scope.selectedObject.originalHex.clone(); }
		var source = $scope.$parent && $scope.sourceObjectName ? $scope.$parent.scene.getObjectByName($scope.sourceObjectName, true) : null;
		return source && source.originalHex ? source.originalHex.clone() : new THREE.Color(0x999999);
	}

	$scope.getSplitTypeLabel = function(){
		if($scope.splitType === "plane"){ return translate("split.mode.plane"); }
		if($scope.splitType === "solid"){ return translate("split.mode.solid"); }
		if($scope.splitType === "recompose"){ return translate("split.mode.recompose"); }
		return translate("split.mode.plane");
	};

	function createPreviewMaterial(opacity){
		return new THREE.MeshLambertMaterial({
			color: baseColor(),
			flatShading: true,
			side: THREE.FrontSide,
			transparent: opacity < 1,
			opacity: opacity,
			depthWrite: opacity >= 1
		});
	}

	function removeSceneReferenceObjects(){
		if(sceneReferencePreview && sceneReferencePreview.hide){ sceneReferencePreview.hide(); }
		$scope.sceneReferenceObjects = [];
		$scope.sceneReferenceHold = false;
	}

	function getSceneReferencePreview() {
		if(sceneReferencePreview){ return sceneReferencePreview; }
		if(typeof SceneReferencePreview !== "function"){ return null; }
		sceneReferencePreview = new SceneReferencePreview({
			materialTag: "splitSceneReference",
			nameSuffix: "_split_scene_ref",
			getScene: function() { return $scope.scene; },
			getSceneObjects: function() { return ($scope.$parent && $scope.$parent.sceneObjects) ? $scope.$parent.sceneObjects : []; },
			getSourceName: function() { return $scope.previewSourceObjectName; },
			isModifier: function(sceneObj) { return !!($scope.$parent && $scope.$parent.isModifier && $scope.$parent.isModifier(sceneObj)); },
			render: function() { $scope.render(); }
		});
		return sceneReferencePreview;
	}

	function removePreviewParts(){
		if($scope.previewPartA){ if($scope.scene){ $scope.scene.remove($scope.previewPartA); } disposeObject($scope.previewPartA); $scope.previewPartA = null; }
		if($scope.previewPartB){ if($scope.scene){ $scope.scene.remove($scope.previewPartB); } disposeObject($scope.previewPartB); $scope.previewPartB = null; }
	}

	function disposePreviewCache(){
		if(!$scope.previewGeometryCache){ return; }
		if($scope.previewGeometryCache.partA){ disposeGeometry($scope.previewGeometryCache.partA); }
		if($scope.previewGeometryCache.partB){ disposeGeometry($scope.previewGeometryCache.partB); }
		$scope.previewGeometryCache = null;
	}

	function setMeshOpacity(mesh, opacity){
		if(!mesh || !mesh.material){ return; }
		mesh.material.transparent = opacity < 1;
		mesh.material.opacity = opacity;
		mesh.material.depthWrite = opacity >= 1;
		mesh.material.needsUpdate = true;
	}

	function updatePreviewVisibility(){
		var hasPreview = !!($scope.previewValid && $scope.previewPartA && $scope.previewPartB);
		if($scope.selectedObject){ $scope.selectedObject.visible = $scope.objectVisible && !hasPreview; }
		if($scope.previewPartA){ $scope.previewPartA.visible = $scope.objectVisible && hasPreview && ($scope.keepMode === "both" || $scope.keepMode === "a"); setMeshOpacity($scope.previewPartA, 1); }
		if($scope.previewPartB){ $scope.previewPartB.visible = $scope.objectVisible && hasPreview && ($scope.keepMode === "both" || $scope.keepMode === "b"); setMeshOpacity($scope.previewPartB, $scope.keepMode === "both" ? 0.35 : 1); }
		$scope.render();
	}

	function updateHomeView(){
		var bbox = selectedObjectBox();
		var size, center, radius, distance;
		if(!bbox){ return; }
		size = bbox.getSize(new THREE.Vector3());
		center = bbox.getCenter(new THREE.Vector3());
		radius = Math.max(size.length() * 0.5, 15);
		distance = Math.max(radius * 1.55, 45);
		$scope.homeTarget = center.clone();
		$scope.homeCameraPosition = new THREE.Vector3(
			center.x + distance * 0.92,
			center.y + distance * 0.42,
			center.z + distance * 0.92
		);
	}

	function ensureGeometry(geometry){
		if(!geometry){ return null; }
		return THREE.BooleanGeometryUtils && THREE.BooleanGeometryUtils.ensureGeometry ? (THREE.BooleanGeometryUtils.ensureGeometry(geometry) || geometry) : geometry;
	}

	// The engine returns closed parts. Welding them and dropping their flat faces opened some of them.
	function finishPart(geometry){
		var utils = THREE.BooleanGeometryUtils;
		var part = ensureGeometry(geometry);
		utils.splitFlatFaces(part);
		if(!utils.validateBooleanResultGeometry(part).ok || !utils.inspectBoundaryIncidence(part).ok){
			var error = new Error("BOOLEAN_RESULT_INVALID");
			error.code = error.message;
			throw error;
		}
		part.computeFaceNormals();
		part.computeVertexNormals();
		part.computeBoundingBox();
		return part;
	}

	function faceCount(geometry){
		if(!geometry){ return 0; }
		if(geometry.faces){ return geometry.faces.length; }
		if(geometry.index && geometry.index.count){ return Math.floor(geometry.index.count / 3); }
		if(geometry.attributes && geometry.attributes.position && geometry.attributes.position.count){ return Math.floor(geometry.attributes.position.count / 3); }
		return 0;
	}

	function cancelPendingPreview(abortRunning){
		previewToken++;
		if(previewTimer){ $timeout.cancel(previewTimer); previewTimer = null; }
		if(abortRunning && previewRunning && $scope.$parent && $scope.$parent.booleanEngine && typeof $scope.$parent.booleanEngine.abort === "function"){
			try{
				$scope.$parent.booleanEngine.abort();
			}catch(abortError){
				// noop
			}
		}
	}

	function localPlaneDefinition(){
		if(!$scope.selectedObject || !$scope.planeHelper){ return null; }
		var worldPoint = $scope.planeHelper.localToWorld(new THREE.Vector3(0,0,0));
		var worldNormal = new THREE.Vector3(0,0,1).applyQuaternion($scope.planeHelper.getWorldQuaternion(new THREE.Quaternion())).normalize();
		var localPoint = $scope.selectedObject.worldToLocal(worldPoint.clone());
		var localNormalPoint = $scope.selectedObject.worldToLocal(worldPoint.clone().add(worldNormal.clone().multiplyScalar(10)));
		var localNormal = localNormalPoint.sub(localPoint).normalize();
		if(!isFinite(localNormal.x) || !isFinite(localNormal.y) || !isFinite(localNormal.z) || localNormal.lengthSq() <= 0){ return null; }
		return {
			point: localPoint,
			normal: localNormal,
			quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1), localNormal.clone()),
			position: { x: worldPoint.x, y: worldPoint.y, z: worldPoint.z },
			offset: sanitizePlaneOffsetValue($scope.planeOffset.value, $scope.getPositionLimit()),
			anchorCenter: currentPlaneAnchorCenter(),
			rotation: { x: parseFloat($scope.planeRotation.x) || 0, y: parseFloat($scope.planeRotation.y) || 0, z: parseFloat($scope.planeRotation.z) || 0 }
		};
	}

	// The engine rounds in proportion to the size of what it receives, so the first cutters are just larger than the solid.
	// It can still refuse a cut that grazes a face or a tiny detail. It often accepts the same cut a thousandth of a
	// millimetre away, or made with larger cutters. The widest are the least precise and come last. They were the only
	// ones up to 2.7.0: what they cut then is still cut.
	var CUT_ATTEMPTS = [
		{ shift: 0, scale: 1 }, { shift: 0.001, scale: 1 }, { shift: -0.001, scale: 1 },
		{ shift: 0, scale: 4 }, { shift: 0, wide: true }
	];

	function cutterMeshes(plane, attempt){
		var vertices = ensureGeometry($scope.selectedObject.geometry).vertices;
		var bounds = new THREE.Box3(), size = new THREE.Vector3();
		if(attempt.wide){
			bounds.setFromPoints(vertices).getSize(size);
			var side = Math.max(size.x, size.y, size.z, 50) * 8;
			bounds.max.set(side / 2, side / 2, Math.max(size.length(), 50) * 8);
			bounds.min.copy(bounds.max).negate();
		}else{
			// The solid as the plane sees it, with some margin.
			var toPlane = plane.quaternion.clone().conjugate();
			bounds.setFromPoints(vertices.map(function(vertex){ return vertex.clone().sub(plane.point).applyQuaternion(toPlane); }));
			var margin = bounds.getSize(size).length() * 0.05;
			bounds.expandByScalar(margin);
			// Beyond the solid there is still a cutter, and it finds nothing.
			bounds.max.z = Math.max(bounds.max.z, margin);
			bounds.min.z = Math.min(bounds.min.z, -margin);
			bounds.max.multiplyScalar(attempt.scale);
			bounds.min.multiplyScalar(attempt.scale);
		}
		function cutter(from, to){
			var geometry = new THREE.BoxGeometry(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y, to - from);
			geometry.translate((bounds.min.x + bounds.max.x) / 2, (bounds.min.y + bounds.max.y) / 2, (from + to) / 2);
			var mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffffff }));
			mesh.position.copy(plane.point).addScaledVector(plane.normal, attempt.shift);
			mesh.quaternion.copy(plane.quaternion);
			return mesh;
		}
		return { a: cutter(0, bounds.max.z), b: cutter(bounds.min.z, 0) };
	}

	function cutParts(sourceMesh, plane, token, attempt){
		var last = CUT_ATTEMPTS.length - 1;
		var cutters = cutterMeshes(plane, CUT_ATTEMPTS[attempt]);
		function cut(cutter){
			return $scope.$parent.runBooleanPair("intersect", sourceMesh, cutter, { autoRepair: true, inspectInput: attempt === 0 }).then(function(result){
				if(token !== previewToken){
					var staleError = new Error("SPLIT_PREVIEW_STALE");
					staleError.code = "SPLIT_PREVIEW_STALE";
					throw staleError;
				}
				return finishPart(result.geometry);
			});
		}
		return cut(cutters.a).then(function(partA){
			return cut(cutters.b).then(function(partB){ return { a: partA, b: partB }; });
		}).catch(function(error){
			// The check found a defect, or faces too close to tell. Any other error would only come back.
			var details = error.details || {};
			var refused = error.code === "BOOLEAN_RESULT_INVALID" || details.ambiguousPairs > 0;
			if(token !== previewToken || !refused || attempt === last){ throw error; }
			// Cutters of another size do not help a solid that crosses itself. Only the widest are worth a try.
			var crossed = details.inputOutcome === "DEFINITE_INVALID";
			sourceMesh.userData.crossed = sourceMesh.userData.crossed || crossed;
			return cutParts(sourceMesh, plane, token, crossed ? last : attempt + 1);
		});
	}

	// With the plane on an outer face, rounding or a shifted attempt can leave a film that nobody sees.
	function isPiece(part, normal){
		var low = Infinity, high = -Infinity;
		part.vertices.forEach(function(vertex){
			var height = vertex.dot(normal);
			low = Math.min(low, height);
			high = Math.max(high, height);
		});
		return high - low > 0.01;
	}

	function previewMeshFromGeometry(geometry){
		var booled = new THREE.BooledGeometry("split");
		booled.importFromGeometry(geometry);
		applyFlatFaceNormals(booled);
		if(booled.computeBoundingBox){ booled.computeBoundingBox(); }
		var mesh = new THREE.Mesh(booled, createPreviewMaterial(1));
		mesh.position.copy($scope.selectedObject.position.clone());
		mesh.rotation.copy($scope.selectedObject.rotation.clone());
		mesh.scale.copy($scope.selectedObject.scale.clone());
		mesh.castShadow = true;
		mesh.receiveShadow = false;
		return mesh;
	}

	function applyPreviewResult(result){
		previewAppliedSignature = currentPlanePreviewSignature();
		removePreviewParts();
		disposePreviewCache();
		if(!result || !result.valid){
			if(result && result.partA){ disposeGeometry(result.partA); }
			if(result && result.partB){ disposeGeometry(result.partB); }
			$scope.previewValid = false;
			setStatus(result && result.statusKey === "noIntersectionGuidance" ? "split.status.noIntersectionGuidance" : "split.status.noIntersection");
			updatePreviewVisibility();
			return;
		}
		$scope.previewGeometryCache = { partA: result.partA.clone(), partB: result.partB.clone(), plane: result.plane };
		$scope.previewPartA = previewMeshFromGeometry($scope.previewGeometryCache.partA.clone());
		$scope.previewPartB = previewMeshFromGeometry($scope.previewGeometryCache.partB.clone());
		$scope.scene.add($scope.previewPartA);
		$scope.scene.add($scope.previewPartB);
		$scope.previewValid = true;
		setStatus("split.status.previewReady");
		updatePreviewVisibility();
	}

	function runPreview(token){
		if(!$scope.$parent || !$scope.$parent.runBooleanPair || !$scope.selectedObject){
			previewRunningSignature = null;
			applyScopeChanges(function(){
				$scope.previewBusy = false;
				$scope.previewValid = false;
				setStatus("split.status.backendUnavailable");
				updatePreviewVisibility();
			});
			return;
		}
		previewRunning = true;
		previewRunningSignature = currentPlanePreviewSignature();
		var plane = localPlaneDefinition();
		if(!plane){
			previewRunning = false;
			previewRunningSignature = null;
			applyScopeChanges(function(){
				$scope.previewBusy = false;
				$scope.previewValid = false;
				setStatus("split.status.invalidPlane");
				updatePreviewVisibility();
			});
			return;
		}
		var sourceMesh = new THREE.Mesh(cloneGeometry($scope.selectedObject.geometry), new THREE.MeshBasicMaterial({ color: 0xffffff }));
		// A union sinks some types a little into what they touch. A cut leaves them in place.
		sourceMesh.geometry.booleanEmbedZ = 0;
		sourceMesh.updateMatrix();
		cutParts(sourceMesh, plane, token, 0).then(function(parts){
			return {
				valid: isPiece(parts.a, plane.normal) && isPiece(parts.b, plane.normal),
				partA: parts.a,
				partB: parts.b,
				plane: { point: plane.point.clone(), normal: plane.normal.clone(), position: _.extend({}, plane.position), offset: plane.offset, anchorCenter: plane.anchorCenter ? plane.anchorCenter.clone() : null, rotation: _.extend({}, plane.rotation) },
				statusKey: "noIntersectionGuidance"
			};
		}).then(function(result){
			if(token !== previewToken){
				if(result.partA){ disposeGeometry(result.partA); }
				if(result.partB){ disposeGeometry(result.partB); }
				return;
			}
			applyScopeChanges(function(){
				$scope.previewBusy = false;
				applyPreviewResult(result);
			});
		}).catch(function(error){
			if(error && (error.code === "SPLIT_PREVIEW_STALE" || error.code === "MANIFOLD_ABORTED")){ return; }
			if(token !== previewToken){ return; }
			console.error("Errore durante anteprima split:", error);
			applyScopeChanges(function(){
				$scope.previewBusy = false;
				$scope.previewValid = false;
				// Another plane does not help a solid that was already open, or crosses itself.
				var broken = sourceMesh.userData.crossed || !THREE.BooleanGeometryUtils.inspectBoundaryIncidence(sourceMesh.geometry).ok;
				setStatus(broken ? "split.status.invalidObject" : "split.status.calculationFailure");
				removePreviewParts();
				disposePreviewCache();
				updatePreviewVisibility();
			});
		}).then(function(){
			previewRunning = false;
			previewRunningSignature = null;
			disposeObject(sourceMesh);
			applyScopeChanges(function(){
				if(previewQueued && !planeInteractionActive){
					var queuedSignature = previewQueuedSignature;
					previewQueued = false;
					previewQueuedSignature = null;
					if(queuedSignature !== previewAppliedSignature){
						schedulePreview(true);
					}else{
						settlePreviewStateIfCurrent(queuedSignature);
					}
				}
			});
		});
	}

	function schedulePreview(immediate){
		var signature;
		if(!$scope.selectedObject || $scope.splitType !== "plane"){ return; }
		signature = currentPlanePreviewSignature();
		if(signature === previewAppliedSignature && settlePreviewStateIfCurrent(signature)){
			return;
		}
		if(previewRunning && signature === previewRunningSignature){
			if(previewQueuedSignature === signature){
				previewQueued = false;
				previewQueuedSignature = null;
			}
			return;
		}
		cancelPendingPreview(previewRunning);
		if(planeInteractionActive && !immediate){
			previewQueued = true;
			previewQueuedSignature = signature;
			$scope.previewBusy = true;
			setStatus("split.status.calculatingPreview");
			applyScopeChanges(function(){});
			return;
		}
		if(previewRunning){
			previewQueued = true;
			previewQueuedSignature = signature;
			$scope.previewBusy = true;
			setStatus("split.status.calculatingPreview");
			applyScopeChanges(function(){});
			return;
		}
		previewQueued = false;
		previewQueuedSignature = null;
		$scope.previewBusy = true;
		setStatus("split.status.calculatingPreview");
		updatePreviewVisibility();
		applyScopeChanges(function(){});
		var token = previewToken;
		previewTimer = $timeout(function(){ previewTimer = null; runPreview(token); }, immediate ? 0 : 320, false);
	}

	function resultMeshFromGeometry(partGeometry, role, source, groupId){
		if(!partGeometry || !source){ return null; }
		source.updateMatrixWorld(true);
		var geometry = partGeometry.clone();
		var sourceMatrix = source.matrixWorld ? source.matrixWorld.clone() : new THREE.Matrix4().compose(source.position.clone(), source.quaternion.clone(), source.scale.clone());
		geometry.applyMatrix(sourceMatrix);
		if(geometry.computeBoundingBox){ geometry.computeBoundingBox(); }
		var center = geometry.boundingBox ? geometry.boundingBox.getCenter(new THREE.Vector3()) : new THREE.Vector3();
		var booled = new THREE.BooledGeometry("split"); booled.importFromGeometry(geometry); booled.center();
		if(booled.computeFaceNormals){ booled.computeFaceNormals(); } if(booled.computeVertexNormals){ booled.computeVertexNormals(); }
		var color = source.originalHex ? source.originalHex.clone() : new THREE.Color(0x999999);
		var mesh = new THREE.Mesh(booled, new THREE.MeshLambertMaterial({ color: color, flatShading: true, side: THREE.DoubleSide }));
		mesh.originalHex = color.clone(); mesh.hole = false; mesh.name = ""; mesh.castShadow = true; mesh.receiveShadow = false;
		mesh.position.copy(center);
		mesh.rotation.set(0, 0, 0);
		mesh.scale.set(1, 1, 1);
		mesh.rawTransform = {
			rotation: new THREE.Euler(0, 0, 0, "XYZ"),
			scale: new THREE.Vector3(1, 1, 1),
			translation: center.clone()
		};
		mesh._splitGroupId = groupId; mesh._splitRole = role; mesh._splitSourceName = source.name;
		if($scope.previewGeometryCache && $scope.previewGeometryCache.plane){
			mesh._splitPlane = {
				position: _.extend({}, $scope.previewGeometryCache.plane.position),
				offset: $scope.previewGeometryCache.plane.offset,
				rotation: _.extend({}, $scope.previewGeometryCache.plane.rotation),
				anchorCenter: $scope.previewGeometryCache.plane.anchorCenter ? $scope.previewGeometryCache.plane.anchorCenter.clone() : null,
				point: $scope.previewGeometryCache.plane.point.clone(),
				normal: $scope.previewGeometryCache.plane.normal.clone()
			};
		}
		return mesh;
	}

	function closePanel(selectOnReturn){
		$scope.splitDropdownOpen = false;
		cancelPendingPreview(true);
		previewRunning = false;
		previewQueued = false;
		previewQueuedSignature = null;
		previewRunningSignature = null;
		previewAppliedSignature = null;
		planeInteractionActive = false;
		endPlaneDrag(true);
		unbindPlaneDragHandlers();
		$scope.stopAnimation();
		removeSceneReferenceObjects();
		window.removeEventListener('resize', $scope.resizePreviewArea, false);
		removePreviewParts();
		disposePreviewCache();
		if($scope.planeTransformer){
			$scope.planeTransformer.detach();
			if(typeof $scope.planeTransformer.dispose === "function"){
				$scope.planeTransformer.dispose();
			}
		}
		if($scope.renderer){
			if($scope.renderer.domElement && $scope.renderer.domElement.parentNode){ $scope.renderer.domElement.parentNode.removeChild($scope.renderer.domElement); }
			$scope.renderer.dispose();
			$scope.renderer = null;
		}
		if($scope.scene){ while($scope.scene.children.length > 0){ var child = $scope.scene.children[0]; $scope.scene.remove(child); disposeObject(child); } $scope.scene = null; }
		$scope.camera = null; $scope.controls = null; $scope.grid = null; $scope.axishelper = null; $scope.selectedObject = null; $scope.planeHelper = null; $scope.planeTransformer = null;
		$scope.previewSourceObjectName = null; $scope.sourceObjectName = null; $scope.horizontalImagePlane = null; $scope.verticalImagePlane = null;
		$scope.planeOffset = { value: 0 }; $scope.planeRotation = { x: -90, y: 0, z: 0 }; $scope.keepMode = "both";
		$scope.objectVisible = true; $scope.previewBusy = false; $scope.previewValid = false; $scope.backgroundVisible = true; setStatus("split.status.preparingPreview");
		$rootScope.$broadcast("reactivateMain", { select: selectOnReturn !== false });
		$scope.$parent.showSplitPanelFlag = false;
		$("#split-panel").removeClass("animated2").addClass("animated2 fadeOutUp");
		$("#split-panel").on('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend', function(){
			$("#split-panel").removeClass("on animated2 fadeOutUp fadeInDown");
			$("#split-panel").off('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend');
		});
	}

	$scope.render = function() {
		if(!$scope.renderer || !$scope.scene || !$scope.camera){ return; }
		if($scope.controls){ $scope.controls.update(); }
		if($scope.steadyLight){ $scope.steadyLight.position.copy($scope.camera.position); }
		$scope.renderer.render($scope.scene, $scope.camera);
	};

	$scope.startAnimation = function(){ $scope.stopAnimation(); $scope.animationframe = window.requestAnimationFrame($scope.startAnimation); TWEEN.update(); $scope.render(); };
	$scope.stopAnimation = function(){ window.cancelAnimationFrame($scope.animationframe); $scope.animationframe = undefined; };
	$scope.resizePreviewArea = function(){ if($scope.camera && $scope.renderer){ $scope.camera.aspect = $("#split-panel .preview-area").width()/$("#split-panel .preview-area").height(); $scope.camera.updateProjectionMatrix(); $scope.renderer.setSize($("#split-panel .preview-area").width(), $("#split-panel .preview-area").height()); $scope.render(); } };
	$scope.getPositionLimit = function(){
		if(!$scope.selectedObject){ return 50; }
		var bbox = new THREE.Box3().setFromObject($scope.selectedObject);
		var size = bbox.getSize(new THREE.Vector3());
		return roundToPrecision(Math.max(size.length() * 0.5, 0.001), 3);
	};
	$scope.hideBackground = function(){ $scope.backgroundVisible = false; if($scope.grid){ $scope.grid.visible = false; } if($scope.horizontalImagePlane && $scope.horizontalImagePlane.material){ $scope.horizontalImagePlane.material.opacity = 0; } if($scope.verticalImagePlane && $scope.verticalImagePlane.material){ $scope.verticalImagePlane.material.opacity = 0; } $scope.render(); };
	$scope.showBackground = function(){ $scope.backgroundVisible = true; if($scope.grid){ $scope.grid.visible = true; } if($scope.horizontalImagePlane && $scope.horizontalImagePlane.material){ $scope.horizontalImagePlane.material.opacity = $scope.horizontalImagePlane._originalOpacity !== undefined ? $scope.horizontalImagePlane._originalOpacity : 1; } if($scope.verticalImagePlane && $scope.verticalImagePlane.material){ $scope.verticalImagePlane.material.opacity = $scope.verticalImagePlane._originalOpacity !== undefined ? $scope.verticalImagePlane._originalOpacity : 1; } $scope.render(); };
	$scope.hideObject = function(){ $scope.objectVisible = false; updatePreviewVisibility(); };
	$scope.showObject = function(){ $scope.objectVisible = true; updatePreviewVisibility(); };
	$scope.showFullScene = function(){ var manager = getSceneReferencePreview(); if(manager){ manager.show(); } };
	$scope.hideFullScene = function(){ removeSceneReferenceObjects(); };
	$scope.zoomGrid = function(dir){ if($scope.controls && $scope.controls.zoomStep){ $scope.startAnimation(); $scope.controls.zoomStep(dir); } };
	$scope.goHome = function(){ if(!$scope.camera || !$scope.controls){ return; } $scope.startAnimation(); $scope.camera.position.copy($scope.homeCameraPosition.clone()); if($scope.controls.target){ $scope.controls.target.copy($scope.homeTarget.clone()); } $scope.render(); };
	$scope.canConfirm = function(){ return $scope.splitType === "plane" && hasCurrentAppliedPreview() && hasUsablePreviewGeometry(); };
	$scope.showPreviewLoader = function(){
		if($scope.splitType !== "plane"){ return false; }
		if(hasCurrentAppliedPreview()){ return false; }
		return !!($scope.previewBusy || previewRunning || previewTimer || previewQueued);
	};
	$scope.setKeepMode = function(mode){ $scope.keepMode = mode; $scope.updateKeepMode(); };
	$scope.toggleSplitDropdown = function($event){
		if($event && $event.stopPropagation){ $event.stopPropagation(); }
		$scope.splitDropdownOpen = !$scope.splitDropdownOpen;
	};
	$scope.onPlaneMouseDown = function(event){ beginPlaneDrag(event); };
	$scope.onPlaneMouseMove = function(event){ handlePlaneHover(event); };
	$scope.onPlaneMouseLeave = function(){ if(!planeDragState){ setPlaneCursor("idle"); } };
	$scope.onPlaneWindowMove = function(event){ updatePlaneDrag(event); };
	$scope.onPlaneMouseUp = function(event){
		endPlaneDrag();
		if(event && event.type === "mouseup"){
			handlePlaneHover(event);
		}
	};

	$scope.updatePlane = function(){
		if(!$scope.planeHelper){ return; }
		if(planeTransformerSyncing){ return; }
		applyPlaneHelperTransform();
		if($scope.planeTransformer && $scope.planeTransformer.object === $scope.planeHelper){
			$scope.planeTransformer.update();
		}
		$scope.render();
		schedulePreview(false);
	};

	$scope.applyPreset = function(preset){
		currentPlaneAnchorCenter();
		$scope.planeOffset.value = 0;
		if(preset === "horizontal"){ $scope.planeRotation = { x: -90, y: 0, z: 0 }; }
		if(preset === "vertical-side"){ $scope.planeRotation = { x: 0, y: 90, z: 0 }; }
		if(preset === "vertical-front"){ $scope.planeRotation = { x: 0, y: 0, z: 0 }; }
		$scope.updatePlane();
	};

	$scope.selectSplitType = function(type, $event){
		if($event && $event.stopPropagation){ $event.stopPropagation(); }
		$scope.splitDropdownOpen = false;
		if(type === "plane"){
			$scope.splitType = type;
			schedulePreview(true);
		}
	};
	$scope.updateKeepMode = function(){ if(!$scope.previewValid && !$scope.previewBusy){ setStatus("split.status.moveOrRotate"); } updatePreviewVisibility(); };

	$scope.init = function(object, gridSize){
		var sizes = { w: $("#split-panel .preview-area").width(), h: $("#split-panel .preview-area").height() };
		var bbox, planeBBox, planeSize, planeExtent, planeGeometry, planeMaterial, edges, edgeMaterial, edgeLines, arrowMaterial, arrowGeometry, arrowLine, topLight;
		cancelPendingPreview(); removePreviewParts(); disposePreviewCache(); removeSceneReferenceObjects();
		previewQueuedSignature = null;
		previewRunningSignature = null;
		previewAppliedSignature = null;
		planeInteractionActive = false;
		$scope.planeOffset = { value: 0 };
		$scope.planeRotation = { x: -90, y: 0, z: 0 };
		$scope.previewSourceObjectName = object && object.name ? object.name : null; $scope.sourceObjectName = $scope.previewSourceObjectName; $scope.gridSize = gridSize || $scope.gridSize;
		$scope.scene = new THREE.Scene(); $scope.camera = new THREE.PerspectiveCamera(45, sizes.w/sizes.h, 1, 100000); $scope.scene.add($scope.camera);
		$scope.grid = new THREE.Workplane($scope.gridSize, $scope.gridStep, $scope.$parent.loadedFonts["lato-regular"]); $scope.grid.position.y = 0;
		$scope.axishelper = null;
		$scope.steadyLight = new THREE.DirectionalLight(0xffffff,0.3); $scope.ambientLight = new THREE.AmbientLight(0x5A5A5A); topLight = new THREE.DirectionalLight(0xffffff, 0.5); topLight.position.set(0, 10000, 0);
		$scope.scene.add($scope.steadyLight); $scope.scene.add($scope.ambientLight); $scope.scene.add(topLight); $scope.scene.add($scope.grid);
		$scope.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer:false }); $scope.renderer.setClearColor(0xffffff); $scope.renderer.setPixelRatio(sniff.mobile != null ? 1 : window.devicePixelRatio); $scope.renderer.setSize(sizes.w, sizes.h);
		$scope.controls = new THREE.OrbitControls($scope.camera, $scope.renderer.domElement); $scope.controls.enableDamping = false; $scope.controls.enableZoom = true; $scope.controls.enableKeys = false; $scope.controls.addEventListener('change', function(){ $scope.render(); });
		window.addEventListener('resize', $scope.resizePreviewArea, false); $("#split-panel .preview-area .canvas").empty().append($scope.renderer.domElement);
		bindPlaneDragHandlers();
		if(window.applyBackgroundImagesToPreview){ window.applyBackgroundImagesToPreview($scope, $scope.grid, null, $scope.gridSize); }
		if(!object || !object.geometry){ setStatus("split.status.invalidObject"); return; }
		var previewGeometry = normalizePreviewGeometry(cloneGeometry(object.geometry));
		var previewMaterial = normalizePreviewMaterialSet(cloneMaterialSet(object.material));
		$scope.selectedObject = new THREE.Mesh(previewGeometry, previewMaterial);
		$scope.selectedObject.name = object.name; $scope.selectedObject.hole = object.hole; $scope.selectedObject.originalHex = object.originalHex ? object.originalHex.clone() : baseColor();
		$scope.selectedObject.position.copy(object.position.clone()); $scope.selectedObject.rotation.copy(object.rotation.clone()); $scope.selectedObject.scale.copy(object.scale.clone()); $scope.selectedObject.updateMatrixWorld(true);
		currentPlaneAnchorCenter();
		bbox = new THREE.Box3().setFromObject($scope.selectedObject);
		$scope.scene.add($scope.selectedObject);
		updateHomeView();
		$scope.camera.position.copy($scope.homeCameraPosition.clone()); $scope.camera.lookAt($scope.homeTarget.clone()); if($scope.controls.target){ $scope.controls.target.copy($scope.homeTarget.clone()); }
		planeBBox = new THREE.Box3().setFromObject($scope.selectedObject); planeSize = planeBBox.getSize(new THREE.Vector3()); planeExtent = Math.max(planeSize.length() * 1.12, 40);
		planeGeometry = new THREE.PlaneGeometry(planeExtent, planeExtent); planeMaterial = new THREE.MeshBasicMaterial({ color: 0x8fd88a, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
		$scope.planeHelper = new THREE.Mesh(planeGeometry, planeMaterial); $scope.scene.add($scope.planeHelper);
		edges = new THREE.EdgesGeometry(planeGeometry); edgeMaterial = new THREE.LineBasicMaterial({ color: 0x4aa35e, transparent: true, opacity: 0.9 }); edgeLines = new THREE.LineSegments(edges, edgeMaterial); $scope.planeHelper.add(edgeLines);
		arrowMaterial = new THREE.LineBasicMaterial({ color: 0x2b7d3f, linewidth: 1 }); arrowGeometry = new THREE.Geometry(); arrowGeometry.vertices.push(new THREE.Vector3(0,0,0), new THREE.Vector3(0,0,planeExtent * 0.18)); arrowLine = new THREE.Line(arrowGeometry, arrowMaterial); $scope.planeHelper.add(arrowLine);
		$scope.planeTransformer = new THREE.TransformControls($scope.camera, $scope.renderer.domElement);
		$scope.planeTransformer.setMode("rotate");
		$scope.planeTransformer.setSpace("local");
		$scope.planeTransformer.setSize(0.8);
		$scope.planeTransformer.setRotationSnap(THREE.Math.degToRad(1));
		$scope.planeTransformer.attach($scope.planeHelper);
		$scope.planeTransformer.addEventListener("mouseDown", function(){
			planeInteractionActive = true;
			if($scope.controls){ $scope.controls.enabled = false; }
			endPlaneDrag(true);
		});
		$scope.planeTransformer.addEventListener("mouseUp", function(){
			planeInteractionActive = false;
			if($scope.controls){ $scope.controls.enabled = true; }
			if($scope.splitType === "plane"){
				schedulePreview(true);
			}
		});
		$scope.planeTransformer.addEventListener("change", function(){
			if(!$scope.planeTransformer || $scope.planeTransformer.object !== $scope.planeHelper){ return; }
			syncPlaneRotationFromHelper();
			$scope.render();
		});
		$scope.planeTransformer.addEventListener("objectChange", function(){
			if(!$scope.planeTransformer || $scope.planeTransformer.object !== $scope.planeHelper){ return; }
			syncPlaneRotationFromHelper();
			schedulePreview(false);
		});
		$scope.scene.add($scope.planeTransformer);
		$scope.objectVisible = true; $scope.previewBusy = false; $scope.previewValid = false; setStatus("split.status.preparingPreview");
		$scope.updatePlane(); $scope.updateKeepMode(); $scope.render();
	};

	$scope.$watch('keepMode', function(newValue, oldValue){
		if(newValue === oldValue){ return; }
		$scope.updateKeepMode();
	});

	$scope.$on('$destroy', function() {
		unregisterLocaleChange();
		endPlaneDrag(true);
		unbindPlaneDragHandlers();
		if(splitDropdownClickHandler) {
			$(document).off('click.split-dropdown', splitDropdownClickHandler);
		}
	});

	$timeout(function() {
		splitDropdownClickHandler = function(e) {
			if($scope.splitDropdownOpen && !$(e.target).closest('.split-type-dropdown').length) {
				$scope.$apply(function() {
					$scope.splitDropdownOpen = false;
				});
			}
		};
		$(document).on('click.split-dropdown', splitDropdownClickHandler);
	}, 100);

	$scope.$on("initSplit", function(e, params){ $scope.init(params.object, params.gridSize); });

	$scope.ok = function(){
		if(!$scope.canConfirm()){ return; }
		if(!hasUsablePreviewGeometry()){
			setStatus("split.status.invalidPreview");
			return;
		}
		var keepMode = ($scope.keepMode === "a" || $scope.keepMode === "b") ? $scope.keepMode : "both";
		var source = $scope.$parent && $scope.sourceObjectName ? $scope.$parent.scene.getObjectByName($scope.sourceObjectName, true) : null;
		if(!source){ setStatus("split.status.sourceMissing"); return; }
		var groupId = "split-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
		var results = [];
		if(keepMode === "both" || keepMode === "a"){ results.push(resultMeshFromGeometry($scope.previewGeometryCache.partA, "a", source, groupId)); }
		if(keepMode === "both" || keepMode === "b"){ results.push(resultMeshFromGeometry($scope.previewGeometryCache.partB, "b", source, groupId)); }
		results = _.filter(results, function(mesh){ return !!mesh; });
		if(results.length <= 0){ setStatus("split.status.noValidParts"); return; }
		$scope.$parent.selectionGroup.flush(); $scope.$parent.transformer.detach(); $scope.$parent.selectedObjects = []; $scope.$parent.deleteObject(source);
		for(var i = 0; i < results.length; i++){ $scope.$parent.addObject(results[i], cloneRawTransform(results[i].rawTransform)); $scope.$parent.selectedObjects.push(results[i]); }
		$scope.$parent.selectObjects(); $scope.$parent.updateProjections(); $scope.$parent.updateWireframes(); $scope.$parent.render(); $scope.$parent.initHistory();
		closePanel(false);
	};

	$scope.cancel = function(){ closePanel(true); };
});
