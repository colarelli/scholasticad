/**   Software di modellazione 3D ScholastiCAD
 *    
 *    ScholastiCAD - Copyright (C) 2026 Stefano Colarelli - stefano.colarelli@educational.city
 *    Licenza: GNU Affero General Public License v3
 *    Vedi LIBRERIE_E_LICENZE.md per dettagli completi su licenze e riferimenti
 *
 *    This program is free software: you can redistribute it and/or modify
 *    it under the terms of the GNU Affero General Public License as
 *    published by the Free Software Foundation, either version 3 of the
 *    License, or (at your option) any later version.
 *
 *    This program is distributed in the hope that it will be useful,
 *    but WITHOUT ANY WARRANTY; without even the implied warranty of
 *    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *    GNU Affero General Public License for more details.
 *
 *    You should have received a copy of the GNU Affero General Public License
 *    along with this program.  If not, see <http://www.gnu.org/licenses/>.
**/

/**
 * Storage Manager per ScholastiCAD
 * Gestisce salvataggio/caricamento con fallback automatico:
 * - localStorage per progetti piccoli (<4MB)
 * - IndexedDB per progetti grandi (>=4MB)
 * Mantiene compatibilità con formato SPJ esistente
 */

(function() {
	'use strict';
	
	var STORAGE_PREFIX = 'scholasticad_';
	var DB_NAME = 'scholasticad_db';
	var DB_VERSION = 1;
	var STORE_NAME = 'projects';
	var MAX_LOCALSTORAGE_SIZE = 4 * 1024 * 1024; // 4MB in bytes
	
	var db = null;
	
	// What this page has left in localStorage with its last save. Another tab that saves, even one with an earlier version
	// of the CAD, replaces it or takes it away.
	var lastSave = null;
	
	function leave(value) {
		localStorage.setItem(STORAGE_PREFIX + 'autosave', value);
		lastSave = value;
	}
	
	// Inizializza IndexedDB
	function initDB() {
		return new Promise(function(resolve, reject) {
			if(db) {
				resolve(db);
				return;
			}
			
			if(!window.indexedDB) {
				reject(new Error('IndexedDB non supportato'));
				return;
			}
			
			var request = indexedDB.open(DB_NAME, DB_VERSION);
			
			request.onerror = function() {
				reject(request.error);
			};
			
			request.onsuccess = function() {
				db = request.result;
				resolve(db);
			};
			
			request.onupgradeneeded = function(event) {
				var db = event.target.result;
				if(!db.objectStoreNames.contains(STORE_NAME)) {
					db.createObjectStore(STORE_NAME, { keyPath: 'id' });
				}
			};
		});
	}
	
	// Converte dataURL a Blob e lo comprime
	function compressImage(dataURL, maxWidth, quality) {
		return new Promise(function(resolve, reject) {
			if(!dataURL || !dataURL.startsWith('data:image')) {
				resolve(dataURL); // Non è un'immagine, ritorna così com'è
				return;
			}
			
			var img = new Image();
			img.onload = function() {
				var canvas = document.createElement('canvas');
				var ctx = canvas.getContext('2d');
				
				// Calcola dimensioni mantenendo proporzioni
				var width = img.width;
				var height = img.height;
				
				if(maxWidth && width > maxWidth) {
					height = (height * maxWidth) / width;
					width = maxWidth;
				}
				
				canvas.width = width;
				canvas.height = height;
				
				// Disegna immagine ridimensionata
				ctx.drawImage(img, 0, 0, width, height);
				
				// Converti in base64 con qualità ridotta
				try {
					var compressedDataURL = canvas.toDataURL('image/jpeg', quality || 0.7);
					resolve(compressedDataURL);
				} catch(e) {
					resolve(dataURL); // Fallback se compressione fallisce
				}
			};
			
			img.onerror = function() {
				resolve(dataURL); // Fallback se caricamento fallisce
			};
			
			img.src = dataURL;
		});
	}
	
	// Comprimi immagini di sfondo se presenti
	function compressBackgrounds(backgrounds) {
		if(!backgrounds) {
			return Promise.resolve(null);
		}
		
		var promises = [];
		
		if(backgrounds.horizontal) {
			promises.push(
				compressImage(backgrounds.horizontal, 1920, 0.75).then(function(compressed) {
					return { key: 'horizontal', value: compressed };
				})
			);
		}
		
		if(backgrounds.vertical) {
			promises.push(
				compressImage(backgrounds.vertical, 1920, 0.75).then(function(compressed) {
					return { key: 'vertical', value: compressed };
				})
			);
		}
		
		if(promises.length === 0) {
			return Promise.resolve(backgrounds);
		}
		
		return Promise.all(promises).then(function(results) {
			var compressed = {
				horizontal: backgrounds.horizontal,
				vertical: backgrounds.vertical,
				imageSettings: backgrounds.imageSettings
			};
			
			results.forEach(function(result) {
				compressed[result.key] = result.value;
			});
			
			return compressed;
		});
	}
	
	// Salva progetto (usa localStorage o IndexedDB in base alla dimensione)
	window.scholasticadStorage = {
		save: function(projectData, callback) {
			var jsonString = JSON.stringify(projectData);
			var sizeBytes = new Blob([jsonString]).size;
			
			// Prova prima a comprimere le immagini se presenti
			var backgroundsPromise = compressBackgrounds(projectData.backgrounds);
			
			backgroundsPromise.then(function(compressedBackgrounds) {
				if(compressedBackgrounds) {
					projectData.backgrounds = compressedBackgrounds;
					jsonString = JSON.stringify(projectData);
					sizeBytes = new Blob([jsonString]).size;
				}
				
				var sizeMB = sizeBytes / (1024 * 1024);
				
				// Se < 4MB, usa localStorage
				if(sizeBytes < MAX_LOCALSTORAGE_SIZE) {
					try {
						leave(jsonString);
						// Se c'è una versione vecchia in IndexedDB, cancellala (questa è più recente)
						clearIndexedDB(function() {
							// Ignora errori nella pulizia
						});
						if(callback) callback(null, { method: 'localStorage', size: sizeMB });
					} catch(e) {
						if(e.name === 'QuotaExceededError') {
							// localStorage pieno, prova IndexedDB
							saveToIndexedDB(projectData, callback);
						} else {
							if(callback) callback(e);
						}
					}
				} else {
					// Progetto troppo grande, usa IndexedDB
					saveToIndexedDB(projectData, callback);
				}
			}).catch(function(err) {
				// Se compressione fallisce, prova comunque a salvare
				var sizeMB = sizeBytes / (1024 * 1024);
				if(sizeBytes < MAX_LOCALSTORAGE_SIZE) {
					try {
						leave(jsonString);
						if(callback) callback(null, { method: 'localStorage', size: sizeMB, compressed: false });
					} catch(e) {
						if(e.name === 'QuotaExceededError') {
							saveToIndexedDB(projectData, callback);
						} else {
							if(callback) callback(e);
						}
					}
				} else {
					saveToIndexedDB(projectData, callback);
				}
			});
		},
		
		// True while the browser still holds what this page saved last.
		holdsLastSave: function() {
			return lastSave !== null && localStorage.getItem(STORAGE_PREFIX + 'autosave') === lastSave;
		},
		
		load: function(callback) {
			// Carica da entrambi e confronta i timestamp per prendere la versione più recente
			var localStorageData = null;
			var indexedDBData = null;
			var loadedCount = 0;
			var totalSources = 2;
			
			// Carica da localStorage
			try {
				var saved = localStorage.getItem(STORAGE_PREFIX + 'autosave');
				// A project, not the line that stands for the copy in IndexedDB.
				if(saved && saved.charAt(0) === '{') {
					localStorageData = JSON.parse(saved);
				}
			} catch(e) {
				console.warn('[Storage] Errore nel caricamento da localStorage:', e);
			}
			loadedCount++;
			
			// Carica da IndexedDB
			loadFromIndexedDB(function(err, data) {
				if(!err && data) {
					indexedDBData = data;
				}
				loadedCount++;
				
				// Quando entrambi sono stati controllati, confronta e restituisci la versione più recente
				if(loadedCount === totalSources) {
					var mostRecent = null;
					
					if(localStorageData && indexedDBData) {
						// Confronta timestamp: prendi la versione più recente
						var lsTimestamp = localStorageData.timestamp || 0;
						var idbTimestamp = indexedDBData.timestamp || 0;
						
						if(idbTimestamp > lsTimestamp) {
							mostRecent = indexedDBData;
							console.log('[Storage] Caricata versione più recente da IndexedDB');
						} else {
							mostRecent = localStorageData;
							console.log('[Storage] Caricata versione più recente da localStorage');
						}
					} else if(localStorageData) {
						mostRecent = localStorageData;
						console.log('[Storage] Caricata da localStorage');
					} else if(indexedDBData) {
						mostRecent = indexedDBData;
						console.log('[Storage] Caricata da IndexedDB');
					}
					
					if(callback) callback(null, mostRecent);
				}
			});
		},
		
		clear: function(callback) {
			try {
				localStorage.removeItem(STORAGE_PREFIX + 'autosave');
			} catch(e) {
				console.warn('[Storage] Errore nel cancellare localStorage:', e);
			}
			
			clearIndexedDB(callback);
		}
	};
	
	// Salva in IndexedDB
	function saveToIndexedDB(projectData, callback) {
		initDB().then(function(db) {
			var transaction = db.transaction([STORE_NAME], 'readwrite');
			var store = transaction.objectStore(STORE_NAME);
			
			var data = {
				id: 'autosave',
				projectData: projectData,
				timestamp: Date.now()
			};
			
			store.put(data);
			// Nothing else has to go with it. Whoever closes the page now finds the last change again, in a large project too.
			if(transaction.commit) transaction.commit();
			
			transaction.oncomplete = function() {
				// Quando salvi in IndexedDB, cancella localStorage per evitare versioni duplicate/vecchie
				try {
					localStorage.removeItem(STORAGE_PREFIX + 'autosave');
					// In its place a line that no version reads as a project: it tells whose copy is in IndexedDB.
					leave('IndexedDB ' + data.timestamp + ' ' + Math.random());
					console.log('[Storage] Rimossa versione vecchia da localStorage');
				} catch(e) {
					console.warn('[Storage] Errore nel rimuovere localStorage:', e);
				}
				
				// A tab that has just saved a small project may have been waiting to delete the large one: this one.
				var found = db.transaction([STORE_NAME], 'readonly').objectStore(STORE_NAME).count(data.id);
				found.onsuccess = function() {
					if(!found.result) {
						lastSave = null;
						if(callback) callback(new Error('Copia cancellata da un\'altra scheda.'));
						return;
					}
					var sizeMB = new Blob([JSON.stringify(projectData)]).size / (1024 * 1024);
					if(callback) callback(null, { method: 'indexedDB', size: sizeMB });
				};
				found.onerror = function() {
					if(callback) callback(found.error);
				};
			};
			
			// A full disk may refuse the data after the request has succeeded.
			transaction.onabort = function() {
				if(callback) callback(transaction.error || new Error('Salvataggio interrotto.'));
			};
		}).catch(function(err) {
			if(callback) callback(err);
		});
	}
	
	// Carica da IndexedDB
	function loadFromIndexedDB(callback) {
		initDB().then(function(db) {
			var transaction = db.transaction([STORE_NAME], 'readonly');
			var store = transaction.objectStore(STORE_NAME);
			var request = store.get('autosave');
			
			request.onsuccess = function() {
				if(request.result && request.result.projectData) {
					if(callback) callback(null, request.result.projectData);
				} else {
					if(callback) callback(null, null); // Nessun dato salvato
				}
			};
			
			request.onerror = function() {
				if(callback) callback(request.error);
			};
		}).catch(function(err) {
			// IndexedDB non disponibile o errore
			if(callback) callback(null, null);
		});
	}
	
	// Cancella da IndexedDB
	function clearIndexedDB(callback) {
		initDB().then(function(db) {
			var transaction = db.transaction([STORE_NAME], 'readwrite');
			var store = transaction.objectStore(STORE_NAME);
			var request = store.delete('autosave');
			
			request.onsuccess = function() {
				if(callback) callback(null);
			};
			
			request.onerror = function() {
				if(callback) callback(request.error);
			};
		}).catch(function(err) {
			if(callback) callback(null); // Ignora errori
		});
	}
	
})();

