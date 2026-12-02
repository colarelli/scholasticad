<?php
/**
 * API endpoint per gestione link condivisibili
 * 
 * POST /api/share.php - Salva progetto + file
 * GET  /api/share.php?id=XXX - Recupera progetto
 */

// Disabilita output di errori HTML (solo per questo script)
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);

// Imposta header JSON PRIMA di qualsiasi output
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Headers di sicurezza
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');

// Gestisci preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Gestione errori personalizzata
set_error_handler(function($errno, $errstr, $errfile, $errline) {
    // Solo per errori fatali, non warnings
    if ($errno === E_ERROR || $errno === E_PARSE || $errno === E_CORE_ERROR) {
        http_response_code(500);
        echo json_encode([
            'status' => 'error',
            'message' => 'Errore interno del server',
            'error_code' => $errno
        ]);
        exit;
    }
    return false; // Lascia gestire altri errori normalmente
});

try {
    require_once __DIR__ . '/db.php';
    require_once __DIR__ . '/rate-limit.php';
    require_once __DIR__ . '/share-password-guard.php';

    $rateLimitEnabled = !defined('RATE_LIMIT_ENABLED') || (bool) RATE_LIMIT_ENABLED;
    if ($rateLimitEnabled) {
        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            $postMax = defined('RATE_LIMIT_SHARE_POST_MAX') ? (int) RATE_LIMIT_SHARE_POST_MAX : 20;
            $postWindow = defined('RATE_LIMIT_SHARE_POST_WINDOW') ? (int) RATE_LIMIT_SHARE_POST_WINDOW : 600;
            sc_apply_rate_limit_or_respond('share_post', $postMax, $postWindow);
        } elseif ($_SERVER['REQUEST_METHOD'] === 'GET') {
            $getMax = defined('RATE_LIMIT_SHARE_GET_MAX') ? (int) RATE_LIMIT_SHARE_GET_MAX : 120;
            $getWindow = defined('RATE_LIMIT_SHARE_GET_WINDOW') ? (int) RATE_LIMIT_SHARE_GET_WINDOW : 600;
            sc_apply_rate_limit_or_respond('share_get', $getMax, $getWindow);
        }
    }

    $db = Database::getInstance()->getConnection();
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Errore interno del server'
    ]);
    error_log('Share API bootstrap error (' . get_class($e) . '): ' . $e->getMessage());
    exit;
}

