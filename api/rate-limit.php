<?php
/**
 * Rate limiting minimale file-based per endpoint API.
 * Chiave: bucket + IP client.
 */

if (!function_exists('sc_get_client_ip')) {
    function sc_get_client_ip() {
        $ip = isset($_SERVER['REMOTE_ADDR']) ? trim((string)$_SERVER['REMOTE_ADDR']) : '';
        if ($ip === '') {
            $ip = '0.0.0.0';
        }
        return $ip;
    }
}

if (!function_exists('sc_rate_limit_storage_dir')) {
    function sc_rate_limit_storage_dir() {
        static $storageDir = null;
        if ($storageDir !== null) {
            return $storageDir;
        }

        $configuredPath = defined('RATE_LIMIT_STORAGE_PATH') ? trim((string) RATE_LIMIT_STORAGE_PATH) : '';
        if ($configuredPath !== '') {
            $storageDir = $configuredPath;
        } else {
            $instanceHash = substr(hash('sha256', __DIR__), 0, 12);
            $storageDir = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR) .
                DIRECTORY_SEPARATOR .
                'scholasticad_rate_limit_' .
                $instanceHash;
        }

        if (!is_dir($storageDir)) {
            @mkdir($storageDir, 0775, true);
        }

        return $storageDir;
    }
}

if (!function_exists('sc_rate_limit')) {
    function sc_rate_limit($bucket, $maxRequests, $windowSeconds) {
        $maxRequests = (int) $maxRequests;
        $windowSeconds = (int) $windowSeconds;
        $now = time();

        if ($maxRequests <= 0 || $windowSeconds <= 0) {
            return [
                'allowed' => true,
                'limit' => $maxRequests,
                'remaining' => $maxRequests,
                'reset' => $now,
                'retry_after' => 0
            ];
        }

        $storageDir = sc_rate_limit_storage_dir();
        if (!is_dir($storageDir) || !is_writable($storageDir)) {
            error_log('[RateLimit] Storage non disponibile: ' . $storageDir);
            return [
                'allowed' => true,
                'limit' => $maxRequests,
                'remaining' => $maxRequests,
                'reset' => $now + $windowSeconds,
                'retry_after' => 0
            ];
        }

        $ip = sc_get_client_ip();
        $key = hash('sha256', (string)$bucket . '|' . $ip);
        $filePath = $storageDir . DIRECTORY_SEPARATOR . $key . '.json';
        $handle = @fopen($filePath, 'c+');

        if ($handle === false) {
            error_log('[RateLimit] Impossibile aprire file: ' . $filePath);
            return [
                'allowed' => true,
                'limit' => $maxRequests,
                'remaining' => $maxRequests,
                'reset' => $now + $windowSeconds,
                'retry_after' => 0
            ];
        }

        try {
            if (!flock($handle, LOCK_EX)) {
                fclose($handle);
                return [
                    'allowed' => true,
                    'limit' => $maxRequests,
                    'remaining' => $maxRequests,
                    'reset' => $now + $windowSeconds,
                    'retry_after' => 0
                ];
            }

            $raw = stream_get_contents($handle);
            $requests = [];
            if (is_string($raw) && trim($raw) !== '') {
                $decoded = json_decode($raw, true);
                if (is_array($decoded) && isset($decoded['requests']) && is_array($decoded['requests'])) {
                    $requests = $decoded['requests'];
                }
            }

            $threshold = $now - $windowSeconds;
            $filtered = [];
            foreach ($requests as $timestamp) {
                $timestamp = (int) $timestamp;
                if ($timestamp > $threshold) {
                    $filtered[] = $timestamp;
                }
            }
            sort($filtered, SORT_NUMERIC);

            $allowed = count($filtered) < $maxRequests;
            if ($allowed) {
                $filtered[] = $now;
            }

            $currentCount = count($filtered);
            $oldest = $currentCount > 0 ? (int) $filtered[0] : $now;
            $reset = $oldest + $windowSeconds;
            $retryAfter = $allowed ? 0 : max(1, $reset - $now);
            $remaining = max(0, $maxRequests - $currentCount);

            rewind($handle);
            ftruncate($handle, 0);
            fwrite($handle, json_encode([
                'updated_at' => $now,
                'requests' => $filtered
            ]));
            fflush($handle);
            flock($handle, LOCK_UN);
            fclose($handle);

            return [
                'allowed' => $allowed,
                'limit' => $maxRequests,
                'remaining' => $remaining,
                'reset' => $reset,
                'retry_after' => $retryAfter
            ];
        } catch (Throwable $e) {
            @flock($handle, LOCK_UN);
            @fclose($handle);
            error_log('[RateLimit] Errore interno: ' . $e->getMessage());
            return [
                'allowed' => true,
                'limit' => $maxRequests,
                'remaining' => $maxRequests,
                'reset' => $now + $windowSeconds,
                'retry_after' => 0
            ];
        }
    }
}

if (!function_exists('sc_apply_rate_limit_or_respond')) {
    function sc_apply_rate_limit_or_respond($bucket, $maxRequests, $windowSeconds) {
        $result = sc_rate_limit($bucket, $maxRequests, $windowSeconds);

        header('X-RateLimit-Limit: ' . (int)$result['limit']);
        header('X-RateLimit-Remaining: ' . (int)$result['remaining']);
        header('X-RateLimit-Reset: ' . (int)$result['reset']);

        if ($result['allowed']) {
            return true;
        }

        if (!headers_sent()) {
            http_response_code(429);
            header('Retry-After: ' . (int)$result['retry_after']);
            header('Content-Type: application/json; charset=utf-8');
        }

        echo json_encode([
            'status' => 'error',
            'message' => 'Troppe richieste da questo IP. Riprova tra qualche secondo.',
            'retry_after' => (int)$result['retry_after']
        ]);
        exit;
    }
}
