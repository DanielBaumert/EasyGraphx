/**
 * Co-working over WebRTC data channels (no camera, no microphone). STUN servers of Google find the public
 * address of each side; there is no signaling server: the two sides exchange one code each (invite and answer),
 * e.g. through a chat. The host connects to every guest and forwards their messages to the others (star).
 */

import { deflate, fromB64, inflate, toB64 } from './Compress';

export const STUN_SERVERS: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

/** Optional TURN server (relays the traffic when the networks allow no direct connection). */
export type TurnConfig = { url: string; username: string; credential: string };
const TURN_KEY = 'easygraphx.turn';

export function loadTurn(): TurnConfig | undefined {
  try {
    const t = JSON.parse(localStorage.getItem(TURN_KEY) ?? 'null');
    return t && typeof t.url === 'string' && /^turns?:/.test(t.url) ? { url: t.url, username: String(t.username ?? ''), credential: String(t.credential ?? '') } : undefined;
  } catch { return undefined; }
}

/** Saves (or with an empty URL removes) the TURN server; returns an error text for an invalid URL. */
export function saveTurn(t: TurnConfig): string | undefined {
  const url = t.url.trim();
  if (!url) { localStorage.removeItem(TURN_KEY); return undefined; }
  if (!/^turns?:[^\s]+$/.test(url)) return 'The URL must start with turn: or turns:, e.g. turn:turn.example.org:3478';
  localStorage.setItem(TURN_KEY, JSON.stringify({ url, username: t.username.trim(), credential: t.credential }));
  return undefined;
}

export function iceServers(): RTCIceServer[] {
  const turn = loadTurn();
  return turn ? [...STUN_SERVERS, { urls: turn.url, username: turn.username || undefined, credential: turn.credential || undefined }] : STUN_SERVERS;
}

export type Participant = { id: string; name: string; color: string };

export type CollabMessage =
  | { t: 'hello'; who: Participant }
  | { t: 'peers'; list: Participant[] }
  | { t: 'snapshot'; project: unknown }
  | { t: 'patch'; from: string; patch: unknown }
  | { t: 'cursor'; from: string; page: string; x: number; y: number }
  /** What a participant sees: diagram, centre of the view (diagram coordinates) and zoom. */
  | { t: 'view'; from: string; page: string; x: number; y: number; zoom: number }
  /** A participant starts / stops presenting: the others follow their view. */
  | { t: 'present'; from: string; on: boolean }
  | { t: 'bye'; from: string };

export type CollabRole = 'host' | 'guest';

export const COLLAB_COLORS = ['#e5484d', '#f76b15', '#ffc53d', '#46a758', '#12a594', '#0090ff', '#8e4ec6', '#d6409f'];

const CODE_PREFIX = 'EGX1.';
const CHUNK = 15_000;
const MAX_MESSAGE = 32 * 1024 * 1024;

// ---------------------------------------------------------------------------- connection codes

type CodePayload = { kind: 'invite' | 'answer'; invite: string; sdp: string };

async function encodeCode(p: CodePayload): Promise<string> {
  return CODE_PREFIX + toB64(await deflate(JSON.stringify(p)));
}

async function decodeCode(code: string, kind: CodePayload['kind']): Promise<CodePayload> {
  const s = code.trim().replace(/\s+/g, '');
  if (!s.startsWith(CODE_PREFIX)) throw new Error('This is not an EasyGraphx connection code.');
  let p: CodePayload;
  try { p = JSON.parse(await inflate(fromB64(s.slice(CODE_PREFIX.length)))); } catch { throw new Error('The code is damaged – copy it again completely.'); }
  if (p?.kind !== kind || typeof p.sdp !== 'string' || typeof p.invite !== 'string') {
    throw new Error(kind === 'invite' ? 'This is an answer code; paste the invite code of the host here.' : 'This is an invite code; paste the answer code of your guest here.');
  }
  return p;
}

