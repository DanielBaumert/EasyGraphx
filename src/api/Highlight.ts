/**
 * A small syntax highlighter and code tidier for the code shown in the app (documentation, code dialog).
 * No dependency: one tokenizer with per-language keyword lists covers Java, C#, Python, TypeScript, Rust,
 * SQL and YAML well enough for display.
 */

export type HlLang = 'java' | 'csharp' | 'python' | 'typescript' | 'rust' | 'sql' | 'yaml';
export type TokenKind = 'plain' | 'keyword' | 'string' | 'number' | 'comment' | 'type' | 'fn' | 'meta' | 'property' | 'constant';
export type Token = { text: string; kind: TokenKind };

const words = (s: string) => new Set(s.split(/\s+/).filter(Boolean));

const KEYWORDS: Record<HlLang, Set<string>> = {
  java: words(`abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for
    goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch
    synchronized this throw throws transient try void volatile while var record yield sealed permits non-sealed`),
  csharp: words(`abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit
    extern finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new object operator out override
    params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw try typeof
    uint ulong unchecked unsafe ushort using virtual void volatile while var record get set init value async await yield where when with nameof global`),
  python: words(`and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or
    pass raise return try while with yield match case self cls`),
  typescript: words(`abstract any as async await boolean break case catch class const constructor continue debugger declare default delete do else enum
    export extends finally for from function get if implements import in infer instanceof interface keyof let module namespace never new number
    object of private protected public readonly return set static string super switch symbol this throw try type typeof unknown var void while
    with yield`),
  rust: words(`as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self
    static struct super trait type unsafe use where while`),
  sql: words(`select from where and or not insert into values update set delete create table primary key foreign references on cascade unique
    null default index view drop alter add constraint integer int bigint smallint decimal numeric real float double varchar char text date time
    timestamp boolean join left right inner outer group by order having as distinct limit offset begin commit rollback comment is`),
  yaml: words(''),
};

const CONSTANTS = words('true false null nil None True False undefined NaN Infinity');

/** Line comment marker(s) of a language. */
const LINE_COMMENT: Record<HlLang, RegExp> = {
  java: /^\/\/.*/, csharp: /^\/\/.*/, typescript: /^\/\/.*/, rust: /^\/\/.*/,
  python: /^#.*/, yaml: /^#.*/, sql: /^--.*/,
};
const BLOCK_COMMENT = /^\/\*[\s\S]*?(\*\/|$)/;

