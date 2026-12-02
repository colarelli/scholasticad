/** Selection bloom manager (real UnrealBloomPass integration) */
(function(global){
	"use strict";

	global.SelectionBloomManager = {
		attach: function($scope){
			if(!$scope){
				return;
			}

			$scope.selectionBloomEnabled = true;
			$scope.selectionBloomStrength = 1.35;
			$scope.selectionBloomRadius = 0.6;
			$scope.selectionBloomThreshold = 0.3;
			$scope.selectionBloomBlendStrength = 0.8;

			$scope.selectionBloomLayer = new THREE.Layers();
			$scope.selectionBloomLayer.set(1);
			$scope.selectionBloomDarkMeshMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
			$scope.selectionBloomDarkLineMaterial = new THREE.LineBasicMaterial({ color: 0x000000 });
			$scope.selectionBloomDarkPointsMaterial = new THREE.PointsMaterial({ color: 0x000000, size: 1, sizeAttenuation: true });
			$scope.selectionBloomDarkSpriteMaterial = new THREE.SpriteMaterial({ color: 0x000000 });
			$scope.selectionBloomCachedMaterials = {};
			$scope.selectionBloomTargetUuids = {};

			$scope.getSelectionBloomDarkMaterial = function(obj){
				if(obj.isLine || obj.isLineSegments || obj.isLineLoop){
					return $scope.selectionBloomDarkLineMaterial;
				}
				if(obj.isPoints){
					return $scope.selectionBloomDarkPointsMaterial;
				}
				if(obj.isSprite){
					return $scope.selectionBloomDarkSpriteMaterial;
				}
				return $scope.selectionBloomDarkMeshMaterial;
			};

			$scope.darkenNonBloomedForSelection = function(obj){
				if(!obj || !obj.material){
					return;
				}
				if($scope.selectionBloomLayer.test(obj.layers) === false){
					$scope.selectionBloomCachedMaterials[obj.uuid] = obj.material;
					var darkMat = $scope.getSelectionBloomDarkMaterial(obj);
					if(Array.isArray(obj.material)){
						var darkArray = [];
						for(var i = 0; i < obj.material.length; i++){
							darkArray.push(darkMat);
						}
						obj.material = darkArray;
					}else{
						obj.material = darkMat;
					}
				}
			};

			$scope.restoreSelectionBloomMaterial = function(obj){
				if(!obj){
					return;
				}
				if($scope.selectionBloomCachedMaterials[obj.uuid]){
					obj.material = $scope.selectionBloomCachedMaterials[obj.uuid];
					delete $scope.selectionBloomCachedMaterials[obj.uuid];
				}
			};

			$scope.updateSelectionBloomTargets = function(){
				if(!$scope.scene){
					return;
				}

				_.each(_.keys($scope.selectionBloomTargetUuids), function(uuid){
					var oldObj = $scope.scene.getObjectByProperty("uuid", uuid);
					if(oldObj && oldObj.layers){
						oldObj.layers.disable(1);
					}
				});
				$scope.selectionBloomTargetUuids = {};

				if(!$scope.selectionBloomEnabled){
					return;
				}

				var targets = $scope.getOutlineSelectionTargets ? $scope.getOutlineSelectionTargets($scope.selectedObjects) : [];
				_.each(targets, function(mesh){
					if(!mesh || !mesh.isMesh || !mesh.layers){
						return;
					}
					// Evita bloom su solidi "vuoti" (hole): genera artefatti visivi con trasparenze.
					if(mesh.hole){
						mesh.layers.disable(1);
						return;
					}
					mesh.layers.enable(1);
					$scope.selectionBloomTargetUuids[mesh.uuid] = true;
				});
			};

			$scope.initSelectionBloom = function(){
				if(!$scope.renderer || !$scope.scene || !$scope.camera){
					return false;
				}

				if(!THREE.EffectComposer || !THREE.RenderPass || !THREE.ShaderPass || !THREE.UnrealBloomPass){
					console.warn("[SelectionBloom] UnrealBloom non disponibile.");
					$scope.selectionBloomEnabled = false;
					return false;
				}

				var size = $scope.renderer.getDrawingBufferSize ? $scope.renderer.getDrawingBufferSize() : { width: $("#draw-area").width(), height: $("#draw-area").height() };
				var width = size.width || size.x || $("#draw-area").width();
				var height = size.height || size.y || $("#draw-area").height();

				// Pass separati: bloom su fondo nero, final con fondo/scena normali.
				$scope.selectionBloomScenePass = new THREE.RenderPass(
					$scope.scene,
					$scope.camera,
					undefined,
					new THREE.Color(0x000000),
					1.0
				);
				$scope.selectionBloomPass = new THREE.UnrealBloomPass(
					new THREE.Vector2(width, height),
					$scope.selectionBloomStrength,
					$scope.selectionBloomRadius,
					$scope.selectionBloomThreshold
				);
				$scope.selectionBloomPass.renderToScreen = false;

				$scope.selectionBloomComposer = new THREE.EffectComposer($scope.renderer);
				$scope.selectionBloomComposer.renderToScreen = false;
				$scope.selectionBloomComposer.addPass($scope.selectionBloomScenePass);
				$scope.selectionBloomComposer.addPass($scope.selectionBloomPass);

				$scope.selectionBloomMixPass = new THREE.ShaderPass(
					new THREE.ShaderMaterial({
						uniforms: {
							baseTexture: { value: null },
							bloomTexture: { value: $scope.selectionBloomComposer.renderTarget2.texture },
							bloomStrength: { value: $scope.selectionBloomBlendStrength }
						},
						vertexShader: [
							"varying vec2 vUv;",
							"void main(){",
							"	vUv = uv;",
							"	gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);",
							"}"
						].join("\n"),
						fragmentShader: [
							"uniform sampler2D baseTexture;",
							"uniform sampler2D bloomTexture;",
							"uniform float bloomStrength;",
							"varying vec2 vUv;",
							"void main(){",
							"	gl_FragColor = texture2D(baseTexture, vUv) + texture2D(bloomTexture, vUv) * bloomStrength;",
							"}"
						].join("\n")
					}),
					"baseTexture"
				);
				$scope.selectionBloomMixPass.needsSwap = true;
				$scope.selectionBloomMixPass.renderToScreen = true;

				$scope.selectionBloomFinalScenePass = new THREE.RenderPass($scope.scene, $scope.camera);
				$scope.selectionBloomFinalComposer = new THREE.EffectComposer($scope.renderer);
				$scope.selectionBloomFinalComposer.addPass($scope.selectionBloomFinalScenePass);
				$scope.selectionBloomFinalComposer.addPass($scope.selectionBloomMixPass);

				$scope.updateSelectionBloomTargets();
				$scope.updateSelectionBloomSize(width, height);
				console.log("[SelectionBloom] UnrealBloom inizializzato", { width: width, height: height });
				return true;
			};

			$scope.updateSelectionBloomSize = function(width, height){
				if(!$scope.selectionBloomEnabled){
					return;
				}
				var w = width || $("#draw-area").width();
				var h = height || $("#draw-area").height();
				if($scope.selectionBloomComposer){
					$scope.selectionBloomComposer.setSize(w, h);
				}
				if($scope.selectionBloomFinalComposer){
					$scope.selectionBloomFinalComposer.setSize(w, h);
				}
				if($scope.selectionBloomPass && typeof $scope.selectionBloomPass.setSize === "function"){
					$scope.selectionBloomPass.setSize(w, h);
				}
				if(
					$scope.selectionBloomMixPass &&
					$scope.selectionBloomMixPass.material &&
					$scope.selectionBloomMixPass.material.uniforms &&
					$scope.selectionBloomMixPass.material.uniforms.bloomTexture &&
					$scope.selectionBloomComposer &&
					$scope.selectionBloomComposer.renderTarget2
				){
					$scope.selectionBloomMixPass.material.uniforms.bloomTexture.value = $scope.selectionBloomComposer.renderTarget2.texture;
				}
			};

			$scope.renderSelectionBloom = function(){
				if(
					!$scope.selectionBloomEnabled ||
					!$scope.selectionBloomComposer ||
					!$scope.selectionBloomFinalComposer
				){
					return false;
				}
				if(_.keys($scope.selectionBloomTargetUuids).length <= 0){
					return false;
				}

				$scope.selectionBloomPass.threshold = $scope.selectionBloomThreshold;
				$scope.selectionBloomPass.strength = $scope.selectionBloomStrength;
				$scope.selectionBloomPass.radius = $scope.selectionBloomRadius;
				if($scope.selectionBloomMixPass && $scope.selectionBloomMixPass.material && $scope.selectionBloomMixPass.material.uniforms){
					$scope.selectionBloomMixPass.material.uniforms.bloomStrength.value = $scope.selectionBloomBlendStrength;
				}

				$scope.scene.traverse($scope.darkenNonBloomedForSelection);
				$scope.selectionBloomComposer.render();
				$scope.scene.traverse($scope.restoreSelectionBloomMaterial);
				$scope.selectionBloomFinalComposer.render();
				return true;
			};
		}
	};
})(window);
