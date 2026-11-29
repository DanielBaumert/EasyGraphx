import type { ReactNode } from 'react';
import type { PaletteItem } from '../api/Diagrams';
import { ClassGlyph, DataTypeGlyph, EnumGlyph, InterfaceGlyph, NoteGlyph, PackageGlyph, PrimitiveGlyph } from './basic/Icons';

/** 16px stroke glyphs for the palette, in the style of Icons.tsx. */
function G({ size = 16, children }: { size?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.3}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export default function PaletteIcon({ item, size }: { item: PaletteItem; size?: number }) {
  if (item.node === 'note') return <NoteGlyph size={size} />;
  if (item.node === 'package') return <PackageGlyph size={size} />;
  if (item.node === 'class') {
    switch (item.kind) {
      case 'interface': return <InterfaceGlyph size={size} />;
      case 'enumeration': return <EnumGlyph size={size} />;
      case 'dataType': return <DataTypeGlyph size={size} />;
      case 'primitiveType': return <PrimitiveGlyph size={size} />;
      default: return <ClassGlyph size={size} />;
    }
  }
  switch (item.kind) {
    case 'actor': return <G size={size}><circle cx="8" cy="3.5" r="2" /><path d="M8 5.5v5M4 7.5h8M8 10.5 5 14.5M8 10.5l3 4" /></G>;
    case 'useCase': return <G size={size}><ellipse cx="8" cy="8" rx="6.5" ry="4" /></G>;
    case 'subject': return <G size={size}><rect x="1.5" y="2" width="13" height="12" rx="0.5" /><path d="M5 5h6" /></G>;
    case 'initial': return <G size={size}><circle cx="8" cy="8" r="4.5" fill="currentColor" /></G>;
    case 'final': return <G size={size}><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="3.5" fill="currentColor" /></G>;
    case 'flowFinal': return <G size={size}><circle cx="8" cy="8" r="6" /><path d="m3.8 3.8 8.4 8.4M12.2 3.8l-8.4 8.4" /></G>;
    case 'decision': return <G size={size}><path d="M8 1.5 14.5 8 8 14.5 1.5 8Z" /></G>;
    case 'fork': return <G size={size}><rect x="1.5" y="6.5" width="13" height="3" fill="currentColor" /></G>;
    case 'action': return <G size={size}><rect x="1.5" y="3.5" width="13" height="9" rx="3" /></G>;
    case 'objectNode': return <G size={size}><rect x="1.5" y="4" width="13" height="8" /></G>;
    case 'sendSignal': return <G size={size}><path d="M1.5 4h9.5L14.5 8 11 12H1.5Z" /></G>;
    case 'acceptEvent': return <G size={size}><path d="M1.5 4h13v8h-13L5 8Z" /></G>;
    case 'partition': return <G size={size}><rect x="2" y="1.5" width="12" height="13" /><path d="M2 4.5h12M8 1.5v13" /></G>;
    case 'state': return <G size={size}><rect x="1.5" y="3" width="13" height="10" rx="3.5" /><path d="M1.5 7h13" /></G>;
    case 'junction': return <G size={size}><circle cx="8" cy="8" r="3" fill="currentColor" /></G>;
    case 'history': return <G size={size}><circle cx="8" cy="8" r="6" /><path d="M6 5.5v5M10 5.5v5M6 8h4" /></G>;
    case 'terminate': return <G size={size}><path d="m3 3 10 10M13 3 3 13" /></G>;
    case 'component': return <G size={size}><rect x="3.5" y="2" width="11" height="12" /><rect x="1.5" y="4.5" width="4" height="2" /><rect x="1.5" y="9.5" width="4" height="2" /></G>;
    case 'artifact': return <G size={size}><path d="M3 1.5h6.5L13 5v9.5H3Z" /><path d="M9.5 1.5V5H13" /></G>;
    case 'node': return <G size={size}><path d="M1.5 5h10v9.5h-10ZM1.5 5l3-3h10l-3 3M14.5 2v9.5l-3 3" /></G>;
    case 'port': return <G size={size}><rect x="2" y="2" width="9" height="12" /><rect x="9" y="6" width="4" height="4" fill="currentColor" /></G>;
    case 'part': return <G size={size}><rect x="1.5" y="1.5" width="13" height="13" /><rect x="4" y="5" width="8" height="6" /></G>;
    case 'collaboration': return <G size={size}><ellipse cx="8" cy="8" rx="6.5" ry="4.5" strokeDasharray="2 1.6" /></G>;
    case 'object': return <G size={size}><rect x="1.5" y="2.5" width="13" height="11" /><path d="M4.5 6.5h7" /></G>;
    case 'lifeline': return <G size={size}><rect x="3" y="1.5" width="10" height="4" /><path d="M8 5.5v9" strokeDasharray="1.6 1.6" /></G>;
    case 'fragment': return <G size={size}><rect x="1.5" y="2" width="13" height="12" /><path d="M1.5 5.5h4l1-1v-2.5" /></G>;
    case 'interactionUse': return <G size={size}><rect x="1.5" y="3" width="13" height="10" /><path d="M1.5 6h3l1-1V3" /></G>;
    case 'timingLifeline': return <G size={size}><path d="M1.5 11h4V5h4v6h5" /></G>;
    case 'stereotype': return <G size={size}><rect x="1.5" y="2.5" width="13" height="11" /><path d="M4 6.5 5.5 5 4 3.5M12 6.5 10.5 5 12 3.5" /></G>;
    case 'metaclass': return <G size={size}><rect x="1.5" y="2.5" width="13" height="11" /><path d="M5 8h6" /></G>;
    case 'terminator': return <G size={size}><rect x="1.5" y="4.5" width="13" height="7" rx="3.5" /></G>;
    case 'process': return <G size={size}><rect x="1.5" y="4" width="13" height="8" /></G>;
    case 'branch': return <G size={size}><path d="M8 2.5 14.5 8 8 13.5 1.5 8Z" /></G>;
    case 'io': return <G size={size}><path d="M4 4h10.5L12 12H1.5Z" /></G>;
    case 'subroutine': return <G size={size}><rect x="1.5" y="4" width="13" height="8" /><path d="M3.5 4v8M12.5 4v8" /></G>;
    case 'connector': return <G size={size}><circle cx="8" cy="8" r="5" /></G>;
    case 'loopStart': return <G size={size}><path d="M3.5 4h9l2 2.5V12h-13V6.5Z" /></G>;
    case 'loopEnd': return <G size={size}><path d="M1.5 4h13v5.5l-2 2.5h-9l-2-2.5Z" /></G>;
    case 'entity': return <G size={size}><rect x="1.5" y="4" width="13" height="8" /></G>;
    case 'erRelationship': return <G size={size}><path d="M8 3 14.5 8 8 13 1.5 8Z" /></G>;
    case 'erAttribute': return <G size={size}><ellipse cx="8" cy="8" rx="6.5" ry="4" /><path d="M5.5 9.5h5" /></G>;
    case 'structogram': return <G size={size}><rect x="1.5" y="1.5" width="13" height="13" /><path d="M1.5 5h13M1.5 5 8 9.5 14.5 5M8 9.5v5" /></G>;
  }
}
