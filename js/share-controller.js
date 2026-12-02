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
 * Controller per gestione link condivisibili ScholastiCAD
 * Integra con il sistema esistente di export/import SPJ
 */

(function() {
    'use strict';
    
    // Assicurati che le funzioni di crittografia siano caricate
    if (typeof window.generateEncryptionKey !== 'function') {
        console.error('share-encryption.js deve essere caricato prima di share-controller.js');
        return;
    }
    
    /**
     * Helper per ottenere percorso base API
     * Funziona sia in root che in sottocartella
     */
    function getApiBasePath() {
        // Se è stato forzato manualmente, usalo
        if (window.SHARE_API_BASE) {
            return window.SHARE_API_BASE;
        }
        
        // Calcola automaticamente dal pathname
        var pathname = window.location.pathname;
        
        // Rimuovi index.html o file finale
        var parts = pathname.split('/').filter(function(p) { return p && p !== 'index.html'; });
        
        // Se siamo in root, parts sarà vuoto
        if (parts.length === 0) {
            return '/';
        }
        
        // Altrimenti costruisci percorso
        var basePath = '/' + parts.join('/') + '/';
        return basePath;
    }
    
    /**
     * Helper per costruire URL API completo
     */
    function getApiUrl(endpoint) {
        var basePath = getApiBasePath();
        // Rimuovi doppio slash se presente
        basePath = basePath.replace(/\/+/g, '/');
        // Assicurati che finisca con /
        if (!basePath.endsWith('/')) basePath += '/';
        // Rimuovi / iniziale da endpoint se presente
        endpoint = endpoint.replace(/^\//, '');
        return basePath + endpoint;
    }
    
    /**
     * Esporta progetto come link condivisibile
     * @param {Object} $scope - Scope AngularJS
     * @param {Function} getMeshesForSave - Funzione per ottenere mesh da salvare
     * @param {Object} backgroundImages - Immagini di sfondo
     * @param {Object} imageSettings - Impostazioni immagini
     * @param {string} expiryPreset - Durata link (1hour, 1day, 1week, 1month)
     * @param {string} authPassword - Password per autorizzare il salvataggio link
     * @returns {Promise<string>} URL del link condivisibile
     */
    window.exportAsShareableLink = async function($scope, getMeshesForSave, backgroundImages, imageSettings, expiryPreset, authPassword) {
        try {
            // Mostra loading
            if (typeof toastr !== 'undefined') {
                toastr.info(ScholastiCADI18n.t("share.notification.preparing"), ScholastiCADI18n.t("share.notification.waitTitle"));
            }
            
            // 1. Raccogli dati progetto (come in exportSPJ)
            var objectsToSave = getMeshesForSave(false);
            
            // Rimuovi metadati privati (visibility, credits, tags) dagli oggetti prima della condivisione
            var cleanObjectsForSharing = function(obj) {
                if (Array.isArray(obj)) {
                    return obj.map(cleanObjectsForSharing);
                }
                if (obj && typeof obj === 'object') {
                    var cleaned = {};
                    for (var key in obj) {
                        if (obj.hasOwnProperty(key)) {
                            // Rimuovi visibility, credits, tags dalla geometria (può essere in object.geometry o geometry)
                            if ((key === 'object' || key === 'geometry') && obj[key] && typeof obj[key] === 'object') {
                                var cleanedGeometry = {};
                                for (var geomKey in obj[key]) {
                                    if (obj[key].hasOwnProperty(geomKey)) {
                                        // Salta visibility, credits, tags
                                        if (geomKey !== 'visibility' && geomKey !== 'credits' && geomKey !== 'tags') {
                                            cleanedGeometry[geomKey] = cleanObjectsForSharing(obj[key][geomKey]);
                                        }
                                    }
                                }
                                cleaned[key] = cleanedGeometry;
                            } else {
                                // Salta anche a livello superiore se presente
                                if (key !== 'visibility' && key !== 'credits' && key !== 'tags') {
                                    cleaned[key] = cleanObjectsForSharing(obj[key]);
                                }
                            }
                        }
                    }
                    return cleaned;
                }
                return obj;
            };
            
            var projectData = {
                objects: cleanObjectsForSharing(objectsToSave),
                backgrounds: null,
                fileReferences: [], // Popolato dopo
                gridSize: $scope.gridSize
                    ? { w: $scope.gridSize.w, h: $scope.gridSize.h }
                    : null,
                maxPlaneHeight: $scope.maxPlaneHeight || 200,
                journalEntries: window.ScholastiCADProjectJournal.normalizeEntries($scope.projectJournalEntries || [])
            };
            
            // Aggiungi sfondi se presenti (inizialmente come riferimenti, poi convertiti in file)
            projectData.backgrounds = {
                horizontal: null,
                vertical: null,
                imageSettings: imageSettings || null
            };
            
            // 2. Raccogli file binari separatamente (immagini di sfondo e file 3D)
            var filesToUpload = [];
            
            // 2a. Converti immagini di sfondo da data URL a file binari crittografati
            if (backgroundImages) {
                // Immagine orizzontale
                if (backgroundImages.horizontal && typeof backgroundImages.horizontal === 'string' && backgroundImages.horizontal.startsWith('data:')) {
                    try {
                        var horizontalFileId = window.generateFileId();
                        var horizontalArrayBuffer = await window.dataURLToArrayBuffer(backgroundImages.horizontal);
                        
                        // Estrai MIME type dalla data URL
                        var horizontalMimeMatch = backgroundImages.horizontal.match(/data:([^;]+);/);
                        var horizontalMimeType = horizontalMimeMatch ? horizontalMimeMatch[1] : 'image/jpeg';
                        
                        filesToUpload.push({
                            fileId: horizontalFileId,
                            data: horizontalArrayBuffer,
                            mimeType: horizontalMimeType,
                            fileName: 'background-horizontal.' + (horizontalMimeType.includes('png') ? 'png' : 'jpg')
                        });
                        
                        // Aggiungi riferimento invece della data URL completa
                        projectData.backgrounds.horizontal = horizontalFileId;
                        projectData.fileReferences.push({
                            fileId: horizontalFileId,
                            type: horizontalMimeType,
                            name: 'background-horizontal'
                        });
                    } catch (error) {
                        console.error('Errore conversione immagine orizzontale:', error);
                        // In caso di errore, mantieni null (l'immagine non verrà salvata)
                    }
                }
                
                // Immagine verticale
                if (backgroundImages.vertical && typeof backgroundImages.vertical === 'string' && backgroundImages.vertical.startsWith('data:')) {
                    try {
                        var verticalFileId = window.generateFileId();
                        var verticalArrayBuffer = await window.dataURLToArrayBuffer(backgroundImages.vertical);
                        
                        // Estrai MIME type dalla data URL
                        var verticalMimeMatch = backgroundImages.vertical.match(/data:([^;]+);/);
                        var verticalMimeType = verticalMimeMatch ? verticalMimeMatch[1] : 'image/jpeg';
                        
                        filesToUpload.push({
                            fileId: verticalFileId,
                            data: verticalArrayBuffer,
                            mimeType: verticalMimeType,
                            fileName: 'background-vertical.' + (verticalMimeType.includes('png') ? 'png' : 'jpg')
                        });
                        
                        // Aggiungi riferimento invece della data URL completa
                        projectData.backgrounds.vertical = verticalFileId;
                        projectData.fileReferences.push({
                            fileId: verticalFileId,
                            type: verticalMimeType,
                            name: 'background-vertical'
                        });
                    } catch (error) {
                        console.error('Errore conversione immagine verticale:', error);
                        // In caso di errore, mantieni null (l'immagine non verrà salvata)
                    }
                }
            }
            
            // Esempio per file importati (da adattare al tuo sistema):
            /*
            if ($scope.sceneObjects) {
                _.each($scope.sceneObjects, function(obj) {
                    if (obj.importedFile && obj.importedFile.data) {
                        var fileId = window.generateFileId();
                        filesToUpload.push({
                            fileId: fileId,
                            data: obj.importedFile.data,
                            mimeType: obj.importedFile.type || 'application/octet-stream',
                            fileName: obj.importedFile.name || 'file.dat'
                        });
                        
                        projectData.fileReferences.push({
                            fileId: fileId,
                            type: obj.importedFile.type,
                            name: obj.importedFile.name
                        });
                    }
                });
            }
            */
            
            // 3. Serializza progetto in JSON
            var projectJson = JSON.stringify(projectData);
            
            // 4. Genera chiave crittografica
            var encryptionKey = await window.generateEncryptionKey();
            
            // 5. Crittografa progetto
            var {encryptedBuffer, iv} = await window.encryptData(projectJson, encryptionKey);
            
            // 6. Crittografa file separatamente
            var encryptedFiles = [];
            for (var i = 0; i < filesToUpload.length; i++) {
                var file = filesToUpload[i];
                var fileDataArray;
                
                // Converti file in Uint8Array
                if (file.data instanceof ArrayBuffer) {
                    fileDataArray = new Uint8Array(file.data);
                } else if (file.data instanceof Blob) {
                    fileDataArray = new Uint8Array(await file.data.arrayBuffer());
                } else if (file.data instanceof Uint8Array) {
                    fileDataArray = file.data;
                } else {
                    console.warn('Tipo file non supportato:', file.fileId);
                    continue;
                }
                
                var {encryptedBuffer: fileEncrypted, iv: fileIv} = 
                    await window.encryptData(fileDataArray, encryptionKey);
                
                encryptedFiles.push({
                    fileId: file.fileId,
                    data: fileEncrypted,
                    iv: fileIv,
                    mimeType: file.mimeType,
                    fileName: file.fileName
                });
            }
            
            // 7. Genera ID progetto
            var shareId = window.generateShareId();
            
            // 8. Prepara FormData per upload
            var formData = new FormData();
            var allowedExpiries = {
                '1hour': true,
                '1day': true,
                '1week': true,
                '1month': true
            };
            var normalizedExpiry = allowedExpiries[expiryPreset] ? expiryPreset : '1month';
            var normalizedPassword = (typeof authPassword === 'string') ? authPassword.trim() : '';
            formData.append('id', shareId);
            formData.append('expiry', normalizedExpiry);
            formData.append('auth_password', normalizedPassword);
            formData.append('data', new Blob([encryptedBuffer], {type: 'application/octet-stream'}));
            formData.append('iv', new Blob([iv], {type: 'application/octet-stream'}));
            
            // Aggiungi file
            encryptedFiles.forEach(function(file) {
                formData.append('files[]', JSON.stringify({
                    fileId: file.fileId,
                    mimeType: file.mimeType,
                    fileName: file.fileName
                }));
                formData.append('file_' + file.fileId, new Blob([file.data], {type: 'application/octet-stream'}));
                formData.append('iv_' + file.fileId, new Blob([file.iv], {type: 'application/octet-stream'}));
            });
            
            // 9. Invia al server
            var apiUrl = getApiUrl('api/share.php');
            
            var response = await fetch(apiUrl, {
                method: 'POST',
                body: formData
            });
            
            // Verifica content-type e messaggio di errore lato server
            var contentType = response.headers.get('content-type');
            var isJson = !!(contentType && contentType.includes('application/json'));
            var result = null;
            var responseText = null;
            
            if (isJson) {
                result = await response.json();
            } else {
                responseText = await response.text();
            }
            
            if (!response.ok) {
                var serverMessage = (result && (result.message || result.error))
                    ? (result.message || result.error)
                    : (responseText ? responseText.substring(0, 500) : null);
                throw new Error(serverMessage || ('Errore HTTP ' + response.status + ' durante il salvataggio progetto'));
            }
            
            if (!isJson) {
                console.error('Risposta non JSON (HTTP ' + response.status + '):', (responseText || '').substring(0, 500));
                throw new Error('Risposta non JSON dal server. Verifica percorso API: ' + apiUrl);
            }
            
            if (result.status !== 'ok') {
                throw new Error(result.message || result.error || 'Errore salvataggio progetto');
            }
            
            // 10. Costruisci URL
            var url = window.location.origin + window.location.pathname + 
                      '#share=' + shareId + ',' + encryptionKey;
            
            // 11. Mostra URL all'utente
            if (typeof toastr !== 'undefined') {
                toastr.success(ScholastiCADI18n.t("share.notification.created"), ScholastiCADI18n.t("share.notification.completedTitle"));
            }
            
            return url;
            
        } catch (error) {
            console.error('Errore export link:', error);
            if (typeof toastr !== 'undefined') {
                toastr.error(ScholastiCADI18n.t("share.error.createWithDetail", { message: error.message }), ScholastiCADI18n.t("share.notification.errorTitle"));
            }
            throw error;
        }
    };

    /**
     * Verifica password laboratorio per abilitare la creazione link share.
     * @param {string} password - Password da validare
     * @returns {Promise<boolean>}
     */
    window.verifyShareAccessPassword = async function(password) {
        var normalizedPassword = (typeof password === 'string') ? password.trim() : '';
        if (!normalizedPassword) {
            throw new Error('Inserisci la password laboratorio.');
        }

        var apiUrl = getApiUrl('api/share-auth.php');
        var formData = new FormData();
        formData.append('password', normalizedPassword);

        var response = await fetch(apiUrl, {
            method: 'POST',
            body: formData
        });

        var contentType = response.headers.get('content-type');
        var isJson = !!(contentType && contentType.includes('application/json'));
        var result = null;
        var responseText = null;

        if (isJson) {
            result = await response.json();
        } else {
            responseText = await response.text();
        }

        if (!response.ok) {
            var serverMessage = (result && (result.message || result.error))
                ? (result.message || result.error)
                : (responseText ? responseText.substring(0, 500) : null);
            throw new Error(serverMessage || ('Errore HTTP ' + response.status + ' durante la verifica password'));
        }

        if (!isJson) {
            throw new Error('Risposta non JSON dal server durante la verifica password');
        }

        if (result.status !== 'ok') {
            throw new Error(result.message || result.error || 'Password non valida');
        }

        return true;
    };
    
    /**
     * Carica progetto da link condivisibile
     * @param {Object} $scope - Scope AngularJS
     * @param {Function} loadProjectData - Funzione per caricare dati progetto
     * @returns {Promise<boolean>} true se caricato, false altrimenti
     */
    window.loadFromShareableLink = async function($scope, loadProjectData) {
        try {
            // 1. Leggi hash URL
            var hash = window.location.hash;
            var match = hash.match(/^#share=([a-zA-Z0-9]{32}),([a-zA-Z0-9+/=_-]+)$/);
            
            if (!match) {
                return false;
            }
            
            var shareId = match[1];
            var decryptionKey = match[2];
            
            // Mostra loading
            if (typeof toastr !== 'undefined') {
                toastr.info(ScholastiCADI18n.t("share.notification.loading"), ScholastiCADI18n.t("share.notification.waitTitle"));
            }
            
            // 2. Scarica progetto crittografato
            var apiUrl = getApiUrl('api/share.php?id=' + shareId);
            
            var projectResponse = await fetch(apiUrl);
            
            if (!projectResponse.ok) {
                if (projectResponse.status === 404) {
                    throw new Error('Progetto non trovato');
                } else if (projectResponse.status === 410) {
                    throw new Error('Link scaduto');
                } else {
                    throw new Error('Errore recupero progetto: ' + projectResponse.status);
                }
            }
            
            var projectBlob = await projectResponse.blob();
            var projectArrayBuffer = await projectBlob.arrayBuffer();
            
            // 3. Estrai IV (primi 12 bytes) e dati crittografati
            if (projectArrayBuffer.byteLength < 12) {
                throw new Error('Dati progetto non validi (troppo corti)');
            }
            
            var projectIv = new Uint8Array(projectArrayBuffer, 0, 12);
            var projectEncrypted = new Uint8Array(projectArrayBuffer, 12);
            
            // 4. Decrittografa progetto
            var decryptedBuffer = await window.decryptData(projectEncrypted, projectIv, decryptionKey);
            var projectJson = new TextDecoder('utf-8').decode(decryptedBuffer);
            var projectData = JSON.parse(projectJson);
            projectData.journalEntries = window.ScholastiCADProjectJournal.normalizeEntries(projectData.journalEntries || []);
            if ($scope) {
                $scope.projectJournalEntries = projectData.journalEntries;

                var hasSharedGridSize = projectData.gridSize && projectData.gridSize.w && projectData.gridSize.h;
                var hasSharedMaxPlaneHeight = projectData.maxPlaneHeight;

                if (hasSharedGridSize) {
                    $scope.gridSize = {
                        w: projectData.gridSize.w,
                        h: projectData.gridSize.h
                    };
                    if ($scope.modelerSettings) {
                        $scope.modelerSettings.gridSize = $scope.gridSize;
                    }
                }

                if (hasSharedMaxPlaneHeight) {
                    $scope.maxPlaneHeight = projectData.maxPlaneHeight;
                    if ($scope.modelerSettings) {
                        $scope.modelerSettings.maxPlaneHeight = projectData.maxPlaneHeight;
                    }
                }

                if (hasSharedGridSize || hasSharedMaxPlaneHeight) {
                    var restoredGridWidth = hasSharedGridSize ? projectData.gridSize.w : ($scope.gridSize ? $scope.gridSize.w : 250);
                    var restoredGridHeight = hasSharedGridSize ? projectData.gridSize.h : ($scope.gridSize ? $scope.gridSize.h : 190);
                    var restoredMaxPlaneHeight = hasSharedMaxPlaneHeight ? projectData.maxPlaneHeight : ($scope.maxPlaneHeight || 200);

                    if ($scope.presets && $scope.presets[0]) {
                        $scope.presets[0].x = restoredGridWidth;
                        $scope.presets[0].y = restoredMaxPlaneHeight;
                        $scope.presets[0].z = restoredGridHeight;
                    }

                    if ($scope.modelerSettings) {
                        $scope.modelerSettings.selected_preset = {
                            id: 1,
                            printer_name: 'Personalizzate',
                            x: restoredGridWidth,
                            y: restoredMaxPlaneHeight,
                            z: restoredGridHeight
                        };
                    }

                    if (typeof $scope.$evalAsync === 'function') {
                        await new Promise(function(resolve) {
                            $scope.$evalAsync(function() {
                                resolve();
                            });
                        });
                    }
                }
            }
            
            // 5. Scarica file binari se presenti
            var loadedFiles = {};
            if (projectData.fileReferences && projectData.fileReferences.length > 0) {
                for (var i = 0; i < projectData.fileReferences.length; i++) {
                    var ref = projectData.fileReferences[i];
                    
                    try {
                        var fileApiUrl = getApiUrl('api/share-file.php?project=' + shareId + '&file=' + ref.fileId);
                        
                        var fileResponse = await fetch(fileApiUrl);
                        
                        if (!fileResponse.ok) {
                            console.warn('File non trovato:', ref.fileId);
                            continue;
                        }
                        
                        var fileBlob = await fileResponse.blob();
                        var fileArrayBuffer = await fileBlob.arrayBuffer();
                        var fileIv = new Uint8Array(fileArrayBuffer, 0, 12);
                        var fileEncrypted = new Uint8Array(fileArrayBuffer, 12);
                        
                        // Decrittografa file
                        var fileDecrypted = await window.decryptData(fileEncrypted, fileIv, decryptionKey);
                        
                        loadedFiles[ref.fileId] = {
                            data: fileDecrypted,
                            type: ref.type,
                            name: ref.name
                        };
                    } catch (fileError) {
                        console.error('Errore caricamento file:', ref.fileId, fileError);
                    }
                }
            }
            
            // 5b. Converti immagini di sfondo da fileId a data URLs
            if (projectData.backgrounds) {
                // Immagine orizzontale
                if (projectData.backgrounds.horizontal && typeof projectData.backgrounds.horizontal === 'string' && 
                    projectData.backgrounds.horizontal.length === 32 && loadedFiles[projectData.backgrounds.horizontal]) {
                    try {
                        var horizontalFile = loadedFiles[projectData.backgrounds.horizontal];
                        var horizontalDataURL = window.arrayBufferToDataURL(horizontalFile.data, horizontalFile.type || 'image/jpeg');
                        projectData.backgrounds.horizontal = horizontalDataURL;
                    } catch (error) {
                        console.error('Errore conversione immagine orizzontale:', error);
                        projectData.backgrounds.horizontal = null;
                    }
                } else if (projectData.backgrounds.horizontal && !projectData.backgrounds.horizontal.startsWith('data:')) {
                    // Se non è una data URL e non è un fileId valido, impostiamo null
                    projectData.backgrounds.horizontal = null;
                }
                
                // Immagine verticale
                if (projectData.backgrounds.vertical && typeof projectData.backgrounds.vertical === 'string' && 
                    projectData.backgrounds.vertical.length === 32 && loadedFiles[projectData.backgrounds.vertical]) {
                    try {
                        var verticalFile = loadedFiles[projectData.backgrounds.vertical];
                        var verticalDataURL = window.arrayBufferToDataURL(verticalFile.data, verticalFile.type || 'image/jpeg');
                        projectData.backgrounds.vertical = verticalDataURL;
                    } catch (error) {
                        console.error('Errore conversione immagine verticale:', error);
                        projectData.backgrounds.vertical = null;
                    }
                } else if (projectData.backgrounds.vertical && !projectData.backgrounds.vertical.startsWith('data:')) {
                    // Se non è una data URL e non è un fileId valido, impostiamo null
                    projectData.backgrounds.vertical = null;
                }
            }
            
            // 6. Carica progetto nello spazio 3D
            if ($scope && typeof $scope.loadObject === 'function') {
                // Verifica che la scena sia inizializzata
                if (!$scope.scene || !$scope.sceneObjects) {
                    console.warn('Scena non ancora inizializzata, attendo...');
                    // Attendi che la scena sia pronta
                    var checkScene = setInterval(function() {
                        if ($scope.scene && $scope.sceneObjects) {
                            clearInterval(checkScene);
                            loadObjectsIntoScene();
                        }
                    }, 100);
                    
                    // Timeout dopo 3 secondi
                    setTimeout(function() {
                        clearInterval(checkScene);
                        if ($scope.scene && $scope.sceneObjects) {
                            loadObjectsIntoScene();
                        } else {
                            console.error('Scena non inizializzata dopo 3 secondi');
                        }
                    }, 3000);
                } else {
                    loadObjectsIntoScene();
                }
                
                function loadObjectsIntoScene() {
                    // Carica oggetti uno per uno (stesso metodo di loadProjectData)
                    if (projectData.objects && projectData.objects.length > 0) {
                        // Carica ogni oggetto (stesso pattern di loadProjectData in sugarcad.js)
                        for (var i = 0; i < projectData.objects.length; i++) {
                            try {
                                var obj = projectData.objects[i];
                                
                                // Assicurati che transformations sia sempre un array (come in loadProjectData)
                                if (!obj.transformations || !Array.isArray(obj.transformations)) {
                                    obj.transformations = [];
                                }
                                if (obj.object && (!obj.object.transformations || !Array.isArray(obj.object.transformations))) {
                                    obj.object.transformations = [];
                                }
                                
                                // Reset nome (come in loadProjectData)
                                if (obj.object) {
                                    obj.object.name = "";
                                }
                                
                                $scope.loadObject(obj);
                            } catch (objError) {
                                console.error('Errore caricamento oggetto:', objError);
                            }
                        }
                    }
                }
                
                // Carica background se presente (come in loadProjectData)
                if (projectData.backgrounds) {
                    // Inizializza backgroundImages e imageSettings se non esistono
                    if (!$scope.backgroundImages) {
                        $scope.backgroundImages = {
                            horizontal: null,
                            vertical: null
                        };
                    }
                    if (!$scope.imageSettings) {
                        $scope.imageSettings = {
                            horizontal: {
                                maintainAspectRatio: true,
                                anchor: 'center',
                                opacity: 50
                            },
                            vertical: {
                                maintainAspectRatio: true,
                                anchor: 'center',
                                opacity: 50
                            }
                        };
                    }
                    
                    // Carica gli sfondi orizzontali e verticali
                    if (projectData.backgrounds.horizontal) {
                        $scope.backgroundImages.horizontal = projectData.backgrounds.horizontal;
                    }
                    if (projectData.backgrounds.vertical) {
                        $scope.backgroundImages.vertical = projectData.backgrounds.vertical;
                    }
                    
                    // Carica le impostazioni degli sfondi
                    if (projectData.backgrounds.imageSettings) {
                        if (projectData.backgrounds.imageSettings.horizontal) {
                            $scope.imageSettings.horizontal = projectData.backgrounds.imageSettings.horizontal;
                        }
                        if (projectData.backgrounds.imageSettings.vertical) {
                            $scope.imageSettings.vertical = projectData.backgrounds.imageSettings.vertical;
                        }
                    }
                    
                    // Applica gli sfondi ai piani dopo un breve delay (come in loadProjectData)
                    // Prova a ottenere $timeout dall'iniettore di Angular, altrimenti usa setTimeout
                    var $timeout = null;
                    try {
                        if ($scope.$root && $scope.$root.$injector) {
                            $timeout = $scope.$root.$injector.get('$timeout');
                        } else if (typeof angular !== 'undefined') {
                            var element = angular.element(document.querySelector('[ng-app]') || document.body);
                            if (element.length > 0 && element.injector) {
                                $timeout = element.injector().get('$timeout');
                            }
                        }
                    } catch (e) {
                        // Se non riusciamo a ottenere $timeout, useremo setTimeout
                    }
                    
                    var applyTextures = function(retryCount) {
                        retryCount = retryCount || 0;
                        var maxRetries = 10; // Massimo 10 tentativi (circa 2 secondi)
                        
                        var applied = false;
                        if ($scope.backgroundImages.horizontal && $scope.plane2) {
                            var horizontalSettings = $scope.imageSettings.horizontal || {maintainAspectRatio: true, anchor: 'center', opacity: 50};
                            if (typeof window.applyTextureToHorizontalPlane === 'function') {
                                window.applyTextureToHorizontalPlane($scope.plane2, $scope.backgroundImages.horizontal, $scope.gridSize, $scope, horizontalSettings);
                                applied = true;
                            }
                        }
                        if ($scope.backgroundImages.vertical && $scope.maxHeightPlane) {
                            var verticalSettings = $scope.imageSettings.vertical || {maintainAspectRatio: true, anchor: 'center', opacity: 50};
                            if (typeof window.applyTextureToVerticalPlane === 'function') {
                                window.applyTextureToVerticalPlane($scope.maxHeightPlane, $scope.backgroundImages.vertical, $scope, verticalSettings);
                                applied = true;
                            }
                        }
                        
                        // Se i piani non esistono ancora e non abbiamo raggiunto il massimo di tentativi, riprova
                        if (!applied && retryCount < maxRetries && 
                            (($scope.backgroundImages.horizontal && !$scope.plane2) || 
                             ($scope.backgroundImages.vertical && !$scope.maxHeightPlane))) {
                            if ($timeout) {
                                $timeout(function() { applyTextures(retryCount + 1); }, 200);
                            } else {
                                setTimeout(function() { applyTextures(retryCount + 1); }, 200);
                            }
                            return;
                        }
                        
                        if ($scope.render && applied) {
                            $scope.render();
                        }
                    };
                    
                    // Applica dopo 200ms (come in loadProjectData)
                    if ($timeout) {
                        $timeout(function() { applyTextures(0); }, 200);
                    } else {
                        setTimeout(function() { applyTextures(0); }, 200);
                    }
                }
            } else if (typeof loadProjectData === 'function') {
                // Usa funzione personalizzata se fornita
                loadProjectData(projectData, loadedFiles);
            }
            
            // 7. Pulisci URL (rimuovi hash)
            window.history.replaceState({}, '', window.location.pathname);
            
            if (typeof toastr !== 'undefined') {
                toastr.success(ScholastiCADI18n.t("share.notification.loaded"), ScholastiCADI18n.t("share.notification.completedTitle"));
            }
            
            return true;
            
        } catch (error) {
            console.error('Errore load link:', error);
            if (typeof toastr !== 'undefined') {
                toastr.error(ScholastiCADI18n.t("share.error.loadWithDetail", { message: error.message }), ScholastiCADI18n.t("share.notification.errorTitle"));
            }
            
            // Pulisci URL anche in caso di errore
            window.history.replaceState({}, '', window.location.pathname);
            
            return false;
        }
    };
    
    /**
     * Copia URL negli appunti
     * @param {string} url - URL da copiare
     * @returns {Promise<boolean>}
     */
    window.copyShareableLink = async function(url) {
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(url);
                if (typeof toastr !== 'undefined') {
                    toastr.success(ScholastiCADI18n.t("share.copySuccess"), ScholastiCADI18n.t("share.copySuccessTitle"));
                }
                return true;
            } else {
                // Fallback per browser vecchi
                var textArea = document.createElement('textarea');
                textArea.value = url;
                textArea.style.position = 'fixed';
                textArea.style.opacity = '0';
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
                if (typeof toastr !== 'undefined') {
                    toastr.success(ScholastiCADI18n.t("share.copySuccess"), ScholastiCADI18n.t("share.copySuccessTitle"));
                }
                return true;
            }
        } catch (error) {
            // Errore clipboard (es. documento non focalizzato quando chiamato da console)
            // Non è critico, mostriamo solo un warning
            if (error.name !== 'NotAllowedError' && error.name !== 'SecurityError') {
                console.error('Errore copia link:', error);
            }
            if (typeof toastr !== 'undefined') {
                toastr.warning(ScholastiCADI18n.t("share.notification.manualCopy"), ScholastiCADI18n.t("share.notification.warningTitle"));
            }
            return false;
        }
    };
    
    // Auto-controlla link condivisibile all'avvio
    (function() {
        'use strict';
        
        // Attendi che il DOM sia pronto
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', checkShareableLink);
        } else {
            // DOM già pronto, aspetta un momento per Angular
            setTimeout(checkShareableLink, 1000);
        }
        
        async function checkShareableLink() {
            var hash = window.location.hash;
            var match = hash.match(/^#share=([a-zA-Z0-9]{32}),([a-zA-Z0-9+/=_-]+)$/);
            
            if (!match) {
                return; // Nessun link condivisibile
            }
            
            // Attendi che Angular sia pronto
            if (typeof angular !== 'undefined') {
                var checkAngular = setInterval(function() {
                    var element = angular.element(document.querySelector('[ng-controller]'));
                    if (element.length > 0 && element.scope()) {
                        clearInterval(checkAngular);
                        loadShareableLink(element.scope());
                    }
                }, 100);
                
                // Timeout dopo 5 secondi
                setTimeout(function() {
                    clearInterval(checkAngular);
                    loadShareableLink(null);
                }, 5000);
            } else {
                loadShareableLink(null);
            }
        }
        
        async function loadShareableLink(scope) {
            try {
                await window.loadFromShareableLink(scope, function(projectData, loadedFiles) {
                    // Il caricamento viene gestito automaticamente da loadFromShareableLink
                });
            } catch (error) {
                console.error('Errore caricamento link:', error);
                if (typeof toastr !== 'undefined') {
                    toastr.error(ScholastiCADI18n.t("share.error.sharedProjectLoadWithDetail", { message: error.message }), ScholastiCADI18n.t("share.notification.errorTitle"));
                }
            }
        }
    })();
    
})();
