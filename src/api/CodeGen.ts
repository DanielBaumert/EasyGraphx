import type { DiagramKind } from './Diagrams';
import type { DiagramPage, UMLFlowEdge, UMLFlowNode } from './Storage';
import { flowchartStarts, flowchartToBlocks } from './Flowchart';
import { erSchema, schemaToSql } from './ErSql';
import type { NSBlock, UMLAttribute, UMLClass, UMLOperation, UMLParameter, UMLVisibility } from './Uml';

/**
 * Code generation: class diagrams → Java / C# / Python / TypeScript skeletons; structograms and
 * program flowcharts → statements. An operation linked to a structogram or flowchart gets its body from it.
 *
 * Structogram texts are pseudo code. Recognised forms (English and German keywords):
 *   x := expr   x ← expr   x = expr          assignment (new variables are declared)
 *   input x / read x / Eingabe x             input
 *   output a, b / print … / Ausgabe …        output
 *   return x / Rückgabe x                    return
 *   for i := 1 to n [step s] / für i von 1 bis n, for each x in xs, repeat n times
 *   while c / solange c (pre-test), until c / bis c (post-test, negated)
 *   = ≠ <> ≤ ≥ and or not / und oder nicht   in conditions
 * Anything else is copied as it is; plain sentences become TODO comments.
 */

export type Lang = 'java' | 'csharp' | 'python' | 'typescript' | 'rust';
export const LANGS: { value: Lang; label: string; ext: string }[] = [
  { value: 'java', label: 'Java', ext: 'java' },
  { value: 'csharp', label: 'C#', ext: 'cs' },
  { value: 'python', label: 'Python', ext: 'py' },
  { value: 'typescript', label: 'TypeScript', ext: 'ts' },
  { value: 'rust', label: 'Rust', ext: 'rs' },
];
export type CodeFile = { name: string; code: string };
export type CodeResult = { files: CodeFile[]; warnings: string[] };

/** A behaviour that can implement an operation: a structogram, or one program of a flowchart. */
export type Behaviour = { id: string; label: string; pageId: string; kind: 'structogram' | 'flowchart' };

// ---------------------------------------------------------------------------- identifiers & types

const translit = (s: string) => s
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '');

const RESERVED = new Set([
  'abstract', 'class', 'def', 'default', 'do', 'else', 'enum', 'export', 'extends', 'false', 'final', 'for', 'function', 'if', 'import',
  'in', 'interface', 'is', 'lambda', 'let', 'new', 'None', 'not', 'null', 'or', 'and', 'package', 'pass', 'private', 'protected', 'public',
  'return', 'self', 'static', 'super', 'switch', 'this', 'throw', 'true', 'try', 'var', 'void', 'while', 'with', 'yield', 'int', 'boolean',
  // C#
  'as', 'base', 'bool', 'byte', 'catch', 'char', 'checked', 'const', 'decimal', 'delegate', 'double', 'event', 'explicit', 'extern', 'finally',
  'fixed', 'float', 'foreach', 'goto', 'implicit', 'internal', 'lock', 'long', 'namespace', 'object', 'operator', 'out', 'override', 'params',
  // Rust
  'fn', 'mut', 'impl', 'struct', 'trait', 'mod', 'use', 'crate', 'match', 'loop', 'move', 'type', 'where', 'pub', 'dyn', 'async', 'await',
  'box', 'priv', 'macro', 'unsized', 'Self',
  'readonly', 'ref', 'sealed', 'short', 'sizeof', 'string', 'typeof', 'uint', 'ulong', 'unchecked', 'unsafe', 'ushort', 'using', 'virtual', 'volatile',
]);

/** A valid identifier in all three languages. */
export function ident(raw: string, fallback = 'unnamed'): string {
  let s = translit(raw.trim()).replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80);
  if (!s) s = fallback;
  if (/^\d/.test(s)) s = `_${s}`;
  return RESERVED.has(s) ? `${s}_` : s;
}
/** "Guess the number" → guessTheNumber / GuessTheNumber / guess_the_number. */
const words = (raw: string) => translit(raw).split(/[^A-Za-z0-9]+/).filter(Boolean);
const camel = (raw: string, fallback: string) => {
  const w = words(raw);
  return w.length ? ident(w.map((x, i) => (i ? x[0].toUpperCase() + x.slice(1) : x[0].toLowerCase() + x.slice(1))).join(''), fallback) : fallback;
};
const snake = (raw: string, fallback: string) => {
  const w = words(raw.replace(/([a-z0-9])([A-Z][a-z])/g, '$1 $2'));
  return w.length ? ident(w.map(x => x.toLowerCase()).join('_'), fallback) : fallback;
};

type Kind = 'int' | 'double' | 'boolean' | 'string' | 'other';
const UML_TYPES: Record<string, Kind> = {
  integer: 'int', int: 'int', long: 'int', short: 'int', unlimitednatural: 'int', natural: 'int', number: 'double',
  real: 'double', double: 'double', float: 'double', decimal: 'double',
  boolean: 'boolean', bool: 'boolean', string: 'string', str: 'string', char: 'string', text: 'string',
};
const kindOfType = (t?: string): Kind => UML_TYPES[(t ?? '').trim().toLowerCase()] ?? 'other';

/** A type name from the model, reduced to something that can stand in code (generic arguments allowed). */
const safeTypeName = (t: string) => {
  const s = translit(t.trim()).replace(/[^A-Za-z0-9_<>,.[\] ]/g, '').replace(/\s+/g, ' ').trim();
  return /^[A-Za-z_][\w.]*(<[\w ,.<>[\]]*>)?(\[\])*$/.test(s) ? s : 'Object';
};

/** Date and time types of the model in each language (Rust has none in std: ISO text). */
const DATE_TYPES: Record<string, Record<Lang, string>> = {
  date: { java: 'LocalDate', csharp: 'DateOnly', python: 'date', typescript: 'Date', rust: 'String' },
  time: { java: 'LocalTime', csharp: 'TimeOnly', python: 'time', typescript: 'Date', rust: 'String' },
  datetime: { java: 'LocalDateTime', csharp: 'DateTime', python: 'datetime', typescript: 'Date', rust: 'String' },
};
DATE_TYPES.localdate = DATE_TYPES.date;
DATE_TYPES.timestamp = DATE_TYPES.localdatetime = DATE_TYPES.datetime;
const dateType = (t: string | undefined, lang: Lang) => DATE_TYPES[(t ?? '').trim().toLowerCase()]?.[lang];

function typeName(t: string | undefined, lang: Lang, many = false): string {
  const k = kindOfType(t);
  let base: string;
  const date = dateType(t, lang);
  if (lang === 'rust') {
    const r = !t?.trim() ? 'i64' : date ?? ({ int: 'i64', double: 'f64', boolean: 'bool', string: 'String', other: safeTypeName(t) } as const)[k];
    return many ? `Vec<${r}>` : r;
  }
  if (!t?.trim()) base = lang === 'java' ? 'Object' : lang === 'csharp' ? 'object' : lang === 'python' ? 'object' : 'unknown';
  else if (date) base = date;
  else if (lang === 'csharp') base = ({ int: 'int', double: 'double', boolean: 'bool', string: 'string', other: safeTypeName(t) } as const)[k];
  else if (lang === 'java') base = ({ int: 'int', double: 'double', boolean: 'boolean', string: 'String', other: safeTypeName(t) } as const)[k];
  else if (lang === 'python') base = ({ int: 'int', double: 'float', boolean: 'bool', string: 'str', other: safeTypeName(t) } as const)[k];
  else base = ({ int: 'number', double: 'number', boolean: 'boolean', string: 'string', other: safeTypeName(t) } as const)[k];
  if (!many) return base;
  if (lang === 'java') return `List<${({ int: 'Integer', double: 'Double', boolean: 'Boolean' } as Record<string, string>)[base] ?? base}>`;
  if (lang === 'csharp') return `List<${base}>`;
  if (lang === 'python') return `list[${base}]`;
  return `${base}[]`;
}

const isMany = (m?: string) => {
  const s = (m ?? '').replace(/[[\]\s]/g, '');
  if (!s) return false;
  const upper = s.includes('..') ? s.split('..')[1] : s;
  return upper === '*' || upper === 'n' || (/^\d+$/.test(upper) && Number(upper) > 1);
};

function defaultValue(t: string | undefined, lang: Lang, many = false): string {
  if (lang === 'rust') {
    if (many) return 'Vec::new()';
    if (dateType(t, 'rust')) return 'String::new()';
    return ({ int: '0', double: '0.0', boolean: 'false', string: 'String::new()', other: 'Default::default()' } as const)[kindOfType(t)];
  }
  if (many) return lang === 'java' ? 'new ArrayList<>()' : lang === 'csharp' ? 'new()' : '[]';
  switch (kindOfType(t)) {
    case 'int': return '0';
    case 'double': return lang === 'java' || lang === 'csharp' ? '0.0' : '0';
    case 'boolean': return lang === 'python' ? 'False' : 'false';
    case 'string': return '""';
    default: return lang === 'python' ? 'None' : 'null';
  }
}

// ---------------------------------------------------------------------------- pseudo code → code

type Scope = {
  lang: Lang;
  /** Attributes of the class (prefixed with this. / self.). */
  attrs: Set<string>;
  /** Known variables and their kinds (parameters, attributes, declared locals). */
  vars: Map<string, Kind>;
  /** Locals declared at the top of the function (Java / TypeScript). */
  hoisted: Map<string, Kind>;
  usesInput: boolean;
  usesList: boolean;
  /** Name of the receiver in generated code (self / this). */
  selfRef?: string;
  /** Names of attributes and parameters as written in code (Rust: snake_case). */
  rename?: Map<string, string>;
  /** Variables, parameters and attributes that get assigned (Rust: `mut` parameters, `&mut self`). */
  assigned: Set<string>;
};

/** Splits off string literals so replacements only touch code. */
function mapCode(s: string, fn: (code: string) => string): string {
  return s.split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/).map((part, i) => (i % 2 ? part : fn(part))).join('');
}

