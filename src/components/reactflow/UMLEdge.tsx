import { BaseEdge, EdgeLabelRenderer, useInternalNode, useStore, type EdgeProps, type InternalNode, type ReactFlowState } from '@xyflow/react';
import { memo, type CSSProperties } from 'react';
import type { UMLFlowEdge } from '../../api/Storage';
import {
  endPropertiesToString, isAssociationLike, relationshipMeta, transitionLabel, type UMLAssociationEnd, type UMLRelationship,
} from '../../api/Uml';
import { useAnalysis, useDiagramKind } from './DiagramContext';
import { SEQUENCE_LAYOUT, messageRanks } from '../../api/Diagrams';
import { MARKER, markerUrl } from './markerIds';
import { getEdgeParams, getNodeIntersection, getParallelEdgeParams, getSelfLoop, type XY } from './Utils';

/** Marker at the target end, determined by the relationship kind. */
function targetMarker(r: UMLRelationship): string | undefined {
  switch (r.kind) {
    case 'generalization':
    case 'realization': return MARKER.triangle;
    case 'aggregation': return MARKER.diamond;
    case 'composition': return MARKER.diamondFilled;
    case 'containment': return MARKER.containment;
    case 'dependency':
    case 'usage':
    case 'include':
    case 'extend':
    case 'deployment':
    case 'controlFlow':
    case 'objectFlow':
    case 'transition':
    case 'flow': return MARKER.arrow;
    case 'extension': return MARKER.triangleFilled;
    case 'association':
    case 'link':
    case 'connector':
    case 'communicationPath': return navMarker(r.target);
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

type Side = 'top' | 'bottom' | 'left' | 'right';

/** The border of `node` that the point `p` (an edge endpoint) lies on. */
function borderSide(node: InternalNode, p: XY): Side {
  const { x, y } = node.internals.positionAbsolute;
  const w = node.measured.width ?? 0;
  const h = node.measured.height ?? 0;
  const d: Record<Side, number> = { top: Math.abs(p.y - y), bottom: Math.abs(p.y - (y + h)), left: Math.abs(p.x - x), right: Math.abs(p.x - (x + w)) };
  return (Object.keys(d) as Side[]).reduce((a, b) => (d[a] <= d[b] ? a : b));
}

const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));
/** Gap between a label and the node border. */
const GAP = 5;
/** Gap between a label and the line (clears arrow heads and diamonds). */
const OFFSET = 9;
/** How far from the border the line is sampled to find out which way it leans. */
const SAMPLE = 22;

/**
 * Role/multiplicity positions next to an endpoint, one on each side of the line.
 * Labels always grow away from the border the line leaves, so a multi-line label
 * (e.g. multiplicity + {ordered, id}) never slides under the node.
 */
function endPositions(end: XY, other: XY, side: Side): { role: Anchor; mult: Anchor } {
  const dx = other.x - end.x;
  const dy = other.y - end.y;
  if (side === 'top' || side === 'bottom') {
    const out = side === 'top' ? -1 : 1;
    // Where the line is a little way out from the border: labels are placed beside that stretch.
    const lx = end.x + clamp(Math.abs(dy) > 0.5 ? (dx * SAMPLE) / Math.abs(dy) : Math.sign(dx) * 40, 40);
    const y = end.y + out * GAP;
    const ay = side === 'top' ? -1 : 0;
    return {
      role: { x: { x: Math.min(end.x, lx) - OFFSET, y }, ax: -1, ay },
      mult: { x: { x: Math.max(end.x, lx) + OFFSET, y }, ax: 0, ay },
    };
  }
  const out = side === 'left' ? -1 : 1;
  const ly = end.y + clamp(Math.abs(dx) > 0.5 ? (dy * SAMPLE) / Math.abs(dx) : Math.sign(dy) * 30, 30);
  const x = end.x + out * GAP;
  const ax = side === 'left' ? -1 : 0;
  return {
    role: { x: { x, y: Math.min(end.y, ly) - OFFSET / 2 }, ax, ay: -1 },
    mult: { x: { x, y: Math.max(end.y, ly) + OFFSET / 2 }, ax, ay: 0 },
  };
}

