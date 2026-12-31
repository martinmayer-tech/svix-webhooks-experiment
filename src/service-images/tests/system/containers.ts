import { execFile } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync } from 'node:fs';
import { request } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { ServiceId } from '../../src/build.js';
import { imageName } from '../../src/images.js';

const run = promisify(execFile);

/** Runs Docker and gives its exit code and output. A failure does not throw. */
export async function docker(...args: string[]): Promise<{ code: number; output: string }> {
  try {
    const { stdout, stderr } = await run('docker', args);
    return { code: 0, output: stdout + stderr };
  } catch (error) {
    const { code, stdout, stderr } = error as { code: number; stdout: string; stderr: string };
    return { code, output: stdout + stderr };
  }
}

/** A throwaway certificate pair that user 65532 can read. */
export async function certificate(): Promise<{ folder: string; remove: () => void }> {
  const folder = mkdtempSync(join(tmpdir(), 'image-tls-'));
  await run('openssl', [
    ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost'],
    ...['-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1', '-out', join(folder, 'cert.pem'), '-keyout', join(folder, 'key.pem')],
  ]);
  chmodSync(folder, 0o755);
  chmodSync(join(folder, 'key.pem'), 0o644);
  return { folder, remove: () => rmSync(folder, { recursive: true, force: true }) };
}

/** The limits that a hosted container runs under. The host network lets it reach the stand-ins on loopback. */
export const LOCKED_DOWN = ['--network', 'host', '--read-only', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges'];

/** Starts one image with TLS and gives its container name. */
export async function startContainer(service: ServiceId, port: number, certFolder: string, env: Record<string, string>): Promise<string> {
  const name = `image-test-${service}-${process.pid}`;
  const settings = { PORT: String(port), TLS_CERT_FILE: '/tls/cert.pem', TLS_KEY_FILE: '/tls/key.pem', ...env };
  const started = await docker(
    ...['run', '--detach', '--name', name, ...LOCKED_DOWN, '--volume', `${certFolder}:/tls:ro`],
    ...Object.entries(settings).flatMap(([key, value]) => ['--env', `${key}=${value}`]),
    imageName(service),
  );
  if (started.code !== 0) throw new Error(`${service} did not start: ${started.output}`);
  return name;
}

/** Calls a container over TLS from one loopback address, and gives the status. 0 means no answer. */
export function callOverTls(port: number, path: string, options: { headers?: Record<string, string>; localAddress?: string } = {}): Promise<number> {
  return new Promise((resolve) => {
    const call = request({ host: '127.0.0.1', port, path, rejectUnauthorized: false, agent: false, ...options }, (reply) => {
      reply.resume();
      reply.on('end', () => resolve(reply.statusCode ?? 0));
    });
    call.on('error', () => resolve(0));
    call.end();
  });
}

export async function untilHealthy(name: string, port: number): Promise<void> {
  for (let tries = 0; tries < 150; tries += 1) {
    if ((await callOverTls(port, '/health')) === 200) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`${name} did not answer:\n${(await docker('logs', name)).output}`);
}
