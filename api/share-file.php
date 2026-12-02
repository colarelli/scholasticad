<?php
/**
 * API endpoint per recupero file binari
 * 
 * GET /api/share-file.php?project=XXX&file=YYY - Recupera file
 */

error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);

header('Content-Type: application/octet-stream');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Headers di sicurezza
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');

try {
    require_once __DIR__ . '/db.php';
    require_once __DIR__ . '/rate-limit.php';

    // Gestisci preflight OPTIONS
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(200);
        exit;
    }

    $rateLimitEnabled = !defined('RATE_LIMIT_ENABLED') || (bool) RATE_LIMIT_ENABLED;
    if ($rateLimitEnabled && $_SERVER['REQUEST_METHOD'] === 'GET') {
        $fileGetMax = defined('RATE_LIMIT_SHARE_FILE_GET_MAX') ? (int) RATE_LIMIT_SHARE_FILE_GET_MAX : 300;
        $fileGetWindow = defined('RATE_LIMIT_SHARE_FILE_GET_WINDOW') ? (int) RATE_LIMIT_SHARE_FILE_GET_WINDOW : 600;
        sc_apply_rate_limit_or_respond('share_file_get', $fileGetMax, $fileGetWindow);
    }

    $db = Database::getInstance()->getConnection();

    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        throw new DomainException('Metodo non supportato');
    }
    
    if (!isset($_GET['project']) || empty($_GET['project'])) {
        throw new DomainException('ID progetto mancante');
    }
    
    if (!isset($_GET['file']) || empty($_GET['file'])) {
        throw new DomainException('ID file mancante');
    }
    
    $projectId = trim($_GET['project']);
    $fileId = trim($_GET['file']);
    
    // Validazione
    if (!preg_match('/^[a-zA-Z0-9]{32}$/', $projectId)) {
        throw new DomainException('ID progetto non valido');
    }
    
    if (!preg_match('/^[a-zA-Z0-9_-]{1,64}$/', $fileId)) {
        throw new DomainException('ID file non valido');
    }
    
    // Verifica che il progetto esista e non sia scaduto
    $stmtProject = $db->prepare("
        SELECT id, expires_at 
        FROM shared_projects 
        WHERE id = ?
    ");
    $stmtProject->execute([$projectId]);
    $project = $stmtProject->fetch();
    
    if (!$project) {
        http_response_code(404);
        throw new DomainException('Progetto non trovato');
    }
    
    if ($project['expires_at'] && strtotime($project['expires_at']) <= time()) {
        http_response_code(410);
        throw new DomainException('Link scaduto');
    }
    
    // Recupera file
    $stmt = $db->prepare("
        SELECT encrypted_file, iv, mime_type, file_name
        FROM shared_files 
        WHERE id = ? AND project_id = ?
    ");
    $stmt->execute([$fileId, $projectId]);
    $file = $stmt->fetch();
    
    if (!$file) {
        http_response_code(404);
        throw new DomainException('File non trovato');
    }
    
    // Restituisci file binario (iv + encrypted_file)
    $fileName = $file['file_name'] ?: 'file.dat';
    $safeFileName = preg_replace('/[^a-zA-Z0-9._-]/', '_', $fileName);
    if (!$safeFileName || $safeFileName === '') {
        $safeFileName = 'file.dat';
    }
    header('Content-Disposition: attachment; filename="' . $safeFileName . '"');
    header('Content-Length: ' . (strlen($file['encrypted_file']) + strlen($file['iv'])));
    
    // Prima l'IV, poi i dati crittografati
    echo $file['iv'];
    echo $file['encrypted_file'];
    
} catch (DomainException $e) {
    if (http_response_code() < 400) {
        http_response_code(400);
    }
    header('Content-Type: application/json');
    echo json_encode([
        'status' => 'error',
        'message' => $e->getMessage()
    ]);
    error_log("Share file API error: " . $e->getMessage());
} catch (Throwable $e) {
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode([
        'status' => 'error',
        'message' => 'Errore interno del server'
    ]);
    error_log('Share file API internal error (' . get_class($e) . '): ' . $e->getMessage());
}