/** Point `dist` px from `end` towards `other`. */
function along(end: XY, other: XY, dist: number): XY {
  const dx = other.x - end.x;
  const dy = other.y - end.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: end.x + (dx / len) * dist, y: end.y + (dy / len) * dist };
}

/** Rank of this message in interaction order (`order`, then creation order). */
const messageRank = (id: string) => (st: ReactFlowState) => messageRanks(st.edges as { id: string; data?: UMLRelationship }[]).get(id) ?? -1;

/** Index of this message among messages between the same two lifelines (communication diagrams stack their labels). */
const parallelIndex = (id: string, a: string, b: string) => (st: ReactFlowState) => st.edges
  .filter(e => (e.data as UMLRelationship | undefined)?.kind === 'message' && ((e.source === a && e.target === b) || (e.source === b && e.target === a)))
  .findIndex(e => e.id === id);

/**
 * Position of this edge among all edges between the same two nodes ("index/count"; a string so the
 * selector result compares by value). Such parallel edges are drawn side by side.
 */
const pairInfo = (id: string, a: string, b: string) => (st: ReactFlowState) => {
  const list = st.edges.filter(e => (e.source === a && e.target === b) || (e.source === b && e.target === a));
  return `${list.findIndex(e => e.id === id)}/${list.length}`;
};
const PARALLEL_GAP = 26;

/** Vertical layout of sequence diagrams (shared with the StarUML export). */
const SEQ_HEAD = SEQUENCE_LAYOUT.head;
const SEQ_FIRST = SEQUENCE_LAYOUT.first;
const SEQ_STEP = SEQUENCE_LAYOUT.step;

