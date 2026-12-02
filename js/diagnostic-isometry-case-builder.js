(function(root, factory){
	"use strict";
	var api = factory();
	if(typeof module === "object" && module.exports){ module.exports = api; }
	if(root){ root.ScholastiCADIsometryCase = api; }
})(typeof window !== "undefined" ? window : null, function(){
	"use strict";
	var RESULTS = ["success", "failure", "cancelled"], KINDS = ["rotation", "translation", "reflection", "unknown"], AXES = ["x", "y", "z", "unknown"], MODES = ["merged", "separate", "unknown"], REASONS = ["build", "geometry", "exception", "unknown"];
	var GEOMETRY_KINDS = ["primitive", "booled", "imported", "generic", "unknown"], SIGNS = ["positive", "negative", "zero", "invalid"];
	var EVENT_TYPES = ["app_ready", "new_project", "project_load", "project_save", "import", "export", "undo", "redo", "javascript_error", "domain_operation"];
	var PRIMITIVES = {
		BoxGeometry: { kind: "box", fields: ["width", "height", "depth", "widthSegments", "heightSegments", "depthSegments"] },
		SphereGeometry: { kind: "sphere", fields: ["radius", "widthSegments", "heightSegments", "phiStart", "phiLength", "thetaStart", "thetaLength"] },
		CylinderGeometry: { kind: "cylinder", fields: ["radiusTop", "radiusBottom", "height", "radialSegments", "heightSegments", "openEnded", "thetaStart", "thetaLength"] },
		ConeGeometry: { kind: "cone", fields: ["radius", "height", "radialSegments", "heightSegments", "openEnded", "thetaStart", "thetaLength"] },
		TorusGeometry: { kind: "torus", fields: ["radius", "tube", "radialSegments", "tubularSegments", "arc"] },
		PlaneGeometry: { kind: "plane", fields: ["width", "height", "widthSegments", "heightSegments"] },
		CircleGeometry: { kind: "circle", fields: ["radius", "segments", "thetaStart", "thetaLength"] },
		RingGeometry: { kind: "ring", fields: ["innerRadius", "outerRadius", "thetaSegments", "phiSegments", "thetaStart", "thetaLength"] }
	};
	function object(value){ return value && typeof value === "object" && !Array.isArray(value) ? value : {}; }
	function array(value){ return Array.isArray(value) ? value : []; }
	function enumValue(value, values, fallback){ return typeof value === "string" && values.indexOf(value) >= 0 ? value : fallback; }
	function integer(value, fallback){ return typeof value === "number" && isFinite(value) && value >= 0 ? Math.round(value) : fallback; }
	function rounded(value){ return typeof value === "number" && isFinite(value) ? Math.round(value * 1000) / 1000 : undefined; }
	function id(value){ return /^ISOCASE-[A-Z2-9]{6}$/.test(String(value || "")) ? String(value) : "ISOCASE-UNKNOWN"; }
	function copySize(value){ value = object(value); var out = {}, fields = ["x", "y", "z"]; fields.forEach(function(field){ var n = rounded(value[field]); if(typeof n === "number" && n >= 0){ out[field] = n; } }); return Object.keys(out).length === 3 ? out : undefined; }
	function generatorParameter(value){
		value = object(value); var out = {};
		["index", "angle", "step"].forEach(function(field){ var n = rounded(value[field]); if(typeof n === "number"){ out[field] = n; } });
		if(["positive", "negative", "both", "unknown"].indexOf(value.direction) >= 0){ out.direction = value.direction; }
		if(["positive", "negative", "unknown"].indexOf(value.side) >= 0){ out.side = value.side; }
		if(AXES.indexOf(value.axis) >= 0){ out.axis = value.axis; }
		return out;
	}
	function piece(value){
		value = object(value); var out = {};
		if(/^(source|generated)-\d{2}$/.test(String(value.pieceRef || ""))){ out.pieceRef = value.pieceRef; }
		if(/^source-\d{2}$/.test(String(value.sourcePieceRef || ""))){ out.sourcePieceRef = value.sourcePieceRef; }
		var generatorIndex = integer(value.generatorIndex); if(typeof generatorIndex === "number"){ out.generatorIndex = generatorIndex; }
		out.geometryKind = enumValue(value.geometryKind, GEOMETRY_KINDS, "unknown");
		out.sourceGeometryKind = enumValue(value.sourceGeometryKind, GEOMETRY_KINDS, "unknown");
		["vertexCount", "triangleCount"].forEach(function(field){ var n = integer(value[field]); if(typeof n === "number"){ out[field] = n; } });
		var size = copySize(value.geometryBoundingBoxSize); if(size){ out.geometryBoundingBoxSize = size; }
		["emptyGeometry", "containsNonFiniteValues", "hole"].forEach(function(field){ if(typeof value[field] === "boolean"){ out[field] = value[field]; } });
		out.transformDeterminantSign = enumValue(value.transformDeterminantSign, SIGNS, "invalid");
		if(value.generatorParameter && out.pieceRef && out.pieceRef.indexOf("generated-") === 0){ out.generatorParameter = generatorParameter(value.generatorParameter); }
		return out;
	}
	function localRef(value, patterns){ var text = String(value || ""); return patterns.some(function(pattern){ return pattern.test(text); }) ? text : undefined; }
	function mergeStep(value){
		value = object(value); var out = {}, stepIndex = integer(value.stepIndex);
		if(typeof stepIndex !== "number" || stepIndex < 1){ return null; }
		out.stepIndex = stepIndex;
		out.leftPieceRefs = array(value.leftPieceRefs).map(function(ref){ return localRef(ref, [/^generated-\d{2}$/, /^merge-result-\d{2}$/]); }).filter(Boolean).slice(0, 2);
		var right = localRef(value.rightPieceRef, [/^generated-\d{2}$/]); if(right){ out.rightPieceRef = right; }
		var resultRef = localRef(value.resultPieceRef, [/^merge-result-\d{2}$/]); if(resultRef){ out.resultPieceRef = resultRef; }
		out.result = enumValue(value.result, ["success", "failure"], "failure");
		out.durationMs = integer(value.durationMs, 0);
		out.reasonCode = enumValue(value.reasonCode, REASONS, "unknown");
		return out;
	}
	function recentEvent(value){
		value = object(value); if(EVENT_TYPES.indexOf(value.type) < 0){ return null; }
		var elapsed = integer(value.elapsedMs); if(typeof elapsed !== "number"){ return null; }
		var out = { type: value.type, elapsedMs: elapsed };
		["result", "operation", "sourceArea", "objectCountRange", "sizeRange", "format", "reasonCode", "operationKind", "inputCountRange", "generatedMemberCountRange", "outputObjectCountRange", "axis", "isometryKind", "requestedOutputMode", "actualOutputMode", "fallbackReasonCode"].forEach(function(field){ if(typeof value[field] === "string" && value[field].length <= 64){ out[field] = value[field]; } });
		var duration = integer(value.durationMs); if(typeof duration === "number"){ out.durationMs = duration; }
		if(typeof value.fallbackApplied === "boolean"){ out.fallbackApplied = value.fallbackApplied; }
		return out;
	}
	function parameters(value, kind){
		value = object(value); var out = {}, fields = kind === "rotation" ? ["memberCount", "angle"] : (kind === "translation" ? ["memberCount", "step", "selfRotation"] : ["distance", "rotation"]);
		fields.forEach(function(field){ var n = rounded(value[field]); if(typeof n === "number"){ out[field] = n; } });
		if(AXES.indexOf(value.axis) >= 0){ out.axis = value.axis; }
		if(kind === "translation" && typeof value.bidirectional === "boolean"){ out.bidirectional = value.bidirectional; }
		return out;
	}
	function primitiveParameters(value, definition){
		value = object(value); var out = {};
		definition.fields.forEach(function(field){
			if(typeof value[field] === "boolean"){ out[field] = value[field]; return; }
			var number = rounded(value[field]); if(typeof number === "number"){ out[field] = number; }
		});
		return out;
	}
	function describeConstruction(source){
		var nodes = [], seen = [], partial = false, truncated = false;
		function unavailableNode(){
			if(nodes.length >= 100){ partial = true; truncated = true; return null; }
			var node = { nodeRef: "node-" + String(nodes.length + 1).padStart(2, "0"), nodeKind: "unavailable", reasonCode: "construction-metadata-missing" };
			nodes.push(node); partial = true; return node.nodeRef;
		}
		function visit(item, depth){
			if(!item || typeof item !== "object" || !item.geometry || typeof item.geometry !== "object"){ return null; }
			if(depth > 10 || nodes.length >= 100){ partial = true; truncated = true; return null; }
			if(seen.indexOf(item) >= 0){ partial = true; truncated = true; return null; }
			seen.push(item);
			var geometry = item.geometry, type = String(geometry.type || ""), nodeRef = "node-" + String(nodes.length + 1).padStart(2, "0"), node;
			if(type === "BooledGeometry"){
				var hasHoleOperand = array(item.children).some(function(child){ return !!(child && child.hole === true); });
				var operation = geometry.mode === "intersect" ? "intersection" : (geometry.mode === "subtract" || (geometry.mode === "union" && hasHoleOperand) ? "subtract" : (geometry.mode === "union" ? "union" : null));
				if(!operation){ partial = true; seen.pop(); return null; }
				var operands = array(item.children), expectedChildCount = Math.max(2, operands.length), capturedChildCount = 0;
				node = { nodeRef: nodeRef, nodeKind: "boolean", operation: operation, expectedChildCount: expectedChildCount, capturedChildCount: 0, children: [] }; nodes.push(node);
				operands.forEach(function(child){ var childRef = visit(child, depth + 1); if(childRef){ node.children.push(childRef); capturedChildCount += 1; } else { var unavailableRef = unavailableNode(); if(unavailableRef){ node.children.push(unavailableRef); } } });
				while(node.children.length < expectedChildCount){ var missingRef = unavailableNode(); if(!missingRef){ break; } node.children.push(missingRef); }
				node.capturedChildCount = capturedChildCount;
			}else if(PRIMITIVES[type]){
				var definition = PRIMITIVES[type];
				node = { nodeRef: nodeRef, nodeKind: "primitive", primitiveKind: definition.kind, parameters: primitiveParameters(geometry.parameters, definition) }; nodes.push(node);
			}else { partial = true; seen.pop(); return null; }
			seen.pop(); return nodeRef;
		}
		var rootNodeRef = visit(source, 0);
		if(!rootNodeRef){ return { completeness: "unavailable", truncated: truncated, containsRelativeTransforms: false, nodes: [] }; }
		return { completeness: partial ? "partial" : "complete", truncated: truncated, containsRelativeTransforms: false, rootNodeRef: rootNodeRef, nodes: nodes };
	}
	function construction(value){
		value = object(value); var allowedKinds = ["box", "sphere", "cylinder", "cone", "torus", "plane", "circle", "ring"], refs = {};
		var nodes = array(value.nodes).slice(0, 100).map(function(raw){
			raw = object(raw); var ref = /^node-\d{2,3}$/.test(String(raw.nodeRef || "")) ? raw.nodeRef : null; if(!ref || refs[ref]){ return null; } refs[ref] = true;
			if(raw.nodeKind === "boolean" && ["union", "subtract", "intersection"].indexOf(raw.operation) >= 0){ return { nodeRef: ref, nodeKind: "boolean", operation: raw.operation, expectedChildCount: integer(raw.expectedChildCount, 0), capturedChildCount: integer(raw.capturedChildCount, 0), children: array(raw.children).filter(function(child){ return /^node-\d{2,3}$/.test(String(child)); }).slice(0, 100) }; }
			if(raw.nodeKind === "primitive" && allowedKinds.indexOf(raw.primitiveKind) >= 0){ var definition = Object.keys(PRIMITIVES).map(function(key){ return PRIMITIVES[key]; }).filter(function(item){ return item.kind === raw.primitiveKind; })[0]; return { nodeRef: ref, nodeKind: "primitive", primitiveKind: raw.primitiveKind, parameters: primitiveParameters(raw.parameters, definition) }; }
			if(raw.nodeKind === "unavailable" && raw.reasonCode === "construction-metadata-missing"){ return { nodeRef: ref, nodeKind: "unavailable", reasonCode: "construction-metadata-missing" }; }
			return null;
		}).filter(Boolean);
		var completeness = ["complete", "partial", "unavailable"].indexOf(value.completeness) >= 0 ? value.completeness : "unavailable";
		var out = { completeness: completeness, truncated: value.truncated === true, containsRelativeTransforms: false };
		if(/^node-\d{2,3}$/.test(String(value.rootNodeRef || ""))){ out.rootNodeRef = value.rootNodeRef; }
		out.nodes = nodes; return out;
	}
	function build(input){
		input = object(input); var operation = object(input.operation), kind = enumValue(operation.isometryKind, KINDS, "unknown"), failedStep = integer(object(input.mergeAttempt).failedStep);
		var result = {
			format: "scholasticad-isometry-case", schemaVersion: 1, packageType: "isometry-operation", caseId: id(input.caseId),
			operation: {
				result: enumValue(operation.result, RESULTS, "failure"), isometryKind: kind, axis: enumValue(operation.axis, AXES, "unknown"), requestedOutputMode: enumValue(operation.requestedOutputMode, MODES, "unknown"), actualOutputMode: enumValue(operation.actualOutputMode, MODES, "unknown"), requestedMemberCount: integer(operation.requestedMemberCount, 0), generatedMemberCount: integer(operation.generatedMemberCount, 0), fallbackApplied: operation.fallbackApplied === true, fallbackStage: enumValue(operation.fallbackStage, REASONS, "unknown"), fallbackReasonCode: enumValue(operation.fallbackReasonCode, REASONS, "unknown"), durationMs: integer(operation.durationMs, 0)
			},
			parameters: parameters(input.parameters, kind), sourcePieces: array(input.sourcePieces).map(piece), generatedPieces: array(input.generatedPieces).map(piece),
			sourceConstruction: construction(input.sourceConstruction),
			mergeAttempt: { strategy: enumValue(object(input.mergeAttempt).strategy, ["sequential", "other", "unknown"], "unknown"), steps: array(object(input.mergeAttempt).steps).map(mergeStep).filter(Boolean), failedStep: typeof failedStep === "number" ? failedStep : null },
			recentEvents: array(input.recentEvents).map(recentEvent).filter(Boolean).slice(-100),
			privacy: { containsWholeProject: false, containsRawGeometry: false, containsProceduralGeometry: false, containsStructuralRecipe: true, containsNames: false, transmittedAutomatically: false }
		};
		return result;
	}
	function filename(caseId){ return "scholasticad-isometry-case-" + id(caseId) + ".json"; }
	function serialize(value){ return JSON.stringify(value, null, 2); }
	return { build: build, describeConstruction: describeConstruction, filename: filename, serialize: serialize };
});
