/**
 * Parses the UML text notation of features, the inverse of `attributeToString` / `operationToString`:
 *   attribute:  [visibility] [static] [/]name [: Type] [[multiplicity]] [= default] [{readOnly, ordered, unique, id}]
 *   operation:  [visibility] [static|abstract] name(dir p : T [m] = d, …) [: Return [m]] [{query, abstract, static}]
 * Used by the MCP server, where diagrams are described as text.
 */
import {
  createAttribute, createOperation, createParameter, UMLVisibility,
  type UMLAttribute, type UMLOperation, type UMLParameter, type UMLParameterDirection,
} from './Uml';

const VISIBILITIES = new Set<string>(Object.values(UMLVisibility));

/** Splits at `sep` outside of (), [], <>, {} and quotes. */
export function splitTopLevel(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = '';
  let cur = '';
  for (const ch of s) {
    if (quote) { if (ch === quote) quote = ''; cur += ch; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if ('([<{'.includes(ch)) depth++;
    else if (')]>}'.includes(ch)) depth = Math.max(0, depth - 1);
    if (ch === sep && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
}

/** Index of the first `ch` outside of brackets and quotes, or -1. */
function indexTopLevel(s: string, ch: string): number {
  const parts = splitTopLevel(s, ch);
  return parts.length > 1 ? parts[0].length : -1;
}

/** Removes a trailing `{…}` property list. */
function takeProperties(s: string): { rest: string; props: Set<string> } {
  const m = /\{([^{}]*)\}\s*$/.exec(s);
  if (!m) return { rest: s, props: new Set() };
  return { rest: s.slice(0, m.index).trim(), props: new Set(m[1].split(',').map(x => x.trim().toLowerCase()).filter(Boolean)) };
}

/** Removes a trailing `[…]` multiplicity. */
function takeMultiplicity(s: string): { rest: string; multiplicity?: string } {
  const m = /\[([^[\]]*)\]\s*$/.exec(s);
  if (!m) return { rest: s.trim() };
  return { rest: s.slice(0, m.index).trim(), multiplicity: m[1].trim() || undefined };
}

/** Leading visibility symbol and the keywords static / abstract. */
function takeModifiers(s: string): { rest: string; visibility?: UMLVisibility; isStatic?: true; isAbstract?: true } {
  let rest = s.trim();
  let visibility: UMLVisibility | undefined;
  let isStatic: true | undefined;
  let isAbstract: true | undefined;
  for (;;) {
    if (!visibility && VISIBILITIES.has(rest[0] ?? '')) { visibility = rest[0] as UMLVisibility; rest = rest.slice(1).trim(); continue; }
    const kw = /^(static|abstract)\s+/i.exec(rest);
    if (kw) { if (kw[1].toLowerCase() === 'static') isStatic = true; else isAbstract = true; rest = rest.slice(kw[0].length).trim(); continue; }
    return { rest, visibility, isStatic, isAbstract };
  }
}

/** `name : Type [m]` → parts (the multiplicity may also follow the name). */
function typedPart(s: string): { name: string; type?: string; multiplicity?: string } {
  const colon = indexTopLevel(s, ':');
  let name = colon < 0 ? s : s.slice(0, colon);
  let type = colon < 0 ? undefined : s.slice(colon + 1);
  let multiplicity: string | undefined;
  if (type !== undefined) { const t = takeMultiplicity(type); type = t.rest || undefined; multiplicity = t.multiplicity; }
  const n = takeMultiplicity(name);
  name = n.rest;
  multiplicity ??= n.multiplicity;
  return { name: name.trim(), type: type?.trim() || undefined, multiplicity };
}

export function parseAttribute(text: string): UMLAttribute {
  const { rest: noProps, props } = takeProperties(text.trim());
  const mods = takeModifiers(noProps);
  let s = mods.rest;
  const eq = indexTopLevel(s, '=');
  const defaultValue = eq < 0 ? undefined : s.slice(eq + 1).trim() || undefined;
  if (eq >= 0) s = s.slice(0, eq);
  const isDerived = s.startsWith('/') || props.has('derived') || undefined;
  if (s.startsWith('/')) s = s.slice(1);
  const t = typedPart(s);
  return createAttribute({
    name: t.name || 'attribute',
    visibility: mods.visibility,
    type: t.type,
    multiplicity: t.multiplicity,
    defaultValue,
    isStatic: mods.isStatic ?? (props.has('static') || undefined),
    isDerived,
    isReadOnly: props.has('readonly') || undefined,
    isOrdered: props.has('ordered') || undefined,
    isUnique: props.has('unique') || undefined,
    isID: props.has('id') || undefined,
  });
}

export function parseParameter(text: string): UMLParameter {
  let s = text.trim();
  let direction: UMLParameterDirection | undefined;
  const dir = /^(in|out|inout)\s+/i.exec(s);
  if (dir) { direction = dir[1].toLowerCase() as UMLParameterDirection; s = s.slice(dir[0].length); }
  const eq = indexTopLevel(s, '=');
  const defaultValue = eq < 0 ? undefined : s.slice(eq + 1).trim() || undefined;
  if (eq >= 0) s = s.slice(0, eq);
  const t = typedPart(s);
  return createParameter({ name: t.name || 'param', type: t.type, multiplicity: t.multiplicity, defaultValue, direction: direction === 'in' ? undefined : direction });
}

export function parseOperation(text: string): UMLOperation {
  const { rest: noProps, props } = takeProperties(text.trim());
  const mods = takeModifiers(noProps);
  const s = mods.rest;
  const open = s.indexOf('(');
  // Matching close parenthesis of the parameter list.
  let close = -1;
  if (open >= 0) {
    let depth = 0;
    for (let i = open; i < s.length; i++) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')' && --depth === 0) { close = i; break; }
    }
  }
  const name = (open < 0 ? s.split(':')[0] : s.slice(0, open)).trim() || 'operation';
  const paramText = open >= 0 ? s.slice(open + 1, close < 0 ? undefined : close) : '';
  const after = open < 0 ? (s.includes(':') ? s.slice(s.indexOf(':')) : '') : close < 0 ? '' : s.slice(close + 1);
  const colon = after.indexOf(':');
  let returnType: string | undefined;
  let returnMultiplicity: string | undefined;
  if (colon >= 0) {
    const r = takeMultiplicity(after.slice(colon + 1));
    returnType = r.rest || undefined;
    returnMultiplicity = r.multiplicity;
  }
  const parameters = paramText.trim() ? splitTopLevel(paramText, ',').map(p => p.trim()).filter(Boolean).map(parseParameter) : [];
  return createOperation({
    name,
    visibility: mods.visibility,
    parameters,
    returnType,
    returnMultiplicity,
    isStatic: mods.isStatic ?? (props.has('static') || undefined),
    isAbstract: mods.isAbstract ?? (props.has('abstract') || undefined),
    isQuery: props.has('query') || undefined,
  });
}
