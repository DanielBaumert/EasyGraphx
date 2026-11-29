import { useContext, type ReactNode } from 'react';
import { StructogramSelection } from './DiagramContext';
import type { NSBlock, NSBranch } from '../../api/Uml';

/**
 * Nassi-Shneiderman diagram (DIN 66261). Every block spans the full width of its sequence;
 * compound blocks split into columns (if / case / parallel) or indent their body (loops).
 * Diagonals are drawn with a stretched SVG so they follow the block's size.
 */


const LOOP_INDENT = 22;

/**
 * Clicks bubble up so React Flow still selects the structogram node; nested blocks mark the native
 * event so only the innermost block is taken.
 */
const handled = new WeakSet<Event>();

function Diagonals({ lines, line }: { lines: [number, number, number, number][]; line: string }) {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {lines.map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={line} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

function Sequence({ blocks, line }: { blocks: NSBlock[]; line: string }) {
  if (blocks.length === 0) {
    // DIN 66261: an empty sequence is marked with ∅.
    return <div className="flex min-h-7 grow items-center justify-center px-2 py-1 text-[var(--uml-muted,inherit)] opacity-60">∅</div>;
  }
  return (
    <div className="flex grow flex-col">
      {blocks.map((b, i) => (
        <div key={b.id} className="flex grow flex-col" style={{ borderTop: i > 0 ? `1px solid ${line}` : undefined }}>
          <Block block={b} line={line} />
        </div>
      ))}
    </div>
  );
}

function Columns({ branches, line }: { branches: NSBranch[]; line: string }) {
  return (
    <div className="flex grow flex-row" style={{ borderTop: `1px solid ${line}` }}>
      {branches.map((br, i) => (
        <div key={br.id} className="flex min-w-0 flex-1 flex-col" style={{ borderLeft: i > 0 ? `1px solid ${line}` : undefined }}>
          <Sequence blocks={br.blocks} line={line} />
        </div>
      ))}
    </div>
  );
}

/** Clickable area of a block: selects it in the outline, double-click focuses its text there. */
function Hit({ block, children, className = '', style }: { block: NSBlock; children: ReactNode; className?: string; style?: React.CSSProperties }) {
  const { blockId, select } = useContext(StructogramSelection);
  const selected = blockId === block.id;
  return (
    <div className={`relative ${className}`}
      style={{ ...style, background: selected ? 'color-mix(in srgb, var(--uml-accent) 14%, transparent)' : undefined }}
      onClick={e => { if (handled.has(e.nativeEvent)) return; handled.add(e.nativeEvent); select(block.id); }}
      onDoubleClick={e => { if (handled.has(e.nativeEvent)) return; handled.add(e.nativeEvent); select(block.id, true); }}>
      {children}
    </div>
  );
}

const Text = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`whitespace-pre-wrap break-words px-2 py-1 ${className}`}>{children || ' '}</div>
);

