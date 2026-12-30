/**   Software di modellazione 3D ScholastiCAD
 *    
 *    Basato su: SugarCAD - Copyright (C) 2017 Alessandro Ferrini (INDIRE) - a.ferrini@indire.it
 *    ScholastiCAD - Copyright (C) 2026 Stefano Colarelli - stefano.colarelli@educational.city
 *    Licenza: GNU Affero General Public License v3
 *    Vedi LIBRERIE_E_LICENZE.md per dettagli completi su licenze e riferimenti
 *
 *    This program is free software: you can redistribute it and/or modify
 *    it under the terms of the GNU Affero General Public License as
 *    published by the Free Software Foundation, either version 3 of the
 *    License, or (at your option) any later version.
 *
 *    This program is distributed in the hope that it will be useful,
 *    but WITHOUT ANY WARRANTY; without even the implied warranty of
 *    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *    GNU Affero General Public License for more details.
 *
 *    You should have received a copy of the GNU Affero General Public License
 *    along with this program.  If not, see <http://www.gnu.org/licenses/>.
**/

// The worker takes the version of this file: without it the browser would keep an old copy after a release.
var blocklyAssetVersion = new URL(document.currentScript.src).search;

if(typeof window.sugarcadBlocklyDomToAst !== "function"){
	window.sugarcadBlocklyDomToAst = function(domRoot){
		function serializeNode(node){
			if(!node){
				return null;
			}
			if(node.nodeType === 3 || node.nodeType === 4){
				return {
					nodeType: node.nodeType,
					textContent: node.nodeValue || ""
				};
			}
			if(node.nodeType !== 1){
				return null;
			}

			var attrs = {};
			if(node.attributes && node.attributes.length){
				for(var a=0; a<node.attributes.length; a++){
					var attr = node.attributes[a];
					if(attr && attr.name){
						attrs[attr.name] = attr.value;
					}
				}
			}

			var children = [];
			if(node.childNodes && node.childNodes.length){
				for(var c=0; c<node.childNodes.length; c++){
					var childAst = serializeNode(node.childNodes[c]);
					if(childAst){
						children.push(childAst);
					}
				}
			}

			return {
				nodeType: 1,
				tagName: node.tagName,
				attributes: attrs,
				textContent: node.textContent || "",
				childNodes: children
			};
		}

		return serializeNode(domRoot);
	};
}

