import { NodeResizer, type NodeProps } from '@xyflow/react';
import { memo } from 'react';
import type { PackageNode } from '../../api/Storage';
import { stereotypeLabel } from '../../api/Uml';
import { ConnectHandles } from './ClassView';

/** UML package: tabbed folder. Elements placed inside move together with it. */
function PackageView({ data, selected }: NodeProps<PackageNode>) {
  const line = selected ? 'var(--uml-accent)' : 'var(--uml-line)';
  const stereo = stereotypeLabel(data.stereotypes);
  return (
    <div className="relative h-full w-full pt-6 text-xs text-[var(--uml-text)] font-mono">
      <NodeResizer isVisible={!!selected} minWidth={160} minHeight={100} color="var(--uml-accent)" />
      <ConnectHandles />
      <div className="absolute left-0 top-0 h-6 min-w-24 max-w-[80%] truncate border border-b-0 bg-[var(--uml-package-bg)] px-2 leading-6 font-bold"
        style={{ borderColor: line }}>
        {data.name}
      </div>
      <div className="h-full w-full border bg-[var(--uml-package-bg)]/60 p-2" style={{ borderColor: line }}>
        {stereo && <div className="text-[11px] opacity-80">{stereo}</div>}
      </div>
    </div>
  );
}

export default memo(PackageView);
