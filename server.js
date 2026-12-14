'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { createWebSocketServer } = require('./server/wsServer');
const { createRoomManager } = require('./server/roomManager');

const ROOT_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const list = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const isV4 = net.family === 'IPv4' || net.family === 4;
      if (isV4 && !net.internal) {
        list.push(net.address);
      }
    }
  }
  return list;
}

function createAppServer() {
  const wsServer = createWebSocketServer();
  const roomManager = createRoomManager();

  const server = http.createServer((req, res) => {
    let urlObj;
    try {
      urlObj = new URL(req.url || '/', 'http://localhost');
    } catch (_) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    const pathname = urlObj.pathname;

    if (pathname === '/api/health') {
      const body = JSON.stringify(
        Object.assign({ ok: true, uptimeSec: Math.round(process.uptime()) }, roomManager.getStats())
      );
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store'
      });
      res.end(body);
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    let decodedPath;
    try {
      decodedPath = decodeURIComponent(pathname);
    } catch (_) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
    if (relPath.startsWith('server/') || relPath === 'server.js') {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    const targetPath = path.resolve(ROOT_DIR, relPath);
    if (targetPath !== ROOT_DIR && !targetPath.startsWith(ROOT_DIR + path.sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    fs.stat(targetPath, (statErr, stats) => {
      if (statErr || !stats.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      const ext = path.extname(targetPath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const cacheHeader = ext === '.html' || ext === '.js' || ext === '.css'
        ? 'no-cache'
        : 'public, max-age=3600';

      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': cacheHeader
      });

      if (req.method === 'HEAD') {
        res.end();
        return;
      }

      const stream = fs.createReadStream(targetPath);
      stream.on('error', () => {
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        }
        res.end('Internal Server Error');
      });
      stream.pipe(res);
    });
  });

  server.on('upgrade', (req, socket, head) => {
    let pathname = '';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch (_) {
      socket.destroy();
      return;
    }

    if (pathname !== '/ws') {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const ws = wsServer.handleUpgrade(req, socket, head);
    if (ws) {
      roomManager.handleConnection(ws);
    }
  });

  function close() {
    return new Promise((resolve) => {
      wsServer.closeAll();
      roomManager.dispose();
      server.close(() => resolve());
    });
  }

  return { server, wsServer, roomManager, close };
}

function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  const app = createAppServer();

  app.server.listen(port, host, () => {
    const lanIps = getLanAddresses();
    console.log('==============================================================');
    console.log('  《心智拉鋸：202X 台灣縣市選民光譜戰》連線對戰伺服器已啟動！');
    console.log('==============================================================');
    console.log(`  本機遊玩網址： http://localhost:${port}`);
    if (lanIps.length > 0) {
      lanIps.forEach((ip) => {
        console.log(`  同網域區網網址： http://${ip}:${port}`);
      });
    }
    console.log(`  健康檢查端點： http://localhost:${port}/api/health`);
    console.log('');
    console.log('  [好友跨網連線] 可搭配 cloudflared 臨時隧道或免費部署至 Render，');
    console.log('  詳情請參閱同資料夾內的 ONLINE_GUIDE.md。');
    console.log('==============================================================');
  });

  return app;
}

if (require.main === module) {
  startServer();
}

module.exports = { createAppServer, startServer };
