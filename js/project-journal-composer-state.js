(function(root, factory){
	if(typeof module === "object" && module.exports){
		module.exports = factory();
	}else{
		root.ScholastiCADProjectJournalComposerState = factory();
	}
})(typeof self !== "undefined" ? self : this, function(){
	"use strict";

	function hasMeaningfulDraft(draft){
		if(!draft || typeof draft !== "object"){ return false; }
		if(typeof draft.text === "string" && draft.text.trim()){ return true; }
		if(typeof draft.authorInput === "string" && draft.authorInput.trim()){ return true; }
		if(Array.isArray(draft.authors) && draft.authors.length > 0){ return true; }
		if(draft.image){ return true; }
		if(draft.audio){ return true; }
		return draft.attachSpj === true;
	}

	function shouldExpandOnOpen(entries, draft){
		return !Array.isArray(entries) || entries.length === 0 || hasMeaningfulDraft(draft);
	}

	function canCollapse(state){
		state = state || {};
		if(state.journalSaving){ return false; }
		if(state.journalImageState === "processing"){ return false; }
		if(
			state.journalAudioState === "requesting" ||
			state.journalAudioState === "recording" ||
			state.journalAudioState === "processing"
		){ return false; }
		if(
			state.journalCaptureState === "aiming" ||
			state.journalCaptureState === "capturing"
		){ return false; }
		return true;
	}

	return {
		hasMeaningfulDraft: hasMeaningfulDraft,
		shouldExpandOnOpen: shouldExpandOnOpen,
		canCollapse: canCollapse
	};
});
