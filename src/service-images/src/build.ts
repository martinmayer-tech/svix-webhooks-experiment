import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

export const SERVICES = ['core-api', 'webhook-dispatcher', 'partner-portal', 'partner-receiver', 'partner-bff', 'partner-site'] as const;
export type ServiceId = (typeof SERVICES)[number];

const source = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
export const DIST_DIR = fileURLToPath(new URL('../dist', import.meta.url));

/** Some packages are CommonJS and call `require` for a Node module, which an ES module does not have. */
const REQUIRE_BANNER = "import { createRequire as createBundleRequire } from 'node:module'; const require = createBundleRequire(import.meta.url);";

/**
 * Builds one folder for each service (ADR-0059). A service finds its contract, its page, and the event
 * schemas one level above its own file, so the bundle goes to `bin/` and those files go beside it.
 */
export async function buildServices(outDir: string = DIST_DIR): Promise<void> {
  rmSync(outDir, { recursive: true, force: true });
  await Promise.all(
    SERVICES.map(async (service) => {
      const folder = join(outDir, service);
      await build({
        entryPoints: {
          server: source(`${service}/src/server.ts`),
          'health-check': source('service-images/src/health-check.ts'),
          'make-certificate': source('service-images/src/make-certificate-command.ts'),
        },
        outdir: join(folder, 'bin'),
        outExtension: { '.js': '.mjs' },
        bundle: true,
        platform: 'node',
        target: 'node22',
        format: 'esm',
        banner: { js: REQUIRE_BANNER },
        // The map names each source file and line, and holds no source text.
        sourcemap: true,
        sourcesContent: false,
        logLevel: 'warning',
      });
      for (const tool of ['health-check', 'make-certificate']) rmSync(join(folder, 'bin', `${tool}.mjs.map`));
      // The image takes its task volume folder from here, because its base has no command to make one.
      mkdirSync(join(folder, 'task'));
      for (const file of ['openapi.yaml', 'public']) {
        const from = source(`${service}/${file}`);
        if (existsSync(from)) cpSync(from, join(folder, file), { recursive: true });
      }
      cpSync(source('api-events/schemas'), join(folder, 'schemas'), { recursive: true });
    }),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await buildServices();
  console.log(`Built ${SERVICES.length} services into ${DIST_DIR}`);
}
