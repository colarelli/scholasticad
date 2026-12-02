/**
 * ScholastiCAD - Version Check Module
 *
 * Rileva cambiamenti di versione e forza il reload completo per evitare
 * che gli studenti usino un mix di file vecchi e nuovi.
 *
 * Funzionalita':
 * - Salva la versione corrente in localStorage al primo caricamento
 * - Rileva mismatch di versione e forza hard reload
 * - Controllo periodico ogni 5 minuti per sessioni lunghe
 * - Intercetta errori di caricamento risorse stale
 */
(function() {
    'use strict';

    var STORAGE_KEY = 'scholasticad_app_version';
    var CHECK_INTERVAL = 2 * 60 * 60 * 1000; // 2 ore
    var checkIntervalId = null;

    /**
     * Recupera la versione salvata da localStorage
     */
    function getStoredVersion() {
        try {
            var stored = localStorage.getItem(STORAGE_KEY);
            return stored ? JSON.parse(stored) : null;
        } catch (e) {
            console.warn('[VersionCheck] Errore lettura localStorage:', e);
            return null;
        }
    }

    /**
     * Salva la versione corrente in localStorage
     */
    function storeVersion(versionInfo) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(versionInfo));
        } catch (e) {
            console.warn('[VersionCheck] Errore scrittura localStorage:', e);
        }
    }

    /**
     * Forza un hard reload bypassando la cache
     */
    function forceReload() {
        console.log('[VersionCheck] Forzando reload completo...');

        // Pulisci Service Worker se presente
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistrations().then(function(registrations) {
                registrations.forEach(function(registration) {
                    registration.unregister();
                });
            }).catch(function() {});
        }

        // Forza hard reload (bypass cache)
        // Il parametro true e' deprecato ma ancora supportato per compatibilita'
        if (window.location.reload) {
            window.location.reload(true);
        } else {
            // Fallback: aggiungi timestamp all'URL per forzare refresh
            var url = window.location.href;
            var separator = url.indexOf('?') !== -1 ? '&' : '?';
            window.location.href = url + separator + '_reload=' + Date.now();
        }
    }

    /**
     * Mostra notifica prima del reload (se toaster disponibile)
     */
    function notifyAndReload() {
        // Use the application's established toastr notifier when available.
        if (typeof toastr !== 'undefined' && toastr && typeof toastr.info === 'function') {
            try {
                toastr.info(
                    ScholastiCADI18n.t('update.reloadNotice.body'),
                    ScholastiCADI18n.t('update.reloadNotice.title'),
                    { timeOut: 2500 }
                );
                setTimeout(forceReload, 2000);
                return;
            } catch (e) {
                // Fallback: reload immediato
            }
        }

        // Reload immediato se notifica non disponibile
        forceReload();
    }

    /**
     * Controlla se la versione e' cambiata
     */
    function checkVersion() {
        // Verifica che appVersionInfo sia definito (iniettato da PHP)
        if (typeof appVersionInfo === 'undefined') {
            console.warn('[VersionCheck] appVersionInfo non definito');
            return false;
        }

        var stored = getStoredVersion();
        var current = appVersionInfo;

        if (!stored) {
            // Prima visita: salva versione corrente
            console.log('[VersionCheck] Prima visita, salvo versione:', current.version);
            storeVersion(current);
            return false;
        }

        if (stored.hash !== current.hash) {
            console.log('[VersionCheck] Versione cambiata!',
                'Vecchia:', stored.version, '(' + stored.hash + ')',
                'Nuova:', current.version, '(' + current.hash + ')');

            // Salva nuova versione PRIMA del reload
            storeVersion(current);

            return true; // Versione cambiata
        }

        return false; // Nessun cambiamento
    }

    /**
     * Fetch del manifest per controllo periodico
     */
    function fetchManifestAndCheck() {
        var manifestUrl = (typeof root !== 'undefined' ? root : './') +
            'version-manifest.json?_=' + Date.now();

        var xhr = new XMLHttpRequest();
        xhr.open('GET', manifestUrl, true);
        xhr.timeout = 10000; // 10 secondi timeout

        xhr.onreadystatechange = function() {
            if (xhr.readyState === 4) {
                if (xhr.status === 200) {
                    try {
                        var serverVersion = JSON.parse(xhr.responseText);

                        if (typeof appVersionInfo !== 'undefined' &&
                            serverVersion.hash !== appVersionInfo.hash) {
                            console.log('[VersionCheck] Nuova versione rilevata dal server');
                            // Aggiorna appVersionInfo e triggera reload
                            appVersionInfo = serverVersion;
                            storeVersion(serverVersion);
                            notifyAndReload();
                        }
                    } catch (e) {
                        console.warn('[VersionCheck] Errore parsing manifest:', e);
                    }
                }
                // Ignora errori di rete (offline, 404, etc.)
            }
        };

        xhr.onerror = function() {
            // Ignora errori di rete silenziosamente
        };

        try {
            xhr.send();
        } catch (e) {
            // Ignora errori
        }
    }

    /**
     * Avvia controllo periodico in background
     */
    function startPeriodicCheck() {
        if (checkIntervalId) {
            clearInterval(checkIntervalId);
        }

        checkIntervalId = setInterval(fetchManifestAndCheck, CHECK_INTERVAL);

        // Controlla anche quando la tab torna in focus
        document.addEventListener('visibilitychange', function() {
            if (!document.hidden) {
                fetchManifestAndCheck();
            }
        });
    }

    /**
     * Intercetta errori di caricamento risorse
     * Se un asset con vecchio hash fallisce, forza reload
     */
    function setupResourceErrorHandler() {
        window.addEventListener('error', function(e) {
            // Verifica se e' un errore di caricamento risorsa
            if (e.target && (e.target.tagName === 'SCRIPT' || e.target.tagName === 'LINK')) {
                var src = e.target.src || e.target.href;

                if (src) {
                    console.error('[VersionCheck] Errore caricamento risorsa:', src);

                    // Se la risorsa ha un hash di versione diverso da quello corrente
                    if (typeof versionHash !== 'undefined' &&
                        src.indexOf('v=') !== -1 &&
                        src.indexOf('v=' + versionHash) === -1) {
                        console.warn('[VersionCheck] Risorsa stale rilevata, forzo reload');
                        forceReload();
                    }
                }
            }
        }, true); // Capture phase per intercettare prima
    }

    /**
     * Inizializzazione
     */
    function init() {
        // Controlla versione al caricamento
        if (checkVersion()) {
            notifyAndReload();
            return; // Stop, stiamo per ricaricare
        }

        // Avvia controlli periodici
        startPeriodicCheck();

        // Intercetta errori risorse
        setupResourceErrorHandler();

        console.log('[VersionCheck] Inizializzato. Versione:',
            typeof appVersionInfo !== 'undefined' ? appVersionInfo.version : 'N/A');
    }

    // Esegui quando il DOM e' pronto
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Esponi API pubblica
    window.scholasticadVersionCheck = {
        check: checkVersion,
        forceReload: forceReload,
        getInfo: function() {
            return typeof appVersionInfo !== 'undefined' ? appVersionInfo : null;
        },
        getStoredInfo: getStoredVersion
    };

})();
