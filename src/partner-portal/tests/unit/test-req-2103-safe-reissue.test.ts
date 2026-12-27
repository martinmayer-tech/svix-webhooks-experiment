// REQ-2103: a failed token reissue never leaves a partner without a token that works (ADR-0051).

import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import { sha256Hex } from '../../src/tokens.js';
import { createFakeSvix, SVIX_FAULT_SENTINEL, type FakeSvix } from './fake-svix.js';
import { createPartner, lineStream, OPERATOR_TOKEN, send, type LogLine } from './portal-support.js';

type Fault = 'none' | 'refused' | 'lost';

let app: FastifyInstance;
let svix: FakeSvix;
let lines: LogLine[];
/** The fault of each coming metadata write, in order. `lost` stores the write and loses its reply. */
let faults: Fault[];

beforeEach(() => {
  svix = createFakeSvix();
  lines = [];
  faults = [];
  const write = svix.setApplicationMetadata.bind(svix);
  svix.setApplicationMetadata = async (appId, metadata) => {
    const fault = faults.shift() ?? 'none';
    if (fault !== 'refused') await write(appId, metadata);
    if (fault !== 'none') throw new TypeError(`${SVIX_FAULT_SENTINEL}: fetch failed`);
  };
  app = buildApp({ svix, operatorToken: OPERATOR_TOKEN, allowHttp: false, logStream: lineStream(lines) });
});
afterEach(() => app.close());

const reissue = (id: string) => send(app, 'POST', `/v1/partners/${id}/token`, OPERATOR_TOKEN);
const statusWith = async (token: string) => (await send(app, 'GET', '/v1/endpoints', token)).statusCode;

describe('req-2103-safe-reissue: AC-1 the old token outlives a failed first write', () => {
  it.each<[string, Fault[]]>([
    ['refused', ['refused']],
    ['lost', ['lost']],
    ['lost, with a refused undo', ['lost', 'refused']],
  ])('keeps the old token when the first write is %s', async (_label, planned) => {
    const partner = await createPartner(app);
    faults = [...planned];
    expect((await reissue(partner.id)).statusCode).toBe(502);
    expect(await statusWith(partner.token)).toBe(200);
  });

  it('puts the old metadata back after a lost reply', async () => {
    const partner = await createPartner(app);
    const before = svix.applicationMetadataOf(partner.id);
    faults = ['lost'];
    await reissue(partner.id);
    expect(svix.applicationMetadataOf(partner.id)).toEqual(before);
  });
});

describe('req-2103-safe-reissue: AC-2 the next token outlives a failed second write', () => {
  it.each<Fault>(['refused', 'lost'])('returns a token that works when the second write is %s', async (fault) => {
    const partner = await createPartner(app);
    faults = ['none', fault];
    const reply = await reissue(partner.id);
    expect(reply.statusCode).toBe(200);
    const body = reply.json<{ token: string; oldTokenRevoked: boolean }>();
    expect(body.oldTokenRevoked).toBe(false);
    expect(await statusWith(body.token)).toBe(200);

    const errors = lines.filter((line) => Number(line['level']) >= 50);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ msg: 'old partner token not revoked', partnerId: partner.id });
    const text = JSON.stringify(lines);
    for (const secret of [body.token, sha256Hex(body.token), SVIX_FAULT_SENTINEL]) expect(text).not.toContain(secret);
  });

  it('keeps the token that the operator holds through ten more faults', async () => {
    const partner = await createPartner(app);
    faults = ['none', 'refused'];
    const held = (await reissue(partner.id)).json<{ token: string }>().token;
    // Each 502 leaves one more staged hash, since its undo fails too. A 502 must change nothing for the partner.
    for (let round = 0; round < 10; round += 1) {
      faults = ['lost', 'refused'];
      expect((await reissue(partner.id)).statusCode).toBe(502);
    }
    expect(await statusWith(held)).toBe(200);
  });
});

describe('req-2103-safe-reissue: AC-3 a reissue with no fault revokes every older token', () => {
  it('accepts the next token only', async () => {
    const partner = await createPartner(app);
    faults = ['none', 'refused'];
    const second = (await reissue(partner.id)).json<{ token: string }>().token;
    const reply = await reissue(partner.id);
    const body = reply.json<{ token: string; oldTokenRevoked: boolean }>();
    expect(body.oldTokenRevoked).toBe(true);
    expect(await statusWith(body.token)).toBe(200);
    expect(await statusWith(partner.token)).toBe(401);
    expect(await statusWith(second)).toBe(401);
    expect(svix.applicationMetadataOf(partner.id)).toEqual({ kind: 'partner', tokenSha256: sha256Hex(body.token) });
  });
});
