/*
 * ScholastiCAD Isometrie separation safety helper.
 *
 * Pure helper for detecting stale Isometrie reconstruction metadata before
 * running Separa. It does not mutate geometry or metadata.
 */
(function(root){
	"use strict";

	var THREE = root.THREE || {};

	function vectorDiagnostic(vector){
		if(!vector){ return null; }
		return { x: vector.x, y: vector.y, z: vector.z };
	}

	function boxDiagnostic(box){
		if(!box || box.isEmpty()){ return null; }
		var center = box.getCenter(new THREE.Vector3());
		var size = box.getSize(new THREE.Vector3());
		return {
			min: vectorDiagnostic(box.min),
			max: vectorDiagnostic(box.max),
			center: vectorDiagnostic(center),
			size: vectorDiagnostic(size)
		};
	}

	function boxSizeDelta(a, b){
		if(!a || !b || a.isEmpty() || b.isEmpty()){
			return null;
		}
		var aSize = a.getSize(new THREE.Vector3());
		var bSize = b.getSize(new THREE.Vector3());
		return {
			x: bSize.x - aSize.x,
			y: bSize.y - aSize.y,
			z: bSize.z - aSize.z
		};
	}

	function maxAbsVector(vector){
		if(!vector){ return null; }
		return Math.max(Math.abs(vector.x), Math.abs(vector.y), Math.abs(vector.z));
	}

	function matrixFromCandidate(raw){
		if(raw && raw.elements && raw.elements.length === 16){
			return raw.clone ? raw.clone() : new THREE.Matrix4().fromArray(raw.elements);
		}
		if(Array.isArray(raw) && raw.length === 16){
			return new THREE.Matrix4().fromArray(raw);
		}
		return null;
	}

	function expectedMatrixForPart(part){
		if(!part){ return null; }
		return matrixFromCandidate(part.matrixWorld) || matrixFromCandidate(part.matrix);
	}

	function serializedGeometryForPart(serializedPart){
		var json = serializedPart && serializedPart.json ? serializedPart.json : null;
		var objectNode = json && json.object ? json.object : null;
		var geometryUuid = objectNode && objectNode.geometry ? objectNode.geometry : null;
		var geometries = json && Array.isArray(json.geometries) ? json.geometries : [];
		if(!geometryUuid){
			return null;
		}
		for(var i = 0; i < geometries.length; i++){
			if(geometries[i] && geometries[i].uuid === geometryUuid){
				return geometries[i];
			}
		}
		return null;
	}

	function expandBoxWithSerializedGeometry(box, geometry, matrix){
		if(!box || !geometry || !geometry.data || !matrix){
			return false;
		}
		var hasPoint = false;
		var vertices = Array.isArray(geometry.data.vertices) ? geometry.data.vertices : [];
		for(var i = 0; i + 2 < vertices.length; i += 3){
			box.expandByPoint(new THREE.Vector3(vertices[i], vertices[i + 1], vertices[i + 2]).applyMatrix4(matrix));
			hasPoint = true;
		}
		var customVertices = geometry.data.customGeometryAttributes && Array.isArray(geometry.data.customGeometryAttributes.vertices)
			? geometry.data.customGeometryAttributes.vertices
			: [];
		for(var cv = 0; cv < customVertices.length; cv++){
			var vertex = customVertices[cv];
			if(vertex && isFinite(vertex.x) && isFinite(vertex.y) && isFinite(vertex.z)){
				box.expandByPoint(new THREE.Vector3(vertex.x, vertex.y, vertex.z).applyMatrix4(matrix));
				hasPoint = true;
			}
		}
		return hasPoint;
	}

	function metadataImpliedBoxForObject(object){
		var parts = object && Array.isArray(object._isometrieParts) ? object._isometrieParts : [];
		var serializedParts = object && Array.isArray(object._isometriePartsSerialized) ? object._isometriePartsSerialized : [];
		var count = Math.max(parts.length, serializedParts.length);
		var aggregate = new THREE.Box3();
		var hasPoint = false;
		for(var i = 0; i < count; i++){
			var matrix = expectedMatrixForPart(parts[i]);
			var geometry = serializedGeometryForPart(serializedParts[i]);
			if(matrix && geometry){
				hasPoint = expandBoxWithSerializedGeometry(aggregate, geometry, matrix) || hasPoint;
			}
		}
		return hasPoint ? aggregate : null;
	}

	function topLevelWorldBoxForObject(object){
		if(!object){
			return null;
		}
		object.updateMatrixWorld(true);
		if(object.geometry && typeof object.geometry.computeBoundingBox === "function"){
			object.geometry.computeBoundingBox();
			if(object.geometry.boundingBox){
				var box = object.geometry.boundingBox.clone();
				box.applyMatrix4(object.matrixWorld);
				return box;
			}
		}
		return null;
	}

	function evaluateIsometrieSeparability(object, options){
		var tolerance = options && typeof options.tolerance === "number" ? options.tolerance : 1e-5;
		var staleThreshold = options && typeof options.staleThreshold === "number" ? options.staleThreshold : 1e-3;
		var topLevelBox = topLevelWorldBoxForObject(object);
		var metadataBox = metadataImpliedBoxForObject(object);
		var sizeDelta = boxSizeDelta(topLevelBox, metadataBox);
		var maxSizeDelta = maxAbsVector(sizeDelta);
		if(!topLevelBox || !metadataBox || maxSizeDelta === null){
			return {
				separable: false,
				invalidated: true,
				reason: "missing-isometrie-separability-data",
				maxSizeDelta: null,
				tolerance: tolerance,
				staleThreshold: staleThreshold,
				topLevelBBox: boxDiagnostic(topLevelBox),
				metadataImpliedBBox: boxDiagnostic(metadataBox)
			};
		}
		if(maxSizeDelta > staleThreshold){
			return {
				separable: false,
				invalidated: true,
				reason: "post-merge-edit-stale-metadata",
				maxSizeDelta: maxSizeDelta,
				sizeDelta: sizeDelta,
				tolerance: tolerance,
				staleThreshold: staleThreshold,
				topLevelBBox: boxDiagnostic(topLevelBox),
				metadataImpliedBBox: boxDiagnostic(metadataBox)
			};
		}
		return {
			separable: true,
			invalidated: false,
			reason: "metadata-consistent",
			maxSizeDelta: maxSizeDelta,
			sizeDelta: sizeDelta,
			tolerance: tolerance,
			staleThreshold: staleThreshold,
			topLevelBBox: boxDiagnostic(topLevelBox),
			metadataImpliedBBox: boxDiagnostic(metadataBox)
		};
	}

	THREE.ScholastiCADIsometrieSeparationSafety = {
		evaluateIsometrieSeparability: evaluateIsometrieSeparability
	};

})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
