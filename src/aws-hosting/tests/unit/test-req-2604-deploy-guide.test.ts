// REQ-2604: the deploy guide names only stacks, templates, parameters, and outputs that exist.
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { SERVICES } from '../../../service-images/src/build.js';
import { block, blocksOf, guide, operations } from '../guide.js';
import { loadTemplate, templateText } from '../stack.js';

const TEMPLATES: Record<string, string> = { 'webhooks-registry': 'registry', webhooks: 'system', 'webhooks-acme': 'partner' };
const blocks = blocksOf(guide);
const lines = [...blocks, ...blocksOf(operations)].flatMap(({ code }) => code.split('\n'));
const deploys = lines.filter((line) => line.startsWith('aws cloudformation deploy')).map((line) => ({
  stack: /--stack-name (\S+)/.exec(line)?.[1] ?? '',
  file: /--template-file (\S+)/.exec(line)?.[1] ?? '',
  parameters: [...(line.split('--parameter-overrides ')[1] ?? '').matchAll(/(\w+)=/g)].map(([, name = '']) => name),
}));

describe('test-req-2604-deploy-guide', () => {
  it('AC-2: every block is valid shell', () => {
    expect(blocks.length).toBeGreaterThan(20);
    for (const { code } of [...blocks, ...blocksOf(operations)]) execFileSync('bash', ['-n'], { input: code });
  });

  it('AC-2: each deploy names a template and parameters that exist', () => {
    expect(new Set(deploys.map(({ stack }) => stack))).toEqual(new Set(Object.keys(TEMPLATES)));
    for (const { stack, file, parameters } of deploys) {
      const name = TEMPLATES[stack] ?? '';
      expect(file).toBe(`src/aws-hosting/templates/${name}.yaml`);
      const known = loadTemplate(name).Parameters ?? {};
      for (const parameter of parameters) expect(Object.keys(known), stack).toContain(parameter);
    }
  });

  it('AC-2: the first deploy of each stack gives every parameter that has no default', () => {
    for (const [stack, name] of Object.entries(TEMPLATES)) {
      const needed = Object.entries(loadTemplate(name).Parameters ?? {}).filter(([, { Default }]) => Default === undefined);
      const first = deploys.find((deploy) => deploy.stack === stack);
      expect(first?.parameters, stack).toEqual(expect.arrayContaining(needed.map(([parameter]) => parameter)));
    }
  });

  it('AC-2: each output and resource that the guide reads exists', () => {
    for (const line of lines) {
      const template = TEMPLATES[/--stack-name (\S+)/.exec(line)?.[1] ?? ''];
      const output = /OutputKey=='(\w+)'/.exec(line)?.[1];
      const resource = /--logical-resource-id (\w+)/.exec(line)?.[1];
      if (template === undefined) continue;
      if (output !== undefined) expect(Object.keys(loadTemplate(template).Outputs ?? {})).toContain(output);
      if (resource !== undefined) expect(Object.keys(loadTemplate(template).Resources)).toContain(resource);
    }
  });

  it('AC-2: the guide pushes each image, and deletes each stack and secret that it makes', () => {
    for (const service of SERVICES) expect(block('Push the images', 3)).toContain(` ${service}`);
    const text = blocks.map(({ code }) => code).join('\n');
    for (const stack of Object.keys(TEMPLATES)) expect(text).toMatch(new RegExp(`delete-stack --stack-name ${stack}$`, 'm'));
    for (const [, name = ''] of text.matchAll(/create-secret --name (\S+)/g)) expect(text).toContain(`delete-secret --secret-id ${name} `);
    expect(guide).not.toMatch(/\b\d{12}\b|AKIA/);
  });

  it('AC-2: each template fits in one deploy command', () => {
    // CloudFormation takes a template of up to 51,200 bytes without a bucket.
    for (const name of Object.values(TEMPLATES)) expect(Buffer.byteLength(templateText(name))).toBeLessThan(51_200);
  });
});
