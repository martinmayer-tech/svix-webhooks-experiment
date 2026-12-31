# A sample webhook receiver for Python 3.9 or later. It needs no package.
# Start it: WEBHOOK_SECRET=whsec_... python3 receiver.py
import base64
import hashlib
import hmac
import json
import os
import re
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PATH = "/webhooks"
MAX_BODY_BYTES = 256 * 1024
MAX_AGE_SECONDS = 5 * 60

try:
    prefix, text = os.environ.get("WEBHOOK_SECRET", "").split("_", 1)
    KEY = base64.b64decode(text, validate=True)
    if prefix != "whsec" or not KEY:
        raise ValueError
except ValueError:
    sys.exit("Set WEBHOOK_SECRET to the signing secret of your endpoint. It starts with whsec_.")


def problem_with(headers, body):
    """Returns the reason to refuse a delivery, or None when the signature is right."""
    message_id = headers.get("svix-id")
    sent_at = headers.get("svix-timestamp")
    signatures = headers.get("svix-signature")
    if not message_id or not sent_at or not signatures:
        return "A svix header is missing."
    if not re.fullmatch(r"[0-9]{1,12}", sent_at) or abs(time.time() - int(sent_at)) > MAX_AGE_SECONDS:
        return "The time is over 5 minutes away from the clock of this computer."
    # Sign the bytes as they came. A body that a JSON parser wrote again can differ.
    content = f"{message_id}.{sent_at}.".encode("latin-1") + body
    expected = b"v1," + base64.b64encode(hmac.new(KEY, content, hashlib.sha256).digest())
    # The header holds two signatures for a day after you rotate the secret. One right signature is enough.
    if any(hmac.compare_digest(entry.encode("latin-1"), expected) for entry in signatures.split(" ")):
        return None
    return "The signature is wrong. Check WEBHOOK_SECRET."


def handle(event, message_id):
    """Put your own work here. Keep it short, or put the event on a queue. Svix waits 30 seconds."""
    print(f"The signature is right: {event['type']} {message_id}", flush=True)


# A restart forgets these ids. Keep them in your database before you go live.
seen = set()


class Receiver(BaseHTTPRequestHandler):
    timeout = 10  # Seconds. A caller that sends nothing must not hold a thread.

    def do_POST(self):
        try:
            status = self.answer()
        except Exception as error:  # Svix sends the event again after any answer outside 200 to 299.
            print(error, file=sys.stderr, flush=True)
            status = 500
        self.send_response(status)
        self.end_headers()

    def answer(self):
        if self.path != PATH:
            return 404
        length = self.headers.get("content-length", "")
        if not re.fullmatch(r"[0-9]{1,9}", length):
            return 411
        if int(length) > MAX_BODY_BYTES:
            return 413
        body = self.rfile.read(int(length))
        problem = problem_with(self.headers, body)
        if problem:
            print(f"Refused. {problem}", flush=True)
            return 401
        message_id = self.headers["svix-id"]
        if message_id in seen:
            print(f"A repeat, so there is nothing to do: {message_id}", flush=True)
            return 204
        handle(json.loads(body), message_id)
        seen.add(message_id)
        return 204

    def log_message(self, *_):
        """Turns off the line that Python prints for each request."""


port = int(os.environ.get("PORT", "3000"))
server = ThreadingHTTPServer(("127.0.0.1", port), Receiver)
print(f"Waiting for webhooks on http://127.0.0.1:{port}{PATH}", flush=True)
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
