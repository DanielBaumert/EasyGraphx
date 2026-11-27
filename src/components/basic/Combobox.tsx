import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CheckIcon, ChevronDown, CloseIcon } from './Icons';

export type ComboOption = {
  value: string;
  description?: string;
  /** Options are listed under their group heading, in order of first appearance. */
  group?: string;
};

type ComboboxProps = {
  title: string;
  value?: string;
  onChange: (value: string) => void;
  options: ComboOption[];
  placeholder?: string;
  /** Text shown before / after the value inside the field, e.g. « and ». */
  prefix?: ReactNode;
  suffix?: ReactNode;
  /** Normalises typed text, e.g. strips guillemets. */
  clean?: (text: string) => string;
  mono?: boolean;
};

const MAX_HEIGHT = 264;
const MIN_WIDTH = 296;

/**
 * Text field with a filterable suggestion list (WAI-ARIA combobox pattern).
 * Free text is allowed; the list only helps. Keyboard: ↓/↑ to move, Enter to pick, Esc to close.
 * The list is portalled into `.uml-root` with fixed positioning so scrolling panels never clip it.
 */
export default function Combobox(props: ComboboxProps) {
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  /** Filter only while the user types; opening via the chevron shows everything. */
  const [query, setQuery] = useState<string>();
  const [rect, setRect] = useState<{ left: number; width: number; top?: number; bottom?: number; maxHeight: number }>();
  const value = props.value ?? '';

  const filtered = useMemo(() => {
    const q = query?.trim().toLowerCase();
    if (!q) return props.options;
    return props.options.filter(o => o.value.toLowerCase().includes(q) || o.description?.toLowerCase().includes(q));
  }, [props.options, query]);

  // Rows: group headings + options; `active` indexes `filtered`.
  const rows = useMemo(() => {
    const out: ({ kind: 'heading'; label: string } | { kind: 'option'; option: ComboOption; index: number })[] = [];
    let group: string | undefined;
    filtered.forEach((option, index) => {
      if (option.group && option.group !== group) out.push({ kind: 'heading', label: option.group });
      group = option.group;
      out.push({ kind: 'option', option, index });
    });
    return out;
  }, [filtered]);

  const place = () => {
    const r = inputRef.current?.parentElement?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom - 8;
    const above = r.top - 8;
    const down = below >= Math.min(MAX_HEIGHT, 160) || below >= above;
    // Wide enough for the descriptions even when the field sits in a narrow grid column; stays on screen.
    const width = Math.min(Math.max(r.width, MIN_WIDTH), window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    setRect(down
      ? { left, width, top: r.bottom + 4, maxHeight: Math.min(MAX_HEIGHT, below - 4) }
      : { left, width, bottom: window.innerHeight - r.top + 4, maxHeight: Math.min(MAX_HEIGHT, above - 4) });
  };

  useLayoutEffect(() => {
    if (!open) return;
    place();
    const onMove = () => place();
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => { window.removeEventListener('resize', onMove); window.removeEventListener('scroll', onMove, true); };
  }, [open]);

  // Close when clicking anywhere else.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!inputRef.current?.parentElement?.contains(t) && !listRef.current?.contains(t)) close();
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [open]);

  useEffect(() => {
    if (active >= 0) listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const openList = (all: boolean) => {
    if (all) setQuery(undefined);
    setActive(Math.max(0, (all ? props.options : filtered).findIndex(o => o.value === value)));
    setOpen(true);
  };
  const close = () => { setOpen(false); setActive(-1); setQuery(undefined); };
  const pick = (o: ComboOption) => { props.onChange(o.value); close(); inputRef.current?.focus(); };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { openList(true); return; }
      const n = filtered.length;
      if (n) setActive(a => (e.key === 'ArrowDown' ? (a + 1) % n : (a - 1 + n) % n));
    } else if (e.key === 'Enter' && open && active >= 0 && filtered[active]) {
      e.preventDefault();
      pick(filtered[active]);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') {
      close();
    }
  };

  const root = inputRef.current?.closest('.uml-root') ?? document.body;
  const q = query?.trim().toLowerCase();
  const highlight = (text: string) => {
    const i = q ? text.toLowerCase().indexOf(q) : -1;
    if (!q || i < 0) return text;
    return <>{text.slice(0, i)}<mark className="combo-mark">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
  };

  return (
    <div className="flex min-w-0 flex-col">
      <label htmlFor={id} className="field-label">{props.title}</label>
      {/* Clicking the empty part of the field focuses the input. */}
      <div className={`combo ${open ? 'is-open' : ''}`}
        onPointerDown={e => { if (e.target === e.currentTarget) { e.preventDefault(); inputRef.current?.focus(); } }}>
        {props.prefix !== undefined && value && <span className="combo-affix" aria-hidden="true">{props.prefix}</span>}
        {/* The input grows with its text (hidden twin in ::after), so the closing affix follows the value. */}
        <span className="combo-grow" data-value={value || props.placeholder || ''}>
        <input id={id} ref={inputRef}
          className={`combo-input ${props.mono ? 'font-mono' : ''}`}
          size={1}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
          value={value}
          placeholder={props.placeholder}
          spellCheck={false}
          autoComplete="off"
          onChange={e => {
            const text = props.clean ? props.clean(e.currentTarget.value) : e.currentTarget.value;
            props.onChange(text);
            setQuery(text);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          onClick={() => { if (!open) openList(true); }} />
        </span>
        {props.suffix !== undefined && value && <span className="combo-affix" aria-hidden="true">{props.suffix}</span>}
        <span className="min-w-0 flex-1 self-stretch" onPointerDown={e => { e.preventDefault(); inputRef.current?.focus(); if (!open) openList(true); }} />
        {value && (
          <button type="button" className="combo-btn" title="Clear" tabIndex={-1}
            onClick={() => { props.onChange(''); setQuery(undefined); inputRef.current?.focus(); }}>
            <CloseIcon size={12} />
          </button>
        )}
        <button type="button" className="combo-btn" title="Show suggestions" tabIndex={-1} aria-hidden="true"
          onClick={() => { if (open) close(); else { openList(true); inputRef.current?.focus(); } }}>
          <ChevronDown size={13} />
        </button>
      </div>

      {open && rect && createPortal(
        <ul ref={listRef} id={listId} role="listbox" aria-label={props.title} className="popover combo-list"
          style={{ position: 'fixed', left: rect.left, width: rect.width, top: rect.top, bottom: rect.bottom, maxHeight: rect.maxHeight }}>
          {rows.length === 0 && (
            <li className="combo-empty">No suggestion. “{value}” is used as typed.</li>
          )}
          {rows.map(row => row.kind === 'heading'
            ? <li key={`h-${row.label}`} role="presentation" className="menu-heading">{row.label}</li>
            : (
              <li key={`${row.option.group}-${row.option.value}`} id={`${id}-opt-${row.index}`} data-index={row.index}
                role="option" aria-selected={row.option.value === value}
                className={`combo-option ${row.index === active ? 'is-active' : ''}`}
                onPointerDown={e => e.preventDefault()}
                onPointerMove={() => setActive(row.index)}
                onClick={() => pick(row.option)}>
                <span className="combo-check">{row.option.value === value && <CheckIcon size={13} />}</span>
                <span className="min-w-0 flex-1">
                  <span className="combo-value">{props.prefix}{highlight(row.option.value)}{props.suffix}</span>
                  {row.option.description && <span className="combo-desc">{highlight(row.option.description)}</span>}
                </span>
              </li>
            ))}
        </ul>,
        root,
      )}
    </div>
  );
}
