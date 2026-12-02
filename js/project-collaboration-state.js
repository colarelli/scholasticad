(function(root, factory){
	"use strict";
	var api = factory();
	if(typeof module === "object" && module.exports){ module.exports = api; }
	if(root){ root.ScholastiCADProjectCollaborationState = api; }
}(typeof self !== "undefined" ? self : this, function(){
	"use strict";

	var ALLOWED_INTERVALS = [10, 15, 20, 25, 30];
	var nextRuntimeId = 1;

	function copy(value){
		return JSON.parse(JSON.stringify(value));
	}

	function createInactiveState(){
		return {
			active: false,
			participants: [],
			assignments: { guide: null, review: null },
			reminderIntervalMinutes: 15,
			reminder: {
				elapsedVisibleMs: 0,
				visibleSegmentStartedAt: null,
				active: false
			},
			pendingExchange: null
		};
	}

	function validInterval(value){
		return ALLOWED_INTERVALS.indexOf(Number(value)) >= 0;
	}

	function validateParticipants(participants){
		if(!Array.isArray(participants) || participants.length < 2 || participants.length > 3){
			throw new Error("participants must contain two or three people");
		}
		var ids = {};
		participants.forEach(function(participant){
			if(!participant || participant.id === undefined || participant.id === null){
				throw new Error("participants require runtime ids");
			}
			var id = String(participant.id);
			if(ids[id]){ throw new Error("duplicate participant id"); }
			ids[id] = true;
		});
		return true;
	}

	function normalizeParticipantName(value, fallback){
		var normalized = String(value === undefined || value === null ? "" : value)
			.trim()
			.replace(/\s+/g, " ");
		if(!normalized){
			return {
				valid: true,
				value: String(fallback),
				usedFallback: true,
				error: null
			};
		}
		if(normalized.length > 22){
			return {
				valid: false,
				value: normalized,
				usedFallback: false,
				error: "too-long"
			};
		}
		return {
			valid: true,
			value: normalized,
			usedFallback: false,
			error: null
		};
	}

	function runtimeId(position, idFactory){
		if(typeof idFactory === "function"){ return String(idFactory(position)); }
		var value = "collab-" + Date.now().toString(36) + "-" + nextRuntimeId + "-" + position;
		nextRuntimeId += 1;
		return value;
	}

	function startPairSession(firstName, secondName, intervalMinutes, now, visible, idFactory){
		if(!validInterval(intervalMinutes)){ throw new Error("invalid reminder interval"); }
		var firstNameResult = normalizeParticipantName(firstName, "Persona 1");
		var secondNameResult = normalizeParticipantName(secondName, "Persona 2");
		if(!firstNameResult.valid){ throw new Error("participant 1 name must contain at most 22 characters"); }
		if(!secondNameResult.valid){ throw new Error("participant 2 name must contain at most 22 characters"); }
		var participants = [
			{ id: runtimeId(1, idFactory), displayName: firstNameResult.value },
			{ id: runtimeId(2, idFactory), displayName: secondNameResult.value }
		];
		validateParticipants(participants);
		return {
			active: true,
			participants: participants,
			assignments: {
				guide: participants[0].id,
				review: participants[1].id
			},
			reminderIntervalMinutes: Number(intervalMinutes),
			reminder: {
				elapsedVisibleMs: 0,
				visibleSegmentStartedAt: visible ? Number(now) : null,
				active: false
			},
			pendingExchange: null
		};
	}

	function thresholdMs(state){
		return Number(state.reminderIntervalMinutes) * 60 * 1000;
	}

	function elapsedVisibleMs(state, now){
		var elapsed = Number(state.reminder.elapsedVisibleMs) || 0;
		if(state.reminder.visibleSegmentStartedAt !== null){
			elapsed += Math.max(0, Number(now) - Number(state.reminder.visibleSegmentStartedAt));
		}
		return elapsed;
	}

	function getReminderRemainingMs(state, now, visible){
		var duration = Math.max(0, Number(state.reminderIntervalMinutes) * 60 * 1000);
		if(state.reminder.active){ return 0; }
		var elapsed = Number(state.reminder.elapsedVisibleMs) || 0;
		if(visible && state.reminder.visibleSegmentStartedAt !== null){
			elapsed += Math.max(0, Number(now) - Number(state.reminder.visibleSegmentStartedAt));
		}
		return Math.max(0, Math.min(duration, duration - elapsed));
	}

	function formatReminderRemainingMs(remainingMs){
		var safeRemainingMs = Math.max(0, Number(remainingMs) || 0);
		var totalSeconds = safeRemainingMs < 1000 ? 0 : Math.ceil(safeRemainingMs / 1000);
		var minutes = Math.floor(totalSeconds / 60);
		var seconds = totalSeconds % 60;
		return (minutes < 10 ? "0" : "") + minutes + ":" + (seconds < 10 ? "0" : "") + seconds;
	}

	function checkpoint(state, now, visible){
		var next = copy(state);
		if(!next.active){ return next; }
		next.reminder.elapsedVisibleMs = elapsedVisibleMs(state, now);
		next.reminder.visibleSegmentStartedAt = visible ? Number(now) : null;
		next.reminder.active = next.reminder.elapsedVisibleMs >= thresholdMs(next);
		return next;
	}

	function resetPeriod(state, now, visible){
		var next = copy(state);
		if(!next.active){ return next; }
		next.reminder = {
			elapsedVisibleMs: 0,
			visibleSegmentStartedAt: visible ? Number(now) : null,
			active: false
		};
		return next;
	}

	function continueSame(state, now, visible){
		return resetPeriod(state, now, visible);
	}

	function participantForRole(state, role){
		var participantId = state.assignments && state.assignments[role];
		for(var index = 0; index < state.participants.length; index += 1){
			if(state.participants[index].id === participantId){ return state.participants[index]; }
		}
		return null;
	}

	function participantIndexForRole(state, role){
		var participantId = state.assignments && state.assignments[role];
		for(var index = 0; index < state.participants.length; index += 1){
			if(state.participants[index].id === participantId){ return index; }
		}
		return -1;
	}

	function updateActivePairSession(state, guideName, reviewName, intervalMinutes, now, visible){
		if(!state || !state.active){ throw new Error("inactive collaboration session"); }
		if(!validInterval(intervalMinutes)){ throw new Error("invalid reminder interval"); }

		var guideIndex = participantIndexForRole(state, "guide");
		var reviewIndex = participantIndexForRole(state, "review");
		if(guideIndex < 0 || reviewIndex < 0){ throw new Error("invalid collaboration assignments"); }

		var guideResult = normalizeParticipantName(guideName, "Persona " + (guideIndex + 1));
		var reviewResult = normalizeParticipantName(reviewName, "Persona " + (reviewIndex + 1));
		if(!guideResult.valid){ throw new Error("guide name must contain at most 22 characters"); }
		if(!reviewResult.valid){ throw new Error("review name must contain at most 22 characters"); }

		var next = copy(state);
		next.participants[guideIndex].displayName = guideResult.value;
		next.participants[reviewIndex].displayName = reviewResult.value;

		var nextInterval = Number(intervalMinutes);
		if(nextInterval !== Number(state.reminderIntervalMinutes)){
			next.reminderIntervalMinutes = nextInterval;
			next.reminder = {
				elapsedVisibleMs: 0,
				visibleSegmentStartedAt: visible ? Number(now) : null,
				active: false
			};
		}
		return next;
	}

	function prepareExchange(state){
		var next = copy(state);
		if(!next.active){ throw new Error("inactive collaboration session"); }
		next.pendingExchange = {
			guide: next.assignments.review,
			review: next.assignments.guide
		};
		return next;
	}

	function exchangePreview(state){
		var pending = state.pendingExchange;
		if(!pending){ throw new Error("exchange is not pending"); }
		var previewState = copy(state);
		previewState.assignments = copy(pending);
		return {
			guide: participantForRole(previewState, "guide").displayName,
			review: participantForRole(previewState, "review").displayName
		};
	}

	function cancelExchange(state){
		var next = copy(state);
		next.pendingExchange = null;
		return next;
	}

	function confirmExchange(state, now, visible){
		if(!state.pendingExchange){ throw new Error("exchange is not pending"); }
		var next = copy(state);
		next.assignments = copy(next.pendingExchange);
		next.pendingExchange = null;
		return resetPeriod(next, now, visible);
	}

	function reset(){
		return createInactiveState();
	}

	return {
		ALLOWED_INTERVALS: ALLOWED_INTERVALS.slice(),
		createInactiveState: createInactiveState,
		validateParticipants: validateParticipants,
		normalizeParticipantName: normalizeParticipantName,
		startPairSession: startPairSession,
		elapsedVisibleMs: elapsedVisibleMs,
		getReminderRemainingMs: getReminderRemainingMs,
		formatReminderRemainingMs: formatReminderRemainingMs,
		checkpoint: checkpoint,
		continueSame: continueSame,
		participantForRole: participantForRole,
		updateActivePairSession: updateActivePairSession,
		prepareExchange: prepareExchange,
		exchangePreview: exchangePreview,
		cancelExchange: cancelExchange,
		confirmExchange: confirmExchange,
		reset: reset
	};
}));
