<?php
// Handles the contact form in contact.html.
// SMTP settings live in config.php (not committed; see config.example.php).

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

require __DIR__ . '/PHPMailer-master/src/Exception.php';
require __DIR__ . '/PHPMailer-master/src/PHPMailer.php';
require __DIR__ . '/PHPMailer-master/src/SMTP.php';

$wantsJson = stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

function respond(bool $ok, string $message, int $status, bool $wantsJson): void
{
    if ($wantsJson) {
        http_response_code($status);
        header('Content-Type: application/json');
        echo json_encode(['ok' => $ok, 'message' => $message]);
    } else {
        $query = $ok ? 'success=true' : 'error=' . urlencode($message);
        header('Location: contact.html?' . $query);
    }
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(false, 'Method not allowed.', 405, $wantsJson);
}

$configFile = __DIR__ . '/config.php';
if (!is_file($configFile)) {
    error_log('send_email.php: config.php is missing');
    respond(false, 'The contact form is not configured yet. Please email us directly.', 500, $wantsJson);
}
$config = require $configFile;

// read and validate input
$field = fn(string $key, int $max) => mb_substr(trim((string) ($_POST[$key] ?? '')), 0, $max);

$name     = $field('name', 100);
$email    = $field('email', 150);
$phone    = $field('phone', 30);
$category = $field('project_category', 100);
$details  = $field('project_details', 5000);

if ($name === '' || $category === '' || $details === '') {
    respond(false, 'Please fill in all fields.', 422, $wantsJson);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(false, 'Please enter a valid email address.', 422, $wantsJson);
}
if (!preg_match('/^\+?[0-9 ()-]{6,30}$/', $phone)) {
    respond(false, 'Please enter a valid phone number.', 422, $wantsJson);
}

// escape everything that goes into the HTML body
$e = fn(string $value) => htmlspecialchars($value, ENT_QUOTES, 'UTF-8');

$mail = new PHPMailer(true);

try {
    $mail->isSMTP();
    $mail->Host       = $config['smtp_host'];
    $mail->SMTPAuth   = true;
    $mail->Username   = $config['smtp_username'];
    $mail->Password   = $config['smtp_password'];
    $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
    $mail->Port       = (int) $config['smtp_port'];
    $mail->CharSet    = PHPMailer::CHARSET_UTF8;

    $mail->setFrom($config['mail_from'], $config['mail_from_name']);
    $mail->addAddress($config['mail_to']);
    $mail->addReplyTo($email, $name);

    $mail->isHTML(true);
    $mail->Subject = 'New Project Inquiry';
    $mail->Body = '
        <h3>Project Inquiry</h3>
        <p><strong>Name:</strong> ' . $e($name) . '</p>
        <p><strong>Email:</strong> ' . $e($email) . '</p>
        <p><strong>Phone:</strong> ' . $e($phone) . '</p>
        <p><strong>Project Category:</strong> ' . $e($category) . '</p>
        <p><strong>Project Details:</strong><br>' . nl2br($e($details)) . '</p>
    ';
    $mail->AltBody = "Name: $name\nEmail: $email\nPhone: $phone\nProject Category: $category\n\n$details";

    $mail->send();
    respond(true, 'Message sent.', 200, $wantsJson);
} catch (Exception $ex) {
    // log the real reason, don't show SMTP details to visitors
    error_log('send_email.php: ' . $mail->ErrorInfo);
    respond(false, 'Sorry, your message could not be sent. Please try again later.', 500, $wantsJson);
}
