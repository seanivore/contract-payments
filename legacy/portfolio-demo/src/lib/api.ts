/**
 * API routes are served by the same Vercel project as the frontend, under the demo's base path.
 * vercel.json rewrites /contract-payments/prototype/api/* to the functions in api/.
 * VITE_API_BASE_URL overrides the default, e.g. /contract-payments/prototype/api.
 */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || `${import.meta.env.BASE_URL}api`).replace(/\/$/, '');

export const apiUrl = (endpoint: string): string => `${API_BASE_URL}/${endpoint.replace(/^\//, '')}`;
