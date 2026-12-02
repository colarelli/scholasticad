<?php
/**
 * Verifica password share con protezione brute-force per caller.
 */

if (!function_exists('sc_share_guard_file_path')) {
    function sc_share_guard_file_path() {
        $customPath = defined('SHARE_AUTH_GUARD_FILE') ? trim((string) SHARE_AUTH_GUARD_FILE) : '';
        if ($customPath !== '') {
            return $customPath;
        }
        $instanceHash = substr(hash('sha256', __DIR__), 0, 12);
        return rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR) .
            DIRECTORY_SEPARATOR .
            'scholasticad_share_auth_' . $instanceHash . '.json';
    }
}

if (!function_exists('sc_share_auth_caller_key')) {
    function sc_share_auth_caller_key() {
        // REMOTE_ADDR è l'unica identità accettata; nessun header inoltrato è considerato affidabile.
        $remoteAddress = isset($_SERVER['REMOTE_ADDR']) ? trim((string) $_SERVER['REMOTE_ADDR']) : '';
        if ($remoteAddress === '') {
            $remoteAddress = 'unknown-remote-address';
        }
        return hash('sha256', $remoteAddress);
    }
}

if (!function_exists('sc_normalize_share_guard_state')) {
    function sc_normalize_share_guard_state($decoded, $now, $windowSeconds) {
        $normalized = ['callers' => []];
        if (!is_array($decoded) || !isset($decoded['callers']) || !is_array($decoded['callers'])) {
            // Il vecchio stato globale e i dati non riconosciuti sono intenzionalmente ignorati.
            return $normalized;
        }

        $threshold = $now - $windowSeconds;
        foreach ($decoded['callers'] as $callerKey => $callerState) {
            if (!is_string($callerKey) || !preg_match('/^[a-f0-9]{64}$/', $callerKey) || !is_array($callerState)) {
                continue;
            }

            $failures = [];
            $storedFailures = isset($callerState['failures']) && is_array($callerState['failures'])
                ? $callerState['failures']
                : [];
            foreach ($storedFailures as $timestamp) {
                $timestamp = (int) $timestamp;
                if ($timestamp > $threshold && $timestamp <= $now) {
                    $failures[] = $timestamp;
                }
            }
            sort($failures, SORT_NUMERIC);

            $lockUntil = isset($callerState['lock_until']) ? (int) $callerState['lock_until'] : 0;
            if ($lockUntil < 0) {
                $lockUntil = 0;
            }

            if ($lockUntil <= $now && count($failures) === 0) {
                continue;
            }

            $normalized['callers'][$callerKey] = [
                'failures' => $failures,
                'lock_until' => $lockUntil
            ];
        }

        return $normalized;
    }
}

if (!function_exists('sc_verify_share_password')) {
    function sc_verify_share_password($providedPassword) {
        $requiredSharePassword = defined('SHARE_API_PASSWORD') ? (string) SHARE_API_PASSWORD : '';
        if ($requiredSharePassword === '') {
            return [
                'ok' => false,
                'http_status' => 503,
                'message' => 'Password share non configurata sul server'
            ];
        }

        $maxFailedAttempts = defined('SHARE_AUTH_MAX_FAILED_ATTEMPTS') ? (int) SHARE_AUTH_MAX_FAILED_ATTEMPTS : 8;
        $windowSeconds = defined('SHARE_AUTH_WINDOW_SECONDS') ? (int) SHARE_AUTH_WINDOW_SECONDS : 300;
        $lockSeconds = defined('SHARE_AUTH_LOCK_SECONDS') ? (int) SHARE_AUTH_LOCK_SECONDS : 600;
        if ($maxFailedAttempts < 1) {
            $maxFailedAttempts = 1;
        }
        if ($windowSeconds < 1) {
            $windowSeconds = 300;
        }
        if ($lockSeconds < 1) {
            $lockSeconds = 600;
        }

        $providedPassword = trim((string) $providedPassword);
        $passwordMatches = hash_equals($requiredSharePassword, $providedPassword);
        $callerKey = sc_share_auth_caller_key();
        $guardPath = sc_share_guard_file_path();
        $guardDir = dirname($guardPath);
        if (!is_dir($guardDir)) {
            @mkdir($guardDir, 0775, true);
        }

        $now = time();
        $state = ['callers' => []];

        $handle = @fopen($guardPath, 'c+');
        if ($handle === false) {
            // Fail-open sulla protezione brute-force, ma non sulla password
            if (!$passwordMatches) {
                return [
                    'ok' => false,
                    'http_status' => 401,
                    'message' => 'Password non valida'
                ];
            }
            return ['ok' => true];
        }

        try {
            if (!flock($handle, LOCK_EX)) {
                fclose($handle);
                if (!$passwordMatches) {
                    return [
                        'ok' => false,
                        'http_status' => 401,
                        'message' => 'Password non valida'
                    ];
                }
                return ['ok' => true];
            }

            $raw = stream_get_contents($handle);
            if (is_string($raw) && trim($raw) !== '') {
                $decoded = json_decode($raw, true);
                $state = sc_normalize_share_guard_state($decoded, $now, $windowSeconds);
            }

            if ($passwordMatches) {
                // Una password corretta rimuove solo lo stato del caller corrente, anche se bloccato.
                unset($state['callers'][$callerKey]);
                $result = ['ok' => true];
            } else {
                $callerState = isset($state['callers'][$callerKey])
                    ? $state['callers'][$callerKey]
                    : ['failures' => [], 'lock_until' => 0];

                // Le richieste errate durante il lock non ne estendono la durata.
                if ($callerState['lock_until'] > $now) {
                    $result = [
                        'ok' => false,
                        'http_status' => 429,
                        'message' => 'Troppi tentativi. Riprova tra qualche minuto.',
                        'retry_after' => max(1, $callerState['lock_until'] - $now)
                    ];
                } else {
                    $callerState['failures'][] = $now;
                    if (count($callerState['failures']) >= $maxFailedAttempts) {
                        $callerState['lock_until'] = $now + $lockSeconds;
                        $result = [
                            'ok' => false,
                            'http_status' => 429,
                            'message' => 'Troppi tentativi. Riprova tra qualche minuto.',
                            'retry_after' => $lockSeconds
                        ];
                    } else {
                        $callerState['lock_until'] = 0;
                        $result = [
                            'ok' => false,
                            'http_status' => 401,
                            'message' => 'Password non valida'
                        ];
                    }
                    $state['callers'][$callerKey] = $callerState;
                }
            }

            rewind($handle);
            ftruncate($handle, 0);
            fwrite($handle, json_encode($state));
            fflush($handle);
            flock($handle, LOCK_UN);
            fclose($handle);

            return $result;
        } catch (Throwable $e) {
            @flock($handle, LOCK_UN);
            @fclose($handle);
            error_log('Share password guard error: ' . $e->getMessage());
            if (!$passwordMatches) {
                return [
                    'ok' => false,
                    'http_status' => 401,
                    'message' => 'Password non valida'
                ];
            }
            return ['ok' => true];
        }
    }
}
