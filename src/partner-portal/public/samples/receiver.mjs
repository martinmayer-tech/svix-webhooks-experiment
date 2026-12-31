// A sample webhook receiver for Node 18 or later. It needs no package.
// Start it: WEBHOOK_SECRET=whsec_... node receiver.mjs
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';

const PATH = '/webhooks';
const MAX_BODY_BYTES = 256 * 1024;
const MAX_AGE_SECONDS = 5 * 60;

const secret = /^whsec_([A-Za-z0-9+/]+={0,2})$/.exec(process.env.WEBHOOK_SECRET ?? '')?.[1];
if (secret === undefined) {
  console.error('Set WEBHOOK_SECRET to the signing secret of your endpoint. It starts with whsec_.');
  process.exit(1);
}
const key = Buffer.from(secret, 'base64');

/** Returns the reason to refuse a delivery, or undefined when the signature is right. */
function problemWith(headers, body) {
  const id = headers['svix-id'];
  const time = headers['svix-timestamp'];
  const signatures = headers['svix-signature'];
  if (!id || !time || !signatures) return 'A svix header is missing.';
  if (!/^[0-9]{1,12}$/.test(time) || Math.abs(Date.now() / 1000 - Number(time)) > MAX_AGE_SECONDS) {
    return 'The time is over 5 minutes away from the clock of this computer.';
  }
  // Sign the bytes as they came. A body that a JSON parser wrote again can differ.
  const expected = createHmac('sha256', key).update(`${id}.${time}.`).update(body).digest();
  // The header holds two signatures for a day after you rotate the secret. One right signature is enough.
  const isRight = signatures.split(' ').some((entry) => {
    const [version, value = ''] = entry.split(',');
    const given = Buffer.from(value, 'base64');
    return version === 'v1' && given.length === expected.length && timingSafeEqual(given, expected);
  });
  return isRight ? undefined : 'The signature is wrong. Check WEBHOOK_SECRET.';
}

/**
 * Put your own work here. Keep it short, or put the event on a queue. Svix waits 30 seconds.
 * If your work uses await, make sure that two repeats cannot run at once. A unique key in a database does that.
 */
function handle(event, id) {
  console.log(`The signature is right: ${event.type} ${id}`);
}

// A restart forgets these ids. Keep them in your database before you go live.
const seen = new Set();

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return undefined;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function answer(request) {
  if (request.method !== 'POST' || request.url !== PATH) return 404;
  const body = await readBody(request);
  if (body === undefined) return 413;
  const problem = problemWith(request.headers, body);
  if (problem !== undefined) {
    console.log(`Refused. ${problem}`);
    return 401;
  }
  const id = request.headers['svix-id'];
  if (seen.has(id)) {
    console.log(`A repeat, so there is nothing to do: ${id}`);
    return 204;
  }
  handle(JSON.parse(body.toString('utf8')), id);
  seen.add(id);
  return 204;
}

const port = Number(process.env.PORT ?? 3000);
createServer((request, response) => {
  answer(request)
    .catch((error) => {
      // Svix sends the event again after any answer outside 200 to 299.
      console.error(error);
      return 500;
    })
    .then((status) => response.writeHead(status, { connection: 'close' }).end());
}).listen(port, '127.0.0.1', () => console.log(`Waiting for webhooks on http://127.0.0.1:${port}${PATH}`));
