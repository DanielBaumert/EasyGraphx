import { useMemo } from 'react';
import { tidyCode, tokenLines, type HlLang } from '../api/Highlight';

type Props = {
  code: string;
  /** Without a language the code is shown plain (still tidied). */
  lang?: HlLang;
  /** Line numbers in a gutter; default: for code longer than six lines. */
  lineNumbers?: boolean;
  className?: string;
  /** Leave the code exactly as it is (generated files are already formatted). */
  raw?: boolean;
};

/** Highlighted, tidied code. */
export default function CodeView({ code, lang, lineNumbers, className = '', raw }: Props) {
  const lines = useMemo(() => {
    const text = raw || !lang ? code.replace(/[ \t]+$/gm, '') : tidyCode(code, lang);
    return lang ? tokenLines(text, lang) : text.split('\n').map(l => (l ? [{ text: l, kind: 'plain' as const }] : []));
  }, [code, lang, raw]);
  const numbers = lineNumbers ?? lines.length > 6;
  const width = String(lines.length).length;
  return (
    <pre className={`code-view m-0 overflow-auto font-mono select-text ${className}`}>
      <code className="block min-w-max">
        {lines.map((line, i) => (
          <span key={i} className="code-line">
            {numbers && <span className="code-ln" aria-hidden="true" style={{ width: `${width + 1}ch` }}>{i + 1}</span>}
            <span>
              {line.length === 0 ? ' ' : line.map((t, k) => (t.kind === 'plain' ? t.text : <span key={k} className={`tok-${t.kind}`}>{t.text}</span>))}
            </span>
          </span>
        ))}
      </code>
    </pre>
  );
}
