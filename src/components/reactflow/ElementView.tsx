import { NodeResizeControl, NodeResizer, ResizeControlVariant, useReactFlow, type NodeProps } from '@xyflow/react';
import StructogramBody from './StructogramView';
import { memo, type CSSProperties, type ReactNode } from 'react';
import type { ElementNode } from '../../api/Storage';
import { bodyLines, elementMeta, parseTimeline, stereotypeLabel, typedName, type UMLElement } from '../../api/Uml';
import { ConnectHandles } from './ClassView';
import { useDiagramKind } from './DiagramContext';

/**
 * UML 2.5 notation for the elements of the non-class diagrams. Shapes are drawn with plain
 * borders and SVG in the theme's line colour; the selected element uses the accent colour.
 */

const mono = 'font-mono text-xs leading-5 text-[var(--uml-text)]';

function Keyword({ children }: { children: ReactNode }) {
  return <div className="text-[11px] leading-4">{children}</div>;
}

function Name({ data, underline, bold = true }: { data: UMLElement; underline?: boolean; bold?: boolean }) {
  const text = typedName(data.name, elementMeta(data.kind).typed ? data.type : undefined, data.kind === 'part' ? data.multiplicity : undefined);
  return (
    <div className={`${bold ? 'font-bold' : ''} ${underline ? 'underline' : ''} ${data.isAbstract ? 'italic' : ''} break-words`}>
      {text || ' '}
    </div>
  );
}

/** Box with an optional stereotype line, name and body compartment (component, artifact, stereotype, object, …). */
function Box({ data, line, keyword, icon, underline, dashed, rounded, children }: {
  data: UMLElement; line: string; keyword?: string; icon?: ReactNode; underline?: boolean; dashed?: boolean; rounded?: boolean; children?: ReactNode;
}) {
  const stereo = stereotypeLabel([keyword, data.stereotype].filter(Boolean).join(', '));
  return (
    <div className={`relative flex h-full w-full flex-col border bg-[var(--uml-node-bg)] ${mono} ${rounded ? 'rounded-xl' : 'rounded-[3px]'}`}
      style={{ borderColor: line, borderStyle: dashed ? 'dashed' : 'solid' }}>
      {icon && <div className="absolute right-1.5 top-1.5">{icon}</div>}
      <div className={`flex flex-col items-center py-1.5 text-center ${icon ? 'px-7' : 'px-3'}`}>
        {stereo && <Keyword>{stereo}</Keyword>}
        <Name data={data} underline={underline} />
      </div>
      {children}
    </div>
  );
}

function Compartment({ lines, line }: { lines: string[]; line: string }) {
  if (lines.length === 0) return null;
  return (
    <div className="border-t px-2 py-1" style={{ borderColor: line }}>
      {lines.map((l, i) => <div key={i} className="whitespace-nowrap">{l}</div>)}
    </div>
  );
}

const ComponentIcon = ({ c }: { c: string }) => (
  <svg width="16" height="14" viewBox="0 0 16 14" fill="var(--uml-node-bg)" stroke={c} strokeWidth="1">
    <rect x="3.5" y="0.5" width="12" height="13" /><rect x="0.5" y="2.5" width="6" height="3" /><rect x="0.5" y="8.5" width="6" height="3" />
  </svg>
);
const ArtifactIcon = ({ c }: { c: string }) => (
  <svg width="12" height="15" viewBox="0 0 12 15" fill="none" stroke={c} strokeWidth="1">
    <path d="M0.5 0.5h7l4 4v10h-11z" /><path d="M7.5 0.5v4h4" />
  </svg>
);

/** Frame with the operator/keyword in a pentagon at the top-left (combined fragment, ref). */
function Frame({ label, line, children, style }: { label: string; line: string; children?: ReactNode; style?: CSSProperties }) {
  return (
    <div className={`relative h-full w-full border ${mono}`} style={{ borderColor: line, ...style }}>
      <div className="absolute left-0 top-0 flex h-5 flex-row items-center border-b border-r bg-[var(--uml-node-bg)] pl-1.5 pr-3 font-bold"
        style={{ borderColor: line, clipPath: 'polygon(0 0, 100% 0, 100% 55%, calc(100% - 8px) 100%, 0 100%)' }}>
        {label}
      </div>
      {children}
    </div>
  );
}

