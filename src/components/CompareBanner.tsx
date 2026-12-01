import type { DiagramChanges, VersionMeta } from '../api/Versions';
import { CloseIcon } from './basic/Icons';

type Props = {
  version: VersionMeta;
  changes: DiagramChanges[];
  activeId: string;
  onGo: (diagramId: string) => void;
  onStop: () => void;
};

const ADDED = '#46a758';
const CHANGED = '#f0a020';

/** Outlines of new and changed elements: plain CSS, so the diagram itself (and its undo history) stays untouched. */
function highlightCss(c: DiagramChanges | undefined): string {
  if (!c) return '';
  const node = (id: string) => `.react-flow__node[data-id="${CSS.escape(id)}"]`;
  const edge = (id: string) => `.react-flow__edge[data-id="${CSS.escape(id)}"] .react-flow__edge-path, [data-testid="rf__edge-${CSS.escape(id)}"] .react-flow__edge-path`;
  return [
    c.added.length && `${c.added.map(node).join(',')} { outline: 2.5px solid ${ADDED}; outline-offset: 4px; border-radius: 4px; }`,
    c.changed.length && `${c.changed.map(node).join(',')} { outline: 2.5px dashed ${CHANGED}; outline-offset: 4px; border-radius: 4px; }`,
    c.edgesAdded.length && `${c.edgesAdded.map(edge).join(',')} { stroke: ${ADDED} !important; stroke-width: 2.5px !important; }`,
    c.edgesChanged.length && `${c.edgesChanged.map(edge).join(',')} { stroke: ${CHANGED} !important; stroke-width: 2.5px !important; }`,
  ].filter(Boolean).join('\n');
}

export default function CompareBanner({ version, changes, activeId, onGo, onStop }: Props) {
  const here = changes.find(c => c.id === activeId);
  const others = changes.filter(c => c.id !== activeId);
  const date = new Date(version.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return (
    <>
      <style>{highlightCss(here)}</style>
      <div className="popover absolute left-1/2 top-3 z-10 flex w-[min(44rem,calc(100%-2rem))] -translate-x-1/2 flex-col gap-1.5 !px-3.5 !py-2.5 text-[12.5px] text-[var(--ui-text-2)]"
        role="status" aria-label="Comparison with a version">
        <div className="flex flex-row items-center gap-2">
          <span className="min-w-0 grow truncate text-[13px] text-[var(--ui-text)]">
            Changes since <strong>“{version.name}”</strong> <span className="text-[var(--ui-muted)]">({date})</span>
          </span>
          <button type="button" className="btn btn-ghost !h-7 shrink-0 !px-2 text-[12px]" onClick={onStop}><CloseIcon size={13} />Stop comparing</button>
        </div>
        {changes.length === 0 && <span>No differences – the project is as it was then.</span>}
        {here && (
          <div className="flex flex-row flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-[var(--ui-text)]">This diagram{here.status === 'added' ? ' (new)' : ''}:</span>
            {here.added.length > 0 && <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm" style={{ border: `2px solid ${ADDED}` }} />{count(here.added.length, 'new element')}</span>}
            {here.changed.length > 0 && <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm" style={{ border: `2px dashed ${CHANGED}` }} />{count(here.changed.length, 'changed or moved element')}</span>}
            {(here.edgesAdded.length > 0 || here.edgesChanged.length > 0 || here.edgesRemoved > 0) && (
              <span>{[here.edgesAdded.length && `${here.edgesAdded.length} new`, here.edgesChanged.length && `${here.edgesChanged.length} changed`, here.edgesRemoved && `${here.edgesRemoved} removed`].filter(Boolean).join(', ')} relationship{here.edgesAdded.length + here.edgesChanged.length + here.edgesRemoved === 1 ? '' : 's'}</span>
            )}
            {here.removed.length > 0 && <span title={here.removedNames.join(', ')}>removed: {here.removedNames.slice(0, 5).join(', ')}{here.removedNames.length > 5 ? ` +${here.removedNames.length - 5}` : ''}</span>}
          </div>
        )}
        {!here && changes.length > 0 && <span>This diagram is unchanged.</span>}
        {others.length > 0 && (
          <div className="flex flex-row flex-wrap items-center gap-x-2 gap-y-1">
            <span>Other diagrams:</span>
            {others.map(c => (
              c.status === 'removed'
                ? <span key={c.id} className="line-through">{c.name}</span>
                : <button key={c.id} type="button" className="doc-link" onClick={() => onGo(c.id)}>
                  {c.name}{c.status === 'added' ? ' (new)' : ''} ({c.added.length + c.changed.length + c.removed.length + c.edgesAdded.length + c.edgesChanged.length + c.edgesRemoved})
                </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
