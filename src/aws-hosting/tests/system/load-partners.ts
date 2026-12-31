// Runs in a container of the test network. With `COUNT`, it makes that many Svix applications with one endpoint
// each, and ends. Without it, it receives the webhooks of all of them and counts each one.
import { createServer } from 'node:http';

async function makePartners(count: number, receiver: string): Promise<void> {
  const headers = { authorization: `Bearer ${process.env['TOKEN']}`, 'content-type': 'application/json' };
  const post = async (path: string, body: object): Promise<string> => {
    const reply = await fetch(`http://127.0.0.1:8071/api/v1${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
    if (reply.status !== 201) throw new Error(`Svix answered ${reply.status} for ${path}.`);
    return ((await reply.json()) as { id: string }).id;
  };
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < count) {
      next += 1;
      const app = await post('/app/', { name: `load-${next}` });
      await post(`/app/${app}/endpoint/`, { url: `${receiver}/${app}`, version: 1 });
    }
  };
  await Promise.all(Array.from({ length: 16 }, worker));
}

function receive(): void {
  /** The deliveries of each record, by the path of the partner. */
  const seen = new Map<string, Map<string, number>>();
  const refused = new Map<string, Set<string>>();
  let isOn = true;
  createServer((incoming, reply) => {
    const { url = '/' } = incoming;
    if (url === '/_on' || url === '/_off') isOn = url === '/_on';
    if (url.startsWith('/_')) {
      const counts = [...new Set([...seen.keys(), ...refused.keys()])].map((id) => {
        const deliveries = [...(seen.get(id)?.values() ?? [])];
        return [id, { partners: deliveries.length, refused: refused.get(id)?.size ?? 0, deliveries: deliveries.reduce((sum, one) => sum + one, 0) }];
      });
      reply.end(JSON.stringify(Object.fromEntries(counts)));
      return;
    }
    const chunks: Buffer[] = [];
    incoming.on('data', (chunk: Buffer) => chunks.push(chunk));
    incoming.on('end', () => {
      // Svix checks each fresh endpoint with a GET, which has no body.
      if (chunks.length === 0) return void reply.writeHead(204).end();
      const { data } = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { data: { id: string } };
      if (!isOn) {
        refused.set(data.id, (refused.get(data.id) ?? new Set()).add(url));
        return void reply.writeHead(503).end();
      }
      const partners = seen.get(data.id) ?? new Map<string, number>();
      seen.set(data.id, partners.set(url, (partners.get(url) ?? 0) + 1));
      reply.writeHead(204).end();
    });
  }).listen(8080, '0.0.0.0');
}

const { COUNT, RECEIVER = '' } = process.env;
if (COUNT === undefined) receive();
else await makePartners(Number(COUNT), RECEIVER);
