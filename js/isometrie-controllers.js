/**   Software di modellazione 3D ScholastiCAD
 *    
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
 *    but WITHOUT EVEN THE IMPLIED WARRANTY OF MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *    GNU Affero General Public License for more details.
 *
 *    You should have received a copy of the GNU Affero General Public License
 *    along with this program.  If not, see <http://www.gnu.org/licenses/>.
**/

sugarcadApp.controller('isometrieController',function($scope, $rootScope,localStorageService,$http,$timeout){
	function translate(key, params){
		return ScholastiCADI18n.t(key, params);
	}

	
	// Inizializza tutte le variabili IMMEDIATAMENTE
	$scope.selectedObject = null;
	$scope.isometrieType = 'rotation'; // default
	$scope.isometrieTypeLabel = translate('isometry.type.rotation');
	$scope.dropdownOpen = false;
	$scope.horizontalImagePlane = null;
	$scope.backgroundVisible = true;
	$scope.sceneReferenceObjects = [];
	$scope.sceneReferenceHold = false;
	$scope.previewSourceObjectName = null;
	
	// Variabili per riflessione
	$scope.reflectionAxis = 'x'; // default
	$scope.reflectionDistance = 10; // default 10mm
	$scope.reflectionRotation = 0; // default 0 gradi, rotazione dell'oggetto su se stesso
	$scope.reflectedObject = null; // solido riflesso nella preview
	$scope.reflectionPlane = null; // piano di riflessione visualizzato
	$scope.mergeOnInsert = true; // default: crea solido unico
	$scope.originalGeometry = null; // geometria originale senza rotazione (per poter riapplicare la rotazione)
	$scope.isEditingReflectionDistance = false;
	$scope.isEditingReflectionRotation = false;

	var isIsometrieDebugEnabled = function(){
		return typeof window !== "undefined" && !!window.SCHOLASTICAD_ISOMETRIE_DEBUG;
	};

	var debugRound = function(value){
		return Number.isFinite(value) ? Number(value.toFixed(9)) : value;
	};

	var debugVector = function(vector){
		if(!vector){
			return null;
		}
		return {
			x: debugRound(vector.x),
			y: debugRound(vector.y),
			z: debugRound(vector.z)
		};
	};

	var debugEuler = function(euler){
		if(!euler){
			return null;
		}
		return {
			x: debugRound(euler.x),
			y: debugRound(euler.y),
			z: debugRound(euler.z),
			order: euler.order || "XYZ"
		};
	};

	var debugMatrix = function(matrix){
		if(!matrix || !matrix.elements){
			return null;
		}
		return matrix.elements.map(debugRound);
	};

	var debugBox = function(box){
		if(!box || !box.min || !box.max){
			return null;
		}
		var size = box.getSize(new THREE.Vector3());
		var center = box.getCenter(new THREE.Vector3());
		return {
			min: debugVector(box.min),
			max: debugVector(box.max),
			size: debugVector(size),
			center: debugVector(center)
		};
	};

	var debugMeshReport = function(mesh){
		if(!mesh || !mesh.geometry){
			return {
				name: mesh && mesh.name ? mesh.name : null,
				missingGeometry: true
			};
		}
		mesh.updateMatrix();
		mesh.updateMatrixWorld(true);
		var localBox = null;
		var worldBox = null;
		try {
			mesh.geometry.computeBoundingBox();
			if(mesh.geometry.boundingBox){
				localBox = mesh.geometry.boundingBox.clone();
				worldBox = localBox.clone().applyMatrix4(mesh.matrixWorld);
			}
		} catch(e) {
			localBox = null;
			worldBox = null;
		}
		return {
			name: mesh.name || "",
			type: mesh.type || "",
			geometryType: mesh.geometry.type || "",
			hole: !!mesh.hole,
			position: debugVector(mesh.position),
			rotation: debugEuler(mesh.rotation),
			scale: debugVector(mesh.scale),
			matrix: debugMatrix(mesh.matrix),
			matrixWorld: debugMatrix(mesh.matrixWorld),
			parentName: mesh.parent && mesh.parent.name ? mesh.parent.name : null,
			parentType: mesh.parent && mesh.parent.type ? mesh.parent.type : null,
			localBoundingBox: debugBox(localBox),
			worldBoundingBox: debugBox(worldBox),
			vertexCount: mesh.geometry.vertices ? mesh.geometry.vertices.length : undefined,
			faceCount: mesh.geometry.faces ? mesh.geometry.faces.length : undefined,
			hasBooleanBody: !!mesh.geometry.booleanBody,
			hasRawTransform: !!mesh.rawTransform,
			hasTransformations: Array.isArray(mesh.transformations)
		};
	};

	var logIsometrieDebug = function(eventName, payload){
		if(!isIsometrieDebugEnabled()){
			return;
		}
		var eventPayload = payload || {};
		eventPayload.isometrieType = $scope.isometrieType;
		if(typeof window !== "undefined" && window.logScholastiCADIsometrieDebugEvent){
			window.logScholastiCADIsometrieDebugEvent(eventName, eventPayload);
			return;
		}
		window.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG = window.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG || [];
		window.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG.push({
			event: eventName,
			time: new Date().toISOString(),
			payload: eventPayload
		});
	};

	if(typeof window !== "undefined" && !window.downloadScholastiCADIsometrieDebugLog){
		window.downloadScholastiCADIsometrieDebugLog = function(){
			var now = new Date();
			var pad = function(value){ return String(value).padStart(2, "0"); };
			var stamp = now.getFullYear() +
				pad(now.getMonth() + 1) +
				pad(now.getDate()) + "-" +
				pad(now.getHours()) +
				pad(now.getMinutes()) +
				pad(now.getSeconds());
			var payload = {
				timestamp: now.toISOString(),
				metadata: {
					app: "ScholastiCAD",
					logType: "isometrie-debug",
					flag: "SCHOLASTICAD_ISOMETRIE_DEBUG"
				},
				events: window.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG || []
			};
			var blob = new Blob([JSON.stringify(payload, null, 2)], {type: "application/json"});
			var url = URL.createObjectURL(blob);
			var link = document.createElement("a");
			link.href = url;
			link.download = "scholasticad-isometrie-debug-" + stamp + ".json";
			document.body.appendChild(link);
			link.click();
			document.body.removeChild(link);
			URL.revokeObjectURL(url);
		};
	}

	if(typeof window !== "undefined" && !window.clearScholastiCADIsometrieDebugLog){
		window.clearScholastiCADIsometrieDebugLog = function(){
			window.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG = [];
			return window.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG;
		};
	}

	var debugMeshList = function(objects){
		var list = [];
		if(!objects){
			return list;
		}
		for(var i = 0; i < objects.length; i++){
			list.push(debugMeshReport(objects[i]));
		}
		return list;
	};

	var hasRuntimeTransformRisk = function(mesh){
		if(!mesh || !mesh.scale || !mesh.rotation){
			return false;
		}
		var eps = 1e-7;
		var scaleRisk = Math.abs(mesh.scale.x - 1) > eps ||
			Math.abs(mesh.scale.y - 1) > eps ||
			Math.abs(mesh.scale.z - 1) > eps;
		var rotationRisk = Math.abs(mesh.rotation.x) > eps ||
			Math.abs(mesh.rotation.y) > eps ||
			Math.abs(mesh.rotation.z) > eps;
		return scaleRisk || rotationRisk;
	};

	function clonePlain(value){
		if(value === undefined || value === null){
			return value;
		}
		return JSON.parse(JSON.stringify(value));
	}

	function matrixFromArrayOrMatrix(matrixLike){
		if(!matrixLike){
			return null;
		}
		if(matrixLike.elements && matrixLike.elements.length === 16){
			return matrixLike.clone ? matrixLike.clone() : new THREE.Matrix4().fromArray(matrixLike.elements);
		}
		if(Array.isArray(matrixLike) && matrixLike.length === 16){
			return new THREE.Matrix4().fromArray(matrixLike);
		}
		return null;
	}

	function matrixToArray(matrixLike){
		if(!matrixLike){
			return null;
		}
		if(matrixLike.elements && matrixLike.elements.length === 16){
			return matrixLike.elements.slice();
		}
		if(Array.isArray(matrixLike) && matrixLike.length === 16){
			return matrixLike.slice();
		}
		return null;
	}

	function copyNestedIsometrieMetadataForRotatedCopy(source, target, instanceMatrix){
		if(!source || !target || source._isometrieMerge !== true || !instanceMatrix){
			return false;
		}
		target._isometrieMerge = true;
		target._fromIsometrie = source._fromIsometrie !== undefined ? source._fromIsometrie : true;

		var transformedWorld = matrixFromArrayOrMatrix(source._isometrieWorldMatrix);
		if(transformedWorld){
			target._isometrieWorldMatrix = new THREE.Matrix4().multiplyMatrices(instanceMatrix, transformedWorld);
		}

		var transformedSeparationBase = matrixFromArrayOrMatrix(source._isometrieSeparationBaseWorldMatrix);
		if(transformedSeparationBase){
			target._isometrieSeparationBaseWorldMatrix = new THREE.Matrix4().multiplyMatrices(instanceMatrix, transformedSeparationBase);
		}else if(target._isometrieWorldMatrix){
			target._isometrieSeparationBaseWorldMatrix = target._isometrieWorldMatrix.clone();
		}

		if(Array.isArray(source._isometriePartsSerialized)){
			target._isometriePartsSerialized = clonePlain(source._isometriePartsSerialized);
		}

		if(Array.isArray(source._isometrieParts)){
			target._isometrieParts = [];
			for(var ip = 0; ip < source._isometrieParts.length; ip++){
				var sourcePart = source._isometrieParts[ip];
				var sourcePartWorld = sourcePart ? matrixFromArrayOrMatrix(sourcePart.matrixWorld) : null;
				if(!sourcePart || !sourcePart.name || !sourcePartWorld){
					continue;
				}
				target._isometrieParts.push({
					name: sourcePart.name,
					matrixWorld: new THREE.Matrix4().multiplyMatrices(instanceMatrix, sourcePartWorld)
				});
			}
		}
		return true;
	}

	function serializeIsometriePart(obj){
		if(!obj){
			return null;
		}
		var serializeIsometrieParts = function(parts){
			if(!Array.isArray(parts)){
				return null;
			}
			var result = [];
			for(var ip = 0; ip < parts.length; ip++){
				var part = parts[ip];
				if(part && part.name && part.matrixWorld){
					var matrix = matrixToArray(part.matrixWorld);
					if(matrix){
						result.push({
							name: part.name,
							matrixWorld: matrix
						});
					}
				}
			}
			return result;
		};
		var attachNestedIsometrieMetadata = function(target){
			if(!target || !obj._isometrieMerge){
				return;
			}
			target._isometrieMerge = true;
			if(obj._isometrieWorldMatrix){
				target._isometrieWorldMatrix = matrixToArray(obj._isometrieWorldMatrix);
			}
			if(obj._isometrieSeparationBaseWorldMatrix){
				target._isometrieSeparationBaseWorldMatrix = matrixToArray(obj._isometrieSeparationBaseWorldMatrix);
			}
			if(Array.isArray(obj._isometrieParts)){
				target._isometrieParts = serializeIsometrieParts(obj._isometrieParts);
			}
			if(Array.isArray(obj._isometriePartsSerialized)){
				target._isometriePartsSerialized = clonePlain(obj._isometriePartsSerialized);
			}
		};
		// IMPORTANTE: Prima di serializzare, verifica se la geometria è parametrica.
		// Se sì, convertila in Geometry semplice per preservare le trasformazioni applicate con applyMatrix().
		// Altrimenti toJSON() salva i parametri originali e perde le modifiche ai vertici.
		var originalGeometry = null;
		var needsRestore = false;
		if(obj.geometry && obj.geometry.type && obj.geometry.type !== "Geometry" && obj.geometry.type !== "BufferGeometry" && obj.geometry.type !== "BooledGeometry"){
			// Geometria parametrica (BoxGeometry, SphereGeometry, etc.) - converte in Geometry semplice
			originalGeometry = obj.geometry;
			needsRestore = true;
			try {
				var plainGeom = new THREE.Geometry();
				// Copia vertici
				if(originalGeometry.vertices){
					for(var v = 0; v < originalGeometry.vertices.length; v++){
						plainGeom.vertices.push(originalGeometry.vertices[v].clone());
					}
				}
				// Copia facce
				if(originalGeometry.faces){
					for(var f = 0; f < originalGeometry.faces.length; f++){
						var face = originalGeometry.faces[f];
						var newFace = new THREE.Face3(face.a, face.b, face.c, face.normal ? face.normal.clone() : null, face.color ? face.color.clone() : null, face.materialIndex);
						if(face.vertexNormals && face.vertexNormals.length > 0){
							newFace.vertexNormals = face.vertexNormals.map(function(vn){ return vn.clone(); });
						}
						plainGeom.faces.push(newFace);
					}
				}
				// Copia faceVertexUvs
				if(originalGeometry.faceVertexUvs && originalGeometry.faceVertexUvs.length > 0){
					plainGeom.faceVertexUvs = [];
					for(var u = 0; u < originalGeometry.faceVertexUvs.length; u++){
						plainGeom.faceVertexUvs[u] = originalGeometry.faceVertexUvs[u].map(function(uvSet){
							return uvSet.map(function(uv){ return uv.clone(); });
						});
					}
				}
				plainGeom.computeBoundingBox();
				plainGeom.computeBoundingSphere();
				plainGeom.computeFaceNormals();
				plainGeom.computeVertexNormals();
				obj.geometry = plainGeom;
			} catch(e){
				console.warn("serializeIsometriePart: impossibile convertire geometria parametrica", e);
				needsRestore = false;
			}
		}
		var partJson = obj.toJSON ? obj.toJSON() : null;
		// Ripristina geometria originale
		if(needsRestore && originalGeometry){
			obj.geometry = originalGeometry;
		}
		var partHex = null;
		if(obj.originalHex){
			if(typeof obj.originalHex.getHex === "function"){
				partHex = obj.originalHex.getHex();
			}else if(obj.originalHex.r !== undefined){
				partHex = {r: obj.originalHex.r, g: obj.originalHex.g, b: obj.originalHex.b};
			}
		}
		var rawTransform = {
			rotation: obj.rotation ? obj.rotation.clone() : new THREE.Euler(0,0,0,"XYZ"),
			scale: obj.scale ? obj.scale.clone() : new THREE.Vector3(1,1,1),
			translation: obj.position ? obj.position.clone() : new THREE.Vector3()
		};
		if(partJson){
			partJson.originalHex = partHex !== null ? partHex : (obj.material && obj.material.color ? obj.material.color.getHex() : null);
			partJson.hole = !!obj.hole;
			partJson.rawTransform = {
				rotation: {_x: rawTransform.rotation.x, _y: rawTransform.rotation.y, _z: rawTransform.rotation.z, _order: rawTransform.rotation.order || "XYZ"},
				scale: {x: rawTransform.scale.x, y: rawTransform.scale.y, z: rawTransform.scale.z},
				translation: {x: rawTransform.translation.x, y: rawTransform.translation.y, z: rawTransform.translation.z}
			};
			partJson.transformations = Array.isArray(obj.transformations) ? obj.transformations : [];
			attachNestedIsometrieMetadata(partJson);
			if(partJson.object){
				delete partJson.object.rawTransform;
				delete partJson.object.originalHex;
				delete partJson.object.hole;
				attachNestedIsometrieMetadata(partJson.object);
				if(Array.isArray(partJson.object.children) && $scope.$parent && typeof $scope.$parent.scanChildrenForSave === "function"){
					// toJSON keeps the live UUIDs, including those of nested Boolean operands.
					var originals = new Map();
					obj.traverse(function(child){ originals.set(child.uuid, child); });
					partJson.object.children = $scope.$parent.scanChildrenForSave(partJson.object.children, partJson, obj.name, originals);
				}
			}
		}
		return {
			name: obj.name || "",
			json: partJson,
			originalHex: partHex,
			hole: !!obj.hole,
			rawTransform: {
				rotation: {_x: rawTransform.rotation.x, _y: rawTransform.rotation.y, _z: rawTransform.rotation.z, _order: rawTransform.rotation.order || "XYZ"},
				scale: {x: rawTransform.scale.x, y: rawTransform.scale.y, z: rawTransform.scale.z},
				translation: {x: rawTransform.translation.x, y: rawTransform.translation.y, z: rawTransform.translation.z}
			}
		};
	}

	// Variabili per traslazione
	$scope.translationAxis = 'x'; // default: asse X
	$scope.translationStep = 22; // default 22mm (spaziatura tra elementi)
	$scope.translationCopies = 3; // default 3 elementi (1 originale + 2 copie)
	$scope.translationBidirectional = false; // default: solo verso positivo
	$scope.translatedObjects = []; // array di oggetti traslati nella preview
	$scope.translationAxisIndicator = null; // piano indicatore direzione traslazione
	$scope.isEditingTranslationStep = false;
	$scope.isEditingTranslationCopies = false;

	// Variabili per rotazione
	$scope.rotationAxis = 'z'; // default: asse Z (verticale)
	$scope.rotationDistance = 22; // default 22mm (distanza dall'asse)
	$scope.rotationElements = 3; // default 3 elementi (distribuiti su 360°)
	$scope.rotationOffset = 0; // default 0 gradi - offset angolare di tutta la simmetria
	$scope.rotatedObjects = []; // array di oggetti ruotati nella preview
	$scope.rotationAxisIndicator = null; // linea indicatore asse di rotazione
	$scope.isEditingRotationDistance = false;
	$scope.isEditingRotationElements = false;

	// Variabile condivisa per rotazione e traslazione: rotazione del singolo elemento su se stesso
	$scope.elementSelfRotation = 0; // default 0 gradi

	// Calcola il max per la distanza basato sulla dimensione del piano
	// Formula: Math.floor(Math.min(w, h) / 2)
	$scope.maxDistance = 125; // default iniziale (piano 250x250 -> 125)
	$scope.getMaxDistance = function() {
		// Prova prima gridSize locale, poi quello del parent
		var gridSize = $scope.gridSize;
		if(!gridSize || !gridSize.w || !gridSize.h) {
			gridSize = $scope.$parent && $scope.$parent.gridSize;
		}
		if(!gridSize || !gridSize.w || !gridSize.h) {
			gridSize = $scope.$parent && $scope.$parent.modelerSettings && $scope.$parent.modelerSettings.gridSize;
		}
		if(gridSize && gridSize.w && gridSize.h) {
			// Usa il minore delle due lunghezze, diviso 2 e arrotondato
			var max = Math.floor(Math.min(gridSize.w, gridSize.h) / 2);
			$scope.maxDistance = max;
			console.log('[Isometrie] getMaxDistance: gridSize=', gridSize.w, 'x', gridSize.h, '-> maxDistance=', max);
			return max;
		}
		console.log('[Isometrie] getMaxDistance: gridSize non disponibile, uso default 125');
		$scope.maxDistance = 125; // default se gridSize non è disponibile
		return 125;
	};
	// Calcola subito il maxDistance dal parent se disponibile
	$timeout(function() {
		$scope.getMaxDistance();
	}, 0);

	// Watcher per aggiornare maxDistance quando cambia la dimensione del piano (locale)
	$scope.$watch('gridSize', function(newVal, oldVal) {
		if(newVal && (newVal.w !== (oldVal && oldVal.w) || newVal.h !== (oldVal && oldVal.h))) {
			$scope.getMaxDistance();
			// Clamp i valori correnti se superano il nuovo max
			if($scope.rotationDistance > $scope.maxDistance) {
				$scope.rotationDistance = $scope.maxDistance;
			}
			if($scope.reflectionDistance > $scope.maxDistance) {
				$scope.reflectionDistance = $scope.maxDistance;
			}
		}
	}, true);

	// Watcher per aggiornare maxDistance quando cambia la dimensione del piano (dal parent)
	$scope.$watch(function() {
		var gs = $scope.$parent && $scope.$parent.gridSize;
		return gs ? (gs.w + 'x' + gs.h) : null;
	}, function(newVal, oldVal) {
		if(newVal && newVal !== oldVal) {
			// Aggiorna anche il gridSize locale
			if($scope.$parent && $scope.$parent.gridSize) {
				$scope.gridSize = $scope.$parent.gridSize;
			}
			$scope.getMaxDistance();
			// Clamp i valori correnti se superano il nuovo max
			if($scope.rotationDistance > $scope.maxDistance) {
				$scope.rotationDistance = $scope.maxDistance;
			}
			if($scope.reflectionDistance > $scope.maxDistance) {
				$scope.reflectionDistance = $scope.maxDistance;
			}
		}
	});

	// Watcher per aggiornare maxDistance quando cambia gridSize dentro modelerSettings
	$scope.$watch(function() {
		var gs = $scope.$parent && $scope.$parent.modelerSettings && $scope.$parent.modelerSettings.gridSize;
		return gs ? (gs.w + 'x' + gs.h) : null;
	}, function(newVal, oldVal) {
		if(newVal && newVal !== oldVal) {
			if($scope.$parent && $scope.$parent.modelerSettings && $scope.$parent.modelerSettings.gridSize) {
				$scope.gridSize = $scope.$parent.modelerSettings.gridSize;
			}
			$scope.getMaxDistance();
			if($scope.rotationDistance > $scope.maxDistance) {
				$scope.rotationDistance = $scope.maxDistance;
			}
			if($scope.reflectionDistance > $scope.maxDistance) {
				$scope.reflectionDistance = $scope.maxDistance;
			}
		}
	});

	// Cambio asse di riflessione da UI
	$scope.selectReflectionAxis = function(axis) {
		$scope.reflectionAxis = axis;
		$scope.updateReflection();
	};
	
	// Usa $watch per monitorare i cambiamenti di reflectionDistance e reflectionRotation
	// Questo è più affidabile di ng-change per gli slider
	$scope.$watch('reflectionDistance', function(newVal, oldVal) {
		if(newVal === oldVal) return;
		// Normalizza a numero per slider + input (Angular tende a passare stringhe)
		var num = parseFloat(newVal);
		if(isNaN(num)) {
			// Se non è un numero valido, ripristina il valore precedente
			if(oldVal !== undefined) {
				$scope.reflectionDistance = parseFloat(oldVal) || 10;
			}
			return;
		}
		// Se il valore è cambiato (stringa -> numero), aggiorna
		if(typeof newVal === 'string' || num !== newVal) {
			$scope.reflectionDistance = num;
			return; // Il watch verrà richiamato con il nuovo valore
		}
		// Aggiorna la preview solo se siamo in modalità reflection e abbiamo un oggetto
		if($scope.isometrieType === 'reflection' && $scope.selectedObject) {
			$scope.updateReflection();
		}
	}, true); // deep watch per catturare anche i cambiamenti di tipo
	
	$scope.$watch('reflectionRotation', function(newVal, oldVal) {
		if(newVal === oldVal) return;
		var num = parseFloat(newVal);
		if(isNaN(num)) {
			// Se non è un numero valido, ripristina il valore precedente
			if(oldVal !== undefined) {
				$scope.reflectionRotation = parseFloat(oldVal) || 0;
			}
			return;
		}
		// Se il valore è cambiato (stringa -> numero), aggiorna
		if(typeof newVal === 'string' || num !== newVal) {
			$scope.reflectionRotation = num;
			return; // Il watch verrà richiamato con il nuovo valore
		}
		// Aggiorna la preview solo se siamo in modalità reflection e abbiamo un oggetto
		if($scope.isometrieType === 'reflection' && $scope.selectedObject) {
			$scope.updateReflection();
		}
	}, true); // deep watch per catturare anche i cambiamenti di tipo

	$scope.startEditReflectionDistance = function() {
		// Assicurati che il valore sia numerico prima di aprire l'input
		var currentVal = parseFloat($scope.reflectionDistance) || 10;
		$scope.reflectionDistance = currentVal;
		$scope.isEditingReflectionDistance = true;
		// Focus sull'input dopo che è stato renderizzato
		$timeout(function() {
			var input = document.querySelector('#isometrie-panel input[ng-model="reflectionDistance"][type="number"]');
			if(input) {
				input.focus();
				input.select();
			}
		}, 0);
	};

	$scope.finishEditReflectionDistance = function(event) {
		if(event && event.type === 'keyup' && event.key !== 'Enter') {
			return;
		}
		// clamp valore
		var val = parseFloat($scope.reflectionDistance) || 0.1;
		if(isNaN(val)) val = 0.1;
		if(val < 0.1) val = 0.1;
		var max = $scope.getMaxDistance();
		if(val > max) val = max;
		$scope.reflectionDistance = val; // numerico
		$scope.isEditingReflectionDistance = false;
		// Forza updateReflection anche se selectedObject non è ancora disponibile
		if($scope.isometrieType === 'reflection' && $scope.selectedObject) {
			$scope.updateReflection();
		}
	};

	$scope.startEditReflectionRotation = function() {
		// Assicurati che il valore sia numerico prima di aprire l'input
		var currentVal = parseFloat($scope.reflectionRotation) || 0;
		$scope.reflectionRotation = currentVal;
		$scope.isEditingReflectionRotation = true;
		// Focus sull'input dopo che è stato renderizzato
		$timeout(function() {
			var input = document.querySelector('#isometrie-panel input[ng-model="reflectionRotation"][type="number"]');
			if(input) {
				input.focus();
				input.select();
			}
		}, 0);
	};

	$scope.finishEditReflectionRotation = function(event) {
		if(event && event.type === 'keyup' && event.key !== 'Enter') {
			return;
		}
		var val = parseFloat($scope.reflectionRotation) || 0;
		if(isNaN(val)) val = 0;
		if(val < 0) val = 0;
		if(val > 360) val = 360;
		$scope.reflectionRotation = val; // numerico
		$scope.isEditingReflectionRotation = false;
		// Forza updateReflection anche se selectedObject non è ancora disponibile
		if($scope.isometrieType === 'reflection' && $scope.selectedObject) {
			$scope.updateReflection();
		}
	};

	// Funzioni per traslazione
	$scope.selectTranslationAxis = function(axis) {
		$scope.translationAxis = axis;
		$scope.updateTranslation();
	};

	// Watch per translationStep
	// Watch per translationStep (solo validazione, l'aggiornamento avviene via ng-change)
	$scope.$watch('translationStep', function(newVal, oldVal) {
		if(newVal === oldVal) return;
		var num = parseFloat(newVal);
		if(isNaN(num)) {
			if(oldVal !== undefined) {
				$scope.translationStep = parseFloat(oldVal) || 10;
			}
			return;
		}
		if(typeof newVal === 'string' || num !== newVal) {
			$scope.translationStep = num;
		}
	}, true);

	// Watch per translationCopies (solo validazione, l'aggiornamento avviene via ng-change)
	$scope.$watch('translationCopies', function(newVal, oldVal) {
		if(newVal === oldVal) return;
		var num = parseInt(newVal);
		if(isNaN(num)) {
			if(oldVal !== undefined) {
				$scope.translationCopies = parseInt(oldVal) || 3;
			}
			return;
		}
		// Clamp a minimo 2
		if(num < 2) num = 2;
		if(typeof newVal === 'string' || num !== newVal) {
			$scope.translationCopies = num;
		}
	}, true);

	$scope.startEditTranslationStep = function() {
		var currentVal = parseFloat($scope.translationStep) || 10;
		$scope.translationStep = currentVal;
		$scope.isEditingTranslationStep = true;
		$timeout(function() {
			var input = document.querySelector('#isometrie-panel input[ng-model="translationStep"][type="number"]');
			if(input) {
				input.focus();
				input.select();
			}
		}, 0);
	};

	$scope.finishEditTranslationStep = function(event) {
		if(event && event.type === 'keyup' && event.key !== 'Enter') {
			return;
		}
		var val = parseFloat($scope.translationStep) || 0.1;
		if(isNaN(val)) val = 0.1;
		if(val < 0.1) val = 0.1;
		var max = $scope.getMaxDistance();
		if(val > max) val = max;
		$scope.translationStep = val;
		$scope.isEditingTranslationStep = false;

		// Forza digest per aggiornare lo slider visivamente
		if(!$scope.$$phase && !$scope.$root.$$phase) {
			$scope.$apply();
		}

		if($scope.isometrieType === 'translation' && $scope.selectedObject) {
			$scope.updateTranslation();
		}
	};

	$scope.startEditTranslationCopies = function() {
		var currentVal = parseInt($scope.translationCopies) || 3;
		$scope.translationCopies = currentVal;
		$scope.isEditingTranslationCopies = true;
		$timeout(function() {
			var input = document.querySelector('#isometrie-panel input[ng-model="translationCopies"][type="number"]');
			if(input) {
				input.focus();
				input.select();
			}
		}, 0);
	};

	$scope.finishEditTranslationCopies = function(event) {
		if(event && event.type === 'keyup' && event.key !== 'Enter') {
			return;
		}
		var val = parseInt($scope.translationCopies) || 2;
		var maxCopies = ($scope.$parent.modelerSettings && $scope.$parent.modelerSettings.maxIsometryCopies) || 50;
		if(isNaN(val)) val = 2;
		if(val < 2) val = 2; // Minimo 2 elementi (originale + 1 copia)
		if(val > maxCopies) val = maxCopies;
		$scope.translationCopies = val;
		$scope.isEditingTranslationCopies = false;

		// Forza digest per aggiornare lo slider visivamente
		if(!$scope.$$phase && !$scope.$root.$$phase) {
			$scope.$apply();
		}

		if($scope.isometrieType === 'translation' && $scope.selectedObject) {
			$scope.updateTranslation();
		}
	};

	// Funzioni per rotazione
	$scope.selectRotationAxis = function(axis) {
		$scope.rotationAxis = axis;
		$scope.updateRotation();
	};

	// Calcola l'angolo tra elementi
	$scope.getRotationAngleStep = function() {
		var elements = parseInt($scope.rotationElements) || 3;
		return Math.round(360 / elements * 10) / 10; // Arrotonda a 1 decimale
	};

	// Watch per rotationDistance (solo validazione, l'aggiornamento avviene via ng-change)
	$scope.$watch('rotationDistance', function(newVal, oldVal) {
		if(newVal === oldVal) return;
		var num = parseFloat(newVal);
		if(isNaN(num)) {
			if(oldVal !== undefined) {
				$scope.rotationDistance = parseFloat(oldVal) || 22;
			}
			return;
		}
		if(typeof newVal === 'string' || num !== newVal) {
			$scope.rotationDistance = num;
		}
	}, true);

	// Watch per rotationElements (solo validazione, l'aggiornamento avviene via ng-change)
	$scope.$watch('rotationElements', function(newVal, oldVal) {
		if(newVal === oldVal) return;
		var num = parseInt(newVal);
		if(isNaN(num)) {
			if(oldVal !== undefined) {
				$scope.rotationElements = parseInt(oldVal) || 3;
			}
			return;
		}
		// Clamp a minimo 2
		if(num < 2) num = 2;
		if(typeof newVal === 'string' || num !== newVal) {
			$scope.rotationElements = num;
		}
	}, true);

	$scope.startEditRotationDistance = function() {
		var currentVal = parseFloat($scope.rotationDistance) || 22;
		$scope.rotationDistance = currentVal;
		$scope.isEditingRotationDistance = true;
		$timeout(function() {
			var input = document.querySelector('#isometrie-panel input[ng-model="rotationDistance"][type="number"]');
			if(input) {
				input.focus();
				input.select();
			}
		}, 0);
	};

	$scope.finishEditRotationDistance = function(event) {
		if(event && event.type === 'keyup' && event.key !== 'Enter') {
			return;
		}
		var val = parseFloat($scope.rotationDistance) || 0.1;
		if(isNaN(val)) val = 0.1;
		if(val < 0.1) val = 0.1;
		var max = $scope.getMaxDistance();
		if(val > max) val = max;
		$scope.rotationDistance = val;
		$scope.isEditingRotationDistance = false;

		// Forza digest per aggiornare lo slider visivamente
		if(!$scope.$$phase && !$scope.$root.$$phase) {
			$scope.$apply();
		}

		if($scope.isometrieType === 'rotation' && $scope.selectedObject) {
			$scope.updateRotation();
		}
	};

	$scope.startEditRotationElements = function() {
		var currentVal = parseInt($scope.rotationElements) || 3;
		$scope.rotationElements = currentVal;
		$scope.isEditingRotationElements = true;
		$timeout(function() {
			var input = document.querySelector('#isometrie-panel input[ng-model="rotationElements"][type="number"]');
			if(input) {
				input.focus();
				input.select();
			}
		}, 0);
	};

	$scope.finishEditRotationElements = function(event) {
		if(event && event.type === 'keyup' && event.key !== 'Enter') {
			return;
		}
		var val = parseInt($scope.rotationElements) || 2;
		var maxCopies = ($scope.$parent.modelerSettings && $scope.$parent.modelerSettings.maxIsometryCopies) || 50;
		if(isNaN(val)) val = 2;
		if(val < 2) val = 2; // Minimo 2 elementi
		if(val > maxCopies) val = maxCopies;
		$scope.rotationElements = val;
		$scope.isEditingRotationElements = false;

		// Forza digest per aggiornare lo slider visivamente
		if(!$scope.$$phase && !$scope.$root.$$phase) {
			$scope.$apply();
		}

		if($scope.isometrieType === 'rotation' && $scope.selectedObject) {
			$scope.updateRotation();
		}
	};

	// Forza un digest immediato per assicurarsi che Angular veda le variabili
	$timeout(function() {
		if(!$scope.$$phase && !$scope.$root.$$phase) {
			$scope.$apply(function() {
				$scope.isometrieType = $scope.isometrieType || 'rotation';
				$scope.isometrieTypeLabel = $scope.isometrieTypeLabel || translate('isometry.type.rotation');
			});
		}
	}, 0);
	$scope.gridSize = {
		w:250,
		h:250
	};
	$scope.gridStep = 1;
	$scope.initialPosition = null;
	$scope.initialRotation = null;
	$scope.initialScale = null;
	
	// Assicurati che le funzioni siano disponibili
	$scope.getIsometrieTypeLabel = function(){
		// Assicurati che isometrieType sia sempre definito
		if(!$scope.isometrieType) {
			$scope.isometrieType = 'rotation';
		}
		switch($scope.isometrieType) {
			case 'rotation': return translate('isometry.type.rotation');
			case 'translation': return translate('isometry.type.translation');
			case 'reflection': return translate('isometry.type.reflection');
			default: return translate('isometry.type.rotation');
		}
	};

	var unregisterLocaleChange = ScholastiCADI18n.onLocaleChanged(function(){
		$scope.$evalAsync(function(){
			$scope.isometrieTypeLabel = $scope.getIsometrieTypeLabel();
		});
	});
	
	// Watch per aggiornare la label quando cambia il tipo
	$scope.$watch('isometrieType', function(newVal, oldVal) {
		if(newVal && newVal !== oldVal) {
			$scope.isometrieTypeLabel = $scope.getIsometrieTypeLabel();
		}
	}, true); // deep watch
	
	$scope.toggleDropdown = function(event){
		if(event) {
			event.stopPropagation();
			event.preventDefault();
		}
		$scope.dropdownOpen = !$scope.dropdownOpen;
		// Forza un digest se necessario
		if(!$scope.$$phase && !$scope.$root.$$phase) {
			$scope.$apply();
		}
	};
	
	$scope.selectIsometrieType = function(type, event){
		if(event) {
			event.stopPropagation();
			event.preventDefault();
		}
		$scope.isometrieType = type;
		$scope.isometrieTypeLabel = $scope.getIsometrieTypeLabel();
		$scope.dropdownOpen = false;
		if($scope.changeIsometrieType) {
			$scope.changeIsometrieType();
		}
		// Forza un digest se necessario
		if(!$scope.$$phase && !$scope.$root.$$phase) {
			$scope.$apply();
		}
	};
	
	$scope.render = function() {
		if(!$scope.controls || !$scope.camera || !$scope.renderer || !$scope.scene) {
			console.warn("Render: componenti mancanti", {
				controls: !!$scope.controls,
				camera: !!$scope.camera,
				renderer: !!$scope.renderer,
				scene: !!$scope.scene
			});
			return;
		}
		$scope.controls.update();
		if($scope.steadyLight) {
			$scope.steadyLight.position.copy($scope.camera.position);
		}
		try {
			$scope.renderer.render( $scope.scene, $scope.camera );
		} catch(e) {
			console.error("Errore durante il rendering:", e);
		}
	}

	$scope.startAnimation = function(){
		$scope.stopAnimation();
		$scope.animationframe = window.requestAnimationFrame( $scope.startAnimation );
		TWEEN.update();
		$scope.render();	
	}
	
	$scope.stopAnimation = function(){
		window.cancelAnimationFrame($scope.animationframe);
		$scope.animationframe = undefined;	
	}

	$scope.resizePreviewArea = function(){
		if($scope.camera && $scope.renderer) {
			$scope.camera.aspect = $("#isometrie-panel .preview-area").width()/$("#isometrie-panel .preview-area").height();
			$scope.camera.updateProjectionMatrix();
			$scope.renderer.setSize( $("#isometrie-panel .preview-area").width(), $("#isometrie-panel .preview-area").height() );
			if($scope.scene != null){
				$scope.render();	
			}
		}
	}

	// Chiudi dropdown quando si clicca fuori
	var dropdownClickHandler = null;
	$scope.$on('$destroy', function() {
		unregisterLocaleChange();
		removeSceneReferenceObjects();
		sceneReferencePreview = null;
		if(dropdownClickHandler) {
			$(document).off('click.isometrie-dropdown', dropdownClickHandler);
		}
	});
	
	// Inizializza il listener per chiudere il dropdown quando si clicca fuori
	$timeout(function() {
		dropdownClickHandler = function(e) {
			if($scope.dropdownOpen && !$(e.target).closest('.isometrie-type-dropdown').length) {
				$scope.$apply(function() {
					$scope.dropdownOpen = false;
				});
			}
		};
		$(document).on('click.isometrie-dropdown', dropdownClickHandler);
	}, 100);

	// Testo del piano di riflessione in notazione di piani cartesiani
	// x  -> piano YZ (verticale lato)
	// y  -> piano XZ (verticale fronte)
	// z  -> piano XY (orizzontale)
	$scope.getReflectionPlaneLabel = function() {
		switch($scope.reflectionAxis) {
			case 'x':
				return 'YZ';
			case 'y':
				return 'XZ';
			case 'z':
				return 'XY';
			default:
				return '';
		}
	};

	$scope.changeIsometrieType = function() {
		// Quando cambia il tipo di trasformazione, resetta i controlli specifici

		// Prima pulisci tutto
		// Rimuovi il solido riflesso se presente
		if($scope.reflectedObject) {
			$scope.scene.remove($scope.reflectedObject);
			if($scope.reflectedObject.geometry) $scope.reflectedObject.geometry.dispose();
			if($scope.reflectedObject.material) $scope.reflectedObject.material.dispose();
			$scope.reflectedObject = null;
		}
		// Rimuovi il piano di riflessione se presente
		if($scope.reflectionPlane) {
			$scope.scene.remove($scope.reflectionPlane);
			if($scope.reflectionPlane.geometry) $scope.reflectionPlane.geometry.dispose();
			if($scope.reflectionPlane.material) $scope.reflectionPlane.material.dispose();
			$scope.reflectionPlane = null;
		}
		// Rimuovi gli oggetti traslati se presenti
		if($scope.translatedObjects && $scope.translatedObjects.length > 0) {
			for(var i = 0; i < $scope.translatedObjects.length; i++) {
				var obj = $scope.translatedObjects[i];
				$scope.scene.remove(obj);
				if(obj.geometry) obj.geometry.dispose();
				if(obj.material && obj.material.dispose) obj.material.dispose();
			}
			$scope.translatedObjects = [];
		}
		// Rimuovi l'indicatore dell'asse di traslazione se presente
		if($scope.translationAxisIndicator) {
			$scope.scene.remove($scope.translationAxisIndicator);
			if($scope.translationAxisIndicator.geometry) $scope.translationAxisIndicator.geometry.dispose();
			if($scope.translationAxisIndicator.material) $scope.translationAxisIndicator.material.dispose();
			$scope.translationAxisIndicator = null;
		}
	// Rimuovi gli oggetti ruotati se presenti
	if($scope.rotatedObjects && $scope.rotatedObjects.length > 0) {
		for(var i = 0; i < $scope.rotatedObjects.length; i++) {
			var obj = $scope.rotatedObjects[i];
			$scope.scene.remove(obj);
			if(obj.geometry) obj.geometry.dispose();
			if(obj.material && obj.material.dispose) obj.material.dispose();
		}
		$scope.rotatedObjects = [];
	}
	// Rimuovi l'indicatore dell'asse di rotazione se presente
	if($scope.rotationAxisIndicator) {
		$scope.scene.remove($scope.rotationAxisIndicator);
		if($scope.rotationAxisIndicator.geometry) $scope.rotationAxisIndicator.geometry.dispose();
		if($scope.rotationAxisIndicator.material) $scope.rotationAxisIndicator.material.dispose();
		$scope.rotationAxisIndicator = null;
	}

		// Poi inizializza il tipo selezionato
		if($scope.isometrieType === 'reflection') {
			// Inizializza i controlli per riflessione
			$scope.reflectionAxis = 'x';
			$scope.reflectionDistance = 10;
			$scope.reflectionRotation = 0;

			// IMPORTANTE: assicurati che originalGeometry sia disponibile prima di chiamare updateReflection
			if(!$scope.originalGeometry && $scope.selectedObject && $scope.selectedObject.geometry) {
				$scope.originalGeometry = $scope.selectedObject.geometry.clone();
			}

			$scope.updateReflection();
		} else if($scope.isometrieType === 'translation') {
			// Inizializza i controlli per traslazione
			$scope.translationAxis = 'x';
			$scope.translationStep = 22;
			$scope.translationCopies = 3;
			$scope.translationBidirectional = false;
			$scope.elementSelfRotation = 0;

			$scope.updateTranslation();
	} else if($scope.isometrieType === 'rotation') {
		// Inizializza i controlli per rotazione
		$scope.rotationAxis = 'z';
		$scope.rotationDistance = 22;
		$scope.rotationElements = 3;
		$scope.rotationOffset = 0;
		$scope.elementSelfRotation = 0;

		$scope.updateRotation();
	}

		$scope.render();
	};

	var readPanelValue = function(modelName, fallback) {
		var rangeSelector = '#isometrie-panel input[type="range"][ng-model="' + modelName + '"]';
		var selector = '#isometrie-panel input[ng-model="' + modelName + '"]';
		var input = $(rangeSelector);
		if(input.length === 0) {
			input = $(selector);
		}
		if(input.length === 0) {
			return fallback;
		}
		if(input.is(':checkbox')) {
			return input.is(':checked');
		}
		var value = input.val();
		return value !== undefined && value !== null && value !== '' ? value : fallback;
	};

	var getLocalGeometryCenter = function(geometry) {
		if(!geometry) {
			return new THREE.Vector3(0, 0, 0);
		}
		geometry.computeBoundingBox();
		if(!geometry.boundingBox) {
			return new THREE.Vector3(0, 0, 0);
		}
		return geometry.boundingBox.getCenter(new THREE.Vector3());
	};

	var setMeshPoseFromDesiredCenter = function(mesh, desiredCenter, desiredRotation) {
		if(!mesh || !mesh.geometry || !desiredCenter) {
			return;
		}
		var rotation = desiredRotation ? desiredRotation.clone() : mesh.rotation.clone();
		var localCenter = getLocalGeometryCenter(mesh.geometry);
		var rotatedOffset = localCenter.clone();
		var q = new THREE.Quaternion().setFromEuler(rotation);
		rotatedOffset.applyQuaternion(q);
		mesh.position.copy(desiredCenter.clone().sub(rotatedOffset));
		if(desiredRotation) {
			mesh.rotation.copy(rotation);
		}
		mesh.updateMatrixWorld(true);
	};

	var getMeshWorldCenter = function(mesh) {
		if(!mesh || !mesh.geometry) {
			return new THREE.Vector3(0, 0, 0);
		}
		mesh.updateMatrixWorld(true);
		var localCenter = getLocalGeometryCenter(mesh.geometry);
		return localCenter.applyMatrix4(mesh.matrixWorld);
	};
	
	// Funzione per aggiornare la riflessione in tempo reale
	$scope.updateReflection = function() {
		if($scope.isometrieType !== 'reflection' || !$scope.selectedObject) {
			return;
		}
		
		// IMPORTANTE: Leggi i valori direttamente dal DOM perche il binding potrebbe non funzionare
		var distance = parseFloat(readPanelValue('reflectionDistance', $scope.reflectionDistance));
		if(isNaN(distance)) distance = 10;
		$scope.reflectionDistance = distance;

		var rotation = parseFloat(readPanelValue('reflectionRotation', $scope.reflectionRotation));
		if(isNaN(rotation)) rotation = 0;
		$scope.reflectionRotation = rotation;
		
		console.log("updateReflection: distance=", distance, "rotation=", rotation);
		
		// IMPORTANTE: assicurati che originalGeometry sia disponibile
		if(!$scope.originalGeometry && $scope.selectedObject && $scope.selectedObject.geometry) {
			$scope.originalGeometry = $scope.selectedObject.geometry.clone();
		}
		if(!$scope.originalGeometry) {
			console.error("originalGeometry non disponibile");
			return;
		}
		
		// Rimuovi il solido riflesso precedente se esiste
		if($scope.reflectedObject) {
			$scope.scene.remove($scope.reflectedObject);
			if($scope.reflectedObject.geometry) $scope.reflectedObject.geometry.dispose();
			if($scope.reflectedObject.material) $scope.reflectedObject.material.dispose();
			$scope.reflectedObject = null;
		}
		
		// Rimuovi il piano di riflessione precedente se esiste
		if($scope.reflectionPlane) {
			$scope.scene.remove($scope.reflectionPlane);
			if($scope.reflectionPlane.geometry) $scope.reflectionPlane.geometry.dispose();
			if($scope.reflectionPlane.material) $scope.reflectionPlane.material.dispose();
			$scope.reflectionPlane = null;
		}
		
		// STEP 1: Ripristina sempre la geometria originale (senza rotazione)
		$scope.selectedObject.geometry = $scope.originalGeometry.clone();
		
		// STEP 2: Calcola il bounding box per ottenere l'altezza iniziale
		$scope.selectedObject.geometry.computeBoundingBox();
		var bb = $scope.selectedObject.geometry.boundingBox;
		if(!bb) {
			console.error("Bounding box non disponibile");
			return;
		}
		var size = new THREE.Vector3();
		size.subVectors(bb.max.clone(), bb.min.clone());
		var baseCenterY = size.y / 2; // centro verticale con base appoggiata al piano
		var desiredCenter = new THREE.Vector3(0, baseCenterY, 0);
		
		// STEP 3: reset trasformazioni runtime del mesh (la rotazione viene applicata alla geometria)
		$scope.selectedObject.rotation.set(0, 0, 0);
		$scope.selectedObject.scale.set(1, 1, 1);
		
		// STEP 4: Applica la rotazione alla geometria
		var rotationAngle = rotation; // Usa il valore letto dal DOM
		if(rotationAngle !== 0) {
			var rotationRad = THREE.Math.degToRad(rotationAngle);
			var rotationMatrix = new THREE.Matrix4();
			rotationMatrix.makeRotationY(rotationRad);
			$scope.selectedObject.geometry.applyMatrix(rotationMatrix);
			// Ricalcola le normali dopo la rotazione
			$scope.selectedObject.geometry.computeFaceNormals();
			$scope.selectedObject.geometry.computeVertexNormals();
			// Imposta le normali dei vertici uguali alle normali delle facce per flat shading
			if($scope.selectedObject.geometry.faces) {
				for(var i = 0; i < $scope.selectedObject.geometry.faces.length; i++) {
					var face = $scope.selectedObject.geometry.faces[i];
					if(face.normal) {
						face.vertexNormals = [
							face.normal.clone(),
							face.normal.clone(),
							face.normal.clone()
						];
					}
				}
			}
			// Ricalcola bounding box dopo la rotazione
			$scope.selectedObject.geometry.computeBoundingBox();
			$scope.selectedObject.geometry.computeBoundingSphere();
			bb = $scope.selectedObject.geometry.boundingBox;
			if(bb) {
				size.subVectors(bb.max.clone(), bb.min.clone());
				baseCenterY = size.y / 2;
				desiredCenter.y = baseCenterY;
			}
		}
		
		// STEP 5: Usa la distanza già letta dal DOM (sopra)
		var maxDistance = $scope.getMaxDistance();
		if(distance < 0) distance = 0;
		if(distance > maxDistance) distance = maxDistance;
		
		// STEP 6: Sposta l'oggetto a -distance dal piano (centro = 0,0,0)
		var planePosition = new THREE.Vector3(0, 0, 0);
		switch($scope.reflectionAxis) {
			case 'x':
				// Riflette su X, sposta su X
				desiredCenter.x = -distance;
				break;
			case 'y':
				// Riflette su Z (piano verticale frontale), sposta su Z
				desiredCenter.z = -distance;
				break;
			case 'z':
				// Riflette su Y (piano orizzontale), sposta su Y
				desiredCenter.y = baseCenterY - distance;
				break;
		}
		$scope.selectedDesiredCenter = desiredCenter.clone();
		setMeshPoseFromDesiredCenter(
			$scope.selectedObject,
			desiredCenter,
			new THREE.Euler(0, 0, 0, "XYZ")
		);
		
		// STEP 7: Crea e visualizza il piano di riflessione
		$scope.createReflectionPlane($scope.reflectionAxis, planePosition);
		
		// STEP 8: Crea il solido riflesso (sarà a +distance dal piano)
		$scope.createReflectedObject(planePosition, distance);
		logIsometrieDebug("reflection-preview-copies", {
			originalPreview: debugMeshReport($scope.selectedObject),
			reflectedPreview: debugMeshReport($scope.reflectedObject),
			axis: $scope.reflectionAxis,
			distance: distance,
			rotation: rotation
		});
		
		// STEP 9: Renderizza
		console.log("updateReflection: completata, renderizzo");
		$scope.render();
		console.log("updateReflection: render completato");
	};

	// Funzione per aggiornare la traslazione in tempo reale
	$scope.updateTranslation = function() {
		if($scope.isometrieType !== 'translation' || !$scope.selectedObject) {
			return;
		}

		console.log("updateTranslation chiamata");

		// Leggi i valori (simile a updateReflection)
		var step = parseFloat(readPanelValue('translationStep', $scope.translationStep));
		if(isNaN(step)) step = 10;
		$scope.translationStep = step;

		var copies = parseInt(readPanelValue('translationCopies', $scope.translationCopies));
		if(isNaN(copies)) copies = 3;
		$scope.translationCopies = copies;

		// Leggi anche il checkbox bidirezionale dal DOM per sicurezza
		var bidirectional = !!readPanelValue('translationBidirectional', $scope.translationBidirectional || false);
		$scope.translationBidirectional = bidirectional;

		var axis = $scope.translationAxis || 'x';

		// Leggi rotazione su se stesso
		var selfRotation = parseFloat($scope.elementSelfRotation) || 0;
		var selfRotationRad = selfRotation * Math.PI / 180;

		console.log("updateTranslation: step=", step, "copies=", copies, "bidirectional=", bidirectional, "axis=", axis, "selfRotation=", selfRotation);

		// Rimuovi tutti gli oggetti traslati precedenti
		if($scope.translatedObjects && $scope.translatedObjects.length > 0) {
			for(var i = 0; i < $scope.translatedObjects.length; i++) {
				var obj = $scope.translatedObjects[i];
				$scope.scene.remove(obj);
				if(obj.geometry) obj.geometry.dispose();
				if(obj.material && obj.material.dispose) obj.material.dispose();
			}
			$scope.translatedObjects = [];
		}

		// Calcola il bounding box dell'oggetto originale
		if(!$scope.selectedObject.geometry.boundingBox) {
			$scope.selectedObject.geometry.computeBoundingBox();
		}
		var bb = $scope.selectedObject.geometry.boundingBox;
		var size = new THREE.Vector3();
		size.subVectors(bb.max.clone(), bb.min.clone());
		var baseCenterY = size.y / 2;
		var originalCenter = new THREE.Vector3(0, baseCenterY, 0);
		var selfRotationEuler = new THREE.Euler(0, selfRotationRad, 0, "XYZ");

		// Posiziona l'oggetto originale sempre al centro (compensando offset locali)
		setMeshPoseFromDesiredCenter($scope.selectedObject, originalCenter, selfRotationEuler);

		// Logica elementi:
		// - copies = numero TOTALE di elementi (include originale)
		// - numCopies = copies - 1 (copie effettive da creare)
		// - Se bidirezionale: distribuisci equamente, priorita a destra per numeri pari
		var totalElements = copies; // Numero totale di elementi
		var numCopies = totalElements - 1; // Numero di copie da creare (esclude originale)

		var startIndex, endIndex;
		if(bidirectional) {
			// Distribuzione bidirezionale
			// Es: 5 elementi totali -> 4 copie -> 2 a sinistra, 2 a destra
			// Es: 6 elementi totali -> 5 copie -> 2 a sinistra, 3 a destra (priorita destra)
			var leftCopies = Math.floor(numCopies / 2);
			var rightCopies = numCopies - leftCopies; // Priorita a destra per i pari
			startIndex = -leftCopies;
			endIndex = rightCopies;
		} else {
			// Solo verso positivo
			startIndex = 1;
			endIndex = numCopies;
		}

		for(var i = startIndex; i <= endIndex; i++) {
			if(i === 0) continue; // Salta la posizione 0 (originale)

			// Clona geometria e materiale
			var clonedGeometry = $scope.selectedObject.geometry.clone();
			var clonedMaterial;

			// Gestisci materiale singolo o array
			if(Array.isArray($scope.selectedObject.material)) {
				clonedMaterial = $scope.selectedObject.material.map(function(mat) {
					return mat.clone();
				});
			} else {
				clonedMaterial = $scope.selectedObject.material.clone();
			}

			// Imposta colore azzurro per le copie (come per la riflessione)
			var copyColor = new THREE.Color(0x8ad2e6); // azzurro
			normalizePreviewMaterialSet(clonedMaterial, copyColor);

			// Crea mesh
			var translatedMesh = new THREE.Mesh(clonedGeometry, clonedMaterial);
			setHoleFlags(translatedMesh, false);

			// Calcola centro desiderato in base all'asse
			var offset = i * step;
			var copyCenter = new THREE.Vector3(0, baseCenterY, 0);
			switch(axis) {
				case 'x':
					copyCenter.set(offset, baseCenterY, 0);
					break;
				case 'y':
					copyCenter.set(0, baseCenterY, offset);
					break;
				case 'z':
					copyCenter.set(0, baseCenterY + offset, 0);
					break;
			}
			setMeshPoseFromDesiredCenter(translatedMesh, copyCenter, selfRotationEuler);

			// Aggiungi alla scena e all'array
			$scope.scene.add(translatedMesh);
			$scope.translatedObjects.push(translatedMesh);
		}

		console.log("updateTranslation: creati", $scope.translatedObjects.length, "oggetti");
		logIsometrieDebug("translation-preview-copies", {
			originalPreview: debugMeshReport($scope.selectedObject),
			copies: debugMeshList($scope.translatedObjects),
			axis: axis,
			step: step,
			copiesRequested: copies,
			bidirectional: bidirectional,
			selfRotation: selfRotation
		});

		// Crea l'indicatore visivo dell'asse di traslazione
		$scope.createTranslationAxisIndicator(axis, bidirectional, step, copies);

		$scope.render();
	};

	// Funzione per aggiornare la rotazione in tempo reale
	$scope.updateRotation = function() {
		if($scope.isometrieType !== 'rotation' || !$scope.selectedObject) {
			return;
		}

		console.log("updateRotation chiamata");

		// Leggi i valori
		var distance = parseFloat(readPanelValue('rotationDistance', $scope.rotationDistance));
		if(isNaN(distance)) distance = 22;
		$scope.rotationDistance = distance;

		var elements = parseInt(readPanelValue('rotationElements', $scope.rotationElements));
		if(isNaN(elements)) elements = 3;
		$scope.rotationElements = elements;

		var axis = $scope.rotationAxis || 'z';

		// Leggi rotazione su se stesso
		var selfRotation = parseFloat($scope.elementSelfRotation) || 0;
		var selfRotationRad = selfRotation * Math.PI / 180;

		// Leggi offset angolare (sfasamento di tutta la simmetria)
		var rotationOffset = parseFloat(readPanelValue('rotationOffset', $scope.rotationOffset));
		if(isNaN(rotationOffset)) rotationOffset = 0;
		$scope.rotationOffset = rotationOffset;

		console.log("updateRotation: distance=", distance, "elements=", elements, "axis=", axis, "selfRotation=", selfRotation, "offset=", rotationOffset);

		// Rimuovi tutti gli oggetti ruotati precedenti
		if($scope.rotatedObjects && $scope.rotatedObjects.length > 0) {
			for(var i = 0; i < $scope.rotatedObjects.length; i++) {
				var obj = $scope.rotatedObjects[i];
				$scope.scene.remove(obj);
				if(obj.geometry) obj.geometry.dispose();
				if(obj.material && obj.material.dispose) obj.material.dispose();
			}
			$scope.rotatedObjects = [];
		}

		// Calcola il bounding box dell'oggetto originale
		if(!$scope.selectedObject.geometry.boundingBox) {
			$scope.selectedObject.geometry.computeBoundingBox();
		}
		var bb = $scope.selectedObject.geometry.boundingBox;
		var size = new THREE.Vector3();
		size.subVectors(bb.max.clone(), bb.min.clone());
		var initialY = size.y / 2;

		// Calcola l'angolo tra elementi
		var angleStep = 360 / elements; // Gradi

		// Unica logica per originale e copie: evita divergenze quando cambia l'offset.
		// Importante: applichiamo la rotazione "su se stesso" in spazio locale
		// DOPO l'orientamento orbitale. Questo rende coerente originale e copie.
		var computeRotationPlacement = function(index) {
			var angle = -rotationOffset + index * angleStep; // gradi
			var angleRad = angle * Math.PI / 180;
			var position = new THREE.Vector3();
			var orbitAxis = new THREE.Vector3(0, 1, 0);
			var orbitAngleRad = 0;

			switch(axis) {
				case 'x':
					position.set(
						0,
						initialY + distance * Math.cos(angleRad),
						distance * Math.sin(angleRad)
					);
					orbitAxis.set(1, 0, 0);
					orbitAngleRad = angleRad;
					break;
				case 'y':
					position.set(
						distance * Math.cos(angleRad),
						initialY + distance * Math.sin(angleRad),
						0
					);
					// Nota naming UI: "asse Y (frontale)" corrisponde all'asse Z di three.js
					orbitAxis.set(0, 0, 1);
					orbitAngleRad = angleRad;
					break;
				case 'z':
				default:
					position.set(
						distance * Math.cos(angleRad),
						initialY,
						distance * Math.sin(angleRad)
					);
					orbitAxis.set(0, 1, 0);
					orbitAngleRad = -angleRad;
					break;
			}

			var orbitQuaternion = new THREE.Quaternion().setFromAxisAngle(orbitAxis, orbitAngleRad);
			var selfQuaternion = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), selfRotationRad);
			var finalQuaternion = orbitQuaternion.clone().multiply(selfQuaternion);
			var rotation = new THREE.Euler().setFromQuaternion(finalQuaternion, "XYZ");

			return { position: position, rotation: rotation };
		};

		// Originale = elemento indice 0
		var originalPlacement = computeRotationPlacement(0);
		setMeshPoseFromDesiredCenter(
			$scope.selectedObject,
			originalPlacement.position,
			originalPlacement.rotation
		);

		// Crea le copie ruotate (elementi 2, 3, ... N)
		var numCopies = elements - 1; // Escludi l'originale

		for(var i = 1; i <= numCopies; i++) {
			// Clona geometria e materiale
			var clonedGeometry = $scope.selectedObject.geometry.clone();
			var clonedMaterial;

			if(Array.isArray($scope.selectedObject.material)) {
				clonedMaterial = $scope.selectedObject.material.map(function(mat) {
					return mat.clone();
				});
			} else {
				clonedMaterial = $scope.selectedObject.material.clone();
			}

			// Imposta colore azzurro per le copie
			var copyColor = new THREE.Color(0x8ad2e6);
			normalizePreviewMaterialSet(clonedMaterial, copyColor);

			// Crea mesh
			var rotatedMesh = new THREE.Mesh(clonedGeometry, clonedMaterial);
			setHoleFlags(rotatedMesh, false);

			var copyPlacement = computeRotationPlacement(i);
			setMeshPoseFromDesiredCenter(
				rotatedMesh,
				copyPlacement.position,
				copyPlacement.rotation
			);

			// Aggiungi alla scena e all'array
			$scope.scene.add(rotatedMesh);
			$scope.rotatedObjects.push(rotatedMesh);
		}

		console.log("updateRotation: creati", $scope.rotatedObjects.length, "oggetti ruotati");
		logIsometrieDebug("rotation-preview-copies", {
			originalPreview: debugMeshReport($scope.selectedObject),
			copies: debugMeshList($scope.rotatedObjects),
			axis: axis,
			distance: distance,
			elements: elements,
			selfRotation: selfRotation,
			rotationOffset: rotationOffset
		});

		// Crea l'indicatore visivo dell'asse di rotazione
		$scope.createRotationAxisIndicator(axis, distance);

		$scope.render();
	};

	// Funzione per creare l'indicatore visivo dell'asse di rotazione
	$scope.createRotationAxisIndicator = function(axis, distance) {
		// Rimuovi l'indicatore precedente se presente
		if($scope.rotationAxisIndicator) {
			$scope.scene.remove($scope.rotationAxisIndicator);
			if($scope.rotationAxisIndicator.geometry) $scope.rotationAxisIndicator.geometry.dispose();
			if($scope.rotationAxisIndicator.material) $scope.rotationAxisIndicator.material.dispose();
			$scope.rotationAxisIndicator = null;
		}

		// Colori come in allinea: X verde, Y fucsia, Z azzurro
		var colors = {
			'x': 0x166F2E, // verde
			'y': 0xE67E22, // arancio
			'z': 0x00a5b6  // azzurro
		};

		// Crea un cilindro che rappresenta l'asse di rotazione
		var axisLength = 300; // lunghezza dell'asse visibile
		var axisRadius = 1.5; // raggio del cilindro

		var geometry = new THREE.CylinderGeometry(axisRadius, axisRadius, axisLength, 16);
		var material = new THREE.MeshBasicMaterial({
			color: colors[axis],
			transparent: true,
			opacity: 0.6
		});
		var indicator = new THREE.Mesh(geometry, material);

		// Posiziona e orienta il cilindro lungo l'asse scelto
		// CylinderGeometry di default è orientato lungo Y (verticale in THREE.js)
		// Il piano Workplane è orizzontale (XZ), centrato a (0,0,0), con Y=0 come piano di lavoro
		// Il centro del piano è sempre a (0, 0, 0) - non serve offset

		// Calcola initialY per posizionare correttamente gli assi
		var initialY = 0;
		if($scope.selectedObject && $scope.selectedObject.geometry && $scope.selectedObject.geometry.boundingBox) {
			var bb = $scope.selectedObject.geometry.boundingBox;
			var size = new THREE.Vector3();
			size.subVectors(bb.max.clone(), bb.min.clone());
			initialY = size.y / 2;
		}

		switch(axis) {
			case 'x':
				// Asse X (orizzontale laterale): ruota 90° su Z, passa per (0, initialY, 0)
				indicator.rotation.z = 90 * Math.PI / 180;
				indicator.position.set(0, initialY, 0);
				break;

			case 'y':
				// Asse Y (verticale secondo THREE.js): ruota 90° su X per renderlo orizzontale lungo Z
				indicator.rotation.x = 90 * Math.PI / 180;
				indicator.position.set(0, initialY, 0);
				break;

			case 'z':
				// Asse Z (profondità): nessuna rotazione, passa per (?, initialY, 0)
				indicator.position.set(0, initialY, 0);
				break;
		}

		indicator.name = "rotationAxisIndicator-" + axis;
		$scope.rotationAxisIndicator = indicator;
		$scope.scene.add(indicator);
	};

	// Funzione per creare l'indicatore visivo dell'asse di traslazione
	$scope.createTranslationAxisIndicator = function(axis, bidirectional, step, totalElements) {
		// Rimuovi l'indicatore precedente se presente
		if($scope.translationAxisIndicator) {
			$scope.scene.remove($scope.translationAxisIndicator);
			if($scope.translationAxisIndicator.geometry) $scope.translationAxisIndicator.geometry.dispose();
			if($scope.translationAxisIndicator.material) $scope.translationAxisIndicator.material.dispose();
			$scope.translationAxisIndicator = null;
		}

		// Colori come in allinea: X verde, Y fucsia, Z azzurro
		var colors = {
			'x': 0x166F2E, // verde
			'y': 0xE67E22, // arancio
			'z': 0x00a5b6  // azzurro
		};

		// Calcola la lunghezza del piano in base al numero di elementi e spaziatura
		// totalElements include l'originale, quindi le copie sono totalElements - 1
		var numCopies = totalElements - 1;
		var totalLength;
		if(bidirectional) {
			var leftCopies = Math.floor(numCopies / 2);
			var rightCopies = numCopies - leftCopies;
			totalLength = (leftCopies + rightCopies) * step;
		} else {
			totalLength = numCopies * step;
		}
		var planeWidth = 50; // larghezza ridotta a metà (era 100)

		var geometry, material, indicator;

		// Crea un piano sottile allungato LUNGO l'asse di traslazione
		// PlaneGeometry di default è sul piano XY (larghezza X, altezza Y)
		switch(axis) {
			case 'x':
				// Traslazione lungo X (sinistra-destra)
				// Piano orizzontale allungato lungo X
				geometry = new THREE.PlaneGeometry(totalLength + 50, planeWidth);
				material = new THREE.MeshBasicMaterial({
					color: colors[axis],
					side: THREE.DoubleSide,
					transparent: true,
					opacity: 0.2
				});
				indicator = new THREE.Mesh(geometry, material);
				// Ruota per renderlo orizzontale (sul piano XZ)
				indicator.rotation.x = 90 * Math.PI / 180;
				// Posiziona: se bidirezionale al centro X=0, altrimenti offset
				indicator.position.set(bidirectional ? 0 : (totalLength / 2), 0, 0);
				break;

			case 'y':
				// Traslazione lungo Y (avanti-indietro / profondità)
				// Piano orizzontale allungato lungo Y (profondità)
				geometry = new THREE.PlaneGeometry(planeWidth, totalLength + 50);
				material = new THREE.MeshBasicMaterial({
					color: colors[axis],
					side: THREE.DoubleSide,
					transparent: true,
					opacity: 0.2
				});
				indicator = new THREE.Mesh(geometry, material);
				// Ruota per renderlo orizzontale (sul piano YZ → serve rotazione su Z)
				indicator.rotation.x = 90 * Math.PI / 180;
				indicator.rotation.z = 90 * Math.PI / 180;
				// Posiziona: se bidirezionale al centro Y=0, altrimenti offset
				indicator.position.set(0, 0, bidirectional ? 0 : (totalLength / 2));
				break;

			case 'z':
				// Traslazione lungo Z (su-giù / verticale)
				// Piano verticale allungato lungo Z
				geometry = new THREE.PlaneGeometry(planeWidth, totalLength + 50);
				material = new THREE.MeshBasicMaterial({
					color: colors[axis],
					side: THREE.DoubleSide,
					transparent: true,
					opacity: 0.2
				});
				indicator = new THREE.Mesh(geometry, material);
				// Nessuna rotazione necessaria, già verticale
				// Posiziona: se bidirezionale al centro Z (altezza), altrimenti offset
				indicator.position.set(0, bidirectional ? 50 : (50 + totalLength / 2), 0);
				break;
		}

		indicator.name = "translationAxisIndicator-" + axis;
		$scope.translationAxisIndicator = indicator;
		$scope.scene.add(indicator);
	};

	// Funzione per creare il piano di riflessione visualizzato
	$scope.createReflectionPlane = function(axis, position) {
		var planeSize = 200; // dimensione del piano
		var geometry, material, plane;
		
		// Colori come in allinea: X verde, Y fucsia, Z azzurro
		// NOTA: in allinea c'è una discrepanza tra HTML e codice:
		// - "Asse Y" nell'HTML usa axis-z (fucsia) = piano verticale frontale (nessuna rotazione) = helpPlane-z nel codice
		// - "Asse Z" nell'HTML usa axis-y (azzurro) = piano orizzontale (rotation.x = 90) = helpPlane-y nel codice
		var colors = {
			'x': 0x166F2E, // verde - piano verticale YZ
			'y': 0xE67E22, // arancio - piano verticale frontale XY (nessuna rotazione)
			'z': 0x00a5b6  // azzurro - piano orizzontale XZ (rotation.x = 90)
		};
		
		geometry = new THREE.PlaneGeometry(planeSize, planeSize);
		material = new THREE.MeshBasicMaterial({
			color: colors[axis],
			side: THREE.DoubleSide,
			transparent: true,
			opacity: 0.3
		});
		
		plane = new THREE.Mesh(geometry, material);
		plane.name = "reflectionPlane-" + axis;
		
		// Posiziona e ruota il piano in base all'asse
		// Copiato esattamente da align-controllers.js:
		// X: piano verticale YZ (verde) - rotation.y = 90
		// Y: piano verticale frontale XY (fucsia) - nessuna rotazione (come helpPlane-z in align)
		// Z: piano orizzontale XZ (azzurro) - rotation.x = 90 (come helpPlane-y in align)
		switch(axis) {
			case 'x':
				// Piano verticale YZ (verde)
				plane.rotation.y = 90 * Math.PI / 180;
				plane.position.x = position.x;
				plane.position.y = position.y;
				plane.position.z = position.z;
				break;
			case 'y':
				// Piano verticale frontale XY (fucsia) - nessuna rotazione
				plane.position.x = position.x;
				plane.position.y = position.y;
				plane.position.z = position.z;
				break;
			case 'z':
				// Piano orizzontale XZ (azzurro) - rotation.x = 90
				plane.rotation.x = 90 * Math.PI / 180;
				plane.position.x = position.x;
				plane.position.y = position.y;
				plane.position.z = position.z;
				break;
		}
		
		$scope.reflectionPlane = plane;
		$scope.scene.add(plane);
	};
	
	// Funzione per creare il solido riflesso
	$scope.createReflectedObject = function(planePosition, distance) {
		if(!$scope.selectedObject) return;
		
		// Clona il solido originale (deep clone della geometria)
		var reflected = $scope.selectedObject.clone();
		reflected.material = $scope.selectedObject.material.clone();
		reflected.name = $scope.selectedObject.name + "_reflected";
		setHoleFlags(reflected, false);
		
		// Clona anche la geometria per evitare di modificare l'originale
		reflected.geometry = $scope.selectedObject.geometry.clone();
		if(reflected.geometry) {
			reflected.geometry.hole = false;
		}
		
		// Applica azzurro al solido riflesso nella preview (come in allinea)
		// Colore azzurro: rgb(138,210,230) = 0x8ad2e6
		var azureColor = new THREE.Color("rgb(138,210,230)");
		normalizePreviewMaterialSet(reflected.material, azureColor);
		
		// Il solido riflesso sarà posizionato a +distance dal piano (opposto all'originale)
		// e la geometria sarà riflessa rispetto al piano
		var reflectionMatrix = new THREE.Matrix4();
		var translationToOrigin = new THREE.Matrix4();
		var translationBack = new THREE.Matrix4();
		
		// Applica la riflessione in base all'asse
		// IMPORTANTE: gli assi Y e Z sono invertiti rispetto alla convenzione standard
		// per corrispondere a come sono visualizzati in allinea:
		// - Y = piano verticale frontale (XY) = riflessione su Z
		// - Z = piano orizzontale (XZ) = riflessione su Y
		var finalMatrix = new THREE.Matrix4();
		var reflectedCenter = new THREE.Vector3(0, 0, 0);
		var selectedCenter = $scope.selectedDesiredCenter ? $scope.selectedDesiredCenter.clone() : getMeshWorldCenter($scope.selectedObject);
		
		switch($scope.reflectionAxis) {
			case 'x':
				// Riflessione rispetto al piano X=0 (piano verticale YZ)
				reflectionMatrix.makeScale(-1, 1, 1);
				translationToOrigin.makeTranslation(0, 0, 0);
				translationBack.makeTranslation(0, 0, 0);
				finalMatrix.multiplyMatrices(translationBack, reflectionMatrix);
				finalMatrix.multiplyMatrices(finalMatrix, translationToOrigin);
				reflected.geometry.applyMatrix(finalMatrix);
				// Posiziona a +distance sull'asse X
				reflectedCenter.set(-selectedCenter.x, selectedCenter.y, selectedCenter.z);
				break;
			case 'y':
				// Riflessione rispetto al piano verticale frontale (XY) = riflessione su Z
				// Questo corrisponde a helpPlane-z in allinea (fucsia, nessuna rotazione)
				reflectionMatrix.makeScale(1, 1, -1);
				translationToOrigin.makeTranslation(0, 0, 0);
				translationBack.makeTranslation(0, 0, 0);
				finalMatrix.identity();
				finalMatrix.multiplyMatrices(translationBack, reflectionMatrix);
				finalMatrix.multiplyMatrices(finalMatrix, translationToOrigin);
				reflected.geometry.applyMatrix(finalMatrix);
				// Posiziona a +distance sull'asse Z (perché riflette su Z)
				reflectedCenter.set(selectedCenter.x, selectedCenter.y, -selectedCenter.z);
				break;
			case 'z':
				// Riflessione rispetto al piano orizzontale (XZ) = riflessione su Y
				// Questo corrisponde a helpPlane-y in allinea (azzurro, rotation.x = 90)
				reflectionMatrix.makeScale(1, -1, 1);
				translationToOrigin.makeTranslation(0, 0, 0);
				translationBack.makeTranslation(0, 0, 0);
				finalMatrix.identity();
				finalMatrix.multiplyMatrices(translationBack, reflectionMatrix);
				finalMatrix.multiplyMatrices(finalMatrix, translationToOrigin);
				reflected.geometry.applyMatrix(finalMatrix);
				// Posiziona a +distance sull'asse Y (perché riflette su Y)
				// Se l'originale è a initialY - distance, il riflesso deve essere a initialY + distance
				// Quindi: reflectedPosition.y = originalPosition.y + (2 * distance)
				reflectedCenter.set(
					selectedCenter.x,
					selectedCenter.y + (2 * distance),
					selectedCenter.z
				);
				break;
		}
		
		setMeshPoseFromDesiredCenter(
			reflected,
			reflectedCenter,
			new THREE.Euler(0, 0, 0, "XYZ")
		);
		
		// IMPORTANTE: la rotazione è già applicata al solido originale (selectedObject)
		// e il riflesso è un clone, quindi è già ruotato. Non serve applicare la rotazione qui.
		
		// Ricalcola il bounding box e le normali dopo la trasformazione
		reflected.geometry.computeBoundingBox();
		reflected.geometry.computeBoundingSphere();
		// Ricalcola solo le normali delle facce (NON computeVertexNormals per mantenere flat shading)
		reflected.geometry.computeFaceNormals();
		
		// IMPORTANTE: dopo la riflessione con scala negativa, inverti le normali delle facce
		// per correggere il rendering (altrimenti le facce appaiono dall'interno)
		// E imposta le normali dei vertici uguali alle normali delle facce per flat shading
		if(reflected.geometry.faces && reflected.geometry.type !== "ArchGeometry") {
			for(var i = 0; i < reflected.geometry.faces.length; i++) {
				var face = reflected.geometry.faces[i];
				// Inverti la normale della faccia
				if(face.normal) face.normal.negate();
				// Inverti l'ordine dei vertici (winding order) per mantenere la corretta orientazione
				var temp = face.a;
				face.a = face.c;
				face.c = temp;
				// Imposta le normali dei vertici uguali alla normale della faccia (flat shading)
				// IMPORTANTE: NON chiamare computeVertexNormals() perché sovrascrive le normali piatte
				face.vertexNormals = [
					face.normal.clone(),
					face.normal.clone(),
					face.normal.clone()
				];
			}
		}
		
		reflected.updateMatrixWorld();
		$scope.reflectedObject = reflected;
		$scope.scene.add(reflected);
	};

	$scope.zoomGrid = function(dir){
		$scope.startAnimation();
		if($scope.controls) {
			$scope.controls.zoomStep(dir);
		}
	}

	$scope.goHome = function(){
		$scope.startAnimation();
		if($scope.controls) {
			$scope.controls.rotateStep("H");
		}
	}

	$scope.hideBackground = function() {
		$scope.backgroundVisible = false;
		
		// Nascondi solo le immagini se esistono, la griglia rimane visibile
		if($scope.horizontalImagePlane && $scope.horizontalImagePlane.material) {
			$scope.horizontalImagePlane.material.opacity = 0;
		}
		
		$scope.render();
	}

	$scope.showBackground = function() {
		$scope.backgroundVisible = true;
		
		// Mostra solo le immagini se esistono, la griglia rimane sempre visibile
		if($scope.horizontalImagePlane && $scope.horizontalImagePlane.material) {
			if($scope.horizontalImagePlane._originalOpacity !== undefined) {
				$scope.horizontalImagePlane.material.opacity = $scope.horizontalImagePlane._originalOpacity;
			} else {
				$scope.horizontalImagePlane.material.opacity = 1;
			}
		}
		
		$scope.render();
	}

	$scope.hideObject = function() {
		$scope.setIsometriePreviewVisibility(false);
		$scope.render();
	}

	$scope.showObject = function() {
		$scope.setIsometriePreviewVisibility(true);
		$scope.render();
	}

	$scope.setIsometriePreviewVisibility = function(visible) {
		var isVisible = !!visible;
		if($scope.selectedObject) {
			$scope.selectedObject.visible = isVisible;
		}
		if($scope.reflectedObject) {
			$scope.reflectedObject.visible = isVisible;
		}
		if($scope.translatedObjects && $scope.translatedObjects.length > 0) {
			for(var ti = 0; ti < $scope.translatedObjects.length; ti++) {
				if($scope.translatedObjects[ti]) {
					$scope.translatedObjects[ti].visible = isVisible;
				}
			}
		}
		if($scope.rotatedObjects && $scope.rotatedObjects.length > 0) {
			for(var ri = 0; ri < $scope.rotatedObjects.length; ri++) {
				if($scope.rotatedObjects[ri]) {
					$scope.rotatedObjects[ri].visible = isVisible;
				}
			}
		}
	};

	var sceneReferencePreview = null;
	var syncSceneReferenceState = function() {
		if(sceneReferencePreview) {
			$scope.sceneReferenceObjects = sceneReferencePreview.references;
			$scope.sceneReferenceHold = sceneReferencePreview.hold;
		} else {
			$scope.sceneReferenceObjects = [];
			$scope.sceneReferenceHold = false;
		}
	};

	var getSceneReferencePreview = function() {
		if(sceneReferencePreview) {
			return sceneReferencePreview;
		}
		if(typeof SceneReferencePreview !== "function") {
			return null;
		}
		sceneReferencePreview = new SceneReferencePreview({
			materialTag: "isometrieSceneReference",
			nameSuffix: "_isometrie_scene_ref",
			getScene: function() { return $scope.scene; },
			getSceneObjects: function() { return ($scope.$parent && $scope.$parent.sceneObjects) ? $scope.$parent.sceneObjects : []; },
			getSourceName: function() { return $scope.previewSourceObjectName; },
			isModifier: function(sceneObj) {
				return !!($scope.$parent && typeof $scope.$parent.isModifier === "function" && $scope.$parent.isModifier(sceneObj));
			},
			render: function() { $scope.render(); }
		});
		syncSceneReferenceState();
		return sceneReferencePreview;
	};

	$scope.showFullScene = function() {
		var manager = getSceneReferencePreview();
		if(!manager) {
			return;
		}
		manager.show();
		syncSceneReferenceState();
	};

	$scope.hideFullScene = function() {
		removeSceneReferenceObjects();
	};

	$scope.getBoundingBox = function(mesh){
		if(!mesh || !mesh.geometry) {
			return null;
		}
		mesh.geometry.computeBoundingBox();
		var workableBox = mesh.geometry.boundingBox.clone();
		if(mesh.matrixWorld) {
			workableBox.applyMatrix4(mesh.matrixWorld);
		}
	    return workableBox;
	}

	var getWorldCenterForObjects = function(objects) {
		if(!objects || objects.length == 0) {
			return null;
		}
		var mergedBox = new THREE.Box3();
		var hasBox = false;
		for(var i = 0; i < objects.length; i++) {
			var obj = objects[i];
			if(!obj) {
				continue;
			}
			obj.updateMatrixWorld(true);
			var objBox = new THREE.Box3().setFromObject(obj);
			if(objBox.isEmpty()) {
				continue;
			}
			if(!hasBox) {
				mergedBox.copy(objBox);
				hasBox = true;
			} else {
				mergedBox.union(objBox);
			}
		}
		if(!hasBox) {
			return null;
		}
		var center = new THREE.Vector3();
		mergedBox.getCenter(center);
		return center;
	};

	var getOwnGeometryWorldCenterForObjects = function(objects) {
		if(!objects || objects.length == 0) {
			return null;
		}
		var mergedBox = new THREE.Box3();
		var hasBox = false;
		for(var i = 0; i < objects.length; i++) {
			var obj = objects[i];
			if(!obj || !obj.geometry) {
				continue;
			}
			obj.updateMatrixWorld(true);
			obj.geometry.computeBoundingBox();
			if(!obj.geometry.boundingBox) {
				continue;
			}
			var objBox = obj.geometry.boundingBox.clone();
			objBox.applyMatrix4(obj.matrixWorld);
			if(objBox.isEmpty()) {
				continue;
			}
			if(!hasBox) {
				mergedBox.copy(objBox);
				hasBox = true;
			} else {
				mergedBox.union(objBox);
			}
		}
		if(!hasBox) {
			return null;
		}
		var center = new THREE.Vector3();
		mergedBox.getCenter(center);
		return center;
	};

	var getVectorDelta = function(a, b) {
		if(!a || !b) {
			return null;
		}
		return a.clone().sub(b);
	};

	var isNestedIsometrieMergeSource = function(mesh) {
		if(!mesh) {
			return false;
		}
		// Condizione volutamente legata ai metadata Isometrie: un BooledGeometry generico
		// puo essere un normale risultato booleano e non deve cambiare strategia.
		return !!(
			mesh._isometrieMerge ||
			mesh._fromIsometrie ||
			(Array.isArray(mesh._isometrieParts) && mesh._isometrieParts.length > 0) ||
			(Array.isArray(mesh._isometriePartsSerialized) && mesh._isometriePartsSerialized.length > 0)
		);
	};

	var syncIsometrieMergedPose = function(resultMesh) {
		if(!resultMesh) {
			return;
		}
		resultMesh.updateMatrix();
		resultMesh.updateMatrixWorld(true);
		var worldMatrix = resultMesh.matrixWorld ? resultMesh.matrixWorld.clone() : null;
		if(resultMesh._isometrieWorldMatrix) {
			worldMatrix = resultMesh._isometrieWorldMatrix.clone();
		}
		if(worldMatrix) {
			var localMatrix = worldMatrix.clone();
			if(resultMesh.parent && $scope.$parent && resultMesh.parent !== $scope.$parent.scene) {
				var parentWorldInverse = new THREE.Matrix4().getInverse(resultMesh.parent.matrixWorld);
				localMatrix.multiplyMatrices(parentWorldInverse, worldMatrix);
			}
			var localPosition = new THREE.Vector3();
			var localQuaternion = new THREE.Quaternion();
			var localScale = new THREE.Vector3();
			localMatrix.decompose(localPosition, localQuaternion, localScale);
			resultMesh.position.copy(localPosition);
			resultMesh.quaternion.copy(localQuaternion);
			resultMesh.scale.copy(localScale);
		}
		resultMesh.updateMatrix();
		resultMesh.updateMatrixWorld(true);
		if(!resultMesh.rawTransform) {
			resultMesh.rawTransform = {
				rotation: new THREE.Euler(0, 0, 0, "XYZ"),
				scale: new THREE.Vector3(1, 1, 1),
				translation: new THREE.Vector3(0, 0, 0)
			};
		}
		resultMesh.rawTransform.translation.copy(resultMesh.position);
		resultMesh.rawTransform.rotation.copy(resultMesh.rotation);
		resultMesh.rawTransform.scale.copy(resultMesh.scale);
	};

	var getMergedResultWorldBox = function(resultMesh) {
		if(!resultMesh) {
			return null;
		}
		resultMesh.updateMatrixWorld(true);
		var resultBox = null;
		var preferOwnGeometryBounds = !!(
			resultMesh._isometrieMerge ||
			(resultMesh.geometry && resultMesh.geometry.type === "BooledGeometry")
		);
		if(preferOwnGeometryBounds && resultMesh.geometry) {
			resultMesh.geometry.computeBoundingBox();
			if(resultMesh.geometry.boundingBox) {
				resultBox = resultMesh.geometry.boundingBox.clone();
				resultBox.applyMatrix4(resultMesh.matrixWorld);
			}
		}
		if(!resultBox) {
			resultBox = new THREE.Box3().setFromObject(resultMesh);
		}
		return resultBox && !resultBox.isEmpty() ? resultBox : null;
	};

	var moveMergedResultByWorldDelta = function(resultMesh, delta) {
		if(!resultMesh || !delta || delta.lengthSq() == 0) {
			return;
		}
		resultMesh.updateMatrixWorld(true);
		var targetWorldPosition = new THREE.Vector3();
		targetWorldPosition.setFromMatrixPosition(resultMesh.matrixWorld).add(delta);
		if(resultMesh.parent) {
			resultMesh.parent.updateMatrixWorld(true);
			resultMesh.position.copy(resultMesh.parent.worldToLocal(targetWorldPosition.clone()));
		} else {
			resultMesh.position.copy(targetWorldPosition);
		}
	};

	var alignMergedResultToWorkplane = function(resultMesh) {
		var resultBox = getMergedResultWorldBox(resultMesh);
		var floorTolerance = 1e-6;
		if(!resultBox || resultBox.min.y >= -floorTolerance) {
			return;
		}
		moveMergedResultByWorldDelta(resultMesh, new THREE.Vector3(0, -resultBox.min.y, 0));
	};

	var applyMergedAlignment = function(resultMesh, targetCenter) {
		if(!resultMesh || !targetCenter) {
			return;
		}
		var resultBox = getMergedResultWorldBox(resultMesh);
		if(!resultBox) {
			return;
		}
		var resultCenter = new THREE.Vector3();
		resultBox.getCenter(resultCenter);
		var delta = targetCenter.clone().sub(resultCenter);
		var proposedBox = resultBox.clone().translate(delta);
		var floorTolerance = 1e-6;
		if(resultBox.min.y >= -floorTolerance && proposedBox.min.y < -floorTolerance) {
			delta.y += -proposedBox.min.y;
		}
		if(delta.lengthSq() == 0) {
			alignMergedResultToWorkplane(resultMesh);
			syncIsometrieMergedPose(resultMesh);
			return;
		}
		moveMergedResultByWorldDelta(resultMesh, delta);
		alignMergedResultToWorkplane(resultMesh);
		syncIsometrieMergedPose(resultMesh);
		if($scope.$parent && $scope.$parent.sceneObjects) {
			var sceneObj = _.find($scope.$parent.sceneObjects, function(obj) {
				return obj.name === resultMesh.name;
			});
			if(sceneObj) {
				if(sceneObj !== resultMesh) {
					resultMesh.updateMatrixWorld(true);
					var targetWorldPosition = new THREE.Vector3();
					targetWorldPosition.setFromMatrixPosition(resultMesh.matrixWorld);
					if(sceneObj.parent) {
						sceneObj.parent.updateMatrixWorld(true);
						sceneObj.position.copy(sceneObj.parent.worldToLocal(targetWorldPosition.clone()));
					} else {
						sceneObj.position.copy(targetWorldPosition);
					}
				}
				syncIsometrieMergedPose(sceneObj);
			}
		}
	};

	var getMeshBaseColor = function(mesh) {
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
					var mat = mesh.material[i];
					if(mat && mat.color) {
						return mat.color.clone();
					}
				}
			} else if(mesh.material.color) {
				return mesh.material.color.clone();
			}
		}
		return null;
	};

	// Disattiva glow/selezione sui materiali nella preview isometrie.
	// In particolare azzera emissive/specular ereditati dal canvas principale.
	var normalizePreviewMaterial = function(mat, color) {
		if(!mat) {
			return;
		}
		if(color && mat.color) {
			mat.color = color.clone ? color.clone() : color;
		}
		mat.transparent = false;
		mat.opacity = 1.0;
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

		if(mat.type === 'MeshLambertMaterial' || mat.type === 'MeshPhongMaterial') {
			mat.flatShading = true;
			mat.side = THREE.FrontSide;
		}
		mat.needsUpdate = true;
	};

	var normalizePreviewMaterialSet = function(materialSet, color) {
		if(!materialSet) {
			return;
		}
		if(Array.isArray(materialSet)) {
			materialSet.forEach(function(mat) {
				normalizePreviewMaterial(mat, color);
			});
		} else {
			normalizePreviewMaterial(materialSet, color);
		}
	};

	var removeSceneReferenceObjects = function(){
		var manager = getSceneReferencePreview();
		if(manager) {
			manager.hide();
		}
		syncSceneReferenceState();
	};

	var readMergeOnInsert = function(checkboxId) {
		var mergeOnInsertValue = $scope.mergeOnInsert;
		if(checkboxId) {
			var checkbox = document.getElementById(checkboxId);
			if(checkbox) {
				mergeOnInsertValue = !!checkbox.checked;
				$scope.mergeOnInsert = mergeOnInsertValue;
			}
		}
		return !!mergeOnInsertValue;
	};

	var buildPartsWorld = function(elements) {
		var partsWorld = [];
		if(!elements || elements.length === 0) {
			return partsWorld;
		}
		for(var i = 0; i < elements.length; i++) {
			var obj = elements[i];
			if(!obj) {
				continue;
			}
			obj.updateMatrixWorld(true);
			partsWorld.push({
				name: obj.name,
				matrixWorld: obj.matrixWorld.clone()
			});
		}
		return partsWorld;
	};

	var buildPartsSerialized = function(elements) {
		var partsSerialized = [];
		if(!elements || elements.length === 0) {
			return partsSerialized;
		}
		for(var i = 0; i < elements.length; i++) {
			var obj = elements[i];
			if(!obj) {
				continue;
			}
			var serialized = serializeIsometriePart(obj);
			if(serialized) {
				partsSerialized.push(serialized);
			}
		}
		return partsSerialized;
	};

	var applyIsometrieMergeMetadata = function(resultMesh, partsWorld, partsSerialized, dbgTag) {
		if(!resultMesh) {
			return;
		}
		resultMesh._fromIsometrie = true;
		resultMesh._isometrieMerge = true;
		resultMesh._isometrieParts = partsWorld;
		resultMesh._isometriePartsSerialized = partsSerialized;
		resultMesh.updateMatrixWorld(true);
		resultMesh._isometrieWorldMatrix = resultMesh.matrixWorld.clone();
		syncIsometrieMergedPose(resultMesh);
		resultMesh._isometrieWorldMatrix = resultMesh.matrixWorld.clone();
		resultMesh._isometrieSeparationBaseWorldMatrix = resultMesh.matrixWorld.clone();
		if(dbgTag && $scope.$parent && $scope.$parent.dbgTransform) {
			$scope.$parent.dbgTransform(dbgTag, resultMesh);
		}
	};

	var setBooleanSelection = function(elements, useSelectObjects) {
		$scope.$parent.selectedObjects = elements.slice();
		if(useSelectObjects && $scope.$parent.selectObjects) {
			$scope.$parent.selectObjects();
			return;
		}
		if($scope.$parent.selectionGroup && $scope.$parent.selectionGroup.flush) {
			$scope.$parent.selectionGroup.flush();
			if($scope.$parent.selectionGroup.addObjects) {
				var validObjects = elements.filter(function(obj){ return !!obj; });
				$scope.$parent.selectionGroup.addObjects(validObjects);
			} else {
				for(var i = 0; i < elements.length; i++) {
					if(elements[i]) {
						$scope.$parent.selectionGroup.add(elements[i]);
					}
				}
			}
		}
	};

	var isometryCountRange = function(count) { count = Math.max(0, Math.round(Number(count) || 0)); if(count === 0){ return "0"; } if(count === 1){ return "1"; } if(count === 2){ return "2"; } if(count <= 5){ return "3-5"; } if(count <= 10){ return "6-10"; } if(count <= 50){ return "11-50"; } return "51+"; };
	var isometryCaseParameters = function(kind){
		if(kind === "rotation"){ return { memberCount: Number($scope.rotationElements) || 0, angle: (Number($scope.rotationElements) || 0) > 0 ? 360 / Number($scope.rotationElements) : 0, axis: $scope.rotationAxis }; }
		if(kind === "translation"){ return { memberCount: Number($scope.translationCopies) || 0, step: Number($scope.translationStep) || 0, selfRotation: Number($scope.elementSelfRotation) || 0, axis: $scope.translationAxis, bidirectional: $scope.translationBidirectional === true }; }
		if(kind === "reflection"){ return { distance: Number($scope.reflectionDistance) || 0, rotation: Number($scope.reflectionRotation) || 0, axis: $scope.reflectionAxis }; }
		return {};
	};
	var prepareIsometryCasePieces = function(elements){
		var diagnostic = $scope.activeIsometryDiagnostic, api = window.ScholastiCADDiagnostics;
		if(!diagnostic || !api || typeof api.describeIsometryPiece !== "function"){ return; }
		elements = (elements || []).filter(function(item){ return !!item; });
		if(!diagnostic.sourcePieces.length && elements[0]){
			diagnostic.sourcePieces.push(api.describeIsometryPiece(elements[0], { pieceRef: "source-01" }));
			if(typeof api.describeSourceConstruction === "function"){ diagnostic.sourceConstruction = api.describeSourceConstruction(elements[0]); }
		}
		var sourceGeometryKind = diagnostic.sourcePieces[0] && diagnostic.sourcePieces[0].geometryKind || "unknown";
		diagnostic.generatedPieces = elements.map(function(item, index){
			var parameter = { index: index, axis: diagnostic.axis };
			if(diagnostic.kind === "rotation"){ parameter.angle = elements.length ? (360 / elements.length) * index : 0; }
			if(diagnostic.kind === "translation"){ parameter.step = (Number($scope.translationStep) || 0) * index; parameter.direction = $scope.translationBidirectional === true ? "both" : "positive"; }
			return api.describeIsometryPiece(item, { pieceRef: "generated-" + String(index + 1).padStart(2, "0"), sourcePieceRef: "source-01", sourceGeometryKind: sourceGeometryKind, generatorIndex: index, generatorParameter: parameter });
		});
	};
	var observeIsometryBooleanStep = function(step){
		var diagnostic = $scope.activeIsometryDiagnostic;
		if(!diagnostic || diagnostic.done || !step){ return; }
		var index = Math.max(1, Math.round(Number(step.stepIndex) || 1));
		var entry = { stepIndex: index, leftPieceRefs: [index === 1 ? "generated-01" : "merge-result-" + String(index - 1).padStart(2, "0")], rightPieceRef: "generated-" + String(index + 1).padStart(2, "0"), result: step.result, durationMs: step.durationMs, reasonCode: step.reasonCode };
		if(step.result === "success"){ entry.resultPieceRef = "merge-result-" + String(index).padStart(2, "0"); }
		else { diagnostic.failedStep = index; }
		diagnostic.mergeSteps.push(entry);
	};
	var finishIsometryDiagnostic = function(result, reasonCode) {
		var diagnostic = $scope.activeIsometryDiagnostic;
		if(!diagnostic || diagnostic.done){ return; }
		diagnostic.done = true;
		if(window.ScholastiCADDiagnostics && typeof window.ScholastiCADDiagnostics.recordDomainOperation === "function") {
			window.ScholastiCADDiagnostics.recordDomainOperation("isometry_create", { result: result, durationMs: Date.now() - diagnostic.startedAt, inputCountRange: "1", generatedMemberCountRange: typeof diagnostic.generatedMemberCount === "number" ? isometryCountRange(diagnostic.generatedMemberCount) : undefined, outputObjectCountRange: typeof diagnostic.outputObjectCount === "number" ? isometryCountRange(diagnostic.outputObjectCount) : undefined, axis: diagnostic.axis, reasonCode: reasonCode, isometryKind: diagnostic.kind, requestedOutputMode: diagnostic.requestedOutputMode || "unknown", actualOutputMode: diagnostic.actualOutputMode || "unknown", fallbackApplied: diagnostic.fallbackApplied === true, fallbackReasonCode: diagnostic.fallbackReasonCode });
		}
		if(window.ScholastiCADDiagnostics && typeof window.ScholastiCADDiagnostics.captureIsometryCase === "function"){
			window.ScholastiCADDiagnostics.captureIsometryCase({ operation: { result: result, isometryKind: diagnostic.kind, axis: diagnostic.axis, requestedOutputMode: diagnostic.requestedOutputMode || "unknown", actualOutputMode: diagnostic.actualOutputMode || "unknown", requestedMemberCount: diagnostic.requestedMemberCount, generatedMemberCount: diagnostic.generatedMemberCount, fallbackApplied: diagnostic.fallbackApplied === true, fallbackStage: diagnostic.fallbackStage || "unknown", fallbackReasonCode: diagnostic.fallbackReasonCode || "unknown", durationMs: Date.now() - diagnostic.startedAt }, parameters: diagnostic.parameters, sourcePieces: diagnostic.sourcePieces, generatedPieces: diagnostic.generatedPieces, sourceConstruction: diagnostic.sourceConstruction, mergeAttempt: { strategy: diagnostic.requestedOutputMode === "merged" ? "sequential" : "unknown", steps: diagnostic.mergeSteps, failedStep: diagnostic.failedStep } });
		}
		$scope.activeIsometryDiagnostic = null;
	};
	var finalizeIsometrieAction = function(result, reasonCode) {
		if($scope.$parent) {
			$scope.$parent.initHistory();
			$scope.$parent.render();
		}
		finishIsometryDiagnostic(result || "success", reasonCode);
		$scope.cancel();
	};

	var containsIsometrieElement = function(elements, candidate) {
		if(!elements || !candidate) {
			return false;
		}
		for(var i = 0; i < elements.length; i++) {
			if(elements[i] === candidate || (elements[i] && candidate.uuid && elements[i].uuid === candidate.uuid)) {
				return true;
			}
		}
		return false;
	};

	var getIsometrieTopologyReport = function(mesh) {
		if(!mesh || !mesh.geometry || !THREE.BooleanGeometryUtils || typeof THREE.BooleanGeometryUtils.buildTopologyReport !== "function") {
			return null;
		}
		try {
			return THREE.BooleanGeometryUtils.buildTopologyReport(mesh.geometry);
		} catch(e) {
			return {
				error: e && e.message ? e.message : String(e)
			};
		}
	};

	var isIsometrieTopologyInvalid = function(report) {
		if(!report) {
			return false;
		}
		return !!report.error ||
			report.validForManifold === false ||
			(report.boundaryEdges || 0) > 0 ||
			(report.coordBoundaryEdges || 0) > 0 ||
			(report.coordOver2Edges || 0) > 0 ||
			(report.nonManifoldEdges || 0) > 0 ||
			(report.invalidVertices || 0) > 0 ||
			(report.degenerateFaces || 0) > 0;
	};

	var restoreIsometrieElementsAsSeparated = function(elements, opts, reason, resultMesh, topologyReport) {
		var validElements = (elements || []).filter(function(obj){ return !!obj; });
		var parentScope = $scope.$parent || {};
		var scene = parentScope.scene;

		for(var i = 0; i < validElements.length; i++) {
			var obj = validElements[i];
			if(obj.parent && obj.parent !== scene) {
				obj.parent.remove(obj);
			}
			if(scene && obj.parent !== scene) {
				scene.add(obj);
			}
			obj.visible = true;
			if(opts && opts.originalWasHole) {
				applyHoleState(obj, true);
			}
			if(!obj.rawTransform) {
				obj.rawTransform = {
					translation: obj.position ? obj.position.clone() : new THREE.Vector3(),
					rotation: obj.rotation ? obj.rotation.clone() : new THREE.Euler(0, 0, 0, "XYZ"),
					scale: obj.scale ? obj.scale.clone() : new THREE.Vector3(1, 1, 1)
				};
			} else {
				if(obj.position && obj.rawTransform.translation) {
					obj.rawTransform.translation.copy(obj.position);
				}
				if(obj.rotation && obj.rawTransform.rotation) {
					obj.rawTransform.rotation.copy(obj.rotation);
				}
				if(obj.scale && obj.rawTransform.scale) {
					obj.rawTransform.scale.copy(obj.scale);
				}
			}
			if(parentScope.sceneObjects) {
				var exists = _.find(parentScope.sceneObjects, function(sceneObj) {
					return sceneObj === obj || (sceneObj && obj && sceneObj.uuid === obj.uuid);
				});
				if(!exists) {
					parentScope.sceneObjects.push(obj);
				}
			}
			if(obj.updateMatrixWorld) {
				obj.updateMatrixWorld(true);
			}
		}

		if(resultMesh && !containsIsometrieElement(validElements, resultMesh)) {
			try {
				if(parentScope.deleteObject) {
					parentScope.deleteObject(resultMesh);
				} else if(resultMesh.parent) {
					resultMesh.parent.remove(resultMesh);
				}
			} catch(deleteError) {
				console.warn("[Isometrie] Impossibile rimuovere il risultato merge non valido:", deleteError);
			}
		}

		parentScope.selectedObjects = validElements.slice();
		if(parentScope.selectionGroup && parentScope.selectionGroup.flush) {
			parentScope.selectionGroup.flush();
			if(parentScope.selectionGroup.addObjects) {
				parentScope.selectionGroup.addObjects(validElements);
			} else {
				for(var j = 0; j < validElements.length; j++) {
					parentScope.selectionGroup.add(validElements[j]);
				}
			}
		}
		if(parentScope.transformer && parentScope.transformer.detach) {
			parentScope.transformer.detach();
		}

		logIsometrieDebug("isometrie-merge-fallback-separated", {
			debugTag: opts && opts.debugTag ? opts.debugTag : null,
			reason: reason || null,
			topologyReport: topologyReport || null,
			discardedResult: debugMeshReport(resultMesh),
			elements: debugMeshList(validElements)
		});
		console.warn("[Isometrie] Merge non valido o fallito: inserisco le copie come oggetti separati.", reason || "");
		if($scope.activeIsometryDiagnostic){
			$scope.activeIsometryDiagnostic.actualOutputMode = "separate";
			$scope.activeIsometryDiagnostic.outputObjectCount = validElements.length;
			$scope.activeIsometryDiagnostic.fallbackApplied = true;
			$scope.activeIsometryDiagnostic.fallbackStage = "build";
			$scope.activeIsometryDiagnostic.fallbackReasonCode = reason && reason.type === "invalid-merge-result" ? "geometry" : (reason && (reason.type === "boolean-timeout" || reason.type === "missing-merge-result" || reason.type === "merge-did-not-produce-new-result") ? "build" : "unknown");
			if($scope.activeIsometryDiagnostic.failedStep === null && $scope.activeIsometryDiagnostic.mergeSteps.length){
				var rejectedStep = $scope.activeIsometryDiagnostic.mergeSteps[$scope.activeIsometryDiagnostic.mergeSteps.length - 1];
				rejectedStep.result = "failure";
				delete rejectedStep.resultPieceRef;
				rejectedStep.reasonCode = $scope.activeIsometryDiagnostic.fallbackReasonCode;
				$scope.activeIsometryDiagnostic.failedStep = rejectedStep.stepIndex;
			}
		}
		finalizeIsometrieAction();
	};

	var runBooleanUnion = function(elements, options) {
		var opts = options || {};
		if(!elements || elements.length === 0) {
			finalizeIsometrieAction("failure", "precondition");
			return;
		}
		var targetCenterFromObject = opts.targetCenterFromObject || getWorldCenterForObjects(elements);
		var targetCenterFromOwnGeometry = opts.targetCenterFromOwnGeometry || getOwnGeometryWorldCenterForObjects(elements);
		var targetCenter = opts.targetCenter || targetCenterFromOwnGeometry || targetCenterFromObject;
		var partsWorld = buildPartsWorld(elements);
		var partsSerialized = buildPartsSerialized(elements);
		logIsometrieDebug("merge-input-before-boolean-union", {
			debugTag: opts.debugTag || null,
			targetCenterStrategy: opts.targetCenterStrategy || "own-geometry-bbox-center",
			targetCenter: debugVector(targetCenter),
			targetCenterFromObject: debugVector(targetCenterFromObject),
			targetCenterFromOwnGeometry: debugVector(targetCenterFromOwnGeometry),
			targetCenterDeltaObjectMinusOwn: debugVector(getVectorDelta(targetCenterFromObject, targetCenterFromOwnGeometry)),
			elements: debugMeshList(elements)
		});
		if(opts.beforeBoolean) {
			opts.beforeBoolean(elements);
		}
		setBooleanSelection(elements, !!opts.useSelectObjects);
		try {
			$scope.$parent.suppressNextBooleanErrorAlert = true;
			$scope.$parent.boolObjects("union", {
				recordHistory: false,
				historyReason: "isometry-merge-transaction",
				onBooleanStep: observeIsometryBooleanStep
			});
		} catch(e) {
			$scope.$parent.suppressNextBooleanErrorAlert = false;
			restoreIsometrieElementsAsSeparated(elements, opts, {
				type: "boolean-exception",
				message: e && e.message ? e.message : String(e)
			}, null, null);
			return;
		}
		var startedAt = new Date().getTime();
		var poll = function() {
			if($scope.$parent.booling === false) {
				$scope.$parent.suppressNextBooleanErrorAlert = false;
				var resultMesh = $scope.$parent.selectedObjects && $scope.$parent.selectedObjects[0];
				var topologyReport = getIsometrieTopologyReport(resultMesh);
				var fallbackReason = null;
				if(!resultMesh || !resultMesh.geometry) {
					fallbackReason = {
						type: "missing-merge-result"
					};
				} else if(containsIsometrieElement(elements, resultMesh)) {
					fallbackReason = {
						type: "merge-did-not-produce-new-result"
					};
				} else if(isIsometrieTopologyInvalid(topologyReport)) {
					fallbackReason = {
						type: "invalid-merge-result"
					};
				}
				if(fallbackReason) {
					restoreIsometrieElementsAsSeparated(elements, opts, fallbackReason, resultMesh, topologyReport);
					return;
				}
				var preAlignmentWorld = null;
				var postAlignmentWorld = null;
				var metadataPartsWorld = partsWorld;
				var metadataPartsSerialized = partsSerialized;
				if(opts.applyAlignment !== false && resultMesh) {
					resultMesh.updateMatrixWorld(true);
					preAlignmentWorld = resultMesh.matrixWorld ? resultMesh.matrixWorld.clone() : null;
					applyMergedAlignment(resultMesh, targetCenter);
					resultMesh.updateMatrixWorld(true);
					postAlignmentWorld = resultMesh.matrixWorld ? resultMesh.matrixWorld.clone() : null;
					if(
						THREE.ScholastiCADIsometrieMergeMetadataAlignment &&
						typeof THREE.ScholastiCADIsometrieMergeMetadataAlignment.computeAlignmentDelta === "function" &&
						typeof THREE.ScholastiCADIsometrieMergeMetadataAlignment.adjustMetadata === "function"
					) {
						var alignmentDelta = THREE.ScholastiCADIsometrieMergeMetadataAlignment.computeAlignmentDelta(
							preAlignmentWorld,
							postAlignmentWorld
						);
						var adjustedMetadata = THREE.ScholastiCADIsometrieMergeMetadataAlignment.adjustMetadata(
							partsWorld,
							partsSerialized,
							alignmentDelta
						);
						metadataPartsWorld = adjustedMetadata.partsWorld;
						metadataPartsSerialized = adjustedMetadata.partsSerialized;
					}
				}
				if(opts.originalWasHole) {
					applyHoleState(resultMesh, true);
				}
				applyIsometrieMergeMetadata(resultMesh, metadataPartsWorld, metadataPartsSerialized, opts.debugTag);
				logIsometrieDebug("merge-result-after-boolean-union", {
					debugTag: opts.debugTag || null,
					result: debugMeshReport(resultMesh),
					topologyReport: topologyReport
				});
				if(opts.onSuccess) {
					opts.onSuccess(resultMesh);
				}
				if($scope.activeIsometryDiagnostic){ $scope.activeIsometryDiagnostic.actualOutputMode = "merged"; $scope.activeIsometryDiagnostic.outputObjectCount = 1; }
				finalizeIsometrieAction();
			} else if(opts.timeoutMs && (new Date().getTime() - startedAt) > opts.timeoutMs) {
				restoreIsometrieElementsAsSeparated(elements, opts, {
					type: "boolean-timeout",
					timeoutMs: opts.timeoutMs
				}, null, null);
			} else {
				$timeout(poll, opts.pollMs || 100);
			}
		};
		$timeout(poll, opts.initialDelayMs || 100);
	};

	var setHoleFlags = function(mesh, isHole) {
		if(!mesh) {
			return;
		}
		mesh.hole = !!isHole;
		if(mesh.geometry) {
			mesh.geometry.hole = !!isHole;
		}
	};

	var applyHoleState = function(mesh, isHole) {
		if(!mesh) {
			return;
		}
		if(isHole && !mesh.originalHex && mesh.material && mesh.material.color) {
			mesh.originalHex = mesh.material.color.clone();
		}
		setHoleFlags(mesh, isHole);
		if(mesh.material) {
			var applyToMaterial = function(mat) {
				if(!mat) {
					return;
				}
				if(isHole) {
					mat.transparent = true;
					mat.opacity = 0.4;
					if(mat.color) {
						mat.color.setHex(0xcccccc);
					}
				} else {
					mat.transparent = false;
					mat.opacity = 1.0;
					if(mesh.originalHex && mat.color) {
						mat.color.set(mesh.originalHex.clone());
					}
				}
			};
			if(Array.isArray(mesh.material)) {
				mesh.material.forEach(applyToMaterial);
			} else {
				applyToMaterial(mesh.material);
			}
		}
		if($scope.$parent && $scope.$parent.outlines && $scope.$parent.outlines[mesh.name]) {
			$scope.$parent.outlines[mesh.name].visible = !!isHole;
		}
	};

	$scope.$on("initIsometrie",function(e,params){
		// Usa $timeout per assicurarsi che il DOM sia pronto
		// Aumenta il delay per assicurarsi che ng-if abbia renderizzato il contenuto
		var tryInit = function() {
			// Verifica che il pannello sia visibile
			if(!$("#isometrie-panel").hasClass("on")) {
				console.warn("Pannello non ancora visibile, riprovo...");
				$timeout(tryInit, 100);
				return;
			}
			// Forza un digest cycle per assicurarsi che Angular interpolasse correttamente
			if(!$scope.$$phase && !$scope.$root.$$phase) {
				$scope.$apply(function() {
					$scope.isometrieType = $scope.isometrieType || 'rotation';
				});
			}
			$scope.init(params.object,params.gridSize);
			// Aggiorna maxDistance dopo l'inizializzazione
			$scope.getMaxDistance();
		};
		$timeout(tryInit, 300);
	});
	
	// Forza un digest quando il contenuto diventa visibile
	// Usa un watch diretto sul DOM per verificare quando ng-if renderizza il contenuto
	var contentWatch = $scope.$watch(function() {
		// Verifica se il contenuto è nel DOM e se il pannello è visibile
		var panelVisible = $("#isometrie-panel").hasClass("on");
		var contentExists = $("#isometrie-panel .content").length > 0;
		return panelVisible && contentExists;
	}, function(isVisible) {
		if(isVisible) {
			// Quando il contenuto diventa visibile, assicurati che la label sia aggiornata
			$timeout(function() {
				$scope.isometrieType = $scope.isometrieType || 'rotation';
				$scope.isometrieTypeLabel = $scope.getIsometrieTypeLabel();
				// Forza un digest per assicurarsi che Angular interpolasse
				if(!$scope.$$phase && !$scope.$root.$$phase) {
					$scope.$apply();
				}
				// Rimuovi il watch dopo la prima esecuzione
				if(contentWatch) {
					contentWatch();
				}
			}, 150);
		}
	});

	$scope.init = function(object,gridSize){
		removeSceneReferenceObjects();
		$scope.previewSourceObjectName = object && object.name ? object.name : null;
		$scope.gridSize = gridSize;
		// Aggiorna immediatamente maxDistance con le nuove dimensioni
		$scope.getMaxDistance();
		$scope.previewAreaSizes = {
			w : $("#isometrie-panel .preview-area").width(),
			h : $("#isometrie-panel .preview-area").height()
		};
		
		$scope.scene = new THREE.Scene();
		$scope.scene.fog = null;
		$scope.camera = new THREE.PerspectiveCamera(45, $scope.previewAreaSizes.w/$scope.previewAreaSizes.h, 1, 100000);
		$scope.renderer = new THREE.WebGLRenderer( { antialias: true,preserveDrawingBuffer:false } ); 
		$scope.camera.position.set( 0, 200, 400 );
		$scope.camera.lookAt( new THREE.Vector3(0, 0, 0) );
		$scope.scene.add($scope.camera);
		
		// Debug camera
		console.log("Camera inizializzata - position:", $scope.camera.position, "lookAt:", new THREE.Vector3(0, 0, 0));
		
		$scope.grid = new THREE.Workplane( $scope.gridSize, $scope.gridStep, $scope.$parent.loadedFonts["lato-regular"] );
		$scope.grid.position.y = -1;
		
		$scope.axishelper = new THREE.AlignAxisHelper(50,$scope.camera,$scope.$parent.loadedFonts["lato-regular"]);
		
		// Listener per aggiornare le immagini di sfondo quando vengono modificate
		$scope.$on('backgroundImagesUpdated', function(event, data) {
			// Verifica che il tool sia completamente inizializzato prima di applicare le immagini
			if(typeof window.applyBackgroundImagesToPreview === 'function' && $scope.scene && $scope.grid) {
				window.applyBackgroundImagesToPreview($scope, $scope.grid, null, $scope.gridSize);
				// Ripristina la visibilità in base allo stato corrente
				if(!$scope.backgroundVisible) {
					$scope.hideBackground();
				} else {
					$scope.showBackground();
				}
			}
		});
		
		// Aggiungi luci come nel controller align
		$scope.steadyLight = new THREE.DirectionalLight( 0xffffff,0.3);
		$scope.steadyLight.position.copy($scope.camera.position);
		$scope.ambientLight = new THREE.AmbientLight( 0x5A5A5A );
		
		// Aggiungi una luce direzionale aggiuntiva dall'alto per illuminare meglio
		var topLight = new THREE.DirectionalLight( 0xffffff, 0.5 );
		topLight.position.set( 0, 10000, 0 );
		$scope.scene.add(topLight);
		
		$scope.scene.add($scope.axishelper);
		$scope.scene.add($scope.steadyLight);
		$scope.scene.add($scope.ambientLight);
		$scope.scene.add($scope.grid);
		
		$scope.renderer.setClearColor( 0xffffff );
		if(sniff.mobile != null){
			$scope.renderer.setPixelRatio( 1 );
		}else{
			$scope.renderer.setPixelRatio( window.devicePixelRatio );
		}
		$scope.renderer.setSize($scope.previewAreaSizes.w, $scope.previewAreaSizes.h );
		
		$scope.controls = new THREE.OrbitControls( $scope.camera, $scope.renderer.domElement );
		$scope.controls.enableDamping = false;
		$scope.controls.enableZoom = true;
		$scope.controls.enableKeys = false;
		$scope.controls.addEventListener( 'change', function(event){
			$scope.render();
		} );

		window.addEventListener( 'resize', $scope.resizePreviewArea, false );
		
		// Funzione helper per aggiungere il renderer al DOM
		var addRendererToDOM = function() {
			var canvasContainer = $("#isometrie-panel .preview-area .canvas");
			if(canvasContainer.length === 0) {
				console.warn("Canvas container non trovato");
				return false;
			}
			canvasContainer.empty();
			canvasContainer.append( $scope.renderer.domElement );
			console.log("Renderer aggiunto al DOM");
			console.log("Canvas dimensions:", $scope.renderer.domElement.width, "x", $scope.renderer.domElement.height);
			console.log("Canvas container dimensions:", canvasContainer.width(), "x", canvasContainer.height());
			return true;
		};
		
		// Funzione per inizializzare il mesh (separata per poterla chiamare anche dopo il retry)
		var initMesh = function() {
		// Clona il solido selezionato (come nel controller align)
		var originalMesh = object;
		$scope.previewSourceObjectName = originalMesh && originalMesh.name ? originalMesh.name : $scope.previewSourceObjectName;
		if(!originalMesh || !originalMesh.geometry) {
			console.error("Mesh non valido per la clonazione");
			return;
		}
		logIsometrieDebug("input-selected-before-mini-workplane", {
			selected: debugMeshReport(originalMesh),
			runtimeTransformRisk: hasRuntimeTransformRisk(originalMesh)
		});
		if(hasRuntimeTransformRisk(originalMesh)){
			logIsometrieDebug("runtime-transform-risk", {
				message: "Selected object enters Isometrie with non-identity mesh.scale or mesh.rotation; case 002 may apply.",
				selected: debugMeshReport(originalMesh)
			});
		}
		
		$scope.selectedObject = originalMesh.clone();
		$scope.originalWasHole = !!(originalMesh && originalMesh.hole);
		setHoleFlags($scope.selectedObject, false);
		// Salva la posizione originale completa per poterla ripristinare all'inserimento
		$scope.originalPosition = originalMesh.position.clone();

		// Calcola il centro del bounding box per compensare l'offset della geometria
		if(!$scope.selectedObject.geometry.boundingBox) {
			$scope.selectedObject.geometry.computeBoundingBox();
		}
		var bb = $scope.selectedObject.geometry.boundingBox;
		$scope.boundingBoxCenterZ = (bb.max.z + bb.min.z) / 2;
		// Clona il materiale e assicurati che abbia le proprietà corrette per la preview
		if(originalMesh.material) {
			if(Array.isArray(originalMesh.material)) {
				$scope.selectedObject.material = originalMesh.material.map(function(mat) {
					if(mat) {
						var cloned = mat.clone();
						// Forza flatShading e FrontSide per la preview
						if(cloned.type === 'MeshLambertMaterial' || cloned.type === 'MeshPhongMaterial') {
							cloned.flatShading = true;
							cloned.side = THREE.FrontSide;
						}
						return cloned;
					}
					return mat;
				});
			} else {
				$scope.selectedObject.material = originalMesh.material.clone();
				// Forza flatShading e FrontSide per la preview
				if($scope.selectedObject.material.type === 'MeshLambertMaterial' || $scope.selectedObject.material.type === 'MeshPhongMaterial') {
					$scope.selectedObject.material.flatShading = true;
					$scope.selectedObject.material.side = THREE.FrontSide;
				}
			}
		}
		$scope.selectedObject.name = originalMesh.name + "_isometrie_preview";
		
		// IMPORTANTE: salva la geometria originale senza rotazione per poter riapplicare la rotazione
		// quando cambia il valore dello slider
		$scope.originalGeometry = $scope.selectedObject.geometry.clone();
		
		// Salva il colore originale per ripristinarlo quando si inserisce
		// Come in allinea, usa originalHex se disponibile, altrimenti il colore corrente
		$scope.originalColor = getMeshBaseColor(originalMesh);
		if(!$scope.originalColor) {
			$scope.originalColor = new THREE.Color("rgb(231, 76, 60)"); // Default rosso
		}

		// Applica fucsia al solido originale nella preview.
		var originalPreviewColor = new THREE.Color("#F8448F");
		normalizePreviewMaterialSet($scope.selectedObject.material, originalPreviewColor);
		
		console.log("Materiale del mesh:", $scope.selectedObject.material);
		console.log("Materiale visible:", $scope.selectedObject.material ? $scope.selectedObject.material.visible : "N/A");
		
		// Salva posizione, rotazione e scala iniziali
		$scope.initialPosition = originalMesh.position.clone();
		$scope.initialRotation = originalMesh.rotation.clone();
		$scope.initialScale = originalMesh.scale.clone();
		logIsometrieDebug("preview-before-normalization", {
			source: debugMeshReport(originalMesh),
			previewClone: debugMeshReport($scope.selectedObject),
			initialPosition: debugVector($scope.initialPosition),
			initialRotation: debugEuler($scope.initialRotation),
			initialScale: debugVector($scope.initialScale)
		});
		
		// Reset posizione, rotazione e scala PRIMA di aggiungere alla scena
		$scope.selectedObject.position.set(0, 0, 0);
		$scope.selectedObject.rotation.set(0, 0, 0);
		$scope.selectedObject.scale.set(1, 1, 1);
		$scope.selectedObject.updateMatrixWorld();
		
		// Per rendere le facce piatte senza mostrare i triangoli, usa normali piatte
		// IMPORTANTE: NON chiamare computeVertexNormals() perché sovrascrive le normali piatte
		// Ricalcola solo le normali delle facce e imposta le normali dei vertici uguali a quelle delle facce
		if($scope.selectedObject.geometry && $scope.selectedObject.geometry.faces) {
			$scope.selectedObject.geometry.computeFaceNormals();
			// Per ogni faccia, imposta le normali dei vertici uguali alla normale della faccia (flat shading)
			for(var i = 0; i < $scope.selectedObject.geometry.faces.length; i++) {
				var face = $scope.selectedObject.geometry.faces[i];
				if(face.normal) {
					// Inizializza vertexNormals e imposta tutte uguali alla normale della faccia
					face.vertexNormals = [
						face.normal.clone(),
						face.normal.clone(),
						face.normal.clone()
					];
				}
			}
		}
		
		// Aggiungi alla scena
		$scope.scene.add($scope.selectedObject);
		
		// Calcola il bounding box dalla geometria locale
		if(!$scope.selectedObject.geometry.boundingBox) {
			$scope.selectedObject.geometry.computeBoundingBox();
		}
		var bb = $scope.selectedObject.geometry.boundingBox;
		if(!bb) {
			console.error("Impossibile calcolare bounding box");
			return;
		}
		var size = new THREE.Vector3();
		size.subVectors(bb.max.clone(), bb.min.clone());
		
		// Debug bounding box
		console.log("Bounding box min:", bb.min);
		console.log("Bounding box max:", bb.max);
		console.log("Bounding box size:", size);
		
		// Posiziona il solido al centro del piano orizzontale (x=0, z=0), appoggiato su di esso
		// Il piano è a y=-1, quindi per appoggiare il solido sul piano:
		// - Il centro del solido deve essere a y = size.y/2
		// - La parte inferiore del solido sarà a y = 0 (che è sopra il piano a y=-1)
		$scope.selectedObject.rotation.set(0, 0, 0);
		$scope.selectedObject.scale.set(1, 1, 1);
		setMeshPoseFromDesiredCenter(
			$scope.selectedObject,
			new THREE.Vector3(0, size.y / 2, 0),
			new THREE.Euler(0, 0, 0, "XYZ")
		);
		logIsometrieDebug("preview-after-normalization", {
			preview: debugMeshReport($scope.selectedObject)
		});
		
		// Assicurati che il mesh sia visibile
		$scope.selectedObject.visible = true;
		$scope.selectedObject.castShadow = true;
		$scope.selectedObject.receiveShadow = true;
		
		// Calcola la posizione della camera in base al bounding box del mesh
		// Usa una distanza che permetta di vedere tutto il mesh
		var maxSize = Math.max(size.x, size.y, size.z);
		if(maxSize === 0) {
			maxSize = 100; // Default se il mesh è troppo piccolo
		}
		var centerY = size.y / 2;
		
		// Calcola una distanza appropriata basata sul FOV della camera
		// Usa una formula simile a quella del controller align
		var distance = Math.max(maxSize * 2.5, 200); // Minimo 200 unità di distanza
		
		// Posiziona la camera come nel controller align (angolo isometrico)
		// Usa la stessa posizione iniziale del controller align: (0, 200, 400)
		// Poi aggiusta per centrare il mesh
		$scope.camera.position.set(0, 200, 400);
		$scope.camera.lookAt(new THREE.Vector3(0, centerY, 0));
		$scope.camera.updateProjectionMatrix();
		
		// Aggiorna la posizione della luce steady per seguire la camera
		if($scope.steadyLight) {
			$scope.steadyLight.position.copy($scope.camera.position);
		}
		
		// Debug: verifica che tutto sia corretto
		console.log("=== DEBUG PREVIEW 3D ===");
		console.log("Mesh posizionato a:", $scope.selectedObject.position);
		console.log("Camera posizionata a:", $scope.camera.position);
		console.log("Camera guarda verso:", new THREE.Vector3(0, centerY, 0));
		console.log("Mesh size:", size);
		console.log("Max size:", maxSize);
		console.log("Distance:", distance);
		console.log("Mesh visible:", $scope.selectedObject.visible);
		console.log("Mesh in scene:", $scope.scene.getObjectByName($scope.selectedObject.name) !== undefined);
		console.log("Scene children count:", $scope.scene.children.length);
		console.log("Renderer in DOM:", $scope.renderer.domElement.parentNode !== null);
		console.log("Canvas size:", $scope.renderer.domElement.width, "x", $scope.renderer.domElement.height);
		console.log("Camera aspect:", $scope.camera.aspect);
		console.log("Camera near:", $scope.camera.near, "far:", $scope.camera.far);
		console.log("========================");
		
		// Aggiorna la posizione della luce steady per seguire la camera
		if($scope.steadyLight) {
			$scope.steadyLight.position.copy($scope.camera.position);
		}
		
		// Render iniziale - importante!
		$scope.render();
		console.log("Render iniziale chiamato");
		
		// Forza più render per assicurarsi che tutto sia visualizzato
		$timeout(function() {
			$scope.render();
			console.log("Render dopo timeout 1");
		}, 50);
		
		$timeout(function() {
			$scope.render();
			console.log("Render dopo timeout 2");
		}, 100);
		
		// Applica le immagini di sfondo se esistono
		if(typeof window.applyBackgroundImagesToPreview === 'function' && $scope.$parent.backgroundImages) {
			$timeout(function() {
				window.applyBackgroundImagesToPreview($scope, $scope.grid, null, $scope.gridSize);
				// Ripristina la visibilità in base allo stato corrente
				if(!$scope.backgroundVisible) {
					$scope.hideBackground();
				} else {
					$scope.showBackground();
				}
			}, 200);
		}
		
		// Avvia l'animazione dopo un breve delay per assicurarsi che tutto sia inizializzato
		$timeout(function() {
			$scope.startAnimation();
			console.log("Animazione avviata");
			// Forza un render aggiuntivo dopo l'avvio dell'animazione
			$scope.render();
			console.log("Render dopo animazione chiamato");
			
			// Se il tipo è riflessione, inizializza la riflessione
			if($scope.isometrieType === 'reflection') {
				$scope.updateReflection();
			} else if($scope.isometrieType === 'translation') {
				$scope.updateTranslation();
		} else if($scope.isometrieType === 'rotation') {
				$scope.updateRotation();
			}
		}, 150);
		}; // Fine di initMesh
		
		// Prova ad aggiungere il renderer al DOM e inizializza il mesh
		var tryAddRendererAndInit = function() {
			if(addRendererToDOM()) {
				// Se il renderer è stato aggiunto, continua con l'inizializzazione del mesh
				initMesh();
			} else {
				// Se non funziona, riprova dopo un breve delay
				$timeout(function() {
					if(addRendererToDOM()) {
						initMesh();
					} else {
						console.error("Canvas container ancora non trovato dopo retry!");
						// Prova ancora una volta
						$timeout(function() {
							if(addRendererToDOM()) {
								initMesh();
							} else {
								console.error("Canvas container definitivamente non trovato!");
							}
						}, 300);
					}
				}, 200);
			}
		};
		
		tryAddRendererAndInit();
	}

	$scope.ok = function(){
		var diagnosticAxis = $scope.isometrieType === "reflection" ? $scope.reflectionAxis : ($scope.isometrieType === "translation" ? $scope.translationAxis : ($scope.isometrieType === "rotation" ? $scope.rotationAxis : "unknown"));
		var diagnosticKind = ["reflection","translation","rotation"].indexOf($scope.isometrieType) >= 0 ? $scope.isometrieType : "unknown";
		$scope.activeIsometryDiagnostic = { startedAt: Date.now(), done: false, kind: diagnosticKind, axis: ["x","y","z"].indexOf(diagnosticAxis) >= 0 ? diagnosticAxis : "unknown", requestedOutputMode: "unknown", actualOutputMode: "unknown", requestedMemberCount: diagnosticKind === "reflection" ? 2 : (diagnosticKind === "translation" ? Number($scope.translationCopies) || 0 : Number($scope.rotationElements) || 0), generatedMemberCount: null, outputObjectCount: null, fallbackApplied: false, fallbackStage: undefined, fallbackReasonCode: undefined, parameters: isometryCaseParameters(diagnosticKind), sourcePieces: [], generatedPieces: [], sourceConstruction: { completeness: "unavailable", truncated: false, containsRelativeTransforms: false, nodes: [] }, mergeSteps: [], failedStep: null };
		removeSceneReferenceObjects();
		// IMPORTANTE: Nascondi immediatamente tutti gli oggetti preview per evitare glitch visivi
		// (altrimenti si vede un frame con l'oggetto nella posizione/rotazione iniziale)
		if($scope.selectedObject) {
			$scope.selectedObject.visible = false;
		}
		if($scope.reflectedObject) {
			$scope.reflectedObject.visible = false;
		}
		if($scope.rotatedObjects && $scope.rotatedObjects.length > 0) {
			for(var ri = 0; ri < $scope.rotatedObjects.length; ri++) {
				if($scope.rotatedObjects[ri]) $scope.rotatedObjects[ri].visible = false;
			}
		}
		if($scope.translatedObjects && $scope.translatedObjects.length > 0) {
			for(var ti = 0; ti < $scope.translatedObjects.length; ti++) {
				if($scope.translatedObjects[ti]) $scope.translatedObjects[ti].visible = false;
			}
		}
		// Forza un render per applicare immediatamente il cambiamento di visibilità
		$scope.render();

		var originalWasHole = !!$scope.originalWasHole;
		if($scope.isometrieType === 'reflection' && $scope.reflectedObject) {
			// Gestione riflessione
			// IMPORTANTE: quando si fa un mirror su un oggetto già riflesso, il nome potrebbe essere "mesh1_reflected"
			// Quindi dobbiamo rimuovere sia "_isometrie_preview" che eventualmente "_reflected" per trovare il nome base
			var previewName = $scope.selectedObject.name.replace("_isometrie_preview", "");
			// Se il nome contiene "_reflected", rimuovilo per ottenere il nome base originale
			var originalName = previewName.replace("_reflected", "");
			
			// IMPORTANTE: quando si fa un secondo mirror, l'oggetto selezionato potrebbe essere già un riflesso
			// In questo caso, dobbiamo usare l'oggetto selezionato stesso, non cercare il nome base
			var sceneObj = null;
			// Prima prova a cercare l'oggetto con il nome del preview (senza _isometrie_preview)
			sceneObj = $scope.$parent.scene.getObjectByName(previewName, true);
			// Se non lo trova, cerca con il nome base (senza _reflected)
			if(!sceneObj) {
				sceneObj = $scope.$parent.scene.getObjectByName(originalName, true);
			}
			
			if(sceneObj) {
				// Svuota la selezione corrente
				$scope.$parent.selectedObjects = [];
				$scope.$parent.selectionGroup.flush();
				$scope.$parent.transformer.detach();
				
				// IMPORTANTE: gestisci correttamente la clonazione, specialmente per BooledGeometry
				// Se l'oggetto ha figli (come dopo un'unione booleana), rimuovili temporaneamente
				var tempChildren = [];
				if(sceneObj.children && sceneObj.children.length > 0) {
					// Salva i figli temporaneamente
					tempChildren = sceneObj.children.slice();
					// Rimuovi i figli per la clonazione (verranno ripristinati dopo)
					while(sceneObj.children.length > 0) {
						sceneObj.remove(sceneObj.children[0]);
					}
				}
				
				// Clona la geometria originale PRIMA di modificarla
				// Se è una BooledGeometry, convertila in una geometria normale
				var originalGeometryClone;
				try {
					if(sceneObj.geometry && (sceneObj.geometry.booled || sceneObj.geometry.type === 'BooledGeometry')) {
						// Per BooledGeometry, crea una nuova geometria normale dalla BooledGeometry
						var tempGeom = new THREE.Geometry();
						// Clona i vertici
						for(var v = 0; v < sceneObj.geometry.vertices.length; v++) {
							tempGeom.vertices.push(sceneObj.geometry.vertices[v].clone());
						}
						// Clona le facce
						for(var f = 0; f < sceneObj.geometry.faces.length; f++) {
							var face = sceneObj.geometry.faces[f];
							var newFace = new THREE.Face3(
								face.a, 
								face.b, 
								face.c,
								face.normal ? face.normal.clone() : null,
								face.color ? face.color.clone() : null,
								face.materialIndex
							);
							// Clona le normali dei vertici se presenti
							if(face.vertexNormals && face.vertexNormals.length > 0) {
								newFace.vertexNormals = [];
								for(var vn = 0; vn < face.vertexNormals.length; vn++) {
									newFace.vertexNormals.push(face.vertexNormals[vn].clone());
								}
							}
							tempGeom.faces.push(newFace);
						}
						// Copia faceVertexUvs se presenti
						if(sceneObj.geometry.faceVertexUvs && sceneObj.geometry.faceVertexUvs.length > 0) {
							tempGeom.faceVertexUvs = sceneObj.geometry.faceVertexUvs;
						}
						tempGeom.computeBoundingBox();
						tempGeom.computeBoundingSphere();
						tempGeom.computeFaceNormals();
						tempGeom.computeVertexNormals();
						originalGeometryClone = tempGeom;
					} else {
						originalGeometryClone = sceneObj.geometry.clone();
					}
				} catch(e) {
					console.warn("Errore durante la clonazione della geometria, uso clone standard:", e);
					originalGeometryClone = sceneObj.geometry.clone();
				}
				
				// Ripristina i figli se erano stati rimossi
				if(tempChildren.length > 0) {
					for(var i = 0; i < tempChildren.length; i++) {
						sceneObj.add(tempChildren[i]);
					}
				}
				
				// IMPORTANTE: applica la rotazione al solido originale (sceneObj) prima di clonarlo
				// così il riflesso avrà la rotazione specchiata
				var sceneObjGeometryClone = originalGeometryClone.clone();
				var rotationAngle = parseFloat($scope.reflectionRotation) || 0;
				if(rotationAngle !== 0) {
					var rotationRad = THREE.Math.degToRad(rotationAngle);
					var rotationMatrix = new THREE.Matrix4();
					rotationMatrix.makeRotationY(rotationRad);
					sceneObjGeometryClone.applyMatrix(rotationMatrix);
					sceneObjGeometryClone.computeFaceNormals();
					sceneObjGeometryClone.computeVertexNormals();
					// Imposta le normali dei vertici uguali alle normali delle facce per flat shading
					if(sceneObjGeometryClone.faces) {
						for(var i = 0; i < sceneObjGeometryClone.faces.length; i++) {
							var face = sceneObjGeometryClone.faces[i];
							if(face.normal) {
								face.vertexNormals = [
									face.normal.clone(),
									face.normal.clone(),
									face.normal.clone()
								];
							}
						}
					}
				}
				
				// Crea il solido riflesso nella scena principale
				// Clona l'oggetto ma usa una geometria fresca per evitare problemi con mesh rotte
				var reflectedInScene = sceneObj.clone();
				// Rimuovi eventuali figli dal clone (non li vogliamo nel riflesso)
				while(reflectedInScene.children.length > 0) {
					reflectedInScene.remove(reflectedInScene.children[0]);
				}
				reflectedInScene.geometry = sceneObjGeometryClone.clone(); // Usa la geometria ruotata per il riflesso
				reflectedInScene.material = sceneObj.material.clone();
				// IMPORTANTE: usa un nome univoco per evitare conflitti con riflessi precedenti
				// Se esiste già un oggetto con nome "originalName_reflected", aggiungi un suffisso numerico
				// IMPORTANTE: usa il nome dell'oggetto nella scena (sceneObj.name) invece di originalName
				// perché quando si fa un secondo mirror, originalName potrebbe non corrispondere
				var baseName = sceneObj.name; // Usa il nome dell'oggetto nella scena
				var reflectedName = baseName + "_reflected";
				var counter = 1;
				while($scope.$parent.scene.getObjectByName(reflectedName, true)) {
					reflectedName = baseName + "_reflected_" + counter;
					counter++;
				}
				reflectedInScene.name = reflectedName;
				if(reflectedInScene.userData?.vectorRelief) delete reflectedInScene.userData.vectorRelief.batch;
				
				// Ripristina i colori originali per entrambi i solidi nella scena principale
				// Come in allinea, ripristina il colore originale salvato
				var originalColor = $scope.originalColor || getMeshBaseColor(sceneObj);
				if(!originalColor) {
					console.warn('[Isometrie] Colore originale non disponibile nella riflessione, uso colore di default');
					originalColor = new THREE.Color("rgb(231, 76, 60)");
				}

				if(reflectedInScene.material) {
					reflectedInScene.material.color = originalColor.clone();
					reflectedInScene.material.transparent = false;
					reflectedInScene.material.opacity = 1.0;
					// Se è un array di materiali, applica a tutti
					if(Array.isArray(reflectedInScene.material)) {
						reflectedInScene.material.forEach(function(mat) {
							if(mat) {
								mat.color = originalColor.clone();
								mat.transparent = false;
								mat.opacity = 1.0;
							}
						});
					}
				}
				if(sceneObj.material) {
					sceneObj.material.color = originalColor.clone();
					sceneObj.material.transparent = false;
					sceneObj.material.opacity = 1.0;
					// Se è un array di materiali, applica a tutti
					if(Array.isArray(sceneObj.material)) {
						sceneObj.material.forEach(function(mat) {
							if(mat) {
								mat.color = originalColor.clone();
								mat.transparent = false;
								mat.opacity = 1.0;
							}
						});
					}
				}
				
				// Assicurati che originalHex sia impostato per entrambi
				if(!sceneObj.originalHex) {
					sceneObj.originalHex = originalColor.clone();
				}
				if(!reflectedInScene.originalHex) {
					reflectedInScene.originalHex = originalColor.clone();
				}
				
				// Applica la riflessione alla geometria del solido riflesso
				// Usa la stessa logica della preview ma con geometria fresca
				var reflectionMatrix = new THREE.Matrix4();
				var distance = parseFloat($scope.reflectionDistance) || 10;
				
				// Determina quale asse riflettere (ricorda: Y e Z sono invertiti)
				switch($scope.reflectionAxis) {
					case 'x':
						// Riflette su X
						reflectionMatrix.makeScale(-1, 1, 1);
						reflectedInScene.geometry.applyMatrix(reflectionMatrix);
						// Ricalcola le normali dopo la riflessione (PRIMA di invertirle)
						reflectedInScene.geometry.computeFaceNormals();
						reflectedInScene.geometry.computeVertexNormals();
						// IMPORTANTE: DOPO computeFaceNormals, inverti le normali delle facce (per correggere il rendering)
						// perché la riflessione con scala negativa inverte le normali
						if(reflectedInScene.geometry.faces && reflectedInScene.geometry.type !== "ArchGeometry") {
							for(var i = 0; i < reflectedInScene.geometry.faces.length; i++) {
								var face = reflectedInScene.geometry.faces[i];
								// Inverti la normale della faccia
								if(face.normal) face.normal.negate();
								// Inverti l'ordine dei vertici (winding order) per mantenere la corretta orientazione
								var temp = face.a;
								face.a = face.c;
								face.c = temp;
								// Inverti anche le normali dei vertici se presenti
								if(face.vertexNormals && face.vertexNormals.length > 0) {
									for(var vn = 0; vn < face.vertexNormals.length; vn++) {
										if(face.vertexNormals[vn]) face.vertexNormals[vn].negate();
									}
								}
							}
						}
						// Posiziona a +distance su X (mantieni Y per restare sul piano orizzontale)
						var baseY = sceneObj.position.y;
						reflectedInScene.position.set(distance, baseY, 0);
						// IMPORTANTE: la rotazione è già applicata alla geometria prima della riflessione
						break;
					case 'y':
						// Riflette su Z (piano verticale frontale)
						reflectionMatrix.makeScale(1, 1, -1);
						reflectedInScene.geometry.applyMatrix(reflectionMatrix);
						// Ricalcola le normali dopo la riflessione (PRIMA di invertirle)
						reflectedInScene.geometry.computeFaceNormals();
						reflectedInScene.geometry.computeVertexNormals();
						// IMPORTANTE: DOPO computeFaceNormals, inverti le normali delle facce
						if(reflectedInScene.geometry.faces && reflectedInScene.geometry.type !== "ArchGeometry") {
							for(var i = 0; i < reflectedInScene.geometry.faces.length; i++) {
								var face = reflectedInScene.geometry.faces[i];
								if(face.normal) face.normal.negate();
								var temp = face.a;
								face.a = face.c;
								face.c = temp;
								if(face.vertexNormals && face.vertexNormals.length > 0) {
									for(var vn = 0; vn < face.vertexNormals.length; vn++) {
										if(face.vertexNormals[vn]) face.vertexNormals[vn].negate();
									}
								}
							}
						}
						// Posiziona a +distance su Z
						var baseY = sceneObj.position.y;
						reflectedInScene.position.set(0, baseY, distance);
						// IMPORTANTE: la rotazione è già applicata alla geometria prima della riflessione
						break;
					case 'z':
						// Riflette su Y (piano orizzontale)
						reflectionMatrix.makeScale(1, -1, 1);
						reflectedInScene.geometry.applyMatrix(reflectionMatrix);
						// Ricalcola le normali dopo la riflessione (PRIMA di invertirle)
						reflectedInScene.geometry.computeFaceNormals();
						reflectedInScene.geometry.computeVertexNormals();
						// IMPORTANTE: DOPO computeFaceNormals, inverti le normali delle facce
						if(reflectedInScene.geometry.faces && reflectedInScene.geometry.type !== "ArchGeometry") {
							for(var i = 0; i < reflectedInScene.geometry.faces.length; i++) {
								var face = reflectedInScene.geometry.faces[i];
								if(face.normal) face.normal.negate();
								var temp = face.a;
								face.a = face.c;
								face.c = temp;
								if(face.vertexNormals && face.vertexNormals.length > 0) {
									for(var vn = 0; vn < face.vertexNormals.length; vn++) {
										if(face.vertexNormals[vn]) face.vertexNormals[vn].negate();
									}
								}
							}
						}
						// Posiziona a +distance su Y
						var baseY = sceneObj.position.y;
						reflectedInScene.position.set(0, baseY + distance, 0);
						// IMPORTANTE: la rotazione è già applicata alla geometria prima della riflessione
						break;
				}
				if($scope.reflectedObject) {
					reflectedInScene.position.copy($scope.reflectedObject.position.clone());
				}
				
				// Ricalcola bounding box dopo la trasformazione
                if(reflectedInScene.geometry.parameters?.setSquareGenerator === 'csg-v1'){
                    const baked = reflectionMatrix.clone().multiply(new THREE.Matrix4().makeRotationY(THREE.Math.degToRad(rotationAngle)));
                    const frame = window.ScholastiCADSetSquareWorker.transformedFrame(sceneObj,baked,false);
                    reflectedInScene.userData.setSquareCSGBakedIsometry = !frame;
                    if(frame) reflectedInScene.userData.setSquareCSGLocalFrame = frame;
                    reflectedInScene.transformations = [];
                }
                reflectedInScene.geometry.computeBoundingBox();
				reflectedInScene.geometry.computeBoundingSphere();
				reflectedInScene.updateMatrixWorld();
				
				// Inizializza le proprietà necessarie per SelectionGroup
				if(!reflectedInScene.rawTransform) {
					reflectedInScene.rawTransform = {
						rotation: new THREE.Euler(0, 0, 0, 'XYZ'),
						scale: new THREE.Vector3(1, 1, 1),
						translation: reflectedInScene.position.clone()
					};
				}
				if(!reflectedInScene.transformations) {
					reflectedInScene.transformations = [];
				}
				if(!reflectedInScene.originalHex) {
					reflectedInScene.originalHex = reflectedInScene.material.color.clone();
				}
				
				// Assicurati che il solido originale abbia tutte le proprietà necessarie
				if(!sceneObj.rawTransform) {
					sceneObj.rawTransform = {
						rotation: new THREE.Euler(0, 0, 0, 'XYZ'),
						scale: new THREE.Vector3(1, 1, 1),
						translation: sceneObj.position.clone()
					};
				}
				if(!sceneObj.transformations) {
					sceneObj.transformations = [];
				}
				if(!sceneObj.originalHex) {
					sceneObj.originalHex = sceneObj.material.color.clone();
				}
				
				// IMPORTANTE: se l'oggetto originale è diventato figlio di un altro oggetto (dopo un'unione precedente),
				// rimuovilo temporaneamente dal parent e aggiungilo alla scena principale per assicurarsi che non venga cancellato
				// durante l'aggiunta del riflesso
				var originalWasChild = false;
				var originalParent = null;
				if(sceneObj.parent && sceneObj.parent !== $scope.$parent.scene) {
					originalWasChild = true;
					originalParent = sceneObj.parent;
					originalParent.remove(sceneObj);
					$scope.$parent.scene.add(sceneObj);
					sceneObj.visible = true; // Assicurati che sia visibile
				}
				
				// IMPORTANTE: applica la rotazione anche al solido originale nella scena principale
				// prima di posizionarlo
				if(rotationAngle !== 0) {
					// Clona la geometria originale e applica la rotazione
					var sceneObjRotatedGeometry = originalGeometryClone.clone();
					var rotationRad = THREE.Math.degToRad(rotationAngle);
					var rotationMatrix = new THREE.Matrix4();
					rotationMatrix.makeRotationY(rotationRad);
					sceneObjRotatedGeometry.applyMatrix(rotationMatrix);
					sceneObjRotatedGeometry.computeFaceNormals();
					sceneObjRotatedGeometry.computeVertexNormals();
					// Imposta le normali dei vertici uguali alle normali delle facce per flat shading
					if(sceneObjRotatedGeometry.faces) {
						for(var i = 0; i < sceneObjRotatedGeometry.faces.length; i++) {
							var face = sceneObjRotatedGeometry.faces[i];
							if(face.normal) {
								face.vertexNormals = [
									face.normal.clone(),
									face.normal.clone(),
									face.normal.clone()
								];
							}
						}
					}
					// Applica la geometria ruotata al solido originale
					sceneObj.geometry = sceneObjRotatedGeometry;
                    if(sceneObj.geometry.parameters?.setSquareGenerator === 'csg-v1'){
                        const frame = window.ScholastiCADSetSquareWorker.transformedFrame(sceneObj,rotationMatrix,true);
                        sceneObj.userData.setSquareCSGBakedIsometry = !frame;
                        if(frame) sceneObj.userData.setSquareCSGLocalFrame = frame;
                    }
				}
				
				// IMPORTANTE: aggiorna la posizione del solido originale PRIMA di aggiungere il riflesso
				// così quando addObject verifica se esiste già un oggetto con quel nome, trova quello originale
				// e non lo cancella (perché hanno nomi diversi)
				var originalY = sceneObj.position.y; // Mantieni Y per restare sul piano orizzontale
				switch($scope.reflectionAxis) {
					case 'x':
						sceneObj.position.set(-distance, originalY, 0);
						break;
					case 'y':
						sceneObj.position.set(0, originalY, -distance);
						break;
					case 'z':
						sceneObj.position.set(0, originalY - distance, 0);
						break;
				}
				if($scope.selectedObject) {
					sceneObj.position.copy($scope.selectedObject.position.clone());
				}
				sceneObj.rawTransform.translation.copy(sceneObj.position);
				sceneObj.updateMatrixWorld();
				
				// Aggiorna anche sceneObjects se necessario
				// IMPORTANTE: usa sceneObj.name invece di originalName perché potrebbe essere diverso
				var originalInSceneObjects = _.find($scope.$parent.sceneObjects, function(obj) {
					return obj.name === sceneObj.name || obj.name === originalName;
				});
				if(originalInSceneObjects) {
					originalInSceneObjects.position.copy(sceneObj.position);
				}
				
				// Aggiungi il riflesso alla scena usando il sistema standard
				// Usa broadcast che viene intercettato dal listener
				$scope.$parent.$broadcast("addObject", {
					object: reflectedInScene,
					transform: reflectedInScene.rawTransform
				});
				
				// IMPORTANTE: salva il nome del riflesso prima del timeout perché potrebbe essere cambiato
				var finalReflectedName = reflectedInScene.name;
				
				// IMPORTANTE: salva il riferimento all'oggetto originale PRIMA del timeout
				// perché potrebbe essere modificato o spostato durante le operazioni successive
				var savedOriginalSceneObj = sceneObj;
				var savedOriginalSceneObjName = sceneObj.name;
				// IMPORTANTE: salva anche se l'oggetto originale era figlio per poterlo ripristinare dopo se necessario
				var savedOriginalWasChild = originalWasChild;
				var savedOriginalParent = originalParent;
				
				// Aspetta che l'oggetto sia stato aggiunto alla scena prima di selezionarlo
				$timeout(function() {
					// Verifica che entrambi gli oggetti siano nella scena
					// IMPORTANTE: quando si fa un secondo mirror, originalName potrebbe non corrispondere all'oggetto nella scena
					// Usa il riferimento salvato prima invece di cercare per nome
					var originalInScene = savedOriginalSceneObj; // Usa direttamente l'oggetto trovato prima
					// Verifica che sia ancora nella scena e non sia stato cancellato
					// IMPORTANTE: dopo un'unione booleana, l'oggetto originale potrebbe essere diventato figlio del nuovo oggetto
					// Quindi verifica se è nella scena principale O se è figlio di un altro oggetto (ma ancora esistente)
					if(!originalInScene) {
						// Se l'oggetto non è più disponibile, prova a cercarlo per nome
						originalInScene = $scope.$parent.scene.getObjectByName(savedOriginalSceneObjName, true);
						if(!originalInScene) {
							originalInScene = $scope.$parent.scene.getObjectByName(originalName, true);
							// Se non lo trova, prova con il nome del preview
							if(!originalInScene) {
								var previewName = $scope.selectedObject.name.replace("_isometrie_preview", "");
								originalInScene = $scope.$parent.scene.getObjectByName(previewName, true);
							}
						}
					}
					// Se l'oggetto è diventato figlio di un altro oggetto (dopo un'unione), va bene, lo useremo comunque
					var reflectedInSceneCheck = $scope.$parent.scene.getObjectByName(finalReflectedName, true);
					
					if(!originalInScene) {
						console.error("Solido originale non trovato nella scena dopo il posizionamento");
						$scope.cancel();
						return;
					}
					
					if(!reflectedInSceneCheck) {
						console.error("Solido riflesso non trovato nella scena dopo l'aggiunta");
						// Prova ad aggiungere direttamente se il broadcast non ha funzionato
						$scope.$parent.addObject(reflectedInScene, reflectedInScene.rawTransform);
						reflectedInSceneCheck = $scope.$parent.scene.getObjectByName(finalReflectedName, true);
						if(!reflectedInSceneCheck) {
							console.error("Impossibile aggiungere il solido riflesso");
							$scope.cancel();
							return;
						}
					}
					
					// Verifica che entrambi i solidi siano visibili e nella scena
					if(!originalInScene.visible) {
						originalInScene.visible = true;
					}
					if(!reflectedInSceneCheck.visible) {
						reflectedInSceneCheck.visible = true;
					}
					
					// IMPORTANTE: Leggi il valore direttamente dal checkbox DOM per assicurarti che sia aggiornato
					// Il valore potrebbe non essere aggiornato nel scope se letto in un $timeout
					var mergeOnInsertValue = readMergeOnInsert('isometrie-merge-checkbox');
					$scope.activeIsometryDiagnostic.requestedOutputMode = mergeOnInsertValue ? "merged" : "separate";
					$scope.activeIsometryDiagnostic.generatedMemberCount = 2;
					prepareIsometryCasePieces([originalInScene, reflectedInSceneCheck]);
					
					console.log("DEBUG FUSIONE: mergeOnInsert =", mergeOnInsertValue);
					
					// Se mergeOnInsert è true, tenta sempre l'unione booleana
					// boolObjects gestisce già le unioni anche quando i solidi si toccano o si sovrappongono
					if(mergeOnInsertValue === true) {
						var targetObjects = [originalInScene, reflectedInSceneCheck];
						var targetCenterFromObject = getWorldCenterForObjects(targetObjects);
						var targetCenterFromOwnGeometry = getOwnGeometryWorldCenterForObjects(targetObjects);
						var targetCenter = targetCenterFromOwnGeometry || targetCenterFromObject;
						// Unione: crea un nuovo solido unico tramite operazione booleana
						// IMPORTANTE: assicurati che entrambi i solidi siano visibili prima dell'unione
						
						// Se l'oggetto originale e diventato figlio di un altro oggetto,
						// rimuovilo temporaneamente dal parent e aggiungilo alla scena principale
						var originalWasChild = false;
						var originalParent = null;
						if(originalInScene.parent && originalInScene.parent !== $scope.$parent.scene) {
							originalWasChild = true;
							originalParent = originalInScene.parent;
							originalParent.remove(originalInScene);
							$scope.$parent.scene.add(originalInScene);
							originalInScene.visible = true;
						}
						
						// Stessa cosa per il riflesso se e diventato figlio
						var reflectedWasChild = false;
						var reflectedParent = null;
						if(reflectedInSceneCheck.parent && reflectedInSceneCheck.parent !== $scope.$parent.scene) {
							reflectedWasChild = true;
							reflectedParent = reflectedInSceneCheck.parent;
							reflectedParent.remove(reflectedInSceneCheck);
							$scope.$parent.scene.add(reflectedInSceneCheck);
							reflectedInSceneCheck.visible = true;
						}
						
						// Assicurati che le geometrie siano pronte per l'unione booleana
						if(originalInScene.geometry && originalInScene.geometry.faces) {
							originalInScene.geometry.computeFaceNormals();
							originalInScene.geometry.computeVertexNormals();
						}
						if(reflectedInSceneCheck.geometry && reflectedInSceneCheck.geometry.faces) {
							reflectedInSceneCheck.geometry.computeFaceNormals();
							reflectedInSceneCheck.geometry.computeVertexNormals();
						}
						
						if(originalWasHole) {
							setHoleFlags(originalInScene, false);
							setHoleFlags(reflectedInSceneCheck, false);
						}
						
						runBooleanUnion(targetObjects, {
							targetCenter: targetCenter,
							targetCenterFromObject: targetCenterFromObject,
							targetCenterFromOwnGeometry: targetCenterFromOwnGeometry,
							originalWasHole: originalWasHole,
							debugTag: "isometrie-union-reflection",
							useSelectObjects: true,
							onError: function(e) {
								console.error("Errore durante l'unione:", e);
								originalInScene.visible = true;
								reflectedInSceneCheck.visible = true;
								if(originalWasHole) {
									applyHoleState(originalInScene, true);
									applyHoleState(reflectedInSceneCheck, true);
								}
								finalizeIsometrieAction("failure", "build");
							},
							onTimeout: function() {
								console.warn("Unione booleana non completata entro 10 secondi, chiudo comunque");
								finalizeIsometrieAction("failure", "build");
							},
							initialDelayMs: 200,
							pollMs: 100,
							timeoutMs: 10000
						});
					} else {
						$scope.activeIsometryDiagnostic.actualOutputMode = "separate";
						$scope.activeIsometryDiagnostic.outputObjectCount = 2;
						logIsometrieDebug("inserted-separate-reflection", {
							elements: debugMeshList([originalInScene, reflectedInSceneCheck])
						});
						// Separati: mantieni entrambi i solidi separati SENZA unione booleana
						// Questo avviene quando mergeOnInsert è false
						
						// Assicurati che siano visibili e non siano figli di altri oggetti
						if(originalInScene.parent && originalInScene.parent !== $scope.$parent.scene) {
							originalInScene.parent.remove(originalInScene);
							$scope.$parent.scene.add(originalInScene);
						}
						if(reflectedInSceneCheck.parent && reflectedInSceneCheck.parent !== $scope.$parent.scene) {
							reflectedInSceneCheck.parent.remove(reflectedInSceneCheck);
							$scope.$parent.scene.add(reflectedInSceneCheck);
						}
						
						originalInScene.visible = true;
						reflectedInSceneCheck.visible = true;
						if(originalWasHole) {
							applyHoleState(originalInScene, true);
							applyHoleState(reflectedInSceneCheck, true);
						}
						
						// NON selezionare i solidi insieme - devono rimanere separati e non selezionati
						// NON chiamare selectObjects() qui - i solidi devono rimanere separati
						$scope.$parent.selectedObjects = [];
						$scope.$parent.transformer.detach();
						
						$scope.$parent.initHistory();
						$scope.$parent.render();
						finishIsometryDiagnostic("success");
						$scope.cancel();
					}
				}, 150);
			}
		} else if($scope.isometrieType === 'translation' && $scope.translatedObjects && $scope.translatedObjects.length > 0) {
			// Gestione traslazione
			var originalName = $scope.selectedObject.name.replace("_isometrie_preview", "");
			var sceneObj = $scope.$parent.scene.getObjectByName(originalName, true);

			if(sceneObj) {
				// IMPORTANTE: Nascondi l'oggetto originale durante le modifiche per evitare glitch visivi
				// (l'oggetto potrebbe essere renderizzato in uno stato intermedio)
				sceneObj.visible = false;

				// Svuota la selezione corrente
				$scope.$parent.selectedObjects = [];
				$scope.$parent.selectionGroup.flush();
				$scope.$parent.transformer.detach();

				// Array per raccogliere tutti gli elementi (originale + copie)
				var allElements = [];

				// Salva colore originale
				var originalColor = $scope.originalColor || getMeshBaseColor(sceneObj);
				if(!originalColor) {
					console.warn('[Isometrie] Colore originale non disponibile nella traslazione, uso colore di default');
					originalColor = new THREE.Color("rgb(231, 76, 60)");
				}

				// Ripristina colore dell'oggetto originale
				if(sceneObj.material) {
					sceneObj.material.color = originalColor.clone();
					sceneObj.material.transparent = false;
					sceneObj.material.opacity = 1.0;
				}
				if(!sceneObj.originalHex) {
					sceneObj.originalHex = originalColor.clone();
				}

				// Calcola il bounding box per posizionare l'originale correttamente
				if(!sceneObj.geometry.boundingBox) {
					sceneObj.geometry.computeBoundingBox();
				}
				var bb = sceneObj.geometry.boundingBox;
				var size = new THREE.Vector3();
				size.subVectors(bb.max.clone(), bb.min.clone());
				var initialY = size.y / 2;

				// IMPORTANTE: Posiziona l'originale alla posizione 0 della serie (non più nella posizione iniziale)
				sceneObj.position.copy($scope.selectedObject.position.clone());

				// Applica la rotazione su se stesso (dalla preview) alla geometria
				var selfRotation = parseFloat($scope.elementSelfRotation) || 0;
				if(selfRotation !== 0) {
					var selfRotationRad = selfRotation * Math.PI / 180;
					var rotMatrix = new THREE.Matrix4().makeRotationY(selfRotationRad);
					sceneObj.geometry.applyMatrix(rotMatrix);
				}
				sceneObj.rotation.set(0, 0, 0);

				sceneObj.updateMatrixWorld();
				if(sceneObj.rawTransform) {
					sceneObj.rawTransform.translation.copy(sceneObj.position);
					sceneObj.rawTransform.rotation.set(0, 0, 0);
				}

				// Aggiungi l'oggetto originale all'array - fa parte della serie
				allElements.push(sceneObj);

				// Rendi di nuovo visibile l'oggetto originale (era stato nascosto per evitare glitch)
				sceneObj.visible = true;

				// Crea copie nella scena principale basandosi sulle copie della preview
				for(var i = 0; i < $scope.translatedObjects.length; i++) {
					var previewCopy = $scope.translatedObjects[i];

					// Clona l'oggetto originale
					var sceneCopy = sceneObj.clone();
					if(sceneCopy.userData?.vectorRelief) delete sceneCopy.userData.vectorRelief.batch;
					// Rimuovi eventuali figli dal clone
					while(sceneCopy.children.length > 0) {
						sceneCopy.remove(sceneCopy.children[0]);
					}

					// Clona geometria e materiale
					sceneCopy.geometry = sceneObj.geometry.clone();
					sceneCopy.material = sceneObj.material.clone();

					// Ripristina colore originale
					if(sceneCopy.material) {
						sceneCopy.material.color = originalColor.clone();
						sceneCopy.material.transparent = false;
						sceneCopy.material.opacity = 1.0;
					}
					if(!sceneCopy.originalHex) {
						sceneCopy.originalHex = originalColor.clone();
					}

					// Usa la stessa posizione della preview
					sceneCopy.position.copy(previewCopy.position);
					sceneCopy.rotation.copy(sceneObj.rotation);
					sceneCopy.scale.copy(sceneObj.scale);

					// Nome univoco
					var copyName = originalName + "_translated_" + (i + 1);
					var counter = 1;
					while($scope.$parent.scene.getObjectByName(copyName, true)) {
						copyName = originalName + "_translated_" + (i + 1) + "_" + counter;
						counter++;
					}
					sceneCopy.name = copyName;

					// Crea rawTransform per la copia
					sceneCopy.rawTransform = {
						translation: sceneCopy.position.clone(),
						rotation: sceneCopy.rotation.clone(),
						scale: sceneCopy.scale.clone()
					};

					// Aggiungi alla scena usando broadcast
					$scope.$parent.$broadcast("addObject", {
						object: sceneCopy,
						transform: sceneCopy.rawTransform
					});

					allElements.push(sceneCopy);
				}

				// Leggi il valore di merge dal checkbox
				var mergeOnInsertValue = readMergeOnInsert('isometrie-merge-checkbox-translation');
				$scope.activeIsometryDiagnostic.requestedOutputMode = mergeOnInsertValue ? "merged" : "separate";
				$scope.activeIsometryDiagnostic.generatedMemberCount = allElements.length;
				prepareIsometryCasePieces(allElements);

				console.log("Translation: mergeOnInsert =", mergeOnInsertValue, "copie create =", allElements.length);

				// Se merge è attivo e abbiamo copie, esegui unioni successive
				if(mergeOnInsertValue && allElements.length > 0) {
					var targetCenterFromObject = getWorldCenterForObjects(allElements);
					var targetCenterFromOwnGeometry = getOwnGeometryWorldCenterForObjects(allElements);
					var isNestedTranslationMerge = isNestedIsometrieMergeSource(sceneObj);
					var targetCenterStrategy = "own-geometry-bbox-center";
					var targetCenter = targetCenterFromOwnGeometry || targetCenterFromObject;
					if(isNestedTranslationMerge) {
						var translationAxisCenterY = targetCenterFromOwnGeometry ? targetCenterFromOwnGeometry.y : (targetCenterFromObject ? targetCenterFromObject.y : 0);
						targetCenter = new THREE.Vector3(0, translationAxisCenterY, 0);
						targetCenterStrategy = "translation-mini-workplane-axis-center";
					}
					$timeout(function() {
						if(originalWasHole) {
							for(var k = 0; k < allElements.length; k++) {
								setHoleFlags(allElements[k], false);
							}
						}
						runBooleanUnion(allElements, {
							targetCenter: targetCenter,
							targetCenterFromObject: targetCenterFromObject,
							targetCenterFromOwnGeometry: targetCenterFromOwnGeometry,
							targetCenterStrategy: targetCenterStrategy,
							originalWasHole: originalWasHole,
							debugTag: "isometrie-union-translation",
							useSelectObjects: false
						});
					}, 150);

				} else {
					$scope.activeIsometryDiagnostic.actualOutputMode = "separate";
					$scope.activeIsometryDiagnostic.outputObjectCount = allElements.length;
					logIsometrieDebug("inserted-separate-translation", {
						elements: debugMeshList(allElements)
					});
					// Nessun merge, seleziona tutte le copie
					$scope.$parent.selectedObjects = allElements.slice();
					if(originalWasHole) {
						for(var k = 0; k < allElements.length; k++) {
							applyHoleState(allElements[k], true);
						}
					}
					$scope.$parent.initHistory();
					$scope.$parent.render();
					finishIsometryDiagnostic("success");
					$scope.cancel();
				}
			} else {
				console.error("Oggetto originale non trovato nella scena");
				finishIsometryDiagnostic("failure", "precondition");
				$scope.cancel();
			}
	} else if($scope.isometrieType === 'rotation' && $scope.rotatedObjects && $scope.rotatedObjects.length > 0) {
		// Gestione rotazione
		var originalName = $scope.selectedObject.name.replace("_isometrie_preview", "");
		var sceneObj = $scope.$parent.scene.getObjectByName(originalName, true);

		if(sceneObj) {
			// IMPORTANTE: Nascondi l'oggetto originale durante le modifiche per evitare glitch visivi
			// (l'oggetto potrebbe essere renderizzato in uno stato intermedio)
			sceneObj.visible = false;

			// Svuota la selezione corrente
			$scope.$parent.selectedObjects = [];
			$scope.$parent.selectionGroup.flush();
			$scope.$parent.transformer.detach();

			// Array per raccogliere tutti gli elementi (originale + copie)
			var allElements = [];

			// Salva colore originale
			var originalColor = $scope.originalColor || getMeshBaseColor(sceneObj);
			if(!originalColor) {
				console.warn('[Isometrie] Colore originale non disponibile, uso colore di default');
				originalColor = new THREE.Color("rgb(231, 76, 60)");
			}

			// Ripristina colore dell'oggetto originale
			if(sceneObj.material) {
				sceneObj.material.color = originalColor.clone();
				sceneObj.material.transparent = false;
				sceneObj.material.opacity = 1.0;
			}
			if(!sceneObj.originalHex) {
				sceneObj.originalHex = originalColor.clone();
			}

			// Calcola il bounding box per posizionare l'originale correttamente
			if(!sceneObj.geometry.boundingBox) {
				sceneObj.geometry.computeBoundingBox();
			}
			var bb = sceneObj.geometry.boundingBox;
			var size = new THREE.Vector3();
			size.subVectors(bb.max.clone(), bb.min.clone());
			var initialY = size.y / 2;

			// IMPORTANTE: Posiziona l'originale alla posizione dell'elemento 1 (angolo 0°)
			// Usa direttamente la posizione dalla preview - la preview è già centrata correttamente
			sceneObj.position.copy($scope.selectedObject.position.clone());

			// IMPORTANTE: Salva una copia della geometria PRIMA di applicare la rotazione
			// Questa verrà usata per clonare le copie (che avranno la loro rotazione)
			var cleanGeometryForCopies = sceneObj.geometry.clone();

			// Applica la rotazione direttamente alla geometria dell'originale (come per le copie)
			// In questo modo l'orientamento viene mantenuto anche dopo ungroup
			if($scope.selectedObject.rotation.x !== 0 || $scope.selectedObject.rotation.y !== 0 || $scope.selectedObject.rotation.z !== 0) {
				var origRotationMatrix = new THREE.Matrix4();
				origRotationMatrix.makeRotationFromEuler($scope.selectedObject.rotation);
				sceneObj.geometry.applyMatrix(origRotationMatrix);
			}
			// Resetta la rotazione dell'oggetto a zero
			sceneObj.rotation.set(0, 0, 0);

			sceneObj.updateMatrixWorld();
			if(sceneObj.rawTransform) {
				sceneObj.rawTransform.translation.copy(sceneObj.position);
				sceneObj.rawTransform.rotation.set(0, 0, 0);
			}
			// Assicura che l'originale sia nella scena principale e in sceneObjects
			if(sceneObj.parent && sceneObj.parent.type === "SelectionGroup") {
				sceneObj.parent.remove(sceneObj);
				$scope.$parent.scene.add(sceneObj);
			} else if(sceneObj.parent && sceneObj.parent !== $scope.$parent.scene) {
				$scope.$parent.scene.add(sceneObj);
			}
			if(sceneObj.hasOwnProperty("replicaOf")) {
				delete sceneObj.replicaOf;
			}
			if(sceneObj.hasOwnProperty("replicaMaster")) {
				delete sceneObj.replicaMaster;
			}
			if($scope.$parent && $scope.$parent.sceneObjects) {
				var existsOriginal = _.find($scope.$parent.sceneObjects, function(obj) {
					return obj && obj.name === sceneObj.name;
				});
				if(!existsOriginal) {
					$scope.$parent.sceneObjects.push(sceneObj);
				}
			}

			// Aggiungi l'oggetto originale all'array - fa parte della serie
			allElements.push(sceneObj);

			// Rendi di nuovo visibile l'oggetto originale (era stato nascosto per evitare glitch)
			sceneObj.visible = true;

			// Crea copie nella scena principale basandosi sulle copie della preview
			for(var i = 0; i < $scope.rotatedObjects.length; i++) {
				var previewCopy = $scope.rotatedObjects[i];

				// Clona l'oggetto originale
				var sceneCopy = sceneObj.clone();
				if(sceneCopy.userData?.vectorRelief) delete sceneCopy.userData.vectorRelief.batch;
				// Rimuovi eventuali figli dal clone
				while(sceneCopy.children.length > 0) {
					sceneCopy.remove(sceneCopy.children[0]);
				}

				// Clona geometria (dalla copia pulita) e materiale
				// IMPORTANTE: usiamo cleanGeometryForCopies per evitare doppia rotazione
				sceneCopy.geometry = cleanGeometryForCopies.clone();
				sceneCopy.material = sceneObj.material.clone();

				// Ripristina colore originale
				if(sceneCopy.material) {
					sceneCopy.material.color = originalColor.clone();
					sceneCopy.material.transparent = false;
					sceneCopy.material.opacity = 1.0;
				}
				if(!sceneCopy.originalHex) {
					sceneCopy.originalHex = originalColor.clone();
				}

				// Usa la stessa posizione della preview
				sceneCopy.position.copy(previewCopy.position);

				// Applica la rotazione direttamente alla geometria (come in mirror)
				// In questo modo l'orientamento viene mantenuto anche dopo ungroup
				var rotationMatrix = new THREE.Matrix4();
				rotationMatrix.makeRotationFromEuler(previewCopy.rotation);
				sceneCopy.geometry.applyMatrix(rotationMatrix);
				// Resetta la rotazione dell'oggetto a zero (già applicata alla geometria)
				sceneCopy.rotation.set(0, 0, 0);
				sceneCopy.scale.copy(sceneObj.scale);
				sceneCopy.updateMatrix();
				sceneCopy.updateMatrixWorld(true);

				if(sceneObj._isometrieMerge === true) {
					var sourceBakedMatrix = new THREE.Matrix4();
					var sourceBakedQuaternion = new THREE.Quaternion().setFromEuler($scope.selectedObject.rotation || new THREE.Euler(0, 0, 0, "XYZ"));
					sourceBakedMatrix.compose(
						sceneObj.position.clone(),
						sourceBakedQuaternion,
						sceneObj.scale ? sceneObj.scale.clone() : new THREE.Vector3(1, 1, 1)
					);
					var targetBakedMatrix = new THREE.Matrix4();
					var targetBakedQuaternion = new THREE.Quaternion().setFromEuler(previewCopy.rotation || new THREE.Euler(0, 0, 0, "XYZ"));
					targetBakedMatrix.compose(
						sceneCopy.position.clone(),
						targetBakedQuaternion,
						sceneCopy.scale ? sceneCopy.scale.clone() : new THREE.Vector3(1, 1, 1)
					);
					var instanceMatrix = new THREE.Matrix4().multiplyMatrices(
						targetBakedMatrix,
						new THREE.Matrix4().getInverse(sourceBakedMatrix)
					);
					copyNestedIsometrieMetadataForRotatedCopy(sceneObj, sceneCopy, instanceMatrix);
				}

				// Nome univoco
				var copyName = originalName + "_rotated_" + (i + 1);
				var counter = 1;
				while($scope.$parent.scene.getObjectByName(copyName, true)) {
					copyName = originalName + "_rotated_" + (i + 1) + "_" + counter;
					counter++;
				}
				sceneCopy.name = copyName;

				// Crea rawTransform per la copia
				sceneCopy.rawTransform = {
					translation: sceneCopy.position.clone(),
					rotation: sceneCopy.rotation.clone(),
					scale: sceneCopy.scale.clone()
				};

				// Aggiungi alla scena usando broadcast
				$scope.$parent.$broadcast("addObject", {
					object: sceneCopy,
					transform: sceneCopy.rawTransform
				});

				allElements.push(sceneCopy);
			}

			// Leggi il valore di merge dal checkbox specifico per la rotazione
			var mergeOnInsertValue = readMergeOnInsert('isometrie-merge-checkbox-rotation');
			$scope.activeIsometryDiagnostic.requestedOutputMode = mergeOnInsertValue ? "merged" : "separate";
			$scope.activeIsometryDiagnostic.generatedMemberCount = allElements.length;
			prepareIsometryCasePieces(allElements);

			console.log("Rotation: mergeOnInsert =", mergeOnInsertValue, "elementi creati =", allElements.length);

			// Se merge è attivo e abbiamo elementi, esegui unioni successive
			if(mergeOnInsertValue && allElements.length > 0) {
				var targetCenterFromObject = getWorldCenterForObjects(allElements);
				var targetCenterFromOwnGeometry = getOwnGeometryWorldCenterForObjects(allElements);
				var rotationAxisCenterY = targetCenterFromOwnGeometry ? targetCenterFromOwnGeometry.y : (targetCenterFromObject ? targetCenterFromObject.y : 0);
				var targetCenter = new THREE.Vector3(0, rotationAxisCenterY, 0);
				$timeout(function() {
					if(originalWasHole) {
						for(var k = 0; k < allElements.length; k++) {
							setHoleFlags(allElements[k], false);
						}
					}
					runBooleanUnion(allElements, {
						targetCenter: targetCenter,
						targetCenterFromObject: targetCenterFromObject,
						targetCenterFromOwnGeometry: targetCenterFromOwnGeometry,
						targetCenterStrategy: "rotation-axis-center",
						originalWasHole: originalWasHole,
						debugTag: "isometrie-union-rotation",
						useSelectObjects: false
					});
				}, 150);

			} else {
				$scope.activeIsometryDiagnostic.actualOutputMode = "separate";
				$scope.activeIsometryDiagnostic.outputObjectCount = allElements.length;
				logIsometrieDebug("inserted-separate-rotation", {
					elements: debugMeshList(allElements)
				});
				// Nessun merge, seleziona tutti gli elementi
				$scope.$parent.selectedObjects = allElements.slice();
				if(originalWasHole) {
					for(var k = 0; k < allElements.length; k++) {
						applyHoleState(allElements[k], true);
					}
				}
				$scope.$parent.initHistory();
				$scope.$parent.render();
				finishIsometryDiagnostic("success");
				$scope.cancel();
			}
		} else {
			console.error("Oggetto originale non trovato nella scena");
			finishIsometryDiagnostic("failure", "precondition");
			$scope.cancel();
		}
	} else {
		// Per altri tipi di trasformazione non gestiti
		var originalName = $scope.selectedObject.name.replace("_isometrie_preview", "");
		var sceneObj = $scope.$parent.scene.getObjectByName(originalName, true);
		if(sceneObj) {
			$scope.activeIsometryDiagnostic.actualOutputMode = "separate";
			$scope.activeIsometryDiagnostic.generatedMemberCount = 1;
			$scope.activeIsometryDiagnostic.outputObjectCount = 1;
			// Svuota la selezione corrente
			$scope.$parent.selectedObjects = [];
			$scope.$parent.selectionGroup.flush();
			$scope.$parent.transformer.detach();

			// Posiziona al centro del piano nella scena principale (x=0, z=0)
			// Mantieni la stessa altezza y del solido nella preview
			sceneObj.position.set(0, $scope.selectedObject.position.y, 0);
			sceneObj.rotation.copy($scope.selectedObject.rotation.clone());
			sceneObj.scale.copy($scope.selectedObject.scale.clone());
			sceneObj.updateMatrixWorld();

			// Aggiungi l'oggetto alla selezione
			$scope.$parent.selectedObjects.push(sceneObj);
		}
		$scope.$parent.initHistory();
		$scope.$parent.render();
		finishIsometryDiagnostic(sceneObj ? "success" : "failure", sceneObj ? undefined : "precondition");
		$scope.cancel();
	}
}
	
	$scope.cancel = function(){
		$scope.stopAnimation();
		removeSceneReferenceObjects();
		
		if($scope.renderer) {
			if($scope.renderer.domElement && $scope.renderer.domElement.parentNode) {
				$scope.renderer.domElement.parentNode.removeChild($scope.renderer.domElement);
			}
			$scope.renderer.dispose();
			$scope.renderer = null;
		}
		
		if($scope.scene) {
			while($scope.scene.children.length > 0) {
				var child = $scope.scene.children[0];
				$scope.scene.remove(child);
				if(child.geometry) child.geometry.dispose();
				if(child.material) {
					if(Array.isArray(child.material)) {
						child.material.forEach(function(mat) { mat.dispose(); });
					} else {
						child.material.dispose();
					}
				}
			}
			$scope.scene = null;
		}
		
		$scope.camera = null;
		$scope.controls = null;
		$scope.grid = null;
		$scope.selectedObject = null;
		$scope.initialPosition = null;
		$scope.initialRotation = null;
		$scope.initialScale = null;

		// Reset variabili per riflessione, traslazione e rotazione
		$scope.reflectedObject = null;
		$scope.reflectionPlane = null;
		$scope.originalGeometry = null;
		$scope.originalWasHole = null;
		$scope.translatedObjects = [];
		$scope.translationAxisIndicator = null;
	$scope.rotatedObjects = [];
	$scope.rotationAxisIndicator = null;
	$scope.previewSourceObjectName = null;
	$scope.sceneReferenceObjects = [];
	$scope.sceneReferenceHold = false;

		$rootScope.$broadcast("reactivateMain",{"select":true});
		
		$scope.$parent.showIsometriePanelFlag = false;
		$rootScope.$broadcast("reactivateMain",{"select":true});
		
		$("#isometrie-panel").removeClass("animated2").addClass("animated2 fadeOutUp");
		$("#isometrie-panel").on('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend', function(){
			$("#isometrie-panel").removeClass("on animated2 fadeOutUp fadeInDown");
			$("#isometrie-panel").off('webkitAnimationEnd mozAnimationEnd MSAnimationEnd oanimationend animationend');
		});	
	}
});

