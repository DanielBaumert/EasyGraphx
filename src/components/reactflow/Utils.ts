import { Position, type InternalNode, type Node } from '@xyflow/react';

/** Minimal shape needed for the intersection maths (real nodes and the connection-line mock). */
export type GeometryNode = {
  measured: { width?: number; height?: number };
  internals: { positionAbsolute: { x: number; y: number } };
  type?: string;
  data?: unknown;
};

const ELLIPSES = new Set(['useCase', 'initial', 'final', 'flowFinal', 'junction', 'history', 'collaboration', 'connector', 'erAttribute']);
const DIAMONDS = new Set(['decision', 'branch', 'erRelationship']);

/** Outline used for edge end points: ellipse (use case, round control nodes), diamond (decision) or rectangle. */
function outline(node: GeometryNode): 'ellipse' | 'diamond' | 'rect' {
  const kind = node.type === 'element' ? (node.data as { kind?: string } | undefined)?.kind : undefined;
  if (kind && ELLIPSES.has(kind)) return 'ellipse';
  if (kind && DIAMONDS.has(kind)) return 'diamond';
  return 'rect';
}

export type XY = { x: number; y: number };

function size(node: GeometryNode) {
  return { w: node.measured.width ?? 0, h: node.measured.height ?? 0 };
}

export function getNodeCenter(node: GeometryNode): XY {
  const { w, h } = size(node);
  const p = node.internals.positionAbsolute;
  return { x: p.x + w / 2, y: p.y + h / 2 };
}

/**
 * Point where the line between both node centres crosses the border of `intersectionNode`.
 * https://math.stackexchange.com/questions/1724792
 */
export function getNodeIntersection(intersectionNode: GeometryNode, targetNode: GeometryNode): XY {
  const { w: width, h: height } = size(intersectionNode);
  const pos = intersectionNode.internals.positionAbsolute;
  const w = width / 2;
  const h = height / 2;
  if (w === 0 || h === 0) return { x: pos.x, y: pos.y };

  const x2 = pos.x + w;
  const y2 = pos.y + h;
  const { x: x1, y: y1 } = getNodeCenter(targetNode);

  const shape = outline(intersectionNode);
  if (shape !== 'rect') {
    const dx = x1 - x2;
    const dy = y1 - y2;
    if (dx === 0 && dy === 0) return { x: x2, y: y2 };
    // Scale the direction vector onto the outline: ellipse (x/a)²+(y/b)²=1, diamond |x|/a+|y|/b=1.
    const t = shape === 'ellipse' ? 1 / Math.hypot(dx / w, dy / h) : 1 / (Math.abs(dx) / w + Math.abs(dy) / h);
    return { x: x2 + dx * t, y: y2 + dy * t };
  }

  const xx1 = (x1 - x2) / (2 * w) - (y1 - y2) / (2 * h);
  const yy1 = (x1 - x2) / (2 * w) + (y1 - y2) / (2 * h);
  const denom = Math.abs(xx1) + Math.abs(yy1);
  if (denom === 0) return { x: x2, y: y2 };
  const a = 1 / denom;
  const xx3 = a * xx1;
  const yy3 = a * yy1;
  return { x: w * (xx3 + yy3) + x2, y: h * (-xx3 + yy3) + y2 };
}

export function getEdgePosition(node: GeometryNode, point: XY): Position {
  const { w, h } = size(node);
  const n = node.internals.positionAbsolute;
  const nx = Math.round(n.x);
  const ny = Math.round(n.y);
  const px = Math.round(point.x);
  const py = Math.round(point.y);

  if (px <= nx + 1) return Position.Left;
  if (px >= nx + w - 1) return Position.Right;
  if (py <= ny + 1) return Position.Top;
  if (py >= ny + h - 1) return Position.Bottom;
  return Position.Top;
}

export function getEdgeParams(source: GeometryNode, target: GeometryNode) {
  const s = getNodeIntersection(source, target);
  const t = getNodeIntersection(target, source);
  return {
    sx: s.x, sy: s.y, tx: t.x, ty: t.y,
    sourcePos: getEdgePosition(source, s),
    targetPos: getEdgePosition(target, t),
  };
}

function inside(node: GeometryNode, p: XY): boolean {
  const { w, h } = size(node);
  const c = getNodeCenter(node);
  const dx = (p.x - c.x) / (w / 2 || 1);
  const dy = (p.y - c.y) / (h / 2 || 1);
  const shape = outline(node);
  if (shape === 'ellipse') return dx * dx + dy * dy <= 1;
  if (shape === 'diamond') return Math.abs(dx) + Math.abs(dy) <= 1;
  return Math.abs(dx) <= 1 && Math.abs(dy) <= 1;
}

/** Where a ray from `from` (inside the node) in direction `dir` leaves the node's outline. */
function exitPoint(node: GeometryNode, from: XY, dir: XY, max: number): XY {
  let lo = 0, hi = max;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (inside(node, { x: from.x + dir.x * mid, y: from.y + dir.y * mid })) lo = mid; else hi = mid;
  }
  return { x: from.x + dir.x * lo, y: from.y + dir.y * lo };
}

/**
 * End points of the `index`-th of `count` parallel edges between two nodes. The lines are shifted
 * sideways (`gap` apart, less if they would not fit) and still start and end on the node borders.
 * `normal` is the unit vector of the shift (positive side).
 */
export function getParallelEdgeParams(source: GeometryNode, target: GeometryNode, index: number, count: number, gap: number, flip: boolean) {
  const cs = getNodeCenter(source);
  const ct = getNodeCenter(target);
  const len = Math.hypot(ct.x - cs.x, ct.y - cs.y) || 1;
  const u = { x: (ct.x - cs.x) / len, y: (ct.y - cs.y) / len };
  const n = flip ? { x: u.y, y: -u.x } : { x: -u.y, y: u.x };
  // How far the centre can move along the normal and stay inside the node: all shifted lines must start inside both.
  const across = (node: GeometryNode) => {
    const { w, h } = size(node);
    return Math.min(Math.abs(n.x) > 1e-6 ? w / 2 / Math.abs(n.x) : Infinity, Math.abs(n.y) > 1e-6 ? h / 2 / Math.abs(n.y) : Infinity);
  };
  const room = 0.8 * Math.min(across(source), across(target));
  const step = count > 1 ? Math.min(gap, (2 * room) / (count - 1)) : 0;
  const off = (index - (count - 1) / 2) * step;
  const ps = { x: cs.x + n.x * off, y: cs.y + n.y * off };
  const pt = { x: ct.x + n.x * off, y: ct.y + n.y * off };
  const s = exitPoint(source, ps, u, len);
  const t = exitPoint(target, pt, { x: -u.x, y: -u.y }, len);
  return { sx: s.x, sy: s.y, tx: t.x, ty: t.y, normal: n, offset: off };
}

/** Loop on the top-right corner for reflexive relationships. */
export function getSelfLoop(node: GeometryNode) {
  const { w, h } = size(node);
  const p = node.internals.positionAbsolute;
  const sx = p.x + w * 0.72;
  const sy = p.y;
  const tx = p.x + w;
  const ty = p.y + Math.min(h * 0.28, 40);
  const r = 48;
  const path = `M ${sx} ${sy} C ${sx} ${sy - r}, ${tx + r} ${ty}, ${tx} ${ty}`;
  return { path, sx, sy, tx, ty, labelX: tx + r * 0.55, labelY: sy - r * 0.55 };
}

export type AnyInternalNode = InternalNode<Node>;
