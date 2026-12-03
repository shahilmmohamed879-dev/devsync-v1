import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
  className?: string;
}

export function CodeBlock({ code, language = 'text', filename, className }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={cn('overflow-hidden rounded-md border border-border bg-[#0A0C0F]', className)}>
      <div className="flex h-8 items-center justify-between border-b border-border px-3">
        <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
          {filename && <span>{filename}</span>}
          <span className="rounded-sm border border-border px-1 text-[10px] uppercase">{language}</span>
        </div>
        <button
          onClick={copy}
          className="flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-elevated hover:text-secondary-foreground"
          aria-label="Copy code"
        >
          {copied ? <Check className="h-3 w-3 text-[#3FB950]" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="scrollbar-thin overflow-x-auto p-3 font-mono text-xs leading-relaxed text-[#C9D1D9]">
        <code>{code}</code>
      </pre>
    </div>
  );
}
