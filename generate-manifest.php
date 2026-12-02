<?php
/**
 * ScholastiCAD - Generatore Manifest di Versione
 *
 * Esegui questo script dopo ogni modifica a includes/version.php:
 *   php generate-manifest.php
 *
 * Genera il file version-manifest.json usato per il controllo
 * client-side delle nuove versioni durante sessioni lunghe.
 */

// Cambia directory allo script per percorsi relativi corretti
chdir(__DIR__);

// Carica configurazione versione
require_once __DIR__ . '/includes/version.php';

require_once __DIR__ . '/includes/setsquare-package.php';
$package = setsquare_package();
if ($package === null) {
    fwrite(STDERR, "Set Square package missing or stale. Run node build/generate-setsquare-package.cjs.\n");
    exit(1);
}

$setsquare = setsquare_release_manifest($package['manifest']);
foreach ($setsquare['files'] as $file) {
    if (!is_file(__DIR__ . '/' . $file)) {
        fwrite(STDERR, "Set Square deployment file missing: " . $file . PHP_EOL);
        exit(1);
    }
}

// Dati manifest
$manifest = [
    'version' => APP_VERSION,
    'hash' => VERSION_HASH,
    'date' => VERSION_DATE,
    'timestamp' => VERSION_TIMESTAMP,
    'generated' => time(),
    'generated_iso' => date('c'),
    'setsquareDefault' => $setsquare
];

// Percorso output
$outputPath = __DIR__ . '/version-manifest.json';

// Scrivi manifest
$json = json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

if (file_put_contents($outputPath, $json) !== false) {
    echo "=== ScholastiCAD Version Manifest Generator ===\n\n";
    echo "Manifest generato con successo!\n\n";
    echo "Versione:  " . APP_VERSION . "\n";
    echo "Hash:      " . VERSION_HASH . "\n";
    echo "Data:      " . VERSION_DATE . "\n";
    echo "Output:    version-manifest.json\n\n";
    echo "Contenuto:\n";
    echo $json . "\n\n";
    echo "=== Prossimi passi ===\n";
    echo "1. Caricare via FTP gli asset e i PHP modificati, inclusi i file indicati in setsquareDefault.files\n";
    echo "2. Upload version-manifest.json\n";
    echo "3. Upload includes/version.php per ULTIMO (attiva la nuova versione)\n";
} else {
    echo "ERRORE: Impossibile scrivere version-manifest.json\n";
    echo "Verifica i permessi della directory.\n";
    exit(1);
}
