<?php
/**
 * Enquiry form handler – Veritas Asset Solutions LLP
 * Replaces the earlier contact.php (same field names: name, cname, phone, email, subject, message).
 * Hardened: input validation, header-injection protection, HTML escaping, honeypot, per-IP throttle, UTF-8.
 */
declare(strict_types=1);

// ---- Recipients ------------------------------------------------------------------
const TO_EMAIL   = 'reachus@veritasol.com';          // primary recipient (per updated company profile)
const CC_EMAIL   = 'creditanalyst@veritasol.com';        // carried over from the previous handler – confirm or empty it ('')
const BCC_EMAIL  = 'satish@nioloans.com';   // carried over from the previous handler – confirm or empty it ('')
const FROM_EMAIL = 'reachus@veritasol.com';          // must be a mailbox on veritasol.com for good deliverability
const THROTTLE_SECONDS = 30;
// ------------------------------------------------------------------------------------

$wantsJson = (isset($_SERVER['HTTP_ACCEPT']) && strpos($_SERVER['HTTP_ACCEPT'], 'application/json') !== false)
          || (isset($_SERVER['HTTP_X_REQUESTED_WITH']) && $_SERVER['HTTP_X_REQUESTED_WITH'] === 'fetch');

function respond(bool $ok, string $error, bool $json, int $code = 200): void {
    if ($json) {
        http_response_code($ok ? 200 : $code);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($ok ? ['ok' => true] : ['ok' => false, 'error' => $error]);
    } elseif ($ok) {
        header('Location: thanks.html', true, 303);
    } else {
        http_response_code($code);
        header('Content-Type: text/html; charset=utf-8');
        echo '<!DOCTYPE html><meta charset="utf-8"><title>Enquiry not sent</title><p>' . htmlspecialchars($error, ENT_QUOTES, 'UTF-8') . ' <a href="contact.html">Back to the contact page</a></p>';
    }
    exit;
}

function clean(string $v, int $max, bool $multiline = false): string {
    $v = trim($v);
    $v = $multiline ? preg_replace('/[^\P{C}\n]+/u', '', str_replace("\r", '', $v)) : preg_replace('/[\p{C}]+/u', ' ', $v);
    return mb_substr((string)$v, 0, $max, 'UTF-8');
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    respond(false, 'Invalid request.', $wantsJson, 405);
}

// Honeypot: bots fill the hidden field. Pretend success.
if (!empty($_POST['website'])) {
    respond(true, '', $wantsJson);
}

$name    = clean((string)($_POST['name'] ?? ''), 100);
$cname   = clean((string)($_POST['cname'] ?? ''), 120);
$phone   = clean((string)($_POST['phone'] ?? ''), 30);
$email   = clean((string)($_POST['email'] ?? ''), 120);
$subject = clean((string)($_POST['subject'] ?? ''), 100);
$message = clean((string)($_POST['message'] ?? ''), 2000, true);

if ($name === '' || $message === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(false, 'Please provide your name, a valid email address and your requirement.', $wantsJson, 422);
}

// Simple per-IP throttle
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$stamp = sys_get_temp_dir() . '/veritas_enq_' . md5($ip);
if (is_file($stamp) && (time() - (int)@filemtime($stamp)) < THROTTLE_SECONDS) {
    respond(false, 'Please wait a few seconds before sending another enquiry.', $wantsJson, 429);
}
@touch($stamp);

$e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');

$body  = '<html><body style="font-family:Arial,sans-serif;font-size:14px;color:#1D2935">';
$body .= '<p>A new enquiry was submitted on veritasol.com:</p><table cellpadding="6" style="border-collapse:collapse">';
foreach ([
    'Name' => $name, 'Company' => $cname, 'Phone' => $phone, 'Email' => $email,
    'Area of requirement' => $subject,
] as $k => $v) {
    $body .= '<tr><td><b>' . $e($k) . ':</b></td><td>' . $e($v) . '</td></tr>';
}
$body .= '<tr><td valign="top"><b>Message:</b></td><td>' . nl2br($e($message)) . '</td></tr></table></body></html>';

$mime = static fn(string $s): string => mb_encode_mimeheader($s, 'UTF-8', 'B', "\r\n");

$headers  = "MIME-Version: 1.0\r\n";
$headers .= "Content-Type: text/html; charset=UTF-8\r\n";
$headers .= 'From: ' . $mime('Veritas Website') . ' <' . FROM_EMAIL . ">\r\n";
$headers .= 'Reply-To: ' . $email . "\r\n";
if (CC_EMAIL !== '')  { $headers .= 'Cc: ' . CC_EMAIL . "\r\n"; }
if (BCC_EMAIL !== '') { $headers .= 'Bcc: ' . BCC_EMAIL . "\r\n"; }

$sent = mail(TO_EMAIL, $mime('Website enquiry from ' . $name), $body, $headers);

if ($sent) {
    // Acknowledgement to the visitor
    $ackHeaders  = "MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\n";
    $ackHeaders .= 'From: ' . $mime('Veritas Asset Solutions LLP') . ' <' . FROM_EMAIL . ">\r\n";
    $ack = '<html><body style="font-family:Arial,sans-serif;font-size:14px">Dear ' . $e($name)
         . ',<br><br>Thank you for your enquiry. We have received it and will get back to you soon.'
         . '<br><br>Veritas Asset Solutions LLP<br>+91 8096339339 | reachus@veritasol.com</body></html>';
    @mail($email, $mime('Thank you for your enquiry – Veritas Asset Solutions LLP'), $ack, $ackHeaders);
    respond(true, '', $wantsJson);
}

respond(false, 'We could not send your enquiry. Please email reachus@veritasol.com or call +91 8096339339.', $wantsJson, 500);
