/**   Software di modellazione 3D ScholastiCAD
 *
 *    Pure helper for Isometrie merge separation planning.
 *    It does not mutate scene, SelectionGroup, transformer or UI state.
**/

(function(root){
	"use strict";

	if(!root.THREE){
		return;
	}

	var THREE = root.THREE;

	function cloneMatrix(matrix){
		return matrix && matrix.clone ? matrix.clone() : null;
	}

	function matrixFromArray(raw){
		if(!Array.isArray(raw) || raw.length !== 16){
			return null;
		}
		var matrix = new THREE.Matrix4();
		matrix.fromArray(raw);
		return matrix;
	}

	function matrixTranslation(matrix){
		if(!matrix || !matrix.elements){
			return null;
		}
		return new THREE.Vector3(matrix.elements[12], matrix.elements[13], matrix.elements[14]);
	}

	function vectorObject(vector){
		if(!vector){
			return null;
		}
		return { x: vector.x, y: vector.y, z: vector.z };
	}

	function matrixArray(matrix){
		return matrix && matrix.elements ? matrix.elements.slice() : null;
	}

	function collectPartsMap(mergeObject){
		var map = {};
		if(!mergeObject || !Array.isArray(mergeObject._isometrieParts)){
			return map;
		}
		for(var i = 0; i < mergeObject._isometrieParts.length; i++){
			var part = mergeObject._isometrieParts[i];
			if(part && part.name && part.matrixWorld){
				map[part.name] = cloneMatrix(part.matrixWorld);
			}
		}
		return map;
	}

	function collectSerializedPartsMap(mergeObject){
		var map = {};
		if(!mergeObject || !Array.isArray(mergeObject._isometriePartsSerialized)){
			return map;
		}
		for(var i = 0; i < mergeObject._isometriePartsSerialized.length; i++){
			var part = mergeObject._isometriePartsSerialized[i];
			if(part && part.name){
				map[part.name] = part;
			}
		}
		return map;
	}

	function namesFromMap(map){
		var names = [];
		for(var name in map){
			if(map.hasOwnProperty(name)){
				names.push(name);
			}
		}
		return names;
	}

	function getTargetWorld(mergeObject){
		if(!mergeObject){
			return { matrix: null, source: null };
		}
		if(mergeObject._isometrieSeparationBaseWorldMatrix){
			return {
				matrix: cloneMatrix(mergeObject._isometrieSeparationBaseWorldMatrix),
				source: "separation-base"
			};
		}
		if(mergeObject._isometrieWorldMatrix){
			return {
				matrix: cloneMatrix(mergeObject._isometrieWorldMatrix),
				source: "isometrie-world-fallback"
			};
		}
		return { matrix: null, source: null };
	}

	function getCurrentWorld(mergeObject){
		if(!mergeObject){
			return null;
		}
		if(mergeObject.updateMatrixWorld){
			mergeObject.updateMatrixWorld(true);
		}
		return mergeObject.matrixWorld ? mergeObject.matrixWorld.clone() : null;
	}

	function computeDeltaWorld(currentWorld, targetWorld){
		if(!currentWorld || !targetWorld){
			return null;
		}
		return new THREE.Matrix4().multiplyMatrices(
			currentWorld,
			new THREE.Matrix4().getInverse(targetWorld)
		);
	}

	function applyDelta(deltaWorld, partWorld){
		if(!partWorld){
			return null;
		}
		if(deltaWorld){
			return new THREE.Matrix4().multiplyMatrices(deltaWorld, partWorld);
		}
		return partWorld.clone();
	}

	function buildFinalPartWorldMatrices(partsMap, deltaWorld){
		var result = {};
		for(var name in partsMap){
			if(partsMap.hasOwnProperty(name)){
				result[name] = applyDelta(deltaWorld, partsMap[name]);
			}
		}
		return result;
	}

	function matrixIsFinite(matrix){
		if(!matrix || !matrix.elements || matrix.elements.length !== 16){
			return false;
		}
		for(var i = 0; i < matrix.elements.length; i++){
			if(!isFinite(matrix.elements[i])){
				return false;
			}
		}
		return true;
	}

	function finalPartWorldMatrixSource(partsMap, serializedPartsMap, finalPartWorldMatrices){
		var partNames = namesFromMap(partsMap);
		if(partNames.length > 0){
			for(var i = 0; i < partNames.length; i++){
				if(!matrixIsFinite(finalPartWorldMatrices[partNames[i]])){
					return "fallback";
				}
			}
			return "isometrie-parts";
		}
		if(namesFromMap(serializedPartsMap).length > 0){
			return "serialized-parts";
		}
		return "fallback";
	}

	function summarizeCenters(finalPartWorldMatrices){
		var centers = [];
		for(var name in finalPartWorldMatrices){
			if(finalPartWorldMatrices.hasOwnProperty(name)){
				var center = matrixTranslation(finalPartWorldMatrices[name]);
				if(center){
					centers.push(center);
				}
			}
		}
		if(centers.length === 0){
			return {
				meanCenter: null,
				bboxCenter: null,
				count: 0
			};
		}
		var sum = new THREE.Vector3();
		var box = new THREE.Box3();
		for(var i = 0; i < centers.length; i++){
			sum.add(centers[i]);
			box.expandByPoint(centers[i]);
		}
		return {
			meanCenter: sum.divideScalar(centers.length),
			bboxCenter: box.getCenter(new THREE.Vector3()),
			count: centers.length
		};
	}

	function prepare(mergeObject){
		var preserveWorld = !!(mergeObject && mergeObject._isometrieMerge);
		var target = getTargetWorld(mergeObject);
		var currentWorld = preserveWorld ? getCurrentWorld(mergeObject) : null;
		var deltaWorld = preserveWorld ? computeDeltaWorld(currentWorld, target.matrix) : null;
		var partsMap = preserveWorld ? collectPartsMap(mergeObject) : {};
		var serializedPartsMap = preserveWorld ? collectSerializedPartsMap(mergeObject) : {};
		var partsList = namesFromMap(partsMap);
		if(partsList.length === 0){
			partsList = namesFromMap(serializedPartsMap);
		}
		var finalPartWorldMatrices = buildFinalPartWorldMatrices(partsMap, deltaWorld);
		var partWorldMatrixSource = finalPartWorldMatrixSource(partsMap, serializedPartsMap, finalPartWorldMatrices);
		var centers = summarizeCenters(finalPartWorldMatrices);
		var report = {
			preserveWorld: preserveWorld,
			objectName: mergeObject && mergeObject.name ? mergeObject.name : null,
			partWorldMatrixSource: partWorldMatrixSource,
			targetWorldSource: target.source,
			currentWorld: matrixArray(currentWorld),
			currentWorldTranslation: vectorObject(matrixTranslation(currentWorld)),
			targetWorld: matrixArray(target.matrix),
			targetWorldTranslation: vectorObject(matrixTranslation(target.matrix)),
			deltaWorld: matrixArray(deltaWorld),
			deltaWorldTranslation: vectorObject(matrixTranslation(deltaWorld)),
			hasIsometrieParts: Object.keys(partsMap).length > 0,
			hasIsometriePartsSerialized: Object.keys(serializedPartsMap).length > 0,
			partsCount: partsList.length,
			partNames: partsList.slice(),
			mergeCenter: vectorObject(matrixTranslation(currentWorld)),
			meanPartsCenter: vectorObject(centers.meanCenter),
			bboxPartsCenter: vectorObject(centers.bboxCenter)
		};
		return {
			preserveWorld: preserveWorld,
			targetWorld: target.matrix,
			targetWorldSource: target.source,
			currentWorld: currentWorld,
			deltaWorld: deltaWorld,
			partsMap: partsMap,
			serializedPartsMap: serializedPartsMap,
			partsList: partsList,
			partWorldMatrixSource: partWorldMatrixSource,
			finalPartWorldMatrices: finalPartWorldMatrices,
			report: report
		};
	}

	THREE.ScholastiCADIsometrieSeparateWorkflow = {
		prepare: prepare,
		matrixFromArray: matrixFromArray
	};
})(typeof window !== "undefined" ? window : global);
