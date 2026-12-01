/**
 * Live connection to the EasyGraphx app: a minimal WebSocket server (RFC 6455, text frames only)
 * on 127.0.0.1. The app connects to it when "Live connection" is switched on in its MCP panel;
 * the MCP server then reads and changes the open project through it.
 */
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import type { Duplex } from 'node:stream';

export const BRIDGE_PATH = '/easygraphx';
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_MESSAGE = 64 * 1024 * 1024;

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: NodeJS.Timeout };

/** Origins of pages that may connect: the app served from this machine, the desktop build, plus configured ones. */
export function originAllowed(origin: string | undefined, extra: string[]): boolean {
  if (origin === undefined) return true; // not a browser
  if (extra.includes(origin) || extra.includes('*')) return true;
  if (origin === 'file://' || origin === 'null') return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);
}

class Socket {
  private buffer = Buffer.alloc(0);
  private fragments: Buffer[] = [];
  closed = false;
  private readonly sock: Duplex;
  private readonly onText: (text: string) => void;
  private readonly onClose: () => void;
  constructor(sock: Duplex, onText: (text: string) => void, onClose: () => void) {
    this.sock = sock;
    this.onText = onText;
    this.onClose = onClose;
    sock.on('data', d => this.receive(d));
    sock.on('close', () => this.finish());
    sock.on('error', () => this.finish());
  }

  private finish() {
    if (this.closed) return;
    this.closed = true;
    this.onClose();
  }

  private receive(chunk: Buffer) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    for (;;) {
      if (this.buffer.length < 2) return;
      const b0 = this.buffer[0], b1 = this.buffer[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (this.buffer.length < 4) return;
        len = this.buffer.readUInt16BE(2); offset = 4;
      } else if (len === 127) {
        if (this.buffer.length < 10) return;
        const big = this.buffer.readBigUInt64BE(2);
        if (big > BigInt(MAX_MESSAGE)) return this.close(1009);
        len = Number(big); offset = 10;
      }
      // Browsers always mask their frames (RFC 6455 §5.1).
      if (!masked) return this.close(1002);
      if (len > MAX_MESSAGE) return this.close(1009);
      if (this.buffer.length < offset + 4 + len) return;
      const mask = this.buffer.subarray(offset, offset + 4);
      const payload = Buffer.from(this.buffer.subarray(offset + 4, offset + 4 + len));
      for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      this.buffer = this.buffer.subarray(offset + 4 + len);

      if (opcode === 0x8) return this.close(1000);
      if (opcode === 0x9) { this.frame(0xa, payload); continue; }
      if (opcode === 0xa) continue;
      if (opcode === 0x1 || opcode === 0x0) {
        this.fragments.push(payload);
        if (this.fragments.reduce((s, f) => s + f.length, 0) > MAX_MESSAGE) return this.close(1009);
        if (fin) {
          const text = Buffer.concat(this.fragments).toString('utf8');
          this.fragments = [];
          this.onText(text);
        }
        continue;
      }
      return this.close(1003); // binary or unknown
    }
  }

  private frame(opcode: number, payload: Buffer) {
    if (this.closed) return;
    const len = payload.length;
    const head = len < 126 ? Buffer.from([0x80 | opcode, len])
      : len < 65536 ? Buffer.from([0x80 | opcode, 126, len >> 8, len & 0xff])
        : (() => { const h = Buffer.alloc(10); h[0] = 0x80 | opcode; h[1] = 127; h.writeBigUInt64BE(BigInt(len), 2); return h; })();
    this.sock.write(Buffer.concat([head, payload]));
  }

  send(text: string) { this.frame(0x1, Buffer.from(text, 'utf8')); }

  close(code = 1000) {
    if (this.closed) return;
    const p = Buffer.alloc(2);
    p.writeUInt16BE(code);
    this.frame(0x8, p);
    this.sock.end();
    this.finish();
  }
}

