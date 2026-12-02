/**   Software di modellazione 3D ScholastiCAD
 *
 *    Pure helper for the serialized-parts bbox step of Isometrie separation.
 *    It does not touch Angular, SelectionGroup, transformer, scene or UI state.
**/

(function(root){
	"use strict";

	if(!root.THREE){
		return;
	}

	var THREE = root.THREE;

	function defaultTolerance(value){
		return typeof value === "number" && isFinite(value) ? value : 1e-5;
	}

	function vectorObject(vector){
		if(!vector){
			return null;
		}
		return { x: vector.x, y: vector.y, z: vector.z };
	}

	function matrixTranslation(matrix){
		if(!matrix || !matrix.elements){
			return null;
		}
		return new THREE.Vector3(matrix.elements[12], matrix.elements[13], matrix.elements[14]);
	}

	function boxReport(box){
		if(!box || (typeof box.isEmpty === "function" && box.isEmpty())){
			return null;
		}
		var center = box.getCenter(new THREE.Vector3());
		var size = typeof box.getSize === "function"
			? box.getSize(new THREE.Vector3())
			: new THREE.Vector3(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z);
		return {
			min: vectorObject(box.min),
			max: vectorObject(box.max),
			center: vectorObject(center),
			size: vectorObject(size)
		};
	}

	function vectorMaxAbs(vector){
		if(!vector){
			return null;
		}
		return Math.max(Math.abs(vector.x), Math.abs(vector.y), Math.abs(vector.z));
	}

	function boxCenterDelta(a, b){
		if(!a || !b){
			return null;
		}
		var centerA = a.getCenter(new THREE.Vector3());
		var centerB = b.getCenter(new THREE.Vector3());
		return new THREE.Vector3(
			centerA.x - centerB.x,
			centerA.y - centerB.y,
			centerA.z - centerB.z
		);
	}

	function boxSizeDelta(a, b){
		if(!a || !b){
			return null;
		}
		var sizeA = typeof a.getSize === "function"
			? a.getSize(new THREE.Vector3())
			: new THREE.Vector3(a.max.x - a.min.x, a.max.y - a.min.y, a.max.z - a.min.z);
		var sizeB = typeof b.getSize === "function"
			? b.getSize(new THREE.Vector3())
			: new THREE.Vector3(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
		return new THREE.Vector3(
			sizeA.x - sizeB.x,
			sizeA.y - sizeB.y,
			sizeA.z - sizeB.z
		);
	}

	function worldBoxForObject(object){
		if(!object){
			return null;
		}
		if(object.updateMatrixWorld){
			object.updateMatrixWorld(true);
		}
		var box = null;
		if(object.geometry && typeof object.geometry.computeBoundingBox === "function"){
			object.geometry.computeBoundingBox();
			if(object.geometry.boundingBox){
				box = object.geometry.boundingBox.clone();
				box.applyMatrix4(object.matrixWorld);
			}
		}
		if(!box && THREE.Box3 && THREE.Box3.prototype && typeof THREE.Box3.prototype.setFromObject === "function"){
			box = new THREE.Box3().setFromObject(object);
		}
		if(!box || (typeof box.isEmpty === "function" && box.isEmpty())){
			return null;
		}
		return box;
	}

	function aggregateWorldBoxForParts(parts){
		if(!Array.isArray(parts) || parts.length === 0){
			return null;
		}
		var aggregate = null;
		for(var i = 0; i < parts.length; i++){
			var entry = parts[i];
			var object = entry && entry.object ? entry.object : entry;
			var box = worldBoxForObject(object);
			if(!box){
				continue;
			}
			if(!aggregate){
				aggregate = box.clone();
			}else{
				aggregate.union(box);
			}
		}
		return aggregate;
	}

	function copyPoseFromMatrix(object, matrix){
		if(!object || !matrix){
			return false;
		}
		var worldPos = new THREE.Vector3();
		var worldQuat = new THREE.Quaternion();
		var worldScale = new THREE.Vector3();
		matrix.decompose(worldPos, worldQuat, worldScale);
		object.position.copy(worldPos);
		if(object.quaternion && object.quaternion.copy){
			object.quaternion.copy(worldQuat);
		}
		object.scale.copy(worldScale);
		if(object.rotation && object.rotation.setFromQuaternion){
			object.rotation.setFromQuaternion(worldQuat, "XYZ");
		}
		if(object.updateMatrix){
			object.updateMatrix();
		}
		if(object.updateMatrixWorld){
			object.updateMatrixWorld(true);
		}
		return true;
	}

	function syncPartRawTransform(object, syncRawTransform){
		if(syncRawTransform){
			syncRawTransform(object);
		}
	}

	function partName(entry, index){
		return entry && entry.name ? entry.name : "part-" + index;
	}

	function matrixForPart(name, finalPartWorldMatrices){
		if(finalPartWorldMatrices && finalPartWorldMatrices[name]){
			return finalPartWorldMatrices[name];
		}
		return null;
	}

	function apply(input){
		if(!input || !Array.isArray(input.parts)){
			return {
				status: "error",
				reason: "invalid-input",
				targetWorldSource: input && input.targetWorldSource ? input.targetWorldSource : null,
				rotational: !!(input && input.rotational),
				partsCount: 0,
				partNames: [],
				missingFinalMatrices: [],
				finalPartWorldMatrixTranslations: {},
				mergeWorldBBox: null,
				aggregateBBoxBeforeCorrection: null,
				aggregateBBoxAfterCorrection: null,
				bboxDelta: null,
				bboxDeltaLength: null,
				correctionApplied: false,
				relativeMatricesApplied: false,
				commonSetPlacementApplied: false,
				commonSetPlacementDelta: null,
				partWorldMatrixSource: input && input.partWorldMatrixSource ? input.partWorldMatrixSource : null,
				maxCenterDelta: null,
				maxSizeDelta: null
			};
		}

		var tolerance = defaultTolerance(input.tolerance);
		var parts = input.parts;
		var partNames = [];
		var missingFinalMatrices = [];
		var finalPartWorldMatrixTranslations = {};
		var syncRawTransform = typeof input.syncRawTransform === "function" ? input.syncRawTransform : null;
		var relativeMatricesApplied = false;

		for(var i = 0; i < parts.length; i++){
			var entry = parts[i];
			var name = partName(entry, i);
			var object = entry && entry.object ? entry.object : entry;
			partNames.push(name);
			var matrix = matrixForPart(name, input.finalPartWorldMatrices);
			if(!matrix){
				missingFinalMatrices.push(name);
				continue;
			}
			finalPartWorldMatrixTranslations[name] = vectorObject(matrixTranslation(matrix));
			if(copyPoseFromMatrix(object, matrix)){
				relativeMatricesApplied = true;
				syncPartRawTransform(object, syncRawTransform);
			}
		}

		var beforeBox = aggregateWorldBoxForParts(parts);
		var bboxDelta = null;
		var bboxDeltaLength = null;
		var correctionApplied = false;
		var commonSetPlacementApplied = false;
		var reason = "ok";

		if(missingFinalMatrices.length > 0){
			reason = "missing-final-matrix";
		}else if(!input.rotational){
			reason = "not-rotational";
		}else if(!input.mergeWorldBBox){
			reason = "missing-merge-world-bbox";
		}else if(!beforeBox){
			reason = "missing-aggregate-bbox";
		}else{
			var mergeCenter = input.mergeWorldBBox.getCenter(new THREE.Vector3());
			var separatedCenter = beforeBox.getCenter(new THREE.Vector3());
			bboxDelta = new THREE.Vector3(
				mergeCenter.x - separatedCenter.x,
				mergeCenter.y - separatedCenter.y,
				mergeCenter.z - separatedCenter.z
			);
			bboxDeltaLength = typeof bboxDelta.length === "function"
				? bboxDelta.length()
				: Math.sqrt(bboxDelta.x * bboxDelta.x + bboxDelta.y * bboxDelta.y + bboxDelta.z * bboxDelta.z);
			if(bboxDeltaLength > tolerance){
				for(var p = 0; p < parts.length; p++){
					var partEntry = parts[p];
					var partObject = partEntry && partEntry.object ? partEntry.object : partEntry;
					if(partObject && partObject.position && partObject.position.add){
						partObject.position.add(bboxDelta);
						if(partObject.updateMatrix){
							partObject.updateMatrix();
						}
						if(partObject.updateMatrixWorld){
							partObject.updateMatrixWorld(true);
						}
						syncPartRawTransform(partObject, syncRawTransform);
					}
				}
				correctionApplied = true;
				commonSetPlacementApplied = true;
				reason = "corrected";
			}else{
				reason = "within-tolerance";
			}
		}

		var afterBox = aggregateWorldBoxForParts(parts);
		var centerDelta = boxCenterDelta(afterBox, input.mergeWorldBBox);
		var sizeDelta = boxSizeDelta(afterBox, input.mergeWorldBBox);

		return {
			status: missingFinalMatrices.length > 0 ? "skipped" : "ok",
			reason: reason,
			targetWorldSource: input.targetWorldSource || null,
			rotational: !!input.rotational,
			partsCount: parts.length,
			partNames: partNames,
			missingFinalMatrices: missingFinalMatrices,
			partWorldMatrixSource: input.partWorldMatrixSource || null,
			relativeMatricesApplied: relativeMatricesApplied && missingFinalMatrices.length === 0,
			commonSetPlacementApplied: commonSetPlacementApplied,
			commonSetPlacementDelta: vectorObject(bboxDelta),
			finalPartWorldMatrixTranslations: finalPartWorldMatrixTranslations,
			mergeWorldBBox: boxReport(input.mergeWorldBBox),
			aggregateBBoxBeforeCorrection: boxReport(beforeBox),
			aggregateBBoxAfterCorrection: boxReport(afterBox),
			bboxDelta: vectorObject(bboxDelta),
			bboxDeltaLength: bboxDeltaLength,
			correctionApplied: correctionApplied,
			maxCenterDelta: vectorMaxAbs(centerDelta),
			maxSizeDelta: vectorMaxAbs(sizeDelta)
		};
	}

	THREE.ScholastiCADIsometrieSerializedPartsBBoxWorkflow = {
		apply: apply
	};
})(typeof window !== "undefined" ? window : global);
