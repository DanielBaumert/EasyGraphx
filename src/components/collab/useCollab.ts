import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { COLLAB_COLORS, CollabSession, type CollabMessage, type CollabRole, type Participant } from '../../api/Collab';
import { applyPatch, diffProject, patchedPages, type ProjectPatch } from '../../api/ProjectDiff';
import { parseProject, type Project } from '../../api/Storage';

const NAME_KEY = 'easygraphx.collabName';
const COLOR_KEY = 'easygraphx.collabColor';

export type Cursor = { who: Participant; page: string; x: number; y: number; at: number };

/** Remote cursors live outside React state: they change many times a second. */
function createCursorStore() {
  let cursors = new Map<string, Cursor>();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach(l => l());
  return {
    subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
    get: () => cursors,
    set: (id: string, c: Cursor) => { cursors = new Map(cursors).set(id, c); emit(); },
    remove: (id: string) => { if (!cursors.has(id)) return; cursors = new Map(cursors); cursors.delete(id); emit(); },
    clear: () => { cursors = new Map(); emit(); },
  };
}
export type CursorStore = ReturnType<typeof createCursorStore>;

export const useCursors = (store: CursorStore) => useSyncExternalStore(store.subscribe, store.get);

export type CollabState = {
  role?: CollabRole;
  /** Guest: connected to the host. Host: at least one guest connected. */
  live: boolean;
  self: Participant;
  participants: Participant[];
  pendingInvites: number;
  /** Host gone / connection failed / … */
  notice?: string;
  error?: string;
};

export type View = { page: string; x: number; y: number; zoom: number };

type Options = {
  /** Following someone: show what they see. */
  onFollowView?: (view: View) => void;
  /** The project with the live content of the open diagram, serialized. */
  getProject: () => Project;
  /** Applies a project; `changed` lists the diagrams that came from others. */
  applyRemote: (project: Project, changed: string[]) => void;
  /** Guest: replaces the open project with the host's. */
  replaceProject: (project: Project) => void;
};

function initialSelf(): Participant {
  const name = localStorage.getItem(NAME_KEY) || `Guest ${Math.floor(100 + Math.random() * 900)}`;
  const stored = localStorage.getItem(COLOR_KEY);
  const color = stored && COLLAB_COLORS.includes(stored) ? stored : COLLAB_COLORS[Math.floor(Math.random() * COLLAB_COLORS.length)];
  return { id: Math.random().toString(36).slice(2, 10), name, color };
}

