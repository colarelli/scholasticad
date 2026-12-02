// Placement helpers for insert-mode interactions
// This module attaches functions to the main $scope used by sugarcad.js
(function(){
	"use strict";

	window.attachInsertPlacement = function(scope){
		if(!scope){
			return;
		}

		// Applica preview semi-trasparente durante l'inserimento
		scope.applyInsertPreview = function(mesh){
			if(!mesh){
				return;
			}
			if(!mesh.userData){
				mesh.userData = {};
			}
			if(mesh.userData._insertPreviewActive){
				return;
			}
			var materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
			mesh.userData._insertPreviewOriginal = materials.map(function(mat){
				if(!mat){
					return null;
				}
				return {
					transparent: mat.transparent,
					opacity: mat.opacity,
					color: mat.color ? mat.color.clone() : null
				};
			});
			materials.forEach(function(mat){
				if(!mat){
					return;
				}
				mat.transparent = true;
				mat.opacity = 0.4;
			});
			mesh.userData._insertPreviewActive = true;
			scope.ensureInsertBottomMarker(mesh);
		};

		// Ripristina materiale e marker dopo l'inserimento
		scope.clearInsertPreview = function(mesh){
			if(!mesh || !mesh.userData || !mesh.userData._insertPreviewActive){
				return;
			}
			var materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
			var originals = mesh.userData._insertPreviewOriginal || [];
			materials.forEach(function(mat, idx){
				if(!mat){
					return;
				}
				var original = originals[idx];
				if(original){
					mat.transparent = original.transparent;
					mat.opacity = original.opacity;
					if(original.color){
						mat.color.copy(original.color);
					}
				}
			});
			if(mesh.userData._insertFaceColors){
				if(mesh.geometry && mesh.geometry.faces){
					for(var f = 0; f < mesh.geometry.faces.length; f++){
						var colorHex = mesh.userData._insertFaceColors[f];
						if(mesh.geometry.faces[f] && colorHex !== undefined){
							mesh.geometry.faces[f].color.setHex(colorHex);
						}
					}
					mesh.geometry.colorsNeedUpdate = true;
				}
				mesh.userData._insertFaceColors = null;
			}
			mesh.userData._insertPreviewActive = false;
		};

		// Cache colori facce per evidenziare la faccia "di sotto"
		scope.ensureInsertBottomMarker = function(mesh){
			if(!mesh || !mesh.geometry){
				return;
			}
			if(!mesh.userData){
				mesh.userData = {};
			}
			if(mesh.userData._insertFaceColors){
				return;
			}
			if(mesh.geometry && mesh.geometry.faces){
				mesh.userData._insertFaceColors = [];
				for(var f = 0; f < mesh.geometry.faces.length; f++){
					mesh.userData._insertFaceColors[f] = mesh.geometry.faces[f].color.getHex();
				}
			}
		};

		// Calcola l'offset della faccia di sotto (distanza dal centro lungo +Y locale)
		scope.getInsertBottomOffset = function(mesh){
			if(!mesh || !mesh.geometry){
				return 0;
			}
			mesh.geometry.computeBoundingBox();
			if(!mesh.geometry.boundingBox){
				return 0;
			}
			return -mesh.geometry.boundingBox.min.y;
		};

		// Evidenzia la faccia che tocca la superficie in base alla normale world
		scope.updateInsertBottomHighlight = function(mesh, worldNormal){
			if(!mesh || !mesh.geometry || !mesh.geometry.faces || !worldNormal){
				return;
			}
			scope.ensureInsertBottomMarker(mesh);
			if(!mesh.userData || !mesh.userData._insertFaceColors){
				return;
			}
			var localDir = worldNormal.clone().negate();
			var invQuat = mesh.quaternion.clone();
			if(invQuat.inverse){
				invQuat.inverse();
			}
			localDir.applyQuaternion(invQuat).normalize();
			var highlightHex = 0xf1c40f;
			for(var f = 0; f < mesh.geometry.faces.length; f++){
				var face = mesh.geometry.faces[f];
				if(!face || !face.normal){
					continue;
				}
				var dot = face.normal.dot(localDir);
				if(dot > 0.9){
					face.color.setHex(highlightHex);
				}else{
					face.color.setHex(mesh.userData._insertFaceColors[f]);
				}
			}
			mesh.geometry.colorsNeedUpdate = true;
		};
	};
})();
