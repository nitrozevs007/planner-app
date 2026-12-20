import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const folder = new URL('../.build/preview/', import.meta.url);
const client = fileURLToPath(new URL('cloudflared', folder));
const stopFile = new URL('stop', folder);
const linkFile = new URL('current-link.txt', folder);

export function share(server) {
  if (!existsSync(client)) {
    console.error('Cloudflared is missing. See Web/README.md.');
    server.close();
    process.exitCode = 1;
    return;
  }
  rmSync(stopFile, {force:true});
  rmSync(linkFile, {force:true});
  const origin = 'http://127.0.0.1:' + server.address().port;
  const tunnel = spawn(client, ['tunnel', '--no-autoupdate', '--protocol', 'http2', '--url', origin],
    { stdio:['ignore','pipe','pipe'] });
  let link;
  let stopping = false;
  console.log('Starting My Planner. Anyone with the new link can open the demo.');
  console.log('Keep your Mac awake and online. Press Control+C or open Stop Sharing.command to stop.');
  for (const stream of [tunnel.stdout, tunnel.stderr]) {
    createInterface({input:stream}).on('line', line => {
      const match = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i);
      if (match && !link) {
        link = match[0];
        writeFileSync(linkFile, link + '\n', {mode:0o600});
        console.log('\nMy Planner link  ' + link + '\n');
      } else if (line.includes('Registered tunnel connection')) {
        console.log('Connected.');
      } else if (line.includes(' ERR ') && !stopping) console.error(line);
    });
  }
  function stop() {
    if (stopping) return;
    stopping = true;
    server.close();
    server.closeAllConnections();
    tunnel.kill('SIGTERM');
    setTimeout(() => tunnel.kill('SIGKILL'), 5000).unref();
  }
  const watcher = setInterval(() => { if (existsSync(stopFile)) stop(); }, 500);
  for (const signal of ['SIGINT','SIGTERM','SIGHUP']) process.once(signal, stop);
  tunnel.on('error', error => console.error(error.message));
  tunnel.on('close', code => {
    clearInterval(watcher);
    if (!stopping) server.close();
    rmSync(linkFile, {force:true});
    if (!stopping && code !== 0) process.exitCode = 1;
    console.log('Sharing stopped.');
  });
}
