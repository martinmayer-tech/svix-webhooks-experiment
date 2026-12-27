import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const guide = readFileSync(new URL('../../../../docs/mac-run-guide.md', import.meta.url), 'utf8');
const HEADING = '## Partner receiver and BFF check';
const PART_NAMES = ['Set up', 'Run', 'Check', 'Clean up'];

/** Returns the text from the receiver check heading up to the next level-2 heading. */
function receiverSection(): string {
  const start = guide.indexOf(HEADING);
  expect(start, 'the receiver check heading').toBeGreaterThanOrEqual(0);
  const next = guide.indexOf('\n## ', start + 1);
  return next === -1 ? guide.slice(start) : guide.slice(start, next);
}

/** Splits a section into its level-3 parts, keyed by heading. */
function parts(section: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const chunk of section.split('\n### ').slice(1)) {
    const newline = chunk.indexOf('\n');
    map.set(chunk.slice(0, newline).trim(), chunk.slice(newline + 1));
  }
  return map;
}

function part(name: string): string {
  return parts(receiverSection()).get(name) ?? '';
}

/** Returns the numbered steps of a part, each with its own text. */
function steps(text: string): string[] {
  return text.split(/\n(?=\d+\. )/).filter((step) => /^\d+\. /.test(step.trimStart()));
}

/** Returns the shell code blocks of a text, joined. */
function codeOf(text: string): string {
  return (text.match(/```sh\n[\s\S]*?```/g) ?? []).join('\n');
}

