<?php
/**
 * ScholastiCAD - Version Configuration
 *
 * SINGLE SOURCE OF TRUTH per la versione dell'applicazione.
 * Modifica SOLO questo file per rilasciare nuove versioni.
 *
 * Workflow di release:
 * 1. Incrementa APP_VERSION
 * 2. Aggiorna VERSION_DATE con la data corrente (YYYYMMDD)
 * 3. Esegui: php generate-manifest.php
 * 4. Upload via FTP (questo file per ULTIMO!)
 */

// Versione leggibile (mostrata all'utente)
define('APP_VERSION', '2.4.3');

// Data di rilascio (usata per generare hash unico)
define('VERSION_DATE', '20261202');

// Contatore build intra-day (cache-busting senza alterare la data di release)
define('VERSION_BUILD', '1');

// Hash breve per cache-busting (8 caratteri)
// Cambia automaticamente quando modifichi VERSION o DATE
define('VERSION_HASH', substr(md5(APP_VERSION . VERSION_DATE . VERSION_BUILD), 0, 8));

// Timestamp Unix (opzionale, per debug/logging)
define('VERSION_TIMESTAMP', strtotime(VERSION_DATE));

