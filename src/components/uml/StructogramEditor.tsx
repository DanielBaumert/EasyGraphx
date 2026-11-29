import { useEffect, useRef } from 'react';
import { NS_KINDS, changeNSType, createNSBlock, nsMeta, type NSBlock, type NSBranch, type NSKind } from '../../api/Uml';
import {
  addBranch, appendTo, insertAfter, moveBlock, removeBlock, removeBranch, updateBlock, updateBranch,
} from '../../api/Structogram';
import { ArrowDown, ArrowUp, CloseIcon, TrashIcon } from '../basic/Icons';

type Props = {
  blocks: NSBlock[];
  onChange: (blocks: NSBlock[]) => void;
  selectedId?: string;
  onSelect: (id: string | undefined) => void;
  /** Incremented when the selected block's text should get the keyboard focus (double-click on the canvas). */
  focusRequest: number;
};

const KIND_OPTIONS = NS_KINDS.map(k => <option key={k.type} value={k.type}>{k.label}</option>);

/** "+ Add block" as a native select: keyboard friendly and never clipped by the scrolling panel. */
function AddSelect({ onAdd, label = 'Add block…' }: { onAdd: (type: NSKind) => void; label?: string }) {
  return (
    <select className="input !h-7 !w-auto !border-dashed !bg-transparent !text-[12px] text-[var(--ui-text-2)]" value="" aria-label={label}
      onChange={e => { if (e.currentTarget.value) onAdd(e.currentTarget.value as NSKind); }}>
      <option value="">+ {label}</option>
      {KIND_OPTIONS}
    </select>
  );
}

const isOwnRow = (e: React.SyntheticEvent<HTMLElement>) => (e.target as HTMLElement).closest('[data-block]') === e.currentTarget;