function expr(text: string, sc: Scope, condition = false): string {
  let s = text.trim().replace(/\?\s*$/, '').trim();
  s = s.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'");
  const py = sc.lang === 'python';
  return mapCode(s, c => {
    c = c.replace(/:=|←|<-(?=\s)/g, '=').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/≠|<>/g, '!=').replace(/×|·/g, '*').replace(/÷/g, '/');
    if (condition) c = c.replace(/(^|[^<>!=:])=(?!=)/g, '$1==');
    c = c.replace(/\b(and|und|AND|UND)\b/g, py ? 'and' : '&&').replace(/\b(or|oder|OR|ODER)\b/g, py ? 'or' : '||')
      .replace(/\b(not|nicht|NOT|NICHT)\b\s*/g, py ? 'not ' : '!')
      .replace(/\b(true|wahr|TRUE|WAHR)\b/g, py ? 'True' : 'true').replace(/\b(false|falsch|FALSE|FALSCH)\b/g, py ? 'False' : 'false')
      .replace(/\b(mod|MOD)\b/g, '%').replace(/\b(div|DIV)\b/g, py ? '//' : '/');
    if (py) c = c.replace(/&&/g, ' and ').replace(/\|\|/g, ' or ').replace(/!(?!=)/g, 'not ').replace(/\bnull\b/g, 'None').replace(/ {2,}/g, ' ');
    // Attributes: self.x / this.x (not after a dot, not when it is a call of something else).
    const rust = sc.lang === 'rust';
    if (rust) c = c.replace(/\bnull\b/g, 'None');
    if ((sc.lang === 'python' || sc.lang === 'typescript' || rust) && (sc.attrs.size || sc.rename?.size)) {
      const me = sc.selfRef ?? (py || rust ? 'self' : 'this');
      c = c.replace(/(^|[^.\w])([A-Za-z_]\w*)\b/g, (m, pre: string, name: string) => {
        const to = sc.rename?.get(name) ?? name;
        if (sc.attrs.has(name) && !sc.vars.has(`local:${name}`)) return `${pre}${me}.${to}`;
        return to !== name ? `${pre}${to}` : m;
      });
    }
    // Rust functions are snake_case: printSum(x) → print_sum(x) (not after . or ::, not Some( / Vec::new().
    if (rust) c = c.replace(/(^|[^\w.:])([a-z][a-z0-9]*[A-Z]\w*)(\s*\()/g, (_m, pre: string, name: string, par: string) => `${pre}${snake(name, name)}${par}`);
    // Rust does not mix integers and floats: next to an f64 variable, 1 becomes 1.0.
    if (rust && (c.match(/[A-Za-z_]\w*/g) ?? []).some(id => sc.vars.get(id) === 'double')) {
      c = c.replace(/(^|[^\w.])(\d+)(?![\w.])/g, '$1$2.0');
    }
    return c;
  }).trim();
}

