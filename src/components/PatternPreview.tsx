import type { Pattern } from '../api/Patterns';

const BOX = { w: 118, h: 40, gx: 150, gy: 82 };

/** A small drawing of the pattern: boxes on the grid and the kinds of lines between them. */
export default function PatternPreview({ p }: { p: Pattern }) {
  const cols = Math.max(...p.elements.map(e => e.col)) + 1;
  const rows = Math.max(...p.elements.map(e => e.row)) + 1;
  const pos = new Map(p.elements.map(e => [e.key, { x: 10 + e.col * BOX.gx, y: 10 + e.row * BOX.gy, e }]));
  const w = 20 + (cols - 1) * BOX.gx + BOX.w, h = 20 + (rows - 1) * BOX.gy + BOX.h;
  // The point where the line from a box centre towards (tx, ty) leaves the box.
  const edgePoint = (x: number, y: number, tx: number, ty: number) => {
    const cx = x + BOX.w / 2, cy = y + BOX.h / 2, dx = tx - cx, dy = ty - cy;
    const k = Math.min(Math.abs(dx) > 0.01 ? BOX.w / 2 / Math.abs(dx) : Infinity, Math.abs(dy) > 0.01 ? BOX.h / 2 / Math.abs(dy) : Infinity);
    return { x: cx + dx * k, y: cy + dy * k };
  };
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-[34rem]" style={{ maxHeight: 260 }} role="img" aria-label={`Structure of ${p.name}`}>
      <defs>
        <marker id="pp-tri" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 Z" fill="var(--ui-surface)" stroke="currentColor" strokeWidth="1" />
        </marker>
        <marker id="pp-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10" fill="none" stroke="currentColor" strokeWidth="1.2" />
        </marker>
        <marker id="pp-dia" viewBox="0 0 14 10" refX="13" refY="5" markerWidth="12" markerHeight="9" orient="auto-start-reverse">
          <path d="M0 5 L7 0 L14 5 L7 10 Z" fill="var(--ui-surface)" stroke="currentColor" strokeWidth="1" />
        </marker>
        <marker id="pp-dia-filled" viewBox="0 0 14 10" refX="13" refY="5" markerWidth="12" markerHeight="9" orient="auto-start-reverse">
          <path d="M0 5 L7 0 L14 5 L7 10 Z" fill="currentColor" stroke="currentColor" strokeWidth="1" />
        </marker>
      </defs>
      {p.relationships.map((r, i) => {
        const a = pos.get(r.s)!, b = pos.get(r.t)!;
        const s = edgePoint(a.x, a.y, b.x + BOX.w / 2, b.y + BOX.h / 2);
        const t = edgePoint(b.x, b.y, a.x + BOX.w / 2, a.y + BOX.h / 2);
        const dashed = r.kind === 'realization' || r.kind === 'dependency' || r.kind === 'usage' || r.kind === 'anchor';
        const marker = r.kind === 'generalization' || r.kind === 'realization' ? 'url(#pp-tri)' : r.kind === 'aggregation' ? 'url(#pp-dia)' : r.kind === 'composition' ? 'url(#pp-dia-filled)'
          : r.kind === 'dependency' || r.kind === 'usage' || r.nav ? 'url(#pp-arrow)' : undefined;
        return <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke="currentColor" strokeWidth="1.1" strokeDasharray={dashed ? '4 3' : undefined} markerEnd={marker} className="text-[var(--ui-muted)]" />;
      })}
      {p.elements.map(e => {
        const { x, y } = pos.get(e.key)!;
        const note = e.note !== undefined;
        return (
          <g key={e.key}>
            <rect x={x} y={y} width={BOX.w} height={BOX.h} rx={note ? 0 : 3} fill={note ? 'color-mix(in srgb, var(--ui-warning) 12%, var(--ui-surface))' : 'var(--ui-surface)'}
              stroke="var(--ui-border-strong)" strokeDasharray={note ? '3 2' : undefined} />
            {!note && e.kind === 'interface' && <text x={x + BOX.w / 2} y={y + 13} textAnchor="middle" fontSize="8.5" fill="var(--ui-muted)">«interface»</text>}
            <text x={x + BOX.w / 2} y={y + (note ? 23 : e.kind === 'interface' ? 28 : 24)} textAnchor="middle" fontSize={note ? 9 : 11}
              fontStyle={e.abstract ? 'italic' : undefined} fontWeight={note ? 400 : 600} fill="var(--ui-text)">{note ? 'note' : e.name}</text>
          </g>
        );
      })}
    </svg>
  );
}

