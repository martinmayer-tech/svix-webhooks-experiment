// Runs inside a container, whose image has no curl. The container host reads the exit code (ADR-0059).
import { get as getHttp } from 'node:http';
import { get as getHttps } from 'node:https';

const TIMEOUT_MS = 3_000;
const { HOST = '127.0.0.1', PORT = '', TLS_CERT_FILE = '' } = process.env;
const everyAddress = HOST === '' || HOST === '0.0.0.0' || HOST === '::';
const target = { host: everyAddress ? '127.0.0.1' : HOST, port: PORT, path: '/health', timeout: TIMEOUT_MS };

const healthy = await new Promise<boolean>((resolve) => {
  const answered = (status: number | undefined) => resolve(status === 200);
  // The check calls its own container, and the certificate names the public host, so it checks no name.
  const request =
    TLS_CERT_FILE === ''
      ? getHttp(target, (reply) => answered(reply.statusCode))
      : getHttps({ ...target, rejectUnauthorized: false }, (reply) => answered(reply.statusCode));
  request.on('timeout', () => request.destroy());
  request.on('error', () => resolve(false));
  request.on('close', () => resolve(false));
});
process.exit(healthy ? 0 : 1);
