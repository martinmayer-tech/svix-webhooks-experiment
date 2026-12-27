import { createHash, createHmac, randomBytes, X509Certificate } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { request } from 'node:https';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test } from '@playwright/test';
import { certificateFiles } from '../unit/certificates.js';
import { buildEvent, ChildService, rows, signIn, waitFor } from './support.js';

const SITE = 'https://127.0.0.1:3510';
const BFF = 'https://127.0.0.1:3410';
const RECEIVER = 'https://127.0.0.1:3310';
// The services listen on every address, which needs a certificate (ADR-0047).
const HOST = '0.0.0.0';

const directory = (id: string) => fileURLToPath(new URL(`../../../${id}`, import.meta.url));
const token = () => randomBytes(32).toString('base64url');

const files = certificateFiles();
const ca = readFileSync(files.TLS_CERT_FILE);
const signingKey = randomBytes(24);
const readToken = token();
const signInToken = token();

/** One call over TLS that trusts the test certificate only. */
function call(url: string, headers: Record<string, string> = {}, body?: string): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const sent = request(url, { ca, agent: false, headers, method: body === undefined ? 'GET' : 'POST' }, (response) => {
      let text = '';
      response.setEncoding('utf8').on('data', (chunk: string) => (text += chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, text }));
    });
    sent.on('error', reject).end(body);
  });
}

async function start(id: string, origin: string, env: Record<string, string>): Promise<ChildService> {
  const service = new ChildService(id, directory(id), { ...files, HOST, PORT: new URL(origin).port, ...env });
  services.push(service);
  const healthy = () => call(`${origin}/health`).then((reply) => reply.status === 200, () => false);
  await waitFor(healthy, 20_000, `${id} is healthy over TLS`).catch((error: unknown) => {
    throw new Error(`${String(error)}\n${service.output()}`);
  });
  return service;
}

const bffSettings = {
  RECEIVER_URL: RECEIVER,
  RECEIVER_READ_TOKEN: readToken,
  BFF_SIGN_IN_TOKEN: signInToken,
  BFF_ALLOWED_ORIGIN: SITE,
};

const services: ChildService[] = [];

test.describe('req-1804-tls-flow: a delivery reaches the page with TLS on each hop', () => {
  test.beforeAll(async () => {
    await start('partner-receiver', RECEIVER, {
      RECEIVER_SIGNING_SECRET: `whsec_${signingKey.toString('base64')}`,
      RECEIVER_AUTH_TYPE: 'none',
      RECEIVER_READ_TOKEN: readToken,
    });
  });

  test.afterAll(async () => {
    await Promise.all(services.map((service) => service.stop()));
  });

  test('AC-1: the page shows a delivery, and every call uses https', async () => {
    await Promise.all([
      start('partner-bff', BFF, { ...bffSettings, NODE_EXTRA_CA_CERTS: files.TLS_CERT_FILE }),
      start('partner-site', SITE, { SITE_BFF_URL: BFF }),
    ]);
    const event = buildEvent('product.created');
    const stamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac('sha256', signingKey).update(`${event.svixId}.${stamp}.${event.body}`).digest('base64');
    const delivery = await call(
      `${RECEIVER}/webhooks`,
      {
        'content-type': 'application/json',
        'svix-id': event.svixId,
        'svix-timestamp': stamp,
        'svix-signature': `v1,${signature}`,
      },
      event.body,
    );
    expect(delivery.status).toBe(204);

    // This browser trusts the key of the test certificate and no other unknown one.
    const spki = new X509Certificate(ca).publicKey.export({ type: 'spki', format: 'der' });
    const trusted = createHash('sha256').update(spki).digest('base64');
    const browser = await chromium.launch({ args: [`--ignore-certificate-errors-spki-list=${trusted}`] });
    try {
      const page = await browser.newPage();
      const urls: string[] = [];
      page.on('request', (sent) => urls.push(sent.url()));
      await page.goto(SITE);
      await signIn(page, signInToken);
      await expect(rows(page)).toHaveCount(1);
      await rows(page).first().getByRole('button').click();
      await expect(page.locator('#detail-data')).toContainText(event.subjectId);
      expect(urls.filter((url) => url.startsWith(BFF)).length).toBeGreaterThan(2);
      expect(urls.filter((url) => !url.startsWith('https://'))).toEqual([]);
    } finally {
      await browser.close();
    }
  });

  test('AC-2: a BFF that does not trust the receiver certificate answers 502 and sends no token', async () => {
    const origin = 'https://127.0.0.1:3411';
    await start('partner-bff', origin, bffSettings);
    const receiver = services[0];
    const before = receiver?.output().length ?? 0;

    const reply = await call(`${origin}/v1/summary`, { authorization: `Bearer ${signInToken}` });

    expect(reply.status).toBe(502);
    expect(reply.text).toContain('UPSTREAM_ERROR');
    // The handshake failed, so the receiver logged no request.
    expect(receiver?.output().slice(before)).toBe('');
  });
});
