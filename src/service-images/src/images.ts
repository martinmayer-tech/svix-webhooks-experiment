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
  // AWS Fargate runs amd64 here, and a Mac builds arm64 unless told. The build only copies files, so any host can make either.
  const platform = process.env['IMAGE_PLATFORM'] || undefined;
  const options = platform === undefined ? [] : ['--platform', platform];
  await Promise.all(
    SERVICES.map((service) => run('docker', ['build', '--quiet', ...options, '--file', DOCKERFILE, '--tag', imageName(service, tag), join(DIST_DIR, service)])),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tag = process.env['IMAGE_TAG'] || undefined;
  await buildImages(tag);
  for (const service of SERVICES) console.log(imageName(service, tag));
}