function SequenceLifeline({ data, line }: { data: UMLElement; line: string }) {
  return (
    <div className={`flex h-full w-full flex-col items-center ${mono}`}>
      <div className="w-full shrink-0 border bg-[var(--uml-node-bg)] px-2 py-2 text-center" style={{ borderColor: line }}>
        {data.stereotype && <Keyword>{stereotypeLabel(data.stereotype)}</Keyword>}
        <Name data={data} />
      </div>
      <div className="grow border-l border-dashed" style={{ borderColor: line }} />
    </div>
  );
}

function TimingLifeline({ data, line }: { data: UMLElement; line: string }) {
  const states = bodyLines(data.body);
  const segments = parseTimeline(data.timeline);
  const total = segments.reduce((s, x) => s + x.duration, 0) || 1;
  const LABEL = 132;
  const rowH = 26;
  const top = 26;
  const h = top + Math.max(1, states.length) * rowH + 18;
  const width = 360;
  const yOf = (state: string) => {
    const i = states.indexOf(state);
    return top + (i < 0 ? 0 : i) * rowH + rowH / 2;
  };
  let x = 0;
  const pts: string[] = [];
  segments.forEach((seg, i) => {
    const y = yOf(seg.state);
    const x2 = x + (seg.duration / total) * width;
    if (i === 0) pts.push(`${x},${y}`); else pts.push(`${x},${y}`);
    pts.push(`${x2},${y}`);
    x = x2;
  });
  return (
    <div className={`flex h-full w-full flex-row border bg-[var(--uml-node-bg)] ${mono}`} style={{ borderColor: line }}>
      <div className="flex w-8 shrink-0 items-center justify-center border-r" style={{ borderColor: line }}>
        <div className="-rotate-90 whitespace-nowrap font-bold">{typedName(data.name, data.type)}</div>
      </div>
      <div className="flex shrink-0 flex-col border-r pt-[26px] text-right" style={{ borderColor: line, width: LABEL - 32 }}>
        {states.map(s => <div key={s} className="truncate px-1.5" style={{ height: rowH, lineHeight: `${rowH}px` }}>{s}</div>)}
      </div>
      <svg className="min-w-0 grow" viewBox={`-6 0 ${width + 12} ${h}`} preserveAspectRatio="none" height="100%">
        {states.map((s, i) => <line key={s} x1={0} x2={width} y1={top + i * rowH + rowH / 2} y2={top + i * rowH + rowH / 2} stroke={line} strokeOpacity={0.15} vectorEffect="non-scaling-stroke" />)}
        {pts.length > 1 && <polyline points={pts.join(' ')} fill="none" stroke={line} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />}
      </svg>
    </div>
  );
}

