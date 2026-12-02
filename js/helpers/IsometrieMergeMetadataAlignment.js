/**   Software di modellazione 3D ScholastiCAD
 *
 *    Pure helper for keeping Isometrie merge metadata in the same world frame
 *    as the final aligned boolean result.
**/

(function(root){
	"use strict";

	if(!root.THREE){
		return;
	}

	var THREE = root.THREE;

	function clonePlain(value){
		if(value === null || value === undefined){
			return value;
		}
		return JSON.parse(JSON.stringify(value));
	}

	function matrixFromValue(value){
		if(!value){
			return null;
		}
		if(value.elements && value.elements.length === 16){
			return value.clone ? value.clone() : new THREE.Matrix4().fromArray(value.elements);
		}
		if(Array.isArray(value) && value.length === 16){
			return new THREE.Matrix4().fromArray(value);
		}
		return null;
	}

	function matrixToSameShape(matrix, original){
		if(!matrix){
			return original;
		}
		if(original && original.elements && original.elements.length === 16){
			return matrix;
		}
		return matrix.toArray();
	}

	function transformMatrixValue(value, alignmentDelta){
		var matrix = matrixFromValue(value);
		if(!matrix || !alignmentDelta){
			return value;
		}
		var transformed = new THREE.Matrix4().multiplyMatrices(alignmentDelta, matrix);
		return matrixToSameShape(transformed, value);
	}

	function computeAlignmentDelta(preAlignmentWorld, postAlignmentWorld){
		var pre = matrixFromValue(preAlignmentWorld);
		var post = matrixFromValue(postAlignmentWorld);
		if(!pre || !post){
			return null;
		}
		return new THREE.Matrix4().multiplyMatrices(post, new THREE.Matrix4().getInverse(pre));
	}

	function transformPartsWorld(partsWorld, alignmentDelta){
		if(!Array.isArray(partsWorld) || !alignmentDelta){
			return partsWorld;
		}
		return partsWorld.map(function(part){
			var copy = {};
			for(var key in part){
				if(part.hasOwnProperty(key)){
					copy[key] = part[key];
				}
			}
			if(part && part.matrixWorld){
				copy.matrixWorld = transformMatrixValue(part.matrixWorld, alignmentDelta);
			}
			return copy;
		});
	}

	function transformSerializedPartsList(partsSerialized, alignmentDelta){
		if(!Array.isArray(partsSerialized) || !alignmentDelta){
			return partsSerialized;
		}
		return partsSerialized.map(function(part){
			return transformSerializedPart(part, alignmentDelta);
		});
	}

	function transformIsometrieMetadata(target, alignmentDelta){
		if(!target || !alignmentDelta){
			return;
		}
		if(target._isometrieWorldMatrix){
			target._isometrieWorldMatrix = transformMatrixValue(target._isometrieWorldMatrix, alignmentDelta);
		}
		if(Array.isArray(target._isometrieParts)){
			target._isometrieParts = transformPartsWorld(target._isometrieParts, alignmentDelta);
		}
		if(Array.isArray(target._isometriePartsSerialized)){
			target._isometriePartsSerialized = transformSerializedPartsList(target._isometriePartsSerialized, alignmentDelta);
		}
	}

	function transformSerializedPart(part, alignmentDelta){
		if(!part || !alignmentDelta){
			return part;
		}
		var copy = clonePlain(part);
		if(copy.matrixWorld){
			copy.matrixWorld = transformMatrixValue(copy.matrixWorld, alignmentDelta);
		}
		if(copy.json){
			transformSerializedObjectEnvelope(copy.json, alignmentDelta);
		}
		return copy;
	}

	function transformSerializedObjectEnvelope(envelope, alignmentDelta){
		if(!envelope || !alignmentDelta){
			return;
		}
		transformIsometrieMetadata(envelope, alignmentDelta);
		if(envelope.object){
			if(envelope.object.matrix){
				envelope.object.matrix = transformMatrixValue(envelope.object.matrix, alignmentDelta);
			}
			transformIsometrieMetadata(envelope.object, alignmentDelta);
		}
		if(Array.isArray(envelope.objects)){
			for(var i = 0; i < envelope.objects.length; i++){
				transformSerializedObjectEnvelope(envelope.objects[i], alignmentDelta);
			}
		}
	}

	function adjustMetadata(partsWorld, partsSerialized, alignmentDelta){
		if(!alignmentDelta){
			return {
				partsWorld: partsWorld,
				partsSerialized: partsSerialized,
				alignmentDelta: null
			};
		}
		return {
			partsWorld: transformPartsWorld(partsWorld, alignmentDelta),
			partsSerialized: transformSerializedPartsList(partsSerialized, alignmentDelta),
			alignmentDelta: alignmentDelta
		};
	}

	THREE.ScholastiCADIsometrieMergeMetadataAlignment = {
		computeAlignmentDelta: computeAlignmentDelta,
		transformMatrixValue: transformMatrixValue,
		transformPartsWorld: transformPartsWorld,
		transformSerializedPartsList: transformSerializedPartsList,
		adjustMetadata: adjustMetadata
	};
})(typeof window !== "undefined" ? window : global);
