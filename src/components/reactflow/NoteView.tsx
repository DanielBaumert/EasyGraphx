import type { NodeProps } from '@xyflow/react';
import { memo } from 'react';
import type { NoteNode } from '../../api/Storage';
import { ConnectHandles } from './ClassView';

const FOLD = 14;

/** UML comment: rectangle with a dog-eared top-right corner. */
function NoteView({ data, selected }: NodeProps<NoteNode>) {
  const line = selected ? 'var(--uml-accent)' : 'var(--uml-line)';
  return (
    <div className="relative min-w-32 max-w-72 border bg-[var(--uml-note-bg)] px-3 py-2 pr-5 text-xs text-[var(--uml-text)] whitespace-pre-wrap leading-5"
      style={{ borderColor: line }}>
      <ConnectHandles />
      <svg className="absolute" style={{ top: -1, right: -1 }} width={FOLD + 1} height={FOLD + 1} viewBox={`0 0 ${FOLD + 1} ${FOLD + 1}`}>
        <polygon points={`0,0 ${FOLD + 1},0 ${FOLD + 1},${FOLD + 1}`} fill="var(--uml-bg)" />
        <polygon points={`0.5,0.5 0.5,${FOLD + 0.5} ${FOLD + 0.5},${FOLD + 0.5}`} fill="var(--uml-note-bg)" stroke={line} strokeWidth={1} />
      </svg>
      {data.text
        ? (data.isConstraint ? `{${data.text.trim()}}` : data.text)
        : <span className="opacity-50">{data.isConstraint ? '{ }' : 'empty note'}</span>}
    </div>
  );
}

export default memo(NoteView);
