<?php
require_once __DIR__ . '/includes/version.php';
require_once __DIR__ . '/includes/setsquare-package.php';

header('Cache-Control: no-store');
$reason = 'release-version';
$package = ($_GET['v'] ?? null) === VERSION_HASH ? setsquare_package($reason) : null;
if ($package === null) {
    header('X-Set-Square-Fallback: ' . $reason);
    http_response_code(404);
    exit;
}
$manifest = $package['manifest'];
header('Content-Type: application/octet-stream');
header('Content-Length: ' . $manifest['bytes']);
header('X-Set-Square-Recipe: ' . $manifest['recipe']);
header('X-Set-Square-SHA256: ' . $manifest['sha256']);
header('X-Set-Square-Position-Bytes: ' . $manifest['positionBytes']);
readfile($package['packet']);
