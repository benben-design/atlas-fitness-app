const { spawnSync } = require('child_process');

// Ports to clear. Callers may pass a subset on argv so a single-service dev
// script only kills its own port — `npm run dev:server` must not take down a
// client dev server the user is running in another terminal.
const DEFAULT_PORTS = [3001, 5173];

function killPort(port) {
  const result = spawnSync('netstat', ['-ano'], { encoding: 'utf8', shell: true });
  if (!result.stdout) return;

  const pids = new Set();
  for (const line of result.stdout.split('\n')) {
    if (!line.includes(`:${port}`) || !line.includes('LISTENING')) continue;
    const pid = line.trim().split(/\s+/).pop();
    if (pid && pid !== '0') pids.add(pid);
  }

  for (const pid of pids) {
    // /T kills the process tree so child processes don't linger
    spawnSync('taskkill', ['/PID', pid, '/T', '/F'], { shell: true });
  }
}

const requested = process.argv
  .slice(2)
  .map(arg => parseInt(arg, 10))
  .filter(port => Number.isInteger(port) && port > 0 && port < 65536);

for (const port of (requested.length ? requested : DEFAULT_PORTS)) {
  killPort(port);
}
