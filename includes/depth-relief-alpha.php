<?php
function scholasticad_depth_relief_alpha_enabled() {
    $segments = explode('/', strtolower(trim($_SERVER['SCRIPT_NAME'] ?? '', '/')));
    if (in_array('app', $segments, true)) {
        return false;
    }
    $configured = getenv('SCHOLASTICAD_DEPTH_RELIEF_ALPHA');
    if ($configured !== false) {
        return $configured === '1';
    }
    if (in_array('beta', $segments, true)) {
        return true;
    }
    $host = $_SERVER['HTTP_HOST'] ?? '';
    return preg_match('/^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]+)?$/iD', $host) === 1 &&
        in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true);
}
