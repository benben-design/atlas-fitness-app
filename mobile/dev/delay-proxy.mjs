// Dev-only test proxy for phone rounds (step 04, J 53a / 53b). Not imported by the app.
// Listens on 127.0.0.1:3002, holds every connection for 2 s, then forwards it to the local
// API on 3001 - or, while the flag file given as the first argument exists, drops it, like
// a server that is down (the real server keeps running).
//
//   node mobile/dev/delay-proxy.mjs <flag-file>
//   adb reverse tcp:3001 tcp:3002     # the phone's API port now goes through the proxy
//   touch <flag-file> / rm <flag-file> # switch between "slow" and "slow, then down"
//   adb reverse tcp:3001 tcp:3001     # back to the real server when done
import net from 'node:net';
import fs from 'node:fs';
const FLAG = process.argv[2];
net.createServer(client => {
  client.pause();
  setTimeout(() => {
    if (fs.existsSync(FLAG)) { client.destroy(); return; }
    const up = net.connect(3001, '127.0.0.1', () => { client.pipe(up); up.pipe(client); client.resume(); });
    up.on('error', () => client.destroy()); client.on('error', () => up.destroy());
  }, 2000);
}).listen(3002, '127.0.0.1', () => console.log('delay proxy on 3002'));