export function useCollab(opts: Options) {
  const latest = useRef(opts);
  latest.current = opts;
  const [self, setSelf] = useState(initialSelf);
  const session = useRef<CollabSession>(undefined);
  /** The project as all participants last agreed on (what was sent or received). */
  const baseline = useRef<Project>(undefined);
  const [, bump] = useState(0);
  const refresh = useCallback(() => bump(n => n + 1), []);
  const [roster, setRoster] = useState<Participant[]>([]);
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();
  const cursors = useMemo(createCursorStore, []);
  /** Which diagram each participant has open (from their cursor and view messages). */
  const pages = useRef(new Map<string, string>());
  /** The last view of every participant, and whom this user follows / who presents. */
  const views = useRef(new Map<string, View>());
  const [following, setFollowing] = useState<string>();
  const followingRef = useRef<string>(undefined);
  followingRef.current = following;
  const [presenter, setPresenter] = useState<string>();
  const [presenting, setPresenting] = useState(false);

  useEffect(() => { localStorage.setItem(NAME_KEY, self.name); localStorage.setItem(COLOR_KEY, self.color); }, [self]);

  const hostRoster = useCallback(() => {
    const s = session.current;
    if (!s || s.role !== 'host') return;
    const list = [s.self, ...s.connected.flatMap(c => (c.who ? [c.who] : []))];
    setRoster(list);
    s.broadcast({ t: 'peers', list });
  }, []);

  /** Sends what changed locally since the last sync. */
  const flush = useCallback(() => {
    const s = session.current;
    if (!s || !baseline.current) return;
    const next = latest.current.getProject();
    const patch = diffProject(baseline.current, next);
    baseline.current = next;
    if (patch && s.connected.length) s.broadcast({ t: 'patch', from: s.self.id, patch });
  }, []);

  const onMessage = useCallback((msg: CollabMessage) => {
    const s = session.current;
    if (!s) return;
    switch (msg.t) {
      case 'snapshot': {
        if (s.role !== 'guest') return;
        try {
          const project = parseProject(JSON.stringify(msg.project));
          baseline.current = project;
          latest.current.replaceProject(project);
          setNotice(undefined);
        } catch { setError('The host sent a project that could not be read.'); }
        return;
      }
      case 'patch': {
        if (!baseline.current || msg.from === s.self.id) return;
        try {
          const patch = msg.patch as ProjectPatch;
          // Local changes not sent yet stay: the patch only replaces the elements it names.
          const local = applyPatch(latest.current.getProject(), patch);
          baseline.current = applyPatch(baseline.current, patch);
          latest.current.applyRemote(local, patchedPages(patch));
        } catch { /* a broken patch is ignored */ }
        return;
      }
      case 'peers':
        if (s.role === 'guest' && Array.isArray(msg.list)) setRoster(msg.list.slice(0, 50) as Participant[]);
        return;
      case 'cursor': {
        const who = roster.find(p => p.id === msg.from) ?? s.connected.find(c => c.who?.id === msg.from)?.who;
        if (!who || typeof msg.x !== 'number' || typeof msg.y !== 'number') return;
        pages.current.set(who.id, String(msg.page));
        cursors.set(who.id, { who, page: String(msg.page), x: msg.x, y: msg.y, at: Date.now() });
        return;
      }
      case 'view': {
        if (typeof msg.x !== 'number' || typeof msg.y !== 'number' || typeof msg.zoom !== 'number' || !Number.isFinite(msg.zoom)) return;
        const v: View = { page: String(msg.page), x: msg.x, y: msg.y, zoom: Math.max(0.1, Math.min(2, msg.zoom)) };
        views.current.set(msg.from, v);
        pages.current.set(msg.from, v.page);
        if (followingRef.current === msg.from) latest.current.onFollowView?.(v);
        return;
      }
      case 'present':
        if (msg.from === s.self.id) return;
        if (msg.on) {
          setPresenter(msg.from);
          setFollowing(msg.from);
          const v = views.current.get(msg.from);
          if (v) latest.current.onFollowView?.(v);
        } else {
          setPresenter(p => (p === msg.from ? undefined : p));
          setFollowing(f => (f === msg.from ? undefined : f));
        }
        return;
      case 'bye':
        if (followingRef.current === msg.from) setFollowing(undefined);
        setPresenter(p => (p === msg.from ? undefined : p));
        views.current.delete(msg.from);
        cursors.remove(msg.from);
        pages.current.delete(msg.from);
        if (s.role === 'guest' && s.connected.length === 0) setNotice('The host ended the session. Your copy of the project stays here.');
        hostRoster();
        refresh();
        return;
    }
  }, [cursors, hostRoster, refresh, roster]);

  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  const open = useCallback((role: CollabRole) => {
    session.current?.close();
    setError(undefined);
    setNotice(undefined);
    cursors.clear();
    const s = new CollabSession(role, self, {
      onMessage: msg => onMessageRef.current(msg),
      onOpen: linkId => {
        if (role === 'host') {
          // A new guest gets the current state; everybody else gets the changes made until now.
          flush();
          s.sendTo(linkId, { t: 'snapshot', project: baseline.current });
        }
        refresh();
      },
      onChange: () => { if (role === 'host') hostRoster(); refresh(); },
      onError: m => setError(m),
    });
    session.current = s;
    baseline.current = role === 'host' ? latest.current.getProject() : undefined;
    setRoster(role === 'host' ? [self] : []);
    refresh();
    return s;
  }, [cursors, flush, hostRoster, refresh, self]);

  const leave = useCallback(() => {
    session.current?.close();
    session.current = undefined;
    baseline.current = undefined;
    cursors.clear();
    setFollowing(undefined);
    setPresenter(undefined);
    setPresenting(false);
    setRoster([]);
    setNotice(undefined);
    setError(undefined);
    refresh();
  }, [cursors, refresh]);

  useEffect(() => () => session.current?.close(), []);
  // Leaving the page ends the session for the others.
  useEffect(() => {
    const bye = () => session.current?.close();
    window.addEventListener('pagehide', bye);
    return () => window.removeEventListener('pagehide', bye);
  }, []);

  const lastView = useRef({ at: 0, key: '' });
  const viewTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Tells the others what this user sees (throttled; the last call is always sent). */
  const sendView = useCallback((view: View) => {
    const s = session.current;
    if (!s || !s.connected.length) return;
    const send = () => {
      const key = `${view.page}|${Math.round(view.x)}|${Math.round(view.y)}|${view.zoom.toFixed(3)}`;
      if (key === lastView.current.key) return;
      lastView.current = { at: performance.now(), key };
      s.broadcast({ t: 'view', from: s.self.id, page: view.page, x: Math.round(view.x), y: Math.round(view.y), zoom: view.zoom });
    };
    clearTimeout(viewTimer.current);
    if (performance.now() - lastView.current.at > 100) send();
    else viewTimer.current = setTimeout(send, 110);
  }, []);

  const follow = useCallback((id: string | undefined) => {
    setFollowing(id);
    const v = id ? views.current.get(id) : undefined;
    if (v) latest.current.onFollowView?.(v);
  }, []);
  /** Present: everybody else follows this user's view. */
  const present = useCallback((on: boolean) => {
    const s = session.current;
    setPresenting(on);
    if (on) setFollowing(undefined);
    // Re-send the view so that followers jump there at once.
    lastView.current = { at: 0, key: '' };
    s?.broadcast({ t: 'present', from: s.self.id, on });
  }, []);

  const lastCursor = useRef(0);
  const sendCursor = useCallback((page: string, x: number, y: number) => {
    const s = session.current;
    if (!s || !s.connected.length) return;
    const now = performance.now();
    if (now - lastCursor.current < 40) return;
    lastCursor.current = now;
    s.broadcast({ t: 'cursor', from: s.self.id, page, x: Math.round(x), y: Math.round(y) });
  }, []);

  const s = session.current;
  const state: CollabState = {
    role: s?.role,
    live: !!s && s.connected.length > 0,
    self,
    participants: roster,
    pendingInvites: s?.role === 'host' ? s.pending.length : 0,
    notice,
    error,
  };

  return {
    state,
    cursors,
    pageOf: (id: string) => pages.current.get(id),
    /** Call after every local change (debounced by the caller). */
    sync: flush,
    sendCursor,
    setName: (name: string) => setSelf(p => ({ ...p, name: name.slice(0, 40) })),
    setColor: (color: string) => setSelf(p => ({ ...p, color })),
    host: () => open('host'),
    createInvite: async () => {
      const cur = session.current?.role === 'host' ? session.current : open('host');
      try { return (await cur.createInvite()).code; } catch (e) { setError(e instanceof Error ? e.message : String(e)); return undefined; }
    },
    acceptAnswer: async (code: string) => {
      setError(undefined);
      try { await session.current?.acceptAnswer(code); return true; } catch (e) { setError(e instanceof Error ? e.message : String(e)); return false; }
    },
    join: async (inviteCode: string) => {
      const cur = open('guest');
      try { return await cur.answerInvite(inviteCode); } catch (e) { setError(e instanceof Error ? e.message : String(e)); return undefined; }
    },
    leave,
    sendView,
    following,
    presenter,
    presenting,
    follow,
    present,
  };
}

export type Collab = ReturnType<typeof useCollab>;
