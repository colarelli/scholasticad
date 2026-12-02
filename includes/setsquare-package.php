<?php
function setsquare_package(&$reason = null)
{
    $root = dirname(__DIR__);
    $directory = $root . '/assets/setsquare';
    $file = $directory . '/default.json';
    $reason = 'package-manifest';
    if (!is_file($file)) {
        return null;
    }
    $manifest = json_decode(file_get_contents($file), true);
    if (!is_array($manifest) || ($manifest['format'] ?? null) !== 1 ||
        !is_string($manifest['recipe'] ?? null) || !is_string($manifest['sha256'] ?? null) ||
        !is_int($manifest['bytes'] ?? null) || !is_int($manifest['positionBytes'] ?? null) ||
        empty($manifest['dependencies']) || !is_array($manifest['dependencies'])) {
        return null;
    }
    $reason = 'package-dependencies';
    foreach ($manifest['dependencies'] as $path => $hash) {
        $dependency = $root . '/' . $path;
        if (!is_file($dependency)) {
            return null;
        }
        // Git can check out text inputs with CRLF on Windows.
        $actual = str_ends_with($path, '.wasm') ? hash_file('sha256', $dependency) :
            hash('sha256', str_replace("\r\n", "\n", file_get_contents($dependency)));
        if ($actual !== $hash) {
            return null;
        }
    }
    $reason = 'package-packet';
    $packet = $directory . '/default.bin';
    if (!is_file($packet) || filesize($packet) !== $manifest['bytes'] ||
        hash_file('sha256', $packet) !== $manifest['sha256']) {
        return null;
    }
    $reason = null;
    return ['manifest' => $manifest, 'packet' => $packet];
}

function setsquare_release_manifest(array $manifest): array
{
    $files = array_merge([
        'setsquare-default.php',
        'includes/setsquare-package.php',
        'assets/setsquare/default.json',
        'assets/setsquare/default.bin',
        'index.php',
        'css/style.css',
        'js/meshproperties-controllers.js',
        'js/inspector-thumb-value.js',
        'js/i18n/locales/catalogs/it.js',
        'js/i18n/locales/catalogs/en.js',
        'js/helpers/setsquare-beta/SetSquareWorkerClient.js',
        'js/helpers/setsquare-beta/SetSquareReference.js',
        'js/helpers/setsquare-beta/CanonicalSetSquareRuntime.js',
        'fonts/modeler/lato/lato-regular.json',
    ], array_keys($manifest['dependencies']));
    return ['sha256' => $manifest['sha256'], 'files' => $files];
}
