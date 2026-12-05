#!/usr/bin/env node
/**
 * scripts/open_browser_when_ready.js
 * 
 * High-reliability browser watcher for Vyavastha Enterprise ERP.
 * Monitors target port via TCP socket connection and opens default system browser
 * ONLY after the server has bound the port and is actively accepting connections.
 * 
 * Completely eliminates ERR_CONNECTION_REFUSED race conditions without
 * triggering heavy premature SSR compilation loops.
 * 
 * Zero external dependencies (Node.js standard library only).
 */

const net = require('net');
const { exec } = require('child_process');

const rawTarget = process.argv[2] || 'http://localhost:20202';
let targetUrl;
try {
  targetUrl = new URL(rawTarget);
} catch {
  targetUrl = new URL('http://localhost:20202');
}

const port = parseInt(targetUrl.port, 10) || 20202;
let isOpened = false;
let attempts = 0;
const maxAttempts = 180; // 90 seconds maximum timeout (probe every 500ms)

function openBrowser(url) {
  if (isOpened) return;
  isOpened = true;

  const platform = process.platform;
  let cmd = '';
  if (platform === 'win32') {
    cmd = `start "" "${url}"`;
  } else if (platform === 'darwin') {
    cmd = `open "${url}"`;
  } else {
    cmd = `xdg-open "${url}"`;
  }

  const fallbackTimer = setTimeout(() => {
    process.exit(0);
  }, 2000);

  exec(cmd, (err) => {
    clearTimeout(fallbackTimer);
    if (err) {
      console.log(`[Auto-Browser] Note: unable to launch browser automatically (${err.message}).`);
      console.log(`[Auto-Browser] Please navigate manually to: ${url}`);
    } else {
      console.log(`[Auto-Browser] Application ready! Opened ${url} in default browser.`);
    }
    process.exit(0);
  });
}

function probe() {
  if (isOpened) return;
  attempts++;

  // 1. Try 127.0.0.1 loopback
  const socket = net.connect({ port: port, host: '127.0.0.1' }, () => {
    socket.destroy();
    console.log(`[Auto-Browser] Port ${port} is ready! Launching browser...`);
    setTimeout(() => {
      openBrowser(targetUrl.toString());
    }, 1200);
  });

  socket.on('error', () => {
    socket.destroy();
    // 2. Try IPv6 localhost if IPv4 connection failed
    const socket6 = net.connect({ port: port, host: '::1' }, () => {
      socket6.destroy();
      console.log(`[Auto-Browser] Port ${port} is ready (IPv6)! Launching browser...`);
      setTimeout(() => {
        openBrowser(targetUrl.toString());
      }, 800);
    });

    socket6.on('error', () => {
      socket6.destroy();
      if (attempts >= maxAttempts) {
        console.log(`[Auto-Browser] Port ${port} not ready after 90s. Aborting.`);
        process.exit(1);
      }
      setTimeout(probe, 500);
    });

    socket6.setTimeout(600, () => socket6.destroy());
  });

  socket.setTimeout(600, () => socket.destroy());
}

console.log(`[Auto-Browser] Monitoring ${targetUrl.toString()} (Port ${port})...`);
probe();
