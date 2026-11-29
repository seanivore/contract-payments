/** API routes are served by the same Vercel deployment as the frontend. */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export const apiUrl = (endpoint: string): string => `${API_BASE_URL}/${endpoint.replace(/^\//, '')}`;
