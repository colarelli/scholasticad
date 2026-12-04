(function(root, factory){
	"use strict";
	var api = factory();
	if(typeof module === "object" && module.exports){ module.exports = api; }
	if(root){ root.ScholastiCADDiagnosticPackage = api; }
})(typeof window !== "undefined" ? window : globalThis, function(){
	"use strict";
	function text(value, limit){ return typeof value === "string" ? value.slice(0, limit) : ""; }
	function sanitizeUrl(value){
		var raw = text(value, 2048).replace(/\\/g, "/");
		if(!raw){ return ""; }
		if(/^file:\/\//i.test(raw)){ return "<local-path>"; }
		if(/^[a-z]:\//i.test(raw)){ return "<local-path>"; }
		try {
			var parsed = new URL(raw, "http://diagnostic.invalid/");
			var path = parsed.pathname.replace(/^\/+/, "");
			if(/^(js|css|lib|img|fonts|includes)\//i.test(path)){ return path; }
			return raw.indexOf("://") >= 0 ? "<url>" : path.split(/[?#]/)[0];
		} catch(ignore){ return raw.split(/[?#]/)[0]; }
	}
	function sanitizeText(value, limit){
		var safe = text(value, limit * 4 || 2000);
		safe = safe.replace(/file:\/\/\/[A-Za-z]:\/[^\s)]+/gi, "<local-path>");
		safe = safe.replace(/[A-Za-z]:\\[^\s)]+/g, "<local-path>");
		safe = safe.replace(/https?:\/\/[^\s)]+/gi, function(url){ return sanitizeUrl(url); });
		return safe.slice(0, limit);
	}
	function normalizeStack(value){
		return sanitizeText(value, 32768).split(/\r?\n/).slice(0, 20).join("\n").slice(0, 8192);
	}
	function normalizeError(input, elapsedMs, errorId){
		input = input && typeof input === "object" ? input : {};
		var rejectionValue = input.reason;
		var reasonIsError = rejectionValue && typeof rejectionValue === "object" &&
			(typeof rejectionValue.message === "string" || typeof rejectionValue.stack === "string");
		var name = input.name || (reasonIsError && rejectionValue.name) || (input.type === "unhandledrejection" ? "UnhandledRejection" : "Error");
		var message = input.message || (reasonIsError && rejectionValue.message) ||
			(typeof rejectionValue === "string" || typeof rejectionValue === "number" || typeof rejectionValue === "boolean" ? String(rejectionValue) : "Rejection non disponibile");
		var stack = input.stack || (reasonIsError && rejectionValue.stack) || "";
		return {
			errorId: /^ERR-[A-Z0-9]{6}$/.test(errorId || "") ? errorId : "ERR-000000",
			type: input.type === "unhandledrejection" ? "unhandledrejection" : "error",
			name: sanitizeText(String(name), 100) || "Error",
			message: sanitizeText(String(message), 500),
			source: sanitizeUrl(input.source || input.filename || ""),
			line: Math.max(0, Math.round(Number(input.line || input.lineno) || 0)),
			column: Math.max(0, Math.round(Number(input.column || input.colno) || 0)),
			stack: normalizeStack(stack),
			elapsedMs: Math.max(0, Math.round(Number(elapsedMs) || 0)),
			occurrenceCount: 1
		};
	}
	function signature(error){ return [error.type, error.name, error.message, error.source, error.line, error.column].join("\u001f"); }
	function deduplicate(errors){
		var output = [], bySignature = {};
		(errors || []).forEach(function(raw){
			if(!raw || typeof raw !== "object"){ return; }
			var error = JSON.parse(JSON.stringify(raw));
			var key = signature(error);
			if(bySignature[key]){ bySignature[key].occurrenceCount += Math.max(1, Number(error.occurrenceCount) || 1); return; }
			if(output.length >= 20){ return; }
			error.occurrenceCount = Math.max(1, Number(error.occurrenceCount) || 1);
			bySignature[key] = error;
			output.push(error);
		});
		return output;
	}
	function environment(input){
		input = input || {};
		var viewport = input.viewport || {};
		return {
			appVersion: text(input.appVersion, 40), versionHash: text(input.versionHash, 40),
			browserFamily: text(input.browserFamily, 30), browserMajor: Math.max(0, Math.round(Number(input.browserMajor) || 0)),
			osFamily: text(input.osFamily, 30), interfaceLanguage: text(input.interfaceLanguage, 20),
			viewport: { width: Math.max(0, Math.round(Number(viewport.width) || 0)), height: Math.max(0, Math.round(Number(viewport.height) || 0)) },
			online: input.online === true, sessionElapsedMs: Math.max(0, Math.round(Number(input.sessionElapsedMs) || 0)),
			objectCountRange: text(input.objectCountRange, 20)
		};
	}
	function recent(events, elapsed){
		var floor = Math.max(0, elapsed - 600000);
		return (events || []).filter(function(event){ return event && Number(event.elapsedMs) >= floor; }).slice(-100).map(function(event){ return JSON.parse(JSON.stringify(event)); });
	}
	function build(input){
		input = input || {};
		var env = environment(input.environment);
		var errors = deduplicate(input.errors);
		var events = recent(input.recentEvents, env.sessionElapsedMs);
		var duplicates = errors.reduce(function(total, error){ return total + Math.max(0, error.occurrenceCount - 1); }, 0);
		var last = events.length ? events[events.length - 1] : null;
		return {
			format: "scholasticad-support-package", schemaVersion: 1, packageType: "javascript-error",
			manifest: {
				format: "scholasticad-support-package", schemaVersion: 1, packageType: "javascript-error",
				appVersion: env.appVersion, versionHash: env.versionHash, generatedLocally: true,
				transmittedAutomatically: false, containsProject: false, containsGeometry: false,
				containsJournalContent: false, containsPersonalNames: false
			},
			environment: env, errors: errors, recentEvents: events,
			privacy: {
				excludes: ["personal-names", "journal-text", "typed-text", "audio", "images", "screenshots", "filenames", "local-paths", "project-spj", "geometry", "coordinates", "full-user-agent"],
				transmittedAutomatically: false
			},
			summary: {
				errorCount: errors.length, duplicateOccurrenceCount: duplicates, recentEventCount: events.length,
				sessionElapsedMs: env.sessionElapsedMs, lastOperation: last ? last.type : "", objectCountRange: env.objectCountRange
			}
		};
	}
	function serialize(value){ return JSON.stringify(value, null, 2); }
	function filename(errorId){ return "scholasticad-support-" + (/^ERR-[A-Z0-9]{6}$/.test(errorId || "") ? errorId : "ERR-000000") + ".json"; }
	var SESSION_EVENT_TYPES = ["app_ready", "new_project", "project_load", "project_save", "import", "export", "undo", "redo", "javascript_error", "domain_operation"];
	var SESSION_USER_OPERATIONS = ["new_project", "project_load", "project_save", "import", "export", "undo", "redo", "domain_operation"];
	var DOMAIN_KINDS = ["boolean_union", "boolean_subtract", "boolean_intersection", "isometry_create", "isometry_separate"];
	var COUNT_RANGES = ["0", "1", "2", "3-5", "6-10", "11-50", "51+"];
	var FORMAT_VALUES = ["spj", "stl", "3mf", "obj", "png", "svg", "schematic", "unknown"];
	var RECENT_ENUMS = {
		result: ["started", "success", "failure", "cancelled", "unknown", "ignored"],
		operation: ["project", "scene", "object", "file", "history"],
		sourceArea: ["startup", "headbar", "sidebar", "keyboard", "import", "export", "runtime"],
		objectCountRange: ["0", "1-10", "11-50", "51-200", "201-1000", "1000+"],
		sizeRange: ["0-1MB", "1-5MB", "5-20MB", "20MB+"],
		format: ["spj", "stl", "3mf", "obj", "png", "svg", "schematic", "unknown"],
		reasonCode: ["invalid", "read", "parse", "build", "download", "cancelled", "unknown", "invalid-selection", "precondition", "geometry", "history", "exception"],
		operationKind: DOMAIN_KINDS,
		inputCountRange: COUNT_RANGES,
		generatedMemberCountRange: COUNT_RANGES,
		outputObjectCountRange: COUNT_RANGES,
		axis: ["x", "y", "z", "unknown"],
		isometryKind: ["reflection", "translation", "rotation", "unknown"],
		requestedOutputMode: ["merged", "separate", "unknown"],
		actualOutputMode: ["merged", "separate", "unknown"],
		fallbackReasonCode: ["geometry", "build", "unknown"]
	};
	function nonNegativeInteger(value){
		var number = Number(value);
		return typeof value === "number" && isFinite(number) && number >= 0 ? Math.round(number) : 0;
	}
	function sessionEventsByType(input){
		var output = {}, source = input && typeof input === "object" ? input : {};
		SESSION_EVENT_TYPES.forEach(function(type){
			var item = source[type];
			if(!item || typeof item !== "object"){ return; }
			var total = nonNegativeInteger(item.total);
			if(!total){ return; }
			output[type] = { total: total, success: nonNegativeInteger(item.success), failure: nonNegativeInteger(item.failure), cancelled: nonNegativeInteger(item.cancelled), unknown: nonNegativeInteger(item.unknown) };
		});
		return output;
	}
	function sessionDurationsByType(input){
		var output = {}, source = input && typeof input === "object" ? input : {};
		SESSION_EVENT_TYPES.forEach(function(type){
			var item = source[type];
			if(!item || typeof item !== "object"){ return; }
			var count = nonNegativeInteger(item.count);
			if(!count){ return; }
			var total = nonNegativeInteger(item.totalDurationMs);
			output[type] = { count: count, averageDurationMs: Math.round(total / count), maximumDurationMs: nonNegativeInteger(item.maximumDurationMs) };
		});
		return output;
	}
	function sessionRecentEvents(input, elapsed){
		var floor = Math.max(0, elapsed - 600000);
		var events = Array.isArray(input) ? input : [];
		return events.filter(function(event){
			return event && typeof event === "object" && SESSION_EVENT_TYPES.indexOf(event.type) >= 0 && (event.type !== "domain_operation" || DOMAIN_KINDS.indexOf(event.operationKind) >= 0) && typeof event.elapsedMs === "number" && isFinite(event.elapsedMs) && event.elapsedMs >= floor && event.elapsedMs >= 0;
		}).slice(-100).map(function(event){
			var output = { type: event.type, elapsedMs: Math.round(event.elapsedMs) };
			Object.keys(RECENT_ENUMS).forEach(function(field){ if(typeof event[field] === "string" && RECENT_ENUMS[field].indexOf(event[field]) >= 0){ output[field] = event[field]; } });
			if(typeof event.durationMs === "number" && isFinite(event.durationMs) && event.durationMs >= 0){ output.durationMs = Math.round(event.durationMs); }
			if(typeof event.fallbackApplied === "boolean"){ output.fallbackApplied = event.fallbackApplied; }
			if(event.type === "domain_operation" && event.operationKind !== "isometry_create"){ delete output.isometryKind; delete output.generatedMemberCountRange; delete output.requestedOutputMode; delete output.actualOutputMode; delete output.fallbackApplied; delete output.fallbackReasonCode; }
			if(event.type === "domain_operation" && event.operationKind.indexOf("boolean_") === 0){ delete output.axis; }
			return output;
		});
	}
	function sessionErrors(input){
		var errors = Array.isArray(input) ? input : [];
		var normalized = errors.map(function(raw){
			raw = raw && typeof raw === "object" ? raw : {};
			var value = normalizeError({ type: raw.type, name: raw.name, message: raw.message, source: raw.source, line: raw.line, column: raw.column, stack: raw.stack }, raw.elapsedMs, raw.errorId);
			value.occurrenceCount = Math.max(1, nonNegativeInteger(raw.occurrenceCount));
			return value;
		});
		return deduplicate(normalized);
	}
	function countedMap(input, allowed){
		var output = {}, source = input && typeof input === "object" ? input : {};
		allowed.forEach(function(key){ var value = nonNegativeInteger(source[key]); if(value){ output[key] = value; } });
		return output;
	}
	function resultCounts(item){
		return { total: nonNegativeInteger(item.total), success: nonNegativeInteger(item.success), failure: nonNegativeInteger(item.failure), cancelled: nonNegativeInteger(item.cancelled), unknown: nonNegativeInteger(item.unknown) };
	}
	function sessionDomainOperations(input){
		var output = {}, source = input && typeof input === "object" ? input : {};
		DOMAIN_KINDS.forEach(function(kind){
			var item = source[kind]; if(!item || typeof item !== "object"){ return; }
			var counts = resultCounts(item); if(!counts.total){ return; }
			var value = counts, durationCount = nonNegativeInteger(item.durationCount);
			if(durationCount){ value.duration = { count: durationCount, averageDurationMs: Math.round(nonNegativeInteger(item.durationTotalMs) / durationCount), maximumDurationMs: nonNegativeInteger(item.durationMaximumMs) }; }
			[["inputCountRanges",COUNT_RANGES],["generatedMemberCountRanges",COUNT_RANGES],["outputObjectCountRanges",COUNT_RANGES],["axes",["x","y","z","unknown"]],["isometryKinds",["reflection","translation","rotation","unknown"]],["requestedOutputModes",["merged","separate","unknown"]],["actualOutputModes",["merged","separate","unknown"]],["fallbackReasons",["geometry","build","unknown"]],["failureReasons",["invalid-selection","precondition","build","geometry","history","cancelled","exception","unknown"]]].forEach(function(pair){ var map = countedMap(item[pair[0]], pair[1]); if(Object.keys(map).length){ value[pair[0]] = map; } });
			var fallbackApplied = countedMap(item.fallbackApplied, ["true", "false"]); if(Object.keys(fallbackApplied).length){ value.fallbackApplied = fallbackApplied; }
			if(kind !== "isometry_create"){ delete value.isometryKinds; delete value.generatedMemberCountRanges; delete value.requestedOutputModes; delete value.actualOutputModes; delete value.fallbackApplied; delete value.fallbackReasons; }
			if(kind.indexOf("boolean_") === 0){ delete value.axes; }
			output[kind] = value;
		});
		return output;
	}
	function sessionFormats(input){
		var output = { import: {}, export: {} }, source = input && typeof input === "object" ? input : {};
		["import","export"].forEach(function(direction){ var values = source[direction] && typeof source[direction] === "object" ? source[direction] : {}; FORMAT_VALUES.forEach(function(format){ var item = values[format]; if(!item || typeof item !== "object"){ return; } var counts = resultCounts(item); if(counts.total){ output[direction][format] = counts; } }); });
		return output;
	}
	function buildSessionReport(input){
		input = input || {};
		var reportId = /^REPORT-[A-Z0-9]{6}$/.test(input.reportId || "") ? input.reportId : "REPORT-000000";
		var env = environment(input.environment);
		var aggregate = input.sessionSummary || {};
		var errors = sessionErrors(input.errors);
		var eventsByType = sessionEventsByType(aggregate.eventsByType);
		var durationsByType = sessionDurationsByType(aggregate.durationsByType);
		var occurrenceCount = errors.reduce(function(total, error){ return total + Math.max(1, Number(error.occurrenceCount) || 1); }, 0);
		var domainOperations = sessionDomainOperations(aggregate.domainOperations), formats = sessionFormats(aggregate.formats);
		var output = {
			format: "scholasticad-session-report", schemaVersion: 1, packageType: "session-usage", reportId: reportId,
			manifest: { format: "scholasticad-session-report", schemaVersion: 1, packageType: "session-usage", reportId: reportId, appVersion: env.appVersion, versionHash: env.versionHash, generatedLocally: true, transmittedAutomatically: false, sessionOnly: true, containsRecentEvents: true, containsProject: false, containsGeometry: false, containsJournalContent: false, containsPersonalNames: false },
			environment: env,
			summary: { sessionElapsedMs: env.sessionElapsedMs, objectCountRange: env.objectCountRange, totalRecordedEvents: nonNegativeInteger(aggregate.totalRecordedEvents), retainedRecentEventCount: nonNegativeInteger(aggregate.retainedRecentEventCount), eventsByType: eventsByType, durationsByType: durationsByType, domainOperations: domainOperations, formats: formats, errorDistinctCount: errors.length, errorOccurrenceCount: occurrenceCount, lastUserOperation: SESSION_USER_OPERATIONS.indexOf(aggregate.lastUserOperation) >= 0 ? aggregate.lastUserOperation : "" },
			errors: errors,
			privacy: { excludes: ["personal-names", "filenames", "local-paths", "project-spj", "geometry", "coordinates", "journal-text", "typed-text", "audio", "images", "screenshots", "full-user-agent"], transmittedAutomatically: false },
			coverage: { status: "partial", coveredOperationKinds: DOMAIN_KINDS.slice(), notCoveredOperationFamilies: ["object-creation", "object-deletion", "transformations", "drawing", "journal", "collaboration"] }
		};
		output.recentEvents = sessionRecentEvents(input.recentEvents, env.sessionElapsedMs);
		return output;
	}
	function sessionReportFilename(reportId){ return "scholasticad-session-report-" + (/^REPORT-[A-Z0-9]{6}$/.test(reportId || "") ? reportId : "REPORT-000000") + ".json"; }
	return { sanitizeText: sanitizeText, sanitizeUrl: sanitizeUrl, normalizeError: normalizeError, deduplicate: deduplicate, build: build, buildSessionReport: buildSessionReport, serialize: serialize, filename: filename, sessionReportFilename: sessionReportFilename, signature: signature };
});
