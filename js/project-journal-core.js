(function(root, factory){
	var api = factory();
	if(typeof module === "object" && module.exports){ module.exports = api; }
	if(root){ root.ScholastiCADProjectJournal = api; }
}(typeof window !== "undefined" ? window : this, function(){
	"use strict";

	function trim(value){ return String(value || "").trim(); }

	function normalizeAuthors(authors){
		var seen = {};
		return (Array.isArray(authors) ? authors : []).map(trim).filter(function(name){
			var key = name.toLocaleLowerCase();
			if(!name || seen[key]){ return false; }
			seen[key] = true;
			return true;
		});
	}

	function validateDraft(draft){
		var authors = normalizeAuthors(draft && draft.authors);
		var hasContent = !!(trim(draft && draft.text) || (draft && draft.image && draft.image.dataUrl) || (draft && draft.audio && draft.audio.dataUrl));
		return {
			valid: authors.length > 0 && hasContent,
			authors: authors,
			errors: {
				authors: authors.length ? "" : "Indica almeno un autore.",
				content: hasContent ? "" : "Aggiungi testo, audio o un'immagine."
			},
			errorCodes: {
				authors: authors.length ? null : "AUTHORS_REQUIRED",
				content: hasContent ? null : "CONTENT_REQUIRED"
			}
		};
	}

	function createEntry(draft, options){
		var result = validateDraft(draft);
		if(!result.valid){ return { entry: null, validation: result }; }
		options = options || {};
		var now = options.now || new Date();
		var entry = {
			id: options.id || ("journal-" + now.getTime() + "-" + Math.random().toString(36).slice(2, 9)),
			createdAt: now.toISOString(),
			authors: result.authors,
			text: trim(draft.text),
			image: draft.image || null,
			audio: draft.audio || null,
			spjSnapshot: draft.spjSnapshot || null
		};
		return { entry: entry, validation: result };
	}

	function newestFirst(entries){
		return (Array.isArray(entries) ? entries.slice() : []).sort(function(a, b){
			return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
		});
	}

	function validDataUrl(value, mediaPrefix){
		return typeof value === "string" && new RegExp("^data:" + mediaPrefix + "/[a-z0-9.+-]+(?:;[a-z0-9.+-]+=[^;,]+)*;base64,", "i").test(value);
	}

	function dataUrlMimeType(value){
		var match = /^data:([^;,]+)[;,]/i.exec(String(value || ""));
		return match ? match[1].toLowerCase() : "";
	}

	function normalizeImage(image){
		if(!image || typeof image !== "object" || !validDataUrl(image.dataUrl, "image")){ return null; }
		var normalized = {
			dataUrl: image.dataUrl,
			mimeType: dataUrlMimeType(image.dataUrl),
			sizeBytes: utf8Bytes(image.dataUrl)
		};
		var originalName = trim(image.originalName);
		var legacyName = trim(image.name);
		if(originalName){ normalized.originalName = originalName; }
		if(legacyName){ normalized.name = legacyName; }
		if(image.source === "upload" || image.source === "canvas-capture"){ normalized.source = image.source; }
		var width = Number(image.width);
		var height = Number(image.height);
		if(isFinite(width) && isFinite(height) && width > 0 && height > 0){
			normalized.width = Math.floor(width);
			normalized.height = Math.floor(height);
		}
		return normalized;
	}

	function normalizeEntry(entry){
		if(!entry || typeof entry !== "object"){ return null; }
		var authors = normalizeAuthors((Array.isArray(entry.authors) ? entry.authors : []).filter(function(author){ return typeof author === "string"; }));
		var date = new Date(entry.createdAt);
		if(!authors.length || !entry.createdAt || isNaN(date.getTime())){ return null; }
		var text = trim(entry.text);
		var image = normalizeImage(entry.image);
		var audio = entry.audio && validDataUrl(entry.audio.dataUrl, "audio") ? {
			dataUrl: entry.audio.dataUrl,
			mimeType: trim(entry.audio.mimeType),
			durationSeconds: Math.max(0, Number(entry.audio.durationSeconds) || 0)
		} : null;
		if(!text && !image && !audio){ return null; }
		return {
			id: typeof entry.id === "string" && trim(entry.id) ? trim(entry.id) : "journal-loaded-" + date.getTime(),
			createdAt: date.toISOString(),
			authors: authors,
			text: text,
			image: image,
			audio: audio,
			spjSnapshot: typeof entry.spjSnapshot === "string" ? entry.spjSnapshot : null
		};
	}

	function normalizeEntries(entries){
		var ids = {};
		return newestFirst((Array.isArray(entries) ? entries : []).map(normalizeEntry).filter(function(entry){
			if(!entry || ids[entry.id]){ return false; }
			ids[entry.id] = true;
			return true;
		}));
	}

	function utf8Bytes(value){
		var textValue = typeof value === "string" ? value : JSON.stringify(value);
		if(typeof TextEncoder !== "undefined"){ return new TextEncoder().encode(textValue).length; }
		return unescape(encodeURIComponent(textValue)).length;
	}

	function checkBudget(projectData, maxBytes){
		var bytes = utf8Bytes(projectData);
		return { valid: bytes <= maxBytes, bytes: bytes, maxBytes: maxBytes };
	}

	function analyzeEntryBudget(baseProject, candidateProject, entry, limits){
		limits = limits || {};
		var baseProjectBytes = utf8Bytes(baseProject);
		var candidateProjectBytes = utf8Bytes(candidateProject);
		var metrics = {
			baseProjectBytes: baseProjectBytes,
			candidateProjectBytes: candidateProjectBytes,
			entryDeltaBytes: Math.max(0, candidateProjectBytes - baseProjectBytes),
			snapshotBytes: entry && typeof entry.spjSnapshot === "string" ? utf8Bytes(entry.spjSnapshot) : 0,
			imageBytes: entry && entry.image && typeof entry.image.dataUrl === "string" ? utf8Bytes(entry.image.dataUrl) : 0,
			audioBytes: entry && entry.audio && typeof entry.audio.dataUrl === "string" ? utf8Bytes(entry.audio.dataUrl) : 0
		};
		var result = { valid: true, code: null, message: "", canSaveWithoutSnapshot: false, metrics: metrics };
		if(metrics.imageBytes > (limits.maxImageBytes || Infinity)){
			return Object.assign(result, { valid: false, code: "IMAGE_TOO_LARGE", message: "L'immagine allegata è troppo grande. Rimuovila o scegline una più piccola." });
		}
		if(metrics.audioBytes > (limits.maxAudioBytes || Infinity)){
			return Object.assign(result, { valid: false, code: "AUDIO_TOO_LARGE", message: "L'audio allegato è troppo grande. Rimuovilo o registra una traccia più breve." });
		}
		if(metrics.snapshotBytes > (limits.maxSnapshotBytes || Infinity)){
			return Object.assign(result, { valid: false, code: "SNAPSHOT_TOO_LARGE", message: "Lo snapshot SPJ è troppo grande. Deseleziona lo snapshot per salvare comunque la voce.", canSaveWithoutSnapshot: true });
		}
		var hasAttachments = metrics.imageBytes > 0 || metrics.audioBytes > 0 || metrics.snapshotBytes > 0;
		if(hasAttachments && metrics.entryDeltaBytes > (limits.maxEntryDeltaBytes || Infinity)){
			return Object.assign(result, {
				valid: false,
				code: "ENTRY_DELTA_TOO_LARGE",
				message: baseProjectBytes > (limits.largeProjectBytes || Infinity)
					? "Il progetto era già grande; sono gli allegati della nuova voce a superare il limite. Rimuovi immagine, audio o snapshot."
					: "Gli allegati della nuova voce superano il limite. Rimuovi immagine, audio o snapshot."
			});
		}
		return result;
	}

	function createPersistenceController(){
		var pending = false;
		return {
			isPending: function(){ return pending; },
			save: function(entry, persist, done){
				if(pending){ return false; }
				pending = true;
				var finished = false;
				function finish(error){
					if(finished){ return; }
					finished = true;
					pending = false;
					if(done){ done(error || null, error ? null : entry); }
				}
				try {
					var result = persist(finish);
					if(result === false && !finished){
						var unavailable = new Error("JOURNAL_SAVE_UNAVAILABLE");
						unavailable.code = "JOURNAL_SAVE_UNAVAILABLE";
						finish(unavailable);
					}
				} catch(error){ finish(error); }
				return true;
			}
		};
	}

	function prepareEntry(draft, buildSnapshot, options){
		var normalizedDraft = {
			text: trim(draft && draft.text),
			authors: normalizeAuthors(draft && draft.authors),
			image: draft && draft.image || null,
			audio: draft && draft.audio || null,
			attachSpj: !!(draft && draft.attachSpj),
			spjSnapshot: null
		};
		var validation = validateDraft(normalizedDraft);
		if(!validation.valid){ return { entry: null, validation: validation, error: null }; }
		if(normalizedDraft.attachSpj){
			try { normalizedDraft.spjSnapshot = JSON.stringify(buildSnapshot()); }
			catch(error){ return { entry: null, validation: validation, error: error }; }
		}
		var created = createEntry(normalizedDraft, options);
		return { entry: created.entry, validation: created.validation, error: null };
	}

	function prepareImportedEntries(parsedData){
		if(!Array.isArray(parsedData) && !(parsedData && typeof parsedData === "object" && Array.isArray(parsedData.objects))){
			throw new Error("Formato file SPJ non valido");
		}
		return normalizeEntries(parsedData && parsedData.journalEntries || []);
	}

	function createImportJournalGuard(previousEntries, importedEntries){
		return {
			commit: function(target){ target.projectJournalEntries = importedEntries; },
			rollback: function(target){ target.projectJournalEntries = previousEntries; }
		};
	}

	return {
		normalizeAuthors: normalizeAuthors,
		validateDraft: validateDraft,
		createEntry: createEntry,
		newestFirst: newestFirst,
		normalizeEntry: normalizeEntry,
		normalizeEntries: normalizeEntries,
		normalizeImage: normalizeImage,
		utf8Bytes: utf8Bytes,
		checkBudget: checkBudget,
		analyzeEntryBudget: analyzeEntryBudget,
		createPersistenceController: createPersistenceController,
		prepareEntry: prepareEntry,
		prepareImportedEntries: prepareImportedEntries,
		createImportJournalGuard: createImportJournalGuard
	};
}));
