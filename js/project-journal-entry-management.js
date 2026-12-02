(function(root, factory){
	if(typeof module === "object" && module.exports){
		module.exports = factory();
	}else{
		root.ScholastiCADProjectJournalEntryManagement = factory();
	}
}(typeof self !== "undefined" ? self : this, function(){
	"use strict";

	var EDITABLE_FIELDS = ["text", "authors", "image", "audio"];

	function entryId(value){
		if(value === undefined || value === null){ return null; }
		value = String(value);
		return value ? value : null;
	}

	function createState(){
		return { mutableEntryId: null, editingEntryId: null };
	}

	function copyState(state){
		return {
			mutableEntryId: entryId(state && state.mutableEntryId),
			editingEntryId: entryId(state && state.editingEntryId)
		};
	}

	function reset(){
		return createState();
	}

	function markCreated(state, id){
		id = entryId(id);
		return id ? { mutableEntryId: id, editingEntryId: null } : copyState(state);
	}

	function canMutate(state, id){
		id = entryId(id);
		return !!id && entryId(state && state.mutableEntryId) === id;
	}

	function beginEdit(state, id){
		var current = copyState(state);
		if(!canMutate(current, id)){
			return { accepted: false, state: current };
		}
		current.editingEntryId = entryId(id);
		return { accepted: true, state: current };
	}

	function cancelEdit(state){
		var current = copyState(state);
		current.editingEntryId = null;
		return current;
	}

	function completeEdit(state, id){
		var current = copyState(state);
		id = entryId(id);
		if(!canMutate(current, id) || current.editingEntryId !== id){
			return { accepted: false, state: current };
		}
		current.editingEntryId = null;
		return { accepted: true, state: current };
	}

	function completeDelete(state, id){
		var current = copyState(state);
		if(!canMutate(current, id)){
			return { accepted: false, state: current };
		}
		return { accepted: true, state: createState() };
	}

	function afterProjectTransition(state, succeeded){
		return succeeded ? createState() : copyState(state);
	}

	function replaceEntry(entries, id, patch){
		var source = Array.isArray(entries) ? entries : [];
		id = entryId(id);
		var found = false;
		var output = source.map(function(entry){
			if(found || !entry || entryId(entry.id) !== id){ return entry; }
			found = true;
			var replacement = Object.assign({}, entry);
			EDITABLE_FIELDS.forEach(function(field){
				if(patch && Object.prototype.hasOwnProperty.call(patch, field)){
					replacement[field] = patch[field];
				}
			});
			replacement.id = entry.id;
			replacement.createdAt = entry.createdAt;
			if(Object.prototype.hasOwnProperty.call(entry, "spjSnapshot")){
				replacement.spjSnapshot = entry.spjSnapshot;
			}
			return replacement;
		});
		return { accepted: found, entries: found ? output : source.slice() };
	}

	function removeEntry(entries, id){
		var source = Array.isArray(entries) ? entries : [];
		id = entryId(id);
		var found = false;
		var removedEntry = null;
		var output = source.filter(function(entry){
			if(!found && entry && entryId(entry.id) === id){
				found = true;
				removedEntry = entry;
				return false;
			}
			return true;
		});
		return {
			accepted: found,
			entries: found ? output : source.slice(),
			removedEntry: removedEntry
		};
	}

	return {
		EDITABLE_FIELDS: EDITABLE_FIELDS.slice(),
		createState: createState,
		reset: reset,
		markCreated: markCreated,
		canMutate: canMutate,
		beginEdit: beginEdit,
		cancelEdit: cancelEdit,
		completeEdit: completeEdit,
		completeDelete: completeDelete,
		afterProjectTransition: afterProjectTransition,
		replaceEntry: replaceEntry,
		removeEntry: removeEntry
	};
}));
