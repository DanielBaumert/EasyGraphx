import dagre from '@dagrejs/dagre';
import { isContainerNode, type UMLFlowEdge, type UMLFlowNode } from './Storage';
import type { DiagramKind } from './Diagrams';

type Rect = { x: number; y: number; w: number; h: number };
type XY = { x: number; y: number };

/** Inner spacing of a package and the height of its name tab (see PackageView). */
const PACKAGE_PAD = 30;
const PACKAGE_TAB = 24;
const PACKAGE_MIN = { w: 160, h: 100 };

export function nodeRect(n: UMLFlowNode): Rect {
  return {
    x: n.position.x,
    y: n.position.y,
    w: n.measured?.width ?? n.width ?? 0,
    h: n.measured?.height ?? n.height ?? 0,
  };
}

function contains(outer: Rect, inner: Rect): boolean {
  return inner.x >= outer.x && inner.y >= outer.y
    && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
}

/**
 * Owner of every node: the smallest container (package, system boundary, swimlane, node, component)
 * that fully contains it (undefined = top level). Containers can be nested.
 */
export function packageParents(nodes: UMLFlowNode[]): Map<string, string | undefined> {
  const packages = nodes.filter(isContainerNode).map(p => ({ id: p.id, rect: nodeRect(p) }));
  const parents = new Map<string, string | undefined>();
  for (const n of nodes) {
    const r = nodeRect(n);
    let best: { id: string; area: number } | undefined;
    for (const p of packages) {
      if (p.id === n.id || !contains(p.rect, r)) continue;
      const area = p.rect.w * p.rect.h;
      // Identical rectangles would contain each other; only accept strictly larger containers.
      if (area <= r.w * r.h) continue;
      if (!best || area < best.area) best = { id: p.id, area };
    }
    parents.set(n.id, best?.id);
  }
  return parents;
}

/** All nodes (transitively) inside the given package. */
export function packageDescendants(packageId: string, nodes: UMLFlowNode[]): string[] {
  const parents = packageParents(nodes);
  const result: string[] = [];
  for (const n of nodes) {
    for (let p = parents.get(n.id); p !== undefined; p = parents.get(p)) {
      if (p === packageId) { result.push(n.id); break; }
    }
  }
  return result;
}

/**
 * Hierarchical auto-layout. Generalization/realization targets (the more general
 * element) and wholes of aggregations are ranked above the other end, as is customary in UML.
 *
 * Packages are laid out bottom-up: first each package's content is arranged and the
 * package is resized around it, then the package is placed as one block in its parent.
 */
