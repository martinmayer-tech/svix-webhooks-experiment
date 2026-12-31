// The start container of a task runs this, and the services wait for its exit code (ADR-0062).
import { writeFileSync } from 'node:fs';
import { makeCertificate } from './make-certificate.js';

const { TLS_CERT_FILE = '', TLS_KEY_FILE = '' } = process.env;
try {
  if (TLS_CERT_FILE === '' || TLS_KEY_FILE === '') throw new Error('unset');
  const { cert, key } = makeCertificate();
  writeFileSync(TLS_KEY_FILE, key, { mode: 0o600 });
  writeFileSync(TLS_CERT_FILE, cert);
} catch {
  console.error('TLS_CERT_FILE and TLS_KEY_FILE must name files in a folder that this container can write.');
  process.exit(1);
}
