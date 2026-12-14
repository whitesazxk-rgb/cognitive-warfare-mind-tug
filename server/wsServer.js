'use strict';

const crypto = require('crypto');
const { EventEmitter } = require('events');

const WS_MAGIC_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_MESSAGE_BYTES = 256 * 1024; // 單則訊息上限 256KB

function encodeFrame(opcode, payloadBuffer) {
  const payload = Buffer.isBuffer(payloadBuffer)
    ? payloadBuffer
    : Buffer.from(String(payloadBuffer || ''), 'utf8');
  const len = payload.length;

  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len <= 0xffff) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  return Buffer.concat([header, payload]);
}

class WsConnection extends EventEmitter {
  constructor(socket) {
    super();
    this.socket = socket;
    this.isAlive = true;
    this.closed = false;
    this.buffer = Buffer.alloc(0);
    this.fragOpcode = null;
    this.fragChunks = [];
    this.fragBytes = 0;

    socket.on('data', (chunk) => this._onData(chunk));
    socket.on('error', (err) => {
      if (!this.closed) {
        this.emit('error', err);
        this._cleanup(1006, 'Socket error');
      }
    });
    socket.on('close', () => {
      this._cleanup(1006, 'Connection closed');
    });
    socket.on('end', () => {
      this._cleanup(1000, 'End');
    });
  }

  send(text) {
    if (this.closed || this.socket.destroyed) return false;
    try {
      const frame = encodeFrame(0x1, Buffer.from(String(text), 'utf8'));
      this.socket.write(frame);
      return true;
    } catch (_) {
      return false;
    }
  }

  sendJson(obj) {
    return this.send(JSON.stringify(obj));
  }

  ping() {
    if (this.closed || this.socket.destroyed) return false;
    try {
      this.socket.write(encodeFrame(0x9, Buffer.alloc(0)));
      return true;
    } catch (_) {
      return false;
    }
  }

  close(code = 1000, reason = '') {
    if (this.closed) return;
    const reasonBuf = Buffer.from(String(reason).slice(0, 100), 'utf8');
    const payload = Buffer.allocUnsafe(2 + reasonBuf.length);
    payload.writeUInt16BE(code, 0);
    reasonBuf.copy(payload, 2);
    try {
      if (!this.socket.destroyed) {
        this.socket.write(encodeFrame(0x8, payload));
        this.socket.end();
      }
    } catch (_) {
      // 忽略關閉時的寫入錯誤
    }
    this._cleanup(code, reason);
  }

  _cleanup(code, reason) {
    if (this.closed) return;
    this.closed = true;
    this.buffer = Buffer.alloc(0);
    this.fragChunks = [];
    if (!this.socket.destroyed) {
      try {
        this.socket.destroy();
      } catch (_) {}
    }
    this.emit('close', code, reason);
  }

  _onData(chunk) {
    if (this.closed) return;
    this.buffer = this.buffer.length === 0 ? chunk : Buffer.concat([this.buffer, chunk]);
    if (this.buffer.length > MAX_MESSAGE_BYTES * 2) {
      this.close(1009, 'Buffer overflow');
      return;
    }
    this._processBuffer();
  }

