/**
 * Element-level differences between two (serialized) projects, for co-working: only the nodes and edges that
 * changed travel over the wire, so two people can edit different elements of one diagram at the same time.
 */
import { parseProject, type DiagramPage, type Project, type UMLFlowEdge, type UMLFlowNode } from './Storage';

type Meta = Pick<DiagramPage, 'name' | 'kind' | 'level'>;

export type PagePatch = {
  id: string;
  /** New or changed diagram (name, type, OOA / OOD). */
  meta?: Meta;
  nodes?: { set: UMLFlowNode[]; del: string[] };
  edges?: { set: UMLFlowEdge[]; del: string[] };
};

export type ProjectPatch = {
  pages: PagePatch[];
  /** Deleted diagrams. */
  removed: string[];
  /** Order of the diagrams, when it changed or diagrams were added. */
  order?: string[];
};

const metaOf = (p: DiagramPage): Meta => ({ name: p.name, kind: p.kind, ...(p.level ? { level: p.level } : {}) });

function diffList<T extends { id: string }>(prev: T[], next: T[]): { set: T[]; del: string[] } | undefined {
  const before = new Map(prev.map(x => [x.id, JSON.stringify(x)]));
  const set = next.filter(x => before.get(x.id) !== JSON.stringify(x));
  const ids = new Set(next.map(x => x.id));
  const del = prev.filter(x => !ids.has(x.id)).map(x => x.id);
  return set.length || del.length ? { set, del } : undefined;
}

/** What changed from `prev` to `next` (both serialized), or undefined if nothing did. */
export function diffProject(prev: Project, next: Project): ProjectPatch | undefined {
  const old = new Map(prev.diagrams.map(d => [d.id, d]));
  const pages: PagePatch[] = [];
  for (const d of next.diagrams) {
    const o = old.get(d.id);
    const meta = !o || JSON.stringify(metaOf(o)) !== JSON.stringify(metaOf(d)) ? metaOf(d) : undefined;
    const nodes = diffList(o?.nodes ?? [], d.nodes);
    const edges = diffList(o?.edges ?? [], d.edges);
    if (meta || nodes || edges) pages.push({ id: d.id, ...(meta ? { meta } : {}), ...(nodes ? { nodes } : {}), ...(edges ? { edges } : {}) });
  }
  const ids = new Set(next.diagrams.map(d => d.id));
  const removed = prev.diagrams.filter(d => !ids.has(d.id)).map(d => d.id);
  const order = next.diagrams.map(d => d.id);
  const orderChanged = order.join('|') !== prev.diagrams.map(d => d.id).filter(id => ids.has(id)).join('|');
  if (!pages.length && !removed.length && !orderChanged) return undefined;
  return { pages, removed, ...(orderChanged ? { order } : {}) };
}

function applyList<T extends { id: string }>(list: T[], change?: { set: T[]; del: string[] }): T[] {
  if (!change) return list;
  const del = new Set(change.del);
  const set = new Map(change.set.map(x => [x.id, x]));
  const out = list.filter(x => !del.has(x.id)).map(x => set.get(x.id) ?? x);
  const have = new Set(out.map(x => x.id));
  for (const x of change.set) if (!have.has(x.id)) out.push(x);
  return out;
}

/**
 * Applies a patch received from another participant. The result goes through the same checks as an
 * imported file (`parseProject`), so a malformed or hostile patch cannot inject anything unexpected.
 */
export function applyPatch(project: Project, patch: ProjectPatch): Project {
  const removed = new Set(patch.removed);
  const byId = new Map(project.diagrams.filter(d => !removed.has(d.id)).map(d => [d.id, d]));
  for (const pp of patch.pages ?? []) {
    const cur = byId.get(pp.id) ?? { id: pp.id, name: pp.meta?.name ?? 'Diagram', kind: pp.meta?.kind ?? 'class', nodes: [], edges: [] };
    byId.set(pp.id, {
      ...cur,
      ...(pp.meta ? { name: pp.meta.name, kind: pp.meta.kind, level: pp.meta.level } : {}),
      nodes: applyList(cur.nodes, pp.nodes),
      edges: applyList(cur.edges, pp.edges),
    });
  }
  const ordered = (patch.order ?? []).flatMap(id => (byId.has(id) ? [byId.get(id)!] : []));
  const rest = [...byId.values()].filter(d => !ordered.includes(d));
  const diagrams = [...ordered, ...rest];
  if (diagrams.length === 0) return project;
  const activeId = diagrams.some(d => d.id === project.activeId) ? project.activeId : diagrams[0].id;
  return parseProject(JSON.stringify({ format: 'easygraphx', version: 3, activeId, diagrams }));
}

/** Ids of the diagrams a patch touches (changed or removed). */
export const patchedPages = (patch: ProjectPatch): string[] => [...patch.pages.map(p => p.id), ...patch.removed];
