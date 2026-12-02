(function(root){
	"use strict";
	if(!root || !root.ScholastiCADDiagnosticTrace || !root.ScholastiCADDiagnosticPackage){ return; }
	var trace = root.ScholastiCADDiagnosticTrace.create();
	var builder = root.ScholastiCADDiagnosticPackage;
	var errors = [];
	var signatures = {};
	var latestEvents = [];
	var latestErrorId = "";
	var processing = false;
	var attached = false;
	var uiAttached = false;
	var contextProvider = function(){ return {}; };
	var previousFocus = null;
	var focusEntered = false;
	var isometryCaseBuilder = root.ScholastiCADIsometryCase;
	var lastIsometryCase = null;

	function localId(prefix){
		var alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
		var bytes = new Uint8Array(6);
		try { root.crypto.getRandomValues(bytes); } catch(ignore) { for(var i = 0; i < bytes.length; i += 1){ bytes[i] = Math.floor(Math.random() * 256); } }
		var value = prefix + "-";
		for(var index = 0; index < bytes.length; index += 1){ value += alphabet.charAt(bytes[index] % alphabet.length); }
		return value;
	}
	function errorId(){ return localId("ERR"); }
	function reportId(){ return localId("REPORT"); }
	function isometryCaseId(){ return localId("ISOCASE"); }
	function objectCountRange(count){
		count = Math.max(0, Number(count) || 0);
		if(count === 0){ return "0"; } if(count <= 10){ return "1-10"; } if(count <= 50){ return "11-50"; }
		if(count <= 200){ return "51-200"; } if(count <= 1000){ return "201-1000"; } return "1000+";
	}
	function osFamily(){
		var value = String(root.navigator && root.navigator.userAgent || "");
		if(/Windows/i.test(value)){ return "Windows"; } if(/Android/i.test(value)){ return "Android"; }
		if(/iPhone|iPad|iPod/i.test(value)){ return "iOS"; } if(/Mac OS/i.test(value)){ return "macOS"; }
		if(/Linux/i.test(value)){ return "Linux"; } return "Other";
	}
	function environment(){
		var context = {};
		try { context = contextProvider() || {}; } catch(ignore) {}
		var info = root.appVersionInfo || {};
		return {
			appVersion: String(info.version || root.version || ""), versionHash: String(root.versionHash || info.hash || ""),
			browserFamily: String(root.sniff && root.sniff.browserType || "other"), browserMajor: Number(root.sniff && root.sniff.browserVersion || 0),
			osFamily: osFamily(), interfaceLanguage: String(root.currentLanguage || ""),
			viewport: { width: root.innerWidth || 0, height: root.innerHeight || 0 },
			online: root.navigator ? root.navigator.onLine !== false : false, sessionElapsedMs: trace.elapsedMs(),
			objectCountRange: objectCountRange(context.objectCount)
		};
	}
	function panel(){ return root.document && root.document.getElementById("diagnostic-error-panel"); }
	function sidebar(){ return root.document && root.document.getElementById("sidebar"); }
	function openPanel(id){
		var element = panel();
		if(!element){ return; }
		var container = sidebar();
		previousFocus = root.document.activeElement;
		focusEntered = false;
		var code = root.document.getElementById("diagnostic-error-code");
		var status = root.document.getElementById("diagnostic-download-status");
		if(code){ code.textContent = ScholastiCADI18n.t("diagnostic.errorCodePrefix") + " " + id; }
		if(status){ status.hidden = true; status.textContent = ""; }
		element.hidden = false;
		element.setAttribute("aria-hidden", "false");
		if(container){ container.classList.add("diagnostic-panel-open"); }
	}
	function capture(input){
		if(processing){ return; }
		processing = true;
		try {
			var id = errorId();
			var normalized = builder.normalizeError(input, trace.elapsedMs(), id);
			var key = builder.signature(normalized);
			if(signatures[key]){
				signatures[key].occurrenceCount += 1;
				return;
			}
			if(errors.length >= 20){ errors.shift(); signatures = {}; errors.forEach(function(item){ signatures[builder.signature(item)] = item; }); }
			errors.push(normalized);
			signatures[key] = normalized;
			latestErrorId = normalized.errorId;
			trace.record("javascript_error", { result: "failure", sourceArea: "runtime", reasonCode: "unknown" });
			latestEvents = trace.snapshot();
			openPanel(latestErrorId);
		} catch(ignore) {
			// La diagnostica non deve compromettere l'applicazione.
		} finally { processing = false; }
	}
	function onError(event){
		if(event && event.target && event.target !== root){ return; }
		capture({ type: "error", name: event && event.error && event.error.name, message: event && (event.message || event.error && event.error.message), source: event && event.filename, line: event && event.lineno, column: event && event.colno, stack: event && event.error && event.error.stack });
	}
	function onUnhandledRejection(event){
		capture({ type: "unhandledrejection", reason: event && event.reason });
	}
	function closePanel(){
		var element = panel();
		var container = sidebar();
		if(element){
			element.hidden = true;
			element.setAttribute("aria-hidden", "true");
		}
		if(container){ container.classList.remove("diagnostic-panel-open"); }
		if(focusEntered && previousFocus && root.document.documentElement.contains(previousFocus) && typeof previousFocus.focus === "function"){
			try { previousFocus.focus(); } catch(ignore) {}
		}
		previousFocus = null;
		focusEntered = false;
	}
	function togglePreview(){
		var preview = root.document.getElementById("diagnostic-package-preview");
		var button = root.document.getElementById("diagnostic-preview-toggle");
		if(!preview || !button){ return; }
		preview.hidden = !preview.hidden;
		button.setAttribute("aria-expanded", preview.hidden ? "false" : "true");
		button.textContent = preview.hidden ? ScholastiCADI18n.t("diagnostic.preview") : ScholastiCADI18n.t("diagnostic.hidePreview");
	}
	function packageObject(){ return builder.build({ environment: environment(), errors: errors, recentEvents: latestEvents, generatedErrorId: latestErrorId }); }
	function saveJson(value, filename){
		var blob = new Blob([builder.serialize(value)], { type: "application/json" });
		var url = root.URL.createObjectURL(blob);
		var link = root.document.createElement("a");
		try {
			link.href = url; link.download = filename; link.hidden = true;
			root.document.body.appendChild(link); link.click(); root.document.body.removeChild(link);
		} finally { root.URL.revokeObjectURL(url); }
	}
	function download(){
		try {
			saveJson(packageObject(), builder.filename(latestErrorId));
			var status = root.document.getElementById("diagnostic-download-status");
			if(status){ status.textContent = ScholastiCADI18n.t("diagnostic.downloadSuccess"); status.hidden = false; }
		} catch(ignore) {
			var fallback = root.document.getElementById("diagnostic-download-status");
			if(fallback){ fallback.textContent = ScholastiCADI18n.t("diagnostic.downloadFailure"); fallback.hidden = false; }
		}
	}
	function sessionSummary(){ return trace.summary(); }
	function recordDomainOperation(operationKind, data){
		try {
			var kinds = ["boolean_union", "boolean_subtract", "boolean_intersection", "isometry_create", "isometry_separate"];
			if(kinds.indexOf(operationKind) < 0){ return false; }
			data = data && typeof data === "object" && !Array.isArray(data) ? data : {};
			var payload = { operationKind: operationKind }, enums = {
				result: ["success", "failure", "cancelled", "unknown"], inputCountRange: ["0", "1", "2", "3-5", "6-10", "11-50", "51+"], generatedMemberCountRange: ["0", "1", "2", "3-5", "6-10", "11-50", "51+"], outputObjectCountRange: ["0", "1", "2", "3-5", "6-10", "11-50", "51+"],
				axis: ["x", "y", "z", "unknown"], reasonCode: ["invalid-selection", "precondition", "build", "geometry", "history", "cancelled", "exception", "unknown"],
				isometryKind: ["reflection", "translation", "rotation", "unknown"], requestedOutputMode: ["merged", "separate", "unknown"], actualOutputMode: ["merged", "separate", "unknown"], fallbackReasonCode: ["geometry", "build", "unknown"]
			};
			Object.keys(enums).forEach(function(field){ if(typeof data[field] === "string" && enums[field].indexOf(data[field]) >= 0){ payload[field] = data[field]; } });
			if(typeof data.durationMs === "number" && isFinite(data.durationMs) && data.durationMs >= 0){ payload.durationMs = Math.min(Math.round(data.durationMs), 86400000); }
			if(typeof data.fallbackApplied === "boolean"){ payload.fallbackApplied = data.fallbackApplied; }
			if(operationKind !== "isometry_create"){ delete payload.isometryKind; delete payload.generatedMemberCountRange; delete payload.requestedOutputMode; delete payload.actualOutputMode; delete payload.fallbackApplied; delete payload.fallbackReasonCode; }
			if(operationKind.indexOf("boolean_") === 0){ delete payload.axis; }
			return trace.record("domain_operation", payload);
		} catch(ignore){ return false; }
	}
	function sessionReportObject(options){
		options = options || {};
		return builder.buildSessionReport({ reportId: options.reportId || reportId(), environment: environment(), sessionSummary: trace.summary(), errors: errors, recentEvents: trace.snapshot() });
	}
	function downloadSessionReport(options){
		try {
			var id = reportId();
			var value = sessionReportObject({ reportId: id });
			var filename = builder.sessionReportFilename(id);
			saveJson(value, filename);
			return { success: true, reportId: id, filename: filename };
		} catch(ignore) { return { success: false }; }
	}
	function describeIsometryPiece(mesh, metadata){
		try {
			metadata = metadata && typeof metadata === "object" ? metadata : {};
			var geometry = mesh && mesh.geometry, vertices = geometry && geometry.vertices, positions = geometry && geometry.attributes && geometry.attributes.position;
			var vertexCount = vertices && vertices.length || positions && positions.count || 0;
			var triangleCount = geometry && geometry.faces && geometry.faces.length || geometry && geometry.index && Math.floor(geometry.index.count / 3) || Math.floor(vertexCount / 3);
			var nonFinite = false, index;
			if(vertices){ for(index = 0; index < vertices.length; index += 1){ if(!isFinite(vertices[index].x) || !isFinite(vertices[index].y) || !isFinite(vertices[index].z)){ nonFinite = true; break; } } }
			else if(positions && positions.array){ for(index = 0; index < positions.array.length; index += 1){ if(!isFinite(positions.array[index])){ nonFinite = true; break; } } }
			var size;
			if(geometry && typeof geometry.computeBoundingBox === "function"){
				geometry.computeBoundingBox();
				if(geometry.boundingBox){ var vector = geometry.boundingBox.getSize(new root.THREE.Vector3()); size = { x: vector.x, y: vector.y, z: vector.z }; }
			}
			if(mesh && mesh.updateMatrixWorld){ mesh.updateMatrixWorld(true); }
			var determinant = mesh && mesh.matrixWorld && typeof mesh.matrixWorld.determinant === "function" ? mesh.matrixWorld.determinant() : NaN;
			var type = String(geometry && geometry.type || ""), lowerType = type.toLowerCase(), kind = mesh && (mesh._isometrieMerge || lowerType.indexOf("booled") >= 0) ? "booled" : (mesh && (mesh.imported || mesh.isImported) ? "imported" : (!geometry ? "unknown" : ((type === "Geometry" || type === "BufferGeometry") ? "generic" : "primitive")));
			return { pieceRef: metadata.pieceRef, sourcePieceRef: metadata.sourcePieceRef, generatorIndex: metadata.generatorIndex, geometryKind: kind, sourceGeometryKind: metadata.sourceGeometryKind || kind, vertexCount: vertexCount, triangleCount: triangleCount, geometryBoundingBoxSize: size, emptyGeometry: vertexCount === 0 || triangleCount === 0, containsNonFiniteValues: nonFinite, transformDeterminantSign: !isFinite(determinant) ? "invalid" : (determinant > 0 ? "positive" : (determinant < 0 ? "negative" : "zero")), hole: !!(mesh && mesh.hole), generatorParameter: metadata.generatorParameter };
		} catch(ignore){ return { pieceRef: metadata && metadata.pieceRef, geometryKind: "unknown", emptyGeometry: true, containsNonFiniteValues: false, transformDeterminantSign: "invalid", hole: !!(mesh && mesh.hole) }; }
	}
	function captureIsometryCase(input){
		try {
			if(!isometryCaseBuilder){ return false; }
			input = input && typeof input === "object" ? input : {};
			input.caseId = isometryCaseId();
			input.recentEvents = trace.snapshot();
			lastIsometryCase = isometryCaseBuilder.build(input);
			return true;
		} catch(ignore){ return false; }
	}
	function describeSourceConstruction(source){
		try { return isometryCaseBuilder && typeof isometryCaseBuilder.describeConstruction === "function" ? isometryCaseBuilder.describeConstruction(source) : { completeness: "unavailable", truncated: false, containsRelativeTransforms: false, nodes: [] }; }
		catch(ignore){ return { completeness: "unavailable", truncated: false, containsRelativeTransforms: false, nodes: [] }; }
	}
	function hasIsometryCase(){ return !!lastIsometryCase; }
	function isometryCaseObject(){ return lastIsometryCase ? JSON.parse(JSON.stringify(lastIsometryCase)) : null; }
	function downloadIsometryCase(){
		try {
			if(!lastIsometryCase || !isometryCaseBuilder){ return { success: false }; }
			saveJson(lastIsometryCase, isometryCaseBuilder.filename(lastIsometryCase.caseId));
			return { success: true, caseId: lastIsometryCase.caseId, filename: isometryCaseBuilder.filename(lastIsometryCase.caseId) };
		} catch(ignore){ return { success: false }; }
	}
	function attachUI(){
		if(uiAttached || !panel()){ return; }
		uiAttached = true;
		root.document.getElementById("diagnostic-download").addEventListener("click", download, false);
		root.document.getElementById("diagnostic-preview-toggle").addEventListener("click", togglePreview, false);
		root.document.getElementById("diagnostic-close").addEventListener("click", closePanel, false);
		panel().addEventListener("focusin", function(){ focusEntered = true; }, false);
		panel().addEventListener("keydown", function(event){ if(event.key === "Escape"){ event.preventDefault(); closePanel(); } }, false);
	}
	function attach(){
		if(attached){ return; }
		root.addEventListener("error", onError, false);
		root.addEventListener("unhandledrejection", onUnhandledRejection, false);
		attached = true;
		attachUI();
	}
	function teardown(){
		if(!attached){ return; }
		root.removeEventListener("error", onError, false);
		root.removeEventListener("unhandledrejection", onUnhandledRejection, false);
		attached = false;
		closePanel();
	}
	root.ScholastiCADDiagnostics = {
		record: trace.record, recordDomainOperation: recordDomainOperation, snapshot: trace.snapshot, elapsedMs: trace.elapsedMs,
		setContextProvider: function(provider){ if(typeof provider === "function"){ contextProvider = provider; } },
		attach: attach, teardown: teardown, packageObject: packageObject, sessionSummary: sessionSummary, sessionReportObject: sessionReportObject, downloadSessionReport: downloadSessionReport,
		describeIsometryPiece: describeIsometryPiece, describeSourceConstruction: describeSourceConstruction, captureIsometryCase: captureIsometryCase, hasIsometryCase: hasIsometryCase, isometryCaseObject: isometryCaseObject, downloadIsometryCase: downloadIsometryCase,
		_captureForTest: capture
	};
	if(root.document.readyState === "loading"){ root.document.addEventListener("DOMContentLoaded", attach, { once: true }); } else { attach(); }
})(typeof window !== "undefined" ? window : null);
