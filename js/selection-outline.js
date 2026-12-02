/** Selection outline manager (silhouette-only, no internal edges) */
(function(global){
	"use strict";

	function round3(v){
		return Math.round(v * 1000) / 1000;
	}

	function weldGeometryByTolerance(geometry, tolerance){
		if(!geometry || !geometry.vertices || !geometry.faces){
			return;
		}

		var tol = Math.max(tolerance || 1e-4, 1e-9);
		var inv = 1 / tol;
		var oldVertices = geometry.vertices;
		var newVertices = [];
		var remap = new Array(oldVertices.length);
		var buckets = {};
		var i;

		for(i = 0; i < oldVertices.length; i++){
			var v = oldVertices[i];
			if(!v){
				remap[i] = -1;
				continue;
			}
			var qx = Math.round(v.x * inv);
			var qy = Math.round(v.y * inv);
			var qz = Math.round(v.z * inv);
			var key = qx + "|" + qy + "|" + qz;
			if(typeof buckets[key] === "undefined"){
				buckets[key] = newVertices.length;
				newVertices.push(v.clone ? v.clone() : new THREE.Vector3(v.x, v.y, v.z));
			}
			remap[i] = buckets[key];
		}

		var newFaces = [];
		for(i = 0; i < geometry.faces.length; i++){
			var face = geometry.faces[i];
			var a = remap[face.a];
			var b = remap[face.b];
			var c = remap[face.c];
			if(a < 0 || b < 0 || c < 0 || a === b || b === c || c === a){
				continue;
			}
			newFaces.push(new THREE.Face3(a, b, c));
		}

		geometry.vertices = newVertices;
		geometry.faces = newFaces;
		if(typeof geometry.verticesNeedUpdate !== "undefined"){
			geometry.verticesNeedUpdate = true;
		}
		if(typeof geometry.elementsNeedUpdate !== "undefined"){
			geometry.elementsNeedUpdate = true;
		}
	}

	function computeGeometrySignature(geometry){
		if(!geometry){
			return "none";
		}

		var bbox = null;
		if(geometry.computeBoundingBox){
			geometry.computeBoundingBox();
			bbox = geometry.boundingBox;
		}

		var min = bbox ? bbox.min : {x:0,y:0,z:0};
		var max = bbox ? bbox.max : {x:0,y:0,z:0};

		if(geometry.isGeometry){
			return [
				"G",
				geometry.vertices ? geometry.vertices.length : 0,
				geometry.faces ? geometry.faces.length : 0,
				round3(min.x), round3(min.y), round3(min.z),
				round3(max.x), round3(max.y), round3(max.z)
			].join("|");
		}

		var posCount = (geometry.attributes && geometry.attributes.position) ? geometry.attributes.position.count : 0;
		var idxCount = geometry.index ? geometry.index.count : 0;
		return [
			"B",
			posCount,
			idxCount,
			round3(min.x), round3(min.y), round3(min.z),
			round3(max.x), round3(max.y), round3(max.z)
		].join("|");
	}

	function cloneShellGeometry(sourceGeometry){
		if(!sourceGeometry){
			return null;
		}
		var shellGeometry = sourceGeometry.clone ? sourceGeometry.clone() : null;
		if(!shellGeometry){
			return null;
		}
		if(shellGeometry.isBufferGeometry){
			shellGeometry = new THREE.Geometry().fromBufferGeometry(shellGeometry);
		}
		if(shellGeometry.isGeometry){
			if(shellGeometry.computeBoundingBox){
				shellGeometry.computeBoundingBox();
			}
			var bbox = shellGeometry.boundingBox;
			var dx = bbox ? (bbox.max.x - bbox.min.x) : 0;
			var dy = bbox ? (bbox.max.y - bbox.min.y) : 0;
			var dz = bbox ? (bbox.max.z - bbox.min.z) : 0;
			var diag = Math.sqrt(dx * dx + dy * dy + dz * dz);
			var weldTol = Math.max((diag || 1) * 1e-5, 1e-4);
			weldGeometryByTolerance(shellGeometry, weldTol);

			if(typeof shellGeometry.mergeVertices === "function"){
				shellGeometry.mergeVertices();
			}
			shellGeometry.computeFaceNormals();
			shellGeometry.computeVertexNormals();
			shellGeometry.computeBoundingBox();
			shellGeometry.computeBoundingSphere();
		}else if(shellGeometry.isBufferGeometry && !shellGeometry.attributes.normal){
			shellGeometry.computeVertexNormals();
			shellGeometry.computeBoundingBox();
			shellGeometry.computeBoundingSphere();
		}
		return shellGeometry;
	}

	global.SelectionOutlineManager = {
		attach: function($scope){
			if(!$scope){
				return;
			}

			if(typeof $scope.selectionOutlineEnabled === "undefined"){
				$scope.selectionOutlineEnabled = true;
			}
			if(typeof $scope.selectionOutlineThicknessPx === "undefined"){
				$scope.selectionOutlineThicknessPx = 4.0;
			}
			if(typeof $scope.selectionOutlineOpacity === "undefined"){
				$scope.selectionOutlineOpacity = 0.9;
			}
			if(typeof $scope.selectionOutlineColorHex === "undefined"){
				$scope.selectionOutlineColorHex = "#ff00ff";
			}
			if(!$scope.selectionEdgeHelpers){
				$scope.selectionEdgeHelpers = {};
			}

			$scope.getOutlineSelectionTargets = function(objects){
				var targets = [];
				var seen = {};

				function collectMeshTargets(object){
					if(!object){
						return;
					}
					if(object.isMesh){
						if(!seen[object.uuid]){
							seen[object.uuid] = true;
							targets.push(object);
						}
						return;
					}
					if(object.children && object.children.length > 0){
						_.each(object.children, function(child){
							collectMeshTargets(child);
						});
					}
				}

				_.each(objects || [], function(object){
					collectMeshTargets(object);
				});

				return targets;
			};

			$scope.updateSelectionOutline = function(){
				// OutlinePass disattivato: silhouette custom per solo contorno esterno.
				if($scope.outlinePass){
					$scope.outlinePass.selectedObjects = [];
				}
			};

			$scope.createSelectionSilhouetteMaterial = function(){
				return new THREE.ShaderMaterial({
					uniforms: {
						outlineColor: { value: new THREE.Color($scope.selectionOutlineColorHex || "#ff00ff") },
						outlineOpacity: { value: $scope.selectionOutlineOpacity || 0.9 },
						outlineThickness: { value: Math.max($scope.selectionOutlineThicknessPx || 3.0, 0.0) },
						viewport: { value: new THREE.Vector2(1, 1) }
					},
					vertexShader: [
						"uniform float outlineThickness;",
						"uniform vec2 viewport;",
						"void main(){",
						"	vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
						"	vec4 clipCenter = projectionMatrix * modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);",
						"	vec2 ndcPos = clipPos.xy / max(abs(clipPos.w), 1e-5);",
						"	vec2 ndcCenter = clipCenter.xy / max(abs(clipCenter.w), 1e-5);",
						"	vec2 projectedDir = ndcPos - ndcCenter;",
						"	float projectedLen = length(projectedDir);",
						"	if(projectedLen > 1e-5){",
						"		projectedDir /= projectedLen;",
						"	}else{",
						"		projectedDir = vec2(0.0, 1.0);",
						"	}",
						"	vec2 pixelToNdc = vec2(2.0 / max(viewport.x, 1.0), 2.0 / max(viewport.y, 1.0));",
						"	clipPos.xy += projectedDir * (outlineThickness * pixelToNdc) * clipPos.w;",
						"	gl_Position = clipPos;",
						"}"
					].join("\n"),
					fragmentShader: [
						"uniform vec3 outlineColor;",
						"uniform float outlineOpacity;",
						"void main(){",
						"	gl_FragColor = vec4(outlineColor, outlineOpacity);",
						"}"
					].join("\n"),
					side: THREE.BackSide,
					transparent: true,
					depthTest: true,
					depthWrite: false,
					polygonOffset: true,
					// Spinge il guscio dietro la mesh selezionata per evitare linee interne.
					polygonOffsetFactor: 2,
					polygonOffsetUnits: 2
				});
			};

			$scope.removeSelectionEdgeHelper = function(meshUuid){
				var helper = $scope.selectionEdgeHelpers[meshUuid];
				if(!helper){
					return;
				}
				if(helper.parent){
					helper.parent.remove(helper);
				}
				helper.traverse(function(child){
					if(child && child.geometry && child.userData && child.userData.ownsGeometry){
						child.geometry.dispose();
					}
					if(child && child.material){
						child.material.dispose();
					}
				});
				delete $scope.selectionEdgeHelpers[meshUuid];
			};

			$scope.syncSelectionEdgeHelpers = function(){
				if(!$scope.selectionOutlineEnabled){
					_.each(_.keys($scope.selectionEdgeHelpers), function(meshUuid){
						$scope.removeSelectionEdgeHelper(meshUuid);
					});
					return;
				}

				if(!$scope.scene){
					return;
				}

				var selectedMeshes = $scope.getOutlineSelectionTargets($scope.selectedObjects);
				var selectedMap = {};

				_.each(selectedMeshes, function(mesh){
					if(!mesh || !mesh.geometry || mesh.geometry.type === "ModifierGeometry"){
						return;
					}
					selectedMap[mesh.uuid] = mesh;

					var helper = $scope.selectionEdgeHelpers[mesh.uuid];
					if(!helper || helper.userData.sourceGeometryId !== mesh.geometry.id){
						if(helper){
							$scope.removeSelectionEdgeHelper(mesh.uuid);
						}

						helper = new THREE.Group();
						helper.frustumCulled = false;
						helper.renderOrder = 1000;
						helper.matrixAutoUpdate = false;
						helper.userData.sourceMeshUuid = mesh.uuid;
						helper.userData.sourceGeometryId = mesh.geometry.id;
						helper.userData.sourceGeometrySignature = computeGeometrySignature(mesh.geometry);
						helper.raycast = function(){ return null; };

						var shellGeometry = cloneShellGeometry(mesh.geometry);
						if(!shellGeometry){
							return;
						}

						var shellMaterial = $scope.createSelectionSilhouetteMaterial();
						var shellMesh = new THREE.Mesh(shellGeometry, shellMaterial);
						shellMesh.scale.set(1, 1, 1);
						shellMesh.matrixAutoUpdate = true;
						shellMesh.frustumCulled = false;
						shellMesh.renderOrder = 1200;
						shellMesh.raycast = function(){ return null; };
						shellMesh.userData.ownsGeometry = true;
						helper.add(shellMesh);
						helper.userData.shellMesh = shellMesh;

						$scope.scene.add(helper);
						$scope.selectionEdgeHelpers[mesh.uuid] = helper;
					}
				});

				_.each(_.keys($scope.selectionEdgeHelpers), function(meshUuid){
					if(!selectedMap[meshUuid]){
						$scope.removeSelectionEdgeHelper(meshUuid);
					}
				});

				$scope.updateSelectionEdgeHelpersTransforms();
			};

			$scope.updateSelectionEdgeHelpersTransforms = function(){
				var pos = new THREE.Vector3();
				var quat = new THREE.Quaternion();
				var scale = new THREE.Vector3();
				// Importante: se la scala/rotazione arriva da editing numerico quote/maniglie,
				// il parent (SelectionGroup) può avere matrixWorld non ancora propagata in questo frame.
				// Forziamo qui l'update per evitare outline fucsia con dimensione "vecchia".
				if($scope.scene && typeof $scope.scene.updateMatrixWorld === "function"){
					$scope.scene.updateMatrixWorld(true);
				}
				var drawingBufferSize = ($scope.renderer && $scope.renderer.getDrawingBufferSize) ? $scope.renderer.getDrawingBufferSize() : null;
				var viewportW = drawingBufferSize ? (drawingBufferSize.width || drawingBufferSize.x) : $("#draw-area").width();
				var viewportH = drawingBufferSize ? (drawingBufferSize.height || drawingBufferSize.y) : $("#draw-area").height();
				var outlineThickness = Math.max($scope.selectionOutlineThicknessPx || 3.0, 0.0);
				var outlineOpacity = Math.max(Math.min($scope.selectionOutlineOpacity || 0.9, 1.0), 0.0);
				var outlineColor = new THREE.Color($scope.selectionOutlineColorHex || "#ff00ff");

				_.each($scope.selectionEdgeHelpers, function(helper, meshUuid){
					if(!helper){
						return;
					}

					var mesh = $scope.scene.getObjectByProperty("uuid", meshUuid);
					if(!mesh || !mesh.geometry){
						$scope.removeSelectionEdgeHelper(meshUuid);
						return;
					}

					// Fix: se la geometria cambia in-place (es. scale applicata alla geometry),
					// rigenera il guscio silhouette, evitando outline "gigante" con dimensioni stale.
					var signature = computeGeometrySignature(mesh.geometry);
					if(helper.userData.sourceGeometrySignature !== signature){
						var shell = helper.userData.shellMesh;
						if(shell){
							var rebuiltGeometry = cloneShellGeometry(mesh.geometry);
							if(rebuiltGeometry){
								if(shell.geometry && shell.userData && shell.userData.ownsGeometry){
									shell.geometry.dispose();
								}
								shell.geometry = rebuiltGeometry;
								shell.userData.ownsGeometry = true;
							}
						}
						helper.userData.sourceGeometrySignature = signature;
						helper.userData.sourceGeometryId = mesh.geometry.id;
					}

					mesh.matrixWorld.decompose(pos, quat, scale);
					helper.matrix.compose(pos, quat, scale);
					helper.matrixWorldNeedsUpdate = true;

					helper.traverse(function(child){
						if(!child || !child.material || !child.material.uniforms){
							return;
						}
						var uniforms = child.material.uniforms;
						if(uniforms.viewport && uniforms.viewport.value){
							uniforms.viewport.value.set(Math.max(viewportW, 1), Math.max(viewportH, 1));
						}
						if(uniforms.outlineThickness){
							uniforms.outlineThickness.value = outlineThickness;
						}
						if(uniforms.outlineOpacity){
							uniforms.outlineOpacity.value = outlineOpacity;
						}
						if(uniforms.outlineColor && uniforms.outlineColor.value){
							uniforms.outlineColor.value.copy(outlineColor);
						}
					});
				});
			};
		}
	};
})(window);
