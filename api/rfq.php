<?php
declare(strict_types=1);

/**
 * Egyptian Canadian Company (EC) — Server-Side RFQ Intake Endpoint ($0.00 Hostinger PHP)
 * - Validates and sanitizes JSON POST payloads
 * - Enforces Honeypot, Same-Origin check, Daily-Salted IP Rate Limiting, and Idempotency Deduplication
 * - Persists records atomically (flock + JSON_UNESCAPED_UNICODE) to non-public storage BEFORE returning success
 * - Sends notification email via PHP mail() with safe headers and records mail delivery status
 */

@umask(0077);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Robots-Tag: noindex, nofollow');

function ec_respond(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    header('Allow: POST, OPTIONS');
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    ec_respond(405, ['ok' => false, 'error' => 'method_not_allowed']);
}

// Same-origin guard when Origin/Referer is provided by browsers
$allowedHosts = ['ec-egypt.com', 'www.ec-egypt.com', 'localhost', '127.0.0.1'];
foreach (['HTTP_ORIGIN', 'HTTP_REFERER'] as $hdr) {
    if (isset($_SERVER[$hdr]) && trim((string) $_SERVER[$hdr]) !== '') {
        $rawOrigin = strtolower(trim((string) $_SERVER[$hdr]));
        if ($rawOrigin === 'null') {
            ec_respond(403, ['ok' => false, 'error' => 'forbidden_origin']);
        }
        $host = strtolower((string) parse_url((string) $_SERVER[$hdr], PHP_URL_HOST));
        if ($host === '' || !in_array($host, $allowedHosts, true)) {
            ec_respond(403, ['ok' => false, 'error' => 'forbidden_origin']);
        }
    }
}

$contentType = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? ''));
if ($contentType !== '' && strpos($contentType, 'application/json') === false) {
    ec_respond(415, ['ok' => false, 'error' => 'unsupported_media_type']);
}

$raw = file_get_contents('php://input', false, null, 0, 16385);
if ($raw === false || strlen($raw) === 0 || strlen($raw) > 16384) {
    ec_respond(400, ['ok' => false, 'error' => 'invalid_payload_size']);
}

$data = json_decode($raw, true);
if (!is_array($data)) {
    ec_respond(400, ['ok' => false, 'error' => 'invalid_json']);
}

$lang = (isset($data['language']) && $data['language'] === 'ar') ? 'ar' : 'en';

// Honeypot check: return benign 200 without storing or emailing
$honeypot = (isset($data['company_website']) && is_scalar($data['company_website']))
    ? trim((string) $data['company_website'])
    : '';
if ($honeypot !== '') {
    ec_respond(200, [
        'ok' => true,
        'stored' => false,
        'reference_id' => 'EC-00000000-000000',
        'email_notified' => false,
    ]);
}

function ec_clean_line($value, int $maxLen): string {
    if (!is_scalar($value)) return '';
    $str = trim((string) $value);
    $str = preg_replace('/[\r\n\t\x00-\x1F\x7F]+/u', ' ', $str) ?? '';
    $str = preg_replace('/\s{2,}/u', ' ', $str) ?? '';
    if (function_exists('mb_substr')) {
        return mb_substr($str, 0, $maxLen, 'UTF-8');
    }
    return substr($str, 0, $maxLen);
}

function ec_clean_multiline($value, int $maxLen): string {
    if (!is_scalar($value)) return '';
    $str = trim((string) $value);
    $str = str_replace(["\r\n", "\r"], "\n", $str);
    $str = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/u', '', $str) ?? '';
    if (function_exists('mb_substr')) {
        return mb_substr($str, 0, $maxLen, 'UTF-8');
    }
    return substr($str, 0, $maxLen);
}

