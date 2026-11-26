import type { ConnectionLineComponentProps } from '@xyflow/react';
import { getEdgeParams, type GeometryNode } from './Utils';

function FloatingConnectionLine({ toX, toY, fromNode }: ConnectionLineComponentProps) {
  if (!fromNode) return null;

  // Mock target node at the cursor position.
  const targetNode: GeometryNode = {
    measured: { width: 1, height: 1 },
    internals: { positionAbsolute: { x: toX, y: toY } },
  };
  const { sx, sy } = getEdgeParams(fromNode, targetNode);

  return (
    <g>
      <path fill="none" stroke="var(--uml-accent)" strokeWidth={1.5} strokeDasharray="6 4" d={`M ${sx} ${sy} L ${toX} ${toY}`} />
      <circle cx={toX} cy={toY} fill="var(--uml-bg)" r={4} stroke="var(--uml-accent)" strokeWidth={1.5} />
    </g>
  );
}

export default FloatingConnectionLine;