/** Outline drawn in a stretched 0–100 coordinate system behind centred text (flowchart symbols). */
function Outline({ points, line, children, className = '', extra }: { points: string; line: string; children: ReactNode; className?: string; extra?: ReactNode }) {
  return (
    <div className={`relative flex items-center justify-center text-center ${mono} ${className}`}>
      <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon points={points} fill="var(--uml-node-bg)" stroke={line} strokeWidth={1.2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {extra}
      </svg>
      <div className="relative whitespace-pre-wrap break-words">{children}</div>
    </div>
  );
}

function ElementShape({ data, line, width, height }: { data: UMLElement; line: string; width?: number; height?: number }) {
  const diagram = useDiagramKind();
  const filled = line;
  switch (data.kind) {
    case 'actor':
      return (
        <div className={`flex flex-col items-center gap-0.5 ${mono}`}>
          <svg width="36" height="58" viewBox="0 0 36 58" fill="var(--uml-node-bg)" stroke={line} strokeWidth="1.5" strokeLinecap="round">
            <circle cx="18" cy="9" r="7.5" /><path d="M18 16.5v20M4 24h28M18 36.5 6 56M18 36.5 30 56" fill="none" />
          </svg>
          {data.stereotype && <Keyword>{stereotypeLabel(data.stereotype)}</Keyword>}
          <div className={`max-w-40 text-center font-bold ${data.isAbstract ? 'italic' : ''}`}>{data.name || ' '}</div>
        </div>
      );
    case 'useCase': {
      const points = bodyLines(data.body);
      return (
        <div className={`flex min-h-16 min-w-40 flex-col items-center justify-center border bg-[var(--uml-node-bg)] px-6 py-3 text-center ${mono}`}
          style={{ borderColor: line, borderRadius: '50%' }}>
          {data.stereotype && <Keyword>{stereotypeLabel(data.stereotype)}</Keyword>}
          <div className={`font-bold ${data.isAbstract ? 'italic' : ''}`}>{data.name || ' '}</div>
          {points.length > 0 && (
            <div className="mt-1 border-t pt-0.5 text-[11px]" style={{ borderColor: line }}>
              <div className="italic opacity-70">extension points</div>
              {points.map((p, i) => <div key={i}>{p}</div>)}
            </div>
          )}
        </div>
      );
    }
    case 'subject':
      return (
        <div className={`h-full w-full border bg-[var(--uml-package-bg)]/40 p-2 text-center ${mono}`} style={{ borderColor: line }}>
          {data.stereotype && <Keyword>{stereotypeLabel(data.stereotype)}</Keyword>}
          <div className="font-bold">{data.name}</div>
        </div>
      );
    case 'partition':
      return (
        <div className={`flex h-full w-full flex-col border ${mono}`} style={{ borderColor: line }}>
          <div className="shrink-0 border-b bg-[var(--uml-node-bg)] px-2 py-1 text-center font-bold" style={{ borderColor: line }}>{data.name || ' '}</div>
          <div className="grow bg-[var(--uml-package-bg)]/30" />
        </div>
      );
    case 'initial':
      return <div className="h-6 w-6 rounded-full" style={{ background: filled }} />;
    case 'final':
      return (
        <div className="flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] bg-[var(--uml-node-bg)]" style={{ borderColor: line }}>
          <div className="h-[18px] w-[18px] rounded-full" style={{ background: filled }} />
        </div>
      );
    case 'flowFinal':
      return (
        <svg width="26" height="26" viewBox="0 0 26 26" fill="var(--uml-node-bg)" stroke={line} strokeWidth="1.5">
          <circle cx="13" cy="13" r="12" /><path d="M4.5 4.5l17 17M21.5 4.5l-17 17" />
        </svg>
      );
    case 'terminate':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" stroke={line} strokeWidth="2" strokeLinecap="round"><path d="M3 3l18 18M21 3 3 21" /></svg>
      );
    case 'junction':
      return <div className="h-4 w-4 rounded-full" style={{ background: filled }} />;
    case 'history':
      return (
        <div className={`flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] bg-[var(--uml-node-bg)] font-bold ${mono}`} style={{ borderColor: line }}>
          {data.isDeep ? 'H*' : 'H'}
        </div>
      );
    case 'decision':
      return (
        <svg width="36" height="36" viewBox="0 0 36 36" fill="var(--uml-node-bg)" stroke={line} strokeWidth="1.5"><path d="M18 1 35 18 18 35 1 18Z" /></svg>
      );
    case 'fork':
      return <div className="h-full w-full rounded-[1px]" style={{ background: filled }} />;
    case 'action':
      return (
        <div className={`flex min-h-12 min-w-28 max-w-64 items-center justify-center rounded-xl border bg-[var(--uml-node-bg)] px-4 py-2 text-center ${mono}`}
          style={{ borderColor: line }}>
          <div>
            {data.stereotype && <Keyword>{stereotypeLabel(data.stereotype)}</Keyword>}
            <div className="break-words">{data.name || ' '}</div>
          </div>
        </div>
      );
    case 'objectNode':
      return (
        <div className={`flex min-h-11 min-w-28 items-center justify-center border bg-[var(--uml-node-bg)] px-4 py-2 text-center ${mono}`} style={{ borderColor: line }}>
          <Name data={data} bold={false} />
        </div>
      );
    case 'sendSignal':
    case 'acceptEvent': {
      const poly = data.kind === 'sendSignal'
        ? 'polygon(0 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 0 100%)'
        : 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 18px 50%)';
      // Border drawn with an outer clipped layer (line colour) and an inner one (fill) inset by 1.5px.
      return (
        <div className="relative min-h-11 min-w-36" style={{ clipPath: poly, background: line }}>
          <div className={`absolute inset-[1.5px] flex items-center justify-center bg-[var(--uml-node-bg)] px-6 text-center ${mono}`} style={{ clipPath: poly }}>
            {data.name || ' '}
          </div>
          <div className={`invisible px-8 py-3 ${mono}`}>{data.name || ' '}</div>
        </div>
      );
    }
    case 'state': {
      const lines = bodyLines(data.body);
      return (
        <div className={`flex h-full w-full flex-col rounded-[14px] border bg-[var(--uml-node-bg)] ${mono}`} style={{ borderColor: line }}>
          <div className="px-3 py-1.5 text-center">
            {data.stereotype && <Keyword>{stereotypeLabel(data.stereotype)}</Keyword>}
            <div className="font-bold">{data.name || ' '}</div>
          </div>
          {lines.length > 0 && <Compartment lines={lines} line={line} />}
        </div>
      );
    }
    case 'component':
      return <Box data={data} line={line} keyword="component" icon={<ComponentIcon c={line} />} />;
    case 'artifact':
      return <Box data={data} line={line} keyword="artifact" icon={<ArtifactIcon c={line} />} />;
    case 'node': {
      const d = 12;
      return (
        <div className="relative h-full w-full" style={{ paddingTop: d, paddingRight: d }}>
          <svg className="absolute inset-0 overflow-visible" width="100%" height="100%" aria-hidden="true">
            <polygon points={`0,${d} ${d},0 ${(width ?? 0)},0 ${(width ?? 0) - d},${d}`} fill="var(--uml-node-bg)" stroke={line} />
            <polygon points={`${(width ?? 0) - d},${d} ${width ?? 0},0 ${width ?? 0},${(height ?? 0) - d} ${(width ?? 0) - d},${height ?? 0}`} fill="var(--uml-node-bg)" stroke={line} />
          </svg>
          <div className={`relative h-full w-full border bg-[var(--uml-node-bg)] px-3 py-1.5 text-center ${mono}`} style={{ borderColor: line }}>
            {data.stereotype && <Keyword>{stereotypeLabel(data.stereotype)}</Keyword>}
            <div className="font-bold">{data.name || ' '}</div>
          </div>
        </div>
      );
    }
    case 'port':
      return (
        <div className={`relative h-5 w-5 border bg-[var(--uml-node-bg)] ${mono}`} style={{ borderColor: line }}>
          <div className="absolute left-6 top-3 whitespace-nowrap">{typedName(data.name, data.type)}</div>
        </div>
      );
    case 'part':
      return (
        <div className={`flex min-h-12 min-w-32 items-center justify-center border bg-[var(--uml-node-bg)] px-4 py-2 text-center ${mono}`} style={{ borderColor: line }}>
          <Name data={data} />
        </div>
      );
    case 'collaboration':
      return (
        <div className={`flex h-full w-full items-center justify-center border border-dashed bg-[var(--uml-node-bg)] text-center ${mono}`}
          style={{ borderColor: line, borderRadius: '50%' }}>
          <Name data={data} />
        </div>
      );
    case 'object':
      return (
        <div className={`min-w-36 border bg-[var(--uml-node-bg)] ${mono}`} style={{ borderColor: line }}>
          <div className="px-3 py-1.5 text-center">
            {data.stereotype && <Keyword>{stereotypeLabel(data.stereotype)}</Keyword>}
            <Name data={data} underline />
          </div>
          <Compartment lines={bodyLines(data.body)} line={line} />
        </div>
      );
    case 'lifeline':
      if (diagram === 'sequence') return <SequenceLifeline data={data} line={line} />;
      return (
        <div className={`flex h-full w-full flex-col items-center justify-center border bg-[var(--uml-node-bg)] px-3 py-2 text-center ${mono}`} style={{ borderColor: line }}>
          {data.stereotype && <Keyword>{stereotypeLabel(data.stereotype)}</Keyword>}
          <Name data={data} />
        </div>
      );
    case 'fragment': {
      const guards = bodyLines(data.body);
      return (
        <Frame label={data.operator ?? 'alt'} line={line} style={{ background: 'transparent' }}>
          {guards.map((g, i) => (
            <div key={i} className="absolute left-0 right-0 px-2 pt-0.5"
              style={{ top: `${(i / guards.length) * 100}%`, borderTop: i > 0 ? `1px dashed ${line}` : undefined, paddingTop: i === 0 ? 22 : 2 }}>
              [{g}]
            </div>
          ))}
        </Frame>
      );
    }
    case 'interactionUse':
      return (
        <Frame label="ref" line={line} style={{ background: 'var(--uml-node-bg)' }}>
          <div className="flex h-full w-full items-center justify-center px-3 pt-4 text-center font-bold">{data.name || ' '}</div>
        </Frame>
      );
    case 'timingLifeline':
      return <TimingLifeline data={data} line={line} />;
    case 'stereotype':
      return (
        <Box data={data} line={line} keyword="stereotype">
          <Compartment lines={bodyLines(data.body)} line={line} />
        </Box>
      );
    case 'metaclass':
      return <Box data={data} line={line} keyword="metaclass" />;
    // ---- Program flowchart, DIN 66001
    case 'terminator':
      return (
        <div className={`flex min-h-11 min-w-32 items-center justify-center rounded-full border bg-[var(--uml-node-bg)] px-6 py-2 text-center ${mono}`} style={{ borderColor: line }}>
          {data.name || '\u00a0'}
        </div>
      );
    case 'process':
      return (
        <div className={`flex min-h-12 min-w-36 max-w-72 items-center justify-center border bg-[var(--uml-node-bg)] px-4 py-2 text-center whitespace-pre-wrap ${mono}`} style={{ borderColor: line }}>
          {data.name || '\u00a0'}
        </div>
      );
    case 'subroutine':
      return (
        <div className={`flex min-h-12 min-w-36 max-w-72 border bg-[var(--uml-node-bg)] ${mono}`} style={{ borderColor: line }}>
          <div className="mx-2 flex grow items-center justify-center border-x px-3 py-2 text-center whitespace-pre-wrap" style={{ borderColor: line }}>{data.name || '\u00a0'}</div>
        </div>
      );
    case 'branch':
      return <Outline points="50,0 100,50 50,100 0,50" line={line} className="h-full w-full px-[18%] py-[14%]">{data.name}</Outline>;
    case 'io':
      return <Outline points="12,0 100,0 88,100 0,100" line={line} className="min-h-12 min-w-40 max-w-72 px-9 py-3">{data.name || '\u00a0'}</Outline>;
    case 'loopStart':
      return <Outline points="8,0 92,0 100,28 100,100 0,100 0,28" line={line} className="min-h-12 min-w-40 max-w-72 px-5 pb-2 pt-3">{data.name || '\u00a0'}</Outline>;
    case 'loopEnd':
      return <Outline points="0,0 100,0 100,72 92,100 8,100 0,72" line={line} className="min-h-12 min-w-40 max-w-72 px-5 pb-3 pt-2">{data.name || '\u00a0'}</Outline>;
    case 'connector':
      return (
        <div className={`flex h-[34px] w-[34px] items-center justify-center rounded-full border bg-[var(--uml-node-bg)] ${mono}`} style={{ borderColor: line }}>
          {data.name}
        </div>
      );
    // ---- Entity-relationship model, Chen notation
    case 'entity':
      // Weak entity: double rectangle.
      return (
        <div className={`relative flex min-h-12 min-w-32 max-w-72 items-center justify-center border bg-[var(--uml-node-bg)] px-5 py-2 text-center font-bold ${mono}`} style={{ borderColor: line }}>
          {data.isWeak && <div className="pointer-events-none absolute inset-[3px] border" style={{ borderColor: line }} />}
          <span className="relative break-words">{data.name || '\u00a0'}</span>
        </div>
      );
    case 'erRelationship':
      // Identifying relationship of a weak entity: double diamond.
      return (
        <Outline points="50,0 100,50 50,100 0,50" line={line} className="h-full w-full px-[20%] py-[16%]"
          extra={data.isWeak ? <polygon points="50,9 91,50 50,91 9,50" fill="none" stroke={line} strokeWidth={1.2} vectorEffect="non-scaling-stroke" /> : undefined}>
          {data.name}
        </Outline>
      );
    case 'erAttribute':
      // Key: underlined; multi-valued: double ellipse; derived: dashed ellipse.
      return (
        <div className={`relative flex min-h-11 min-w-28 max-w-64 items-center justify-center rounded-[50%] border bg-[var(--uml-node-bg)] px-6 py-2 text-center ${mono}`}
          style={{ borderColor: line, borderStyle: data.isDerived ? 'dashed' : 'solid' }}>
          {data.isMultivalued && <div className="pointer-events-none absolute inset-[3px] rounded-[50%] border" style={{ borderColor: line, borderStyle: data.isDerived ? 'dashed' : 'solid' }} />}
          <span className={`relative break-words ${data.isKey ? 'underline underline-offset-2' : ''}`}>{data.name || '\u00a0'}</span>
        </div>
      );
    // ---- Nassi-Shneiderman structogram, DIN 66261
    case 'structogram':
      return <StructogramBody name={data.name} blocks={data.blocks ?? []} line={line} />;
  }
}

