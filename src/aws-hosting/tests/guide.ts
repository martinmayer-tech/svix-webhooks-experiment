import { readFileSync } from 'node:fs';

export const guide = readFileSync(new URL('../../../docs/aws-guide.md', import.meta.url), 'utf8');

/** Every shell block of the guide, under its heading. A block in a step loses the indent of the step. */
export const blocks: { heading: string; code: string }[] = guide.split(/\n(?=## )/).flatMap((section) => {
  const heading = /^## (.*)/.exec(section)?.[1] ?? '';
  return [...section.matchAll(/^( *)```sh\n([\s\S]*?)^ *```$/gm)].map(([, indent = '', code = '']) => ({
    heading,
    code: code.replaceAll(new RegExp(`^${indent}`, 'gm'), ''),
  }));
});

/** The nth block under a heading, counted from 1. */
export function block(heading: string, position: number): string {
  const found = blocks.filter((one) => one.heading === heading)[position - 1];
  if (found === undefined) throw new Error(`The guide has no block ${position} under ${heading}.`);
  return found.code;
}
