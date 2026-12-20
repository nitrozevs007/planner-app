import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('./', import.meta.url);
const types = new Map([
  ['index.html', 'text/html; charset=utf-8'], ['styles.css', 'text/css; charset=utf-8'],
  ['motion.js', 'text/javascript; charset=utf-8'], ['interaction.css', 'text/css; charset=utf-8'],
  ['app.js', 'text/javascript; charset=utf-8'], ['view.js', 'text/javascript; charset=utf-8'],
  ['model.js', 'text/javascript; charset=utf-8'], ['sw.js', 'text/javascript; charset=utf-8'],
  ['manifest.webmanifest', 'application/manifest+json'],
  ['assets/icon-192.png', 'image/png'], ['assets/icon-512.png', 'image/png'],
]);
const sharing = process.argv.includes('--share');
const port = sharing ? 0 : Number(process.env.PLANNER_WEB_PORT ?? 4173);

// Public previews are frozen at launch. Never expose the project directory.
const snapshot = new Map();
if (sharing) {
  for (const path of types.keys()) snapshot.set(path, await readFile(new URL(path, root)));
}

const server = createServer(async (request, response) => {
  const path = request.url.split('?', 1)[0].slice(1) || 'index.html';
  if (!['GET', 'HEAD'].includes(request.method) || !types.has(path)) {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const contents = snapshot.get(path) ?? await readFile(new URL(path, root));
    response.writeHead(200, {
      'Content-Type': types.get(path), 'Content-Length': contents.length,
      'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
    }).end(request.method === 'HEAD' ? undefined : contents);
  } catch {
    response.writeHead(404).end('Not found');
  }
});
server.listen(port, '127.0.0.1', async () => {
  if (!sharing) return console.log('My Planner is running at http://localhost:' + server.address().port + '/');
  const { share } = await import('./share.mjs');
  share(server);
});
