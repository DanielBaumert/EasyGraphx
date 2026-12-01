import { ViewportPortal, useStore } from '@xyflow/react';
import { useCursors, type CursorStore } from './useCollab';

/** Mouse pointers of the other participants on the open diagram (in diagram coordinates, constant size). */
export default function RemoteCursors({ store, page }: { store: CursorStore; page: string }) {
  const cursors = useCursors(store);
  const zoom = useStore(s => s.transform[2]);
  const visible = [...cursors.values()].filter(c => c.page === page);
  if (!visible.length) return null;
  return (
    <ViewportPortal>
      {visible.map(c => (
        <div key={c.who.id} className="pointer-events-none absolute left-0 top-0 z-[1000]"
          style={{ transform: `translate(${c.x}px, ${c.y}px) scale(${1 / zoom})`, transformOrigin: '0 0', transition: 'transform 80ms linear' }}>
          <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true" style={{ filter: 'drop-shadow(0 1px 1.5px rgba(0,0,0,.35))' }}>
            <path d="M1.5 1.5 L1.5 16.5 L5.6 12.6 L8.4 18.6 L11 17.4 L8.3 11.6 L14 11.4 Z" fill={c.who.color} stroke="white" strokeWidth="1.3" strokeLinejoin="round" />
          </svg>
          <span className="absolute left-3.5 top-4 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-white shadow"
            style={{ background: c.who.color }}>{c.who.name}</span>
        </div>
      ))}
    </ViewportPortal>
  );
}
