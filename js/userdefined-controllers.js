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

sugarcadApp.controller('userdefinedGeometryController',function($scope, $rootScope,localStorageService,$http,$uibModal,$timeout){
	function t(key) { return ScholastiCADI18n.t("meshProperties.userDefined." + key); }

	$rootScope.userDefinedLabel = function (labels, technicalFallback) {
		var locale = ScholastiCADI18n.getLocale();
		var candidates = [locale, "en", "it"];
		for (var index = 0; labels && index < candidates.length; index++) {
			var value = labels[candidates[index]];
			if (typeof value === "string" && value.trim()) { return value; }
		}
		for (var key in labels) {
			if (Object.prototype.hasOwnProperty.call(labels, key) && typeof labels[key] === "string" && labels[key].trim()) { return labels[key]; }
		}
		return technicalFallback || "";
	};
	
	$scope.translations = {
		"it" : {
			"really_delete" 	: "Vuoi davvero cancellare questo parametro?",
			"add_parameter" 	: "Aggiungi parametro",
			"edit_parameter" 	: "Modifica parametro",
			"string"			: "stringa",
			"number"			: "numero",
			"bool"				: "vero / falso",
			"select"			: "lista opzioni",
			"missing_name"		: "ATTENZIONE: per poter generare la forma è necessario indicarne il nome dal tab 'Impostazioni generali'.",
			"missing_function"	: "Inserire la funzione per disegnare la forma.\nPer riferimento consultare la documentazione su https://threejs.org",
			"no_public"			: ""
		},
		"en" : {
			"really_delete" 	: "Do you really want to delete this parameter?",
			"add_parameter" 	: "Add parameter",
			"edit_parameter" 	: "Edit parameter",
			"string"			: "string",
			"number"			: "number",
			"bool"				: "true / false",
			"select"			: "options list",
			"missing_name"		: "WARNING: to generate the shape you must set the it's name in the 'General settings' tab.",
			"missing_function"	: "Please write the function to generate the shape.\nRead the refernce documentation on https://threejs.org"
		}
	}
	
	$scope.parametersTypes = {
		"string": "meshProperties.userDefined.typeString",
		"number": "meshProperties.userDefined.typeNumber",
		"boolean": "meshProperties.userDefined.typeBoolean",
		"select": "meshProperties.userDefined.typeSelect"
	};

	$scope.color = '#'+Math.floor(Math.random()*16777215).toString(16);
	
	
	
	
    
    
    
    $scope.addParameter = function(){
		var modalInstance = $uibModal.open({
			templateUrl: 'userdefinedParameterModal.html',
			controller: 'userdefinedParameterModalController',
			size: "md",
			backdrop : "static",
			resolve: {
				parameter: function () {
					return null;
        		},
        		translations : function(){
	        		return $scope.translations;
        		},
        		parametersTypes : function(){
	        		return $scope.parametersTypes;
        		}
        	}
      	});
      	
      	modalInstance.result.then(
      		function (parameter) {
	      		if(parameter.type == "select"){
		      		_.each(parameter.choices,function(choice){
			      		if(choice.def){
				      		parameter.value = choice.value;
			      		}
		      		});
	      		}
	      		$scope.geometryProperties.parameters.push(parameter);
	      		$scope.burp();
    		}, 
    		function () {}
		);
	}
	
	$scope.editParameter = function(par,index){
		var modalInstance = $uibModal.open({
			templateUrl: 'userdefinedParameterModal.html',
			controller: 'userdefinedParameterModalController',
			size: "md",
			backdrop : "static",
			resolve: {
				parameter: function () {
					return par;
        		},
        		translations : function(){
	        		return $scope.translations;
        		},
        		parametersTypes : function(){
	        		return $scope.parametersTypes;
        		}
        	}
      	});
      	
      	modalInstance.result.then(
      		function (parameter) {
	      		if(parameter.type == "select"){
		      		_.each(parameter.choices,function(choice){
			      		if(choice.def){
				      		parameter.value = choice.value;
			      		}
		      		});
	      		}
	      		$scope.geometryProperties.parameters[index] = parameter;
	      		$scope.originalParams = superClone($scope.geometryProperties.parameters);
	      		$scope.burp();
    		}, 
    		function () {}
		);
	}
	
	$scope.removeParameter = function(index){
		if(confirm(t("confirmDeleteParameter"))){
			$scope.geometryProperties.parameters.splice(index, 1);
		}
	}
	
	
	
	$scope.render = function() {
		$scope.controls.update();
		$scope.steadyLight.position.copy($scope.camera.position);
		$scope.renderer.render( $scope.scene, $scope.camera );
	}
	
	$scope.resetToDefaults = function(){
    	$scope.generatedParams = superClone($scope.originalParams);
    	$scope.geometryProperties.parameters = superClone($scope.originalParams);
		_.each($scope.generatedParams,function(param){
			if(!isNaN(parseFloat(param.value))){
				param.value = parseFloat(param.value);
			}
			if(!isNaN(parseFloat(param.min))){
				param.min = parseFloat(param.min);
			}
			if(!isNaN(parseFloat(param.max))){
				param.max = parseFloat(param.max);
			}
			if(!isNaN(parseFloat(param.step))){
				param.step = parseFloat(param.step);
			}
		});

		$scope.burp();
    }

	
	$scope.initPreview = function(shape){
		var lightPositions = [
			[0, 10000, 0], 		//sole
			[0, -10000, 0]		//inferi
		];
		
		
		var previewAreaSizes = {
			w : $("#userdefined-geometry-panel .preview-area").width(),
			h : $("#userdefined-geometry-panel .preview-area").height()
		}
			
		var gridSize = 200;
		var gridStep = 1;
		
		$scope.camera = new THREE.PerspectiveCamera(45, previewAreaSizes.w/previewAreaSizes.h, 1, 100000);
		
		$scope.geometryProperties = {
			name 		: "",
			credits 	: "",
			tags 		: "",
			sharecode 	: 0,
			visibility 	: "private",
			parameters 	: [],
			code 		: ""
		}
		
		$scope.generatedParams = [];
		$scope.originalParams = [];
		
		$scope.consoleOpened = false;
		$scope.consoleErrors = [];	
		$scope.toInsert = null;
		$scope.shapeId = 0;
		$scope.meshToEdit = null;
		$scope.currentLanguage = currentLanguage;
		$scope.paramsColumnOpened = false;
		


		if(window.ace && ace.config && !window.__aceConfigured) {
			var aceBasePath = (typeof root !== "undefined" ? root : "./") + "lib/ace";
			ace.config.set("basePath", aceBasePath);
			ace.config.set("workerPath", aceBasePath);
			ace.config.setModuleUrl("ace/mode/javascript_worker", aceBasePath + "/worker-javascript.js");
			window.__aceConfigured = true;
		}

		$scope.functionTextArea = ace.edit("userdefined-function");
		$scope.functionTextArea.setTheme("ace/theme/chrome");
	    $scope.functionTextArea.getSession().setMode("ace/mode/javascript");
	    $scope.functionTextArea.getSession().setUseWorker(false);
	    $scope.functionTextArea.getSession().setUseWrapMode(true);
	    $scope.functionTextArea.setShowPrintMargin(false);
	    $scope.functionTextArea.$blockScrolling = Infinity;
	    $scope.functionTextArea.setValue("");
		$scope.functionTextArea.setValue("");

		$scope.functionTextArea.on("change", function(e){
	   		$scope.geometryProperties.code = $scope.functionTextArea.getValue(); 
    	});
		
		if(typeof(shape) != "undefined"){
			$scope.meshToEdit = shape;


			credits = (shape.credits == null)?"":shape.credits;
			tags = (shape.tags == null)?"":shape.tags;
			sharecode = parseInt(shape.sharecode);
			shape = JSON.parse(shape.shape);
			$scope.geometryProperties = {
				name 		: shape.geometryName,
				credits 	: credits,
				tags 		: tags,
				sharecode 	: sharecode,
				visibility 	: shape.visibility,
				parameters 	: shape.parametersMap,
				code 		: shape.renderFunction
			}

			$scope.originalParams = superClone($scope.geometryProperties.parameters);
			$scope.shapeId = shape.geometryId;
			$scope.color = shape.geometryColor;
			$scope.functionTextArea.setValue(shape.renderFunction);
			$scope.functionTextArea.scrollPageUp();
			$scope.functionTextArea.renderer.updateFull();
			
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

		$scope.$watch('generatedParams', function() {
			clearTimeout($scope.paramsTimeout);
			$scope.paramsTimeout = setTimeout(function(){
				if($scope.generatedParams.length > 0){
					$scope.generate($scope.generatedParams,$scope.camera.position.clone());	
				}	
			},500);
	    },true);

		
		
		$("#userdefined-geometry-panel .preview-area .canvas").empty().append( $scope.renderer.domElement );
		window.addEventListener( 'resize', $scope.onWindowResizeUserdefined, {passive:true,capture:false} );
		
		
		$scope.render();
		
		if(typeof(shape) != "undefined"){
			$scope.generate();
			$scope.onWindowResizeUserdefined();
		}

		$scope.burp();
	}

	$scope.burp = function(){
		$scope.$broadcast("$$rebind::userdefinedBurp");
	}

	$scope.$on( 'stopAnimation', function(event){
		$scope.stopAnimation();
	} );
	
	$scope.focusEditor = function(){
		$scope.functionTextArea.renderer.updateFull();
		$scope.functionTextArea.focus();
		$scope.functionTextArea.clearSelection();
	}
	
	$scope.$on("initDrawerUserdefined",function(e,params){
		if(typeof(params) != "undefined"){
			$scope.initPreview(params.geometry);		
		}else{
			$scope.initPreview();	
		}
	});
	
	
	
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
	
	$scope.generate = function(params,cameraPos){
		
		if($scope.geometryProperties.name.trim().length > 0){
			try{
				if($scope.geometryProperties.code.trim().length > 0){
					var parameters = {};
					
					var toDel = $scope.scene.getObjectByName("userdefined-preview");
					
					if(typeof(toDel) != "undefined"){
						$scope.scene.remove(toDel);
						toDel.geometry.dispose();
						toDel.material.dispose();
					}	
					
					
					var pars = $scope.geometryProperties.parameters;
					if(typeof(params) != "undefined"){
						pars = params;
					}
					
					_.each(pars,function(parameter){
						
						if(!isNaN(parseFloat(parameter.value))){
							parameter.value = parseFloat(parameter.value);
						}
						if(!isNaN(parseFloat(parameter.min))){
							parameter.min = parseFloat(parameter.min);
						}
						if(!isNaN(parseFloat(parameter.max))){
							parameter.max = parseFloat(parameter.max);
						}
						if(!isNaN(parseFloat(parameter.step))){
							parameter.step = parseFloat(parameter.step);
						}
						if(parameter.type == "boolean"){
							parameter.value = JSON.parse(parameter.value);
						}

						parameters[parameter.id] = parameter.value;
						/*
						
						
						
						
						
						var paramValue = parameter.value;
						if(parameter.type=="string"){
							paramValue = "'"+paramValue+"'";
						}
						parameters[parameter.id] = paramValue;*/
					});
					
					var toDel = $scope.$parent.scene.getObjectByName("userdefined-preview");
					if(typeof(toDel) != "undefined"){
						$scope.scene.remove(toDel);
						toDel.geometry.dispose();
						toDel.material.dispose();
					}	
					
					
					var totCode = 
					"this.geometryId = "+JSON.stringify($scope.shapeId)+";"+
					"this.geometryColor = "+JSON.stringify($scope.color)+";"+
					"this.geometryName = "+JSON.stringify($scope.geometryProperties.name)+";"+
					"this.visibility = "+JSON.stringify($scope.geometryProperties.visibility)+";"+
					"this.parameters = "+JSON.stringify(parameters)+";"+
					"this.parametersMap = "+JSON.stringify(pars)+";"+
					"this.renderFunction = "+JSON.stringify($scope.geometryProperties.code)+";"+
					$scope.geometryProperties.code;
					
					var userdefinedgeometry = new THREE.UserDefinedGeometry(totCode);
					if(userdefinedgeometry && userdefinedgeometry.securityBlocked){
						throw new Error(ScholastiCADI18n.t("meshProperties.userDefined.securityDisabled"));
					}
					userdefinedgeometry.computeFlatVertexNormals();
					var material = new THREE.MeshPhongMaterial( {color: $scope.color,side: THREE.DoubleSide} );
					var obj = new THREE.Mesh( userdefinedgeometry, material );
					
					obj.geometry.computeBoundingBox();
					obj.geometry.computeBoundingSphere();
					obj.geometry.center();
					obj.name = "userdefined-preview";
					var meshSizes = obj.geometry.boundingBox.max.sub(obj.geometry.boundingBox.min);
					obj.position.x = 0;
					obj.position.y = meshSizes.y/2;
					obj.position.z = 0;
					obj.originalHex = new THREE.Color($scope.color);	
		
					$scope.scene.add(obj);
					
					var bb = obj.geometry.boundingBox;

					if(typeof(cameraPos) == "undefined"){
						var meshZdist = Math.abs((obj.position.z) - ((bb.max.z - bb.min.z)/2) + (bb.max.z - bb.min.z));
						var aspect = $("#userdefined-geometry-panel .preview-area").width()/$("#userdefined-geometry-panel .preview-area").height();
						var radius = obj.geometry.boundingSphere.radius;
						var vFOV = $scope.camera.fov * Math.PI / 180;
						//var dist = Math.abs( aspect * radius / Math.sin( vFOV/2 ));
						var dist = Math.abs( Math.max(meshSizes.x,meshSizes.y) / Math.sin( vFOV/2 ));
						var height = 2 * Math.tan( vFOV / 2 ) * dist;
						
						var controlsCenterInitial = $scope.orbit.center;
						var controlsCenterFinal = new THREE.Vector3(obj.position.x,0,obj.position.z);
						
						var cameraInitialValues = $scope.camera.position.clone();
						var cameraFinalValues = controlsCenterFinal.clone().add(new THREE.Vector3(0, obj.position.y + height, meshZdist+dist));
						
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
					
					$scope.toInsert = obj;
					$scope.consoleErrors = [];
					
					$scope.generatedParams = $scope.geometryProperties.parameters;
					_.each($scope.generatedParams,function(param){
						if(!isNaN(parseFloat(param.value))){
							param.value = parseFloat(param.value);
						}
						if(!isNaN(parseFloat(param.min))){
							param.min = parseFloat(param.min);
						}
						if(!isNaN(parseFloat(param.max))){
							param.max = parseFloat(param.max);
						}
						if(!isNaN(parseFloat(param.step))){
							param.step = parseFloat(param.step);
						}
					});
					
					
				}else{
					$scope.consoleErrors.push({stack:t("missingFunction")});
				}
			}catch(err){
				$scope.consoleErrors.push(err);	
			}
		}else{
			alert(t("missingName"));
		}
		$scope.burp();
	}

	$scope.updateColor = function($event, color){
		$scope.color = color;
	}

	$scope.inputRangeReset = function(index,value){
		$timeout(function(){
			angular.element("#userdefined-range-input-preview"+index).val(value);
		},0);
	}
	
	$scope.ok = function(){
		
		/*if($scope.toInsert != null){
			$scope.toInsert.name = "";
			$scope.toInsert.castShadow = true;
			$scope.toInsert.receiveShadow = false;
			$scope.toInsert.geometry.center();
			
			var meshSizes = $scope.toInsert.geometry.boundingBox.max.sub($scope.toInsert.geometry.boundingBox.min);
		}*/
		
		if($scope.toInsert != null){
			
			var toDel = $scope.$parent.scene.getObjectByName("userdefined-preview");
					
			if(typeof(toDel) != "undefined"){
				$scope.scene.remove(toDel);
				toDel.geometry.dispose();
				toDel.material.dispose();
			}	
			
			var parameters = {};
			
			_.each($scope.geometryProperties.parameters,function(parameter){
				if(!isNaN(parseFloat(parameter.value))){
					parameter.value = parseFloat(parameter.value);
				}
				if(!isNaN(parseFloat(parameter.min))){
					parameter.min = parseFloat(parameter.min);
				}
				if(!isNaN(parseFloat(parameter.max))){
					parameter.max = parseFloat(parameter.max);
				}
				if(!isNaN(parseFloat(parameter.step))){
					parameter.step = parseFloat(parameter.step);
				}
				parameters[parameter.id] = parameter.value;
			});
			
			var totCode = 
				"this.geometryId = "+JSON.stringify($scope.shapeId)+";"+
				"this.geometryColor = "+JSON.stringify($scope.color)+";"+
				"this.geometryName = "+JSON.stringify($scope.geometryProperties.name)+";"+
				"this.visibility = "+JSON.stringify($scope.geometryProperties.visibility)+";"+
				"this.parameters = "+JSON.stringify(parameters)+";"+
				"this.parametersMap = "+JSON.stringify($scope.geometryProperties.parameters)+";"+
				"this.renderFunction = "+JSON.stringify($scope.geometryProperties.code)+";"+
			$scope.geometryProperties.code;
					
			var userdefinedgeometry = new THREE.UserDefinedGeometry(totCode);
			if(userdefinedgeometry && userdefinedgeometry.securityBlocked){
				if(typeof toastr !== "undefined" && toastr && typeof toastr.warning === "function"){
					toastr.warning(ScholastiCADI18n.t("meshProperties.userDefined.securityDisabled"));
				}
				return;
			}
			
			$scope.toInsert.name = "";
			$scope.toInsert.castShadow = true;
			$scope.toInsert.receiveShadow = false;
			
			$scope.toInsert.geometry.dispose();
			$scope.toInsert.geometry = userdefinedgeometry;
			$scope.toInsert.geometry.center();
			
			var meshSizes = $scope.toInsert.geometry.boundingBox.max.sub($scope.toInsert.geometry.boundingBox.min);
		
			$scope.toInsert.position.x = 0;
			$scope.toInsert.position.y = meshSizes.y/2;
			$scope.toInsert.position.z = 0;
			
			$scope.$parent.selectionGroup.flush();
			$scope.$parent.transformer.detach();
							
			var owner = userInfos.id;
			var ownerIdType = "id";
			if(userInfos.global_id.length > 0){
				owner = userInfos.global_id;
				ownerIdType = "global_id";
			}
			
			var canvas = $("#userdefined-geometry-panel .preview-area canvas")[0];
			var screenshot = new Image();
			
			
			screenshot.src = canvas.toDataURL("image/jpeg", 1);
			var geom = $scope.toInsert.geometry.toJSON();
			
			
			
			screenshot.onload = function(){

				var toSend = {
					"act"			: "saveShape",
					"owner" 		: owner,
					"owner_type" 	: ownerIdType,
					"credits"		: $scope.geometryProperties.credits,
					"tags" 			: $scope.geometryProperties.tags,
					"sharecode"		: $scope.geometryProperties.sharecode,
					"shape"			: $scope.toInsert.geometry.toJSON(),
					"screenshot"	: screenshot.src,
				};
				
				$http({
				    method: "post",
				    url: root+"ajax.php",
				    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
				    transformRequest: $scope.$parent.transformRequestForPost,
				    data: toSend,
				    ignoreLoadingBar: false,
				    timeout : 30000
				})
				.success(function (data, status, headers, config) {
					
					if(data.resp == "ok"){
						if(data.shapeId.length > 0 ){
							$scope.toInsert.geometry.geometryId = data.shapeId;
						}
						
						/*if(typeof force == "undefined"){
							toastr.success(translations[currentLanguage]["save_ok"]);			
						}*/
						if($scope.meshToEdit == null){
							$scope.$parent.newMesh = $scope.$parent.addObject($scope.toInsert);		
							$scope.$parent.selectedObjects = [];
							$scope.$parent.initHistory();
							$scope.$parent.render();
						}
						$scope.cancel();
					}else if(data.resp == "ni"){
						//alert(tra);
						$scope.cancel();
					}else{
						//alert(data.data);
					}
					
				})
				.error(function(data, status, headers, config) {});	
			}
			
			
			

			
				
			/*$scope.$parent.newMesh = $scope.$parent.addObject($scope.toInsert);		
			$scope.$parent.selectedObjects = [];
	
			$scope.$parent.render();
			$scope.cancel();*/
		}
		
		
	}
	
	$scope.onWindowResizeUserdefined = function(event) {
		$scope.camera.aspect = ($("#userdefined-geometry-panel .preview-area").width()/$("#userdefined-geometry-panel .preview-area").height());
		$scope.camera.zoom = 1;
		$scope.camera.updateProjectionMatrix();
		$scope.renderer.setSize( $("#userdefined-geometry-panel .preview-area").width(), $("#userdefined-geometry-panel .preview-area").height() );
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
			name 		: "",
			credits 	: "",
			tags 		: "",
			sharecode 	: 0,
			visibility 	: "private",
			parameters 	: [],
			code 		: ""
		}
		
		
		$(".code-area .tabs-left .nav li").removeClass("active");
		$(".code-area .tabs-left .nav li").first().find("a").trigger("click");
		
		var broadcastParams = {
			select: false
		};
		
		$rootScope.$broadcast("reactivateMain",broadcastParams);
		$("#userdefined-geometry-panel").removeClass("animated2").addClass("animated2 fadeOutUp");
		$("#userdefined-geometry-panel").on('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend', function(){
			$("#userdefined-geometry-panel").removeClass("on animated2 fadeOutUp fadeInDown");
			$("#userdefined-geometry-panel").off('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend');
		});	
		
		$scope.toInsert = null;
		$scope.consoleOpened = false;
		$scope.consoleErrors = [];	
		$scope.functionTextArea.getSession().setUndoManager(new ace.UndoManager());
		$scope.functionTextArea.setValue("");
		$scope.shapeId = 0;
		$scope.meshToEdit = null;
		$scope.color = '#'+Math.floor(Math.random()*16777215).toString(16);
		$scope.generatedParams = [];
		$scope.originalParams = [];
		$scope.paramsColumnOpened = false;
	}
	
	
});

sugarcadApp.controller('userdefinedParameterModalController', function ($scope, $uibModalInstance, $http, parameter, translations, parametersTypes) {
	
	$scope.translations = translations;
	$scope.modalTitleKey = "meshProperties.userDefined.addParameter";
	$scope.parametersTypes = parametersTypes;
	
	if(parameter == null){
		$scope.parameter = {
			id 			: "",
			labels 		: {
				it : "",
				en : ""
			},
			type 		: "",
			value 		: null,
			choices 	: [],
			max 		: null,
			min 		: null,
			step		: 1
		};
	}else{
		$scope.modalTitleKey = "meshProperties.userDefined.editParameter";
		$scope.parameter = parameter;	
	}
	
	$scope.addChoice = function(){
		$scope.parameter.choices.push({
			value 	: null,
			label 	: {
				it : "",
				en : ""
			},
			def 	: false
		});
	}
	
	$scope.removeChoice = function(index){
		$scope.parameter.choices.splice(index, 1);
	}

	$scope.ok = function () {
    	$uibModalInstance.close($scope.parameter);
  	};
    
    //chiudi la modale
    $scope.cancel = function () {
    	$uibModalInstance.dismiss('cancel');
  	};
  	
});
