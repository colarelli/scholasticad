<?php
/**
 * Endpoint verifica password per abilitare la funzione Share URL lato UI.
 * POST /api/share-auth.php
 */

error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'status' => 'error',
        'message' => 'Metodo non supportato'
    ]);
    exit;
}

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Configurazione share non disponibile'
    ]);
    exit;
}

require_once $configPath;
require_once __DIR__ . '/share-password-guard.php';

$providedPassword = isset($_POST['password']) ? trim((string) $_POST['password']) : '';
$verify = sc_verify_share_password($providedPassword);
if (empty($verify['ok'])) {
    $status = isset($verify['http_status']) ? (int) $verify['http_status'] : 401;
    if ($status < 400) {
        $status = 401;
    }
    if ($status === 429 && !headers_sent()) {
        $retryAfter = isset($verify['retry_after']) ? (int) $verify['retry_after'] : 60;
        header('Retry-After: ' . max(1, $retryAfter));
    }
    http_response_code($status);
    echo json_encode([
        'status' => 'error',
        'message' => isset($verify['message']) ? $verify['message'] : 'Password non valida'
    ]);
    exit;
}

echo json_encode([
    'status' => 'ok',
    'message' => 'Password valida'
]);
