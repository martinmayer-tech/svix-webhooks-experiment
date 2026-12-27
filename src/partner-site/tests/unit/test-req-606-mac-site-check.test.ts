import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const guide = readFileSync(new URL('../../../../docs/mac-run-guide.md', import.meta.url), 'utf8');
const HEADING = '## Partner site check';
const PART_NAMES = ['Set up', 'Run', 'Check', 'Clean up'];
const SITE_ORIGIN = 'http://127.0.0.1:3500';
const BFF_ORIGIN = 'http://127.0.0.1:3400';

/** Returns the text from the site check heading up to the next level-2 heading. */
function siteSection(): string {
  const start = guide.indexOf(HEADING);
  expect(start, 'the site check heading').toBeGreaterThanOrEqual(0);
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
  return parts(siteSection()).get(name) ?? '';
}

/** Returns the numbered steps of a part, each with its own text. */
function steps(text: string): string[] {
  return text.split(/\n(?=\d+\. )/).filter((step) => /^\d+\. /.test(step.trimStart()));
}

/** Returns the shell code blocks of a text, joined. */
function codeOf(text: string): string {
  return (text.match(/```sh\n[\s\S]*?```/g) ?? []).join('\n');
}

describe('req-606-mac-site-check: AC-1 guide section', () => {
  it('lists the check in the checks table with a link to its section', () => {
    expect(guide).toMatch(/\| Partner site check \| Follow the steps in \[Partner site check\]\(#partner-site-check\) \|/);
  });

  it('places the site section after the receiver and BFF section', () => {
    const receiver = guide.indexOf('## Partner receiver and BFF check');
    expect(receiver).toBeGreaterThanOrEqual(0);
    expect(guide.indexOf(HEADING)).toBeGreaterThan(receiver);
  });

  it('continues from the receiver and BFF check and needs its receiver and BFF running', () => {
    const intro = siteSection().split('\n### ')[0] ?? '';
    expect(intro).toContain('[Partner receiver and BFF check](#partner-receiver-and-bff-check)');
    expect(intro).toMatch(/needs that check's receiver and BFF running/);
  });

  it('holds set-up, run, check, and clean-up parts, in that order', () => {
    expect([...parts(siteSection()).keys()]).toEqual(PART_NAMES);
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

  it('exports each variable that a code block uses, earlier in the section', () => {
    const section = siteSection();
    for (const name of PART_NAMES) {
      const text = part(name);
      const partStart = section.indexOf(text);
      const code = codeOf(text);
      const used = new Set([...code.matchAll(/\$\{?([A-Z][A-Z0-9_]*)/g)].map((match) => match[1] ?? ''));
      for (const variable of used) {
        const firstUse = section.indexOf(code.includes(`\${${variable}`) ? `\${${variable}` : `$${variable}`, partStart);
        // The certificate folder comes from the receiver check, whose terminal this check goes on with.
        if (variable === 'RECEIVER_TLS_DIR') continue;
        const exported = section.indexOf(`export ${variable}=`);
        expect(exported, `${name}: ${variable} is exported`).toBeGreaterThanOrEqual(0);
        expect(exported, `${name}: ${variable} is exported before use`).toBeLessThan(firstUse);
      }
    }
  });

  it('writes no token or secret to a file', () => {
    const section = siteSection();
    expect(section).not.toMatch(/(TOKEN|SECRET|PASSWORD)[^\n]*>\s*\S/);
    expect(section).not.toMatch(/\btee\b/);
  });

  it('stops each process, removes the containers, and unsets each secret variable in the clean-up part', () => {
    const cleanUp = part('Clean up');
    const code = codeOf(cleanUp);
    expect(code).toContain('kill %1');
    expect(code).toContain('docker compose -f src/webhook-dispatcher/deploy/compose.yaml down -v');
    for (const name of ['RECEIVER_SIGNING_SECRET', 'RECEIVER_READ_TOKEN', 'RECEIVER_AUTH_TOKEN', 'PARTNER_TOKEN', 'SVIX_AUTH_TOKEN', 'PORTAL_OPERATOR_TOKEN', 'SVIX_JWT_SECRET', 'SVIX_DB_PASSWORD']) {
      expect(code, name).toMatch(new RegExp(`unset [^\\n]*\\b${name}\\b`));
    }
  });
});

describe('req-606-mac-site-check: AC-2 browser check', () => {
  it('restarts the BFF with BFF_ALLOWED_ORIGIN set to the site origin, on loopback', () => {
    const setUp = codeOf(part('Set up'));
    const start = /BFF_ALLOWED_ORIGIN=(\S+) [^\n]*npm start --workspace @svix-webhooks-experiment\/partner-bff/.exec(setUp);
    expect(start, 'the BFF start command').not.toBeNull();
    expect(start?.[1]).toBe(SITE_ORIGIN);
    expect(setUp).not.toMatch(/HOST=0\.0\.0\.0[^\n]*partner-bff/);
  });

  it('starts the site on loopback with SITE_BFF_URL set to the BFF origin', () => {
    const setUp = codeOf(part('Set up'));
    const start = /SITE_BFF_URL=(\S+) [^\n]*npm start --workspace @svix-webhooks-experiment\/partner-site/.exec(setUp);
    expect(start, 'the site start command').not.toBeNull();
    expect(start?.[1]).toBe(BFF_ORIGIN);
    expect(setUp).not.toMatch(/HOST=[^\n]*partner-site/);
  });

  it('opens the site origin in Safari and in Chrome', () => {
    const run = part('Run');
    expect(run).toMatch(new RegExp(`Open \`${SITE_ORIGIN.replaceAll('.', '\\.')}/\` in Safari`));
    expect(run).toMatch(new RegExp(`Open \`${SITE_ORIGIN.replaceAll('.', '\\.')}/\` in Chrome`));
  });

  it('states that the page lists the product.created event with resource product and shows its payload', () => {
    const check = part('Check');
    expect(check).toContain('`product.created`');
    expect(check).toContain('resource `product`');
    expect(check).toMatch(/shows the webhook id and the payload/);
    expect(check).toMatch(/The check passes when the page in Safari and in Chrome lists the event with resource `product` and shows its payload/);
  });

  it('checks the summary total, then the error state after the BFF stops', () => {
    const check = part('Check');
    expect(check).toContain('**Total** shows `1`');
    const stop = check.indexOf('stop the BFF');
    expect(stop, 'the BFF stop step').toBeGreaterThanOrEqual(0);
    expect(check.indexOf('**Refresh**', stop)).toBeGreaterThan(stop);
    expect(check.indexOf('`The webhook service is not reachable.`', stop)).toBeGreaterThan(stop);
  });
});
