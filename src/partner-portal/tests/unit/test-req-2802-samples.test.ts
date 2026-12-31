// REQ-2802: each sample accepts a right delivery and refuses every wrong one. The Svix library signs them all.
import { readdirSync } from 'node:fs';
import { Webhook } from 'svix';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { COMMANDS, RunningSample, SAMPLES_DIR } from '../samples.js';

const SECRET = `whsec_${Buffer.from('a-made-up-secret-for-tests').toString('base64')}`;
const OTHER = `whsec_${Buffer.from('another-secret-for-tests!!').toString('base64')}`;
// The accents show whether a sample signs the bytes. The spaces show whether it writes the body again.
const BODY = '{ "id": "1",  "type": "product.created", "data": { "name": "Café – 10 €" } }';
const now = () => Math.floor(Date.now() / 1000);
const sign = (secret: string, id: string, time: number, body = BODY) => new Webhook(secret).sign(id, new Date(time * 1000), body);
let count = 0;
const nextId = () => `msg_${(count += 1)}`;

interface Delivery {
  id?: string;
  time?: string;
  signature?: string;
  body?: string;
}

it('REQ-2802: the tests cover every sample', () => {
  expect(readdirSync(SAMPLES_DIR).sort()).toEqual(Object.keys(COMMANDS).sort());
});

describe.each(Object.keys(COMMANDS))('test-req-2802-samples: %s', (file) => {
  const sample = new RunningSample(file);
  beforeAll(() => sample.start(SECRET), 30_000);
  afterAll(() => sample.stop());

  const deliver = async ({ id, time, signature, body = BODY }: Delivery, path = '') => {
    const headers = { 'content-type': 'application/json', 'svix-id': id, 'svix-timestamp': time, 'svix-signature': signature };
    const given = Object.fromEntries(Object.entries(headers).filter((entry): entry is [string, string] => entry[1] !== undefined));
    return (await fetch(sample.url + path, { method: 'POST', headers: given, body })).status;
  };
  const signed = (id = nextId(), time = now()) => ({ id, time: String(time), signature: sign(SECRET, id, time) });

  it('AC-1: takes a right signature', async () => {
    const delivery = signed();
    expect(await deliver(delivery)).toBe(204);
    await expect.poll(() => sample.output).toContain(`The signature is right: product.created ${delivery.id}`);
  });

  it('AC-1: takes one right signature among others, as in the day after a rotation', async () => {
    const first = signed();
    expect(await deliver({ ...first, signature: `${sign(OTHER, first.id, Number(first.time))} ${first.signature}` })).toBe(204);
    const second = signed();
    expect(await deliver({ ...second, signature: `${second.signature} v1a,AAAA v2,` })).toBe(204);
  });

  it('AC-1: takes a delivery that is 4 minutes old', async () => {
    expect(await deliver(signed(nextId(), now() - 240))).toBe(204);
  });

  it('AC-2: refuses another body, id, time, or secret', async () => {
    const delivery = signed();
    const value = delivery.signature.slice(3);
    const bad: Delivery[] = [
      { ...delivery, body: BODY.replace('10', '11') },
      { ...delivery, body: '' },
      { ...delivery, id: nextId() },
      { ...delivery, time: String(Number(delivery.time) - 1) },
      { ...delivery, signature: sign(OTHER, delivery.id, Number(delivery.time)) },
      { ...delivery, signature: `v2,${value}` },
      { ...delivery, signature: value },
      { ...delivery, signature: `v1,${value.slice(0, -4)}` },
      { ...delivery, signature: 'v1,' },
      { ...delivery, signature: 'v1' },
    ];
    for (const one of bad) expect(await deliver(one), JSON.stringify(one)).toBe(401);
    expect(await deliver(delivery)).toBe(204);
  });

  it('AC-2: refuses a time over 5 minutes off, and one that is no number', async () => {
    for (const time of [now() - 330, now() + 330]) expect(await deliver(signed(nextId(), time))).toBe(401);
    for (const time of ['soon', '-1', '1e9', '99999999999999999999', ' ']) expect(await deliver({ ...signed(), time }), time).toBe(401);
    await expect.poll(() => sample.output).toContain('The time is over 5 minutes away');
  });

  it('AC-2: refuses a delivery that lacks a header', async () => {
    for (const name of ['id', 'time', 'signature'] as const) expect(await deliver({ ...signed(), [name]: undefined }), name).toBe(401);
  });

  it('AC-3: handles a repeat once', async () => {
    const delivery = signed();
    expect([await deliver(delivery), await deliver(delivery)]).toEqual([204, 204]);
    await expect.poll(() => sample.output).toContain(`A repeat, so there is nothing to do: ${delivery.id}`);
    expect(sample.output.split(`product.created ${delivery.id}`)).toHaveLength(2);
  });

  it('AC-2: refuses a body over 256 KiB and any other path', async () => {
    const id = nextId();
    const body = JSON.stringify({ type: 'product.created', data: 'x'.repeat(256 * 1024) });
    const status = await deliver({ id, time: String(now()), signature: sign(SECRET, id, now(), body), body }).catch(() => 413);
    expect(status).toBe(413);
    expect(await deliver(signed(), '/../secret')).toBe(404);
    expect((await fetch(sample.url)).status).not.toBe(204);
  });

  it('answers 500 when the body is right but the work fails, so Svix sends it again', async () => {
    if (file === 'Receiver.java') return;
    const id = nextId();
    const delivery = { id, time: String(now()), signature: sign(SECRET, id, now(), 'no json'), body: 'no json' };
    expect([await deliver(delivery), await deliver(delivery)]).toEqual([500, 500]);
  });

  it('never prints the secret', () => {
    expect(sample.output).not.toContain(SECRET.slice(6));
  });

  it('names a missing or broken secret', async () => {
    for (const secret of ['', 'whsec_', 'whsec_%%%', SECRET.slice(6)]) {
      const broken = new RunningSample(file);
      try {
        await broken.start(secret);
        // PHP has no start of its own, so it answers each delivery with a fault.
        expect(file).toBe('receiver.php');
        expect((await fetch(broken.url, { method: 'POST', body: BODY })).status).toBe(500);
        await expect.poll(() => broken.output).toContain('Set WEBHOOK_SECRET to the signing secret');
      } catch (error) {
        if (file === 'receiver.php') throw error;
        expect(String(error)).toContain('Set WEBHOOK_SECRET to the signing secret');
      } finally {
        await broken.stop();
      }
    }
  }, 60_000);
});