  _processBuffer() {
    while (!this.closed && this.buffer.length >= 2) {
      const firstByte = this.buffer[0];
      const secondByte = this.buffer[1];
      const fin = (firstByte & 0x80) !== 0;
      const rsv = firstByte & 0x70;
      const opcode = firstByte & 0x0f;
      const masked = (secondByte & 0x80) !== 0;
      let payloadLen = secondByte & 0x7f;
      let offset = 2;

      if (rsv !== 0) {
        this.close(1002, 'Unsupported RSV bit');
        return;
      }

      if (payloadLen === 126) {
        if (this.buffer.length < 4) return;
        payloadLen = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this.buffer.length < 10) return;
        const bigLen = this.buffer.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_MESSAGE_BYTES)) {
          this.close(1009, 'Payload too large');
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      if (payloadLen > MAX_MESSAGE_BYTES) {
        this.close(1009, 'Payload too large');
        return;
      }

      // RFC 6455: Client -> Server 必須帶 Mask
      if (!masked) {
        this.close(1002, 'Unmasked client frame');
        return;
      }

      const totalLen = offset + 4 + payloadLen;
      if (this.buffer.length < totalLen) return;

      const maskKey = this.buffer.subarray(offset, offset + 4);
      const maskedPayload = this.buffer.subarray(offset + 4, totalLen);
      const payload = Buffer.allocUnsafe(payloadLen);
      for (let i = 0; i < payloadLen; i++) {
        payload[i] = maskedPayload[i] ^ maskKey[i & 3];
      }

      this.buffer = this.buffer.subarray(totalLen);

      // 控制幀 (0x8 ~ 0xA)
      if (opcode === 0x8) {
        const closeCode = payload.length >= 2 ? payload.readUInt16BE(0) : 1000;
        const closeReason = payload.length > 2 ? payload.subarray(2).toString('utf8') : '';
        try {
          if (!this.socket.destroyed) {
            const ack = payload.length >= 2 ? payload.subarray(0, 2) : Buffer.alloc(0);
            this.socket.write(encodeFrame(0x8, ack));
            this.socket.end();
          }
        } catch (_) {}
        this._cleanup(closeCode, closeReason);
        return;
      }

      if (opcode === 0x9) {
        // Ping -> 自動回覆 Pong
        this.isAlive = true;
        try {
          if (!this.socket.destroyed) {
            this.socket.write(encodeFrame(0xA, payload));
          }
        } catch (_) {}
        continue;
      }

      if (opcode === 0xA) {
        this.isAlive = true;
        continue;
      }

      // 資料幀 (0x1 text, 0x2 binary, 0x0 continuation)
      if (opcode === 0x1 || opcode === 0x2) {
        if (this.fragOpcode !== null) {
          this.close(1002, 'Interleaved data frame');
          return;
        }
        if (fin) {
          const out = opcode === 0x1 ? payload.toString('utf8') : payload;
          this.emit('message', out);
        } else {
          this.fragOpcode = opcode;
          this.fragChunks = [payload];
          this.fragBytes = payload.length;
        }
      } else if (opcode === 0x0) {
        if (this.fragOpcode === null) {
          this.close(1002, 'Unexpected continuation frame');
          return;
        }
        this.fragBytes += payload.length;
        if (this.fragBytes > MAX_MESSAGE_BYTES) {
          this.close(1009, 'Fragmented message too large');
          return;
        }
        this.fragChunks.push(payload);
        if (fin) {
          const combined = Buffer.concat(this.fragChunks);
          const msgOpcode = this.fragOpcode;
          this.fragOpcode = null;
          this.fragChunks = [];
          this.fragBytes = 0;
          const out = msgOpcode === 0x1 ? combined.toString('utf8') : combined;
          this.emit('message', out);
        }
      } else {
        this.close(1003, 'Unsupported opcode');
        return;
      }
    }
  }
}

function createWebSocketServer() {
  const connections = new Set();

  const heartbeat = setInterval(() => {
    for (const ws of connections) {
      if (!ws.isAlive) {
        ws.close(1001, 'Ping timeout');
        connections.delete(ws);
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 25000);
  if (typeof heartbeat.unref === 'function') {
    heartbeat.unref();
  }

  function handleUpgrade(req, socket, head) {
    const upgradeHeader = (req.headers.upgrade || '').toLowerCase();
    const wsKey = req.headers['sec-websocket-key'];
    if (upgradeHeader !== 'websocket' || !wsKey) {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return null;
    }

    const acceptKey = crypto
      .createHash('sha1')
      .update(String(wsKey).trim() + WS_MAGIC_GUID)
      .digest('base64');

    const responseHeaders = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${acceptKey}`,
      '\r\n'
    ].join('\r\n');

    socket.setNoDelay(true);
    socket.write(responseHeaders);

    const ws = new WsConnection(socket);
    connections.add(ws);
    ws.on('close', () => {
      connections.delete(ws);
    });

    if (head && head.length > 0) {
      ws._onData(head);
    }

    return ws;
  }

  function closeAll() {
    clearInterval(heartbeat);
    for (const ws of Array.from(connections)) {
      ws.close(1001, 'Server shutting down');
    }
    connections.clear();
  }

  return {
    handleUpgrade,
    closeAll,
    getConnectionCount: () => connections.size
  };
}

module.exports = { createWebSocketServer, WsConnection, encodeFrame };
