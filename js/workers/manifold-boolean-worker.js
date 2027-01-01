/* eslint-disable no-restricted-globals */
/**
 * Worker POC for manifold-based boolean operations.
 * Expected runtime files:
 * - lib/manifold/manifold.js
 * - lib/manifold/manifold.wasm
 */
(function(){
	"use strict";

	var manifoldApi = null;
	var manifoldInitPromise = null;

	function cloneFloat32(input){
		return new Float32Array(input);
	}

	function cloneUint32(input){
		return new Uint32Array(input);
	}

	function quantize(value, tolerance){
		return Math.round(value / tolerance);
	}

	function sanitizeMeshPayload(payload, config){
		if(config && config.skipSanitize === true){
			return {
				positions: cloneFloat32(payload.positions || []),
				triVerts: cloneUint32(payload.triVerts || [])
			};
		}

		var tolerance = (config && typeof config.weldTolerance === "number") ? config.weldTolerance : 1e-5;
		var eps = (config && typeof config.degenerateEpsilon === "number") ? config.degenerateEpsilon : 1e-8;

		var positions = cloneFloat32(payload.positions || []);
		var triVerts = cloneUint32(payload.triVerts || []);

		// Weld vertici (merge by quantized position)
		var indexMap = {};
		var remap = new Uint32Array(positions.length / 3);
		var welded = [];
		var weldedCount = 0;
		for(var i = 0; i < positions.length; i += 3){
			var x = positions[i + 0];
			var y = positions[i + 1];
			var z = positions[i + 2];
			var key = quantize(x, tolerance) + "|" + quantize(y, tolerance) + "|" + quantize(z, tolerance);
			if(typeof indexMap[key] === "undefined"){
				indexMap[key] = weldedCount++;
				welded.push(x, y, z);
			}
			remap[i / 3] = indexMap[key];
		}

		for(var t = 0; t < triVerts.length; t++){
			triVerts[t] = remap[triVerts[t]];
		}

		// Rimuovi triangoli degeneri
		var cleanTriangles = [];
		for(var k = 0; k < triVerts.length; k += 3){
			var ia = triVerts[k + 0];
			var ib = triVerts[k + 1];
			var ic = triVerts[k + 2];
			if(ia === ib || ib === ic || ia === ic){
				continue;
			}

			var ax = welded[(ia * 3) + 0], ay = welded[(ia * 3) + 1], az = welded[(ia * 3) + 2];
			var bx = welded[(ib * 3) + 0], by = welded[(ib * 3) + 1], bz = welded[(ib * 3) + 2];
			var cx = welded[(ic * 3) + 0], cy = welded[(ic * 3) + 1], cz = welded[(ic * 3) + 2];

			var abx = bx - ax, aby = by - ay, abz = bz - az;
			var acx = cx - ax, acy = cy - ay, acz = cz - az;

			var nx = (aby * acz) - (abz * acy);
			var ny = (abz * acx) - (abx * acz);
			var nz = (abx * acy) - (aby * acx);
			var area2 = (nx * nx) + (ny * ny) + (nz * nz);
			if(area2 <= eps){
				continue;
			}

			cleanTriangles.push(ia, ib, ic);
		}

		return {
			positions: new Float32Array(welded),
			triVerts: new Uint32Array(cleanTriangles)
		};
	}

	function buildManifoldMeshData(payload){
		return {
			numProp: 3,
			vertProperties: payload.positions,
			triVerts: payload.triVerts
		};
	}

	function manifoldFromMeshData(api, meshData){
		if(api.Manifold && typeof api.Manifold.ofMesh === "function"){
			return api.Manifold.ofMesh(meshData);
		}
		if(api.Manifold){
			return new api.Manifold(meshData);
		}
		throw new Error("MANIFOLD_API_INVALID");
	}

	function meshDataFromManifold(resultManifold){
		if(!resultManifold || typeof resultManifold.getMesh !== "function"){
			throw new Error("MANIFOLD_RESULT_INVALID");
		}

		var mesh = resultManifold.getMesh();
		var triVerts = cloneUint32(mesh.triVerts || []);
		var props = cloneFloat32(mesh.vertProperties || []);
		var numProp = mesh.numProp || 3;
		if(numProp < 3){
			throw new Error("MANIFOLD_RESULT_NUMPROP_INVALID");
		}

		var numVerts = Math.floor(props.length / numProp);
		var positions = new Float32Array(numVerts * 3);
		for(var i = 0; i < numVerts; i++){
			positions[(i * 3) + 0] = props[(i * numProp) + 0];
			positions[(i * 3) + 1] = props[(i * numProp) + 1];
			positions[(i * 3) + 2] = props[(i * numProp) + 2];
		}

		return {
			positions: positions,
			triVerts: triVerts
		};
	}

	function disposeIfNeeded(obj){
		if(obj && typeof obj.delete === "function"){
			obj.delete();
		}
	}

	function executeBoolean(api, operation, meshA, meshB){
		var a = manifoldFromMeshData(api, buildManifoldMeshData(meshA));
		var b = manifoldFromMeshData(api, buildManifoldMeshData(meshB));
		var result = null;

		try{
			switch(operation){
				case "union":
					if(typeof a.add === "function"){
						result = a.add(b);
					}else if(typeof a.union === "function"){
						result = a.union(b);
					}
					break;
				case "subtract":
					result = a.subtract(b);
					break;
				case "intersect":
					if(typeof a.intersect === "function"){
						result = a.intersect(b);
					}
					break;
			}

			if(!result){
				throw new Error("MANIFOLD_OPERATION_FAILED");
			}

			return meshDataFromManifold(result);
		} finally {
			disposeIfNeeded(result);
			disposeIfNeeded(a);
			disposeIfNeeded(b);
		}
	}

	function resolveModuleFactory(){
		if(typeof self.Module === "function"){
			return self.Module;
		}
		if(typeof self.manifold3d === "function"){
			return self.manifold3d;
		}
		if(typeof self.createManifoldModule === "function"){
			return self.createManifoldModule;
		}
		return null;
	}

	function loadModuleFactory(scriptUrl){
		try{
			importScripts(scriptUrl);
			var importedFactory = resolveModuleFactory();
			if(importedFactory){
				return Promise.resolve(importedFactory);
			}
		} catch (importScriptsError){
			// fallback a import() per runtime ESM (manifold-3d recenti)
		}

		return Promise.resolve().then(function(){
			return import(scriptUrl);
		}).then(function(moduleNs){
			if(moduleNs && typeof moduleNs.default === "function"){
				self.Module = moduleNs.default;
				return moduleNs.default;
			}
			var importedFactory = resolveModuleFactory();
			if(importedFactory){
				return importedFactory;
			}
			throw new Error("MANIFOLD_MODULE_FACTORY_NOT_FOUND");
		});
	}

	function initManifold(config){
		if(manifoldApi){
			return Promise.resolve(manifoldApi);
		}
		if(manifoldInitPromise){
			return manifoldInitPromise;
		}

		manifoldInitPromise = new Promise(function(resolve, reject){
			if(self.Manifold && self.Manifold.Manifold){
				manifoldApi = self.Manifold;
				resolve(manifoldApi);
				return;
			}

			var scriptUrl = (config && config.manifoldScriptUrl) ? config.manifoldScriptUrl : "../../lib/manifold/manifold.js";
			var wasmUrl = config && config.manifoldWasmUrl ? config.manifoldWasmUrl : "../../lib/manifold/manifold.wasm";

			loadModuleFactory(scriptUrl).then(function(moduleFactory){
				if(self.Manifold && self.Manifold.Manifold){
					manifoldApi = self.Manifold;
					resolve(manifoldApi);
					return;
				}

				if(!moduleFactory){
					reject(new Error("MANIFOLD_MODULE_FACTORY_NOT_FOUND"));
					return;
				}

				var moduleConfig = {};
				moduleConfig.locateFile = function(path){
					if(path && path.indexOf(".wasm") !== -1){
						return wasmUrl;
					}
					return path;
				};

				return Promise.resolve(moduleFactory(moduleConfig)).then(function(api){
					var resolvedApi = api;
					if(resolvedApi && typeof resolvedApi.setup === "function"){
						resolvedApi.setup();
					}
					if(resolvedApi && resolvedApi.Manifold){
						manifoldApi = resolvedApi;
						resolve(manifoldApi);
						return;
					}
					if(self.Manifold && self.Manifold.Manifold){
						manifoldApi = self.Manifold;
						resolve(manifoldApi);
						return;
					}
					reject(new Error("MANIFOLD_API_INVALID"));
				});
			}).catch(function(error){
				manifoldInitPromise = null;
				reject(error);
			});
		});

		return manifoldInitPromise;
	}

	function postSuccess(id, result, stats){
		postMessage({
			id: id,
			ok: true,
			result: result,
			stats: stats || null
		}, [
			result.positions.buffer,
			result.triVerts.buffer
		]);
	}

	function postError(id, error){
		postMessage({
			id: id,
			ok: false,
			error: error && error.message ? error.message : String(error),
			code: error && error.code ? error.code : "MANIFOLD_WORKER_ERROR",
			details: error && error.details ? error.details : null
		});
	}

	// Each text comes back drawn again from its outline, or null when it is not a flat one.
	function redrawTexts(id, data){
		initManifold(data.config || {}).then(function(api){
			if(!self.TextOutline){
				importScripts("../helpers/booleans/text-outline.js" + self.location.search);
			}
			var texts = data.texts.map(function(text){
				return text && self.TextOutline.redraw(api, text);
			});
			postMessage({id: id, ok: true, texts: texts});
		}).catch(function(error){
			postError(id, error);
		});
	}

	// The pieces of Hi-Storia in one hole, and what they leave of the solid they are dug in.
	function joinWiring(id, data){
		initManifold(data.config || {}).then(function(api){
			if(!self.Wiring){
				importScripts("print-check.js" + self.location.search, "wiring.js" + self.location.search);
			}
			postMessage(Object.assign({id: id, ok: true}, self.Wiring.join(api, data)));
		}).catch(function(error){
			postError(id, error);
		});
	}

	self.onmessage = function(event){
		var data = event && event.data ? event.data : {};
		if(data.type === "redraw-texts"){
			redrawTexts(data.id, data);
			return;
		}
		if(data.type === "wiring"){
			joinWiring(data.id, data);
			return;
		}
		if(data.type !== "run"){
			return;
		}

		var id = data.id;
		var operation = data.operation;
		var config = data.config || {};

		initManifold(config).then(function(api){
			var cleanedA = sanitizeMeshPayload(data.a || {}, config);
			var cleanedB = sanitizeMeshPayload(data.b || {}, config);

			var result, boxUnionRecoveryMs = null;
			if(config.boxUnionRecovery === true && operation === "union"){
				var recoveryStarted = performance.now();
				if(!self.BooleanDesignTolerance){
					importScripts("../helpers/booleans/boolean-design-tolerance.js" + self.location.search);
				}
				result = self.BooleanDesignTolerance.recoverBoxUnion(cleanedA, cleanedB);
				if(!result){
					var ineligible = new Error("BOOLEAN_RESULT_INVALID");
					ineligible.code = ineligible.message;
					ineligible.details = {category: "box-union-recovery-ineligible"};
					throw ineligible;
				}
				boxUnionRecoveryMs = performance.now() - recoveryStarted;
			}else{
				result = executeBoolean(api, operation, cleanedA, cleanedB);
			}
			postMessage({id: id, type: "progress", phase: "result-validation"});
			var validation;
			try{
				if(!self.BooleanOutputSafetyGate){
					importScripts("../helpers/booleans/boolean-output-safety.js" + self.location.search);
				}
				validation = self.BooleanOutputSafetyGate.inspect(result);
			}catch(validationError){
				var failure = new Error("BOOLEAN_RESULT_VALIDATION_FAILED");
				failure.code = failure.message;
				failure.details = {phase: "result-validation", cause: validationError && validationError.message};
				throw failure;
			}
			var roundoffContactRecovered = false;
			if(operation === "subtract" && validation.outcome === "DEFINITE_INVALID"){
				try{
					if(!self.BooleanDesignTolerance){
						importScripts("../helpers/booleans/boolean-design-tolerance.js" + self.location.search);
					}
					var contact = self.BooleanDesignTolerance.prepareRoundoffContact(cleanedA, cleanedB, validation);
					if(contact){
						var retry = executeBoolean(api, operation, contact, cleanedB);
						var retryValidation = self.BooleanOutputSafetyGate.inspect(retry);
						if(retryValidation.outcome === "NO_DEFINITE_DEFECT_FOUND"){
							result = retry;
							validation = retryValidation;
							roundoffContactRecovered = true;
						}
					}
				}catch(retryError){
					// Preserve the original refusal if the retry cannot produce a verified result.
				}
			}

			var deferToAdmission = validation.reason === "DEGENERATE_DEFER_TO_118" ||
				validation.reason === "INVALID_INDEX_DEFER_TO_118" ||
				validation.reason === "REQUIRES_FINITE_FLOAT32" || validation.reason === "UNSUPPORTED_LAYOUT";
			if(validation.outcome !== "NO_DEFINITE_DEFECT_FOUND" && !deferToAdmission){
				var refusal = new Error(validation.outcome === "DEFINITE_INVALID" ?
					"BOOLEAN_RESULT_INVALID" : "BOOLEAN_RESULT_VALIDATION_FAILED");
				refusal.code = refusal.message;
				refusal.details = validation;
				if(config.inspectInput === true){
					// Was the first solid already wrong before the operation?
					validation.inputOutcome = self.BooleanOutputSafetyGate.inspect(cleanedA).outcome;
				}
				throw refusal;
			}
			postSuccess(id, result, {
				inputA: (cleanedA.triVerts.length / 3),
				inputB: (cleanedB.triVerts.length / 3),
				output: (result.triVerts.length / 3),
				boxUnionRecoveryMs: boxUnionRecoveryMs,
				resultValidation: validation,
				roundoffContactRecovered: roundoffContactRecovered
			});
		}).catch(function(error){
			postError(id, error);
		});
	};
})();