describe('req-507-mac-receiver-check: AC-1 guide section', () => {
  it('lists the check in the checks table with a link to its section', () => {
    expect(guide).toMatch(/\| Partner receiver and BFF check \| Follow the steps in \[Partner receiver and BFF check\]\(#partner-receiver-and-bff-check\) \|/);
  });

  it('holds set-up, run, check, and clean-up parts, in that order', () => {
    expect([...parts(receiverSection()).keys()]).toEqual(PART_NAMES);
  });

  it('gives each step that runs a command its expected output', () => {
    for (const name of PART_NAMES) {
      const numbered = steps(part(name));
      expect(numbered.length, name).toBeGreaterThan(0);
      for (const step of numbered) {
        if (!step.includes('```sh')) continue;
        expect(step, `${name}: ${step.slice(0, 80)}`).toMatch(/Expected output|prints nothing/);
      }
    }
  });

  it('exports each variable that a run or check command uses, earlier in that part or the section', () => {
    const section = receiverSection();
    for (const name of ['Run', 'Check']) {
      const text = part(name);
      const partStart = section.indexOf(text);
      const code = codeOf(text);
      const used = new Set([...code.matchAll(/\$\{?([A-Z][A-Z0-9_]*)/g)].map((match) => match[1] ?? ''));
      for (const variable of used) {
        const firstUse = section.indexOf(code.includes(`\${${variable}`) ? `\${${variable}` : `$${variable}`, partStart);
        const exported = section.indexOf(`export ${variable}=`);
        expect(exported, `${name}: ${variable} is exported`).toBeGreaterThanOrEqual(0);
        expect(exported, `${name}: ${variable} is exported before use`).toBeLessThan(firstUse);
      }
    }
  });

  it('exports both portal tokens again in the run terminal before a command uses them', () => {
    const run = codeOf(part('Run'));
    for (const name of ['PORTAL_OPERATOR_TOKEN', 'SVIX_AUTH_TOKEN']) {
      const exported = run.indexOf(`export ${name}=`);
      expect(exported, name).toBeGreaterThanOrEqual(0);
      expect(run.indexOf(`$${name}`), name).toBeGreaterThan(exported);
    }
  });

  it('writes no token to a file, and deletes the certificate key', () => {
    const section = receiverSection();
    expect(section).not.toMatch(/(TOKEN|SECRET|PASSWORD)[^\n]*>\s*\S/);
    expect(section).not.toMatch(/\btee\b/);
    expect(part('Clean up')).toContain('rm -r "$RECEIVER_TLS_DIR"');
  });

  it('removes the shell variables and the containers in the clean-up part', () => {
    const cleanUp = part('Clean up');
    expect(cleanUp).toContain('kill %1 %2');
    expect(cleanUp).toContain('docker compose -f src/webhook-dispatcher/deploy/compose.yaml down -v');
    for (const name of ['RECEIVER_SIGNING_SECRET', 'RECEIVER_READ_TOKEN', 'RECEIVER_AUTH_TOKEN', 'PARTNER_TOKEN', 'SVIX_AUTH_TOKEN']) {
      expect(cleanUp, name).toMatch(new RegExp(`unset [^\\n]*\\b${name}\\b`));
    }
  });
});

describe('req-507-mac-receiver-check: AC-2 delivery check', () => {
  it('starts Svix from the Compose file with only the host address in its allowlist, and starts the portal', () => {
    const setUp = part('Set up');
    expect(setUp).toContain('getent ahostsv4 host.docker.internal');
    expect(setUp).toContain('export SVIX_WHITELIST_SUBNETS="[\\"$DOCKER_HOST_IP/32\\"]"');
    expect(setUp).not.toContain('127.0.0.1/32');
    expect(setUp).toMatch(/docker compose -f \S+\/compose\.yaml -f \S+\/compose\.trust\.yaml up -d/);
    expect(setUp).toContain('export PORTAL_OPERATOR_TOKEN=$(openssl rand');
    expect(setUp).toMatch(/npm start --workspace @svix-webhooks-experiment\/partner-portal/);
  });

  it('creates a partner and registers a Bearer endpoint on host.docker.internal:3300', () => {
    const run = codeOf(part('Run'));
    expect(run).toMatch(/curl -sS -X POST http:\/\/127\.0\.0\.1:3200\/v1\/partners/);
    expect(run).toMatch(/curl -sS -X POST http:\/\/127\.0\.0\.1:3200\/v1\/endpoints/);
    expect(run).toContain('https://host.docker.internal:3300/webhooks');
    expect(run).toContain('\\"type\\":\\"bearer\\"');
  });

  it('reads the signing secret from the portal into the shell, and makes the tokens with openssl', () => {
    const run = codeOf(part('Run'));
    expect(run).toMatch(/export RECEIVER_SIGNING_SECRET=\$\(curl [^\n]*\/v1\/endpoints\/\$ENDPOINT_ID\/secret/);
    expect(run).toContain('export RECEIVER_AUTH_TOKEN=$(openssl rand');
    expect(run).toContain('export RECEIVER_READ_TOKEN=$(openssl rand');
    expect(run).toContain('export RECEIVER_AUTH_TYPE=bearer');
  });

  it('starts the receiver on 0.0.0.0 with TLS and the BFF against the receiver on loopback', () => {
    const run = codeOf(part('Run'));
    expect(run).toMatch(/HOST=0\.0\.0\.0 TLS_CERT_FILE=\S+ TLS_KEY_FILE=\S+ npm start --workspace @svix-webhooks-experiment\/partner-receiver/);
    expect(run).toMatch(/RECEIVER_URL=https:\/\/127\.0\.0\.1:3300 NODE_EXTRA_CA_CERTS=\S+ npm start --workspace @svix-webhooks-experiment\/partner-bff/);
    expect(run).not.toMatch(/HOST=0\.0\.0\.0[^\n]*partner-bff/);
  });

  it('sends one product.created message to the partner application', () => {
    const run = codeOf(part('Run'));
    expect(run).toMatch(/curl -sS -X POST http:\/\/127\.0\.0\.1:8071\/api\/v1\/app\/\$PARTNER_ID\/msg\//);
    expect(run).toContain('"eventType":"product.created"');
  });

  it('reads the event back through the BFF with resource product', () => {
    const check = part('Check');
    expect(codeOf(check)).toContain('curl -sS -H "Authorization: Bearer $BFF_SIGN_IN_TOKEN" http://127.0.0.1:3400/v1/webhooks');
    expect(check).toContain('`resource` `product`');
    expect(check).toContain('`GET /v1/webhooks`');
  });
});
