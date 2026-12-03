'use client';
import { useState } from 'react';
import { Check, Copy as CopyIcon } from 'lucide-react';
import { useI18n } from './I18n';

export function CopyButton({ text, label, className = 'icon-btn' }: { text: string; label?: boolean; className?: string }) {
  const { t } = useI18n();
  const [ok, setOk] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setOk(true);
    setTimeout(() => setOk(false), 1400);
  };
  return (
    <button type="button" className={className} onClick={copy} title={ok ? t.common.copied : t.common.copy} aria-label={t.common.copy}>
      {ok ? <Check /> : <CopyIcon />}
      {label && <span>{ok ? t.common.copied : t.common.copy}</span>}
    </button>
  );
}

export function HashBox({ value, muted }: { value: string; muted?: boolean }) {
  return (
    <div className="hash-box">
      <span className="hash" style={muted ? { color: 'var(--dim)' } : undefined}>
        {value}
      </span>
      {!muted && <CopyButton text={value} />}
    </div>
  );
}
