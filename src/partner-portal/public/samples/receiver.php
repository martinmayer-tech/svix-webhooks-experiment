<?php
// A sample webhook receiver for PHP 8 or later. It needs no package.
// Start it: WEBHOOK_SECRET=whsec_... php -S 127.0.0.1:3000 receiver.php
declare(strict_types=1);

const PATH = '/webhooks';
const MAX_BODY_BYTES = 256 * 1024;
const MAX_AGE_SECONDS = 5 * 60;
// PHP keeps nothing between two requests, so this file holds the ids. Use your database before you go live.
const SEEN_FILE = __DIR__ . '/received-ids.txt';

function say(string $line): void
{
    file_put_contents('php://stderr', $line . PHP_EOL);
}

/** Returns the reason to refuse a delivery, or null when the signature is right. */
function problemWith(string $key, string $id, string $time, string $signatures, string $body): ?string
{
    if ($id === '' || $time === '' || $signatures === '') {
        return 'A svix header is missing.';
    }
    if (preg_match('/^[0-9]{1,12}$/D', $time) !== 1 || abs(time() - (int) $time) > MAX_AGE_SECONDS) {
        return 'The time is over 5 minutes away from the clock of this computer.';
    }
    // Sign the bytes as they came. A body that a JSON parser wrote again can differ.
    $expected = 'v1,' . base64_encode(hash_hmac('sha256', "$id.$time.$body", $key, true));
    // The header holds two signatures for a day after you rotate the secret. One right signature is enough.
    foreach (explode(' ', $signatures) as $entry) {
        if (hash_equals($expected, $entry)) {
            return null;
        }
    }
    return 'The signature is wrong. Check WEBHOOK_SECRET.';
}

/** Put your own work here. Keep it short, or put the event on a queue. Svix waits 30 seconds. */
function handle(array $event, string $id): void
{
    say("The signature is right: {$event['type']} $id");
}

function answer(): int
{
    // A warning on the page would send status 200 before the real answer, so hold all output back.
    ini_set('display_errors', '0');
    ob_start();
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || $_SERVER['REQUEST_URI'] !== PATH) {
        return 404;
    }
    $secret = (string) getenv('WEBHOOK_SECRET');
    $key = str_starts_with($secret, 'whsec_') ? base64_decode(substr($secret, 6), true) : false;
    if ($key === false || $key === '') {
        say('Set WEBHOOK_SECRET to the signing secret of your endpoint. It starts with whsec_.');
        return 500;
    }
    $body = (string) file_get_contents('php://input', false, null, 0, MAX_BODY_BYTES + 1);
    if (strlen($body) > MAX_BODY_BYTES) {
        return 413;
    }
    $id = $_SERVER['HTTP_SVIX_ID'] ?? '';
    $problem = problemWith($key, $id, $_SERVER['HTTP_SVIX_TIMESTAMP'] ?? '', $_SERVER['HTTP_SVIX_SIGNATURE'] ?? '', $body);
    if ($problem !== null) {
        say("Refused. $problem");
        return 401;
    }
    $seen = is_file(SEEN_FILE) ? file(SEEN_FILE, FILE_IGNORE_NEW_LINES) : [];
    if (in_array($id, $seen, true)) {
        say("A repeat, so there is nothing to do: $id");
        return 204;
    }
    handle(json_decode($body, true, 512, JSON_THROW_ON_ERROR), $id);
    file_put_contents(SEEN_FILE, $id . PHP_EOL, FILE_APPEND | LOCK_EX);
    return 204;
}

try {
    http_response_code(answer());
} catch (Throwable $error) {
    // Svix sends the event again after any answer outside 200 to 299.
    say((string) $error);
    http_response_code(500);
}
