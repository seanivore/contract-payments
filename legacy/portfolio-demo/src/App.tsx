import { useEffect, useState, useCallback } from 'react';
import { fetchJobData, JobData } from '@/lib/data';
import { writeStatus, ClientStatus } from '@/lib/demo';
import { apiUrl } from '@/lib/api';
import { withBase, jobIdFromPath } from '@/lib/paths';
import { ContractView } from '@/components/ContractView';
import { InvoiceView } from '@/components/InvoiceView';
import { BalanceView } from '@/components/BalanceView';
import { PaymentView } from '@/components/PaymentView';
import { CompletionView } from '@/components/CompletionView';
import { DemoBadge } from '@/components/DemoBadge';

type Section = 'contract' | 'invoice' | 'payment1' | 'completion1' | 'balance' | 'payment2' | 'completion2';

const jobId = jobIdFromPath();

/** FluxGate: the furthest completed gate decides the view. */
function route(s: ClientStatus, hasBalance: boolean, justPaid: 1 | 2 | null): Section {
  if (justPaid === 1) return 'completion1';
  if (justPaid === 2 || s.payment_2) return 'completion2';
  if (s.balance) return 'payment2';
  if (s.payment_1) return hasBalance ? 'balance' : 'completion2';
  if (s.invoice) return 'payment1';
  if (s.contract_signed) return 'invoice';
  return 'contract';
}

const EVENT_GATE: Record<string, keyof ClientStatus> = {
  sign: 'contract_signed',
  contract_signed: 'contract_signed',
  invoice_acknowledged: 'invoice',
  balance_acknowledged: 'balance',
};

export default function App() {
  const [data, setData] = useState<JobData | null>(null);
  const [loading, setLoading] = useState(true);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [justPaid, setJustPaid] = useState<1 | 2 | null>(null);

  // Stamp a gate locally (UI) and in demo storage (survives reload / re-login).
  const record = useCallback((gate: keyof ClientStatus) => {
    const patch = { [gate]: new Date().toISOString() };
    writeStatus(jobId, patch);
    setData(prev => prev && { ...prev, state: { ...prev.state, client_status: { ...prev.state.client_status, ...patch } } });
  }, []);

  useEffect(() => {
    const sessionId = new URLSearchParams(window.location.search).get('session_id') || sessionStorage.getItem('stripe_session_id');
    sessionStorage.removeItem('stripe_session_id');
    if (sessionId) window.history.replaceState(null, '', window.location.pathname);

    fetchJobData().then(async job => {
      if (job && !job.state.client_status.logged_in) {
        writeStatus(jobId, { logged_in: new Date().toISOString() });
      }
      // Returning from Stripe: trust only the server-verified session status, never the URL.
      if (job && sessionId) {
        try {
          const s = await fetch(apiUrl(`/session-status?session_id=${encodeURIComponent(sessionId)}`)).then(r => r.json());
          const n = Number(s.metadata?.payment_number) as 1 | 2;
          if (s.status === 'complete' && s.metadata?.job_id === jobId && (n === 1 || n === 2)) {
            const gate = n === 1 ? 'payment_1' : 'payment_2';
            if (!job.state.client_status[gate]) {
              const ts = new Date().toISOString();
              writeStatus(jobId, { [gate]: ts });
              job.state.client_status[gate] = ts;
            }
            setJustPaid(n);
          }
        } catch (err) {
          console.error('Could not verify checkout session:', err);
        }
      }
      setData(job);
      setLoading(false);
    });
  }, []);

  const emitEvent = useCallback((name: string) => {
    const gate = EVENT_GATE[name];
    if (gate) record(gate);
  }, [record]);

  const createCheckoutSession = async (paymentNumber: 1 | 2) => {
    setIsCreatingSession(true);
    try {
      const res = await fetch(apiUrl('/create-checkout-session'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_id: jobId, payment_number: paymentNumber }),
      });
      const session = await res.json();
      if (!res.ok || !session.client_secret) throw new Error(session.error || 'No client_secret');
      setClientSecret(session.client_secret);
    } catch (error) {
      console.error('Error creating checkout session:', error);
      alert('Checkout is unavailable right now. Please try again.');
    } finally {
      setIsCreatingSession(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-portfolio-bg-primary">
        <div className="flex flex-col items-center gap-4 animate-fade-in-up">
          <div className="w-12 h-12 border-4 border-portfolio-accent-mauve border-t-transparent rounded-full animate-spin" />
          <p className="text-portfolio-text-secondary text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  if (!data?.docs || !data.state?.client_status) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-portfolio-bg-primary p-4">
        <div className="text-center max-w-md animate-fade-in-up">
          <h1 className="font-agency text-3xl text-portfolio-text-primary mb-3 tracking-wide">Job Not Found</h1>
          <p className="text-portfolio-text-secondary">
            Check the link and try again, or <a href={withBase('')} className="text-portfolio-accent-mauve underline">sign in</a>.
          </p>
        </div>
      </div>
    );
  }

  const section = route(data.state.client_status, !!data.price2?.id, justPaid);
  const payment = (n: 1 | 2) => (
    <PaymentView
      data={data}
      paymentNumber={n}
      onCreateSession={() => createCheckoutSession(n)}
      isCreatingSession={isCreatingSession}
      clientSecret={clientSecret}
    />
  );

  return (
    <div className="min-h-screen text-portfolio-text-primary font-sans" style={{ backgroundColor: 'rgb(31 31 31 / 0.2)' }}>
      <main>
        {section === 'contract' && <ContractView data={data} emitEvent={emitEvent} />}
        {section === 'invoice' && (clientSecret ? payment(1) : (
          <InvoiceView data={data} emitEvent={emitEvent} onCreateCheckoutSession={() => createCheckoutSession(1)} isCreatingSession={isCreatingSession} />
        ))}
        {section === 'balance' && (clientSecret ? payment(2) : (
          <BalanceView data={data} emitEvent={emitEvent} onCreateCheckoutSession={() => createCheckoutSession(2)} isCreatingSession={isCreatingSession} />
        ))}
        {section === 'payment1' && payment(1)}
        {section === 'payment2' && payment(2)}
        {(section === 'completion1' || section === 'completion2') && <CompletionView data={data} completionType={section} />}
      </main>
      <DemoBadge jobId={jobId} section={section} />
    </div>
  );
}
