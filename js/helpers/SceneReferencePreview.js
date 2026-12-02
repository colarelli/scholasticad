/**   Software di modellazione 3D ScholastiCAD
 *
 *    Utility condivisa per mostrare temporaneamente la scena principale
 *    nelle preview 3D dei mini-tool (hold-to-show).
 **/
(function(global){
	"use strict";

	function noop() {}

	function toArray(value) {
		return Array.isArray(value) ? value : [];
	}

	function SceneReferencePreview(options) {
		options = options || {};

		this.getScene = (typeof options.getScene === "function") ? options.getScene : function(){ return null; };
		this.getSceneObjects = (typeof options.getSceneObjects === "function") ? options.getSceneObjects : function(){ return []; };
		this.getSourceName = (typeof options.getSourceName === "function") ? options.getSourceName : function(){ return null; };
		this.isModifier = (typeof options.isModifier === "function") ? options.isModifier : function(){ return false; };
		this.render = (typeof options.render === "function") ? options.render : noop;

		this.nameSuffix = options.nameSuffix || "_scene_ref";
		this.materialTag = options.materialTag || "sceneReferencePreview";
		this.solidOpacity = (typeof options.solidOpacity === "number") ? options.solidOpacity : 0.28;
		this.holeOpacity = (typeof options.holeOpacity === "number") ? options.holeOpacity : 0.16;
		this.defaultColor = options.defaultColor || new THREE.Color("rgb(138,210,230)");

		this.references = [];
		this.hold = false;
	}

	SceneReferencePreview.prototype._safeRender = function() {
		try {
			this.render();
		} catch (e) {}
	};

	SceneReferencePreview.prototype._getMeshBaseColor = function(mesh) {
		if(!mesh) {
			return null;
		}
		if(mesh.originalHex) {
			if(typeof mesh.originalHex.getHex === "function") {
				return mesh.originalHex.clone();
			}
			if(typeof mesh.originalHex === "number") {
				return new THREE.Color().setHex(mesh.originalHex);
			}
			if(mesh.originalHex.r !== undefined) {
				return new THREE.Color(mesh.originalHex.r, mesh.originalHex.g, mesh.originalHex.b);
			}
		}
		if(mesh.material) {
			if(Array.isArray(mesh.material)) {
				for(var i = 0; i < mesh.material.length; i++) {
					if(mesh.material[i] && mesh.material[i].color) {
						return mesh.material[i].color.clone();
					}
				}
			} else if(mesh.material.color) {
				return mesh.material.color.clone();
			}
		}
		return null;
	};

	SceneReferencePreview.prototype._applyReferenceMaterial = function(mat, color, isHole) {
		if(!mat) {
			return;
		}
		var fallbackColor = this.defaultColor.clone ? this.defaultColor.clone() : this.defaultColor;
		if(mat.color) {
			mat.color.copy(color || fallbackColor);
		}
		mat.transparent = true;
		mat.opacity = isHole ? this.holeOpacity : this.solidOpacity;
		mat.depthWrite = false;
		mat.visible = true;
		if(mat.emissive && typeof mat.emissive.setHex === "function") {
			mat.emissive.setHex(0x000000);
		}
		if(mat.specular && typeof mat.specular.setHex === "function") {
			mat.specular.setHex(0x000000);
		}
		if(typeof mat.shininess === "number") {
			mat.shininess = 0;
		}
		if(mat.type === "MeshLambertMaterial" || mat.type === "MeshPhongMaterial") {
			mat.flatShading = true;
		}
		mat.side = THREE.FrontSide;
		mat.userData = mat.userData || {};
		mat.userData[this.materialTag] = true;
		mat.needsUpdate = true;
	};

	SceneReferencePreview.prototype._buildReferenceMaterialSet = function(sourceMaterial, color, isHole) {
		if(!sourceMaterial) {
			var fallback = new THREE.MeshLambertMaterial({ color: color || this.defaultColor });
			this._applyReferenceMaterial(fallback, color, isHole);
			return fallback;
		}

		if(Array.isArray(sourceMaterial)) {
			var multi = [];
			for(var i = 0; i < sourceMaterial.length; i++) {
				var sourceMat = sourceMaterial[i];
				var clonedMat = sourceMat && sourceMat.clone ? sourceMat.clone() : new THREE.MeshLambertMaterial({ color: color || this.defaultColor });
				this._applyReferenceMaterial(clonedMat, color, isHole);
				multi.push(clonedMat);
			}
			return multi;
		}

		var single = sourceMaterial.clone ? sourceMaterial.clone() : new THREE.MeshLambertMaterial({ color: color || this.defaultColor });
		this._applyReferenceMaterial(single, color, isHole);
		return single;
	};

	SceneReferencePreview.prototype._cloneSceneObject = function(sceneObj) {
		if(!sceneObj || !sceneObj.isMesh || !sceneObj.geometry) {
			return null;
		}

		var refClone = sceneObj.clone(true);
		refClone.name = (sceneObj.name || "scene") + this.nameSuffix;
		refClone.userData = refClone.userData || {};
		refClone.userData.sceneReferencePreviewObject = true;

		sceneObj.updateMatrixWorld(true);
		var pos = new THREE.Vector3();
		var quat = new THREE.Quaternion();
		var scl = new THREE.Vector3();
		sceneObj.matrixWorld.decompose(pos, quat, scl);
		refClone.position.copy(pos);
		refClone.quaternion.copy(quat);
		refClone.scale.copy(scl);
		refClone.updateMatrixWorld(true);

		var self = this;
		refClone.traverse(function(child){
			if(!child) {
				return;
			}
			if(child.isMesh) {
				var baseColor = self._getMeshBaseColor(child) || self._getMeshBaseColor(sceneObj) || self.defaultColor;
				var isHole = !!(child.hole || sceneObj.hole);
				child.material = self._buildReferenceMaterialSet(child.material, baseColor, isHole);
				child.castShadow = false;
				child.receiveShadow = false;
				child.renderOrder = 1;
			} else if(child.isLine || child.isLineSegments || child.isPoints || child.isSprite) {
				child.visible = false;
			}
		});

		return refClone;
	};

	SceneReferencePreview.prototype.show = function() {
		if(this.hold) {
			return false;
		}

		var scene = this.getScene();
		var sceneObjects = toArray(this.getSceneObjects());
		if(!scene || sceneObjects.length === 0) {
			return false;
		}

		this.hold = true;
		var sourceName = this.getSourceName();
		var hasClones = false;

		for(var i = 0; i < sceneObjects.length; i++) {
			var sceneObj = sceneObjects[i];
			if(!sceneObj || !sceneObj.isMesh || !sceneObj.geometry) {
				continue;
			}
			if(sceneObj.visible === false) {
				continue;
			}
			if(sourceName && sceneObj.name === sourceName) {
				continue;
			}
			try {
				if(this.isModifier(sceneObj)) {
					continue;
				}
			} catch (e) {}

			var refClone = this._cloneSceneObject(sceneObj);
			if(!refClone) {
				continue;
			}

			hasClones = true;
			this.references.push(refClone);
			scene.add(refClone);
		}

		if(!hasClones) {
			this.hold = false;
		}
		this._safeRender();
		return hasClones;
	};

	SceneReferencePreview.prototype.hide = function() {
		var scene = this.getScene();
		if(this.references.length === 0) {
			this.hold = false;
			this._safeRender();
			return false;
		}

		for(var i = 0; i < this.references.length; i++) {
			var refObj = this.references[i];
			if(!refObj) {
				continue;
			}
			if(scene) {
				scene.remove(refObj);
			}

			var materialTag = this.materialTag;
			refObj.traverse(function(child){
				if(!child || !child.material) {
					return;
				}
				if(Array.isArray(child.material)) {
					for(var m = 0; m < child.material.length; m++) {
						var mat = child.material[m];
						if(mat && mat.userData && mat.userData[materialTag] && typeof mat.dispose === "function") {
							mat.dispose();
						}
					}
				} else if(child.material.userData && child.material.userData[materialTag] && typeof child.material.dispose === "function") {
					child.material.dispose();
				}
			});
		}

		this.references = [];
		this.hold = false;
		this._safeRender();
		return true;
	};

	SceneReferencePreview.prototype.dispose = function() {
		this.hide();
	};

	global.SceneReferencePreview = SceneReferencePreview;
})(window);
