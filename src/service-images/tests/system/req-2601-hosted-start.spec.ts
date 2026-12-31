import { expect, test } from '@playwright/test';
import { imageName } from '../../src/images.js';
import { docker, LOCKED_DOWN, untilHealthy } from './containers.js';

const PORT = 3862;
const NAME = `image-test-hosted-start-${process.pid}`;
const TLS = ['--env', 'TLS_CERT_FILE=/run/task/cert.pem', '--env', 'TLS_KEY_FILE=/run/task/key.pem'];

test.describe('req-2601-hosted-start: a task makes its own certificate', () => {
  test.skip(process.platform !== 'linux', 'The containers use the host network, which Docker Desktop does not share.');
  test.afterAll(async () => {
    await docker('rm', '--force', '--volumes', NAME);
    await docker('volume', 'rm', '--force', NAME);
  });

  test('AC-1: a start container fills the task volume, and the service serves TLS with it', async () => {
    const image = imageName('core-api');
    const command = ['--entrypoint', '/nodejs/bin/node', image, 'bin/make-certificate.mjs'];
    const made = await docker('run', '--rm', ...LOCKED_DOWN, '--volume', `${NAME}:/run/task`, ...TLS, ...command);
    expect(made).toEqual({ code: 0, output: '' });
    const settings = ['--env', 'CORE_API_KEYS=a-made-up-key', '--env', `PORT=${PORT}`];
    await docker('run', '--detach', '--name', NAME, ...LOCKED_DOWN, '--volume', `${NAME}:/run/task`, ...TLS, ...settings, image);
    await untilHealthy(NAME, PORT);
    expect((await docker('exec', NAME, '/nodejs/bin/node', 'bin/health-check.mjs')).code).toBe(0);

    const refused = await docker('run', '--rm', ...LOCKED_DOWN, '--env', 'TLS_CERT_FILE=/app/cert.pem', '--env', 'TLS_KEY_FILE=/app/key.pem', ...command);
    expect(refused.code).toBe(1);
    expect(refused.output).toContain('TLS_CERT_FILE and TLS_KEY_FILE must name files in a folder that this container can write.');
  });
});
