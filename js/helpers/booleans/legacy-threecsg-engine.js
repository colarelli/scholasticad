/**
 * Legacy boolean backend powered by THREE.CSG (ThreeCSG.js).
 * Keeps current behavior but behind a unified backend interface.
 */
(function(global){
	"use strict";

	if(!global || !global.THREE || !global.THREE.BooleanGeometryUtils){
		return;
	}

	var THREE = global.THREE;
	var utils = THREE.BooleanGeometryUtils;

	function LegacyThreeCSGBackend(options){
		this.options = options || {};
	}

	function computeSignedVolume(geometry){
		var volume = 0;
		for(var i = 0; i < geometry.faces.length; i++){
			var face = geometry.faces[i];
			var a = geometry.vertices[face.a];
			var b = geometry.vertices[face.b];
			var c = geometry.vertices[face.c];
			if(!a || !b || !c){
				return NaN;
			}
			volume += (
				a.x * (b.y * c.z - b.z * c.y) -
				a.y * (b.x * c.z - b.z * c.x) +
				a.z * (b.x * c.y - b.y * c.x)
			) / 6;
		}
		return volume;
	}

	function validateResultGeometry(operation, geometry, resultCSG){
		var report = utils.buildTopologyReport(geometry);
		var signedVolume = computeSignedVolume(geometry);
		var invalidNormals = 0;
		for(var i = 0; i < geometry.faces.length; i++){
			var normal = geometry.faces[i].normal;
			if(!normal || !isFinite(normal.x) || !isFinite(normal.y) || !isFinite(normal.z)){
				invalidNormals++;
			}
		}
		var hasFaces = report.faceCount > 0;
		var invalidTopology =
			report.invalidVertices > 0 ||
			report.degenerateFaces > 0 ||
			report.boundaryEdges > 0 ||
			report.coordBoundaryEdges > 0 ||
			report.coordOver2Edges > 0 ||
			report.nonManifoldEdges > 0 ||
			invalidNormals > 0;
		var invalidVolume = hasFaces && (!isFinite(signedVolume) || signedVolume <= 1e-12);

		if(invalidTopology || invalidVolume){
			var error = new Error(
				"LEGACY_RESULT_INVALID: operation=" + operation +
				", boundaryEdges=" + report.boundaryEdges +
				", coordBoundaryEdges=" + report.coordBoundaryEdges +
				", coordOver2Edges=" + report.coordOver2Edges +
				", nonManifoldEdges=" + report.nonManifoldEdges +
				", invalidVertices=" + report.invalidVertices +
				", degenerateFaces=" + report.degenerateFaces +
				", invalidNormals=" + invalidNormals +
				", signedVolume=" + signedVolume
			);
			error.code = "LEGACY_RESULT_INVALID";
			error.details = {
				backend: "legacyThreeCSG",
				operation: operation,
				report: report,
				invalidNormals: invalidNormals,
				signedVolume: signedVolume,
				polygons: resultCSG && resultCSG.polygons ? resultCSG.polygons.length : null
			};
			throw error;
		}
	}

	LegacyThreeCSGBackend.prototype.run = function(operation, meshA, meshB, options){
		if(!THREE.CSG){
			return Promise.reject(new Error("LEGACY_CSG_NOT_AVAILABLE"));
		}

		var opts = options || {};
		var preparedA = utils.prepareMeshForBoolean(meshA, opts);
		var preparedB = utils.prepareMeshForBoolean(meshB, opts);

		if(!preparedA || !preparedB){
			return Promise.reject(new Error("BOOLEAN_PREPARE_FAILED"));
		}
		if(meshA && meshA.geometry && meshA.geometry._scholasticadBooleanTrace){
			preparedA.geometry._scholasticadBooleanTrace = meshA.geometry._scholasticadBooleanTrace;
		}
		if(meshB && meshB.geometry && meshB.geometry._scholasticadBooleanTrace){
			preparedB.geometry._scholasticadBooleanTrace = meshB.geometry._scholasticadBooleanTrace;
		}

		var runLegacyOperation = function(){
			var csgA = new THREE.CSG.fromMesh(preparedA);
			var csgB = new THREE.CSG.fromMesh(preparedB);
			var resultCSG = null;

			switch(operation){
				case "union":
					resultCSG = csgA.union(csgB);
					break;
				case "subtract":
					resultCSG = csgA.subtract(csgB);
					break;
				case "intersect":
					resultCSG = csgA.intersect(csgB);
					break;
				default:
					throw new Error("BOOLEAN_UNSUPPORTED_OPERATION: " + operation);
			}
			return resultCSG;
		};
		var resultCSG = null;
		if(opts.coplanarTraceObserver && THREE.CSG && typeof THREE.CSG.withTraceObserver === "function"){
			resultCSG = THREE.CSG.withTraceObserver(opts.coplanarTraceObserver, runLegacyOperation);
		}else{
			resultCSG = runLegacyOperation();
		}

		var resultGeometry = null;
		if(typeof THREE.CSG.toGeometry === "function"){
			resultGeometry = THREE.CSG.toGeometry(resultCSG);
		}else{
			var tmpMesh = THREE.CSG.toMesh(
				resultCSG,
				new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, side: THREE.FrontSide })
			);
			resultGeometry = tmpMesh.geometry;
		}

		resultGeometry = utils.ensureGeometry(resultGeometry);
		resultGeometry = utils.cleanupGeometry(resultGeometry, opts);
		validateResultGeometry(operation, resultGeometry, resultCSG);

		return Promise.resolve({
			geometry: resultGeometry,
			meta: {
				backend: "legacyThreeCSG",
				polygons: resultCSG && resultCSG.polygons ? resultCSG.polygons.length : null
			}
		});
	};

	THREE.BooleanBackends = THREE.BooleanBackends || {};
	THREE.BooleanBackends.legacyThreeCSG = function(options){
		return new LegacyThreeCSGBackend(options);
	};
})(window);
