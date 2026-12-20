<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    exit("403 Forbidden\n");
}

/**
 * Egyptian Canadian Company (EC) — CLI-Only RFQ Recovery & Failed-Email Resend Tool
 * Usage:
 *   php tools/rfq-resend-failed.php --list
 *   php tools/rfq-resend-failed.php --export <reference_id|all>
 *   php tools/rfq-resend-failed.php --resend [--ref EC-YYYYMMDD-XXXXXX] [--dry-run]
 *   Optional: --storage-dir=/path/to/storage
 */

function ec_cli_resolve_storage(?string $override): ?string {
    if ($override !== null && $override !== '') {
        return is_dir($override) ? $override : null;
    }
    $outsideDir = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'ec_rfq_private';
    if (is_dir($outsideDir)) {
        return $outsideDir;
    }
    $localDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'api' . DIRECTORY_SEPARATOR . '_storage';
    if (is_dir($localDir)) {
        return $localDir;
    }
    return null;
}

function ec_cli_read_jsonl(string $file): array {
    if (!is_file($file)) return [];
    $rows = [];
    $lines = file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) return [];
    foreach ($lines as $line) {
        $decoded = json_decode($line, true);
        if (is_array($decoded)) {
            $rows[] = $decoded;
        }
    }
    return $rows;
}

function ec_cli_load_rfqs(string $storageDir): array {
    $all = [];
    $files = glob($storageDir . DIRECTORY_SEPARATOR . 'rfq-*.jsonl') ?: [];
    sort($files);
    foreach ($files as $file) {
        foreach (ec_cli_read_jsonl($file) as $row) {
            if (!empty($row['reference_id'])) {
                $all[(string) $row['reference_id']] = $row;
            }
        }
    }
    return $all;
}

function ec_cli_load_mail_status(string $storageDir): array {
    $statusMap = [];
    foreach (ec_cli_read_jsonl($storageDir . DIRECTORY_SEPARATOR . 'mail-status.jsonl') as $row) {
        if (!empty($row['reference_id'])) {
            $statusMap[(string) $row['reference_id']] = (bool) ($row['mail_sent'] ?? false);
        }
    }
    return $statusMap;
}

$args = array_slice($argv, 1);
$mode = null;
$targetRef = null;
$dryRun = false;
$storageOverride = null;

for ($i = 0; $i < count($args); $i++) {
    $arg = $args[$i];
    if ($arg === '--list') {
        $mode = 'list';
    } elseif ($arg === '--export') {
        $mode = 'export';
        $targetRef = $args[++$i] ?? 'all';
    } elseif ($arg === '--resend') {
        $mode = 'resend';
    } elseif ($arg === '--dry-run') {
        $dryRun = true;
    } elseif ($arg === '--ref') {
        $targetRef = $args[++$i] ?? null;
    } elseif (strpos($arg, '--storage-dir=') === 0) {
        $storageOverride = substr($arg, strlen('--storage-dir='));
    }
}

if ($mode === null) {
    fwrite(STDERR, "Usage: php tools/rfq-resend-failed.php [--list | --export <ref|all> | --resend [--ref <ref>] [--dry-run]] [--storage-dir=<path>]\n");
    exit(1);
}

$storageDir = ec_cli_resolve_storage($storageOverride);
if ($storageDir === null) {
    fwrite(STDERR, "No RFQ storage directory found.\n");
    exit(2);
}

$rfqs = ec_cli_load_rfqs($storageDir);
$mailStatus = ec_cli_load_mail_status($storageDir);
$queueFile = $storageDir . DIRECTORY_SEPARATOR . 'mail-retry-queue.jsonl';

if ($mode === 'list') {
    if (empty($rfqs)) {
        echo "No stored RFQ records found in {$storageDir}.\n";
        exit(0);
    }
    foreach ($rfqs as $ref => $row) {
        $sent = $mailStatus[$ref] ?? null;
        $statusLabel = $sent === true ? 'sent' : ($sent === false ? 'pending_retry' : 'unknown');
        echo sprintf(
            "%s | %s | %s | %s | %s\n",
            $ref,
            $row['submitted_at_utc'] ?? '-',
            $row['product'] ?? '-',
            $row['quantity'] ?? '-',
            $statusLabel
        );
    }
    exit(0);
}