function SequenceMessage({ id, data, sourceNode, targetNode, selected, rank }: {
  id: string; data: UMLRelationship; sourceNode: InternalNode; targetNode: InternalNode; selected: boolean; rank: number;
}) {
  const stroke = selected ? 'var(--uml-accent)' : 'var(--uml-line)';
  const sp = sourceNode.internals.positionAbsolute;
  const tp = targetNode.internals.positionAbsolute;
  const sx = sp.x + (sourceNode.measured.width ?? 0) / 2;
  const tx = tp.x + (targetNode.measured.width ?? 0) / 2;
  const y = Math.max(sp.y, tp.y) + SEQ_HEAD + SEQ_FIRST + Math.max(0, rank) * SEQ_STEP;
  const sort = data.messageSort ?? 'synchCall';
  const self = sourceNode.id === targetNode.id;
  const dir = tx >= sx ? 1 : -1;
  // A create message ends at the head of the created lifeline.
  const endX = sort === 'createMessage' && !self ? tx - dir * ((targetNode.measured.width ?? 0) / 2) : tx;
  const path = self ? `M ${sx} ${y} H ${sx + 36} V ${y + 18} H ${sx + 2}` : `M ${sx} ${y} L ${endX} ${y}`;
  const dashed = sort === 'reply' || sort === 'createMessage';
  const marker = sort === 'synchCall' || sort === 'deleteMessage' ? MARKER.arrowFilled : MARKER.arrow;
  const label = [sort === 'createMessage' && !data.name?.trim() ? '«create»' : undefined, data.name?.trim()].filter(Boolean).join(' ');
  const labelAt = self ? { x: sx + 42, y: y - 2 } : { x: (sx + endX) / 2, y: y - 3 };
  return (
    <>
      <BaseEdge id={id} path={path} interactionWidth={14} markerEnd={markerUrl(marker, selected)}
        style={{ stroke, strokeWidth: selected ? 2 : 1.4, strokeDasharray: dashed ? '6 4' : undefined, fill: 'none' }} />
      {sort === 'deleteMessage' && !self && (
        <path d={`M ${tx - 9} ${y - 9} L ${tx + 9} ${y + 9} M ${tx + 9} ${y - 9} L ${tx - 9} ${y + 9}`} stroke={stroke} strokeWidth={2} />
      )}
      {label && (
        <EdgeLabelRenderer>
          <Label at={{ x: labelAt, ax: self ? 0 : -0.5, ay: -1 }}>{label}</Label>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

function UMLEdge(props: EdgeProps<UMLFlowEdge>) {
  const diagram = useDiagramKind();
  const sourceNode = useInternalNode(props.source);
  const targetNode = useInternalNode(props.target);
  const isMessage = props.data?.kind === 'message';
  const rank = useStore(messageRank(props.id));
  const parallel = useStore(parallelIndex(props.id, props.source, props.target));
  const pair = useStore(pairInfo(props.id, props.source, props.target));
  if (!sourceNode || !targetNode || !props.data) return null;
  if (isMessage && diagram === 'sequence') {
    return <SequenceMessage id={props.id} data={props.data} sourceNode={sourceNode} targetNode={targetNode} selected={!!props.selected} rank={rank} />;
  }
  return <GeneralEdge {...props} sourceNode={sourceNode} targetNode={targetNode} rank={rank} parallel={parallel} pair={pair} />;
}

function GeneralEdge({ id, source, target, data, selected, style, sourceNode, targetNode, rank, parallel, pair }: EdgeProps<UMLFlowEdge> & {
  sourceNode: InternalNode; targetNode: InternalNode; rank: number; parallel: number; pair: string;
}) {
  const assocClassNode = useInternalNode(data?.associationClassId ?? '');
  // OOA: navigability, ownership and end visibility are design decisions and are not shown.
  const analysis = useAnalysis();
  if (!data) return null;

  const meta = relationshipMeta(data.kind);
  let path: string;
  let s: XY;
  let t: XY;
  /** Outward unit normal of a parallel edge: its label is placed on that side. */
  let outward: XY | undefined;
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
    // Parallel edges (e.g. transitions back and forth) are shifted sideways so they don't overlap;
    // they still start and end on the node borders. Communication messages share one line on purpose
    // (the link) and stack their labels instead.
    const [index, count] = pair.split('/').map(Number);
    if (count > 1 && data.kind !== 'message') {
      // The same side for both directions: measured from the node with the smaller id.
      const q = getParallelEdgeParams(sourceNode, targetNode, index, count, PARALLEL_GAP, source > target);
      s = { x: q.sx, y: q.sy };
      t = { x: q.tx, y: q.ty };
      if (q.offset !== 0) outward = { x: q.normal.x * Math.sign(q.offset), y: q.normal.y * Math.sign(q.offset) };
    }
    path = `M ${s.x} ${s.y} L ${t.x} ${t.y}`;
    mid = { x: (s.x + t.x) / 2, y: (s.y + t.y) / 2 };
    // ER: the cardinality is written beside the line, near the entity.
    if (data.kind === 'erLink') {
      const kindOf = (n: InternalNode) => (n.data as { kind?: string } | undefined)?.kind;
      const [e, o] = kindOf(targetNode) === 'entity' ? [t, s] : kindOf(sourceNode) === 'entity' ? [s, t] : [mid, mid];
      if (e !== mid) {
        const len = Math.hypot(o.x - e.x, o.y - e.y) || 1;
        const p0 = along(e, o, Math.min(26, len / 3));
        const nx = -(o.y - e.y) / len;
        const ny = (o.x - e.x) / len;
        // Put the label on the upper / right side of the line.
        const flip = ny > 0 || (ny === 0 && nx < 0) ? -1 : 1;
        outward = { x: nx * flip, y: ny * flip };
        mid = { x: p0.x + outward.x * 4, y: p0.y + outward.y * 4 };
      }
    }
  }

  const isCommMessage = data.kind === 'message';
  const shown = analysis && relationshipMeta(data.kind).hasEnds
    ? { ...data, source: { ...data.source, navigability: undefined, visibility: undefined, ownedByOpposite: undefined }, target: { ...data.target, navigability: undefined, visibility: undefined, ownedByOpposite: undefined } }
    : data;
  const sm = isCommMessage ? undefined : sourceMarker(shown);
  const tm = isCommMessage ? undefined : targetMarker(shown);
  const stroke = selected ? 'var(--uml-accent)' : 'var(--uml-line)';

  const keyword = data.stereotype?.trim() || meta.keyword;
  let name = data.name?.trim() ? `${data.isDerived ? '/' : ''}${data.name.trim()}` : data.isDerived ? '/' : undefined;
  const guard = data.guard?.trim() ? `[${data.guard.trim()}]` : undefined;
  if (data.kind === 'transition') name = transitionLabel(data);
  else if (data.kind === 'controlFlow' || data.kind === 'objectFlow') name = [guard, name].filter(Boolean).join(' ') || undefined;
  else if (data.kind === 'extend' && guard) name = [name, `{condition: ${data.guard!.trim()}}`].filter(Boolean).join(' ');
  const constraint = data.constraint?.trim() ? `{${data.constraint.trim()}}` : undefined;
  // Communication diagrams: "1: name" with an arrow pointing in the message's direction.
  const commArrow = isCommMessage ? Math.atan2(t.y - s.y, t.x - s.x) : 0;
  if (isCommMessage) name = `${rank + 1}: ${data.name?.trim() || 'message'}`;
  if (isCommMessage && parallel > 0) mid = { x: mid.x, y: mid.y + parallel * 18 };
  const otherOf = (end: XY) => (source === target ? (end === s ? { x: s.x, y: s.y - 60 } : { x: t.x + 60, y: t.y }) : end === s ? t : s);

  // Association class: dashed line from the middle of the association to the class.
  let acPath: string | undefined;
  if (assocClassNode && isAssociationLike(data.kind)) {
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
    ? ([[shown.source, s, sm], [shown.target, t, tm]] as const)
      .filter(([end]) => end.ownedByOpposite)
      .map(([, at, marker]) => along(at, otherOf(at), decorationLength(marker)))
    : [];
  const showEnds = meta.hasEnds;
  const src = endText(shown.source);
  const tgt = endText(shown.target);
  // For self loops, sample a point on the curve instead of the straight line.
  const sp = showEnds ? endPositions(s, source === target ? { x: s.x, y: s.y - 60 } : t, borderSide(sourceNode, s)) : undefined;
  const tp = showEnds ? endPositions(t, source === target ? { x: t.x + 60, y: t.y } : s, borderSide(targetNode, t)) : undefined;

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
          strokeWidth: data.kind === 'erLink' && data.isTotal ? 4.6 : selected ? 2 : 1.4,
          strokeDasharray: meta.dashed ? '7 5' : undefined,
          fill: 'none',
        }}
      />
      {data.kind === 'erLink' && data.isTotal && (
        // Total participation: a double line (the background colour cuts the thick stroke in two).
        <path d={path} fill="none" stroke="var(--uml-bg)" strokeWidth={1.6} className="pointer-events-none" />
      )}
      {acPath && (
        <path d={acPath} fill="none" stroke={stroke} strokeWidth={1.4} strokeDasharray="7 5" className="react-flow__edge-path" style={{ stroke }} />
      )}
      {dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={3.5} fill={stroke} />)}
      <EdgeLabelRenderer>
        {(keyword || name || constraint) && (
          <Label at={outward
            ? { x: { x: mid.x + outward.x * 6, y: mid.y + outward.y * 6 }, ax: outward.x > 0.35 ? 0 : outward.x < -0.35 ? -1 : -0.5, ay: outward.y > 0.35 ? 0 : outward.y < -0.35 ? -1 : -0.5 }
            : mid}>
            <div style={{ textAlign: 'center' }}>
              {keyword && <div>«{keyword}»</div>}
              {name && (
                <div style={{ fontWeight: data.kind === 'link' ? 400 : 600, textDecoration: data.kind === 'link' ? 'underline' : undefined }}>
                  {name}
                  {isCommMessage && (
                    <svg width="16" height="10" viewBox="0 0 16 10" style={{ display: 'inline-block', marginLeft: 4, verticalAlign: 'middle', transform: `rotate(${commArrow}rad)` }}>
                      <path d="M1 5h13M10 1.5 14 5l-4 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                    </svg>
                  )}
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
      </EdgeLabelRenderer>
    </>
  );
}

export default memo(UMLEdge);
