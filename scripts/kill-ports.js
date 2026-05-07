const { spawnSync } = require('child_process');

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

killPort(3001);
killPort(5173);
