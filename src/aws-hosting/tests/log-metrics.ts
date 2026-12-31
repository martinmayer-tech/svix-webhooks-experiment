import { maps, type Stack } from './stack.js';

export interface LogMetric {
  name: string;
  /** The messages that the pattern names. A `*` stands for any text. */
  messages: string[];
  /** What one log line adds to the metric, or undefined when the pattern does not match it. */
  read(line: string): number | undefined;
}

const matches = (wanted: string, text: string) =>
  new RegExp(`^${wanted.split('*').map((part) => part.replace(/[.\\+?^${}()|[\]]/g, '\\$&')).join('.*')}$`, 's').test(text);

function parseLine(line: string): Record<string, unknown> | undefined {
  try {
    const value = JSON.parse(line) as unknown;
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** Reads the two forms of a CloudWatch filter pattern that the templates use. Any other form throws. */
function readPattern(pattern: string): Pick<LogMetric, 'messages'> & { fits: (line: string) => boolean } {
  if (/^(\?"[^"]+" ?)+$/.test(pattern)) {
    const terms = [...pattern.matchAll(/"([^"]+)"/g)].map(([, term = '']) => term);
    return { messages: terms.map((term) => `${term}*`), fits: (line) => terms.some((term) => line.includes(term)) };
  }
  const inner = /^\{ (.+) \}$/.exec(pattern)?.[1];
  const messages = (inner ?? '').split(' || ').map((part) => {
    const message = /^\$\.msg = "([^"]+)"$/.exec(part)?.[1];
    if (message === undefined) throw new Error(`The test does not know the filter pattern ${pattern}.`);
    return message;
  });
  return { messages, fits: (line) => messages.some((message) => matches(message, String(parseLine(line)?.['msg']))) };
}

/** The log metrics of a stack, as CloudWatch Logs would count them. */
export function logMetrics(stack: Stack): LogMetric[] {
  return stack.resources('AWS::Logs::MetricFilter').map(([, filter]) => {
    const [change] = maps(filter['MetricTransformations']);
    const value = String(change?.['MetricValue']);
    const { messages, fits } = readPattern(String(filter['FilterPattern']));
    const amount = (line: string) => (value.startsWith('$.') ? Number(parseLine(line)?.[value.slice(2)]) : Number(value));
    return { name: String(change?.['MetricName']), messages, read: (line) => (fits(line) ? amount(line) : undefined) };
  });
}

/** The sum of each metric over some log text. */
export function count(metrics: LogMetric[], text: string): Record<string, number> {
  const lines = text.split('\n');
  return Object.fromEntries(metrics.map(({ name, read }) => [name, lines.reduce((sum, line) => sum + (read(line) ?? 0), 0)]));
}