function Block({ block, line }: { block: NSBlock; line: string }) {
  const br = block.branches ?? [];
  switch (block.type) {
    case 'statement':
      return <Hit block={block} className="grow"><Text>{block.text}</Text></Hit>;
    case 'call':
      // Double vertical lines left and right.
      return (
        <Hit block={block} className="flex grow">
          <div className="mx-1.5 grow" style={{ borderLeft: `1px solid ${line}`, borderRight: `1px solid ${line}` }}>
            <Text className="text-center">{block.text}</Text>
          </div>
        </Hit>
      );
    case 'break':
      // Exit: the block ends in an arrow pointing to the left.
      return (
        <Hit block={block} className="grow">
          <Diagonals line={line} lines={[[0, 50, 12, 0], [0, 50, 12, 100]]} />
          <Text className="pl-[16%]">{block.text}</Text>
        </Hit>
      );
    case 'if': {
      const [yes, no] = br;
      return (
        <div className="flex grow flex-col">
          <Hit block={block} className="min-h-12">
            <Diagonals line={line} lines={[[0, 0, 50, 100], [100, 0, 50, 100]]} />
            <Text className="text-center">{block.text}</Text>
            <div className="flex flex-row justify-between px-1.5 pb-0.5 text-[11px] leading-4">
              <span>{yes?.label}</span><span>{no?.label}</span>
            </div>
          </Hit>
          <Columns branches={br} line={line} />
        </div>
      );
    }
    case 'switch': {
      // Diagonals meet above the left edge of the last column (the "otherwise" case).
      const split = br.length > 1 ? ((br.length - 1) / br.length) * 100 : 50;
      return (
        <div className="flex grow flex-col">
          <Hit block={block} className="min-h-12">
            <Diagonals line={line} lines={[[0, 0, split, 100], [100, 0, split, 100]]} />
            <Text className="text-center" >{block.text}</Text>
            <div className="flex flex-row pb-0.5 text-[11px] leading-4">
              {br.map((b, i) => <span key={b.id} className={`flex-1 truncate px-1.5 ${i === br.length - 1 ? 'text-right' : ''}`}>{b.label}</span>)}
            </div>
          </Hit>
          <Columns branches={br} line={line} />
        </div>
      );
    }
    case 'while':
    case 'for':
      // Pre-test loop: condition on top, body indented (an inverted L).
      return (
        <Hit block={block} className="flex grow flex-col">
          <Text>{block.text}</Text>
          <div className="flex grow flex-row" style={{ marginLeft: LOOP_INDENT }}>
            <div className="flex grow flex-col" style={{ borderTop: `1px solid ${line}`, borderLeft: `1px solid ${line}` }}>
              <Sequence blocks={br[0]?.blocks ?? []} line={line} />
            </div>
          </div>
        </Hit>
      );
    case 'doWhile':
      // Post-test loop: body indented, condition at the bottom (an L).
      return (
        <Hit block={block} className="flex grow flex-col">
          <div className="flex grow flex-row" style={{ marginLeft: LOOP_INDENT }}>
            <div className="flex grow flex-col" style={{ borderBottom: `1px solid ${line}`, borderLeft: `1px solid ${line}` }}>
              <Sequence blocks={br[0]?.blocks ?? []} line={line} />
            </div>
          </div>
          <Text>{block.text}</Text>
        </Hit>
      );
    case 'loop':
      // Endless loop: body framed on the left, top and bottom.
      return (
        <Hit block={block} className="flex grow flex-col">
          <div className="min-h-2.5 px-2 text-[11px] leading-4">{block.text}</div>
          <div className="flex grow flex-row" style={{ marginLeft: LOOP_INDENT }}>
            <div className="flex grow flex-col" style={{ borderTop: `1px solid ${line}`, borderBottom: `1px solid ${line}`, borderLeft: `1px solid ${line}` }}>
              <Sequence blocks={br[0]?.blocks ?? []} line={line} />
            </div>
          </div>
          <div className="h-2.5" />
        </Hit>
      );
    case 'parallel':
      // Parallel branches between two bars with slanted ends.
      return (
        <div className="flex grow flex-col">
          <Hit block={block} className="h-6">
            <Diagonals line={line} lines={[[0, 0, 4, 100], [100, 0, 96, 100]]} />
            <div className="px-6 text-center text-[11px] leading-6">{block.text}</div>
          </Hit>
          <Columns branches={br} line={line} />
          <Hit block={block} className="h-6" style={{ borderTop: `1px solid ${line}` }}>
            <Diagonals line={line} lines={[[4, 0, 0, 100], [96, 0, 100, 100]]} />
          </Hit>
        </div>
      );
  }
}

export default function StructogramBody({ name, blocks, line }: { name: string; blocks: NSBlock[]; line: string }) {
  return (
    <div className="flex w-full flex-col border bg-[var(--uml-node-bg)] font-mono text-xs leading-5 text-[var(--uml-text)]" style={{ borderColor: line }}>
      {name.trim() && (
        <div className="px-2 py-1 font-bold" style={{ borderBottom: `1px solid ${line}` }}>{name}</div>
      )}
      <Sequence blocks={blocks} line={line} />
    </div>
  );
}