/** Outline editor of a structogram: one row per block, compound blocks nest their branches. */
export default function StructogramEditor(p: Props) {
  const rootRef = useRef<HTMLDivElement>(null);

  // Keep the selected row visible; focus its text after a double-click on the canvas.
  useEffect(() => {
    if (!p.selectedId) return;
    const row = rootRef.current?.querySelector<HTMLElement>(`[data-block="${CSS.escape(p.selectedId)}"]`);
    row?.scrollIntoView({ block: 'nearest' });
  }, [p.selectedId]);
  // Focus only when a new request arrives, not on every later selection change.
  const handledFocus = useRef(p.focusRequest);
  useEffect(() => {
    if (p.focusRequest === handledFocus.current || !p.selectedId) return;
    handledFocus.current = p.focusRequest;
    rootRef.current?.querySelector<HTMLInputElement>(`[data-block="${CSS.escape(p.selectedId)}"] > input[data-text]`)?.focus();
  }, [p.focusRequest, p.selectedId]);

  const set = (blocks: NSBlock[]) => p.onChange(blocks);
  const add = (type: NSKind, where: { after?: string; branch?: string }) => {
    const block = createNSBlock(type);
    set(where.after ? insertAfter(p.blocks, where.after, block) : appendTo(p.blocks, where.branch, block));
    p.onSelect(block.id);
  };

  // Plain render functions (not components): components declared here would remount on every
  // keystroke and the text field would lose the focus.
  const renderBranch = (owner: NSBlock, branch: NSBranch, index: number) => {
    const labelled = owner.type === 'if' || owner.type === 'switch' || owner.type === 'parallel';
    const removable = (owner.type === 'switch' || owner.type === 'parallel') && (owner.branches?.length ?? 0) > 1;
    return (
      <div key={branch.id} className="flex flex-col gap-1">
        {labelled && (
          <div className="flex flex-row items-center gap-1 pt-1">
            {owner.type === 'parallel'
              ? <span className="text-[11px] font-medium text-[var(--ui-muted)]">Branch {index + 1}</span>
              : (
                <input className="input !h-6 !w-28 !px-1.5 !text-[11.5px]" value={branch.label} spellCheck={false}
                  aria-label={owner.type === 'if' ? (index === 0 ? 'Label of the true branch' : 'Label of the false branch') : `Case ${index + 1}`}
                  placeholder={owner.type === 'if' ? (index === 0 ? 'yes' : 'no') : 'value'}
                  onChange={e => set(updateBranch(p.blocks, branch.id, { label: e.currentTarget.value }))} />
              )}
            {removable && (
              <button type="button" className="icon-btn !h-6 !w-6" title={owner.type === 'switch' ? 'Remove case' : 'Remove branch'}
                onClick={() => set(removeBranch(p.blocks, branch.id))}><CloseIcon size={12} /></button>
            )}
          </div>
        )}
        <div className="flex flex-col gap-1 border-l-2 border-[var(--ui-border)] pl-2">
          {renderSeq(branch.blocks, branch.id)}
        </div>
      </div>
    );
  };

  const renderRow = (block: NSBlock, index: number, count: number) => {
    const meta = nsMeta(block.type);
    const selected = p.selectedId === block.id;
    return (
      <div key={block.id} data-block={block.id}
        className={`flex flex-col gap-1 rounded-md border px-2 py-1.5 ${selected ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)]' : 'border-[var(--ui-border)] bg-[var(--ui-surface)]'}`}
        // Rows are nested: only the innermost row around the event target selects its block.
        onFocusCapture={e => { if (isOwnRow(e) && !selected) p.onSelect(block.id); }}
        onClick={e => { e.stopPropagation(); if (isOwnRow(e) && !selected) p.onSelect(block.id); }}>
        <div className="flex flex-row items-center gap-1">
          <select className="input !h-6 !w-auto min-w-0 !border-transparent !bg-transparent !pl-0 !pr-6 !text-[11.5px] font-medium text-[var(--ui-text-2)] hover:!bg-[var(--ui-hover)]"
            value={block.type} aria-label="Block type" title={meta.description}
            onChange={e => set(updateBlock(p.blocks, block.id, b => changeNSType(b, e.currentTarget.value as NSKind)))}>
            {KIND_OPTIONS}
          </select>
          <span className="grow" />
          <button type="button" className="icon-btn !h-6 !w-6" title="Move up" disabled={index === 0}
            onClick={() => set(moveBlock(p.blocks, block.id, -1))}><ArrowUp size={13} /></button>
          <button type="button" className="icon-btn !h-6 !w-6" title="Move down" disabled={index === count - 1}
            onClick={() => set(moveBlock(p.blocks, block.id, 1))}><ArrowDown size={13} /></button>
          <button type="button" className="icon-btn danger !h-6 !w-6" title="Delete block"
            onClick={() => { set(removeBlock(p.blocks, block.id)); p.onSelect(undefined); }}><TrashIcon size={13} /></button>
        </div>
        {/* The text gets the full width of the row, however deep the block is nested. */}
        {block.type !== 'loop' && block.type !== 'parallel' && (
          <input data-text className="input input-mono !h-7 !px-1.5" value={block.text} spellCheck={false}
            placeholder={meta.placeholder} aria-label={`${meta.label} text`}
            aria-invalid={(['if', 'while', 'for', 'doWhile', 'switch'].includes(block.type) && !block.text.trim()) || undefined}
            onChange={e => set(updateBlock(p.blocks, block.id, { text: e.currentTarget.value }))} />
        )}
        {block.branches?.map((br, i) => renderBranch(block, br, i))}
        {(block.type === 'switch' || block.type === 'parallel') && (
          <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => set(addBranch(p.blocks, block.id))}>
            + {block.type === 'switch' ? 'Case' : 'Branch'}
          </button>
        )}
        {selected && (
          <div className="flex flex-row items-center gap-2 pt-0.5">
            <span className="text-[11px] text-[var(--ui-muted)]">After this:</span>
            <AddSelect label="Insert block…" onAdd={type => add(type, { after: block.id })} />
          </div>
        )}
      </div>
    );
  };

  function renderSeq(blocks: NSBlock[], branchId?: string) {
    return (
      <>
        {blocks.length === 0 && <span className="text-[11.5px] text-[var(--ui-muted)]">Empty (shown as ∅)</span>}
        {blocks.map((b, i) => renderRow(b, i, blocks.length))}
        <div><AddSelect onAdd={type => add(type, { branch: branchId })} /></div>
      </>
    );
  }

  return (
    <div ref={rootRef} className="flex flex-col gap-1.5" onClick={() => p.onSelect(undefined)}>
      {renderSeq(p.blocks)}
    </div>
  );
}
