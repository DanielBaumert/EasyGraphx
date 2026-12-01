import type { ReactNode, SVGProps } from 'react';

/** Small stroke icon set (16px grid, 1.5px stroke) so the app needs no icon dependency. */
function Icon({ children, size = 16, ...rest }: SVGProps<SVGSVGElement> & { size?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

type P = { size?: number; className?: string };

export const UndoIcon = (p: P) => <Icon {...p}><path d="M6 9.5 2.5 6 6 2.5" /><path d="M2.5 6h7a4 4 0 0 1 0 8H7" /></Icon>;
export const RedoIcon = (p: P) => <Icon {...p}><path d="m10 9.5 3.5-3.5L10 2.5" /><path d="M13.5 6h-7a4 4 0 0 0 0 8H9" /></Icon>;
export const ChevronDown = (p: P) => <Icon {...p}><path d="m4 6 4 4 4-4" /></Icon>;
export const ChevronRight = (p: P) => <Icon {...p}><path d="m6 4 4 4-4 4" /></Icon>;
export const CloseIcon = (p: P) => <Icon {...p}><path d="M4 4l8 8M12 4l-8 8" /></Icon>;
export const CheckIcon = (p: P) => <Icon {...p}><path d="m3.5 8.5 3 3 6-7" /></Icon>;
export const PencilIcon = (p: P) => <Icon {...p}><path d="M10.5 2.5 13.5 5.5 5.5 13.5H2.5v-3Z" /><path d="m9 4 3 3" /></Icon>;
export const DiagramIcon = (p: P) => <Icon {...p}><rect x="1.5" y="2" width="5" height="4" rx="0.75" /><rect x="9.5" y="10" width="5" height="4" rx="0.75" /><path d="M4 6v4.5a1.5 1.5 0 0 0 1.5 1.5h4" /></Icon>;
export const SidebarIcon = (p: P) => <Icon {...p}><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" /><path d="M6 2.5v11" /></Icon>;
export const PlusIcon = (p: P) => <Icon {...p}><path d="M8 3v10M3 8h10" /></Icon>;
export const TrashIcon = (p: P) => <Icon {...p}><path d="M2.5 4.5h11" /><path d="M6 4.5V3h4v1.5" /><path d="M4 4.5 4.6 13a1 1 0 0 0 1 1h4.8a1 1 0 0 0 1-1L12 4.5" /></Icon>;
export const CopyIcon = (p: P) => <Icon {...p}><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 5.5V3.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2" /></Icon>;
export const ArrowUp = (p: P) => <Icon {...p}><path d="M8 13V3M4 7l4-4 4 4" /></Icon>;
export const ArrowDown = (p: P) => <Icon {...p}><path d="M8 3v10M4 9l4 4 4-4" /></Icon>;
export const SwapIcon = (p: P) => <Icon {...p}><path d="M2.5 5h10l-2.5-2.5" /><path d="M13.5 11h-10L6 13.5" /></Icon>;
export const SunIcon = (p: P) => <Icon {...p}><circle cx="8" cy="8" r="2.75" /><path d="M8 1.5v1.25M8 13.25v1.25M1.5 8h1.25M13.25 8h1.25M3.4 3.4l.9.9M11.7 11.7l.9.9M3.4 12.6l.9-.9M11.7 4.3l.9-.9" /></Icon>;
export const MoonIcon = (p: P) => <Icon {...p}><path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7Z" /></Icon>;
export const LayoutIcon = (p: P) => <Icon {...p}><rect x="5.5" y="1.5" width="5" height="3.5" rx="0.75" /><rect x="1.5" y="11" width="5" height="3.5" rx="0.75" /><rect x="9.5" y="11" width="5" height="3.5" rx="0.75" /><path d="M8 5v3M4 11V8h8v3" /></Icon>;
export const FitIcon = (p: P) => <Icon {...p}><path d="M2 5.5V3a1 1 0 0 1 1-1h2.5M10.5 2H13a1 1 0 0 1 1 1v2.5M14 10.5V13a1 1 0 0 1-1 1h-2.5M5.5 14H3a1 1 0 0 1-1-1v-2.5" /><rect x="5" y="5" width="6" height="6" rx="1" /></Icon>;
export const CheckCircle = (p: P) => <Icon {...p}><circle cx="8" cy="8" r="6.25" /><path d="m5.5 8 1.75 1.75L10.5 6.5" /></Icon>;
export const AlertCircle = (p: P) => <Icon {...p}><circle cx="8" cy="8" r="6.25" /><path d="M8 5v3.5M8 11h.01" /></Icon>;
export const AlertTriangle = (p: P) => <Icon {...p}><path d="M7.13 2.5a1 1 0 0 1 1.74 0l5.5 9.5a1 1 0 0 1-.87 1.5H2.5a1 1 0 0 1-.87-1.5Z" /><path d="M8 6.5v2.5M8 11.25h.01" /></Icon>;
export const FileIcon = (p: P) => <Icon {...p}><path d="M9 1.75H4.5a1 1 0 0 0-1 1v10.5a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V5.25Z" /><path d="M9 1.75v3.5h3.5" /></Icon>;
export const ConnectIcon = (p: P) => <Icon {...p}><circle cx="3.5" cy="12.5" r="1.75" /><circle cx="12.5" cy="3.5" r="1.75" /><path d="m4.75 11.25 6.5-6.5" /></Icon>;
export const CodeIcon = (p: P) => <Icon {...p}><path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5" /></Icon>;
export const HelpIcon = (p: P) => <Icon {...p}><circle cx="8" cy="8" r="6.25" /><path d="M6.2 6.2a1.9 1.9 0 0 1 3.7.5c0 1.3-1.9 1.6-1.9 2.8" /><path d="M8 11.6v.05" strokeWidth={2} /></Icon>;
export const UsersIcon = (p: P) => <Icon {...p}><circle cx="6" cy="5.5" r="2.25" /><path d="M2 13.5c0-2.2 1.8-3.75 4-3.75s4 1.55 4 3.75" /><circle cx="11.25" cy="6" r="1.75" /><path d="M11 9.75c1.8 0 3 1.3 3 3.25" /></Icon>;
export const PlugIcon = (p: P) => <Icon {...p}><path d="M6 1.5v3M10 1.5v3" /><path d="M4 4.5h8v2.5a4 4 0 0 1-8 0Z" /><path d="M8 11v3.5" /></Icon>;

/* UML element glyphs for the insert bar ------------------------------------ */
export const ClassGlyph = (p: P) => <Icon {...p}><rect x="2" y="2.5" width="12" height="11" rx="1" /><path d="M2 6h12M2 9.5h12" /></Icon>;
export const InterfaceGlyph = (p: P) => <Icon {...p}><circle cx="8" cy="5" r="2.5" /><path d="M8 7.5v6" /></Icon>;
export const EnumGlyph = (p: P) => <Icon {...p}><rect x="2" y="2.5" width="12" height="11" rx="1" /><path d="M2 6h12M5 8.5h6M5 11h4" /></Icon>;
export const DataTypeGlyph = (p: P) => <Icon {...p}><rect x="2" y="2.5" width="12" height="11" rx="1" /><path d="M2 6h12" /><path d="M6 8.5 5 10l1 1.5M10 8.5l1 1.5-1 1.5" /></Icon>;
export const PrimitiveGlyph = (p: P) => <Icon {...p}><rect x="2" y="2.5" width="12" height="11" rx="1" /><path d="M2 6h12M6.5 8.5v3M9.5 8.5v3" /></Icon>;
export const NoteGlyph = (p: P) => <Icon {...p}><path d="M2.5 2.5h7.5l3.5 3.5v7.5h-11Z" /><path d="M10 2.5V6h3.5" /></Icon>;
export const PackageGlyph = (p: P) => <Icon {...p}><path d="M2 5.5V3.5a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1v2" /><rect x="2" y="5.5" width="12" height="8" rx="1" /></Icon>;
