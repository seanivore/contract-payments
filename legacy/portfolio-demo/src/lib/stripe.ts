import { loadStripe } from '@stripe/stripe-js';

const key = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;

// The prototype must never talk to a live account.
if (key && !key.startsWith('pk_test_')) {
  throw new Error('Portfolio demo requires a Stripe TEST publishable key (pk_test_…).');
}

export const stripePromise = key ? loadStripe(key) : Promise.resolve(null);