$firstName = ec_clean_line($data['first_name'] ?? '', 80);
$lastName = ec_clean_line($data['last_name'] ?? '', 80);
$email = ec_clean_line($data['email'] ?? '', 120);
$tel = ec_clean_line($data['tel'] ?? '', 60);
$product = ec_clean_line($data['product'] ?? '', 160);
$quantity = ec_clean_line($data['quantity'] ?? '', 120);
$destination = ec_clean_line($data['destination'] ?? '', 160);
$originPreference = ec_clean_line($data['origin_preference'] ?? '', 120);
$packaging = ec_clean_line($data['packaging'] ?? '', 120);
$supplySchedule = ec_clean_multiline($data['supply_schedule'] ?? '', 500);
$lotSpecification = ec_clean_multiline($data['lot_specification'] ?? '', 1200);
$message = ec_clean_multiline($data['message'] ?? '', 2000);
$requestKind = (isset($data['request_kind']) && $data['request_kind'] === 'sample') ? 'sample' : 'quote';
$sourcePage = ec_clean_line($data['source_page'] ?? '', 200);
$utmSource = ec_clean_line($data['utm_source'] ?? '', 100);
$utmMedium = ec_clean_line($data['utm_medium'] ?? '', 100);
$utmCampaign = ec_clean_line($data['utm_campaign'] ?? '', 100);
$utmContent = ec_clean_line($data['utm_content'] ?? '', 100);
$idempotencyKey = ec_clean_line($data['idempotency_key'] ?? '', 80);

$missing = [];
if ($firstName === '') $missing[] = 'first_name';
if ($lastName === '') $missing[] = 'last_name';
if ($product === '') $missing[] = 'product';
if ($quantity === '') $missing[] = 'quantity';
if ($destination === '') $missing[] = 'destination';

$hasValidEmail = ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) !== false);
$telDigits = preg_replace('/\D+/', '', $tel) ?? '';
$hasValidTel = ($tel !== '' && preg_match('/^\+?[\d\s\-().]{7,25}$/', $tel) === 1 && strlen($telDigits) >= 7 && strlen($telDigits) <= 20);

if ($email !== '' && !$hasValidEmail) {
    ec_respond(422, [
        'ok' => false,
        'error' => 'invalid_email',
        'fields' => ['email'],
        'message' => $lang === 'ar'
            ? 'يرجى إدخال بريد إلكتروني صحيح.'
            : 'Please enter a valid email address.',
    ]);
}

if ($tel !== '' && !$hasValidTel) {
    ec_respond(422, [
        'ok' => false,
        'error' => 'invalid_tel',
        'fields' => ['tel'],
        'message' => $lang === 'ar'
            ? 'يرجى إدخال رقم هاتف صحيح (7 إلى 20 رقمًا).'
            : 'Please enter a valid phone number (7 to 20 digits).',
    ]);
}

if (!$hasValidEmail && !$hasValidTel) {
    ec_respond(422, [
        'ok' => false,
        'error' => 'contact_required',
        'fields' => ['email', 'tel'],
        'message' => $lang === 'ar'
            ? 'يرجى إدخال بريد إلكتروني صحيح أو رقم هاتف صالح واحد على الأقل.'
            : 'Please provide at least one valid email address or phone number.',
    ]);
}

if (!empty($missing)) {
    ec_respond(422, [
        'ok' => false,
        'error' => 'validation_failed',
        'fields' => $missing,
        'message' => $lang === 'ar'
            ? 'يرجى استكمال الحقول المطلوبة: الاسم الأول، اسم العائلة، المنتج، الكمية، ومدينة التسليم.'
            : 'Please complete the required fields: first name, last name, product, quantity, and delivery city.',
    ]);
}

// Resolve non-public storage directory (prefer outside webroot if open_basedir allows, else .htaccess-protected _storage)
$storageDir = null;
$outsideDir = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'ec_rfq_private';
if (@is_dir($outsideDir) && @is_writable($outsideDir)) {
    $storageDir = $outsideDir;
} elseif (@mkdir($outsideDir, 0700, true) && @is_writable($outsideDir)) {
    $storageDir = $outsideDir;
} else {
    $localDir = __DIR__ . DIRECTORY_SEPARATOR . '_storage';
    if (!is_dir($localDir)) {
        @mkdir($localDir, 0700, true);
    }
    if (is_dir($localDir) && is_writable($localDir)) {
        $storageDir = $localDir;
    }
}

