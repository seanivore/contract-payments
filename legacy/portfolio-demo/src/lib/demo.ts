import type { JobData } from './data';
import { withBase } from './paths';

/**
 * Demo persistence. Production wrote client_status timestamps back to the job JSON
 * through GitHub Actions; the prototype keeps them per-visitor in localStorage so every
 * reviewer walks the full flow from a clean slate without touching shared data.
 */
export type ClientStatus = JobData['state']['client_status'];

const key = (jobId: string) => `demo-status:${jobId}`;

export function readStatus(jobId: string): Partial<ClientStatus> {
  try { return JSON.parse(localStorage.getItem(key(jobId)) || '{}'); } catch { return {}; }
}

export function writeStatus(jobId: string, patch: Partial<ClientStatus>) {
  try { localStorage.setItem(key(jobId), JSON.stringify({ ...readStatus(jobId), ...patch })); } catch { /* private mode: state lives in memory only */ }
}

export function resetDemo(jobId: string) {
  try { localStorage.removeItem(key(jobId)); } catch { /* noop */ }
  window.location.href = withBase('');
}
