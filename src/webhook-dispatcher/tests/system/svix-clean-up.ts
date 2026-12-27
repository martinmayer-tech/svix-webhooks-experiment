import { createHmac } from 'node:crypto';

/** A Playwright global set-up. The suites that use Svix share it through their `globalSetup` setting. */

const base64url = (value: string | Buffer) => Buffer.from(value).toString('base64url');

/** Signs a token the way `svix-server jwt generate` does, for the server's default organisation. */
function svixToken(secret: string): string {
  const now = Math.floor(Date.now() / 1000);
  const claims = { iat: now, nbf: now, exp: now + 3600, iss: 'svix-server', sub: 'org_23rb8YdGqMT0qIzpgGwdXfHirMu' };
  const signed = `${base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${base64url(JSON.stringify(claims))}`;
  return `${signed}.${base64url(createHmac('sha256', secret).update(signed).digest())}`;
}

async function svix(path: string, method = 'GET'): Promise<Response> {
  const headers = { authorization: `Bearer ${svixToken(process.env['SVIX_JWT_SECRET'] ?? '')}` };
  const reply = await fetch(`${process.env['SVIX_SERVER_URL']}/api/v1${path}`, { method, headers });
  if (!reply.ok && reply.status !== 404) throw new Error(`Svix gave ${reply.status} for ${method} of an application`);
  return reply;
}

async function applicationIds(): Promise<string[]> {
  const ids: string[] = [];
  for (let query = '?limit=250'; ; ) {
    const page = (await (await svix(`/app/${query}`)).json()) as {
      data: { id: string }[];
      iterator: string | null;
      done: boolean;
    };
    ids.push(...page.data.map((app) => app.id));
    if (page.done || page.iterator === null) return ids;
    query = `?limit=250&iterator=${page.iterator}`;
  }
}

/** Notes the applications before the run. Playwright calls the result after it, to delete each later one (REQ-2003). */
export default async function globalSetup(): Promise<() => Promise<void>> {
  const before = new Set(await applicationIds());
  return async () => {
    for (const id of await applicationIds()) {
      if (!before.has(id)) await svix(`/app/${id}/`, 'DELETE');
    }
  };
}
