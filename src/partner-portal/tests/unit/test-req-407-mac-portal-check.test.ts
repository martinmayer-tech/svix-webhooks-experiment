import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const guide = readFileSync(new URL('../../../../docs/mac-run-guide.md', import.meta.url), 'utf8');

/** Returns the text from the `## Partner portal check` heading up to the next level-2 heading. */
function portalSection(): string {
  const start = guide.indexOf('## Partner portal check');
  expect(start).toBeGreaterThanOrEqual(0);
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

/** Returns the numbered steps of a part, each with its own text. */
function steps(part: string): string[] {
  return part.split(/\n(?=\d+\. )/).filter((step) => /^\d+\. /.test(step.trimStart()));
}

describe('req-407-mac-portal-check: AC-1 guide section', () => {
  it('holds set-up, run, check, and clean-up parts', () => {
    expect([...parts(portalSection()).keys()]).toEqual(['Set up', 'Run', 'Check', 'Clean up']);
  });

  it('starts Svix from the dispatcher Compose file and the portal from the shell', () => {
    const setUp = parts(portalSection()).get('Set up') ?? '';
    expect(setUp).toContain('docker compose -f src/webhook-dispatcher/deploy/compose.yaml up -d');
    expect(setUp).toContain('npm start --workspace @svix-webhooks-experiment/partner-portal');
    expect(setUp).toContain('export PORTAL_OPERATOR_TOKEN=');
  });

  it('gives each set-up and run step that runs a command its expected output', () => {
    const map = parts(portalSection());
    for (const name of ['Set up', 'Run']) {
      for (const step of steps(map.get(name) ?? '')) {
        if (!step.includes('```sh')) continue;
        expect(step, step.slice(0, 80)).toMatch(/Expected output|prints nothing/);
      }
    }
  });

  it('creates a partner with curl and registers a Bearer endpoint on the page', () => {
    const run = parts(portalSection()).get('Run') ?? '';
    expect(run).toMatch(/curl -sS -X POST http:\/\/127\.0\.0\.1:3200\/v1\/partners/);
    expect(run).toContain('http://127.0.0.1:3200/');
    expect(run).toContain('Auth type: `bearer`');
  });

  it('writes no token to a file', () => {
    const section = portalSection();
    expect(section).not.toMatch(/TOKEN[^\n]*>\s*\S/);
    expect(section).not.toMatch(/\btee\b/);
  });
});

describe('req-407-mac-portal-check: AC-2 delivery check', () => {
  it('allows only the host address and registers the receiver through host.docker.internal', () => {
    const map = parts(portalSection());
    const setUp = map.get('Set up') ?? '';
    expect(setUp).toContain('getent ahostsv4 host.docker.internal');
    expect(setUp).toContain('export SVIX_WHITELIST_SUBNETS="[\\"$DOCKER_HOST_IP/32\\"]"');
    expect(setUp).not.toContain('127.0.0.1/32');
    expect(map.get('Run') ?? '').toContain('URL: `http://host.docker.internal:4000/`');
  });

  it('exports each token in the run terminal before a command uses it', () => {
    const blocks = (parts(portalSection()).get('Run') ?? '').match(/```sh\n[\s\S]*?```/g) ?? [];
    const run = blocks.join('\n');
    for (const name of ['PORTAL_OPERATOR_TOKEN', 'SVIX_AUTH_TOKEN']) {
      const exported = run.indexOf(`export ${name}=`);
      expect(exported, name).toBeGreaterThanOrEqual(0);
      expect(run.indexOf(`$${name}`), name).toBeGreaterThan(exported);
    }
  });

  it('names the expected Authorization header at the receiver', () => {
    expect(parts(portalSection()).get('Check') ?? '').toContain('`Authorization: Bearer check-bearer-secret`');
  });
});