const STRING: Record<HlLang, RegExp> = {
  python: /^(?:[rRbBfFuU]{0,2})("""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)/,
  typescript: /^(`(?:\\[\s\S]|[^`\\])*`?|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)/,
  csharp: /^(\$?@?"(?:""|\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])+')/,
  java: /^("""[\s\S]*?(?:"""|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])+')/,
  rust: /^(r#*"[\s\S]*?"#*|b?"(?:\\.|[^"\\])*"?|b?'(?:\\.|[^'\\\n])'(?!\w))/,
  sql: /^('(?:''|[^'])*'?|"(?:[^"])*"?)/,
  yaml: /^("(?:\\.|[^"\\\n])*"?|'(?:''|[^'\n])*'?)/,
};

const NUMBER = /^(0[xX][0-9a-fA-F_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?(?:_?(?:[fFdDmMlLuU]|u8|u16|u32|u64|usize|i8|i16|i32|i64|isize|f32|f64))?)/;
const IDENT = /^[A-Za-z_$][\w$]*/;

/** Splits code into tokens (across lines; block comments and strings may span several lines). */
export function tokenize(code: string, lang: HlLang): Token[] {
  const out: Token[] = [];
  const keywords = KEYWORDS[lang];
  const push = (text: string, kind: TokenKind) => {
    const last = out[out.length - 1];
    if (last && last.kind === kind && kind === 'plain') last.text += text; else out.push({ text, kind });
  };
  let i = 0;
  let lineStart = true;
  while (i < code.length) {
    const rest = code.slice(i);
    const ch = code[i];
    let m: RegExpExecArray | null;
    if (ch === '\n') { push('\n', 'plain'); i++; lineStart = true; continue; }
    if (ch === ' ' || ch === '\t') { push(ch, 'plain'); i++; continue; }
    // comments
    if ((m = LINE_COMMENT[lang].exec(rest))) { push(m[0], 'comment'); i += m[0].length; continue; }
    if (lang !== 'python' && lang !== 'yaml' && (m = BLOCK_COMMENT.exec(rest))) { push(m[0], 'comment'); i += m[0].length; continue; }
    // YAML keys
    if (lang === 'yaml' && lineStart && (m = /^-?\s*([\w.-]+)(?=\s*:)/.exec(rest))) {
      const lead = m[0].slice(0, m[0].length - m[1].length);
      if (lead) push(lead, 'plain');
      push(m[1], 'property'); i += m[0].length; lineStart = false; continue;
    }
    lineStart = false;
    // annotations, decorators, attributes
    if ((lang === 'java' || lang === 'python' || lang === 'typescript') && (m = /^@[A-Za-z_][\w.]*/.exec(rest))) { push(m[0], 'meta'); i += m[0].length; continue; }
    if (lang === 'rust' && (m = /^#!?\[[^\]\n]*\]/.exec(rest))) { push(m[0], 'meta'); i += m[0].length; continue; }
    if (lang === 'csharp' && (m = /^\[[A-Z][\w.]*(\([^)\n]*\))?\](?=\s*(\n|public|private|internal|class|record|struct|static|$))/.exec(rest))) { push(m[0], 'meta'); i += m[0].length; continue; }
    // Rust lifetimes ('a) before chars
    if (lang === 'rust' && (m = /^'[a-z_]\w*(?!')/.exec(rest))) { push(m[0], 'keyword'); i += m[0].length; continue; }
    // strings
    if ((m = STRING[lang].exec(rest)) && m[0].length > 0) { push(m[0], 'string'); i += m[0].length; continue; }
    // numbers (not inside identifiers)
    if (/[0-9]/.test(ch) && (m = NUMBER.exec(rest))) { push(m[0], 'number'); i += m[0].length; continue; }
    // identifiers
    if ((m = IDENT.exec(rest))) {
      const w = m[0];
      const after = code.slice(i + w.length);
      const lower = w.toLowerCase();
      if (lang === 'sql') push(w, keywords.has(lower) ? 'keyword' : CONSTANTS.has(lower) ? 'constant' : 'plain');
      else if (lang === 'yaml') push(w, CONSTANTS.has(w) ? 'constant' : 'plain');
      else if (keywords.has(w)) push(w, 'keyword');
      else if (CONSTANTS.has(w)) push(w, 'constant');
      else if (lang === 'rust' && after.startsWith('!') && !after.startsWith('!=')) { push(w + '!', 'fn'); i += 1; }
      else if (/^\s*\(/.test(after) || (lang !== 'python' && /^\s*<[\w\s,<>[\]?]*>\s*\(/.test(after))) push(w, /^[A-Z]/.test(w) && lang !== 'csharp' ? 'type' : 'fn');
      else if (/^[A-Z]/.test(w) && !/^[A-Z][A-Z0-9_]+$/.test(w)) push(w, 'type');
      else if (/^[A-Z][A-Z0-9_]+$/.test(w)) push(w, 'constant');
      else push(w, 'plain');
      i += w.length;
      continue;
    }
    push(ch, 'plain');
    i++;
  }
  return out;
}

/** Tokens split into lines (tokens spanning lines are cut at the line breaks). */
export function tokenLines(code: string, lang: HlLang): Token[][] {
  const lines: Token[][] = [[]];
  for (const t of tokenize(code, lang)) {
    const parts = t.text.split('\n');
    parts.forEach((p, k) => {
      if (k > 0) lines.push([]);
      if (p) lines[lines.length - 1].push({ text: p, kind: t.kind });
    });
  }
  return lines;
}

/** The comment that ends a line (with code before it), as an index into the line's tokens. */
function trailingComment(line: Token[]): number {
  const last = line.length - 1;
  if (last < 1 || line[last].kind !== 'comment' || line[last].text.startsWith('/*')) return -1;
  const before = line.slice(0, last);
  return before.some(t => t.text.trim()) ? last : -1;
}

/**
 * Tidies code for display: no trailing spaces, and the comments at the ends of neighbouring lines aligned in
 * one column (two spaces after the longest code; lines that would push the column too far keep two spaces).
 */
export function tidyCode(code: string, lang: HlLang, maxColumn = 64): string {
  const lines = tokenLines(code.replace(/\r\n/g, '\n').replace(/\t/g, '    '), lang);
  const parts = lines.map(line => {
    const c = trailingComment(line);
    const text = line.map(t => t.text).join('');
    if (c < 0) return { code: text.replace(/\s+$/, ''), comment: undefined as string | undefined };
    return { code: line.slice(0, c).map(t => t.text).join('').replace(/\s+$/, ''), comment: line[c].text.trim() };
  });
  const out: string[] = [];
  for (let i = 0; i < parts.length;) {
    if (!parts[i].comment) { out.push(parts[i].code); i++; continue; }
    // A group of neighbouring lines with trailing comments.
    let j = i;
    while (j < parts.length && parts[j].comment) j++;
    const width = Math.max(...parts.slice(i, j).map(p => (p.code.length + 2 <= maxColumn ? p.code.length : 0)));
    for (let k = i; k < j; k++) {
      const p = parts[k];
      const col = p.code.length + 2 <= maxColumn ? width + 2 : p.code.length + 2;
      out.push(p.code + ' '.repeat(Math.max(2, col - p.code.length)) + p.comment);
    }
    i = j;
  }
  // No leading / trailing empty lines.
  while (out.length && !out[0].trim()) out.shift();
  while (out.length && !out[out.length - 1].trim()) out.pop();
  return out.join('\n');
}

/** Language of a generated file, from its name. */
export function langOfFile(name: string): HlLang | undefined {
  const ext = name.split('.').pop()?.toLowerCase();
  return ({ java: 'java', cs: 'csharp', py: 'python', ts: 'typescript', rs: 'rust', sql: 'sql', yml: 'yaml', yaml: 'yaml' } as Record<string, HlLang>)[ext ?? ''];
}
