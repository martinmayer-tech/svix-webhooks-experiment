import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../../../', import.meta.url);
const guide = readFileSync(new URL('docs/mac-run-guide.md', ROOT), 'utf8');
const northStar = readFileSync(new URL('plan/north-star.md', ROOT), 'utf8');
const HEADING = '## North-star coverage';
const COLUMNS = ['North-star item', 'Cloud specs', 'Mac check'];
const NORTH_STAR_HEADER = 'What the north star asks for';

interface Row {
  item: string;
  specs: string[];
  checks: { name: string; anchor: string }[];
  macCell: string;
}

/** Splits one Markdown pipe row into trimmed cells. */
function cells(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
}

/** Returns the pipe rows of the first table whose header starts with the given cell, header first. */
function table(text: string, firstHeader: string): string[][] {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => line.startsWith('|') && cells(line)[0] === firstHeader);
  if (start === -1) return [];
  const rows: string[][] = [];
  for (const line of lines.slice(start)) {
    if (!line.startsWith('|')) break;
    if (/^\|[\s|:-]+\|$/.test(line.trim())) continue;
    rows.push(cells(line));
  }
  return rows;
}

/** Returns the text from the coverage heading up to the next level-2 heading. */
function coverageSection(text: string): string {
  const start = text.indexOf(HEADING);
  if (start === -1) return '';
  const next = text.indexOf('\n## ', start + 1);
  return next === -1 ? text.slice(start) : text.slice(start, next);
}

/** Turns a heading into its GitHub anchor. */
function anchorOf(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .replace(/ /g, '-');
}

function northStarItems(text: string): string[] {
  return table(text, NORTH_STAR_HEADER)
    .slice(1)
    .map((row) => row[0] ?? '');
}

function guideHeadings(text: string): string[] {
  return [...text.matchAll(/^## (.+)$/gm)].map((match) => (match[1] ?? '').trim());
}

function macChecks(text: string): string[] {
  return guideHeadings(text).filter((heading) => heading.endsWith('check'));
}

function coverageRows(text: string): Row[] {
  return table(coverageSection(text), COLUMNS[0] ?? '')
    .slice(1)
    .map((row) => ({
      item: row[0] ?? '',
      specs: [...(row[1] ?? '').matchAll(/`([^`]+)`/g)].map((match) => match[1] ?? ''),
      checks: [...(row[2] ?? '').matchAll(/\[([^\]]+)\]\(#([^)]+)\)/g)].map((match) => ({
        name: match[1] ?? '',
        anchor: match[2] ?? '',
      })),
      macCell: row[2] ?? '',
    }));
}

/** Returns one problem for each north-star item with no row, or with no existing cloud spec. */
function itemProblems(text: string, star: string): string[] {
  const rows = coverageRows(text);
  const problems: string[] = [];
  for (const item of northStarItems(star)) {
    const row = rows.find((candidate) => candidate.item === item);
    if (!row) {
      problems.push(`missing item: ${item}`);
      continue;
    }
    if (!row.specs.some((spec) => existsSync(new URL(spec, ROOT)))) {
      problems.push(`no existing cloud spec: ${item}`);
    }
  }
  return problems;
}

/** Returns one problem for each Mac check with no link in the table, and each dead link. */
function checkProblems(text: string): string[] {
  const rows = coverageRows(text);
  const linked = rows.flatMap((row) => row.checks);
  const anchors = new Set(guideHeadings(text).map(anchorOf));
  const problems: string[] = [];
  for (const check of macChecks(text)) {
    if (!linked.some((link) => link.anchor === anchorOf(check))) problems.push(`missing check: ${check}`);
  }
  for (const link of linked) {
    if (!anchors.has(link.anchor)) problems.push(`dead link: ${link.anchor}`);
  }
  return problems;
}

describe('req-904-mac-coverage-map: AC-1 one row per north-star item', () => {
  it('reads six north-star items', () => {
    expect(northStarItems(northStar)).toHaveLength(6);
  });

  it('places the coverage section after the checks table and before the first check', () => {
    const coverage = guide.indexOf(HEADING);
    expect(coverage).toBeGreaterThan(guide.indexOf('## Checks'));
    expect(coverage).toBeLessThan(guide.indexOf('## EventBridge bus check'));
    expect(coverageSection(guide).slice(HEADING.length)).not.toContain('## ');
  });

  it('uses the three columns in order', () => {
    expect(table(coverageSection(guide), COLUMNS[0] ?? '')[0]).toEqual(COLUMNS);
  });

  it('holds one row per item, each with an existing cloud spec', () => {
    expect(itemProblems(guide, northStar)).toEqual([]);
    expect(coverageRows(guide)).toHaveLength(northStarItems(northStar).length);
  });

  it('names only cloud specs that exist on disk', () => {
    for (const spec of coverageRows(guide).flatMap((row) => row.specs)) {
      expect(existsSync(new URL(spec, ROOT)), spec).toBe(true);
    }
  });

  it('writes none and a reason in each row with no Mac check', () => {
    for (const row of coverageRows(guide).filter((candidate) => candidate.checks.length === 0)) {
      expect(row.macCell, row.item).toMatch(/^none\b.{3,}/);
    }
  });
});

describe('req-904-mac-coverage-map: AC-2 every Mac check sits in the table', () => {
  it('finds seven Mac checks', () => {
    expect(macChecks(guide)).toHaveLength(7);
  });

  it('links each Mac check, and each link names a heading', () => {
    expect(checkProblems(guide)).toEqual([]);
  });
});

describe('req-904-mac-coverage-map: AC-3 a missing check fails the test', () => {
  it('names a check whose link is removed', () => {
    const link = '[CloudWatch tracing check](#cloudwatch-tracing-check)';
    const section = coverageSection(guide);
    expect(section).toContain(link);
    const copy = guide.replace(section, section.split(link).join('none, removed'));
    expect(checkProblems(copy)).toContain('missing check: CloudWatch tracing check');
  });

  it('names an item whose row is removed', () => {
    const item = northStarItems(northStar)[0] ?? '';
    const section = coverageSection(guide);
    const line = section.split('\n').find((candidate) => candidate.startsWith(`| ${item} |`)) ?? '';
    expect(line).not.toBe('');
    const copy = guide.replace(section, section.replace(`${line}\n`, ''));
    expect(itemProblems(copy, northStar)).toContain(`missing item: ${item}`);
  });
});