/** Comma-separated arguments at the top level (not inside quotes or brackets). */
function splitArgs(s: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = '', quote = '';
  for (const ch of s) {
    if (quote) { cur += ch; if (ch === quote) quote = ''; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if ('([{'.includes(ch)) depth++;
    if (')]}'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function inferKind(e: string, sc: Scope): Kind {
  const s = e.trim();
  if (/^["']/.test(s)) return 'string';
  if (/^-?\d+$/.test(s)) return 'int';
  if (/^-?\d*\.\d+$/.test(s)) return 'double';
  if (/^(true|false|wahr|falsch)$/i.test(s) || /(==|!=|<=|>=|[<>]|\b(and|or|not|und|oder|nicht)\b)/.test(s)) return 'boolean';
  if (/"/.test(s)) return 'string';
  const refs = s.match(/[A-Za-z_]\w*/g) ?? [];
  for (const r of refs) { const k = sc.vars.get(r); if (k === 'double') return 'double'; }
  for (const r of refs) { const k = sc.vars.get(r); if (k && k !== 'other') return k; }
  if (/\//.test(s)) return 'double';
  return 'int';
}

const jType = (k: Kind) => ({ int: 'int', double: 'double', boolean: 'boolean', string: 'String', other: 'Object' })[k];
const csType = (k: Kind) => ({ int: 'int', double: 'double', boolean: 'bool', string: 'string', other: 'object?' })[k];
const tType = (k: Kind) => ({ int: 'number', double: 'number', boolean: 'boolean', string: 'string', other: 'unknown' })[k];

/** Declares a variable the first time it is assigned (hoisted for Java / TypeScript, so it is visible after loops). */
function declare(name: string, kind: Kind, sc: Scope) {
  if (sc.vars.has(name) || sc.attrs.has(name)) return;
  sc.vars.set(name, kind);
  sc.vars.set(`local:${name}`, kind);
  if (sc.lang !== 'python') sc.hoisted.set(name, kind);
}

/** Rust: `x := "text"` needs an owned String. */
const owned = (value: string, sc: Scope) => (sc.lang === 'rust' && /^"(?:[^"\\]|\\.)*"$/.test(value) ? `${value}.to_string()` : value);
const rsType = (k: Kind) => ({ int: 'i64', double: 'f64', boolean: 'bool', string: 'String', other: '' })[k];
function rsDecl(n: string, k: Kind, ind: string) {
  return k === 'other' ? `${ind}let mut ${n} = Default::default();` : `${ind}let mut ${n}: ${rsType(k)} = ${k === 'string' ? 'String::new()' : k === 'boolean' ? 'false' : k === 'double' ? '0.0' : '0'};`;
}

const end = (sc: Scope) => (sc.lang === 'python' ? '' : ';');
const comment = (s: string, sc: Scope) => `${sc.lang === 'python' ? '#' : '//'} ${s.replace(/[\r\n]+/g, ' ')}`;

function inputCall(kind: Kind, sc: Scope, prompt: string): string {
  sc.usesInput = true;
  if (sc.lang === 'rust') return kind === 'string' ? 'read_line()' : `read_line().parse::<${kind === 'double' ? 'f64' : kind === 'boolean' ? 'bool' : 'i64'}>().unwrap()`;
  if (sc.lang === 'csharp') return kind === 'string' ? 'Console.ReadLine() ?? ""' : `${kind === 'double' ? 'double' : kind === 'boolean' ? 'bool' : 'int'}.Parse(Console.ReadLine() ?? "")`;
  if (sc.lang === 'java') return kind === 'string' ? 'IN.nextLine()' : kind === 'double' ? 'IN.nextDouble()' : kind === 'boolean' ? 'IN.nextBoolean()' : 'IN.nextInt()';
  if (sc.lang === 'python') return kind === 'string' ? `input(${JSON.stringify(`${prompt}: `)})` : `${kind === 'double' ? 'float' : 'int'}(input(${JSON.stringify(`${prompt}: `)}))`;
  return kind === 'string' ? `prompt(${JSON.stringify(prompt)}) ?? ''` : `Number(prompt(${JSON.stringify(prompt)}))`;
}

/** One line of pseudo code → one or more lines of code. */
function statement(line: string, sc: Scope): string[] {
  const t = line.trim().replace(/;$/, '');
  if (!t) return [];
  let m: RegExpExecArray | null;
  if ((m = /^(?:input|read|eingabe|einlesen|lies|lese)\s*:?\s+(.+)$/i.exec(t))) {
    return splitArgs(m[1]).map(v => {
      const name = ident(v.replace(/\s+/g, '_'));
      const kind = sc.vars.get(name) ?? 'int';
      declare(name, kind, sc);
      sc.assigned.add(name);
      const target = expr(name, sc);
      return `${target} = ${inputCall(kind, sc, v.trim())}${end(sc)}`;
    });
  }
  if ((m = /^(?:output|print|write|ausgabe|ausgeben|gib\s+aus|drucke|schreibe?)\s*:?\s+(.+)$/i.exec(t))) {
    const args = splitArgs(m[1]).map(a => expr(a, sc));
    if (sc.lang === 'java') return [`System.out.println(${args.join(' + " " + ') || '""'});`];
    if (sc.lang === 'rust') return [`println!(${JSON.stringify(args.map(() => '{}').join(' '))}${args.map(a => `, ${a}`).join('')});`];
    if (sc.lang === 'csharp') return [`Console.WriteLine(${args.join(' + " " + ') || '""'});`];
    if (sc.lang === 'python') return [`print(${args.join(', ')})`];
    return [`console.log(${args.join(', ')});`];
  }
  if ((m = /^(?:return|rückgabe|zurückgeben|gib\s+zurück|zurück)\s*:?\s*(.*)$/i.exec(t))) {
    return [`return${m[1].trim() ? ` ${expr(m[1], sc)}` : ''}${end(sc)}`];
  }
  if (/^(break|exit|exit loop|abbruch|verlasse.*|leave.*)$/i.test(t)) return [`break${end(sc)}`];
  if (/^(continue|weiter)$/i.test(t)) return [`continue${end(sc)}`];
  if ((m = /^([A-Za-z_][\w]*)\s*(?::=|←|<-|=(?!=))\s*(.+)$/.exec(t))) {
    const name = m[1];
    const value = expr(m[2], sc);
    if (!sc.attrs.has(name)) declare(name, inferKind(value, sc), sc);
    sc.assigned.add(name);
    return [`${expr(name, sc)} = ${owned(value, sc)}${end(sc)}`];
  }
  if ((m = /^([A-Za-z_][\w.[\]]*)\s*(?::=|←|<-|=(?!=)|\+=|-=|\*=|\/=)\s*(.+)$/.exec(t))) {
    sc.assigned.add(m[1].split(/[.[]/)[0]);
    return [`${expr(t, sc)}${end(sc)}`];
  }
  if ((m = /^([A-Za-z_]\w*)\s*(\+\+|--)$/.exec(t))) sc.assigned.add(m[1]);
  if (m) return [sc.lang === 'python' || sc.lang === 'rust' ? `${expr(m[1], sc)} ${m[2] === '++' ? '+=' : '-='} 1${end(sc)}` : `${expr(m[1], sc)}${m[2]};`];
  // A plain sentence ("sort the list") is not code.
  if (/^[\p{L}\d_]+(\s+[\p{L}\d_"'.,]+)+$/u.test(t) && !/[()=+\-*/<>]/.test(t)) return [comment(`TODO: ${t}`, sc)];
  return [`${expr(t, sc)}${end(sc)}`];
}

function callStatement(text: string, sc: Scope): string[] {
  const t = text.trim();
  if (!t) return [];
  if (/^[\p{L}_][\p{L}\d_ ]*$/u.test(t) && !t.includes('(')) {
    const name = sc.lang === 'python' || sc.lang === 'rust' ? snake(t, 'subroutine') : camel(t, 'subroutine');
    return [`${name}()${end(sc)}`];
  }
  return statement(t, sc);
}

type ForLoop = { var: string; from: string; to: string; step?: string } | { each: string; items: string } | { times: string } | undefined;
function parseFor(text: string): ForLoop {
  const t = text.trim();
  let m = /^(?:for|für|fuer|zähle|zaehle)?\s*([A-Za-z_]\w*)\s*(?::=|=|←|von|from)\s*(.+?)\s+(?:to|bis|\.\.)\s+(.+?)(?:\s+(?:step|schrittweite|by|um)\s+(.+))?$/i.exec(t);
  if (m) return { var: m[1], from: m[2], to: m[3], step: m[4] };
  m = /^(?:for\s+each|foreach|for|für\s+jede[nsr]?|für\s+alle)\s+([A-Za-z_]\w*)\s+(?:in|of|aus)\s+(.+)$/i.exec(t);
  if (m) return { each: m[1], items: m[2] };
  m = /^(?:repeat|wiederhole)\s+(.+?)\s+(?:times|mal)$/i.exec(t);
  if (m) return { times: m[1] };
  return undefined;
}

const loopCondition = (text: string) => text.trim().replace(/^(?:while|solange|wiederhole\s+solange|repeat\s+while|do\s+while)\s+/i, '');

function blocksToCode(blocks: NSBlock[], sc: Scope, depth: number): string[] {
  const ind = (sc.lang === 'python' ? '    ' : '    ').repeat(depth);
  const out: string[] = [];
  const py = sc.lang === 'python';
  const body = (bs: NSBlock[], d = depth + 1) => {
    const lines = blocksToCode(bs, sc, d);
    return lines.length || !py ? lines : [`${'    '.repeat(d)}pass`];
  };
  const rs = sc.lang === 'rust';
  /** Condition in a head: parenthesised in the C family, bare in Python and Rust. */
  const cond = (c: string) => (py || rs ? c : `(${c})`);
  const forever = py ? 'while True' : rs ? 'loop' : 'while (true)';
  const open = (head: string) => out.push(`${ind}${head}${py ? ':' : ' {'}`);
  const close = () => { if (!py) out.push(`${ind}}`); };

  for (const b of blocks) {
    const br = b.branches ?? [];
    switch (b.type) {
      case 'statement':
        for (const line of b.text.split('\n')) for (const s of statement(line, sc)) out.push(ind + s);
        break;
      case 'call':
        for (const line of b.text.split('\n')) for (const s of callStatement(line, sc)) out.push(ind + s);
        break;
      case 'break': {
        const lines = statement(b.text.trim() || 'break', sc);
        out.push(...lines.map(l => ind + (l.startsWith('//') || l.startsWith('#') ? `break${end(sc)}` : l)));
        break;
      }
      case 'if': {
        const c = expr(b.text, sc, true) || 'true';
        open(`if ${cond(c)}`);
        out.push(...body(br[0]?.blocks ?? []));
        const elseBlocks = br[1]?.blocks ?? [];
        if (elseBlocks.length) {
          // else-if chains stay flat.
          if (elseBlocks.length === 1 && elseBlocks[0].type === 'if') {
            const inner = blocksToCode(elseBlocks, sc, depth);
            if (py) { out.push(`${ind}el${inner[0].trimStart()}`, ...inner.slice(1)); }
            else { out.push(`${ind}} else ${inner[0].trimStart()}`, ...inner.slice(1)); }
            break;
          }
          if (py) out.push(`${ind}else:`); else out.push(`${ind}} else {`);
          out.push(...body(elseBlocks));
        }
        close();
        break;
      }
      case 'switch': {
        const subject = expr(b.text, sc) || 'value';
        const isDefault = (l: string) => /^(else|sonst|default|otherwise|andernfalls|\*)$/i.test(l.trim());
        const caseValue = (l: string) => expr(l, sc) || '0';
        if (rs) {
          // match: literals are patterns, anything else becomes a guard; the default arm is required.
          const literal = (v: string) => /^-?\d+(\.\d+)?$|^"(?:[^"\\]|\\.)*"$|^'.'$|^(true|false)$/.test(v);
          const strings = br.some(c => splitArgs(c.label).some(v => /^"/.test(caseValue(v))));
          open(`match ${subject}${strings ? '.as_str()' : ''}`);
          for (const c of br) {
            const vals = splitArgs(c.label).map(caseValue);
            const pat = isDefault(c.label) ? '_' : vals.every(literal) ? vals.join(' | ') : `v if ${vals.map(v => `v == ${v}`).join(' || ')}`;
            out.push(`${ind}    ${pat} => {`, ...blocksToCode(c.blocks, sc, depth + 2), `${ind}    }`);
          }
          if (!br.some(c => isDefault(c.label))) out.push(`${ind}    _ => {}`);
          close();
        } else if (py) {
          br.forEach((c, i) => {
            const head = isDefault(c.label) ? 'else' : `${i === 0 ? 'if' : 'elif'} ${splitArgs(c.label).map(v => `${subject} == ${caseValue(v)}`).join(' or ')}`;
            out.push(`${ind}${head}:`, ...body(c.blocks));
          });
        } else {
          open(`switch (${subject})`);
          for (const c of br) {
            if (isDefault(c.label)) out.push(`${ind}    default: {`);
            else out.push(`${ind}    ${splitArgs(c.label).map(v => `case ${caseValue(v)}:`).join(' ')} {`);
            out.push(...blocksToCode(c.blocks, sc, depth + 2), `${ind}        break;`, `${ind}    }`);
          }
          close();
        }
        break;
      }
      case 'while': {
        const raw = b.text.trim();
        const until = /^(until|bis)\s+/i.exec(raw);
        const c = until ? (py ? `not (${expr(raw.slice(until[0].length), sc, true)})` : `!(${expr(raw.slice(until[0].length), sc, true)})`) : expr(loopCondition(raw), sc, true) || 'true';
        open(c === 'true' ? forever : `while ${cond(c)}`);
        out.push(...body(br[0]?.blocks ?? []));
        close();
        break;
      }
      case 'for': {
        const f = parseFor(b.text);
        if (f && 'var' in f) {
          const v = ident(f.var);
          const from = expr(f.from, sc), to = expr(f.to, sc), step = f.step ? expr(f.step, sc) : '1';
          const known = sc.vars.has(v);
          sc.vars.set(v, 'int');
          const down = /^-/.test(step);
          if (rs) {
            const n = Number(step);
            if (step === '1') open(`for ${v} in ${from}..=${to}`);
            else if (step === '-1') open(`for ${v} in (${to}..=${from}).rev()`);
            else if (down) open(`for ${v} in (${to}..=${from}).rev().step_by(${Number.isFinite(n) ? -n : `(-(${step})) as usize`})`);
            else open(`for ${v} in (${from}..=${to}).step_by(${Number.isFinite(n) ? n : `(${step}) as usize`})`);
          } else if (py) open(`for ${v} in range(${from}, ${to} ${down ? '-' : '+'} 1${step !== '1' ? `, ${step}` : ''})`);
          else {
            const decl = known ? '' : sc.lang === 'typescript' ? 'let ' : 'int ';
            open(`for (${decl}${v} = ${from}; ${v} ${down ? '>=' : '<='} ${to}; ${step === '1' ? `${v}++` : step === '-1' ? `${v}--` : `${v} += ${step}`})`);
          }
          out.push(...body(br[0]?.blocks ?? []));
          close();
          if (!known) sc.vars.delete(v);
        } else if (f && 'each' in f) {
          const v = ident(f.each);
          const items = expr(f.items, sc);
          sc.vars.set(v, 'other');
          open(py ? `for ${v} in ${items}` : rs ? `for ${v} in ${items}.iter()` : sc.lang === 'java' ? `for (var ${v} : ${items})` : sc.lang === 'csharp' ? `foreach (var ${v} in ${items})` : `for (const ${v} of ${items})`);
          out.push(...body(br[0]?.blocks ?? []));
          close();
          sc.vars.delete(v);
        } else if (f && 'times' in f) {
          const n = expr(f.times, sc);
          open(py ? `for _ in range(${n})` : rs ? `for _ in 0..${n}` : sc.lang === 'typescript' ? `for (let i_ = 0; i_ < ${n}; i_++)` : `for (int i_ = 0; i_ < ${n}; i_++)`);
          out.push(...body(br[0]?.blocks ?? []));
          close();
        } else {
          out.push(ind + comment(`TODO: counting loop "${b.text.trim()}"`, sc));
          open(forever);
          out.push(...body(br[0]?.blocks ?? []));
          close();
        }
        break;
      }
      case 'doWhile': {
        const raw = b.text.trim();
        const until = /^(?:until|bis|repeat\s+until|wiederhole\s+bis)\s+/i.exec(raw);
        const cond = expr(until ? raw.slice(until[0].length) : loopCondition(raw), sc, true) || 'false';
        if (rs) {
          // Rust has no do-while: loop with the test at the end.
          out.push(`${ind}loop {`, ...blocksToCode(br[0]?.blocks ?? [], sc, depth + 1),
            `${ind}    if ${until ? cond : `!(${cond})`} {`, `${ind}        break;`, `${ind}    }`, `${ind}}`);
        } else if (py) {
          out.push(`${ind}while True:`, ...body(br[0]?.blocks ?? []));
          out.push(`${ind}    if ${until ? cond : `not (${cond})`}:`, `${ind}        break`);
        } else {
          out.push(`${ind}do {`, ...blocksToCode(br[0]?.blocks ?? [], sc, depth + 1), `${ind}} while (${until ? `!(${cond})` : cond});`);
        }
        break;
      }
      case 'loop':
        open(forever);
        out.push(...body(br[0]?.blocks ?? []));
        close();
        break;
      case 'parallel':
        out.push(ind + comment('parallel branches (run one after the other here)', sc));
        br.forEach((p, i) => {
          out.push(ind + comment(`branch ${i + 1}`, sc));
          out.push(...blocksToCode(p.blocks, sc, depth));
        });
        break;
    }
  }
  return out;
}

function newScope(lang: Lang, attrs: { name: string; type?: string }[], params: { name: string; type?: string }[]): Scope {
  const sc: Scope = { lang, attrs: new Set(attrs.map(a => a.name)), vars: new Map(), hoisted: new Map(), usesInput: false, usesList: false, assigned: new Set() };
  if (lang === 'rust') sc.rename = new Map([...attrs, ...params].map(x => [x.name, snake(x.name, x.name)]));
  for (const a of attrs) sc.vars.set(a.name, kindOfType(a.type));
  for (const p of params) { sc.vars.set(p.name, kindOfType(p.type)); sc.vars.set(`local:${p.name}`, kindOfType(p.type)); }
  return sc;
}

/** Function body from blocks, with hoisted declarations for Java / TypeScript. */
function functionBody(blocks: NSBlock[], sc: Scope, depth: number): string[] {
  const lines = blocksToCode(blocks, sc, depth);
  const ind = '    '.repeat(depth);
  const decls = [...sc.hoisted].map(([n, k]) => (sc.lang === 'rust' ? rsDecl(n, k, ind) : sc.lang === 'java'
    ? `${ind}${jType(k)} ${n} = ${k === 'string' ? '""' : k === 'boolean' ? 'false' : k === 'double' ? '0.0' : k === 'other' ? 'null' : '0'};`
    : sc.lang === 'csharp'
      ? `${ind}${csType(k)} ${n} = ${k === 'string' ? '""' : k === 'boolean' ? 'false' : k === 'double' ? '0.0' : k === 'other' ? 'null' : '0'};`
      : `${ind}let ${n}: ${tType(k)} = ${k === 'string' ? "''" : k === 'boolean' ? 'false' : k === 'other' ? 'undefined' : '0'};`));
  // Locals that are only assigned once at the top are declared in place instead.
  return [...decls, ...lines];
}

// ---------------------------------------------------------------------------- behaviours (structograms, flowcharts)

/** All structograms and flowchart programs of the project. */
export function listBehaviours(pages: DiagramPage[]): Behaviour[] {
  const out: Behaviour[] = [];
  for (const p of pages) {
    if (p.kind === 'structogram') {
      for (const n of p.nodes) if (n.type === 'element' && n.data.kind === 'structogram') out.push({ id: n.id, label: `${n.data.name.trim() || 'Structogram'} · ${p.name}`, pageId: p.id, kind: 'structogram' });
    } else if (p.kind === 'flowchart') {
      for (const s of flowchartStarts(p.nodes, p.edges)) out.push({ id: s.id, label: `${s.name} · ${p.name}`, pageId: p.id, kind: 'flowchart' });
    }
  }
  return out;
}

/** The blocks of a behaviour (a flowchart is converted first). */
export function behaviourBlocks(pages: DiagramPage[], id: string): { blocks: NSBlock[]; warnings: string[]; name: string } | undefined {
  for (const p of pages) {
    const n = p.nodes.find(x => x.id === id);
    if (!n || n.type !== 'element') continue;
    if (n.data.kind === 'structogram') return { blocks: n.data.blocks ?? [], warnings: [], name: n.data.name };
    if (n.data.kind === 'terminator') {
      const r = flowchartToBlocks(p.nodes, p.edges, id);
      return { ...r, warnings: r.warnings.map(w => `${p.name}: ${w}`), name: n.data.name };
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------- classes

type Field = { name: string; type?: string; many: boolean; visibility?: UMLVisibility; isStatic?: boolean; readOnly?: boolean; value?: string; ref?: string };
type ClassInfo = { id: string; c: UMLClass; name: string; base?: string; interfaces: string[]; fields: Field[]; refs: Set<string> };

function analyseClasses(nodes: UMLFlowNode[], edges: UMLFlowEdge[]): ClassInfo[] {
  const classes = nodes.filter((n): n is Extract<UMLFlowNode, { type: 'class' }> => n.type === 'class');
  const used = new Set<string>();
  const info = new Map<string, ClassInfo>();
  for (const n of classes) {
    let name = ident(n.data.name, 'Class');
    for (let i = 2; used.has(name); i++) name = `${ident(n.data.name, 'Class')}${i}`;
    used.add(name);
    info.set(n.id, {
      id: n.id, c: n.data, name, interfaces: [], refs: new Set(),
      fields: n.data.attributes.filter(a => a.name.trim()).map((a: UMLAttribute) => ({
        name: ident(a.name), type: a.type, many: isMany(a.multiplicity), visibility: a.visibility, isStatic: a.isStatic, readOnly: a.isReadOnly, value: a.defaultValue,
      })),
    });
  }
  const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  for (const e of edges) {
    const r = e.data;
    const s = info.get(e.source), t = info.get(e.target);
    if (!r || !s || !t) continue;
    if (r.kind === 'generalization') {
      if (s.c.kind === 'interface' || t.c.kind === 'interface') { if (!s.interfaces.includes(t.name)) s.interfaces.push(t.name); }
      else if (!s.base) s.base = t.name;
      s.refs.add(t.id);
    } else if (r.kind === 'realization') {
      if (!s.interfaces.includes(t.name)) s.interfaces.push(t.name);
      s.refs.add(t.id);
    } else if (r.kind === 'association' || r.kind === 'aggregation' || r.kind === 'composition') {
      const add = (owner: ClassInfo, other: ClassInfo, end: typeof r.source) => {
        const many = isMany(end.multiplicity);
        const base = end.role?.trim() ? ident(end.role) : lowerFirst(other.name) + (many ? 's' : '');
        let name = base;
        for (let i = 2; owner.fields.some(f => f.name === name); i++) name = `${base}${i}`;
        owner.fields.push({ name, type: other.c.name.trim() ? other.name : 'Object', many, visibility: end.visibility ?? '-', ref: other.id, readOnly: end.isReadOnly });
        owner.refs.add(other.id);
      };
      const explicit = r.source.navigability === 'navigable' || r.target.navigability === 'navigable';
      const navTo = (end: typeof r.source) => (explicit ? end.navigability === 'navigable' : end.navigability !== 'nonNavigable');
      if (r.kind === 'association') {
        if (navTo(r.target)) add(s, t, r.target);
        if (navTo(r.source) && s !== t) add(t, s, r.source);
      } else {
        // The whole (target) knows its parts; the part knows the whole only if that end is navigable.
        if (r.source.navigability !== 'nonNavigable') add(t, s, r.source);
        if (r.target.navigability === 'navigable') add(s, t, r.target);
      }
    }
  }
  const all = [...info.values()];
  for (const ci of all) {
    // A bare literal as default of an enumeration-typed attribute: OrderStatus.NEW.
    for (const f of ci.fields) {
      const en = all.find(x => x.c.kind === 'enumeration' && (x.c.name.trim() === f.type?.trim() || x.name === f.type?.trim()));
      const v = f.value?.trim();
      if (en && v && en.c.literals.some(l => ident(l.name) === v || l.name.trim() === v)) f.value = `${en.name}.${ident(v)}`;
    }
    // Every model type named in a field or signature is a reference (TypeScript imports).
    const named = [...ci.fields.map(f => f.type), ...ci.c.methods.flatMap(o => [o.returnType, ...o.parameters.map(p => p.type)])];
    for (const t of named) {
      const words = (t ?? '').match(/[A-Za-z_]\w*/g) ?? [];
      for (const w of words) { const other = all.find(x => x.name === w || x.c.name.trim() === w); if (other && other !== ci) ci.refs.add(other.id); }
    }
  }
  // Base classes first (Python needs them defined before use).
  const out: ClassInfo[] = [];
  const placed = new Set<string>();
  const place = (c: ClassInfo, depth = 0) => {
    if (placed.has(c.id) || depth > 50) return;
    placed.add(c.id);
    const bases = [c.base, ...c.interfaces].map(n => [...info.values()].find(x => x.name === n)).filter((x): x is ClassInfo => !!x);
    bases.forEach(b => place(b, depth + 1));
    out.push(c);
  };
  [...info.values()].forEach(c => place(c));
  return out;
}

const javaVis = (v?: UMLVisibility) => (v === '+' ? 'public ' : v === '-' ? 'private ' : v === '#' ? 'protected ' : v === '~' ? '' : 'public ');
const tsVis = (v?: UMLVisibility) => (v === '-' ? 'private ' : v === '#' ? 'protected ' : '');
const pyName = (name: string, v?: UMLVisibility) => (v === '-' ? `__${name}` : v === '#' ? `_${name}` : name);

const templateParams = (t?: string) => (t ?? '').split(',').map(p => ident(p.split(/->|:/)[0].trim(), '')).filter(Boolean);

type Impl = (op: UMLOperation) => { blocks: NSBlock[]; name: string } | undefined;

function paramsOf(op: UMLOperation): UMLParameter[] {
  return op.parameters.filter(p => p.direction !== 'return' && p.name.trim()).map(p => ({ ...p, name: ident(p.name) }));
}
const isCtor = (op: UMLOperation, cls: string) => /^(constructor|create|__init__|init)$/i.test(op.name.trim()) || ident(op.name) === cls;

/** The behaviour may end without a return although the operation has a result type. */
/** Every path through the blocks ends in a return: the last block returns, or is an if / case selection (with else) whose branches all do. */
function alwaysReturns(blocks: NSBlock[]): boolean {
  const last = blocks[blocks.length - 1];
  if (!last) return false;
  if (last.type === 'statement') return /^\s*return\b/i.test(last.text);
  if (last.type === 'if') return (last.branches ?? []).length === 2 && last.branches!.every(b => alwaysReturns(b.blocks));
  if (last.type === 'switch') {
    const br = last.branches ?? [];
    return br.some(b => /^(else|default|otherwise|sonst)$/i.test(b.label.trim())) && br.every(b => alwaysReturns(b.blocks));
  }
  return false;
}

/** A non-void body needs a result: adds a default return unless the program already returns on every path. */
function ensureReturn(lines: string[], value: string, lang: Lang, ind = '        ', blocks?: NSBlock[]) {
  const last = lines[lines.length - 1]?.trim() ?? '';
  if (/^return\b/.test(last) || (blocks && alwaysReturns(blocks))) return;
  lines.push(`${ind}${lang === 'python' ? '#' : '//'} TODO: the diagram ends without a result`, `${ind}return ${value};`);
}

function javaClass(ci: ClassInfo, impl: Impl, warnings: string[]): CodeFile {
  const c = ci.c;
  const lines: string[] = [];
  const imports = new Set<string>();
  const tp = templateParams(c.templateParameters);
  const generics = tp.length ? `<${tp.join(', ')}>` : '';
  const attrScope = ci.fields.map(f => ({ name: f.name, type: f.type }));
  const ext = ci.base ? ` extends ${ci.base}` : '';
  const impls = ci.interfaces.length ? ` ${c.kind === 'interface' ? 'extends' : 'implements'} ${ci.interfaces.join(', ')}` : '';
  const vis = javaVis(c.visibility === undefined ? '+' : c.visibility);
  if (c.kind === 'enumeration') {
    lines.push(`${vis}enum ${ci.name} {`, `    ${c.literals.map(l => ident(l.name, 'VALUE')).join(',\n    ')}${ci.fields.length ? ';' : ''}`);
  } else {
    const kw = c.kind === 'interface' ? 'interface' : `${c.isAbstract ? 'abstract ' : ''}${c.isLeaf ? 'final ' : ''}class`;
    lines.push(`${vis}${kw} ${ci.name}${generics}${c.kind === 'interface' ? impls : `${ext}${impls}`} {`);
  }
  let usesInput = false;
  if (c.kind !== 'interface') {
    for (const f of ci.fields) {
      if (f.many) imports.add('java.util.List').add('java.util.ArrayList');
      // A final field must be initialised: without a value from the model it gets the type's default.
      const init = f.value?.trim() ? ` = ${f.value.trim()}` : f.many ? ' = new ArrayList<>()' : f.readOnly ? ` = ${defaultValue(f.type, 'java')}` : '';
      lines.push(`    ${javaVis(f.visibility)}${f.isStatic ? 'static ' : ''}${f.readOnly ? 'final ' : ''}${typeName(f.type, 'java', f.many)} ${f.name}${init};`);
    }
  }
  const ops = c.methods.filter(o => o.name.trim());
  if (ops.length && ci.fields.length) lines.push('');
  ops.forEach((op, i) => {
    if (i) lines.push('');
    const params = paramsOf(op);
    const ps = params.map(p => `${typeName(p.type, 'java', isMany(p.multiplicity))} ${p.name}`).join(', ');
    const ctor = isCtor(op, ci.name);
    const ret = op.returnType?.trim() ? typeName(op.returnType, 'java', isMany(op.returnMultiplicity)) : 'void';
    const head = ctor ? `${javaVis(op.visibility)}${ci.name}(${ps})` : `${c.kind === 'interface' ? '' : javaVis(op.visibility)}${op.isStatic ? 'static ' : ''}${op.isAbstract && c.kind !== 'interface' ? 'abstract ' : ''}${ret} ${ident(op.name)}(${ps})`;
    if (op.isAbstract || (c.kind === 'interface' && !op.isStatic)) { lines.push(`    ${head};`); return; }
    lines.push(`    ${head} {`);
    const body = impl(op);
    if (body) {
      const sc = newScope('java', op.isStatic ? [] : attrScope, params);
      lines.push(...functionBody(body.blocks, sc, 2));
      if (!ctor && ret !== 'void') ensureReturn(lines, defaultValue(op.returnType, 'java', isMany(op.returnMultiplicity)), 'java', undefined, body.blocks);
      usesInput ||= sc.usesInput;
    } else {
      lines.push('        // TODO: implement');
      if (!ctor && ret !== 'void') lines.push(`        return ${defaultValue(op.returnType, 'java', isMany(op.returnMultiplicity))};`);
    }
    lines.push('    }');
  });
  if (usesInput) {
    imports.add('java.util.Scanner');
    lines.splice(1, 0, '    private static final Scanner IN = new Scanner(System.in);', '');
  }
  lines.push('}');
  if (ops.some(o => o.parameters.some(p => isMany(p.multiplicity)) || isMany(o.returnMultiplicity))) imports.add('java.util.List');
  void warnings;
  const code = lines.join('\n');
  for (const t of ['LocalDate', 'LocalTime', 'LocalDateTime']) if (new RegExp(`\\b${t}\\b`).test(code)) imports.add(`java.time.${t}`);
  const head = [...imports].sort().map(i => `import ${i};`);
  return { name: `${ci.name}.java`, code: [...head, ...(head.length ? [''] : []), ...lines, ''].join('\n') };
}

const csVis = (v?: UMLVisibility) => (v === '+' ? 'public ' : v === '-' ? 'private ' : v === '#' ? 'protected ' : v === '~' ? 'internal ' : 'public ');

/**
 * C#: one file per classifier. Methods that redefine a method of a base class in the diagram get `override`;
 * the base method becomes `virtual` (unless it is abstract). Members keep the names of the model.
 */
function csClass(ci: ClassInfo, all: ClassInfo[], impl: Impl): CodeFile {
  const c = ci.c;
  const lines: string[] = [];
  const usings = new Set(['System']);
  const tp = templateParams(c.templateParameters);
  const generics = tp.length ? `<${tp.join(', ')}>` : '';
  const byName = (n?: string) => all.find(x => x.name === n);
  const opKey = (o: UMLOperation) => `${ident(o.name)}/${paramsOf(o).length}`;
  /** Operations of the base classes (transitively). */
  const baseOps = (x: ClassInfo, depth = 0): UMLOperation[] => {
    const b = byName(x.base);
    return b && depth < 50 ? [...b.c.methods, ...baseOps(b, depth + 1)] : [];
  };
  const ifaceOfBases = (x: ClassInfo, depth = 0): UMLOperation[] => {
    const bs = byName(x.base);
    if (!bs || depth > 50) return [];
    const own = bs.c.isAbstract ? bs.interfaces.flatMap(n => byName(n)?.c.methods ?? []) : [];
    return [...own, ...ifaceOfBases(bs, depth + 1)];
  };
  // Interface operations an abstract base re-declares as abstract are overridden here, too.
  const inherited = new Set([...baseOps(ci), ...ifaceOfBases(ci)].filter(o => !o.isStatic).map(opKey));
  /** Operations redefined in some subclass. */
  const derivedOf = (x: ClassInfo, depth = 0): ClassInfo[] => (depth > 50 ? [] : all.filter(d => d.base === x.name).flatMap(d => [d, ...derivedOf(d, depth + 1)]));
  const redefined = new Set(derivedOf(ci).flatMap(d => d.c.methods).map(opKey));
  const attrScope = ci.fields.map(f => ({ name: f.name, type: f.type }));
  if (c.kind === 'enumeration') {
    lines.push(`${csVis(c.visibility)}enum ${ci.name}`, '{', ...c.literals.map(l => `    ${ident(l.name, 'VALUE')},`), '}', '');
    return { name: `${ci.name}.cs`, code: ['using System;', '', ...lines].join('\n') };
  }
  const supers = [ci.base, ...ci.interfaces].filter(Boolean);
  if (c.kind === 'interface') {
    lines.push(`${csVis(c.visibility)}interface ${ci.name}${generics}${supers.length ? ` : ${supers.join(', ')}` : ''}`, '{');
    for (const f of ci.fields) {
      if (f.many) usings.add('System.Collections.Generic');
      lines.push(`    ${typeName(f.type, 'csharp', f.many)} ${f.name} { get;${f.readOnly ? '' : ' set;'} }`);
    }
    for (const op of c.methods.filter(o => o.name.trim())) {
      if (isMany(op.returnMultiplicity) || op.parameters.some(p => isMany(p.multiplicity))) usings.add('System.Collections.Generic');
      lines.push(`    ${op.returnType?.trim() ? typeName(op.returnType, 'csharp', isMany(op.returnMultiplicity)) : 'void'} ${ident(op.name)}(${paramsOf(op).map(p => `${typeName(p.type, 'csharp', isMany(p.multiplicity))} ${p.name}`).join(', ')});`);
    }
    lines.push('}', '');
  } else {
    lines.push(`${csVis(c.visibility)}${c.isAbstract ? 'abstract ' : ''}${c.isLeaf ? 'sealed ' : ''}class ${ci.name}${generics}${supers.length ? ` : ${supers.join(', ')}` : ''}`, '{');
    for (const f of ci.fields) {
      if (f.many) usings.add('System.Collections.Generic');
      const init = f.value?.trim() ? f.value.trim() : f.many ? 'new()' : kindOfType(f.type) === 'string' && !f.isStatic ? '""' : '';
      const t = typeName(f.type, 'csharp', f.many);
      // Reference types without a value may be null until they are set.
      const nullable = !init && !f.many && kindOfType(f.type) === 'other' ? '?' : '';
      lines.push(`    ${csVis(f.visibility)}${f.isStatic ? 'static ' : ''}${f.readOnly ? 'readonly ' : ''}${t}${nullable} ${f.name}${init ? ` = ${init}` : ''};`);
    }
    const ops = c.methods.filter(o => o.name.trim());
    ops.forEach((op, i) => {
      if (i || ci.fields.length) lines.push('');
      const params = paramsOf(op);
      if (isMany(op.returnMultiplicity) || params.some(p => isMany(p.multiplicity))) usings.add('System.Collections.Generic');
      const ps = params.map(p => `${typeName(p.type, 'csharp', isMany(p.multiplicity))} ${p.name}`).join(', ');
      const ctor = isCtor(op, ci.name);
      const ret = op.returnType?.trim() ? typeName(op.returnType, 'csharp', isMany(op.returnMultiplicity)) : 'void';
      const mod = op.isStatic ? 'static ' : op.isAbstract ? (inherited.has(opKey(op)) ? 'abstract override ' : 'abstract ')
        : inherited.has(opKey(op)) ? 'override ' : redefined.has(opKey(op)) ? 'virtual ' : '';
      const head = ctor ? `${csVis(op.visibility)}${ci.name}(${ps})` : `${csVis(op.visibility)}${mod}${ret} ${ident(op.name)}(${ps})`;
      if (op.isAbstract) { lines.push(`    ${head};`); return; }
      lines.push(`    ${head}`, '    {');
      const body = impl(op);
      if (body) {
        lines.push(...functionBody(body.blocks, newScope('csharp', op.isStatic ? [] : attrScope, params), 2));
        if (!ctor && ret !== 'void') ensureReturn(lines, defaultValue(op.returnType, 'csharp', isMany(op.returnMultiplicity)), 'csharp', undefined, body.blocks);
      } else if (ctor) {
        lines.push('        // TODO: initialise');
      } else {
        lines.push('        throw new NotImplementedException();');
      }
      lines.push('    }');
    });
    // Interface operations nobody in the hierarchy declares: C# needs them (abstract, or a stub).
    const declared = new Set([...ops, ...baseOps(ci)].map(opKey));
    const ifaceOps = (x: ClassInfo, depth = 0): UMLOperation[] => (depth > 50 ? [] : x.interfaces.flatMap(n => {
      const i = byName(n);
      return i ? [...i.c.methods, ...ifaceOps(i, depth + 1)] : [];
    }));
    const missing = ifaceOps(ci).filter(o => o.name.trim() && !o.isStatic && !declared.has(opKey(o)));
    // A concrete class must implement what its abstract bases leave open.
    if (!c.isAbstract) {
      const done = new Set(ops.filter(o => !o.isAbstract).map(opKey));
      const open: UMLOperation[] = [];
      for (let b = byName(ci.base), d = 0; b && d < 50; b = byName(b.base), d++) {
        for (const o of b.c.methods) if (o.isAbstract && !done.has(opKey(o))) open.push(o);
        if (b.c.isAbstract) for (const o of ifaceOps(b)) if (!o.isStatic && !done.has(opKey(o)) && !b.c.methods.some(m => !m.isAbstract && opKey(m) === opKey(o))) open.push(o);
        b.c.methods.filter(o => !o.isAbstract).forEach(o => done.add(opKey(o)));
      }
      for (const op of open.filter((o, i) => open.findIndex(x => opKey(x) === opKey(o)) === i)) {
        const ps = paramsOf(op).map(p => `${typeName(p.type, 'csharp', isMany(p.multiplicity))} ${p.name}`).join(', ');
        const ret = op.returnType?.trim() ? typeName(op.returnType, 'csharp', isMany(op.returnMultiplicity)) : 'void';
        lines.push('', `    public override ${ret} ${ident(op.name)}(${ps})`, '    {', '        throw new NotImplementedException();', '    }');
      }
    }
    for (const op of missing.filter((o, i) => missing.findIndex(x => opKey(x) === opKey(o)) === i)) {
      const ps = paramsOf(op).map(p => `${typeName(p.type, 'csharp', isMany(p.multiplicity))} ${p.name}`).join(', ');
      const ret = op.returnType?.trim() ? typeName(op.returnType, 'csharp', isMany(op.returnMultiplicity)) : 'void';
      lines.push('');
      if (c.isAbstract) lines.push(`    public abstract ${ret} ${ident(op.name)}(${ps});`);
      else lines.push(`    public ${ret} ${ident(op.name)}(${ps})`, '    {', '        throw new NotImplementedException();', '    }');
    }
    lines.push('}', '');
  }
  const head = [...usings].sort((a, b) => a.length - b.length).map(u => `using ${u};`);
  return { name: `${ci.name}.cs`, code: [...head, '', ...lines].join('\n') };
}

const RS_READ_LINE = [
  '/// Reads one line from standard input.',
  'fn read_line() -> String {',
  '    let mut line = String::new();',
  '    std::io::stdin().read_line(&mut line).expect("input");',
  '    line.trim().to_string()',
  '}',
];
const pascal = (raw: string, fallback: string) => {
  const w = words(raw);
  return w.length ? ident(w.map(x => x[0].toUpperCase() + x.slice(1).toLowerCase()).join(''), fallback) : fallback;
};

/**
 * Rust has no classes: a class becomes a struct with an `impl` block (constructor `new`), an interface a trait,
 * the abstract operations of a class a trait `<Name>Trait`. Specialisation is modelled by composition: the
 * subclass holds its base in a `base` field and implements the base's trait. Associations become
 * `Option<Box<T>>` (or `Vec<T>` for many). All in one `lib.rs`.
 */
function rustClasses(classes: ClassInfo[], impl: Impl): CodeFile {
  const out: string[] = ['//! Generated by EasyGraphx from the class diagram.', ''];
  const byName = (n?: string) => classes.find(x => x.name === n);
  const kindOf = (t?: string) => byName(t?.trim() ? safeTypeName(t) : undefined)?.c.kind;
  const opKey = (o: UMLOperation) => `${ident(o.name)}/${paramsOf(o).length}`;
  const traitName = (ci: ClassInfo) => (ci.c.kind === 'interface' ? ci.name : `${ci.name}Trait`);
  const hasTrait = (ci: ClassInfo) => ci.c.kind === 'interface' || ci.c.methods.some(m => m.isAbstract && m.name.trim());
  let usesInput = false;

  const fieldType = (f: Field) => {
    const k = kindOfType(f.type);
    const base = typeName(f.type, 'rust');
    if (f.many) return `Vec<${kindOf(f.type) === 'interface' ? `Box<dyn ${base}>` : base}>`;
    if (k !== 'other') return base;
    const ck = kindOf(f.type);
    return ck === 'enumeration' ? `Option<${base}>` : ck === 'interface' ? `Option<Box<dyn ${base}>>` : `Option<Box<${base}>>`;
  };
  const fieldInit = (f: Field) => {
    if (f.many) return 'Vec::new()';
    const k = kindOfType(f.type);
    const v = f.value?.trim();
    if (k === 'other') return 'None';
    if (!v) return defaultValue(f.type, 'rust');
    if (k === 'string') return /^".*"$/.test(v) ? `String::from(${v})` : 'String::new()';
    if (k === 'double' && /^-?\d+$/.test(v)) return `${v}.0`;
    if (k === 'boolean') return /^(true|false)$/i.test(v) ? v.toLowerCase() : 'false';
    return /^-?[\d.]+$/.test(v) ? v : defaultValue(f.type, 'rust');
  };
  const paramList = (op: UMLOperation, assigned: Set<string>) => paramsOf(op).map(p => `${assigned.has(p.name) ? 'mut ' : ''}${snake(p.name, p.name)}: ${typeName(p.type, 'rust', isMany(p.multiplicity))}`);
  const ret = (op: UMLOperation) => (op.returnType?.trim() ? ` -> ${typeName(op.returnType, 'rust', isMany(op.returnMultiplicity))}` : '');
  /** Signature and body of an operation. The receiver follows {query}: &self, otherwise &mut self. */
  const method = (ci: ClassInfo, op: UMLOperation, vis: string, ind: string, withBody = true) => {
    const attrs = op.isStatic ? [] : ci.fields.filter(f => !f.isStatic).map(f => ({ name: f.name, type: f.type }));
    const sc = newScope('rust', attrs, paramsOf(op));
    const body = withBody ? impl(op) : undefined;
    const lines = body ? functionBody(body.blocks, sc, ind.length / 4 + 1) : [];
    if (body && op.returnType?.trim()) ensureReturn(lines, defaultValue(op.returnType, 'rust', isMany(op.returnMultiplicity)), 'rust', ind + '    ', body.blocks);
    if (!body && withBody) lines.push(`${ind}    todo!()`);
    usesInput ||= sc.usesInput;
    const recv = op.isStatic ? [] : [op.isQuery ? '&self' : '&mut self'];
    const head = `${ind}${vis}fn ${snake(op.name, 'operation')}(${[...recv, ...paramList(op, sc.assigned)].join(', ')})${ret(op)}`;
    return withBody ? [`${head} {`, ...lines, `${ind}}`] : [`${head};`];
  };

  for (const ci of classes) {
    const c = ci.c;
    const pubv = (v?: UMLVisibility) => (v === '+' || v === undefined ? 'pub ' : v === '#' ? 'pub(crate) ' : '');
    if (c.kind === 'enumeration') {
      out.push('#[derive(Debug, Clone, Copy, PartialEq, Eq)]', `${pubv(c.visibility)}enum ${ci.name} {`, ...c.literals.map(l => `    ${pascal(l.name, 'Value')},`), '}', '');
      continue;
    }
    if (c.kind === 'interface') {
      const supers = ci.interfaces.filter(n => byName(n));
      out.push(`${pubv(c.visibility)}trait ${ci.name}${supers.length ? `: ${supers.join(' + ')}` : ''} {`);
      for (const f of ci.fields) out.push(`    // attribute ${f.name}: provide it through a getter`);
      for (const op of c.methods.filter(o => o.name.trim() && !o.isStatic)) out.push(...method(ci, op, '', '    ', false));
      out.push('}', '');
      continue;
    }
    const dyn = ci.fields.some(f => kindOf(f.type) === 'interface');
    if (c.templateParameters?.trim()) out.push(`// Template parameters ${c.templateParameters.trim()} are not generated.`);
    out.push(`#[derive(${dyn ? 'Default' : 'Debug, Clone, Default'})]`, `${pubv(c.visibility)}struct ${ci.name} {`);
    if (ci.base) out.push(`    /// ${ci.name} specialises ${ci.base} (Rust has no inheritance).`, `    pub base: ${ci.base},`);
    for (const f of ci.fields.filter(f => !f.isStatic)) out.push(`    ${pubv(f.visibility)}${snake(f.name, f.name)}: ${fieldType(f)},`);
    out.push('}', '');
    // Abstract operations form a trait that subclasses implement.
    const abstract = c.methods.filter(o => o.isAbstract && o.name.trim());
    if (abstract.length) {
      out.push(`pub trait ${traitName(ci)} {`, ...abstract.flatMap(op => method(ci, op, '', '    ', false)), '}', '');
    }
    // Operations that belong to a trait are implemented there.
    const traits: ClassInfo[] = [];
    for (const n of ci.interfaces) { const t = byName(n); if (t && hasTrait(t)) traits.push(t); }
    for (let b = byName(ci.base), d = 0; b && d < 50; b = byName(b.base), d++) {
      if (hasTrait(b) && b.c.kind !== 'interface') traits.push(b);
      for (const n of b.interfaces) { const t = byName(n); if (t && hasTrait(t) && !c.isAbstract) traits.push(t); }
    }
    const traitOps = (t: ClassInfo) => t.c.methods.filter(o => o.name.trim() && !o.isStatic && (t.c.kind === 'interface' || o.isAbstract));
    const inTrait = new Set(traits.flatMap(traitOps).map(opKey));
    const own = c.methods.filter(o => o.name.trim() && !o.isAbstract && !inTrait.has(opKey(o)));
    const ctor = own.find(o => isCtor(o, ci.name));
    const statics = ci.fields.filter(f => f.isStatic);
    out.push(`impl ${ci.name} {`);
    for (const f of statics) out.push(`    ${pubv(f.visibility)}const ${snake(f.name, f.name).toUpperCase()}: ${typeName(f.type, 'rust', f.many)} = ${fieldInit(f)}; // static attribute`);
    // Constructor: the struct with its initial values, then the linked behaviour (on `this`).
    const fields = [...(ci.base ? ['base: Default::default()'] : []), ...ci.fields.filter(f => !f.isStatic).map(f => `${snake(f.name, f.name)}: ${fieldInit(f)}`)];
    const ctorParams = ctor ? paramsOf(ctor) : [];
    const sc = newScope('rust', ci.fields.filter(f => !f.isStatic).map(f => ({ name: f.name, type: f.type })), ctorParams);
    sc.selfRef = 'this';
    const body = ctor ? impl(ctor) : undefined;
    const lines = body ? functionBody(body.blocks, sc, 2) : [];
    usesInput ||= sc.usesInput;
    out.push(`    pub fn new(${ctor ? paramList(ctor, sc.assigned).join(', ') : ''}) -> Self {`);
    if (lines.length) out.push(`        let mut this = Self { ${fields.join(', ')} };`, ...lines, '        this');
    else out.push(`        Self { ${fields.join(', ')} }`);
    out.push('    }');
    for (const op of own.filter(o => o !== ctor)) out.push('', ...method(ci, op, op.visibility === '-' || op.visibility === '~' ? '' : 'pub ', '    '));
    out.push('}', '');
    for (const t of traits.filter((t, i) => traits.indexOf(t) === i)) {
      out.push(`impl ${traitName(t)} for ${ci.name} {`);
      traitOps(t).forEach((op, i) => {
        const mine = c.methods.find(o => !o.isAbstract && opKey(o) === opKey(op));
        if (i) out.push('');
        out.push(...method(ci, { ...op, isAbstract: false, implementation: mine?.implementation, isQuery: op.isQuery }, '', '    '));
      });
      out.push('}', '');
    }
  }
  if (usesInput) out.push(...RS_READ_LINE, '');
  return { name: 'lib.rs', code: out.join('\n') };
}

function tsClass(ci: ClassInfo, all: ClassInfo[], impl: Impl): CodeFile {
  const c = ci.c;
  const lines: string[] = [];
  const tp = templateParams(c.templateParameters);
  const generics = tp.length ? `<${tp.join(', ')}>` : '';
  const attrScope = ci.fields.filter(f => !f.isStatic).map(f => ({ name: f.name, type: f.type }));
  const imports = [...ci.refs].map(id => all.find(x => x.id === id)?.name).filter((n): n is string => !!n && n !== ci.name);
  for (const n of [...new Set(imports)].sort()) lines.push(`import { ${n} } from './${n}';`);
  if (lines.length) lines.push('');
  if (c.kind === 'enumeration') {
    lines.push(`export enum ${ci.name} {`, ...c.literals.map(l => `    ${ident(l.name, 'VALUE')},`), '}', '');
    return { name: `${ci.name}.ts`, code: lines.join('\n') };
  }
  if (c.kind === 'interface') {
    lines.push(`export interface ${ci.name}${generics}${ci.interfaces.length ? ` extends ${ci.interfaces.join(', ')}` : ''} {`);
    for (const f of ci.fields) lines.push(`    ${f.readOnly ? 'readonly ' : ''}${f.name}: ${typeName(f.type, 'typescript', f.many)};`);
    for (const op of c.methods.filter(o => o.name.trim())) {
      lines.push(`    ${ident(op.name)}(${paramsOf(op).map(p => `${p.name}: ${typeName(p.type, 'typescript', isMany(p.multiplicity))}`).join(', ')}): ${op.returnType?.trim() ? typeName(op.returnType, 'typescript', isMany(op.returnMultiplicity)) : 'void'};`);
    }
    lines.push('}', '');
    return { name: `${ci.name}.ts`, code: lines.join('\n') };
  }
  lines.push(`export ${c.isAbstract ? 'abstract ' : ''}class ${ci.name}${generics}${ci.base ? ` extends ${ci.base}` : ''}${ci.interfaces.length ? ` implements ${ci.interfaces.join(', ')}` : ''} {`);
  for (const f of ci.fields) {
    const init = f.value?.trim() ? f.value.trim() : defaultValue(f.type, 'typescript', f.many);
    lines.push(`    ${tsVis(f.visibility)}${f.isStatic ? 'static ' : ''}${f.readOnly ? 'readonly ' : ''}${f.name}: ${typeName(f.type, 'typescript', f.many)}${init === 'null' ? ' | null' : ''} = ${init};`);
  }
  const ops = c.methods.filter(o => o.name.trim());
  let usesInput = false;
  ops.forEach(op => {
    lines.push('');
    const params = paramsOf(op);
    const ps = params.map(p => `${p.name}: ${typeName(p.type, 'typescript', isMany(p.multiplicity))}`).join(', ');
    const ctor = isCtor(op, ci.name);
    const ret = op.returnType?.trim() ? typeName(op.returnType, 'typescript', isMany(op.returnMultiplicity)) : 'void';
    const head = ctor ? `constructor(${ps})` : `${tsVis(op.visibility)}${op.isStatic ? 'static ' : ''}${op.isAbstract ? 'abstract ' : ''}${ident(op.name)}(${ps}): ${ret}`;
    if (op.isAbstract) { lines.push(`    ${head};`); return; }
    lines.push(`    ${head} {`);
    if (ctor && ci.base) lines.push('        super();');
    const body = impl(op);
    if (body) {
      const sc = newScope('typescript', op.isStatic ? [] : attrScope, params);
      lines.push(...functionBody(body.blocks, sc, 2));
      if (!ctor && ret !== 'void') ensureReturn(lines, defaultValue(op.returnType, 'typescript', isMany(op.returnMultiplicity)), 'typescript', undefined, body.blocks);
      usesInput ||= sc.usesInput;
    } else {
      lines.push(ctor ? '        // TODO: initialise' : "        throw new Error('Not implemented');");
    }
    lines.push('    }');
  });
  lines.push('}', '');
  if (usesInput) lines.unshift('// prompt() reads input in the browser; use readline in Node.js.');
  return { name: `${ci.name}.ts`, code: lines.join('\n') };
}

function pythonClasses(classes: ClassInfo[], impl: Impl): CodeFile {
  const lines: string[] = [];
  const needs = { abc: false, enum: false };
  for (const ci of classes) {
    const c = ci.c;
    lines.push('', '');
    if (c.kind === 'enumeration') {
      needs.enum = true;
      lines.push(`class ${ci.name}(Enum):`);
      if (!c.literals.length) lines.push('    pass');
      c.literals.forEach((l, i) => lines.push(`    ${ident(l.name, 'VALUE')} = ${i + 1}`));
      continue;
    }
    const abstract = c.kind === 'interface' || c.isAbstract || c.methods.some(m => m.isAbstract);
    if (abstract) needs.abc = true;
    const bases = [ci.base, ...ci.interfaces].filter(Boolean) as string[];
    if (abstract && !bases.length) bases.push('ABC');
    lines.push(`class ${ci.name}${bases.length ? `(${bases.join(', ')})` : ''}:`);
    const start = lines.length;
    const statics = ci.fields.filter(f => f.isStatic);
    const inst = ci.fields.filter(f => !f.isStatic);
    for (const f of statics) lines.push(`    ${pyName(f.name, f.visibility)}: ${typeName(f.type, 'python', f.many)} = ${f.value?.trim() || defaultValue(f.type, 'python', f.many)}`);
    const ops = c.methods.filter(o => o.name.trim());
    const ctor = ops.find(o => isCtor(o, ci.name));
    // Attribute names as written in code (private ones get the __ prefix).
    const attrScope = inst.map(f => ({ name: pyName(f.name, f.visibility), type: f.type }));
    const rename = new Map(inst.map(f => [f.name, pyName(f.name, f.visibility)]));
    const renameBlocks = (bs: NSBlock[]): NSBlock[] => bs.map(b => ({
      ...b, text: rename.size ? mapCode(b.text, s => s.replace(/(^|[^.\w])([A-Za-z_]\w*)\b/g, (m, pre: string, n: string) => (rename.has(n) ? `${pre}${rename.get(n)}` : m))) : b.text,
      branches: b.branches?.map(br => ({ ...br, blocks: renameBlocks(br.blocks) })),
    }));
    if (inst.length || ctor) {
      const params = ctor ? paramsOf(ctor) : [];
      lines.push('', `    def __init__(self${params.map(p => `, ${p.name}: ${typeName(p.type, 'python', isMany(p.multiplicity))}`).join('')}) -> None:`);
      if (ci.base) lines.push('        super().__init__()');
      for (const f of inst) lines.push(`        self.${pyName(f.name, f.visibility)}: ${typeName(f.type, 'python', f.many)}${f.value?.trim() || defaultValue(f.type, 'python', f.many) === 'None' ? ' | None' : ''} = ${f.value?.trim() || defaultValue(f.type, 'python', f.many)}`);
      const body = ctor ? impl(ctor) : undefined;
      if (body) lines.push(...functionBody(renameBlocks(body.blocks), newScope('python', attrScope, params), 2));
      else if (!inst.length) lines.push('        pass');
    }
    for (const op of ops) {
      if (op === ctor) continue;
      const params = paramsOf(op);
      const ps = params.map(p => `, ${p.name}: ${typeName(p.type, 'python', isMany(p.multiplicity))}`).join('');
      const ret = op.returnType?.trim() ? typeName(op.returnType, 'python', isMany(op.returnMultiplicity)) : 'None';
      lines.push('');
      if (op.isStatic) lines.push('    @staticmethod');
      if (op.isAbstract || c.kind === 'interface') lines.push('    @abstractmethod');
      lines.push(`    def ${pyName(snake(op.name, 'operation'), op.visibility)}(${op.isStatic ? ps.slice(2) : `self${ps}`}) -> ${ret}:`);
      const body = op.isAbstract || c.kind === 'interface' ? undefined : impl(op);
      if (body) {
        const blines = functionBody(renameBlocks(body.blocks), newScope('python', op.isStatic ? [] : attrScope, params), 2);
        lines.push(...(blines.length ? blines : ['        pass']));
      } else lines.push(op.isAbstract || c.kind === 'interface' ? '        ...' : '        raise NotImplementedError');
    }
    if (lines.length === start) lines.push('    pass');
  }
  const head = ['"""Generated by EasyGraphx from the class diagram."""', '', 'from __future__ import annotations'];
  if (needs.abc) head.push('', 'from abc import ABC, abstractmethod');
  if (needs.enum) head.push(needs.abc ? 'from enum import Enum' : '\nfrom enum import Enum');
  const dates = ['date', 'datetime', 'time'].filter(t => new RegExp(`(:|->|\\[)\\s*${t}\\b`).test(lines.join('\n')));
  if (dates.length) head.push(`${needs.abc || needs.enum ? '' : '\n'}from datetime import ${dates.join(', ')}`);
  return { name: 'model.py', code: [...head, ...lines, ''].join('\n') };
}

/** Code for the classes of a class diagram. Operations linked to a structogram / flowchart get its blocks as body. */
export function generateClassCode(nodes: UMLFlowNode[], edges: UMLFlowEdge[], lang: Lang, pages: DiagramPage[]): CodeResult {
  const classes = analyseClasses(nodes, edges);
  const warnings: string[] = [];
  if (!classes.length) return { files: [], warnings: ['The diagram has no classes.'] };
  const impl: Impl = op => {
    if (!op.implementation) return undefined;
    const b = behaviourBlocks(pages, op.implementation);
    if (!b) { warnings.push(`The behaviour linked to ${op.name}() no longer exists.`); return undefined; }
    warnings.push(...b.warnings.filter(w => !warnings.includes(w)));
    return b;
  };
  if (lang === 'python') return { files: [pythonClasses(classes, impl)], warnings };
  if (lang === 'csharp') return { files: classes.map(ci => csClass(ci, classes, impl)), warnings };
  if (lang === 'rust') return { files: [rustClasses(classes, impl)], warnings };
  return { files: classes.map(ci => (lang === 'java' ? javaClass(ci, impl, warnings) : tsClass(ci, classes, impl))), warnings };
}

/** Code for stand-alone structograms / flowchart programs: one function each. */
export function generateProgramCode(programs: { name: string; blocks: NSBlock[] }[], lang: Lang, fileBase = 'Program'): CodeResult {
  if (!programs.length) return { files: [], warnings: ['Nothing to generate: add a structogram or a start terminal.'] };
  const usedNames = new Set<string>();
  const fnName = (n: string) => {
    const base = lang === 'python' || lang === 'rust' ? snake(n, 'program') : camel(n, 'program');
    let name = base;
    for (let i = 2; usedNames.has(name); i++) name = `${base}${i}`;
    usedNames.add(name);
    return name.toLowerCase() === 'main' && lang !== 'python' && lang !== 'typescript' ? 'run' : name;
  };
  const fns = programs.map(p => ({ ...p, fn: fnName(/^(start|begin|anfang|beginn)$/i.test(p.name.trim()) ? 'main program' : p.name) }));
  const lines: string[] = [];
  let usesInput = false;
  if (lang === 'java') {
    const cls = ident(camel(fileBase, 'Program').replace(/^./, x => x.toUpperCase()), 'Program');
    lines.push(`public class ${cls} {`);
    const inputAt = lines.length;
    for (const p of fns) {
      const sc = newScope('java', [], []);
      lines.push(`    static void ${p.fn}() {`, ...functionBody(p.blocks, sc, 2), '    }', '');
      usesInput ||= sc.usesInput;
    }
    lines.push('    public static void main(String[] args) {', `        ${fns[0].fn}();`, '    }', '}', '');
    if (usesInput) lines.splice(inputAt, 0, '    private static final Scanner IN = new Scanner(System.in);', '');
    return { files: [{ name: `${cls}.java`, code: (usesInput ? 'import java.util.Scanner;\n\n' : '') + lines.join('\n') }], warnings: [] };
  }
  if (lang === 'csharp') {
    const cls = ident(camel(fileBase, 'Program').replace(/^./, x => x.toUpperCase()), 'Program');
    lines.push('using System;', '', `public static class ${cls}`, '{');
    for (const p of fns) {
      lines.push(`    static void ${p.fn}()`, '    {', ...functionBody(p.blocks, newScope('csharp', [], []), 2), '    }', '');
    }
    lines.push('    public static void Main()', '    {', `        ${fns[0].fn}();`, '    }', '}', '');
    return { files: [{ name: `${cls}.cs`, code: lines.join('\n') }], warnings: [] };
  }
  if (lang === 'rust') {
    lines.push('//! Generated by EasyGraphx.', '');
    for (const p of fns) {
      const sc = newScope('rust', [], []);
      lines.push(`fn ${p.fn}() {`, ...functionBody(p.blocks, sc, 1), '}', '');
      usesInput ||= sc.usesInput;
    }
    lines.push('fn main() {', `    ${fns[0].fn}();`, '}', '');
    if (usesInput) lines.push(...RS_READ_LINE, '');
    return { files: [{ name: 'main.rs', code: lines.join('\n') }], warnings: [] };
  }
  if (lang === 'python') {
    lines.push('"""Generated by EasyGraphx."""');
    for (const p of fns) {
      const body = functionBody(p.blocks, newScope('python', [], []), 1);
      lines.push('', '', `def ${p.fn}() -> None:`, ...(body.length ? body : ['    pass']));
    }
    lines.push('', '', 'if __name__ == "__main__":', `    ${fns[0].fn}()`, '');
    return { files: [{ name: `${snake(fileBase, 'program')}.py`, code: lines.join('\n') }], warnings: [] };
  }
  for (const p of fns) {
    const sc = newScope('typescript', [], []);
    lines.push(`export function ${p.fn}(): void {`, ...functionBody(p.blocks, sc, 1), '}', '');
    usesInput ||= sc.usesInput;
  }
  lines.push(`${fns[0].fn}();`, '');
  if (usesInput) lines.unshift('// prompt() reads input in the browser; use readline in Node.js.');
  return { files: [{ name: `${camel(fileBase, 'program')}.ts`, code: lines.join('\n') }], warnings: [] };
}

/** What the open diagram generates: classes, programs (structograms / flowcharts) or SQL. */
export function codeMode(kind: DiagramKind, nodes: UMLFlowNode[]): 'classes' | 'programs' | 'sql' | undefined {
  if (kind === 'er') return 'sql';
  if (kind === 'structogram' || kind === 'flowchart') return 'programs';
  return nodes.some(n => n.type === 'class') ? 'classes' : undefined;
}

/** The programs of a structogram or flowchart diagram (a flowchart is converted first; "Start" takes the diagram name). */
export function diagramPrograms(kind: DiagramKind, nodes: UMLFlowNode[], edges: UMLFlowEdge[], diagramName: string): { list: { name: string; blocks: NSBlock[] }[]; warnings: string[] } {
  if (kind === 'structogram') {
    return { list: nodes.flatMap(n => (n.type === 'element' && n.data.kind === 'structogram' ? [{ name: n.data.name.trim() || 'Program', blocks: n.data.blocks ?? [] }] : [])), warnings: [] };
  }
  const warnings: string[] = [];
  const list = flowchartStarts(nodes, edges).map(s => {
    const r = flowchartToBlocks(nodes, edges, s.id);
    warnings.push(...r.warnings);
    return { name: /^(start|begin|anfang|beginn)$/i.test(s.name) ? diagramName : s.name.replace(/^(start|begin|anfang|beginn)\s*:?\s*/i, ''), blocks: r.blocks };
  });
  return { list, warnings: [...new Set(warnings)] };
}

/** Code for any diagram that generates some: classes, programs or (ER) SQL; undefined for the others. */
export function diagramCode(kind: DiagramKind, nodes: UMLFlowNode[], edges: UMLFlowEdge[], lang: Lang, diagramName: string, pages: DiagramPage[] = []): CodeResult | undefined {
  const mode = codeMode(kind, nodes);
  if (mode === 'sql') {
    const schema = erSchema(nodes, edges);
    return { files: [{ name: `${ident(diagramName, 'schema')}.sql`, code: schemaToSql(schema) }], warnings: schema.warnings };
  }
  if (mode === 'classes') return generateClassCode(nodes, edges, lang, pages);
  if (mode === 'programs') {
    const programs = diagramPrograms(kind, nodes, edges, diagramName);
    const r = generateProgramCode(programs.list, lang, diagramName);
    return { ...r, warnings: [...programs.warnings, ...r.warnings] };
  }
  return undefined;
}
