import { readFileSync } from 'node:fs';

const read = (name: string) => readFileSync(new URL(`../../../docs/${name}.md`, import.meta.url), 'utf8');
export const guide = read('aws-guide');
export const operations = read('operations-guide');

/** Every shell block of a guide, under its heading. A block in a step loses the indent of the step. */
export const blocksOf = (text: string): { heading: string; code: string }[] =>
  text.split(/\n(?=###? )/).flatMap((section) => {
    const heading = /^###? (.*)/.exec(section)?.[1] ?? '';
    return [...section.matchAll(/^( *)```sh\n([\s\S]*?)^ *```$/gm)].map(([, indent = '', code = '']) => ({
      heading,
      code: code.replaceAll(new RegExp(`^${indent}`, 'gm'), ''),
    }));
  });

/** The nth block under a heading, counted from 1. */
export function block(heading: string, position: number, text = guide): string {
  const found = blocksOf(text).filter((one) => one.heading === heading)[position - 1];
  if (found === undefined) throw new Error(`The guide has no block ${position} under ${heading}.`);
  return found.code;
}
