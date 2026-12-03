'use client';
import { useState } from 'react';
import { CopyButton } from './Copy';

const KEYWORDS =
  /^(const|let|var|new|import|from|await|async|function|return|if|else|for|of|in|using|class|public|static|def|print|true|false|null|None|True|False|string|int|long|void|foreach|while|export|default|type|interface|npm|pip|dotnet|curl|var)$/;

/** Tiny syntax highlighter for snippets (JS/TS, C#, Python, shell, JSON). */
export function highlight(code: string, lang: string): React.ReactNode[] {
  const comment = lang === 'python' || lang === 'bash' ? '#[^\\n]*' : '\\/\\/[^\\n]*';
  const re = new RegExp(`(${comment})|("(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*'|\`(?:[^\`\\\\]|\\\\.)*\`)|\\b(\\d+(?:\\.\\d+)?)\\b|([A-Za-z_][A-Za-z0-9_]*)(?=\\()|\\b([A-Za-z_]+)\\b`, 'g');
  const out: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(code))) {
    if (m.index > last) out.push(code.slice(last, m.index));
    if (m[1]) out.push(<span key={i++} className="c">{m[1]}</span>);
    else if (m[2]) out.push(<span key={i++} className="s">{m[2]}</span>);
    else if (m[3]) out.push(<span key={i++} className="n">{m[3]}</span>);
    else if (m[4]) out.push(<span key={i++} className={KEYWORDS.test(m[4]) ? 'k' : 'f'}>{m[4]}</span>);
    else if (m[5]) out.push(KEYWORDS.test(m[5]) ? <span key={i++} className="k">{m[5]}</span> : m[5]);
    last = re.lastIndex;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

export interface Snippet {
  label: string;
  lang: string;
  code: string;
}

export function CodeTabs({ snippets }: { snippets: Snippet[] }) {
  const [on, setOn] = useState(0);
  const s = snippets[on];
  return (
    <div className="code-card">
      <div className="code-tabs">
        {snippets.map((sn, i) => (
          <button key={sn.label} className={i === on ? 'on' : ''} onClick={() => setOn(i)}>
            {sn.label}
          </button>
        ))}
        <span className="spacer" />
        <CopyButton text={s.code} />
      </div>
      <pre className="code">
        <code>{highlight(s.code, s.lang)}</code>
      </pre>
    </div>
  );
}

export function Code({ code, lang = 'js', label }: { code: string; lang?: string; label?: string }) {
  return <CodeTabs snippets={[{ label: label ?? lang, lang, code }]} />;
}
