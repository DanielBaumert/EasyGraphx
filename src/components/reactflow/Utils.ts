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
