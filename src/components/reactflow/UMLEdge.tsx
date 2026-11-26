import { BaseEdge, EdgeLabelRenderer, useInternalNode, useStore, type EdgeProps } from '@xyflow/react';
import { memo, type CSSProperties } from 'react';
import type { UMLFlowEdge } from '../../api/Storage';
import {
  endPropertiesToString, generalizationSetToString, relationshipMeta, type UMLAssociationEnd, type UMLRelationship,
} from '../../api/Uml';
import { MARKER, markerUrl } from './markerIds';
import { getEdgeParams, getNodeIntersection, getSelfLoop, type XY } from './Utils';

/** Marker at the target end, determined by the relationship kind. */
function targetMarker(r: UMLRelationship): string | undefined {
  switch (r.kind) {
    case 'generalization':
    case 'realization': return MARKER.triangle;
    case 'aggregation': return MARKER.diamond;
    case 'composition': return MARKER.diamondFilled;
    case 'containment': return MARKER.containment;
    case 'dependency':
    case 'usage': return MARKER.arrow;
    case 'association': return navMarker(r.target);
    default: return undefined;
  }
}

/** Marker at the source end (navigability of association-like relationships). */
function sourceMarker(r: UMLRelationship): string | undefined {
  return relationshipMeta(r.kind).hasEnds ? navMarker(r.source) : undefined;
}

function navMarker(end: UMLAssociationEnd): string | undefined {
  if (end.navigability === 'navigable') return MARKER.arrow;
  if (end.navigability === 'nonNavigable') return MARKER.cross;
  return undefined;
}

function endText(end: UMLAssociationEnd) {
  const role = end.role?.trim() ? `${end.visibility ?? ''}${end.role.trim()}` : undefined;
  const mult = end.multiplicity?.trim() || undefined;
  const props = endPropertiesToString(end);
  return { role, mult, props };
}

const labelBase: CSSProperties = {
  position: 'absolute',
  pointerEvents: 'none',
  whiteSpace: 'nowrap',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: 11,
  lineHeight: 1.2,
  color: 'var(--uml-text)',
  background: 'var(--uml-bg)',
  padding: '0 3px',
  borderRadius: 2,
};

type Anchor = { x: XY; ax: number; ay: number };

/** Label anchored so that it grows away from the line (ax/ay are -1, -0.5 or 0 in units of its own size). */
function Label({ at, children }: { at: XY | Anchor; children: React.ReactNode }) {
  const a: Anchor = 'ax' in at ? at : { x: at, ax: -0.5, ay: -0.5 };
  return (
    <div className="nodrag nopan"
      style={{ ...labelBase, transform: `translate(${a.ax * 100}%, ${a.ay * 100}%) translate(${a.x.x}px, ${a.x.y}px)` }}>
      {children}
    </div>
  );
}

const anchorFor = (v: number) => (v > 0.35 ? 0 : v < -0.35 ? -1 : -0.5);

/** Role/multiplicity positions next to an endpoint, on opposite sides of the line. */
function endPositions(end: XY, other: XY): { role: Anchor; mult: Anchor } {
  const dx = other.x - end.x;
  const dy = other.y - end.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Perpendicular, flipped so the role prefers to sit above / left of the line.
  let nx = -uy;
  let ny = ux;
  if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
  const along = 8;
  const side = 5;
  // Anchor each label so it grows away from both the node (along u) and the line (along ±n).
  const at = (sign: number): Anchor => ({
    x: { x: end.x + ux * along + sign * nx * side, y: end.y + uy * along + sign * ny * side },
    ax: anchorFor(ux + sign * nx),
    ay: anchorFor(uy + sign * ny),
  });
  return { role: at(1), mult: at(-1) };
}

/** Point `dist` px from `end` towards `other`. */
function along(end: XY, other: XY, dist: number): XY {
  const dx = other.x - end.x;
  const dy = other.y - end.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: end.x + (dx / len) * dist, y: end.y + (dy / len) * dist };
}

