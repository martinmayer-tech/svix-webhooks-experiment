import { createHmac, randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const TEN_YEARS_S = 3650 * 86_400;
/** The organisation that a Svix server makes for itself. `svix-server jwt generate` names it too. */
const SVIX_ORGANISATION = 'org_23rb8YdGqMT0qIzpgGwdXfHirMu';

const value = () => randomBytes(32).toString('base64url');
const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString('base64url');

/** The token that the dispatcher and the portal show to Svix. Whoever holds the secret can make one. */
function svixToken(secret: string): string {
  const now = Math.floor(Date.now() / 1000);
  const claims = { iat: now, nbf: now, exp: now + TEN_YEARS_S, iss: 'svix-server', sub: SVIX_ORGANISATION };
  const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

/**
 * Makes the values of the system secret, or of one partner secret. The portal makes the signing secret of a
 * partner, so the operator adds it as `RECEIVER_SIGNING_SECRET`.
 */
export function makeSecrets(kind: string | undefined): Record<string, string> {
  if (kind === 'system') {
    const SVIX_JWT_SECRET = value();
    return { CORE_API_KEYS: value(), PORTAL_OPERATOR_TOKEN: value(), SVIX_JWT_SECRET, SVIX_AUTH_TOKEN: svixToken(SVIX_JWT_SECRET) };
  }
  if (kind === 'partner') {
    return {
      BFF_SIGN_IN_TOKEN: value(),
      RECEIVER_READ_TOKEN: value(),
      // The receiver reads one of these three, by its auth type.
      RECEIVER_AUTH_TOKEN: value(),
      RECEIVER_API_KEY: value(),
      RECEIVER_BASIC_PASSWORD: value(),
    };
  }
  throw new Error('Name one kind of secret: system or partner.');
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(makeSecrets(process.argv[2]), null, 2));
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
