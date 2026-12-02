<?php
/**
 * Cleanup cron per progetti condivisi scaduti.
 *
 * Uso:
 *   php api/cleanup-shared-projects.php
 *   php api/cleanup-shared-projects.php --dry-run
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    echo "Forbidden\n";
    exit(1);
}

require_once __DIR__ . '/db.php';

$dryRun = in_array('--dry-run', $argv, true);

try {
    $cleanupNow = new DateTimeImmutable('now');
    $cleanupCutoff = $cleanupNow->format('Y-m-d H:i:s');
    $db = Database::getInstance()->getConnection();

    $countStmt = $db->prepare("
        SELECT COUNT(*) 
        FROM shared_projects
        WHERE expires_at IS NOT NULL
          AND expires_at <= ?
    ");
    $countStmt->execute([$cleanupCutoff]);
    $eligible = (int) $countStmt->fetchColumn();

    $deleted = 0;
    if (!$dryRun && $eligible > 0) {
        $deleteStmt = $db->prepare("
            DELETE FROM shared_projects
            WHERE expires_at IS NOT NULL
              AND expires_at <= ?
        ");
        $deleteStmt->execute([$cleanupCutoff]);
        $deleted = $deleteStmt->rowCount();
    }

    echo '[' . $cleanupCutoff . '] share-cleanup dry_run=' . ($dryRun ? '1' : '0') .
        ' zero_grace=1' .
        ' cutoff=' . $cleanupCutoff .
        ' eligible=' . $eligible .
        ' deleted=' . $deleted .
        PHP_EOL;
    exit(0);
} catch (Throwable $e) {
    $timestamp = (new DateTimeImmutable('now'))->format('Y-m-d H:i:s');
    fwrite(STDERR, '[' . $timestamp . '] share-cleanup error: ' . $e->getMessage() . PHP_EOL);
    exit(1);
}
