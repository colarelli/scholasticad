(function(root, factory){
	"use strict";
	var api = factory();
	if(typeof module === "object" && module.exports){ module.exports = api; }
	if(root){ root.ScholastiCADDiagnosticTrace = api; }
})(typeof window !== "undefined" ? window : globalThis, function(){
	"use strict";
	var EVENT_TYPES = ["app_ready", "new_project", "project_load", "project_save", "import", "export", "undo", "redo", "javascript_error", "domain_operation"];
	var FIELDS = ["result", "durationMs", "operation", "sourceArea", "objectCountRange", "sizeRange", "format", "reasonCode", "operationKind", "inputCountRange", "generatedMemberCountRange", "outputObjectCountRange", "axis", "isometryKind", "requestedOutputMode", "actualOutputMode", "fallbackApplied", "fallbackReasonCode"];
	var DOMAIN_KINDS = ["boolean_union", "boolean_subtract", "boolean_intersection", "isometry_create", "isometry_separate"];
	var COUNT_RANGES = ["0", "1", "2", "3-5", "6-10", "11-50", "51+"];
	var ENUM_FIELDS = {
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
	function copy(value){ return JSON.parse(JSON.stringify(value)); }
	function estimate(event){
		try { return JSON.stringify(event).length * 2; } catch(ignore) { return 0; }
	}
	function create(options){
		options = options || {};
		var now = typeof options.now === "function" ? options.now : function(){ return Date.now(); };
		var startedAt = Number(now()) || 0;
		var maxEvents = Math.max(1, Number(options.maxEvents) || 300);
		var maxBytes = Math.max(1, Number(options.maxBytes) || 256 * 1024);
		var events = [];
		var bytes = 0;
		var totalRecordedEvents = 0;
		var aggregates = {};
		var domainAggregates = {};
		var formatAggregates = { import: {}, export: {} };
		var lastUserOperation = "";
		function elapsedMs(){ return Math.max(0, Math.round((Number(now()) || startedAt) - startedAt)); }
		function sanitizeData(data){
			var safe = {};
			if(!data || typeof data !== "object" || Array.isArray(data)){ return safe; }
			FIELDS.forEach(function(field){
				var value = data[field];
				if(field === "fallbackApplied"){
					if(typeof value === "boolean"){ safe[field] = value; }
					return;
				}
				if(field === "durationMs"){
					if(typeof value === "number" && isFinite(value) && value >= 0){ safe[field] = Math.min(Math.round(value), 86400000); }
					return;
				}
				if(typeof value !== "string" || !ENUM_FIELDS[field] || ENUM_FIELDS[field].indexOf(value) < 0){ return; }
				safe[field] = value;
			});
			return safe;
		}
		function trim(){
			while(events.length > maxEvents || (bytes > maxBytes && events.length > 0)){
				bytes -= estimate(events.shift());
			}
			if(bytes < 0){ bytes = 0; }
		}
		function record(type, data){
			try {
				if(EVENT_TYPES.indexOf(type) < 0){ return false; }
				if(type === "domain_operation" && (!data || DOMAIN_KINDS.indexOf(data.operationKind) < 0)){ return false; }
				var event = { type: type, elapsedMs: elapsedMs() };
				var safe = sanitizeData(data);
				if(type === "domain_operation"){
					if(safe.operationKind !== "isometry_create"){
						delete safe.isometryKind; delete safe.generatedMemberCountRange; delete safe.requestedOutputMode; delete safe.actualOutputMode; delete safe.fallbackApplied; delete safe.fallbackReasonCode;
					}
					if(safe.operationKind.indexOf("boolean_") === 0){ delete safe.axis; }
				}
				FIELDS.forEach(function(field){ if(Object.prototype.hasOwnProperty.call(safe, field)){ event[field] = safe[field]; } });
				var eventBytes = estimate(event);
				if(eventBytes > maxBytes){ return false; }
				events.push(event);
				bytes += eventBytes;
				totalRecordedEvents += 1;
				var aggregate = aggregates[type] || { total: 0, success: 0, failure: 0, cancelled: 0, unknown: 0, durationCount: 0, durationTotalMs: 0, durationMaximumMs: 0 };
				aggregate.total += 1;
				var result = event.result === "success" || event.result === "failure" || event.result === "cancelled" ? event.result : "unknown";
				aggregate[result] += 1;
				if(typeof event.durationMs === "number"){
					aggregate.durationCount += 1;
					aggregate.durationTotalMs += event.durationMs;
					aggregate.durationMaximumMs = Math.max(aggregate.durationMaximumMs, event.durationMs);
				}
				aggregates[type] = aggregate;
				if(type === "domain_operation"){
					var domain = domainAggregates[event.operationKind] || { total: 0, success: 0, failure: 0, cancelled: 0, unknown: 0, durationCount: 0, durationTotalMs: 0, durationMaximumMs: 0, inputCountRanges: {}, generatedMemberCountRanges: {}, outputObjectCountRanges: {}, axes: {}, isometryKinds: {}, requestedOutputModes: {}, actualOutputModes: {}, fallbackApplied: { true: 0, false: 0 }, fallbackReasons: {}, failureReasons: {} };
					domain.total += 1; domain[result] += 1;
					if(typeof event.durationMs === "number"){ domain.durationCount += 1; domain.durationTotalMs += event.durationMs; domain.durationMaximumMs = Math.max(domain.durationMaximumMs, event.durationMs); }
					[["inputCountRange","inputCountRanges"],["generatedMemberCountRange","generatedMemberCountRanges"],["outputObjectCountRange","outputObjectCountRanges"],["axis","axes"],["isometryKind","isometryKinds"],["requestedOutputMode","requestedOutputModes"],["actualOutputMode","actualOutputModes"],["fallbackReasonCode","fallbackReasons"]].forEach(function(pair){ var value = event[pair[0]]; if(value){ domain[pair[1]][value] = (domain[pair[1]][value] || 0) + 1; } });
					if(typeof event.fallbackApplied === "boolean"){ domain.fallbackApplied[String(event.fallbackApplied)] += 1; }
					if(result === "failure" && event.reasonCode){ domain.failureReasons[event.reasonCode] = (domain.failureReasons[event.reasonCode] || 0) + 1; }
					domainAggregates[event.operationKind] = domain;
				}
				if((type === "import" || type === "export") && event.format){
					var format = formatAggregates[type][event.format] || { total: 0, success: 0, failure: 0, cancelled: 0, unknown: 0 };
					format.total += 1; format[result] += 1; formatAggregates[type][event.format] = format;
				}
				if(type !== "app_ready" && type !== "javascript_error"){ lastUserOperation = type; }
				trim();
				return true;
			} catch(ignore){ return false; }
		}
		return {
			record: record,
			snapshot: function(){ try { return copy(events); } catch(ignore){ return []; } },
			reset: function(){ events = []; bytes = 0; totalRecordedEvents = 0; aggregates = {}; domainAggregates = {}; formatAggregates = { import: {}, export: {} }; lastUserOperation = ""; },
			elapsedMs: elapsedMs,
			approximateBytes: function(){ return bytes; },
			summary: function(){
				var eventsByType = {}, durationsByType = {};
				EVENT_TYPES.forEach(function(type){
					var item = aggregates[type];
					if(!item || item.total === 0){ return; }
					eventsByType[type] = { total: item.total, success: item.success, failure: item.failure, cancelled: item.cancelled, unknown: item.unknown };
					if(item.durationCount > 0){ durationsByType[type] = { count: item.durationCount, totalDurationMs: item.durationTotalMs, maximumDurationMs: item.durationMaximumMs }; }
				});
				return copy({ totalRecordedEvents: totalRecordedEvents, retainedRecentEventCount: events.length, eventsByType: eventsByType, durationsByType: durationsByType, lastUserOperation: lastUserOperation, domainOperations: domainAggregates, formats: formatAggregates });
			}
		};
	}
	return {
		create: create,
		allowedEventTypes: function(){ return EVENT_TYPES.slice(); },
		allowedFields: function(){ return FIELDS.slice(); }
	};
});
