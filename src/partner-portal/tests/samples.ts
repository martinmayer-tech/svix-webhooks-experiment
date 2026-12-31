import { spawn, type ChildProcess } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SAMPLES_DIR = fileURLToPath(new URL('../public/samples', import.meta.url));

/** The start command of each sample, as the developer page gives it. */
export const COMMANDS: Record<string, (port: number) => [string, ...string[]]> = {
  'receiver.mjs': () => ['node', 'receiver.mjs'],
  'receiver.py': () => ['python3', 'receiver.py'],
  'receiver.php': (port) => ['php', '-S', `127.0.0.1:${port}`, 'receiver.php'],
  'Receiver.java': () => ['java', 'Receiver.java'],
};

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return port;
}

/** One sample that runs in an empty folder, as a partner would run it. */
export class RunningSample {
  output = '';
  url = '';
  private child: ChildProcess | undefined;
  private readonly folder = mkdtempSync(join(tmpdir(), 'sample-'));

  constructor(private readonly file: string) {}

  /** Fixes the address of the sample before it runs, as a tunnel does. */
  async reservePort(): Promise<number> {
    const port = await freePort();
    this.url = `http://127.0.0.1:${port}/webhooks`;
    return port;
  }

  /** Starts the sample and waits until it answers. A sample that stops first throws its output. */
  async start(secret: string, port?: number): Promise<void> {
    const own = port ?? (await this.reservePort());
    copyFileSync(join(SAMPLES_DIR, this.file), join(this.folder, this.file));
    const [command, ...args] = COMMANDS[this.file]?.(own) ?? ['false'];
    const env = { PATH: process.env['PATH'], HOME: process.env['HOME'], PORT: String(own), WEBHOOK_SECRET: secret };
    const child = spawn(command, args, { cwd: this.folder, env });
    this.child = child;
    let failure: Error | undefined;
    child.on('error', (error) => (failure = error));
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk: Buffer) => (this.output += chunk.toString()));
    const end = Date.now() + 20_000;
    for (;;) {
      if (failure !== undefined) throw failure;
      if (child.exitCode !== null) throw new Error(this.output);
      if (Date.now() > end) throw new Error(`${this.file} did not start. ${this.output}`);
      if (await fetch(this.url).then(() => true, () => false)) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  async stop(): Promise<void> {
    await this.halt();
    rmSync(this.folder, { recursive: true, force: true });
  }

  /** Stops the program and keeps its folder. */
  async halt(): Promise<void> {
    const child = this.child;
    if (child !== undefined && child.exitCode === null && child.signalCode === null && child.pid !== undefined) {
      const ended = new Promise((resolve) => child.once('exit', resolve));
      child.kill('SIGKILL');
      await ended;
    }
  }
}
