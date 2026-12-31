import { buildServices } from '../../src/build.js';
import { buildImages } from '../../src/images.js';

/** Builds the six images once before the specs. Docker takes about 5 s when it holds the base image. */
export default async function globalSetup(): Promise<void> {
  if (process.platform !== 'linux') return;
  // A builder with a strict umask must still give files that user 65532 can read.
  const umask = process.umask(0o077);
  await buildServices();
  await buildImages();
  process.umask(umask);
}