/** Waits until the ICE candidates are gathered (STUN), so that one code contains everything. */
function gathered(pc: RTCPeerConnection, ms = 4000): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise(resolve => {
    const done = () => { pc.removeEventListener('icegatheringstatechange', check); clearTimeout(t); resolve(); };
    const check = () => { if (pc.iceGatheringState === 'complete') done(); };
    const t = setTimeout(done, ms);
    pc.addEventListener('icegatheringstatechange', check);
  });
}

// ---------------------------------------------------------------------------- session

type Link = { pc: RTCPeerConnection; dc?: RTCDataChannel; who?: Participant; invite: string };

export type CollabEvents = {
  onMessage: (msg: CollabMessage, from: Link['who']) => void;
  /** A guest's channel opened (host) / the channel to the host opened (guest). */
  onOpen: (linkId: string) => void;
  onChange: () => void;
  onError: (message: string) => void;
};

const rid = () => Math.random().toString(36).slice(2, 10);

export class CollabSession {
  readonly role: CollabRole;
  readonly self: Participant;
  private readonly links = new Map<string, Link>();
  private readonly ev: CollabEvents;
  private readonly chunks = new Map<string, string[]>();
  closed = false;

  constructor(role: CollabRole, self: Participant, ev: CollabEvents) {
    this.role = role;
    this.self = self;
    this.ev = ev;
  }

  /** Open connections and the participants behind them. */
  get connected(): { linkId: string; who?: Participant }[] {
    return [...this.links.entries()].filter(([, l]) => l.dc?.readyState === 'open').map(([linkId, l]) => ({ linkId, who: l.who }));
  }

  /** Invites created by the host that are not connected yet. */
  get pending(): string[] {
    return [...this.links.entries()].filter(([, l]) => l.dc?.readyState !== 'open').map(([id]) => id);
  }

