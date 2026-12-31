import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { DIST_DIR, SERVICES, type ServiceId } from './build.js';

const run = promisify(execFile);
const DOCKERFILE = fileURLToPath(new URL('../Dockerfile', import.meta.url));

export const imageName = (service: ServiceId, tag = 'local') => `svix-webhooks-experiment/${service}:${tag}`;

/** Builds one image for each service from its built folder. */
export async function buildImages(tag?: string): Promise<void> {
  await Promise.all(
    SERVICES.map((service) => run('docker', ['build', '--quiet', '--file', DOCKERFILE, '--tag', imageName(service, tag), join(DIST_DIR, service)])),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tag = process.env['IMAGE_TAG'] || undefined;
  await buildImages(tag);
  for (const service of SERVICES) console.log(imageName(service, tag));
}
