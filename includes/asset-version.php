<?php
/**
 * ScholastiCAD - Asset Versioning Helpers
 *
 * Funzioni per aggiungere automaticamente il parametro di versione
 * agli URL degli asset (JS, CSS, font, immagini).
 */

require_once __DIR__ . '/version.php';

/**
 * Aggiunge il parametro di versione a un URL
 *
 * @param string $url URL relativo o assoluto
 * @return string URL con parametro ?v=HASH (o &v=HASH se ha già query string)
 */
function versioned_url($url) {
    // Se l'URL ha già un parametro di versione, non aggiungerlo di nuovo
    if (strpos($url, 'v=' . VERSION_HASH) !== false) {
        return $url;
    }

    $separator = (strpos($url, '?') !== false) ? '&' : '?';
    return $url . $separator . 'v=' . VERSION_HASH;
}

/**
 * Genera un tag <script> con URL versionato
 *
 * @param string $src Percorso del file JavaScript
 * @param string $type Attributo type (opzionale, default: vuoto per JS standard)
 * @param array $attrs Attributi extra (es. ['defer' => true, 'async' => true])
 */
function script_tag($src, $type = '', $attrs = []) {
    $typeAttr = $type ? ' type="' . htmlspecialchars($type, ENT_QUOTES, 'UTF-8') . '"' : '';

    $extraAttrs = '';
    foreach ($attrs as $key => $value) {
        if ($value === true) {
            $extraAttrs .= ' ' . htmlspecialchars($key, ENT_QUOTES, 'UTF-8');
        } elseif ($value !== false && $value !== null) {
            $extraAttrs .= ' ' . htmlspecialchars($key, ENT_QUOTES, 'UTF-8') . '="' . htmlspecialchars($value, ENT_QUOTES, 'UTF-8') . '"';
        }
    }

    echo '<script src="' . versioned_url(htmlspecialchars($src, ENT_QUOTES, 'UTF-8')) . '"' . $typeAttr . $extraAttrs . '></script>' . "\n";
}

/**
 * Genera un tag <link> per CSS con URL versionato
 *
 * @param string $href Percorso del file CSS
 * @param string $media Media query (opzionale, default: vuoto)
 */
function css_link($href, $media = '') {
    $mediaAttr = $media ? ' media="' . htmlspecialchars($media, ENT_QUOTES, 'UTF-8') . '"' : '';
    echo '<link href="' . versioned_url(htmlspecialchars($href, ENT_QUOTES, 'UTF-8')) . '" rel="stylesheet" type="text/css"' . $mediaAttr . '/>' . "\n";
}

/**
 * Genera un tag <link rel="preload"> con URL versionato
 *
 * @param string $href Percorso dell'asset
 * @param string $as Tipo di risorsa (font, image, script, style, etc.)
 * @param string $type MIME type (opzionale)
 * @param bool $crossorigin Aggiunge crossorigin="anonymous" (necessario per font)
 */
function preload_link($href, $as, $type = '', $crossorigin = false) {
    $typeAttr = $type ? ' type="' . htmlspecialchars($type, ENT_QUOTES, 'UTF-8') . '"' : '';
    $crossoriginAttr = $crossorigin ? ' crossorigin="anonymous"' : '';
    echo '<link rel="preload" href="' . versioned_url(htmlspecialchars($href, ENT_QUOTES, 'UTF-8')) . '" as="' . htmlspecialchars($as, ENT_QUOTES, 'UTF-8') . '"' . $typeAttr . $crossoriginAttr . '>' . "\n";
}

/**
 * Impronta del contenuto di più file, da aggiungere all'indirizzo di chi li carica
 *
 * Il browser chiede alcuni file solo dopo la pagina, e Ctrl+F5 non li rinnova.
 * Così l'indirizzo cambia insieme a loro, anche se la versione resta la stessa.
 *
 * @param array $files Percorsi dalla cartella dell'applicazione
 * @return string Impronta di 12 caratteri
 */
function content_hash($files) {
    $hashes = array_map(function ($file) {
        return hash_file('sha256', __DIR__ . '/../' . $file);
    }, $files);
    return substr(hash('sha256', implode($hashes)), 0, 12);
}

/**
 * Restituisce le informazioni di versione come JSON per JavaScript
 *
 * @return string JSON con version, hash e timestamp
 */
function get_version_json() {
    return json_encode([
        'version' => APP_VERSION,
        'hash' => VERSION_HASH,
        'date' => VERSION_DATE,
        'timestamp' => VERSION_TIMESTAMP
    ], JSON_UNESCAPED_SLASHES);
}

/**
 * Restituisce l'hash di versione (per uso in template)
 *
 * @return string Hash di 8 caratteri
 */
function get_version_hash() {
    return VERSION_HASH;
}

/**
 * Restituisce la versione leggibile (per uso in template)
 *
 * @return string Versione (es. "2.0.8")
 */
function get_version() {
    return APP_VERSION;
}