  private newPeer(invite: string): Link {
    const pc = new RTCPeerConnection({ iceServers: iceServers() });
    const link: Link = { pc, invite };
    pc.addEventListener('connectionstatechange', () => {
      if (pc.connectionState === 'failed') {
        this.ev.onError(loadTurn()
          ? 'The connection failed, also through the TURN server. Check its address and login (Network settings).'
          : 'The connection failed. Very strict networks (some company or mobile networks) block direct connections – a TURN server helps (Network settings).');
        this.drop(invite);
      } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'closed') {
        this.drop(invite);
      }
      this.ev.onChange();
    });
    this.links.set(invite, link);
    return link;
  }

  private wire(linkId: string, dc: RTCDataChannel) {
    const link = this.links.get(linkId);
    if (!link) return;
    link.dc = dc;
    dc.addEventListener('open', () => {
      this.sendTo(linkId, { t: 'hello', who: this.self });
      this.ev.onOpen(linkId);
      this.ev.onChange();
    });
    dc.addEventListener('close', () => { this.drop(linkId); this.ev.onChange(); });
    dc.addEventListener('message', e => this.receive(linkId, e.data));
  }

  private receive(linkId: string, data: unknown) {
    if (typeof data !== 'string' || data.length > CHUNK * 3) return;
    let msg: Record<string, unknown>;
    try { msg = JSON.parse(data); } catch { return; }
    if (msg.t === 'chunk') {
      const id = String(msg.id), i = Number(msg.i), n = Number(msg.n);
      if (!Number.isInteger(i) || !Number.isInteger(n) || n < 1 || n > MAX_MESSAGE / CHUNK || i < 0 || i >= n) return;
      const parts = this.chunks.get(id) ?? new Array<string>(n);
      parts[i] = String(msg.d);
      this.chunks.set(id, parts);
      if (parts.filter(x => x !== undefined).length < n) return;
      this.chunks.delete(id);
      try { msg = JSON.parse(parts.join('')); } catch { return; }
    }
    const link = this.links.get(linkId);
    if (!link) return;
    if (msg.t === 'hello' && msg.who && typeof msg.who === 'object') {
      const w = msg.who as Record<string, unknown>;
      link.who = { id: String(w.id).slice(0, 40), name: String(w.name ?? 'Guest').slice(0, 40), color: COLLAB_COLORS.includes(String(w.color)) ? String(w.color) : COLLAB_COLORS[0] };
      this.ev.onChange();
    }
    // The host forwards what one guest says to all other guests (sender ids are fixed to the link).
    if (this.role === 'host' && (msg.t === 'patch' || msg.t === 'cursor' || msg.t === 'bye' || msg.t === 'view' || msg.t === 'present')) {
      msg.from = link.who?.id ?? linkId;
      this.broadcast(msg as CollabMessage, linkId);
    }
    this.ev.onMessage(msg as CollabMessage, link.who);
  }

  private raw(dc: RTCDataChannel, text: string) {
    if (text.length <= CHUNK) { dc.send(text); return; }
    const id = rid();
    const n = Math.ceil(text.length / CHUNK);
    for (let i = 0; i < n; i++) dc.send(JSON.stringify({ t: 'chunk', id, i, n, d: text.slice(i * CHUNK, (i + 1) * CHUNK) }));
  }

  sendTo(linkId: string, msg: CollabMessage) {
    const dc = this.links.get(linkId)?.dc;
    if (dc?.readyState === 'open') this.raw(dc, JSON.stringify(msg));
  }

  /** To everybody (host) / to the host (guest). */
  broadcast(msg: CollabMessage, except?: string) {
    const text = JSON.stringify(msg);
    for (const [id, l] of this.links) if (id !== except && l.dc?.readyState === 'open') this.raw(l.dc, text);
  }

  private drop(linkId: string) {
    const l = this.links.get(linkId);
    if (!l) return;
    this.links.delete(linkId);
    try { l.dc?.close(); l.pc.close(); } catch { /* already closed */ }
    if (this.role === 'host' && l.who) this.broadcast({ t: 'bye', from: l.who.id });
    if (l.who) this.ev.onMessage({ t: 'bye', from: l.who.id }, l.who);
  }

  // ------------------------------------------------------------------ host

  /** Host: a new invite code for one guest. */
  async createInvite(): Promise<{ invite: string; code: string }> {
    const invite = rid();
    const link = this.newPeer(invite);
    this.wire(invite, link.pc.createDataChannel('easygraphx', { ordered: true }));
    await link.pc.setLocalDescription(await link.pc.createOffer());
    await gathered(link.pc);
    return { invite, code: await encodeCode({ kind: 'invite', invite, sdp: link.pc.localDescription!.sdp }) };
  }

  /** Host: completes an invite with the guest's answer code. */
  async acceptAnswer(code: string): Promise<void> {
    const p = await decodeCode(code, 'answer');
    const link = this.links.get(p.invite);
    if (!link) throw new Error('This answer belongs to an invite that no longer exists – create a new invite.');
    if (link.pc.signalingState !== 'have-local-offer') throw new Error('This invite is already connected.');
    await link.pc.setRemoteDescription({ type: 'answer', sdp: p.sdp });
  }

  cancelInvite(invite: string) { this.drop(invite); this.ev.onChange(); }

  // ------------------------------------------------------------------ guest

  /** Guest: takes the host's invite and returns the answer code to send back. */
  async answerInvite(code: string): Promise<string> {
    const p = await decodeCode(code, 'invite');
    for (const id of [...this.links.keys()]) this.drop(id);
    const link = this.newPeer(p.invite);
    link.pc.addEventListener('datachannel', e => this.wire(p.invite, e.channel));
    await link.pc.setRemoteDescription({ type: 'offer', sdp: p.sdp });
    await link.pc.setLocalDescription(await link.pc.createAnswer());
    await gathered(link.pc);
    return encodeCode({ kind: 'answer', invite: p.invite, sdp: link.pc.localDescription!.sdp });
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.broadcast({ t: 'bye', from: this.self.id });
    for (const id of [...this.links.keys()]) {
      const l = this.links.get(id)!;
      this.links.delete(id);
      try { l.dc?.close(); l.pc.close(); } catch { /* already closed */ }
    }
  }
}
