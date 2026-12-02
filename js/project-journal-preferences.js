(function(root, factory){
	if(typeof module === "object" && module.exports){
		module.exports = factory();
	}else{
		root.ScholastiCADProjectJournalPreferences = factory();
	}
})(typeof self !== "undefined" ? self : this, function(){
	"use strict";

	var STORAGE_KEY = "scholasticad.journalRecoverableCopiesEnabled";
	var REMINDER_INTERVAL_STORAGE_KEY = "scholasticad.journalReminderIntervalMinutes";
	var DEFAULT_REMINDER_INTERVAL_MINUTES = 30;
	var ALLOWED_REMINDER_INTERVAL_MINUTES = Object.freeze([10, 15, 30, 45, 60, 90]);

	function normalizeReminderIntervalMinutes(value){
		if(typeof value === "string" && value.trim() !== ""){
			value = Number(value);
		}
		if(
			typeof value !== "number" ||
			!isFinite(value) ||
			ALLOWED_REMINDER_INTERVAL_MINUTES.indexOf(value) === -1
		){
			return DEFAULT_REMINDER_INTERVAL_MINUTES;
		}
		return value;
	}

	function read(storage){
		if(!storage || typeof storage.getItem !== "function"){ return false; }
		try{
			return storage.getItem(STORAGE_KEY) === "true";
		}catch(error){
			return false;
		}
	}

	function readReminderIntervalMinutes(storage){
		if(!storage || typeof storage.getItem !== "function"){
			return DEFAULT_REMINDER_INTERVAL_MINUTES;
		}
		try{
			return normalizeReminderIntervalMinutes(storage.getItem(REMINDER_INTERVAL_STORAGE_KEY));
		}catch(error){
			return DEFAULT_REMINDER_INTERVAL_MINUTES;
		}
	}

	function persist(storage, enabled){
		var normalized = enabled === true;
		if(!storage || typeof storage.setItem !== "function"){
			return { enabled: false, persisted: false };
		}
		try{
			storage.setItem(STORAGE_KEY, normalized ? "true" : "false");
			return { enabled: normalized, persisted: true };
		}catch(error){
			return { enabled: false, persisted: false };
		}
	}

	function persistReminderIntervalMinutes(storage, value){
		if(!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function"){
			return {
				reminderIntervalMinutes: DEFAULT_REMINDER_INTERVAL_MINUTES,
				persisted: false,
				changed: false
			};
		}
		var previous = readReminderIntervalMinutes(storage);
		var normalized = normalizeReminderIntervalMinutes(value);
		var changed = previous !== normalized;
		if(!changed){
			return {
				reminderIntervalMinutes: previous,
				persisted: true,
				changed: false
			};
		}
		try{
			storage.setItem(REMINDER_INTERVAL_STORAGE_KEY, String(normalized));
			return {
				reminderIntervalMinutes: normalized,
				persisted: true,
				changed: true
			};
		}catch(error){
			return {
				reminderIntervalMinutes: readReminderIntervalMinutes(storage),
				persisted: false,
				changed: false
			};
		}
	}

	function reminderIntervalChanged(previousValue, confirmedValue){
		return normalizeReminderIntervalMinutes(previousValue) !==
			normalizeReminderIntervalMinutes(confirmedValue);
	}

	function reminderIntervalMilliseconds(value){
		return normalizeReminderIntervalMinutes(value) * 60 * 1000;
	}

	function shouldAttachSnapshot(enabled, attachSpj){
		return enabled === true && attachSpj === true;
	}

	return {
		STORAGE_KEY: STORAGE_KEY,
		REMINDER_INTERVAL_STORAGE_KEY: REMINDER_INTERVAL_STORAGE_KEY,
		DEFAULT_REMINDER_INTERVAL_MINUTES: DEFAULT_REMINDER_INTERVAL_MINUTES,
		ALLOWED_REMINDER_INTERVAL_MINUTES: ALLOWED_REMINDER_INTERVAL_MINUTES,
		normalizeReminderIntervalMinutes: normalizeReminderIntervalMinutes,
		read: read,
		readReminderIntervalMinutes: readReminderIntervalMinutes,
		persist: persist,
		persistReminderIntervalMinutes: persistReminderIntervalMinutes,
		reminderIntervalChanged: reminderIntervalChanged,
		reminderIntervalMilliseconds: reminderIntervalMilliseconds,
		shouldAttachSnapshot: shouldAttachSnapshot
	};
});