function ElementView({ id, data, selected, width, height }: NodeProps<ElementNode>) {
  const meta = elementMeta(data.kind);
  const { updateNode } = useReactFlow();
  if (data.kind === 'structogram') {
    // Only the width can be changed; the height follows the blocks.
    return (
      <div className="relative">
        {selected && (['left', 'right'] as const).map(side => (
          <NodeResizeControl key={side} position={side} variant={ResizeControlVariant.Line} resizeDirection="horizontal" minWidth={200}
            style={{ borderColor: 'var(--uml-accent)' }}
            onResizeEnd={() => updateNode(id, { height: undefined })} />
        ))}
        <ConnectHandles />
        <StructogramBody name={data.name} blocks={data.blocks ?? []} line={selected ? 'var(--uml-accent)' : 'var(--uml-line)'} />
      </div>
    );
  }
  const line = selected ? 'var(--uml-accent)' : 'var(--uml-line)';
  // Control nodes are small: highlight the selection with an outline around the shape.
  const small = meta.size.w <= 40 && !meta.resizable;
  return (
    <div className={`relative ${meta.resizable ? 'h-full w-full' : ''} ${small && selected ? 'rounded-full outline outline-1 outline-offset-4 outline-[var(--uml-accent)]' : ''}`}>
      {meta.resizable && (
        <NodeResizer isVisible={!!selected} color="var(--uml-accent)"
          minWidth={data.kind === 'fork' ? 4 : 60} minHeight={data.kind === 'fork' ? 4 : 40} />
      )}
      <ConnectHandles />
      <ElementShape data={data} line={line} width={width} height={height} />
    </div>
  );
}

export default memo(ElementView);
