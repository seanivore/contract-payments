/**
 * The demo is served under a sub-path (Vite `base`, /contract-payments/prototype/).
 * Vite rewrites the paths it bundles; paths built in code must carry the prefix themselves.
 */
const BASE = import.meta.env.BASE_URL; // always ends with '/'

/** withBase('/assets/x.webp') -> '/contract-payments/prototype/assets/x.webp'; withBase('') -> the login page. */
export const withBase = (path: string): string => `${BASE}${path.replace(/^\//, '')}`;

/** The job ID is the last path segment: /contract-payments/prototype/uid-dmo-101 -> 'uid-dmo-101'. */
export const jobIdFromPath = (): string => {
  const last = window.location.pathname.replace(/\/$/, '').split('/').pop() || '';
  return /^uid-[a-z0-9-]+$/.test(last) ? last : '';
};