function UMLEdge({ id, source, target, data, selected, style }: EdgeProps<UMLFlowEdge>) {
  const sourceNode = useInternalNode(source);
  const targetNode = useInternalNode(target);
  const assocClassNode = useInternalNode(data?.associationClassId ?? '');
  const setName = data?.kind === 'generalization' ? data.generalizationSet?.name.trim() : undefined;
  // A generalization set is labelled once, on its first member.
  const isFirstOfSet = useStore(st => !!setName && st.edges.find(e => {
    const d = e.data as UMLRelationship | undefined;
    return e.target === target && d?.kind === 'generalization' && d.generalizationSet?.name.trim() === setName;
  })?.id === id);
  if (!sourceNode || !targetNode || !data) return null;

  const meta = relationshipMeta(data.kind);
  let path: string;
  let s: XY;
  let t: XY;
  let mid: XY;
  if (source === target) {
    const loop = getSelfLoop(sourceNode);
    path = loop.path;
    s = { x: loop.sx, y: loop.sy };
    t = { x: loop.tx, y: loop.ty };
    mid = { x: loop.labelX, y: loop.labelY - 12 };
  } else {
    const p = getEdgeParams(sourceNode, targetNode);
    s = { x: p.sx, y: p.sy };
    t = { x: p.tx, y: p.ty };
    path = `M ${s.x} ${s.y} L ${t.x} ${t.y}`;
    mid = { x: (s.x + t.x) / 2, y: (s.y + t.y) / 2 };
  }

  const sm = sourceMarker(data);
  const tm = targetMarker(data);
  const stroke = selected ? 'var(--uml-accent)' : 'var(--uml-line)';

  const keyword = data.stereotype?.trim() || meta.keyword;
  const name = data.name?.trim() ? `${data.isDerived ? '/' : ''}${data.name.trim()}` : data.isDerived ? '/' : undefined;
  const constraint = data.constraint?.trim() ? `{${data.constraint.trim()}}` : undefined;
  const otherOf = (end: XY) => (source === target ? (end === s ? { x: s.x, y: s.y - 60 } : { x: t.x + 60, y: t.y }) : end === s ? t : s);

  // Association class: dashed line from the middle of the association to the class.
  let acPath: string | undefined;
  if (assocClassNode && meta.hasEnds) {
    const p = getNodeIntersection(assocClassNode, { measured: { width: 1, height: 1 }, internals: { positionAbsolute: mid } });
    acPath = `M ${mid.x} ${mid.y} L ${p.x} ${p.y}`;
  }
  // Ownership dot: placed just beyond the decoration drawn at that end so it stays visible.
  const decorationLength = (marker?: string) => {
    switch (marker) {
      case MARKER.arrow: return 20;
      case MARKER.cross: return 28;
      case MARKER.diamond:
      case MARKER.diamondFilled: return 30;
      case MARKER.triangle:
      case MARKER.containment: return 24;
      default: return 5;
    }
  };
  const dots = meta.hasEnds
    ? ([[data.source, s, sm], [data.target, t, tm]] as const)
      .filter(([end]) => end.ownedByOpposite)
      .map(([, at, marker]) => along(at, otherOf(at), decorationLength(marker)))
    : [];
  const setLabel = isFirstOfSet && data.generalizationSet ? generalizationSetToString(data.generalizationSet) : undefined;
  const setPos = setLabel ? endPositions(t, otherOf(t)).role : undefined;
  if (setPos) setPos.x = along(t, otherOf(t), 40);
  const towardsRight = source === target || t.x >= s.x;
  const showEnds = meta.hasEnds;
  const src = endText(data.source);
  const tgt = endText(data.target);
  // For self loops, sample a point on the curve instead of the straight line.
  const sp = showEnds ? endPositions(s, source === target ? { x: s.x, y: s.y - 60 } : t) : undefined;
  const tp = showEnds ? endPositions(t, source === target ? { x: t.x + 60, y: t.y } : s) : undefined;

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        interactionWidth={18}
        markerStart={sm ? markerUrl(sm, !!selected) : undefined}
        markerEnd={tm ? markerUrl(tm, !!selected) : undefined}
        style={{
          ...style,
          stroke,
          strokeWidth: selected ? 2 : 1.4,
          strokeDasharray: meta.dashed ? '7 5' : undefined,
          fill: 'none',
        }}
      />
      {acPath && (
        <path d={acPath} fill="none" stroke={stroke} strokeWidth={1.4} strokeDasharray="7 5" className="react-flow__edge-path" style={{ stroke }} />
      )}
      {dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={3.5} fill={stroke} />)}
      <EdgeLabelRenderer>
        {(keyword || name || constraint) && (
          <Label at={mid}>
            <div style={{ textAlign: 'center' }}>
              {keyword && <div>«{keyword}»</div>}
              {name && (
                <div style={{ fontWeight: 600 }}>
                  {data.showReadingDirection && !towardsRight && '◀ '}
                  {name}
                  {data.showReadingDirection && towardsRight && ' ▶'}
                </div>
              )}
              {constraint && <div>{constraint}</div>}
            </div>
          </Label>
        )}
        {sp && src.role && <Label at={sp.role}>{src.role}</Label>}
        {sp && (src.mult || src.props) && <Label at={sp.mult}>{src.mult}{src.mult && src.props && <br />}{src.props}</Label>}
        {tp && tgt.role && <Label at={tp.role}>{tgt.role}</Label>}
        {tp && (tgt.mult || tgt.props) && <Label at={tp.mult}>{tgt.mult}{tgt.mult && tgt.props && <br />}{tgt.props}</Label>}
        {setLabel && setPos && <Label at={setPos}><span style={{ fontStyle: 'italic' }}>{setLabel}</span></Label>}
      </EdgeLabelRenderer>
    </>
  );
}

export default memo(UMLEdge);
