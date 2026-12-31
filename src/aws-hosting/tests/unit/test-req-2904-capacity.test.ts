// REQ-2904: the capacity guide states the size that the template sets.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { guideStacks, tasksOf } from '../stack.js';

const text = readFileSync(new URL('../../../../docs/capacity-guide.md', import.meta.url), 'utf8');

describe('test-req-2904-capacity', () => {
  it('AC-2: the guide names the processor share of the hub task, and the setting to raise', () => {
    const hub = tasksOf(guideStacks('0.28.0').system).find(({ id }) => id === 'HubTaskDefinition');
    const units = Number(hub?.properties['Cpu']);
    expect(text).toContain(`| ${units / 1024} vCPU, as in \`system.yaml\` |`);
    expect(text).toContain(`from \`${units}\``);
  });

  it('AC-1: Svix leaves connections of the database free, so an operator can still log in', () => {
    const svix = tasksOf(guideStacks('0.28.0').system).flatMap(({ containers }) => containers).find(({ name }) => name === 'svix');
    // A db.t4g.micro takes about 80 connections, and Svix alone would open up to 100.
    expect(Number(svix?.env['SVIX_DB_POOL_MAX_SIZE'])).toBeLessThanOrEqual(60);
  });
});
