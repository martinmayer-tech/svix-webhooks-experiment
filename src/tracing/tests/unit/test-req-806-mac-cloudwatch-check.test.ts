import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const guide = readFileSync(new URL('../../../../docs/mac-run-guide.md', import.meta.url), 'utf8');
const config = readFileSync(new URL('../../collector/cloudwatch.yaml', import.meta.url), 'utf8');
const HEADING = '## CloudWatch tracing check';
const PART_NAMES = ['IAM actions', 'Set up', 'Run', 'Check', 'Clean up'];
const IMAGE = 'amazon/aws-otel-collector:v0.51.0';
const CONTAINER = 'ravintio-cloudwatch-collector';

/** Returns the text from the CloudWatch check heading up to the next level-2 heading. */
function tracingSection(): string {
  const start = guide.indexOf(HEADING);
  expect(start, 'the CloudWatch check heading').toBeGreaterThanOrEqual(0);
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
  return parts(tracingSection()).get(name) ?? '';
}

/** Returns the numbered steps of a part, each with its own text. */
function steps(text: string): string[] {
  return text.split(/\n(?=\d+\. )/).filter((step) => /^\d+\. /.test(step.trimStart()));
}

/** Returns the shell code blocks of a text, joined. */
function codeOf(text: string): string {
  return (text.match(/```sh\n[\s\S]*?```/g) ?? []).join('\n');
}

/** Returns the collector start command, joined onto one line. */
function collectorCommand(): string {
  const code = codeOf(part('Set up'));
  const start = code.indexOf('docker run');
  expect(start, 'the collector start command').toBeGreaterThanOrEqual(0);
  return code.slice(start, code.indexOf('\n', start));
}

