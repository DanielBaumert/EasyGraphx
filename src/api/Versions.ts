/**
 * Version history: snapshots of the project kept in this browser (compressed), with a comparison of two states.
 */
import { pack, unpack } from './Compress';
import { diffProject } from './ProjectDiff';
import { parseProject, serializeProject, type Project, type UMLFlowNode } from './Storage';

const KEY = 'easygraphx.versions.v1';
const MAX = 40;
const MAX_AUTO = 15;

export type VersionMeta = { id: string; name: string; at: number; auto?: boolean; diagrams: number; elements: number };
type Stored = VersionMeta & { data: string };

function readAll(): Stored[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter(x => x && typeof x.id === 'string' && typeof x.data === 'string') : [];
  } catch { return []; }
}

/** Writes the list; drops the oldest versions (automatic ones first) when the browser storage is full. */
function writeAll(list: Stored[]): boolean {
  let l = list;
  for (;;) {
    try { localStorage.setItem(KEY, JSON.stringify(l)); return true; } catch {
      if (l.length <= 1) return false;
      const oldestAuto = [...l].reverse().find(v => v.auto);
      l = l.filter(v => v !== (oldestAuto ?? l[l.length - 1]));
    }
  }
}

export const listVersions = (): VersionMeta[] => readAll().map(({ data: _d, ...meta }) => { void _d; return meta; });

export async function saveVersion(project: Project, name: string, auto = false): Promise<VersionMeta | undefined> {
  const s = serializeProject(project);
  const meta: VersionMeta = {
    id: `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim().slice(0, 80) || 'Version', at: Date.now(), ...(auto ? { auto } : {}),
    diagrams: s.diagrams.length, elements: s.diagrams.reduce((n, d) => n + d.nodes.length, 0),
  };
  let list = [{ ...meta, data: await pack(JSON.stringify(s)) }, ...readAll()];
  // Keep the newest automatic versions and every named one (up to the limit).
  const autos = list.filter(v => v.auto);
  if (autos.length > MAX_AUTO) list = list.filter(v => !v.auto || autos.indexOf(v) < MAX_AUTO);
  list = list.slice(0, MAX);
  return writeAll(list) ? meta : undefined;
}

export async function loadVersion(id: string): Promise<Project> {
  const v = readAll().find(x => x.id === id);
  if (!v) throw new Error('This version no longer exists.');
  return parseProject(await unpack(v.data));
}

export const deleteVersion = (id: string) => { writeAll(readAll().filter(v => v.id !== id)); };
export const renameVersion = (id: string, name: string) => {
  writeAll(readAll().map(v => (v.id === id ? { ...v, name: name.trim().slice(0, 80) || v.name, auto: undefined } : v)));
};

/** Fingerprint of the content, to see whether anything changed since the last version. */
export const contentKey = (p: Project) => JSON.stringify(serializeProject(p).diagrams);

// ---------------------------------------------------------------------------- comparison

export type DiagramChanges = {
  id: string; name: string;
  /** New / removed diagram as a whole. */
  status: 'added' | 'removed' | 'changed';
  added: string[]; changed: string[]; removed: string[];
  /** Names of the removed elements (they exist only in the old version). */
  removedNames: string[];
  edgesAdded: string[]; edgesChanged: string[]; edgesRemoved: number;
};

const title = (n?: UMLFlowNode) => (!n ? '?' : n.type === 'note' ? 'note' : n.data.name || n.type);

/** What changed from `old` to `current`, per diagram. */
export function compareProjects(old: Project, current: Project): DiagramChanges[] {
  const a = parseProject(JSON.stringify(serializeProject(old)));
  const b = parseProject(JSON.stringify(serializeProject(current)));
  const patch = diffProject(a, b);
  if (!patch) return [];
  const oldPages = new Map(a.diagrams.map(d => [d.id, d]));
  const newPages = new Map(b.diagrams.map(d => [d.id, d]));
  const out: DiagramChanges[] = [];
  for (const pp of patch.pages) {
    const before = oldPages.get(pp.id);
    const oldNodes = new Set(before?.nodes.map(n => n.id) ?? []);
    const oldEdges = new Set(before?.edges.map(e => e.id) ?? []);
    const set = pp.nodes?.set ?? [];
    const eset = pp.edges?.set ?? [];
    out.push({
      id: pp.id, name: newPages.get(pp.id)?.name ?? pp.meta?.name ?? '?', status: before ? 'changed' : 'added',
      added: set.filter(n => !oldNodes.has(n.id)).map(n => n.id),
      changed: set.filter(n => oldNodes.has(n.id)).map(n => n.id),
      removed: pp.nodes?.del ?? [],
      removedNames: (pp.nodes?.del ?? []).map(id => title(before?.nodes.find(n => n.id === id))),
      edgesAdded: eset.filter(e => !oldEdges.has(e.id)).map(e => e.id),
      edgesChanged: eset.filter(e => oldEdges.has(e.id)).map(e => e.id),
      edgesRemoved: pp.edges?.del.length ?? 0,
    });
  }
  for (const id of patch.removed) {
    const d = oldPages.get(id);
    if (d) out.push({ id, name: d.name, status: 'removed', added: [], changed: [], removed: d.nodes.map(n => n.id), removedNames: d.nodes.map(title), edgesAdded: [], edgesChanged: [], edgesRemoved: d.edges.length });
  }
  return out;
}
