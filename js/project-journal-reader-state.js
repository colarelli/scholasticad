(function(root, factory){
	var api = factory();
	if(typeof module === "object" && module.exports){ module.exports = api; }
	if(root){ root.ScholastiCADProjectJournalReaderState = api; }
}(typeof window !== "undefined" ? window : this, function(){
	"use strict";

	function entryTime(entry){
		var value = entry && entry.createdAt ? new Date(entry.createdAt).getTime() : NaN;
		return isFinite(value) ? value : Number.POSITIVE_INFINITY;
	}

	function authorLabel(entry){
		var authors = entry && Array.isArray(entry.authors) ? entry.authors.filter(function(author){
			return typeof author === "string" && author.trim();
		}).map(function(author){ return author.trim(); }) : [];
		return authors.length ? authors.join(", ") : "Autore non indicato";
	}

	function hasValidCreatedAt(entry){
		if(!entry || entry.createdAt === undefined || entry.createdAt === null || entry.createdAt === ""){
			return false;
		}
		return isFinite(new Date(entry.createdAt).getTime());
	}

	function chronologicalEntries(entries){
		return (Array.isArray(entries) ? entries : []).map(function(entry, index){
			return { entry: entry, index: index, time: entryTime(entry) };
		}).sort(function(left, right){
			if(left.time !== right.time){ return left.time - right.time; }
			return left.index - right.index;
		}).map(function(item){ return item.entry; });
	}

	function initialIndex(entries){
		return Array.isArray(entries) && entries.length ? 0 : -1;
	}

	function clampIndex(index, total){
		total = Math.max(0, Number(total) || 0);
		if(!total){ return -1; }
		index = Number(index);
		if(!isFinite(index)){ index = 0; }
		return Math.max(0, Math.min(total - 1, Math.floor(index)));
	}

	function canGoPrevious(index, total){
		return total > 0 && clampIndex(index, total) > 0;
	}

	function canGoNext(index, total){
		return total > 0 && clampIndex(index, total) < total - 1;
	}

	function previousIndex(index, total){
		return clampIndex(clampIndex(index, total) - 1, total);
	}

	function nextIndex(index, total){
		return clampIndex(clampIndex(index, total) + 1, total);
	}

	function firstIndex(total){
		return total > 0 ? 0 : -1;
	}

	function lastIndex(total){
		return total > 0 ? total - 1 : -1;
	}

	function resetState(){
		return { open: false, index: -1, entries: [] };
	}

	return {
		authorLabel: authorLabel,
		hasValidCreatedAt: hasValidCreatedAt,
		chronologicalEntries: chronologicalEntries,
		initialIndex: initialIndex,
		clampIndex: clampIndex,
		canGoPrevious: canGoPrevious,
		canGoNext: canGoNext,
		previousIndex: previousIndex,
		nextIndex: nextIndex,
		firstIndex: firstIndex,
		lastIndex: lastIndex,
		resetState: resetState
	};
}));