sugarcadApp.controller('blocklyGeometryController',function($scope, $rootScope,localStorageService,$timeout){

	function t(key, options) {
		return ScholastiCADI18n.t("blocklyTool." + key, options);
	}

	var BLOCKLY_DEFAULT_SHAPE_NAME = "Blockly";

	function resolvedShapeName() {
		var name = ($scope.geometryProperties.name || "").trim();
		return name || BLOCKLY_DEFAULT_SHAPE_NAME;
	}

	function applyToolboxLocale(locale) {
		var blocklyLocale = ScholastiCADBlocklyI18n.applyVendor(locale);
		if (!blocklyLocale) { return false; }
		var toolbox = document.getElementById("toolbox");
		if (!toolbox) { return blocklyLocale; }
		Array.prototype.forEach.call(toolbox.querySelectorAll("[data-blockly-category]"), function (category) {
			category.setAttribute("name", ScholastiCADBlocklyI18n.category(category.getAttribute("data-blockly-category")));
		});
		return blocklyLocale;
	}

	function workspaceXml(workspace) {
		return Blockly.Xml.domToText(Blockly.Xml.workspaceToDom(workspace));
	}

	function injectWorkspace(xmlText, metrics, locale) {
		var localeMetadata = ScholastiCADI18n.getLocaleMetadata(locale || ScholastiCADI18n.getLocale());
		$scope.workspace = Blockly.inject(document.getElementById('userdefined-blocks'), {
			media: 'lib/blockly/lib/blockly/media/', sound: false, collapse: false,
			toolbox: document.getElementById('toolbox'),
			zoom: { controls: true, wheel: true, startScale: 0.9, maxScale: 3, minScale: 0.3, scaleSpeed: 1.1 },
			sounds: false, trashcan: true, rtl: localeMetadata.dir === "rtl"
		});
		if (xmlText) { Blockly.Xml.domToWorkspace(ScholastiCADLegacyTextFonts.workspace(Blockly.Xml.textToDom(xmlText)), $scope.workspace); }
		if (metrics && metrics.scale) { $scope.workspace.setScale(metrics.scale); }
		if (metrics && typeof metrics.scrollX === "number") { $scope.workspace.scrollX = metrics.scrollX; $scope.workspace.scrollY = metrics.scrollY; }
	}

	$scope.refreshBlocklyLocale = function (locale) {
		var blocklyLocale = applyToolboxLocale(locale);
		if (!blocklyLocale) { return; }
		var container = document.getElementById('userdefined-blocks');
		if (!$scope.workspace || !container) {
			ScholastiCADBlocklyI18n.reloadNativeBlocks(blocklyLocale, function (error) {
				if (error) { throw error; }
				// If the panel reopened during the closed-panel reload, rebuild its
				// editor from the now-current native definitions.
				if ($scope.workspace && document.getElementById('userdefined-blocks')) {
					$scope.refreshBlocklyLocale(locale);
				}
			});
			return;
		}
		var xmlText = workspaceXml($scope.workspace);
		var metrics = { scale: $scope.workspace.scale, scrollX: $scope.workspace.scrollX, scrollY: $scope.workspace.scrollY };
		if ($scope.toolboxObserver) { $scope.toolboxObserver.disconnect(); $scope.toolboxObserver = null; }
		$scope.workspace.dispose();
		container.innerHTML = '';
		ScholastiCADBlocklyI18n.reloadNativeBlocks(blocklyLocale, function (error) {
			if (error) { throw error; }
			injectWorkspace(xmlText, metrics, locale);
			$scope.installWorkspaceGuard();
			$timeout(function () { $scope.addCategoryColorAttributes(); $scope.focusEditor(); }, 0);
		});
	};

	var unregisterLocaleChange = ScholastiCADI18n.onLocaleChanged(function (locale) {
		$scope.currentLanguage = locale;
		$timeout(function () { $scope.refreshBlocklyLocale(locale); $scope.burp(); }, 0);
	});
	$scope.$on('$destroy', unregisterLocaleChange);
	$scope.color = '#'+Math.floor(Math.random()*16777215).toString(16);
	
	
	$scope.render = function() {
		$scope.controls.update();
		$scope.steadyLight.position.copy($scope.camera.position);
		$scope.renderer.render( $scope.scene, $scope.camera );
	}
	
	$scope.updateColor = function($event, color){
		$scope.color = color;
	}
	
	$scope.initPreview = function(shape){
		//worker
		var workerPath = (typeof root !== 'undefined' ? root : './') + 'js/blockly-worker.js' + blocklyAssetVersion;
		try {
			$scope.worker = new Worker(workerPath);
		} catch(e) {
			console.error('Errore creazione Worker:', e);
			// Fallback: prova con percorso assoluto
			var absolutePath = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '') + '/js/blockly-worker.js' + blocklyAssetVersion;
			try {
				$scope.worker = new Worker(absolutePath);
			} catch(e2) {
				console.error('Errore creazione Worker con percorso assoluto:', e2);
			}
		}

		//generazione della forma col worker!!!
		if($scope.worker){
			$scope.worker.onmessage = function(e) {
				var workerResponse = e.data || {};
				var workerGeometry = workerResponse.geometry || workerResponse;
				if(workerResponse && workerResponse.error){
					console.error('[Security/P1] Errore worker Blockly:', workerResponse.error);
					$scope.consoleErrors.push({stack: workerResponse.error});
					$scope.$parent.generating = false;
					$(".sugar-modal-message.generating").removeClass("visible");
					$rootScope.$broadcast("$$rebind::overlaysBurp");
					$scope.toInsert = null;
					$scope.burp();
					return;
				}
				if(!workerGeometry || !workerGeometry.data){
					$scope.consoleErrors.push({stack: t('error.invalidWorkerResponse')});
					$scope.$parent.generating = false;
					$(".sugar-modal-message.generating").removeClass("visible");
					$rootScope.$broadcast("$$rebind::overlaysBurp");
					$scope.toInsert = null;
					$scope.burp();
					return;
				}
				// Nascondi overlay IMMEDIATAMENTE quando riceviamo i dati dal worker
				$scope.$parent.generating = false;
				$(".sugar-modal-message.generating").removeClass("visible");
				$rootScope.$broadcast("$$rebind::overlaysBurp");
				// Forza aggiornamento DOM immediato
				if(!$scope.$$phase && !$scope.$root.$$phase) {
					$scope.$apply();
				}
				
				var geometryLoader = new THREE.JSONLoader();
				geom = geometryLoader.parse( workerGeometry.data );	
				

				var resultMesh = new THREE.Mesh(
					geom.geometry,
					new THREE.MeshPhongMaterial( {color: $scope.color,side: THREE.DoubleSide} )
				);
				
				resultMesh.name = "blocksMesh";
	
				var sceneObject = $scope.scene.getObjectByName("blocksMesh");
				if(sceneObject){
					$scope.scene.remove(sceneObject);
					sceneObject.geometry.dispose();
					sceneObject.material.dispose();
				}
				
				// NON aggiungere alla scena ancora - prepara prima tutto
				$scope.blocklyObj = resultMesh;

				//estraggo la configurazione di blockly per salvarla nella geometria
				var xml = Blockly.Xml.workspaceToDom($scope.workspace);
				var xml_text = Blockly.Xml.domToText(xml);
				//creo la geometria custom
				// Usa un nome di default se non specificato
				var shapeName = resolvedShapeName();
				
				var blocklyGeom = new THREE.BlocklyGeometry(
						$scope.blocklyObj.geometry,
						{
								geometryId      : $scope.shapeId,
								geometryColor   : $scope.color,
								geometryName    : shapeName,
								blocks          : xml_text,
								center_on_plane	: $scope.centerOnPlane
						}
				);

				blocklyGeom.computeFlatVertexNormals();
				
				$scope.blocklyObj.geometry.dispose();
				$scope.blocklyObj.geometry = blocklyGeom;
				
				if($scope.centerOnPlane){
					$scope.blocklyObj.geometry.center();
				}

				$scope.blocklyObj.geometry.computeBoundingBox();
				$scope.blocklyObj.geometry.computeBoundingSphere();
				var meshSizes = $scope.blocklyObj.geometry.boundingBox.max.sub($scope.blocklyObj.geometry.boundingBox.min);
				
				$scope.blocklyObj.position.y = meshSizes.y/2;
				$scope.blocklyObj.originalHex = new THREE.Color($scope.color);

				var bb = $scope.blocklyObj.geometry.boundingBox;

				var meshZdist = Math.abs(($scope.blocklyObj.position.z) - ((bb.max.z - bb.min.z)/2) + (bb.max.z - bb.min.z));
				var aspect = $("#blockly-geometry-panel .preview-area").width()/$("#blockly-geometry-panel .preview-area").height();
				var radius = $scope.blocklyObj.geometry.boundingSphere.radius;
				var vFOV = $scope.camera.fov * Math.PI / 180;
				//var dist = Math.abs( aspect * radius / Math.sin( vFOV/2 ));
				var dist = Math.abs( Math.max(meshSizes.x,meshSizes.y) / Math.sin( vFOV/2 ));
				// Riduci la distanza per avvicinare la camera (fattore 0.75 = 25% più vicino)
				dist = dist * 0.75;
				var height = 2 * Math.tan( vFOV / 2 ) * dist;
				
				var controlsCenterInitial = $scope.orbit.center;
				var controlsCenterFinal = new THREE.Vector3($scope.blocklyObj.position.x,0,$scope.blocklyObj.position.z);
				
				var cameraInitialValues = $scope.camera.position.clone();
				var cameraFinalValues = controlsCenterFinal.clone().add(new THREE.Vector3(0, $scope.blocklyObj.position.y + height, meshZdist+dist));
				
				// Imposta toInsert solo se c'è un solido valido generato
				if($scope.blocklyObj && $scope.blocklyObj.geometry){
					$scope.toInsert = $scope.blocklyObj;
				} else {
					$scope.toInsert = null;
				}
				$scope.consoleErrors = [];
				
				// Aggiungi alla scena
				if($scope.blocklyObj){
					$scope.scene.add($scope.blocklyObj);
				}
				
				// Forza aggiornamento binding per attivare il pulsante immediatamente
				$scope.burp();
				$timeout(function(){
					if(!$scope.$$phase && !$scope.$root.$$phase) {
						$scope.$apply();
					}
				}, 0);
				
				tweenCamera = new TWEEN.Tween(cameraInitialValues).to(cameraFinalValues, 800);	
				tweenCamera.easing(TWEEN.Easing.Cubic.Out);	
				tweenCamera.onUpdate(function(perc){
						$scope.camera.position.copy(this);
				});	
				
				tweenCamera.onComplete(function(){
						$scope.stopAnimation();
				});
				
				$scope.startAnimation();
				tweenCamera.delay(300).start();
			};
			
			$scope.worker.onerror = function(e) {
				console.error('Errore Worker:', e);
				$scope.consoleErrors.push({stack: t('error.worker', {message: e.message || 'unknown'})});
				$scope.$parent.generating = false;
				$(".sugar-modal-message.generating").removeClass("visible");
				$rootScope.$broadcast("$$rebind::overlaysBurp");
				// Resetta toInsert se la generazione fallisce
				$scope.toInsert = null;
				$scope.burp();
			};
		} else {
			console.error('Worker non creato correttamente');
		}

		var lightPositions = [
			[0, 10000, 0], 		//sole
			[0, -10000, 0]		//inferi
		];
		
		
		var previewAreaSizes = {
			w : $("#blockly-geometry-panel .preview-area").width(),
			h : $("#blockly-geometry-panel .preview-area").height()
		}
			
		var gridSize = 200;
		var gridStep = 1;
		
		$scope.camera = new THREE.PerspectiveCamera(45, previewAreaSizes.w/previewAreaSizes.h, 1, 100000);
		
		$scope.geometryProperties = {
			name 				: "",
			blocks 			: ""
		}
		
		$scope.consoleOpened = false;
		$scope.consoleErrors = [];	
		$scope.toInsert = null;
		$scope.shapeId = 0;
    $scope.meshToEdit = null;
    $scope.blocklyObj = null;
		$scope.currentLanguage = currentLanguage;
		$scope.centerOnPlane = true;


		if(typeof(shape) != "undefined"){
			$scope.meshToEdit = shape;

			shape = JSON.parse(shape.shape);
			
			$scope.geometryProperties = {
				name 				: shape.geometryName,
				blocks 			: shape.blocks
			}

			$scope.shapeId = shape.geometryId;
			$scope.color = shape.geometryColor;	
		}

		$scope.scene = new THREE.Scene();
		
		$scope.renderer = new THREE.WebGLRenderer( { antialias: true, preserveDrawingBuffer:true } ); 
		$scope.gridHelper = new THREE.Workplane( {w:$scope.$parent.gridSize.w,h:$scope.$parent.gridSize.h}, gridStep, $scope.$parent.loadedFonts["lato-regular"]  );
		//$scope.axisHelper = new THREE.AxisHelper( 100 );
		
		$scope.camera.position.set( 0, 130, 130 );
		$scope.camera.lookAt( new THREE.Vector3() );
		
		
		$scope.scene.add($scope.camera);
			
		_.each(lightPositions,function(position,index){
			var light = new THREE.DirectionalLight( 0xffffff,0.5-(index*0.02));
			
			if(index == 0){
				light.castShadow = true;
			}else{
				light.castShadow = false;
			}
			light.shadow.camera.visible = true;		
			light.shadow.camera.left = -gridSize.w/2;
			light.shadow.camera.right = gridSize.w/2;
			light.shadow.camera.top = gridSize.w/2;
			light.shadow.camera.bottom = -gridSize.w/2;
			light.position.set( position[0], position[1], position[2] );
			light.shadow.camera.near = 200;
			light.shadow.camera.far = $scope.camera.far;
			light.shadow.camera.fov = 50;
			light.shadow.bias = 0;
			light.shadow.mapSize.width = 2048;
			light.shadow.mapSize.height = 2048;
			
			$scope.scene.add(light);	
		});
		$scope.ambientLight = new THREE.AmbientLight( 0x5A5A5A ); // soft white light
		$scope.steadyLight = new THREE.DirectionalLight( 0xffffff,0.3);
		$scope.steadyLight.position.copy($scope.camera.position);
		
		$scope.scene.add($scope.steadyLight);
		$scope.scene.add($scope.ambientLight);
		$scope.scene.add($scope.gridHelper);
		//$scope.scene.add($scope.axisHelper);
		
		// Aggiungi piano verticale (maxHeightPlane) se è visibile nelle impostazioni
		$scope.maxHeightPlane = null;
		if(typeof THREE.MaxHeightPlane !== 'undefined' && $scope.$parent && $scope.$parent.modelerSettings && $scope.$parent.modelerSettings.maxPlaneVisible){
			var maxPlaneHeight = $scope.$parent.modelerSettings.maxPlaneHeight || 200;
			$scope.maxHeightPlane = new THREE.MaxHeightPlane(
				{w: $scope.$parent.gridSize.w, h: maxPlaneHeight},
				$scope.$parent.loadedFonts["lato-regular"]
			);
			$scope.maxHeightPlane.position.copy(new THREE.Vector3(
				0,
				maxPlaneHeight/2,
				-$scope.$parent.gridSize.h/2
			));
			$scope.maxHeightPlane.visible = true;
			$scope.scene.add($scope.maxHeightPlane);
		}
		
		$scope.renderer.setClearColor( 0xffffff );
		if(sniff.mobile != null){
			$scope.renderer.setPixelRatio( 1 );
		}else{	
			$scope.renderer.setPixelRatio( window.devicePixelRatio );
		}
		$scope.renderer.setSize( previewAreaSizes.w, previewAreaSizes.h );
		
		$scope.controls = new THREE.OrbitControls( $scope.camera, $scope.renderer.domElement );
		$scope.controls.enableDamping = false;
		$scope.controls.dampingFactor = 1;
		$scope.controls.enableZoom = true;
		$scope.controls.enableKeys = false;
		$scope.controls.addEventListener( 'change', function(){
			$scope.render();
		} );
		
		$("#blockly-geometry-panel .preview-area .canvas").empty().append( $scope.renderer.domElement );
        window.addEventListener( 'resize', $scope.onWindowResizeBlockly, {passive:true,capture:false} );
        
        // Inizializza stato visibilità background (visibile di default)
        $scope.backgroundVisible = true;
        
        // Listener per aggiornare le immagini di sfondo quando vengono applicate
        $scope.$on('backgroundImagesUpdated', function(event, data) {
			// Verifica che il tool sia completamente inizializzato prima di applicare le immagini
			if(typeof window.applyBackgroundImagesToPreview === 'function' && $scope.scene && $scope.gridHelper) {
				// Imposta backgroundVisible a true prima di applicare le immagini
				$scope.backgroundVisible = true;
				window.applyBackgroundImagesToPreview($scope, $scope.gridHelper, $scope.maxHeightPlane, $scope.$parent.gridSize);
			}
		});
		
		// Applica immagini di sfondo alla preview 3D
		if(typeof window.applyBackgroundImagesToPreview === 'function') {
			window.applyBackgroundImagesToPreview($scope, $scope.gridHelper, $scope.maxHeightPlane, $scope.$parent.gridSize);
		}
		
		// Funzione per nascondere le immagini di sfondo (quando il pulsante è premuto)
		$scope.hideBackground = function() {
			$scope.backgroundVisible = false;
			
			if($scope.horizontalImagePlane && $scope.horizontalImagePlane.material) {
				$scope.horizontalImagePlane.material.opacity = 0;
			}
			
			if($scope.verticalImagePlane && $scope.verticalImagePlane.material) {
				$scope.verticalImagePlane.material.opacity = 0;
			}
			
			$scope.render();
		};
		
		// Funzione per mostrare le immagini di sfondo (quando il pulsante è rilasciato)
		$scope.showBackground = function() {
			$scope.backgroundVisible = true;
			
			if($scope.horizontalImagePlane && $scope.horizontalImagePlane.material) {
				if($scope.horizontalImagePlane._originalOpacity !== undefined) {
					$scope.horizontalImagePlane.material.opacity = $scope.horizontalImagePlane._originalOpacity;
				} else {
					$scope.horizontalImagePlane.material.opacity = 1;
				}
			}
			
			if($scope.verticalImagePlane && $scope.verticalImagePlane.material) {
				if($scope.verticalImagePlane._originalOpacity !== undefined) {
					$scope.verticalImagePlane.material.opacity = $scope.verticalImagePlane._originalOpacity;
				} else {
					$scope.verticalImagePlane.material.opacity = 1;
				}
			}
			
			$scope.render();
		};

		// Funzione per nascondere l'oggetto (quando si tiene premuto)
		$scope.hideObject = function() {
			if($scope.blocklyObj) {
				$scope.blocklyObj.visible = false;
			}
			// Nascondi anche eventuali mesh preview con nome
			var previewMesh = $scope.scene.getObjectByName("blocksMesh", true);
			if(previewMesh) {
				previewMesh.visible = false;
			}
			$scope.render();
		};

		// Funzione per mostrare l'oggetto (quando il pulsante è rilasciato)
		$scope.showObject = function() {
			if($scope.blocklyObj) {
				$scope.blocklyObj.visible = true;
			}
			// Mostra anche eventuali mesh preview con nome
			var previewMesh = $scope.scene.getObjectByName("blocksMesh", true);
			if(previewMesh) {
				previewMesh.visible = true;
			}
			$scope.render();
		};
        
        // Create after both custom and vendor labels match the active locale.
        applyToolboxLocale(ScholastiCADI18n.getLocale());
        injectWorkspace();

		$timeout(function(){
			$scope.addCategoryColorAttributes();
			// Observer per applicare gli attributi quando nuove categorie vengono aggiunte
			var toolboxDiv = document.querySelector('#blockly-geometry-panel .blocklyToolboxDiv');
			if(toolboxDiv) {
				var observer = new MutationObserver(function(mutations) {
					$scope.addCategoryColorAttributes();
				});
				observer.observe(toolboxDiv, { childList: true, subtree: true });
				$scope.toolboxObserver = observer;
			}
		}, 50);

		// Listener per preservare le connessioni annidate durante il drag
		// Override del metodo checkConnection_ per prevenire connessioni errate
		var originalCheckConnection = Blockly.Connection.prototype.checkConnection_;
		if (originalCheckConnection) {
			Blockly.Connection.prototype.checkConnection_ = function(otherConnection) {
				// Se questa è una connessione nextStatement di tipo "transformation"
				if (this.type === Blockly.NEXT_STATEMENT && this.getCheck) {
					var check = this.getCheck();
					if (check && check.length > 0 && check.indexOf('transformation') !== -1) {
						// Verifica che l'altra connessione sia del tipo corretto
						if (otherConnection && otherConnection.sourceBlock_) {
							var otherBlockType = otherConnection.sourceBlock_.type;
							// Se il blocco non è del tipo transformation, rifiuta la connessione
							if (otherBlockType && otherBlockType.indexOf('transformation') === -1 && 
							    otherBlockType.indexOf('shapes_') !== -1) {
								return Blockly.Connection.REASON_CHECKS_FAILED;
							}
						}
					}
				}
				// Chiama il metodo originale
				return originalCheckConnection.call(this, otherConnection);
			};
		}

		// Listener per verificare e correggere le connessioni dopo il drag
		$scope.installWorkspaceGuard = function() {
		$scope.workspace.addChangeListener(function(event) {
			// Gestisci solo gli eventi di movimento/blocco completato
			if (event.type === Blockly.Events.BLOCK_MOVE && event.isFinished) {
				// Trova il blocco che è stato spostato
				var block = $scope.workspace.getBlockById(event.blockId);
				if (block) {
					// Verifica tutte le connessioni del blocco e dei suoi figli
					var allBlocks = block.getDescendants();
					allBlocks.push(block);
					for (var b = 0; b < allBlocks.length; b++) {
						var currentBlock = allBlocks[b];
						var inputs = currentBlock.inputList;
						for (var i = 0; i < inputs.length; i++) {
							var input = inputs[i];
							if (input.type === Blockly.NEXT_STATEMENT && input.connection) {
								var check = input.connection.getCheck();
								if (check && check.length > 0) {
									var connectedBlock = input.connection.targetBlock();
									if (connectedBlock) {
										var blockType = connectedBlock.type;
										// Se il tipo non corrisponde, disconnetti
										if (check.indexOf(blockType) === -1) {
											console.warn('Connessione errata rilevata e corretta:', blockType, 'non è in', check);
											input.connection.disconnect();
										}
									}
								}
							}
						}
					}
				}
			}
		});
		};
		$scope.installWorkspaceGuard();

		$scope.render();
		
		if(typeof(shape) != "undefined"){
      var xml = ScholastiCADLegacyTextFonts.workspace(Blockly.Xml.textToDom(shape.blocks));
      Blockly.Xml.domToWorkspace(xml, $scope.workspace);
			$scope.generate();
			$scope.onWindowResizeBlockly();
		}

		$scope.burp();
	}

	$scope.burp = function(){
		$scope.$broadcast("$$rebind::blocklyBurp");
	}

	$scope.$on('stopAnimation', function(event){
		$scope.stopAnimation();
	} );
	
	$scope.$on("initDrawerBlockly",function(e,params){
		if(typeof(params) != "undefined"){
			$scope.initPreview(params.geometry);		
		}else{
			$scope.initPreview();	
		}
	});

	$scope.deleteBlocklyWidgets = function(){
		$(".blocklyWidgetDiv").removeAttr("style");
		$(".blocklyDropDownDiv").removeAttr("style");
		$(".blocklyTooltipDiv").removeAttr("style");
		// Non resettare toInsert qui - deve rimanere se c'è un solido valido generato
	}
	
	$scope.updatePreview = function(force){
		$scope.render();
	}
	
	$scope.toggleConsole = function(){
		$scope.consoleOpened = !$scope.consoleOpened;	
		$scope.burp();
	}
	
	$scope.flushConsole = function(){
		$scope.consoleErrors = [];	
		$scope.burp();
	}
	
	//inizia l'animazione
	$scope.startAnimation = function(){
		//$scope.togglePlane(false);
		$scope.stopAnimation();
		$scope.animationframe = window.requestAnimationFrame( $scope.startAnimation );
		TWEEN.update();
		$scope.render();	
	}
	
	//stoppa l'animazione
	$scope.stopAnimation = function(){
		window.cancelAnimationFrame($scope.animationframe);
		$scope.animationframe = undefined;	
		//$scope.togglePlane(true);
	}

	$scope.zoomGrid = function(dir){
		$scope.startAnimation();
		$scope.controls.zoomStep(dir);
	}

	$scope.goHome = function(){
		$scope.startAnimation();
		$scope.controls.rotateStep("H");
	}

	$scope.sleep = function(milliseconds) {
		var start = new Date().getTime();
		for (var i = 0; i < 1e7; i++) {
			if ((new Date().getTime() - start) > milliseconds){
				break;
			}
		}
	}


	
	
	$scope.generate = function(params,cameraPos){
		
		$scope.$parent.generating = true;
		$rootScope.$broadcast("$$rebind::overlaysBurp");

		//$timeout(function(){
			// Usa un nome di default se non specificato
			var shapeName = resolvedShapeName();
			
			// Il worker dovrebbe essere già inizializzato in initPreview
					if(!$scope.worker){
						console.warn('Worker non inizializzato, tentativo di creazione...');
						var workerPath = (typeof root !== 'undefined' ? root : './') + 'js/blockly-worker.js' + blocklyAssetVersion;
						try {
							$scope.worker = new Worker(workerPath);
							// Configura gli handler (stesso codice di initPreview)
							$scope.worker.onmessage = function(e) {
								var workerResponse = e.data || {};
								var workerGeometry = workerResponse.geometry || workerResponse;
								if(workerResponse && workerResponse.error){
									console.error('[Security/P1] Errore worker Blockly:', workerResponse.error);
									$scope.consoleErrors.push({stack: workerResponse.error});
									$scope.$parent.generating = false;
									$(".sugar-modal-message.generating").removeClass("visible");
									$rootScope.$broadcast("$$rebind::overlaysBurp");
									$scope.toInsert = null;
									$scope.burp();
									return;
								}
								if(!workerGeometry || !workerGeometry.data){
								$scope.consoleErrors.push({stack: t('error.invalidWorkerResponse')});
									$scope.$parent.generating = false;
									$(".sugar-modal-message.generating").removeClass("visible");
									$rootScope.$broadcast("$$rebind::overlaysBurp");
									$scope.toInsert = null;
									$scope.burp();
									return;
								}
								// Nascondi overlay IMMEDIATAMENTE quando riceviamo i dati dal worker
								$scope.$parent.generating = false;
								$(".sugar-modal-message.generating").removeClass("visible");
								$rootScope.$broadcast("$$rebind::overlaysBurp");
								// Forza aggiornamento DOM immediato
								if(!$scope.$$phase && !$scope.$root.$$phase) {
									$scope.$apply();
								}
								
								var geometryLoader = new THREE.JSONLoader();
								geom = geometryLoader.parse( workerGeometry.data );	
								
								var resultMesh = new THREE.Mesh(
									geom.geometry,
									new THREE.MeshPhongMaterial( {color: $scope.color,side: THREE.DoubleSide} )
								);
								
								resultMesh.name = "blocksMesh";
					
								var sceneObject = $scope.scene.getObjectByName("blocksMesh");
								if(sceneObject){
									$scope.scene.remove(sceneObject);
									sceneObject.geometry.dispose();
									sceneObject.material.dispose();
								}
								
								$scope.blocklyObj = resultMesh;
								
								var xml = Blockly.Xml.workspaceToDom($scope.workspace);
								var xml_text = Blockly.Xml.domToText(xml);
								var blocklyGeom = new THREE.BlocklyGeometry(
										$scope.blocklyObj.geometry,
										{
												geometryId      : $scope.shapeId,
												geometryColor   : $scope.color,
												geometryName    : shapeName,
												blocks          : xml_text,
												center_on_plane	: $scope.centerOnPlane
										}
								);
								
								if($scope.centerOnPlane){
									blocklyGeom.center();
								}
								
								blocklyGeom.computeBoundingBox();
								blocklyGeom.computeBoundingSphere();
								
								$scope.blocklyObj.geometry.dispose();
								$scope.blocklyObj.geometry = blocklyGeom;
								
								var meshSizes = $scope.blocklyObj.geometry.boundingBox.max.sub($scope.blocklyObj.geometry.boundingBox.min);
								$scope.blocklyObj.position.y = meshSizes.y/2;
								$scope.blocklyObj.originalHex = new THREE.Color($scope.color);
								
								// Imposta toInsert solo se c'è un solido valido generato
								if($scope.blocklyObj && $scope.blocklyObj.geometry){
									$scope.toInsert = $scope.blocklyObj;
								} else {
									$scope.toInsert = null;
								}
								$scope.consoleErrors = [];
								
								if($scope.blocklyObj){
									$scope.scene.add($scope.blocklyObj);
								}
								
								// Forza aggiornamento binding per attivare il pulsante immediatamente
								$scope.burp();
								$timeout(function(){
									if(!$scope.$$phase && !$scope.$root.$$phase) {
										$scope.$apply();
									}
								}, 0);
							};
							$scope.worker.onerror = function(e) {
								console.error('Errore Worker:', e);
								$scope.consoleErrors.push({stack: t('error.worker', {message: e.message || 'unknown'})});
								$scope.$parent.generating = false;
								$(".sugar-modal-message.generating").removeClass("visible");
								$rootScope.$broadcast("$$rebind::overlaysBurp");
								// Resetta toInsert se la generazione fallisce
								$scope.toInsert = null;
								$scope.burp();
							};
						} catch(e) {
							console.error('Impossibile creare Worker:', e);
							$scope.consoleErrors.push({stack: t('error.workerCreation')});
							$scope.$parent.generating = false;
							$(".sugar-modal-message.generating").removeClass("visible");
							$rootScope.$broadcast("$$rebind::overlaysBurp");
							$scope.burp();
							return;
						}
					}
					
					var xmlForWorker = Blockly.Xml.workspaceToDom($scope.workspace);
					var xmlForWorkerText = Blockly.Xml.domToText(xmlForWorker);
					var xmlForWorkerAst = (typeof window.sugarcadBlocklyDomToAst === "function")
						? window.sugarcadBlocklyDomToAst(xmlForWorker)
						: null;
					var workerParams = {
						xml: xmlForWorkerText,
						ast: xmlForWorkerAst
					};
					
					try {
						$scope.worker.postMessage(workerParams);
					} catch(e) {
						console.error('Errore invio messaggio al Worker:', e);
							$scope.consoleErrors.push({stack: t('error.worker', {message: e.message || 'unknown'})});
						$scope.$parent.generating = false;
						$(".sugar-modal-message.generating").removeClass("visible");
						$rootScope.$broadcast("$$rebind::overlaysBurp");
						$scope.burp();
					}

					/*var code = 
	`
	window.solidGeometries = [];
	window.holeGeometries = [];


	${Blockly.JavaScript.workspaceToCode($scope.workspace)}

	var renderShapes = function(){
		var solids = new THREE.Object3D();
		var holes = new THREE.Object3D();
		var merge = false;

		//se ho solidi parto, altrimenti non inizio neanche a disegnare
		if(solidGeometries.length > 0){
			//solido di partenza
			var firstMesh = new THREE.Mesh(
				solidGeometries[0],
				new THREE.MeshNormalMaterial()
			);

			//converto il solido in CSG
			var firstCSG = new THREE.CSG.fromMesh(firstMesh);

			//per ogni solido faccio una UNION creando in questo modo la fusione dei solidi
			for(var s=1; s<solidGeometries.length;s++){
				var secondMesh = new THREE.Mesh(
					solidGeometries[s],
					new THREE.MeshNormalMaterial()
				);

				//creo la seconda CSG da unire
				var secondCSG = new THREE.CSG.fromMesh(secondMesh);

				//aggiorno la CSG
				firstCSG = firstCSG.union(secondCSG); 
			}

			//se ho delle geometrie vuote le sottraggo una per una
			if(holeGeometries.length > 0){
				for(var h=0; h<holeGeometries.length;h++){
					var secondMesh = new THREE.Mesh(
						holeGeometries[h],
						new THREE.MeshNormalMaterial()
					);

					//creo la seconda CSG da sottrarre
					var secondCSG = new THREE.CSG.fromMesh(secondMesh);

					//aggiorno la CSG
					firstCSG = firstCSG.subtract(secondCSG); 
				}
			}

			//creo la Mesh dalla CSG risultante
			resultMesh = THREE.CSG.toMesh(
				firstCSG,
				new THREE.MeshPhongMaterial( {color: '${$scope.color}',side: THREE.DoubleSide} )
			);

			resultMesh.name = "blocksMesh";

			var sceneObject = $scope.scene.getObjectByName("blocksMesh");
			if(sceneObject){
				$scope.scene.remove(sceneObject);
				sceneObject.geometry.dispose();
				sceneObject.material.dispose();
			}
			$scope.blocklyObj = resultMesh;
			$scope.scene.add($scope.blocklyObj);
			$scope.render();
		}
	}
	renderShapes();
	`;
						/* legacy dynamic execution removed (P1) */
						
						//estraggo la configurazione di blockly per salvarla nella geometria
						/*var xml = Blockly.Xml.workspaceToDom($scope.workspace);
						var xml_text = Blockly.Xml.domToText(xml);
						//creo la geometria custom
						var blocklyGeom = new THREE.BlocklyGeometry(
								$scope.blocklyObj.geometry,
								{
										geometryId      : $scope.shapeId,
										geometryColor   : $scope.color,
										geometryName    : $scope.geometryProperties.name,
										blocks          : xml_text,
										center_on_plane	: $scope.centerOnPlane
								}
						);

						blocklyGeom.computeFlatVertexNormals();
						
						$scope.blocklyObj.geometry.dispose();
						$scope.blocklyObj.geometry = blocklyGeom;
						
						if($scope.centerOnPlane){
							$scope.blocklyObj.geometry.center();
						}

						$scope.blocklyObj.geometry.computeBoundingBox();
						$scope.blocklyObj.geometry.computeBoundingSphere();
						var meshSizes = $scope.blocklyObj.geometry.boundingBox.max.sub($scope.blocklyObj.geometry.boundingBox.min);
						
						$scope.blocklyObj.position.y = meshSizes.y/2;
						$scope.blocklyObj.originalHex = new THREE.Color($scope.color);

						var bb = $scope.blocklyObj.geometry.boundingBox;

						if(typeof(cameraPos) == "undefined"){
								var meshZdist = Math.abs(($scope.blocklyObj.position.z) - ((bb.max.z - bb.min.z)/2) + (bb.max.z - bb.min.z));
								var aspect = $("#blockly-geometry-panel .preview-area").width()/$("#blockly-geometry-panel .preview-area").height();
								var radius = $scope.blocklyObj.geometry.boundingSphere.radius;
								var vFOV = $scope.camera.fov * Math.PI / 180;
								//var dist = Math.abs( aspect * radius / Math.sin( vFOV/2 ));
								var dist = Math.abs( Math.max(meshSizes.x,meshSizes.y) / Math.sin( vFOV/2 ));
								var height = 2 * Math.tan( vFOV / 2 ) * dist;
								
								var controlsCenterInitial = $scope.orbit.center;
								var controlsCenterFinal = new THREE.Vector3($scope.blocklyObj.position.x,0,$scope.blocklyObj.position.z);
								
								var cameraInitialValues = $scope.camera.position.clone();
								var cameraFinalValues = controlsCenterFinal.clone().add(new THREE.Vector3(0, $scope.blocklyObj.position.y + height, meshZdist+dist));
								
								tweenCamera = new TWEEN.Tween(cameraInitialValues).to(cameraFinalValues, 800);	
								tweenCamera.easing(TWEEN.Easing.Cubic.Out);	
								tweenCamera.onUpdate(function(perc){
										$scope.camera.position.copy(this);
								});	
								
								tweenCamera.onComplete(function(){
										$scope.stopAnimation();
								});
								
								$scope.startAnimation();
								tweenCamera.start();
						}else{
								$scope.camera.position.copy(cameraPos);
								$scope.render();
						}
						
						$scope.toInsert = $scope.blocklyObj;
						$scope.consoleErrors = [];*/
				/*}catch(err){
						$scope.consoleErrors.push(err);	
				}*/
				$scope.burp();
		//},10);
		$scope.burp();
	}

	$scope.downloadCode = function(){
		try {
			// Estrae il codice XML dal workspace Blockly
			var xml = Blockly.Xml.workspaceToDom($scope.workspace);
			var xml_text = Blockly.Xml.domToText(xml);
			
			// Se il workspace è vuoto, mostra un messaggio
			if(!xml_text || xml_text.trim().length === 0 || xml_text === '<xml xmlns="https://developers.google.com/blockly/xml"></xml>'){
				alert(t('error.emptyDownload'));
				return;
			}
			
			// Usa il nome della forma se disponibile, altrimenti un nome di default
			var shapeName = resolvedShapeName();
			
			// Sanitizza il nome del file rimuovendo caratteri problematici
			var fileName = shapeName.replace(/[<>:"/\\|?*]/g, '_').trim();
			if(fileName.length === 0){
				fileName = BLOCKLY_DEFAULT_SHAPE_NAME;
			}
			
			// Crea un blob con il contenuto XML
			var blob = new Blob([xml_text], {type: 'application/xml;charset=utf-8'});
			
			// Usa FileSaver per scaricare il file
			if(typeof saveAs !== 'undefined'){
				saveAs(blob, fileName + '.blockly');
			} else {
				// Fallback se FileSaver non è disponibile
				var link = document.createElement('a');
				link.href = URL.createObjectURL(blob);
				link.download = fileName + '.blockly';
				document.body.appendChild(link);
				link.click();
				document.body.removeChild(link);
				URL.revokeObjectURL(link.href);
			}
		} catch(err) {
			console.error('Errore durante il download del codice:', err);
			alert(t('error.download'));
		}
	}
	
	$scope.loadCode = function(){
		// Attiva l'input file nascosto
		var fileInput = document.getElementById('blockly-load-input');
		if(fileInput){
			fileInput.click();
		}
	}
	
	$scope.handleBlocklyFileSelect = function(event){
		var fileInput = event.target;
		var file = fileInput.files[0];
		if(!file){
			return;
		}
		
		// Verifica che il workspace sia inizializzato
		if(!$scope.workspace){
			alert(t('error.workspaceUnavailable'));
			// Reset dell'input file
			fileInput.value = '';
			return;
		}
		
		var reader = new FileReader();
		reader.onload = function(e) {
			try {
				var xml_text = e.target.result;
				
				// Verifica che il file non sia vuoto
				if(!xml_text || xml_text.trim().length === 0){
					alert(t('error.emptyFile'));
					fileInput.value = '';
					return;
				}
				
				// Converte il testo XML in DOM
				var xml = ScholastiCADLegacyTextFonts.workspace(Blockly.Xml.textToDom(xml_text));
				
				// Pulisce il workspace corrente
				$scope.workspace.clear();
				
				// Carica i blocchi nel workspace
				Blockly.Xml.domToWorkspace(xml, $scope.workspace);
				
				// Aggiorna la vista
				$scope.focusEditor();
				
				// Reset dell'input file per permettere di caricare lo stesso file di nuovo
				fileInput.value = '';
				
				// Aggiorna il binding con $apply per assicurare che Angular aggiorni la vista
				if(!$scope.$$phase && !$scope.$root.$$phase) {
					$scope.$apply(function(){
						$scope.burp();
					});
				} else {
					$scope.burp();
				}
				
			} catch(err) {
				console.error('Errore durante il caricamento del codice:', err);
				alert(t('error.invalidFile'));
				fileInput.value = '';
			}
		};
		
		reader.onerror = function(e) {
			console.error('Errore lettura file:', e);
			alert(t('error.fileRead'));
			fileInput.value = '';
		};
		
		reader.readAsText(file);
	}
	
	$scope.inputRangeReset = function(index,value){
		$timeout(function(){
			angular.element("#blockly-range-input-preview"+index).val(value);
		},0);
	}
	
	$scope.ok = function(){
		if($scope.toInsert != null){
			$scope.$parent.blockling = true;
			$rootScope.$broadcast("$$rebind::overlaysBurp");
			var toDel = $scope.$parent.scene.getObjectByName("blockly-preview");
					
			if(typeof(toDel) != "undefined"){
				$scope.scene.remove(toDel);
				toDel.geometry.dispose();
				toDel.material.dispose();
			}	
			
			$scope.toInsert = $scope.blocklyObj;
			
			$scope.toInsert.name = "";
			$scope.toInsert.castShadow = true;
			$scope.toInsert.receiveShadow = false;
			
			$scope.toInsert.geometry.center();
			
			var meshSizes = $scope.toInsert.geometry.boundingBox.max.sub($scope.toInsert.geometry.boundingBox.min);
		
			$scope.toInsert.position.x = 0;
			$scope.toInsert.position.y = meshSizes.y/2;
			$scope.toInsert.position.z = 0;
			
			$scope.$parent.selectionGroup.flush();
			$scope.$parent.transformer.detach();
			
			// Inserisci la forma immediatamente nello workspace
			if($scope.meshToEdit == null){
				$scope.$parent.newMesh = $scope.$parent.addObject($scope.toInsert);		
				$scope.$parent.selectedObjects = [];
				$scope.$parent.initHistory();
				$scope.$parent.render();
			}
			
			$scope.cancel();
		}
		
		
	}
		
	$scope.addCategoryColorAttributes = function(){
		var toolboxDiv = document.querySelector('#blockly-geometry-panel .blocklyToolboxDiv');
		var toolboxSource = document.getElementById('toolbox');
		if(!toolboxDiv || !toolboxSource) return;

		var sourceCategories = Array.prototype.slice.call(
			toolboxSource.querySelectorAll('category[data-blockly-category]')
		);
		var categoryRows = Array.prototype.filter.call(
			toolboxDiv.querySelectorAll('.blocklyTreeRow'),
			function(row) {
				var label = row.querySelector('.blocklyTreeLabel');
				return label && label.textContent.trim().length > 0;
			}
		);

		sourceCategories.forEach(function(category, index) {
			var row = categoryRows[index];
			if(!row) return;
			row.setAttribute('data-category-key', category.getAttribute('data-blockly-category'));
			row.setAttribute('data-category-color', category.getAttribute('colour'));
		});
	}
	
	$scope.focusEditor = function(){
		$timeout(function(){
			Blockly.svgResize($scope.workspace);
			var blocks = $scope.workspace.getAllBlocks();
			
			for(var b=0; b<blocks.length; b++){
				var block = blocks[b];
				block.rendered = true;
				block.render();
			}
			
			// Ri-applica gli attributi delle categorie dopo il resize
			$scope.addCategoryColorAttributes();
		},2);
		
	}
    
	
	$scope.onWindowResizeBlockly = function(event) {
		$scope.camera.aspect = ($("#blockly-geometry-panel .preview-area").width()/$("#blockly-geometry-panel .preview-area").height());
		$scope.camera.zoom = 1;
		$scope.camera.updateProjectionMatrix();
		$scope.renderer.setSize( $("#blockly-geometry-panel .preview-area").width(), $("#blockly-geometry-panel .preview-area").height() );
		$scope.orbit.update();
		$scope.render();
	}
	
	$scope.cancel = function(force){
		if(force){
			force = true;
		}else{
			force = false;
		}

		//animate();
		window.removeEventListener( 'resize', $scope.onWindowResizeUserdefined);
		$scope.geometryProperties = {
			name 				: "",
			blocks 			: "",
		}
		
		var broadcastParams = {
			select: false
		};
		
		$scope.deleteBlocklyWidgets();
		
		$rootScope.$broadcast("reactivateMain",broadcastParams);

		

		$("#blockly-geometry-panel").removeClass("animated2").addClass("animated2 fadeOutUp");
		$("#blockly-geometry-panel").on('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend', function(){
			$("#blockly-geometry-panel").removeClass("on animated2 fadeOutUp fadeInDown");
			$("#blockly-geometry-panel").off('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend');
		});	
		
		$scope.toInsert = null;
		$scope.consoleOpened = false;
		$scope.consoleErrors = [];	
		$scope.shapeId = 0;
		$scope.meshToEdit = null;
		$scope.blocklyObj = null;
		$scope.color = '#'+Math.floor(Math.random()*16777215).toString(16);
		if ($scope.toolboxObserver) { $scope.toolboxObserver.disconnect(); $scope.toolboxObserver = null; }
		if ($scope.workspace) {
			$scope.workspace.dispose();
			$scope.workspace = null;
		}
	}
	
	
});

window.sugarcadBlocklyComputeMeshSizes = function(mesh,returnBB){
	var workableBox = new THREE.Box3(
		new THREE.Vector3(),
		new THREE.Vector3()
	);
	var axes = ["x","y","z"];
	var initialized = {
		min : {
			x : false,
			y : false,
			z : false
		},
		max : {
			x : false,
			y : false,
			z : false
		}
	};

	var realMesh = mesh;
	
	realMesh.geometry.computeBoundingBox();
	var workableBox = realMesh.geometry.boundingBox.clone();
	workableBox.applyMatrix4(mesh.matrixWorld);

	return workableBox.max.sub(workableBox.min);	  
}

window.sugarcadBlocklyRoundMesh = function(geometry,size,precision){
	var mesh = new THREE.Mesh(geometry,new THREE.MeshNormalMaterial());
	if(size > 0){
		
		

		var edges = new THREE.EdgesGeometry( geometry );
		var g = new THREE.Geometry();
		var envVertices = [];
		var meshSizes = sugarcadBlocklyComputeMeshSizes(mesh);
		var newScale = new THREE.Vector3(1,1,1);


		newScale.x = (meshSizes.x - (2*size)) / meshSizes.x;
		newScale.y = (meshSizes.y - (2*size)) / meshSizes.y;
		newScale.z = (meshSizes.z - (2*size)) / meshSizes.z;

		//inserimento vertici da BufferGeometry a Geometry
		var a = edges.getAttribute('position').array;
		for (var i = 0; i < a.length; i+=3) {
			g.vertices.push(new THREE.Vector3 (a[i], a[i+1], a[i+2]));
		}
		g.mergeVertices();

		g.applyMatrix(
			new THREE.Matrix4().compose(
				new THREE.Vector3(0,0,0),
				new THREE.Quaternion(),
				newScale
			)
		);

		for(var v=0; v<g.vertices.length;v++){
			var geometry = new THREE.SphereGeometry(parseFloat(size),parseFloat(precision),parseFloat(precision)-2);

			for(var iv=0; iv<geometry.vertices.length;iv++){
				envVertices.push(geometry.vertices[iv].clone().add(g.vertices[v].clone()));
			}
		}
		
		var envGeometry = new THREE.ConvexGeometry( envVertices );

		envGeometry.computeBoundingBox();
		envGeometry.center();

		var clonedGeometry = geometry.clone();
		clonedGeometry.vertices = envGeometry.vertices;
		clonedGeometry.faces = envGeometry.faces;
		

		mesh.geometry.dispose();
		mesh.geometry = clonedGeometry;

		mesh.geometry.roundSize = size;
		mesh.geometry.roundPrecision = precision;

		//aggiorno la mappatura UV
		mesh.geometry.faceVertexUvs[0] = [];
			mesh.geometry.faces.forEach(function(face) {

					var components = ['x', 'y', 'z'].sort(function(a, b) {
							return Math.abs(face.normal[a]) > Math.abs(face.normal[b]);
					});

					var v1 = mesh.geometry.vertices[face.a];
					var v2 = mesh.geometry.vertices[face.b];
					var v3 = mesh.geometry.vertices[face.c];

					mesh.geometry.faceVertexUvs[0].push([
							new THREE.Vector2(v1[components[0]], v1[components[1]]),
							new THREE.Vector2(v2[components[0]], v2[components[1]]),
							new THREE.Vector2(v3[components[0]], v3[components[1]])
					]);

			});
	}

	mesh.geometry.uvsNeedUpdate = true;

	return mesh.geometry;
}