export function autoLayout(nodes: UMLFlowNode[], edges: UMLFlowEdge[], diagram: DiagramKind = 'class'): UMLFlowNode[] {
  if (nodes.length === 0) return nodes;
  if (diagram === 'sequence' || diagram === 'timing') return rowLayout(nodes, edges, diagram);
  const parents = packageParents(nodes);
  const children = new Map<string | undefined, UMLFlowNode[]>();
  for (const n of nodes) {
    const p = parents.get(n.id);
    children.set(p, [...(children.get(p) ?? []), n]);
  }

  /** Ancestor of `id` that is a direct child of `container` (or undefined if not inside it). */
  const childOf = (id: string, container: string | undefined): string | undefined => {
    let cur: string | undefined = id;
    while (cur !== undefined) {
      const p = parents.get(cur);
      if (p === container) return cur;
      cur = p;
    }
    return undefined;
  };

  const size = new Map<string, { w: number; h: number }>();
  const relative = new Map<string, XY>(); // top-left relative to the container's content origin

  const layoutContainer = (container: string | undefined): { w: number; h: number } => {
    const kids = children.get(container) ?? [];
    for (const k of kids) {
      if (isContainerNode(k) && (children.get(k.id)?.length ?? 0) > 0) {
        const inner = layoutContainer(k.id);
        size.set(k.id, {
          w: Math.max(PACKAGE_MIN.w, inner.w + 2 * PACKAGE_PAD),
          h: Math.max(PACKAGE_MIN.h, inner.h + 2 * PACKAGE_PAD + PACKAGE_TAB),
        });
      } else {
        const r = nodeRect(k);
        size.set(k.id, { w: r.w || 180, h: r.h || 120 });
      }
    }
    if (kids.length === 0) return { w: 0, h: 0 };

    const g = new dagre.graphlib.Graph({ multigraph: true });
    g.setGraph({ rankdir: 'TB', nodesep: 60, ranksep: 90, marginx: 0, marginy: 0 });
    g.setDefaultEdgeLabel(() => ({}));
    for (const k of kids) {
      const s = size.get(k.id)!;
      g.setNode(k.id, { width: s.w, height: s.h });
    }
    for (const e of edges) {
      // Edges crossing package borders pull on the package that contains the endpoint.
      const s = childOf(e.source, container);
      const t = childOf(e.target, container);
      if (!s || !t || s === t) continue;
      const kind = e.data?.kind;
      const upwards = kind === 'generalization' || kind === 'realization' || kind === 'composition'
        || kind === 'aggregation' || kind === 'containment';
      // Edges point from parent to child in dagre so that the parent gets the lower rank (on top).
      if (upwards) g.setEdge(t, s, {}, e.id); else g.setEdge(s, t, {}, e.id);
      // Pull an association class towards its association.
      const ac = e.data?.associationClassId ? childOf(e.data.associationClassId, container) : undefined;
      if (ac && ac !== s && ac !== t) g.setEdge(s, ac, {}, `${e.id}-ac`);
    }
    dagre.layout(g);

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const tops = new Map<string, XY>();
    for (const k of kids) {
      const p = g.node(k.id);
      const s = size.get(k.id)!;
      const tl = { x: p.x - s.w / 2, y: p.y - s.h / 2 };
      tops.set(k.id, tl);
      minX = Math.min(minX, tl.x); minY = Math.min(minY, tl.y);
      maxX = Math.max(maxX, tl.x + s.w); maxY = Math.max(maxY, tl.y + s.h);
    }
    for (const [id, tl] of tops) relative.set(id, { x: tl.x - minX, y: tl.y - minY });
    return { w: maxX - minX, h: maxY - minY };
  };

  layoutContainer(undefined);

  // Resolve absolute positions top-down. The top level keeps the diagram's current top-left corner.
  const origin = nodes.reduce((o, n) => ({ x: Math.min(o.x, n.position.x), y: Math.min(o.y, n.position.y) }), { x: Infinity, y: Infinity });
  const absolute = new Map<string, XY>();
  const place = (container: string | undefined, base: XY) => {
    for (const k of children.get(container) ?? []) {
      const rel = relative.get(k.id)!;
      const pos = { x: Math.round(base.x + rel.x), y: Math.round(base.y + rel.y) };
      absolute.set(k.id, pos);
      if (isContainerNode(k)) place(k.id, { x: pos.x + PACKAGE_PAD, y: pos.y + PACKAGE_TAB + PACKAGE_PAD });
    }
  };
  place(undefined, origin);

  return nodes.map(n => {
    const pos = absolute.get(n.id);
    if (!pos) return n;
    if (isContainerNode(n) && (children.get(n.id)?.length ?? 0) > 0) {
      const s = size.get(n.id) ?? { w: n.width ?? PACKAGE_MIN.w, h: n.height ?? PACKAGE_MIN.h };
      return { ...n, position: pos, width: Math.round(s.w), height: Math.round(s.h) };
    }
    return { ...n, position: pos };
  });
}

/**
 * Sequence diagrams: lifelines side by side in the order they are first used by a message;
 * timing diagrams: lifelines stacked. Other elements (fragments, notes) keep their place.
 */
function rowLayout(nodes: UMLFlowNode[], edges: UMLFlowEdge[], diagram: DiagramKind): UMLFlowNode[] {
  const kind = diagram === 'sequence' ? 'lifeline' : 'timingLifeline';
  const lanes = nodes.filter(n => n.type === 'element' && n.data.kind === kind);
  if (lanes.length === 0) return nodes;
  const firstUse = new Map<string, number>();
  [...edges].sort((a, b) => (a.data?.order ?? 0) - (b.data?.order ?? 0)).forEach((e, i) => {
    for (const id of [e.source, e.target]) if (!firstUse.has(id)) firstUse.set(id, i);
  });
  const ordered = diagram === 'sequence'
    ? [...lanes].sort((a, b) => (firstUse.get(a.id) ?? 1e9) - (firstUse.get(b.id) ?? 1e9) || a.position.x - b.position.x)
    : [...lanes].sort((a, b) => a.position.y - b.position.y);
  const x0 = Math.min(...lanes.map(n => n.position.x));
  const y0 = Math.min(...lanes.map(n => n.position.y));
  const pos = new Map<string, XY>();
  let cursor = diagram === 'sequence' ? x0 : y0;
  for (const n of ordered) {
    const r = nodeRect(n);
    if (diagram === 'sequence') { pos.set(n.id, { x: cursor, y: y0 }); cursor += (r.w || 140) + 100; }
    else { pos.set(n.id, { x: x0, y: cursor }); cursor += (r.h || 110) + 20; }
  }
  return nodes.map(n => (pos.has(n.id) ? { ...n, position: pos.get(n.id)! } : n));
}