if ($storageDir === null) {
    ec_respond(500, [
        'ok' => false,
        'error' => 'storage_unavailable',
        'message' => $lang === 'ar'
            ? 'تعذر حفظ الطلب مؤقتاً. يمكنك المحاولة مرة أخرى أو المتابعة عبر واتساب.'
            : 'Unable to store your request right now. Please retry or continue via WhatsApp.',
    ]);
}

$today = gmdate('Y-m-d');
$saltFile = $storageDir . DIRECTORY_SEPARATOR . 'salt-' . $today . '.key';
if (!is_file($saltFile)) {
    @file_put_contents($saltFile, bin2hex(random_bytes(32)), LOCK_EX);
    @chmod($saltFile, 0600);
}
$dailySalt = (string) @file_get_contents($saltFile);

// Prune transient rate-limit / dedup / old salt files (>24h) and expired RFQ logs (>180 days)
if (random_int(1, 10) === 1) {
    $cutoff24h = time() - 86400;
    foreach (glob($storageDir . DIRECTORY_SEPARATOR . '{rl-,dedup-,salt-}*', GLOB_BRACE) ?: [] as $f) {
        if (basename($f) !== basename($saltFile) && @filemtime($f) < $cutoff24h) {
            @unlink($f);
        }
    }
    $cutoff180d = time() - (180 * 86400);
    foreach (glob($storageDir . DIRECTORY_SEPARATOR . 'rfq-*.jsonl') ?: [] as $rfqFile) {
        $mtime = @filemtime($rfqFile);
        if ($mtime !== false && $mtime < $cutoff180d) {
            @unlink($rfqFile);
        }
    }
    foreach (['mail-retry-queue.jsonl', 'mail-status.jsonl'] as $auxName) {
        $auxFile = $storageDir . DIRECTORY_SEPARATOR . $auxName;
        if (is_file($auxFile) && ($aFp = @fopen($auxFile, 'c+b'))) {
            flock($aFp, LOCK_EX);
            $kept = [];
            while (($line = fgets($aFp)) !== false) {
                $row = json_decode($line, true);
                if (!is_array($row)) continue;
                $tsStr = (string) ($row['at'] ?? $row['last_attempt_utc'] ?? $row['queued_at_utc'] ?? '');
                $ts = $tsStr !== '' ? strtotime($tsStr) : false;
                if ($ts !== false && $ts < $cutoff180d) continue;
                $kept[] = json_encode($row, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            }
            ftruncate($aFp, 0);
            rewind($aFp);
            if (!empty($kept)) {
                fwrite($aFp, implode("\n", $kept) . "\n");
            }
            fflush($aFp);
            flock($aFp, LOCK_UN);
            fclose($aFp);
            @chmod($auxFile, 0600);
        }
    }
}

// Client IP resolution (Hostinger CDN / Cloudflare / standard proxy)
$clientIp = $_SERVER['HTTP_CF_CONNECTING_IP']
    ?? $_SERVER['HTTP_X_REAL_IP']
    ?? $_SERVER['REMOTE_ADDR']
    ?? '0.0.0.0';
if (strpos($clientIp, ',') !== false) {
    $clientIp = trim(explode(',', $clientIp)[0]);
}
$ipHash = hash_hmac('sha256', $clientIp, $dailySalt !== '' ? $dailySalt : 'ec-fallback-salt');

// Rate limit: max 6 requests per 10 minutes per salted IP hash
$rlFile = $storageDir . DIRECTORY_SEPARATOR . 'rl-' . substr($ipHash, 0, 24) . '.json';
$now = time();
$rlWindow = 600;
$rlMax = 6;
$rlFp = @fopen($rlFile, 'c+b');
if ($rlFp) {
    flock($rlFp, LOCK_EX);
    $rlRaw = stream_get_contents($rlFp);
    $timestamps = json_decode($rlRaw ?: '[]', true);
    if (!is_array($timestamps)) $timestamps = [];
    $timestamps = array_values(array_filter($timestamps, static function ($ts) use ($now, $rlWindow) {
        return is_int($ts) && ($now - $ts) < $rlWindow;
    }));
    if (count($timestamps) >= $rlMax) {
        flock($rlFp, LOCK_UN);
        fclose($rlFp);
        ec_respond(429, [
            'ok' => false,
            'error' => 'rate_limited',
            'message' => $lang === 'ar'
                ? 'تم إرسال عدة طلبات خلال وقت قصير. يرجى الانتظار بضع دقائق أو التواصل عبر واتساب.'
                : 'Too many requests in a short time. Please wait a few minutes or contact us via WhatsApp.',
        ]);
    }
    $timestamps[] = $now;
    ftruncate($rlFp, 0);
    rewind($rlFp);
    fwrite($rlFp, json_encode($timestamps));
    fflush($rlFp);
    flock($rlFp, LOCK_UN);
    fclose($rlFp);
    @chmod($rlFile, 0600);
}

// Idempotency / Deduplication (15-minute window, scoped to client IP hash)
$dedupRaw = $idempotencyKey !== ''
    ? ($ipHash . '|' . $idempotencyKey)
    : hash('sha256', implode('|', [$firstName, $lastName, $email, $tel, $product, $quantity, $destination, $lotSpecification, $message]));
$dedupHash = hash('sha256', $dedupRaw);
$dedupFile = $storageDir . DIRECTORY_SEPARATOR . 'dedup-' . substr($dedupHash, 0, 32) . '.json';
if (is_file($dedupFile) && ($now - (int) @filemtime($dedupFile)) < 900) {
    $existing = json_decode((string) @file_get_contents($dedupFile), true);
    if (is_array($existing) && !empty($existing['reference_id'])) {
        ec_respond(200, [
            'ok' => true,
            'stored' => true,
            'duplicate' => true,
            'reference_id' => (string) $existing['reference_id'],
            'email_notified' => (bool) ($existing['email_notified'] ?? false),
        ]);
    }
}

// Generate unique Reference ID and persist atomically BEFORE returning success
$referenceId = 'EC-' . gmdate('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
$record = [
    'reference_id' => $referenceId,
    'submitted_at_utc' => gmdate('c'),
    'language' => $lang,
    'request_kind' => $requestKind,
    'first_name' => $firstName,
    'last_name' => $lastName,
    'email' => $email,
    'tel' => $tel,
    'product' => $product,
    'quantity' => $quantity,
    'destination' => $destination,
    'origin_preference' => $originPreference,
    'packaging' => $packaging,
    'supply_schedule' => $supplySchedule,
    'lot_specification' => $lotSpecification,
    'message' => $message,
    'attribution' => [
        'source_page' => $sourcePage,
        'utm_source' => $utmSource,
        'utm_medium' => $utmMedium,
        'utm_campaign' => $utmCampaign,
        'utm_content' => $utmContent,
    ],
    'ip_hash' => substr($ipHash, 0, 16),
];

$logFile = $storageDir . DIRECTORY_SEPARATOR . 'rfq-' . gmdate('Y-m') . '.jsonl';
$logFp = @fopen($logFile, 'ab');
if (!$logFp) {
    ec_respond(500, [
        'ok' => false,
        'error' => 'storage_write_failed',
        'message' => $lang === 'ar'
            ? 'تعذر تسجيل الطلب على السيرفر. يمكنك المحاولة مرة أخرى أو المتابعة عبر واتساب.'
            : 'Could not record your request on the server. Please retry or continue via WhatsApp.',
    ]);
}

flock($logFp, LOCK_EX);
$jsonLine = json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
if ($jsonLine === false) {
    flock($logFp, LOCK_UN);
    fclose($logFp);
    ec_respond(500, [
        'ok' => false,
        'error' => 'storage_encode_failed',
        'message' => $lang === 'ar'
            ? 'تعذر تسجيل الطلب. يمكنك المحاولة مرة أخرى أو المتابعة عبر واتساب.'
            : 'Could not record your request. Please retry or continue via WhatsApp.',
    ]);
}
$written = fwrite($logFp, $jsonLine . "\n");
fflush($logFp);
flock($logFp, LOCK_UN);
fclose($logFp);
@chmod($logFile, 0600);

if ($written === false || $written === 0) {
    ec_respond(500, [
        'ok' => false,
        'error' => 'storage_write_empty',
        'message' => $lang === 'ar'
            ? 'تعذر تسجيل الطلب. يمكنك المحاولة مرة أخرى أو المتابعة عبر واتساب.'
            : 'Could not record your request. Please retry or continue via WhatsApp.',
    ]);
}

// Attempt email notification (zero hardcoded credentials; record persists even if mail() fails)
$to = 'info@ec-egypt.com';
$subjectText = '[EC RFQ ' . $referenceId . '] ' . $product . ' - ' . $quantity;
$encodedSubject = '=?UTF-8?B?' . base64_encode($subjectText) . '?=';
$lines = [
    'New Quote Request — Egyptian Canadian Company (ec-egypt.com)',
    'Reference ID: ' . $referenceId,
    'Submitted (UTC): ' . $record['submitted_at_utc'],
    'Language: ' . $lang,
    'Request Kind: ' . $requestKind,
    'Name: ' . $firstName . ' ' . $lastName,
    'Email: ' . ($email !== '' ? $email : '(not provided)'),
    'Phone / WhatsApp: ' . ($tel !== '' ? $tel : '(not provided)'),
    'Product & Grade: ' . $product,
    'Quantity & Unit: ' . $quantity,
    'Delivery City/Country: ' . $destination,
];
if ($originPreference !== '') $lines[] = 'Origin Preference: ' . $originPreference;
if ($packaging !== '') $lines[] = 'Packaging: ' . $packaging;
if ($supplySchedule !== '') $lines[] = 'Supply Schedule: ' . $supplySchedule;
if ($lotSpecification !== '') $lines[] = 'Sample / Lot Spec: ' . $lotSpecification;
if ($message !== '') $lines[] = 'Message: ' . $message;
if ($sourcePage !== '') $lines[] = 'Source Page: ' . $sourcePage;
if ($utmSource !== '' || $utmMedium !== '' || $utmCampaign !== '') {
    $lines[] = 'UTM: ' . implode(' / ', array_filter([$utmSource, $utmMedium, $utmCampaign, $utmContent]));
}
$mailBody = implode("\r\n", $lines);

$headers = [
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'From: Egyptian Canadian Company <noreply@ec-egypt.com>',
    'X-EC-Reference: ' . $referenceId,
];
if ($email !== '') {
    $safeReply = preg_replace('/[\r\n]+/', '', $email);
    $headers[] = 'Reply-To: ' . $safeReply;
}
$emailNotified = @mail($to, $encodedSubject, $mailBody, implode("\r\n", $headers), '-f noreply@ec-egypt.com');

// Record mail delivery status separately, and queue failed notifications for CLI recovery/resend
$mailLogFile = $storageDir . DIRECTORY_SEPARATOR . 'mail-status.jsonl';
if ($mFp = @fopen($mailLogFile, 'ab')) {
    flock($mFp, LOCK_EX);
    fwrite($mFp, json_encode([
        'reference_id' => $referenceId,
        'at' => gmdate('c'),
        'mail_sent' => (bool) $emailNotified,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
    fflush($mFp);
    flock($mFp, LOCK_UN);
    fclose($mFp);
    @chmod($mailLogFile, 0600);
}

if (!$emailNotified) {
    $retryQueueFile = $storageDir . DIRECTORY_SEPARATOR . 'mail-retry-queue.jsonl';
    if ($rFp = @fopen($retryQueueFile, 'ab')) {
        flock($rFp, LOCK_EX);
        fwrite($rFp, json_encode([
            'reference_id' => $referenceId,
            'queued_at_utc' => gmdate('c'),
            'last_attempt_utc' => gmdate('c'),
            'to' => $to,
            'subject' => $subjectText,
            'body' => $mailBody,
            'reply_to' => $email !== '' ? $safeReply : '',
            'attempts' => 1,
            'status' => 'pending',
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n");
        fflush($rFp);
        flock($rFp, LOCK_UN);
        fclose($rFp);
        @chmod($retryQueueFile, 0600);
    }
}

@file_put_contents($dedupFile, json_encode([
    'reference_id' => $referenceId,
    'email_notified' => (bool) $emailNotified,
    'at' => $now,
]), LOCK_EX);
@chmod($dedupFile, 0600);

ec_respond(200, [
    'ok' => true,
    'stored' => true,
    'reference_id' => $referenceId,
    'email_notified' => (bool) $emailNotified,
]);
