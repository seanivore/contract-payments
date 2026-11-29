import { readStatus } from './demo';
import { withBase, jobIdFromPath } from './paths';

export type JobData = {
  project: string;
  customer: {
    name: string;
    email: string;
    business?: string;
    title?: string;
    phone?: string;
    id?: string;
    address?: {
      city: string;
      line1: string;
      state: string;
      postal_code: string;
      country: string;
    };
  };
  state: {
    client_status: {
      logged_in: string | null;
      contract_signed: string | null;
      invoice: string | null;
      payment_1: string | null;
      balance: string | null;
      payment_2: string | null;
    };
    objects?: {
      created?: string;
      product?: string;
      price_1?: string;
      price_2?: string;
      customer?: string;
      coupon?: string;
    };
  };
  docs: {
    contract: { url: string; id?: string; pdf?: string };
    invoice: { url: string; id?: string; pdf?: string };
    balance: { url: string; id?: string; pdf?: string };
    combined?: { url: string; id?: string; pdf?: string };
  };
  product: {
    id: string;
    name: string;
    total_payments: number;
    active: boolean;
    description?: string;
    login_name?: string;
    login_keyword?: string;
    service_usd?: number;
    discount_usd?: number;
    type?: string;
    unit_label?: string;
  };
  price1: {
    id: string;
    unit_amount: number;
    active: boolean;
    currency: string;
    count?: number;
    billing_scheme?: string;
    pay_by?: string;
    pay_days?: number;
    late_fee?: number;
    nickname?: string;
  };
  price2: {
    id: string;
    unit_amount: number;
    active: boolean;
    currency: string;
    count?: number;
    billing_scheme?: string;
    pay_by?: string;
    pay_days?: number;
    late_fee?: number;
    nickname?: string;
  };
  coupon?: {
    id?: string;
    amount_off?: number;
    name?: string;
    currency?: string;
    duration?: string;
    max_redemptions?: number;
    applies_to?: {
      products?: string[];
    };
  };
};

/**
 * Fetches job data fresh from JSON file using job_id from URL path.
 * Always fetches fresh - never uses sessionStorage or cache.
 * 
 * @returns JobData if found, null if not found or error
 */
export async function fetchJobData(): Promise<JobData | null> {
  // The job ID is the last path segment (/contract-payments/prototype/uid-dmo-101).
  const jobId = jobIdFromPath();
  if (!jobId) return null;

  try {
    // CRITICAL FIX for BUG_01_011: Add cache busting to ensure fresh data
    // Browser/CDN may cache JSON files, causing stale state timestamps
    const cacheBuster = `?t=${Date.now()}`;
    const res = await fetch(withBase(`/assets/jobs/${jobId}.json${cacheBuster}`), {
      cache: 'no-store', // Explicitly disable caching
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });
    if (!res.ok) {
      console.error(`Failed to fetch job data: ${res.status} ${res.statusText}`);
      return null;
    }
    
    const data = await res.json();
    data.state.client_status = { ...data.state.client_status, ...readStatus(jobId) };
    for (const doc of Object.values(data.docs) as { url: string }[]) doc.url = withBase(doc.url);
    console.log(`✅ Loaded job data for ${jobId}:`, {
      logged_in: data.state?.client_status?.logged_in || null,
      contract_signed: data.state?.client_status?.contract_signed || null,
      invoice: data.state?.client_status?.invoice || null,
      payment_1: data.state?.client_status?.payment_1 || null,
      balance: data.state?.client_status?.balance || null,
      payment_2: data.state?.client_status?.payment_2 || null
    });
    return data as JobData;
  } catch (err) {
    console.error('Error fetching job data:', err);
    return null;
  }
}
