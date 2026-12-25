import { createServer } from 'vite';

/** Vitest global setup: serve the game for the whole e2e run. */
export default async function setup(project) {
  if (process.env.MERSIN_URL) {
    project.provide('baseUrl', new URL('/', process.env.MERSIN_URL).href);
    return undefined;
  }
  const server = await createServer({
    logLevel: 'error',
    cacheDir: 'node_modules/.vite-e2e',
    server: { port: 5273, hmr: false, watch: null },
  });
  await server.listen();
  project.provide('baseUrl', server.resolvedUrls.local[0]);
  return () => server.close();
}