try {
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        // ============================================
        // POST: Salva progetto + file
        // ============================================

        // La creazione share richiede una password configurata e valida
        $providedSharePassword = '';
        if (isset($_POST['auth_password'])) {
            $providedSharePassword = trim((string) $_POST['auth_password']);
        } elseif (isset($_SERVER['HTTP_X_SHARE_PASSWORD'])) {
            $providedSharePassword = trim((string) $_SERVER['HTTP_X_SHARE_PASSWORD']);
        }

        $verify = sc_verify_share_password($providedSharePassword);
        if (empty($verify['ok'])) {
            $status = isset($verify['http_status']) ? (int) $verify['http_status'] : 401;
            if ($status < 400) {
                $status = 401;
            }
            http_response_code($status);
            if ($status === 429 && !headers_sent()) {
                $retryAfter = isset($verify['retry_after']) ? (int) $verify['retry_after'] : 60;
                header('Retry-After: ' . max(1, $retryAfter));
            }
            throw new DomainException(isset($verify['message']) ? $verify['message'] : 'Password non valida per usare la condivisione URL');
        }
        
        if (!isset($_POST['id']) || empty($_POST['id'])) {
            throw new DomainException('ID progetto mancante');
        }
        
        $projectId = trim($_POST['id']);
        
        // Validazione ID (32 caratteri alfanumerici)
        if (!preg_match('/^[a-zA-Z0-9]{32}$/', $projectId)) {
            throw new DomainException('ID progetto non valido (deve essere 32 caratteri alfanumerici)');
        }
        
        // Verifica se progetto esiste già
        $stmt = $db->prepare("SELECT id FROM shared_projects WHERE id = ?");
        $stmt->execute([$projectId]);
        if ($stmt->fetch()) {
            throw new DomainException('ID progetto già esistente');
        }
        
        // Leggi dati progetto crittografato
        if (!isset($_FILES['data']) || $_FILES['data']['error'] !== UPLOAD_ERR_OK) {
            throw new DomainException('File dati progetto mancante o errore upload');
        }
        
        $encryptedData = file_get_contents($_FILES['data']['tmp_name']);
        $sizeBytes = strlen($encryptedData);
        
        if ($sizeBytes > MAX_PROJECT_SIZE) {
            throw new DomainException('Progetto troppo grande (max ' . (MAX_PROJECT_SIZE / 1024 / 1024) . ' MiB)');
        }

        $defaultMaxShareTotalSize = 180 * 1024 * 1024;
        $configuredMaxShareTotalSize = defined('MAX_SHARE_TOTAL_SIZE') ? (int) MAX_SHARE_TOTAL_SIZE : 0;
        $maxShareTotalSize = $configuredMaxShareTotalSize > 0
            ? $configuredMaxShareTotalSize
            : $defaultMaxShareTotalSize;
        $sharePayloadSize = $sizeBytes;

        if ($sharePayloadSize > $maxShareTotalSize) {
            throw new DomainException('Share troppo grande (max ' . ($maxShareTotalSize / 1024 / 1024) . ' MiB complessivi)');
        }
        
        // Leggi IV
        if (!isset($_FILES['iv']) || $_FILES['iv']['error'] !== UPLOAD_ERR_OK) {
            throw new DomainException('IV mancante');
        }
        
        $iv = file_get_contents($_FILES['iv']['tmp_name']);
        if (strlen($iv) !== 12) {
            throw new DomainException('IV non valido (deve essere 12 bytes)');
        }

        // Durata link: whitelist lato server (1month massimo)
        $allowedExpiries = [
            '1hour' => '+1 hour',
            '1day' => '+1 day',
            '1week' => '+1 week',
            '1month' => '+1 month'
        ];
        $expiryPreset = isset($_POST['expiry']) ? trim((string)$_POST['expiry']) : '1month';
        if (!isset($allowedExpiries[$expiryPreset])) {
            throw new DomainException('Durata link non valida');
        }
        $expiresAt = (new DateTimeImmutable('now'))->modify($allowedExpiries[$expiryPreset]);
        if (!$expiresAt) {
            throw new Exception('Errore interno calcolo scadenza');
        }
        
        // Valida tutti i file associati prima di iniziare la persistenza
        $validatedFiles = [];
        $configuredMaxFilesPerProject = defined('MAX_FILES_PER_PROJECT') ? (int) MAX_FILES_PER_PROJECT : 0;
        $maxFilesPerProject = $configuredMaxFilesPerProject > 0
            ? min($configuredMaxFilesPerProject, 2)
            : 2;
        if (isset($_POST['files']) && is_array($_POST['files']) && count($_POST['files']) > $maxFilesPerProject) {
            throw new DomainException('Troppi file associati al progetto (max ' . $maxFilesPerProject . ')');
        }

        if (isset($_POST['files']) && is_array($_POST['files'])) {
            foreach ($_POST['files'] as $fileInfo) {
                $fileData = json_decode($fileInfo, true);
                if (!$fileData || !isset($fileData['fileId'])) {
                    throw new DomainException('Descrittore file non valido');
                }

                $fileId = $fileData['fileId'];
                $mimeType = isset($fileData['mimeType']) ? trim((string)$fileData['mimeType']) : 'application/octet-stream';
                $fileName = isset($fileData['fileName']) ? trim((string)$fileData['fileName']) : null;

                if (strlen($mimeType) > 100 || !preg_match('/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i', $mimeType)) {
                    $mimeType = 'application/octet-stream';
                }
                if ($fileName !== null && $fileName !== '') {
                    $fileName = preg_replace('/[\r\n]+/', '', $fileName);
                    if (strlen($fileName) > 255) {
                        $fileName = substr($fileName, 0, 255);
                    }
                } else {
                    $fileName = null;
                }
                
                // Valida fileId
                if (!is_string($fileId) || !preg_match('/^[a-zA-Z0-9_-]{32}$/', $fileId)) {
                    throw new DomainException('ID file non valido');
                }

                $fileKey = 'file_' . $fileId;
                $ivKey = 'iv_' . $fileId;

                if (!isset($_FILES[$fileKey]) || $_FILES[$fileKey]['error'] !== UPLOAD_ERR_OK) {
                    throw new DomainException($fileId . ': file mancante');
                }

                $uploadedFileSize = filesize($_FILES[$fileKey]['tmp_name']);
                if ($uploadedFileSize === false || $uploadedFileSize > MAX_FILE_SIZE) {
                    throw new DomainException($fileId . ': file troppo grande');
                }

                if (!isset($_FILES[$ivKey]) || $_FILES[$ivKey]['error'] !== UPLOAD_ERR_OK) {
                    throw new DomainException($fileId . ': IV mancante');
                }

                $fileIv = file_get_contents($_FILES[$ivKey]['tmp_name']);
                if ($fileIv === false || strlen($fileIv) !== 12) {
                    throw new DomainException($fileId . ': IV non valido (deve essere 12 bytes)');
                }

                if ($uploadedFileSize > $maxShareTotalSize - $sharePayloadSize) {
                    throw new DomainException('Share troppo grande (max ' . ($maxShareTotalSize / 1024 / 1024) . ' MiB complessivi)');
                }
                $sharePayloadSize += $uploadedFileSize;

                $validatedFiles[] = [
                    'id' => $fileId,
                    'mime_type' => $mimeType,
                    'file_name' => $fileName,
                    'file_path' => $_FILES[$fileKey]['tmp_name'],
                    'iv' => $fileIv
                ];
            }
        }

        $filesSaved = 0;
        $filesErrors = [];

        $db->beginTransaction();

        try {
            // Inserisci progetto nel database
            $stmt = $db->prepare("
                INSERT INTO shared_projects (id, encrypted_data, iv, size_bytes, expires_at)
                VALUES (?, ?, ?, ?, ?)
            ");

            $stmt->execute([
                $projectId,
                $encryptedData,
                $iv,
                $sizeBytes,
                $expiresAt->format('Y-m-d H:i:s')
            ]);

            // Salva tutti i file validati, uno alla volta
            $stmtFile = $db->prepare("
                INSERT INTO shared_files
                (id, project_id, encrypted_file, iv, mime_type, original_size, encrypted_size, file_name)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ");

            foreach ($validatedFiles as $validatedFile) {
                $encryptedFile = file_get_contents($validatedFile['file_path']);
                if ($encryptedFile === false) {
                    throw new Exception($validatedFile['id'] . ': errore lettura file');
                }

                $fileSize = strlen($encryptedFile);
                if ($fileSize > MAX_FILE_SIZE) {
                    throw new DomainException($validatedFile['id'] . ': file troppo grande');
                }

                // Nota: original_size è stimato (non possiamo decrittografare)
                $stmtFile->execute([
                    $validatedFile['id'],
                    $projectId,
                    $encryptedFile,
                    $validatedFile['iv'],
                    $validatedFile['mime_type'],
                    $fileSize, // Stima
                    $fileSize,
                    $validatedFile['file_name']
                ]);

                $filesSaved++;
            }

            $db->commit();
        } catch (Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            throw $e;
        }
        
        // Risposta successo
        echo json_encode([
            'status' => 'ok',
            'id' => $projectId,
            'expiry' => $expiryPreset,
            'expires_at' => $expiresAt->format('Y-m-d H:i:s'),
            'files_saved' => $filesSaved,
            'files_errors' => $filesErrors
        ]);
        
    } elseif ($_SERVER['REQUEST_METHOD'] === 'GET') {
        // ============================================
        // GET: Recupera progetto
        // ============================================
        
        if (!isset($_GET['id']) || empty($_GET['id'])) {
            throw new DomainException('ID progetto mancante');
        }
        
        $projectId = trim($_GET['id']);
        
        // Validazione ID
        if (!preg_match('/^[a-zA-Z0-9]{32}$/', $projectId)) {
            throw new DomainException('ID progetto non valido');
        }
        
        // Recupera progetto
        $stmt = $db->prepare("
            SELECT encrypted_data, iv, expires_at 
            FROM shared_projects 
            WHERE id = ?
        ");
        $stmt->execute([$projectId]);
        $project = $stmt->fetch();
        
        if (!$project) {
            http_response_code(404);
            throw new DomainException('Progetto non trovato');
        }
        
        // Verifica scadenza
        if ($project['expires_at'] && strtotime($project['expires_at']) <= time()) {
            http_response_code(410); // Gone
            throw new DomainException('Link scaduto');
        }
        
        // Aggiorna statistiche accesso
        $stmtUpdate = $db->prepare("
            UPDATE shared_projects 
            SET access_count = access_count + 1, 
                last_accessed = NOW() 
            WHERE id = ?
        ");
        $stmtUpdate->execute([$projectId]);
        
        // Restituisci dati binari (encrypted_data + iv)
        // Cambia header per GET (non JSON)
        header('Content-Type: application/octet-stream', true);
        header('Content-Disposition: attachment; filename="project.dat"');
        header('Content-Length: ' . (strlen($project['encrypted_data']) + strlen($project['iv'])));
        
        // Prima l'IV (12 bytes), poi i dati crittografati
        echo $project['iv'];
        echo $project['encrypted_data'];
        exit; // Importante: esci dopo output binario
        
    } else {
        throw new DomainException('Metodo non supportato');
    }
    
} catch (DomainException $e) {
    // Assicurati che non ci sia output prima
    if (!headers_sent()) {
        if (http_response_code() < 400) {
            http_response_code(400);
        }
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode([
        'status' => 'error',
        'message' => $e->getMessage()
    ]);
    error_log("Share API error: " . $e->getMessage());
    exit;
} catch (Throwable $e) {
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode([
        'status' => 'error',
        'message' => 'Errore interno del server'
    ]);
    error_log('Share API internal error (' . get_class($e) . '): ' . $e->getMessage());
    exit;
}

