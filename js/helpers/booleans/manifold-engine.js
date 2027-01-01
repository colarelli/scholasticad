/**
 * Manifold backend (POC) executed in a dedicated WebWorker.
 * Requires manifold runtime files in:
 * - lib/manifold/manifold.js
 * - lib/manifold/manifold.wasm
 */
(function(global){
	"use strict";

	if(!global || !global.THREE || !global.THREE.BooleanGeometryUtils){
		return;
	}

	var THREE = global.THREE;
	var utils = THREE.BooleanGeometryUtils;
	// The worker takes the version of this file: without it the browser would keep an old copy after a release.
	var currentScript = global.document && global.document.currentScript;
	var assetVersion = currentScript && currentScript.src ? new URL(currentScript.src).search : global.location ? global.location.search : "";

	function ManifoldBackend(options){
		this.options = options || {};
		this.workerUrl = this.options.workerUrl || "js/workers/manifold-boolean-worker.js";
		// Paths resolved in worker context (js/workers/...)
		this.manifoldScriptUrl = this.options.manifoldScriptUrl || "../../lib/manifold/manifold.js";
		this.manifoldWasmUrl = this.options.manifoldWasmUrl || "../../lib/manifold/manifold.wasm";
		this.requestTimeoutMs = typeof this.options.requestTimeoutMs === "number" ? this.options.requestTimeoutMs : 20000;

		this.worker = null;
		this._requestId = 1;
		this._pending = {};
	}

	function isFiniteNumber(value){
		return typeof value === "number" && isFinite(value);
	}

	function toNumber(value, fallback){
		var n = parseFloat(value);
		return isFiniteNumber(n) ? n : fallback;
	}

	function clonePayload(payload){
		return {
			positions: new Float32Array(payload.positions),
			triVerts: new Uint32Array(payload.triVerts)
		};
	}

	function applyPayloadNudge(payload, nudge){
		if(!payload || !payload.positions || !nudge){
			return;
		}
		var nx = isFiniteNumber(nudge.x) ? nudge.x : 0;
		var ny = isFiniteNumber(nudge.y) ? nudge.y : 0;
		var nz = isFiniteNumber(nudge.z) ? nudge.z : 0;
		if(nx === 0 && ny === 0 && nz === 0){
			return;
		}
		for(var i = 0; i < payload.positions.length; i += 3){
			payload.positions[i + 0] += nx;
			payload.positions[i + 1] += ny;
			payload.positions[i + 2] += nz;
		}
	}

	function getMeshWeldProfile(mesh){
		if(mesh && typeof RulerDirect !== 'undefined' && RulerDirect.isDirect(mesh.geometry))return null;
		if(!mesh || !mesh.geometry){
			return null;
		}
		var geometry = mesh.geometry;
		if(geometry.type !== "SimpleRulerGeometry" && geometry.type !== "SimpleSetSquareGeometry"){
			return null;
		}
		var params = geometry.parameters || {};
		var hasNegativeMarks = !!params.negativeMarks;
		var hasNumbers = !!params.showNumbers;
		var hasChamfer = !!params.enableChamfer;
		var hasRoundCorners = toNumber(params.roundCorners, 0) > 0;

		// Profili conservativi per evitare che il weld nel worker collassi
		// dettagli fini (numeri/scanalature) e trasformi input validi in "Not manifold".
		if(hasNumbers && !hasNegativeMarks){
			return { weldTolerance: 1e-7, degenerateEpsilon: 1e-12 };
		}
		if(hasChamfer && hasRoundCorners && !hasNegativeMarks){
			return { weldTolerance: 1e-3, degenerateEpsilon: 0 };
		}
		if(hasChamfer || hasNegativeMarks){
			return { weldTolerance: 2e-6, degenerateEpsilon: 1e-11 };
		}
		return { weldTolerance: 1e-6, degenerateEpsilon: 1e-10 };
	}

	function isLogoLikeMesh(mesh){
		return !!(mesh && mesh.geometry && mesh.geometry.type === "ScholafabraLogoGeometry");
	}

	function buildEdgeStats(geometry){
		var stats = { boundaryEdges: 0, nonManifoldEdges: 0 };
		if(!geometry || !geometry.faces){
			return stats;
		}
		var edgeUsage = {};
		for(var i = 0; i < geometry.faces.length; i++){
			var face = geometry.faces[i];
			if(!face){
				continue;
			}
			var e1 = face.a < face.b ? face.a + "_" + face.b : face.b + "_" + face.a;
			var e2 = face.b < face.c ? face.b + "_" + face.c : face.c + "_" + face.b;
			var e3 = face.c < face.a ? face.c + "_" + face.a : face.a + "_" + face.c;
			edgeUsage[e1] = (edgeUsage[e1] || 0) + 1;
			edgeUsage[e2] = (edgeUsage[e2] || 0) + 1;
			edgeUsage[e3] = (edgeUsage[e3] || 0) + 1;
		}
		for(var key in edgeUsage){
			if(!edgeUsage.hasOwnProperty(key)){
				continue;
			}
			var usage = edgeUsage[key];
			if(usage === 1){
				stats.boundaryEdges++;
			}else if(usage > 2){
				stats.nonManifoldEdges++;
			}
		}
		return stats;
	}

	function canAttemptWorkerRepair(prepared, mesh){
		if(mesh && typeof RulerDirect !== 'undefined' && RulerDirect.isDirect(mesh.geometry))return false;
		if(!prepared || !prepared.report){
			return false;
		}
		var r = prepared.report;
		if(r.invalidVertices > 0 || r.degenerateFaces > 0){
			return false;
		}
		var isLogoMesh = !!(mesh && mesh.geometry && mesh.geometry.type === "ScholafabraLogoGeometry");
		var isFineBooledMesh = !!(
			mesh &&
			mesh.geometry &&
			mesh.geometry.type === "BooledGeometry" &&
			mesh.geometry.__preserveThinChamferStrip === true
		);
		var maxBoundaryForRepair = isLogoMesh ? 8192 : 256;
		var maxNonManifoldForRepair = isLogoMesh ? 16 : 0;
		var maxCoordOver2ForRepair = isLogoMesh ? 256 : 32;
		var maxCoordBoundaryForRepair = isLogoMesh ? 8192 : 512;
		if(isFineBooledMesh){
			// Dopo una prima booleana su geometrie complesse puo' restare
			// una piccola quota di edge sporchi: proviamo worker-repair.
			maxBoundaryForRepair = 4096;
			maxNonManifoldForRepair = 16;
			maxCoordOver2ForRepair = 128;
			maxCoordBoundaryForRepair = 4096;
		}
		if((r.nonManifoldEdges || 0) > maxNonManifoldForRepair){
			return false;
		}
		if((r.coordOver2Edges || 0) > maxCoordOver2ForRepair){
			return false;
		}
		if((r.coordBoundaryEdges || 0) > maxCoordBoundaryForRepair){
			return false;
		}
		// Consentiamo tentativo worker per boundary limitati:
		// molti casi RulerGeometry hanno piccole aperture numeriche recuperabili dal weld worker-side.
		var hasRecoverableIssues =
			(r.boundaryEdges > 0 && r.boundaryEdges <= maxBoundaryForRepair) ||
			((r.nonManifoldEdges || 0) > 0) ||
			((r.coordOver2Edges || 0) > 0) ||
			((r.coordBoundaryEdges || 0) > 0);
		return hasRecoverableIssues;
	}

	ManifoldBackend.prototype._ensureWorker = function(){
		if(this.worker){
			return;
		}
		if(typeof Worker === "undefined"){
			throw new Error("MANIFOLD_WORKER_NOT_SUPPORTED");
		}

		var self = this;
		this.worker = new Worker(this.workerUrl + assetVersion);
		this.worker.onmessage = function(event){
			var payload = event && event.data ? event.data : {};
			var pending = self._pending[payload.id];
			if(!pending){
				return;
			}
			// Progress is observational and never settles a Boolean request.
			if(payload.type === "progress"){ pending.phase = payload.phase; return; }
			delete self._pending[payload.id];

			if(payload.ok){
				pending.resolve(payload);
			}else{
				var err = new Error(payload.error || "MANIFOLD_WORKER_ERROR");
				err.code = payload.code || "MANIFOLD_WORKER_ERROR";
				err.details = payload.details;
				pending.reject(err);
			}
		};
		this.worker.onerror = function(event){
			var message = event && event.message ? event.message : "MANIFOLD_WORKER_CRASH";
			var validationFailed = false;
			Object.keys(self._pending).forEach(function(key){
				var failure = new Error(message);
				if(self._pending[key].phase === "result-validation"){
					validationFailed = true;
					failure.code = "BOOLEAN_RESULT_VALIDATION_FAILED";
					failure.message = failure.code;
					failure.details = {phase: "result-validation", cause: message};
				}
				self._pending[key].reject(failure);
				delete self._pending[key];
			});
			// A crashed Worker cannot service the next request.
			if(validationFailed){ self.abort(); }
		};
	};

	ManifoldBackend.prototype._postRequest = function(message, transferList){
		this._ensureWorker();
		var self = this;
		return new Promise(function(resolve, reject){
			var requestId = self._requestId++;
			var timeout = setTimeout(function(){
				if(self._pending[requestId]){
					var validating = self._pending[requestId].phase === "result-validation";
					delete self._pending[requestId];
					var failure = new Error("MANIFOLD_WORKER_TIMEOUT");
					if(validating){ failure.code = "BOOLEAN_RESULT_VALIDATION_FAILED"; }
					reject(failure);
					if(validating){ self.abort(); }
				}
			}, self.requestTimeoutMs);

			self._pending[requestId] = {
				resolve: function(payload){
					clearTimeout(timeout);
					resolve(payload);
				},
				reject: function(err){
					clearTimeout(timeout);
					reject(err);
				}
			};

			message.id = requestId;
			if(transferList && transferList.length > 0){
				self.worker.postMessage(message, transferList);
			}else{
				self.worker.postMessage(message);
			}
		});
	};

	// For Hi-Storia: the pieces of a plan in one hole, and what they leave of the base. See workers/wiring.js.
	ManifoldBackend.prototype.joinWiring = function(plan){
		return this._postRequest(Object.assign({
			type: "wiring",
			config: {manifoldScriptUrl: this.manifoldScriptUrl, manifoldWasmUrl: this.manifoldWasmUrl}
		}, plan));
	};

	ManifoldBackend.prototype.abort = function(){
		var pendingKeys = Object.keys(this._pending || {});
		for(var i = 0; i < pendingKeys.length; i++){
			var key = pendingKeys[i];
			var pending = this._pending[key];
			if(pending && typeof pending.reject === "function"){
				var abortErr = new Error("MANIFOLD_ABORTED");
				abortErr.code = "MANIFOLD_ABORTED";
				pending.reject(abortErr);
			}
			delete this._pending[key];
		}
		if(this.worker){
			try{
				this.worker.terminate();
			}catch(workerTerminateError){
				// noop
			}
			this.worker = null;
		}
	};

	// Null for a mesh that is not a text. Blockly works on copies, which lose the type, and marks them.
	function textPayload(mesh, options){
		if(!mesh || !mesh.geometry || (mesh.geometry.type !== "TextGeometry" && mesh.isText !== true)){
			return null;
		}
		var prepared = utils.prepareWorkerPayloadForBoolean(mesh, Object.assign({}, options, {
			skipWeld: true, skipDegenerateRemoval: true, degenerateEpsilon: 0, autoRepair: false
		}));
		return prepared ? prepared.payload : null;
	}

	function redrawnInput(payload){
		var geometry = utils.workerPayloadToGeometry(payload, {skipWeld: true, skipDegenerateRemoval: true});
		var report = utils.buildTopologyReport(geometry);
		// The kernel itself made this closed solid, where two strokes can still touch in a point.
		report.validForManifold = true;
		return {ok: true, payload: payload, geometry: geometry, report: report, repaired: true, error: null};
	}

	// Letters made of overlapping strokes give a solid that crosses itself, and the exact check refuses
	// what comes out of it: they enter drawn again. The other texts enter as they are, and are drawn again
	// only when the operation fails, because small triangles can get lost while they are prepared.
	ManifoldBackend.prototype.run = function(operation, meshA, meshB, options){
		var opts = options || {};
		var texts = [textPayload(meshA, opts), textPayload(meshB, opts)];
		if(!texts[0] && !texts[1]){
			return this._run(operation, meshA, meshB, opts, [null, null]);
		}
		var self = this;
		return this._postRequest({
			type: "redraw-texts",
			config: {manifoldScriptUrl: this.manifoldScriptUrl, manifoldWasmUrl: this.manifoldWasmUrl},
			texts: texts
		}).then(function(response){
			return response.texts;
		}, function(error){
			if(error && error.code === "MANIFOLD_ABORTED"){ throw error; }
			console.warn("[BooleanPrep] text not redrawn", error);
			// A crashed worker would leave the operation itself without an answer.
			self.abort();
			return [null, null];
		}).then(function(redrawn){
			var needed = redrawn.map(function(text){ return text && text.needed ? text : null; });
			return self._run(operation, meshA, meshB, opts, needed).catch(function(error){
				var allNeeded = redrawn.every(function(text, index){ return text === needed[index]; });
				if(allNeeded || (error && error.code === "MANIFOLD_ABORTED")){ throw error; }
				return self._run(operation, meshA, meshB, opts, redrawn).catch(function(retryError){
					throw retryError && retryError.code === "MANIFOLD_ABORTED" ? retryError : error;
				});
			});
		});
	};

	ManifoldBackend.prototype._run = function(operation, meshA, meshB, opts, redrawnTexts){
		var meshAType = meshA && meshA.geometry ? meshA.geometry.type : null;
		var meshBType = meshB && meshB.geometry ? meshB.geometry.type : null;

		var preparedA = redrawnTexts[0] ? redrawnInput(redrawnTexts[0]) : utils.prepareWorkerPayloadForBoolean ? utils.prepareWorkerPayloadForBoolean(meshA, opts) : null;
		var preparedB = redrawnTexts[1] ? redrawnInput(redrawnTexts[1]) : utils.prepareWorkerPayloadForBoolean ? utils.prepareWorkerPayloadForBoolean(meshB, opts) : null;
		var payloadA = preparedA && preparedA.payload ? preparedA.payload : utils.geometryToWorkerPayload(meshA, opts);
		var payloadB = preparedB && preparedB.payload ? preparedB.payload : utils.geometryToWorkerPayload(meshB, opts);

		var allowWorkerRepairA = preparedA && !preparedA.ok && canAttemptWorkerRepair(preparedA, meshA);
		var allowWorkerRepairB = preparedB && !preparedB.ok && canAttemptWorkerRepair(preparedB, meshB);

		if(preparedA && !preparedA.ok && !allowWorkerRepairA){
			var errA = new Error(preparedA.error || "BOOLEAN_INPUT_NON_MANIFOLD");
			errA.code = preparedA.error || "BOOLEAN_INPUT_NON_MANIFOLD";
			errA.details = {
				mesh: "a",
				meshName: meshA && meshA.name ? meshA.name : null,
				meshType: meshA && meshA.geometry ? meshA.geometry.type : null,
				report: preparedA.report
			};
			return Promise.reject(errA);
		}
		if(preparedB && !preparedB.ok && !allowWorkerRepairB){
			var errB = new Error(preparedB.error || "BOOLEAN_INPUT_NON_MANIFOLD");
			errB.code = preparedB.error || "BOOLEAN_INPUT_NON_MANIFOLD";
			errB.details = {
				mesh: "b",
				meshName: meshB && meshB.name ? meshB.name : null,
				meshType: meshB && meshB.geometry ? meshB.geometry.type : null,
				report: preparedB.report
			};
			return Promise.reject(errB);
		}
		if(!payloadA || !payloadB){
			var err = new Error("MANIFOLD_SERIALIZE_FAILED");
			err.code = "MANIFOLD_SERIALIZE_FAILED";
			return Promise.reject(err);
		}

		var cadCutter = THREE.ScholafabraLogoGeometry?.isCAD?.(meshB && meshB.geometry);
		if (!cadCutter && global.BooleanDesignTolerance && preparedA && preparedA.ok && preparedB && preparedB.ok) {
			var designOpening = global.BooleanDesignTolerance.prepare(operation, payloadA, payloadB);
			payloadB = designOpening.payload;
		}

		var profileA = getMeshWeldProfile(meshA);
		var profileB = getMeshWeldProfile(meshB);
		var resolvedWeldTolerance = isFiniteNumber(opts.weldTolerance) ? opts.weldTolerance : 1e-5;
		var resolvedDegenerateEpsilon = isFiniteNumber(opts.degenerateEpsilon) ? opts.degenerateEpsilon : 1e-8;
		if(!isFiniteNumber(opts.weldTolerance)){
			if(profileA && isFiniteNumber(profileA.weldTolerance)){
				resolvedWeldTolerance = Math.min(resolvedWeldTolerance, profileA.weldTolerance);
			}
			if(profileB && isFiniteNumber(profileB.weldTolerance)){
				resolvedWeldTolerance = Math.min(resolvedWeldTolerance, profileB.weldTolerance);
			}
		}
		if(!isFiniteNumber(opts.degenerateEpsilon)){
			if(profileA && isFiniteNumber(profileA.degenerateEpsilon)){
				resolvedDegenerateEpsilon = Math.min(resolvedDegenerateEpsilon, profileA.degenerateEpsilon);
			}
			if(profileB && isFiniteNumber(profileB.degenerateEpsilon)){
				resolvedDegenerateEpsilon = Math.min(resolvedDegenerateEpsilon, profileB.degenerateEpsilon);
			}
		}

		var self = this;
		var attemptedWeldTolerances = [];
		var attemptedDegenerateEps = [];
		var attemptedSkipSanitize = [];
		var attemptedLogoNudges = [];
		var boundaryA = preparedA && preparedA.report ? preparedA.report.boundaryEdges : 0;
		var boundaryB = preparedB && preparedB.report ? preparedB.report.boundaryEdges : 0;
		var maxBoundary = Math.max(boundaryA || 0, boundaryB || 0);
		var preparedInputsAreValid =
			!!(preparedA && preparedA.ok && preparedA.report && preparedA.report.validForManifold) &&
			!!(preparedB && preparedB.ok && preparedB.report && preparedB.report.validForManifold);

		var isRulerLikeInput = !!(profileA || profileB);
		var retryWelds = [];
		if(allowWorkerRepairA || allowWorkerRepairB){
			if(maxBoundary > 64){
				retryWelds = [1e-3, 2e-3, 5e-3, 1e-2, 2e-2];
			}else{
				retryWelds = [5e-4, 1e-3, 2e-3, 5e-3, 1e-2];
			}
		}else if(preparedInputsAreValid && isRulerLikeInput){
			// Alcuni input Ruler/SetSquare risultano validi al report locale,
			// ma il kernel manifold li rifiuta con "Not manifold" per tolleranza.
			// Applichiamo retry progressivo con weld crescente prima del fallback legacy.
			retryWelds = [2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3];
		}
		retryWelds = retryWelds.filter(function(v){ return v > resolvedWeldTolerance; });
		retryWelds = retryWelds.filter(function(v, idx, arr){ return idx === 0 || v !== arr[idx - 1]; });

		var isSetSquareLogoPair =
			(meshAType === "SimpleSetSquareGeometry" && meshBType === "ScholafabraLogoGeometry") ||
			(meshAType === "ScholafabraLogoGeometry" && meshBType === "SimpleSetSquareGeometry");
		var logoNudgeTarget = null;
		if(meshAType === "ScholafabraLogoGeometry"){
			logoNudgeTarget = "a";
		}else if(meshBType === "ScholafabraLogoGeometry"){
			logoNudgeTarget = "b";
		}
		var logoMesh = logoNudgeTarget === "a" ? meshA : meshB;
		var cadLogo = THREE.ScholafabraLogoGeometry?.isCAD?.(logoMesh && logoMesh.geometry);
		var enableLogoNudgeRetry =
			!cadLogo &&
			isSetSquareLogoPair &&
			operation === "subtract" &&
			logoNudgeTarget !== null;
		var logoNudges = enableLogoNudgeRetry ? [
			{x: 0, y: 0, z: 0},
			{x: 1e-4, y: 0, z: 0},
			{x: -1e-4, y: 0, z: 0},
			{x: 0, y: 1e-4, z: 0},
			{x: 0, y: -1e-4, z: 0},
			{x: 0, y: 0, z: 1e-4},
			{x: 0, y: 0, z: -1e-4}
		] : [{x: 0, y: 0, z: 0}];

		function postRunWithConfig(weldTolerance, degenerateEpsilon, skipSanitize, logoNudge){
			attemptedWeldTolerances.push(weldTolerance);
			attemptedDegenerateEps.push(degenerateEpsilon);
			attemptedSkipSanitize.push(!!skipSanitize);
			var nudge = logoNudge || {x: 0, y: 0, z: 0};
			attemptedLogoNudges.push({
				x: nudge.x || 0,
				y: nudge.y || 0,
				z: nudge.z || 0
			});
			var clonedA = clonePayload(payloadA);
			var clonedB = clonePayload(payloadB);
			if(logoNudgeTarget === "a"){
				applyPayloadNudge(clonedA, nudge);
			}else if(logoNudgeTarget === "b"){
				applyPayloadNudge(clonedB, nudge);
			}
			var request = {
				type: "run",
				operation: operation,
				config: {
					manifoldScriptUrl: self.manifoldScriptUrl,
					manifoldWasmUrl: self.manifoldWasmUrl,
					weldTolerance: weldTolerance,
					degenerateEpsilon: degenerateEpsilon,
					skipSanitize: !!skipSanitize,
					inspectInput: opts.inspectInput === true,
					logoNudge: nudge
				},
				a: clonedA,
				b: clonedB
			};
			var transfer = [
				clonedA.positions.buffer,
				clonedA.triVerts.buffer,
				clonedB.positions.buffer,
				clonedB.triVerts.buffer
			];
			return self._postRequest(request, transfer);
		}

		var attemptQueue = [];
		if(preparedInputsAreValid){
			attemptQueue.push({ weldTolerance: resolvedWeldTolerance, degenerateEpsilon: resolvedDegenerateEpsilon, skipSanitize: true });
		}
		attemptQueue.push({ weldTolerance: resolvedWeldTolerance, degenerateEpsilon: resolvedDegenerateEpsilon, skipSanitize: false });
		for(var rq = 0; rq < retryWelds.length; rq++){
			attemptQueue.push({ weldTolerance: retryWelds[rq], degenerateEpsilon: resolvedDegenerateEpsilon, skipSanitize: false });
		}

		function shouldRetryWorkerError(error){
			if(error && (error.code === "BOOLEAN_RESULT_INVALID" || error.code === "BOOLEAN_RESULT_VALIDATION_FAILED")){
				return false;
			}
			if(!(allowWorkerRepairA || allowWorkerRepairB || (preparedInputsAreValid && isRulerLikeInput))){
				return false;
			}
			if(!error || !error.message){
				return false;
			}
			var msg = String(error.message).toLowerCase();
			return msg.indexOf("not manifold") !== -1 || msg.indexOf("topology") !== -1;
		}

		function runSequence(index, lastError){
			var logoNudge = arguments.length > 2 ? arguments[2] : {x: 0, y: 0, z: 0};
			if(index >= attemptQueue.length){
				return Promise.reject(lastError || new Error("MANIFOLD_OPERATION_FAILED"));
			}
			var attempt = attemptQueue[index];
			return postRunWithConfig(attempt.weldTolerance, attempt.degenerateEpsilon, attempt.skipSanitize, logoNudge).catch(function(err){
				if(shouldRetryWorkerError(err) && (index + 1 < attemptQueue.length)){
					return runSequence(index + 1, err, logoNudge);
				}
				throw err;
			});
		}

		function runWithLogoNudges(nudgeIndex, lastError){
			if(nudgeIndex >= logoNudges.length){
				return Promise.reject(lastError || new Error("MANIFOLD_OPERATION_FAILED"));
			}
			var currentNudge = logoNudges[nudgeIndex];
			return runSequence(0, null, currentNudge).catch(function(err){
				if(shouldRetryWorkerError(err) && (nudgeIndex + 1 < logoNudges.length)){
					return runWithLogoNudges(nudgeIndex + 1, err);
				}
				throw err;
			});
		}

		var tangentRecovery = null;
		var boxUnionRecoveryAttempted = false;
		function recoverBoxResponse(reason){
			if(boxUnionRecoveryAttempted){ throw invalidBoundary(reason); }
			boxUnionRecoveryAttempted = true;
			var a = clonePayload(payloadA), b = clonePayload(payloadB);
			return self._postRequest({
				type: "run", operation: operation,
				config: {manifoldScriptUrl: self.manifoldScriptUrl, manifoldWasmUrl: self.manifoldWasmUrl,
					skipSanitize: true, boxUnionRecovery: true},
				a: a, b: b
			}, [a.positions.buffer, a.triVerts.buffer, b.positions.buffer, b.triVerts.buffer]).then(adaptResponse);
		}
		function invalidBoundary(reason){
			var error = new Error("BOOLEAN_RESULT_INVALID");
			error.code = "BOOLEAN_RESULT_INVALID";
			error.details = {category: reason, phase: "adapter-result", backend: "manifold"};
			return error;
		}
		function adaptResponse(response){
			if(global.BooleanDesignTolerance && global.BooleanDesignTolerance.isBoxUnionContact(operation, payloadA, payloadB)){
				throw invalidBoundary("contact-only-union");
			}
			if(global.BooleanDesignTolerance && global.BooleanDesignTolerance.hasSlopingBoxUnionFace(operation, payloadA, payloadB, response.result)){
				return recoverBoxResponse("box-union-material-boundary");
			}
			var rawGeometry = utils.workerPayloadToGeometry(response.result, {
				skipWeld: true, skipDegenerateRemoval: true, degenerateEpsilon: 0
			});
			var preservedRawTopology = !!(rawGeometry && utils.inspectBoundaryIncidence(rawGeometry).ok);
			if(!preservedRawTopology && operation === "union" && global.BooleanDesignTolerance &&
				global.BooleanDesignTolerance.isAxisAlignedBox(payloadA) && global.BooleanDesignTolerance.isAxisAlignedBox(payloadB)){
				if(rawGeometry){ rawGeometry.dispose(); }
				return recoverBoxResponse("edge-or-vertex-incidence");
			}
			var outputCleanupOptions = {};
			for(var outKey in opts){
				if(opts.hasOwnProperty(outKey)){
					outputCleanupOptions[outKey] = opts[outKey];
				}
			}
			if(isLogoLikeMesh(meshA) || isLogoLikeMesh(meshB)){
				// Sul risultato booleano del logo evitiamo weld/cleanup aggressivi:
				// possono riaprire micro-seam su triangoli molto piccoli.
				outputCleanupOptions.skipWeld = true;
				outputCleanupOptions.skipDegenerateRemoval = true;
				outputCleanupOptions.degenerateEpsilon = 0;
			}
			var geometry = preservedRawTopology ? rawGeometry : utils.workerPayloadToGeometry(response.result, outputCleanupOptions);
			if(!preservedRawTopology && rawGeometry){ rawGeometry.dispose(); }
			if(!geometry){
				throw new Error("MANIFOLD_DESERIALIZE_FAILED");
			}
			var topoBeforeSplit = buildEdgeStats(geometry);
			var canSplitNonManifold =
				typeof utils.splitNonManifoldEdgesByComponent === "function" &&
				topoBeforeSplit.nonManifoldEdges > 0 &&
				topoBeforeSplit.nonManifoldEdges <= 64;
			if(canSplitNonManifold){
				var splitCount = utils.splitNonManifoldEdgesByComponent(geometry, {
					splitOffset: 3e-4,
					maxEdges: 32,
					forceSingleComponentSplit: true,
					closeGeneratedBoundaries: true
				});
				if(splitCount > 0){
					geometry = utils.cleanupGeometry(geometry, {
						skipWeld: true,
						skipDegenerateRemoval: true,
						degenerateEpsilon: 0
					});
					var topoAfterSplit = buildEdgeStats(geometry);
					console.warn("[BooleanPrep] bool non-manifold split", {
						meshAType: meshA && meshA.geometry ? meshA.geometry.type : null,
						meshBType: meshB && meshB.geometry ? meshB.geometry.type : null,
						isLogoCase: (isLogoLikeMesh(meshA) || isLogoLikeMesh(meshB)),
						beforeNonManifold: topoBeforeSplit.nonManifoldEdges,
						afterNonManifold: topoAfterSplit.nonManifoldEdges,
						splitComponents: splitCount
					});
				}
			}
			var incidence = utils.inspectBoundaryIncidence(geometry);
			if(!incidence.ok){
				var recovery = !cadCutter && !tangentRecovery && global.BooleanDesignTolerance &&
					global.BooleanDesignTolerance.prepareTangentOpening(operation, payloadA, payloadB);
				geometry.dispose();
				if(recovery){
					tangentRecovery = recovery;
					payloadB = recovery.payload;
					return runWithLogoNudges(0, null).then(adaptResponse);
				}
				throw invalidBoundary(incidence.reason);
			}
			return {
				geometry: geometry,
				meta: {
					backend: "manifold",
					preservedRawTopology: preservedRawTopology,
					boxUnionRecovery: boxUnionRecoveryAttempted,
					tangentRecovery: tangentRecovery ? {changes: tangentRecovery.changes, maxDisplacement: tangentRecovery.maxDisplacement, tolerance: tangentRecovery.tolerance} : null,
					stats: response.stats || null,
					inputA: preparedA && preparedA.report ? preparedA.report : null,
					inputB: preparedB && preparedB.report ? preparedB.report : null,
					redrawnTexts: redrawnTexts.filter(Boolean).length,
					repairedInputs: !!((preparedA && preparedA.repaired) || (preparedB && preparedB.repaired)),
					workerRepairAttempted: !!(allowWorkerRepairA || allowWorkerRepairB || (preparedInputsAreValid && isRulerLikeInput)), 
					weldAttempts: attemptedWeldTolerances.slice(0),
					skipSanitizeAttempts: attemptedSkipSanitize.slice(0),
					logoNudgeAttempts: attemptedLogoNudges.slice(0)
				}
			};
		}
		return runWithLogoNudges(0, null).then(adaptResponse).catch(function(error){
			if(error && !error.details){
				error.details = {
					inputA: preparedA && preparedA.report ? preparedA.report : null,
					inputB: preparedB && preparedB.report ? preparedB.report : null,
					weldTolerance: resolvedWeldTolerance,
					degenerateEpsilon: resolvedDegenerateEpsilon,
					weldAttempts: attemptedWeldTolerances.slice(0),
					degenerateAttempts: attemptedDegenerateEps.slice(0),
					skipSanitizeAttempts: attemptedSkipSanitize.slice(0),
					logoNudgeAttempts: attemptedLogoNudges.slice(0)
				};
			}
			throw error;
		});
	};

	THREE.BooleanBackends = THREE.BooleanBackends || {};
	THREE.BooleanBackends.manifold = function(options){
		return new ManifoldBackend(options);
	};
})(window);