export class AppBridge {
  private server?: Server;
  private socket?: Socket;
  private pending = new Map<string, Pending>();
  /** Name/version the app announced. */
  app?: string;

  private readonly log: (msg: string) => void;
  private readonly origins: string[];
  constructor(log: (msg: string) => void, origins: string[] = []) {
    this.log = log;
    this.origins = origins;
  }

  get connected(): boolean { return !!this.socket && !this.socket.closed && !!this.app; }

  /** Listens on 127.0.0.1:port. Resolves false (and stays in file mode) if the port is taken. */
  start(port: number): Promise<boolean> {
    return new Promise(resolve => {
      const server = createServer((req, res) => {
        // Plain HTTP: a status page, no project data.
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        res.end(JSON.stringify({ server: 'easygraphx-mcp', app: this.connected ? this.app : null }));
        void req;
      });
      server.on('upgrade', (req, sock) => this.upgrade(req, sock));
      server.once('error', (err: NodeJS.ErrnoException) => {
        this.log(err.code === 'EADDRINUSE'
          ? `Port ${port} is in use (another EasyGraphx MCP server?). Live connection disabled; use --port to choose another.`
          : `Live connection disabled: ${err.message}`);
        resolve(false);
      });
      server.listen(port, '127.0.0.1', () => {
        this.server = server;
        this.log(`Waiting for the EasyGraphx app on ws://127.0.0.1:${port}${BRIDGE_PATH}`);
        resolve(true);
      });
    });
  }

  private upgrade(req: IncomingMessage, sock: Duplex) {
    const reject = (status: string) => { sock.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`); };
    const key = req.headers['sec-websocket-key'];
    if ((req.url ?? '').split('?')[0] !== BRIDGE_PATH || typeof key !== 'string' || req.headers.upgrade?.toLowerCase() !== 'websocket') return reject('400 Bad Request');
    // Any web page could try to connect to localhost: only the app's own origins may.
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    if (!originAllowed(origin, this.origins)) {
      this.log(`Refused a connection from ${origin} (start with --allow-origin ${origin} to permit it).`);
      return reject('403 Forbidden');
    }
    const accept = createHash('sha1').update(key + GUID).digest('base64');
    sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    // One app at a time: the newest connection wins.
    if (this.socket && !this.socket.closed) { this.socket.close(4000); }
    const s: Socket = new Socket(sock, text => this.message(s, text), () => {
      if (this.socket !== s) return;
      this.socket = undefined;
      if (this.app) this.log('The EasyGraphx app disconnected.');
      this.app = undefined;
      for (const [id, p] of this.pending) { clearTimeout(p.timer); p.reject(new Error('The EasyGraphx app disconnected.')); this.pending.delete(id); }
    });
    this.socket = s;
  }

  private message(s: Socket, text: string) {
    let msg: Record<string, unknown>;
    try { msg = JSON.parse(text); } catch { return; }
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'hello' && msg.app === 'easygraphx') {
      this.app = `EasyGraphx ${typeof msg.version === 'number' ? `(protocol ${msg.version})` : ''}`.trim();
      s.send(JSON.stringify({ type: 'welcome', server: 'easygraphx-mcp' }));
      this.log('The EasyGraphx app connected.');
      return;
    }
    if (msg.type === 'response' && typeof msg.id === 'string' && s === this.socket) {
      const p = this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      clearTimeout(p.timer);
      if (typeof msg.error === 'string') p.reject(new Error(msg.error));
      else p.resolve(msg.result);
    }
  }

  /** Sends a request to the app and waits for its answer. */
  request(method: string, params: unknown = {}, timeoutMs = 15_000): Promise<unknown> {
    const s = this.socket;
    if (!s || !this.connected) return Promise.reject(new Error('The EasyGraphx app is not connected.'));
    const id = randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('The EasyGraphx app did not answer in time.')); }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      s.send(JSON.stringify({ type: 'request', id, method, params }));
    });
  }

  stop() {
    this.socket?.close(1001);
    this.server?.close();
  }
}
