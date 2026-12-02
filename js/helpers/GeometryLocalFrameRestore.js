(function(){
	"use strict";

	var root = typeof THREE !== "undefined" ? THREE : null;
	if(!root){
		return;
	}

	function numberOrZero(value){
		return typeof value === "number" && isFinite(value) ? value : 0;
	}

	function vector(x,y,z){
		return { x: numberOrZero(x), y: numberOrZero(y), z: numberOrZero(z) };
	}

	function cloneVector(v){
		return v ? vector(v.x, v.y, v.z) : null;
	}

	function subtract(a,b){
		return vector(a.x - b.x, a.y - b.y, a.z - b.z);
	}

	function maxAbs(v){
		return Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
	}

	function geometryVerticesFromSerialized(geometry){
		var vertices = [];
		if(!geometry || !geometry.data || !Array.isArray(geometry.data.vertices)){
			return vertices;
		}
		for(var i = 0; i < geometry.data.vertices.length; i += 3){
			vertices.push(vector(geometry.data.vertices[i], geometry.data.vertices[i + 1], geometry.data.vertices[i + 2]));
		}
		return vertices;
	}

	function geometryVerticesFromRuntime(geometry){
		var vertices = [];
		if(!geometry || !Array.isArray(geometry.vertices)){
			return vertices;
		}
		for(var i = 0; i < geometry.vertices.length; i++){
			var v = geometry.vertices[i];
			if(v){
				vertices.push(vector(v.x, v.y, v.z));
			}
		}
		return vertices;
	}

	function bboxFromVertices(vertices){
		if(!vertices || vertices.length === 0){
			return null;
		}
		var min = { x: Infinity, y: Infinity, z: Infinity };
		var max = { x: -Infinity, y: -Infinity, z: -Infinity };
		for(var i = 0; i < vertices.length; i++){
			var v = vertices[i];
			min.x = Math.min(min.x, v.x);
			min.y = Math.min(min.y, v.y);
			min.z = Math.min(min.z, v.z);
			max.x = Math.max(max.x, v.x);
			max.y = Math.max(max.y, v.y);
			max.z = Math.max(max.z, v.z);
		}
		return {
			min: min,
			max: max,
			center: vector((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2),
			size: vector(max.x - min.x, max.y - min.y, max.z - min.z),
			vertexCount: vertices.length
		};
	}

	function findSerializedGeometry(entry){
		if(!entry || !entry.object){
			return null;
		}
		var geometryRef = entry.object.geometry;
		if(geometryRef && typeof geometryRef === "object" && geometryRef.type){
			return geometryRef;
		}
		if(!Array.isArray(entry.geometries)){
			return null;
		}
		for(var i = 0; i < entry.geometries.length; i++){
			if(entry.geometries[i] && entry.geometries[i].uuid === geometryRef){
				return entry.geometries[i];
			}
		}
		return null;
	}

	function hasIsometrieMetadata(entry){
		if(!entry){
			return false;
		}
		var objectBranch = entry.object || {};
		return !!entry._isometrieMerge ||
			!!objectBranch._isometrieMerge ||
			Array.isArray(entry._isometriePartsSerialized) ||
			Array.isArray(objectBranch._isometriePartsSerialized) ||
			Array.isArray(entry._isometrieParts) ||
			Array.isArray(objectBranch._isometrieParts);
	}

	function hasPreserveSerializedLocalFrameMarker(entry){
		if(!entry){
			return false;
		}
		var objectBranch = entry.object || {};
		return entry._preserveSerializedLocalFrame === true ||
			objectBranch._preserveSerializedLocalFrame === true;
	}

	function restoreAuthorization(entry){
		if(hasIsometrieMetadata(entry)){
			return "isometrie-metadata";
		}
		if(hasPreserveSerializedLocalFrameMarker(entry)){
			return "explicit-local-frame-marker";
		}
		return null;
	}

	function summarizeSerializedEntry(entry){
		var geometry = findSerializedGeometry(entry);
		var vertices = geometryVerticesFromSerialized(geometry);
		var bbox = bboxFromVertices(vertices);
		var authorization = restoreAuthorization(entry);
		return {
			objectName: entry && entry.object ? entry.object.name || null : null,
			geometryType: geometry ? geometry.type : null,
			vertexCount: vertices.length,
			localBBox: bbox,
			hasIsometrieMetadata: hasIsometrieMetadata(entry),
			hasPreserveSerializedLocalFrameMarker: hasPreserveSerializedLocalFrameMarker(entry),
			authorization: authorization
		};
	}

	function summarizeRuntimeObject(object){
		var geometry = object ? object.geometry : null;
		var vertices = geometryVerticesFromRuntime(geometry);
		var bbox = bboxFromVertices(vertices);
		return {
			objectName: object ? object.name || null : null,
			geometryType: geometry ? geometry.type : null,
			vertexCount: vertices.length,
			localBBox: bbox
		};
	}

	function report(applied, reason, objectName, serializedSummary, runtimeBefore, runtimeAfter, delta, sizeDelta){
		return {
			applied: applied,
			reason: reason,
			objectName: objectName || null,
			serializedLocalCenter: serializedSummary && serializedSummary.localBBox ? cloneVector(serializedSummary.localBBox.center) : null,
			runtimeLocalCenterBefore: runtimeBefore && runtimeBefore.localBBox ? cloneVector(runtimeBefore.localBBox.center) : null,
			runtimeLocalCenterAfter: runtimeAfter && runtimeAfter.localBBox ? cloneVector(runtimeAfter.localBBox.center) : null,
			delta: cloneVector(delta),
			vertexCount: runtimeBefore ? runtimeBefore.vertexCount : null,
			sizeDelta: cloneVector(sizeDelta),
			authorization: serializedSummary ? serializedSummary.authorization : null
		};
	}

	function restoreIfObjectLoaderRecentered(serializedEntry, runtimeObject, options){
		var tolerance = options && typeof options.tolerance === "number" ? options.tolerance : 1e-5;
		var serializedSummary = summarizeSerializedEntry(serializedEntry);
		var runtimeBefore = summarizeRuntimeObject(runtimeObject);
		var objectName = runtimeObject && runtimeObject.name ? runtimeObject.name : serializedSummary.objectName;

		if(!serializedEntry || !runtimeObject || !runtimeObject.geometry){
			return report(false, "missing-input", objectName, serializedSummary, runtimeBefore, runtimeBefore, null, null);
		}
		if(serializedSummary.geometryType !== "Geometry" || runtimeBefore.geometryType !== "Geometry"){
			return report(false, "not-geometry", objectName, serializedSummary, runtimeBefore, runtimeBefore, null, null);
		}
		if(!serializedSummary.authorization){
			return report(false, "missing-isometrie-metadata", objectName, serializedSummary, runtimeBefore, runtimeBefore, null, null);
		}
		if(!serializedSummary.localBBox || !runtimeBefore.localBBox){
			return report(false, "missing-bbox", objectName, serializedSummary, runtimeBefore, runtimeBefore, null, null);
		}
		if(serializedSummary.vertexCount !== runtimeBefore.vertexCount){
			return report(false, "vertex-count-mismatch", objectName, serializedSummary, runtimeBefore, runtimeBefore, null, null);
		}
		var sizeDelta = subtract(serializedSummary.localBBox.size, runtimeBefore.localBBox.size);
		if(maxAbs(sizeDelta) > tolerance){
			return report(false, "size-mismatch", objectName, serializedSummary, runtimeBefore, runtimeBefore, null, sizeDelta);
		}
		if(maxAbs(serializedSummary.localBBox.center) <= tolerance){
			return report(false, "serialized-center-within-tolerance", objectName, serializedSummary, runtimeBefore, runtimeBefore, null, sizeDelta);
		}
		var delta = subtract(serializedSummary.localBBox.center, runtimeBefore.localBBox.center);
		if(maxAbs(delta) <= tolerance){
			return report(false, "already-preserved", objectName, serializedSummary, runtimeBefore, runtimeBefore, delta, sizeDelta);
		}

		if(typeof runtimeObject.geometry.translate === "function"){
			runtimeObject.geometry.translate(delta.x, delta.y, delta.z);
		}else{
			var vertices = runtimeObject.geometry.vertices || [];
			for(var i = 0; i < vertices.length; i++){
				vertices[i].x += delta.x;
				vertices[i].y += delta.y;
				vertices[i].z += delta.z;
			}
			runtimeObject.geometry.verticesNeedUpdate = true;
		}
		if(typeof runtimeObject.geometry.computeBoundingBox === "function"){
			runtimeObject.geometry.computeBoundingBox();
		}
		if(typeof runtimeObject.geometry.computeBoundingSphere === "function"){
			runtimeObject.geometry.computeBoundingSphere();
		}

		var runtimeAfter = summarizeRuntimeObject(runtimeObject);
		return report(true, "objectloader-recenter-restored", objectName, serializedSummary, runtimeBefore, runtimeAfter, delta, sizeDelta);
	}

	root.ScholastiCADGeometryLocalFrameRestore = {
		summarizeSerializedEntry: summarizeSerializedEntry,
		summarizeRuntimeObject: summarizeRuntimeObject,
		restoreIfObjectLoaderRecentered: restoreIfObjectLoaderRecentered
	};
})();
