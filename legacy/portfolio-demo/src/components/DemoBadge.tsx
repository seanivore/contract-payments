import { useState } from 'react';
import { Copy, Check, RotateCcw, CreditCard, X } from 'lucide-react';
import { resetDemo } from '@/lib/demo';

export const DEMO_LOGIN = { lastName: 'Vale', keyword: 'ceramics' };

const TEST_CARDS = [
  { label: 'Succeeds', number: '4242 4242 4242 4242' },
  { label: 'Declines', number: '4000 0000 0000 0002' },
];

function CopyValue({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(value.replace(/\s/g, '')).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    });
  };
  return (
    <button type="button" onClick={copy} className="group inline-flex items-center gap-2 font-mono text-portfolio-text-primary hover:text-portfolio-accent-mauve transition-colors" aria-label={`Copy ${value}`}>
      {value}
      {copied ? <Check className="w-3.5 h-3.5 text-portfolio-accent-mauve" /> : <Copy className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100" />}
    </button>
  );
}

function TestCards() {
  return (
    <div className="text-xs text-left">
      {[...TEST_CARDS.map(c => [c.label, <CopyValue key={c.number} value={c.number} />] as const),
        ['Expiry · CVC · ZIP', <span key="x" className="font-mono text-portfolio-text-primary">12/34 · 123 · 10001</span>] as const,
      ].map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 py-1.5 border-b border-portfolio-border/60 last:border-0">
          <span className="text-portfolio-text-secondary/70 font-normal">{label}</span>
          {value}
        </div>
      ))}
    </div>
  );
}

/**
 * "test mode" link for the login footer. Opens Stripe's test cards on hover,
 * keyboard focus, or tap (hover doesn't exist on touch screens). Hover is a read-only
 * preview that lets clicks pass through to the form beneath; tap/click pins it so the copy buttons work.
 */
export function TestModeHint() {
  const [pinned, setPinned] = useState(false);
  return (
    <span className="inline-block group" onMouseLeave={() => setPinned(false)}>
      <button type="button" onClick={() => setPinned(p => !p)} aria-expanded={pinned} aria-describedby="test-cards"
        className="underline underline-offset-4 decoration-portfolio-text-secondary/50 hover:decoration-portfolio-accent-mauve cursor-help">
        test mode
      </button>
      <span id="test-cards" role="tooltip"
        className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-80 max-w-full p-4 rounded-xl border border-portfolio-border bg-portfolio-bg-dark/95 backdrop-blur-xl shadow-2xl transition-opacity duration-200 ${pinned ? 'opacity-100 visible' : 'pointer-events-none opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible'}`}>
        <span className="block font-agency text-base tracking-wider text-portfolio-text-primary mb-1 text-left">Stripe Test Cards</span>
        <TestCards />
      </span>
    </span>
  );
}

/** Corner pill on payment and completion pages: test cards at hand, plus start over. */
export function DemoBadge({ jobId, section }: { jobId: string; section: string }) {
  const [open, setOpen] = useState(false);
  const visible = /^(invoice|balance|payment|completion)/.test(section);
  if (!visible) return null;
  const hint = section === 'completion1' ? 'Log out, then sign back in to pay the final balance.' : null;

  return (
    <div className="fixed bottom-4 left-4 z-50 text-xs max-w-[calc(100vw-2rem)]">
      {open ? (
        <div className="w-80 max-w-full p-4 rounded-xl border border-portfolio-border bg-portfolio-bg-dark/95 backdrop-blur-xl shadow-2xl animate-fade-in-up">
          <div className="flex items-center justify-between mb-1">
            <span className="font-agency text-base tracking-wider text-portfolio-text-primary">Stripe Test Cards</span>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-portfolio-text-secondary hover:text-portfolio-text-primary"><X className="w-4 h-4" /></button>
          </div>
          <TestCards />
          {hint && <p className="mt-3 text-portfolio-text-secondary/80">{hint}</p>}
          <button type="button" onClick={() => resetDemo(jobId)} className="mt-3 w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg border border-portfolio-accent-mauve/30 bg-portfolio-accent-mauve/10 hover:bg-portfolio-accent-mauve/20 text-portfolio-text-primary transition-colors">
            <RotateCcw className="w-3.5 h-3.5" /> Start over
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 px-3 py-2 rounded-full border border-portfolio-accent-mauve/60 bg-portfolio-bg-dark/90 backdrop-blur-xl shadow-lg text-portfolio-text-primary hover:border-portfolio-accent-mauve transition-colors">
          <CreditCard className="w-3.5 h-3.5 text-portfolio-accent-mauve" /> Test mode
        </button>
      )}
    </div>
  );
}
