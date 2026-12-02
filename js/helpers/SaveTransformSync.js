/**
 * ScholastiCAD save/load transform helpers.
 *
 * Production helper intentionally kept free of Angular/$scope/DOM dependencies
 * so the same pose-sync contract can be used by sugarcad.js and headless tests.
 */
(function(root) {
	"use strict";

	var THREERef = root.THREE;
	if(!THREERef) {
		return;
	}

	function ensureRawTransform(object) {
		if(!object) {
			return null;
		}
		if(!object.rawTransform) {
			object.rawTransform = {
				rotation: new THREERef.Euler(0, 0, 0, "XYZ"),
				scale: new THREERef.Vector3(1, 1, 1),
				translation: new THREERef.Vector3(0, 0, 0)
			};
		}
		if(!object.rawTransform.rotation) {
			object.rawTransform.rotation = new THREERef.Euler(0, 0, 0, "XYZ");
		}
		if(!object.rawTransform.scale) {
			object.rawTransform.scale = new THREERef.Vector3(1, 1, 1);
		}
		if(!object.rawTransform.translation) {
			object.rawTransform.translation = new THREERef.Vector3(0, 0, 0);
		}
		return object.rawTransform;
	}

	function syncObjectPoseForSave(object) {
		if(!object) {
			return null;
		}
		if(object._isometrieMerge && object._isometrieWorldMatrix && object._isometrieWorldMatrix.elements && object.updateMatrixWorld) {
			if(object.updateMatrix) {
				object.updateMatrix();
			}
			object.updateMatrixWorld(true);
			object._isometrieWorldMatrix = object.matrixWorld.clone();
		}
		var rawTransform = ensureRawTransform(object);
		if(object.updateMatrixWorld) {
			object.updateMatrixWorld(true);
		}
		rawTransform.translation.copy(object.position || new THREERef.Vector3());
		rawTransform.rotation.copy(object.rotation || new THREERef.Euler(0, 0, 0, "XYZ"));
		rawTransform.scale.copy(object.scale || new THREERef.Vector3(1, 1, 1));
		return rawTransform;
	}

	function serializeRawTransform(rawTransform) {
		if(!rawTransform) {
			return null;
		}
		var rotation = rawTransform.rotation || new THREERef.Euler(0, 0, 0, "XYZ");
		var scale = rawTransform.scale || new THREERef.Vector3(1, 1, 1);
		var translation = rawTransform.translation || new THREERef.Vector3(0, 0, 0);
		return {
			rotation: {
				_x: rotation._x !== undefined ? rotation._x : rotation.x || 0,
				_y: rotation._y !== undefined ? rotation._y : rotation.y || 0,
				_z: rotation._z !== undefined ? rotation._z : rotation.z || 0,
				_order: rotation._order || rotation.order || "XYZ"
			},
			scale: {
				x: scale.x,
				y: scale.y,
				z: scale.z
			},
			translation: {
				x: translation.x,
				y: translation.y,
				z: translation.z
			}
		};
	}

	function restoreRawTransform(serialized) {
		if(!serialized || !serialized.rotation || !serialized.scale || !serialized.translation) {
			return null;
		}
		return {
			rotation: new THREERef.Euler(
				serialized.rotation._x !== undefined ? serialized.rotation._x : serialized.rotation.x || 0,
				serialized.rotation._y !== undefined ? serialized.rotation._y : serialized.rotation.y || 0,
				serialized.rotation._z !== undefined ? serialized.rotation._z : serialized.rotation.z || 0,
				serialized.rotation._order || serialized.rotation.order || "XYZ"
			),
			scale: new THREERef.Vector3(
				serialized.scale.x,
				serialized.scale.y,
				serialized.scale.z
			),
			translation: new THREERef.Vector3(
				serialized.translation.x,
				serialized.translation.y,
				serialized.translation.z
			)
		};
	}

	THREERef.ScholastiCADSaveTransform = {
		ensureRawTransform: ensureRawTransform,
		syncObjectPoseForSave: syncObjectPoseForSave,
		serializeRawTransform: serializeRawTransform,
		restoreRawTransform: restoreRawTransform
	};
})(typeof window !== "undefined" ? window : global);
