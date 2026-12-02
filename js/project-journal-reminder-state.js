(function(root, factory){
	var api = factory();
	if(typeof module === "object" && module.exports){ module.exports = api; }
	if(root){ root.ScholastiCADProjectJournalReminderState = api; }
}(typeof window !== "undefined" ? window : this, function(){
	"use strict";

	var SCHEMA_VERSION = 1;
	var STORAGE_KEY = "sugarcad.journalReminder.v1";
	var THRESHOLD_MS = 30 * 60 * 1000;

	function finiteNonNegative(value){
		return typeof value === "number" && isFinite(value) && value >= 0;
	}

	function normalizeNow(now){
		return finiteNonNegative(now) ? now : 0;
	}

	function normalizeThreshold(thresholdMs){
		return finiteNonNegative(thresholdMs) && thresholdMs > 0 ? thresholdMs : THRESHOLD_MS;
	}

	function copyState(state){
		return {
			elapsedVisibleMs: state.elapsedVisibleMs,
			visibleSegmentStartedAt: state.visibleSegmentStartedAt,
			reminderActive: state.reminderActive
		};
	}

	function isValidState(state){
		return !!(
			state &&
			finiteNonNegative(state.elapsedVisibleMs) &&
			(state.visibleSegmentStartedAt === null || finiteNonNegative(state.visibleSegmentStartedAt)) &&
			typeof state.reminderActive === "boolean"
		);
	}

	function reset(now, visible){
		now = normalizeNow(now);
		return {
			elapsedVisibleMs: 0,
			visibleSegmentStartedAt: visible ? now : null,
			reminderActive: false
		};
	}

	function elapsedAt(state, now){
		if(!isValidState(state)){ return 0; }
		now = normalizeNow(now);
		var segment = state.visibleSegmentStartedAt === null
			? 0
			: Math.max(0, now - state.visibleSegmentStartedAt);
		return state.elapsedVisibleMs + segment;
	}

	function advance(state, now, thresholdMs){
		if(!isValidState(state)){ return reset(now, false); }
		var next = copyState(state);
		next.reminderActive = next.reminderActive || elapsedAt(next, now) >= normalizeThreshold(thresholdMs);
		return next;
	}

	function resume(state, now, thresholdMs){
		if(!isValidState(state)){ state = reset(now, false); }
		var next = advance(state, now, thresholdMs);
		if(next.visibleSegmentStartedAt === null){ next.visibleSegmentStartedAt = normalizeNow(now); }
		return next;
	}

	function pause(state, now, thresholdMs){
		if(!isValidState(state)){ return reset(now, false); }
		var next = {
			elapsedVisibleMs: elapsedAt(state, now),
			visibleSegmentStartedAt: null,
			reminderActive: state.reminderActive
		};
		next.reminderActive = next.reminderActive ||
			next.elapsedVisibleMs >= normalizeThreshold(thresholdMs);
		return next;
	}

	function checkpoint(state, now, visible, thresholdMs){
		var paused = pause(state, now, thresholdMs);
		return visible ? resume(paused, now, thresholdMs) : paused;
	}

	function serialize(state){
		if(!isValidState(state)){ return null; }
		return JSON.stringify({
			schemaVersion: SCHEMA_VERSION,
			elapsedVisibleMs: state.elapsedVisibleMs,
			visibleSegmentStartedAt: state.visibleSegmentStartedAt,
			reminderActive: state.reminderActive
		});
	}

	function shouldRestore(navigationType){
		return navigationType === "reload";
	}

	function restore(serialized, now, visible, navigationType, thresholdMs){
		if(!shouldRestore(navigationType) || typeof serialized !== "string"){
			return reset(now, visible);
		}
		try{
			var parsed = JSON.parse(serialized);
			if(parsed.schemaVersion !== SCHEMA_VERSION || !isValidState(parsed)){
				return reset(now, visible);
			}
			var restored = pause(parsed, now, thresholdMs);
			return visible ? resume(restored, now, thresholdMs) : restored;
		}catch(error){
			return reset(now, visible);
		}
	}

	function resetAfterConfirmedEvent(state, confirmed, now, visible){
		return confirmed ? reset(now, visible) : (isValidState(state) ? copyState(state) : reset(now, visible));
	}

	return {
		SCHEMA_VERSION: SCHEMA_VERSION,
		STORAGE_KEY: STORAGE_KEY,
		THRESHOLD_MS: THRESHOLD_MS,
		isValidState: isValidState,
		reset: reset,
		elapsedAt: elapsedAt,
		advance: advance,
		resume: resume,
		pause: pause,
		checkpoint: checkpoint,
		serialize: serialize,
		shouldRestore: shouldRestore,
		restore: restore,
		resetAfterConfirmedEvent: resetAfterConfirmedEvent
	};
}));
