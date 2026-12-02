/**
 * Shared ScholastiCAD Isometrie debug logger.
 *
 * Base flag:
 *   window.SCHOLASTICAD_ISOMETRIE_DEBUG = true
 *
 * Verbose transform trace:
 *   window.SCHOLASTICAD_ISOMETRIE_TRACE_TRANSFORMS = true
 */
(function(root) {
	"use strict";

	if(!root) {
		return;
	}

	function ensureLog() {
		if(!root.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG) {
			root.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG = [];
		}
		return root.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG;
	}

	if(!root.logScholastiCADIsometrieDebugEvent) {
		root.logScholastiCADIsometrieDebugEvent = function(eventName, payload) {
			if(root.SCHOLASTICAD_ISOMETRIE_DEBUG !== true) {
				return null;
			}
			var entry = {
				event: eventName,
				time: new Date().toISOString(),
				payload: payload || {}
			};
			ensureLog().push(entry);
			if(root.SCHOLASTICAD_ISOMETRIE_TRACE_TRANSFORMS === true && root.console && root.console.log) {
				root.console.log("[IsometrieDebug]", eventName, entry);
			}
			return entry;
		};
	}

	if(!root.clearScholastiCADIsometrieDebugLog) {
		root.clearScholastiCADIsometrieDebugLog = function() {
			root.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG = [];
			return root.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG;
		};
	}

	if(!root.downloadScholastiCADIsometrieDebugLog) {
		root.downloadScholastiCADIsometrieDebugLog = function() {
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
					flag: "SCHOLASTICAD_ISOMETRIE_DEBUG",
					debugEnabled: root.SCHOLASTICAD_ISOMETRIE_DEBUG === true,
					traceTransformsEnabled: root.SCHOLASTICAD_ISOMETRIE_TRACE_TRANSFORMS === true
				},
				events: root.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG || []
			};
			if(typeof Blob === "undefined" || !root.URL || !root.document) {
				return payload;
			}
			var blob = new Blob([JSON.stringify(payload, null, 2)], {type: "application/json"});
			var url = URL.createObjectURL(blob);
			var link = document.createElement("a");
			link.href = url;
			link.download = "scholasticad-isometrie-debug-" + stamp + ".json";
			document.body.appendChild(link);
			link.click();
			document.body.removeChild(link);
			URL.revokeObjectURL(url);
			return payload;
		};
	}
})(typeof window !== "undefined" ? window : global);