if ($mode === 'export') {
    if ($targetRef === 'all' || $targetRef === null) {
        echo json_encode(array_values($rfqs), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
        exit(0);
    }
    if (!isset($rfqs[$targetRef])) {
        fwrite(STDERR, "Reference ID not found: {$targetRef}\n");
        exit(3);
    }
    echo json_encode($rfqs[$targetRef], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
    exit(0);
}

// Mode: --resend
$queueRows = ec_cli_read_jsonl($queueFile);
$pendingByRef = [];
foreach ($queueRows as $qRow) {
    if (!empty($qRow['reference_id'])) {
        $pendingByRef[(string) $qRow['reference_id']] = $qRow;
    }
}

// Also synthesize queue items for any stored RFQ whose latest mail_status is false even if not yet queued
foreach ($rfqs as $ref => $row) {
    if (($mailStatus[$ref] ?? true) === false && !isset($pendingByRef[$ref])) {
        $subjectText = '[EC RFQ ' . $ref . '] ' . ($row['product'] ?? '') . ' - ' . ($row['quantity'] ?? '');
        $bodyLines = [
            'Recovered Quote Request — Egyptian Canadian Company (ec-egypt.com)',
            'Reference ID: ' . $ref,
            'Submitted (UTC): ' . ($row['submitted_at_utc'] ?? ''),
            'Language: ' . ($row['language'] ?? 'en'),
            'Request Kind: ' . ($row['request_kind'] ?? 'quote'),
            'Name: ' . trim(($row['first_name'] ?? '') . ' ' . ($row['last_name'] ?? '')),
            'Email: ' . (($row['email'] ?? '') !== '' ? $row['email'] : '(not provided)'),
            'Phone / WhatsApp: ' . (($row['tel'] ?? '') !== '' ? $row['tel'] : '(not provided)'),
            'Product & Grade: ' . ($row['product'] ?? ''),
            'Quantity & Unit: ' . ($row['quantity'] ?? ''),
            'Delivery City/Country: ' . ($row['destination'] ?? ''),
        ];
        if (!empty($row['origin_preference'])) $bodyLines[] = 'Origin Preference: ' . $row['origin_preference'];
        if (!empty($row['packaging'])) $bodyLines[] = 'Packaging: ' . $row['packaging'];
        if (!empty($row['supply_schedule'])) $bodyLines[] = 'Supply Schedule: ' . $row['supply_schedule'];
        if (!empty($row['lot_specification'])) $bodyLines[] = 'Sample / Lot Spec: ' . $row['lot_specification'];
        if (!empty($row['message'])) $bodyLines[] = 'Message: ' . $row['message'];
        $pendingByRef[$ref] = [
            'reference_id' => $ref,
            'queued_at_utc' => gmdate('c'),
            'last_attempt_utc' => gmdate('c'),
            'to' => 'info@ec-egypt.com',
            'subject' => $subjectText,
            'body' => implode("\r\n", $bodyLines),
            'reply_to' => (string) ($row['email'] ?? ''),
            'attempts' => 1,
            'status' => 'pending',
        ];
    }
}

$targets = array_filter($pendingByRef, static function (array $item) use ($targetRef): bool {
    if (($item['status'] ?? 'pending') === 'sent') return false;
    if ($targetRef !== null && $item['reference_id'] !== $targetRef) return false;
    return true;
});

if (empty($targets)) {
    echo "No pending failed RFQ emails to resend.\n";
    exit(0);
}

$mailLogFile = $storageDir . DIRECTORY_SEPARATOR . 'mail-status.jsonl';
foreach ($targets as $ref => $item) {
    if ($dryRun) {
        echo "[DRY-RUN] Would resend {$ref} to {$item['to']} (attempts: " . ($item['attempts'] ?? 1) . ")\n";
        continue;
    }

    $encodedSubject = '=?UTF-8?B?' . base64_encode((string) $item['subject']) . '?=';
    $headers = [
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
        'From: Egyptian Canadian Company <noreply@ec-egypt.com>',
        'X-EC-Reference: ' . $ref,
        'X-EC-Recovery-Resend: true',
    ];
    $replyTo = preg_replace('/[\r\n]+/', '', (string) ($item['reply_to'] ?? ''));
    if ($replyTo !== '' && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) {
        $headers[] = 'Reply-To: ' . $replyTo;
    }

    $sent = @mail((string) $item['to'], $encodedSubject, (string) $item['body'], implode("\r\n", $headers), '-f noreply@ec-egypt.com');
    $pendingByRef[$ref]['attempts'] = ((int) ($item['attempts'] ?? 1)) + 1;
    $pendingByRef[$ref]['last_attempt_utc'] = gmdate('c');
    if ($sent) {
        $pendingByRef[$ref]['status'] = 'sent';
        $pendingByRef[$ref]['sent_at_utc'] = gmdate('c');
    }

    if ($mFp = @fopen($mailLogFile, 'ab')) {
        flock($mFp, LOCK_EX);
        fwrite($mFp, json_encode([
            'reference_id' => $ref,
            'at' => gmdate('c'),
            'mail_sent' => (bool) $sent,
            'recovery_resend' => true,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
        fflush($mFp);
        flock($mFp, LOCK_UN);
        fclose($mFp);
        @chmod($mailLogFile, 0600);
    }

    echo ($sent ? "[RESENT OK] " : "[RESEND FAILED] ") . $ref . "\n";
}

if (!$dryRun) {
    $qFp = @fopen($queueFile, 'c+b');
    if ($qFp) {
        flock($qFp, LOCK_EX);
        $merged = [];
        while (($line = fgets($qFp)) !== false) {
            $row = json_decode($line, true);
            if (is_array($row) && !empty($row['reference_id'])) {
                $merged[(string) $row['reference_id']] = $row;
            }
        }
        foreach ($pendingByRef as $qRef => $qItem) {
            if (($qItem['status'] ?? '') === 'sent') {
                unset($qItem['body'], $qItem['reply_to']);
            }
            $merged[$qRef] = $qItem;
        }
        ftruncate($qFp, 0);
        rewind($qFp);
        foreach ($merged as $mItem) {
            fwrite($qFp, json_encode($mItem, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
        }
        fflush($qFp);
        flock($qFp, LOCK_UN);
        fclose($qFp);
        @chmod($queueFile, 0600);
    }
}