describe('req-806-mac-cloudwatch-check: AC-1 guide section', () => {
  it('lists the check in the checks table with a link to its section', () => {
    expect(guide).toMatch(
      /\| CloudWatch tracing check \| Follow the steps in \[CloudWatch tracing check\]\(#cloudwatch-tracing-check\) \|[^\n]*ADR-0028[^\n]*\|/,
    );
  });

  it('places the section after the partner site section', () => {
    const site = guide.indexOf('## Partner site check');
    expect(site).toBeGreaterThanOrEqual(0);
    expect(guide.indexOf(HEADING)).toBeGreaterThan(site);
  });

  it('holds IAM actions, set-up, run, check, and clean-up parts, in that order', () => {
    expect([...parts(tracingSection()).keys()]).toEqual(PART_NAMES);
  });

  it('lists the two collector actions and the two reader actions', () => {
    const rows = part('IAM actions').split('\n').filter((line) => line.startsWith('|'));
    const collector = rows.find((row) => /collector/i.test(row)) ?? '';
    const reader = rows.find((row) => /reader/i.test(row)) ?? '';
    expect(collector).toContain('`xray:PutTraceSegments`');
    expect(collector).toContain('`xray:PutTelemetryRecords`');
    expect(reader).toContain('`xray:GetTraceSummaries`');
    expect(reader).toContain('`xray:BatchGetTraces`');
  });

  it('gives each step that runs a command its expected output', () => {
    for (const name of PART_NAMES.slice(1)) {
      const numbered = steps(part(name));
      expect(numbered.length, name).toBeGreaterThan(0);
      for (const step of numbered) {
        if (!step.includes('```sh')) continue;
        expect(step, `${name}: ${step.slice(0, 80)}`).toMatch(/Expected output|prints nothing/);
      }
    }
  });

  it('writes no key, token, or secret to a file, and names no key variable', () => {
    const section = tracingSection();
    expect(section).not.toMatch(/(KEY|TOKEN|SECRET|PASSWORD)[^\n]*>\s*\S/);
    expect(section).not.toMatch(/\btee\b/);
    expect(section).not.toMatch(/aws configure set/);
    expect(section).not.toMatch(/AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|AWS_SESSION_TOKEN/);
  });

  it('places clean-up last, and unsets each variable that the section exports', () => {
    const section = tracingSection();
    const names = [...section.matchAll(/export ([A-Z][A-Z0-9_]*)=/g)].map((match) => match[1] ?? '');
    expect(names).toContain('OTEL_EXPORTER_OTLP_ENDPOINT');
    const cleanUp = codeOf(part('Clean up'));
    for (const name of new Set(names)) {
      expect(cleanUp, name).toMatch(new RegExp(`unset [^\\n]*\\b${name}\\b`));
    }
  });

  it('stops the collector, each process, and the containers in the clean-up part', () => {
    const cleanUp = codeOf(part('Clean up'));
    expect(cleanUp).toContain(`docker rm --force ${CONTAINER}`);
    expect(cleanUp).toContain('kill %1 %2 %3');
    expect(cleanUp).toContain('docker compose -f src/webhook-dispatcher/deploy/compose.yaml down -v');
    expect(cleanUp).toContain('aws events delete-event-bus --name svix-webhooks-experiment');
  });
});

describe('req-806-mac-cloudwatch-check: AC-2 collector config', () => {
  it('runs the pinned image with the CloudWatch config', () => {
    const command = collectorCommand();
    expect(command).toMatch(new RegExp(`${IMAGE.replace(/\./g, '\\.')}@sha256:[0-9a-f]{64} `));
    expect(command).toContain(`--name ${CONTAINER}`);
    expect(command).toMatch(/src\/tracing\/collector\/cloudwatch\.yaml:\/etc\/otel\/cloudwatch\.yaml:ro/);
    expect(command).toMatch(/--config \/etc\/otel\/cloudwatch\.yaml$/);
  });

  it('publishes port 4318 on loopback only and mounts no AWS folder', () => {
    const command = collectorCommand();
    expect(command).toContain('-p 127.0.0.1:4318:4318');
    expect(command).not.toMatch(/--network host|-p 4318|0\.0\.0\.0:4318:/);
    expect(command).not.toContain('.aws');
  });

  it('hands over the one profile through an env file and AWS_REGION from the shell, with no value on the command line', () => {
    const command = collectorCommand();
    expect(command).toContain('--env-file <(aws configure export-credentials --profile "$AWS_PROFILE" --format env-no-export)');
    expect(command).toMatch(/-e AWS_REGION(\s|$)/);
    expect(command).not.toMatch(/-e AWS_(PROFILE|REGION)=|-e AWS_(ACCESS|SECRET|SESSION)/);
  });

  it('holds the otlp receiver on port 4318, the batch processor, and the awsxray exporter', () => {
    // Inside the container the receiver takes every interface. The guide publishes it on the Mac's loopback only.
    expect(config).toMatch(/receivers:\n {2}otlp:\n {4}protocols:\n {6}http:\n(?: {8}#[^\n]*\n)* {8}endpoint: 0\.0\.0\.0:4318\n/);
    expect(config).toMatch(/processors:\n {2}batch:/);
    expect(config).toMatch(/receivers: \[otlp\]\n {6}processors: \[batch\]\n {6}exporters: \[awsxray\]/);
  });

  it('reads the region from AWS_REGION and indexes event.id and svix.message.id', () => {
    expect(config).toMatch(/awsxray:\n {4}region: \$\{env:AWS_REGION\}\n/);
    expect(config).toMatch(/indexed_attributes: \[event\.id, svix\.message\.id\]/);
    expect(config).not.toMatch(/access_key|secret|role_arn/i);
  });
});

describe('req-806-mac-cloudwatch-check: AC-3 CloudWatch trace', () => {
  it('continues from the Svix dispatch, receiver, and site checks', () => {
    const intro = tracingSection().split('\n### ')[0] ?? '';
    expect(intro).toContain('[Svix dispatch check](#svix-dispatch-check)');
    expect(intro).toContain('[Partner receiver and BFF check](#partner-receiver-and-bff-check)');
    expect(intro).toContain('[Partner site check](#partner-site-check)');
  });

  it('sets the OTLP endpoint before it starts core-api and the dispatcher', () => {
    const section = tracingSection();
    const endpoint = section.indexOf('export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318');
    expect(endpoint).toBeGreaterThanOrEqual(0);
    const coreApi = section.indexOf('npm start --workspace @svix-webhooks-experiment/core-api');
    const dispatcher = section.indexOf('npm start --workspace @svix-webhooks-experiment/webhook-dispatcher');
    expect(coreApi).toBeGreaterThan(endpoint);
    expect(dispatcher).toBeGreaterThan(endpoint);
  });

  it('creates one product in the run part', () => {
    const creates = codeOf(part('Run')).match(/-X POST http:\/\/127\.0\.0\.1:3000\/api\/v1\/products/g) ?? [];
    expect(creates).toHaveLength(1);
  });

  it('reads the trace with the two aws xray commands', () => {
    const code = codeOf(part('Check'));
    expect(code).toMatch(/aws xray get-trace-summaries [^\n]*--filter-expression 'service\("core-api"\)'/);
    expect(code).toMatch(/aws xray batch-get-traces --trace-ids "\$TRACE_ID"/);
    expect(code).toMatch(/aws xray get-trace-summaries [^\n]*service\("partner-receiver"\) AND annotation\.event_id = /);
  });

  it('opens the trace in the CloudWatch console under X-Ray traces', () => {
    expect(part('Check')).toMatch(/CloudWatch console[^\n]*\*\*X-Ray traces\*\*/);
  });

  it('states that one trace holds both services and the receiver carries the same event id', () => {
    expect(part('Check')).toMatch(
      /The check passes when one trace id holds `core-api` and `webhook-dispatcher` segments, and the `partner-receiver` segment carries the same event id\./,
    );
  });
});
