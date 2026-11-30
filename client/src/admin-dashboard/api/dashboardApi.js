import sampleSummary from './dashboardSummary.sample.json';

// The backend has no dashboard endpoints yet, so this client serves the bundled
// sample summary and resolves the admin actions locally. Replace these bodies with
// real calls (header `auth_token`, base `REACT_APP_HOST_NAME`) once the routes exist;
// the hook and pages depend only on this shape.
const SIMULATED_LATENCY_MS = 300;

const wait = (ms, signal) =>
  new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    if (signal?.aborted) return abort();
    signal?.addEventListener('abort', abort, { once: true });
  });

export const dashboardApi = {
  getSummary: async (signal) => {
    await wait(SIMULATED_LATENCY_MS, signal);
    return sampleSummary;
  },
  approveRequest: () => wait(SIMULATED_LATENCY_MS),
  rejectRequest: () => wait(SIMULATED_LATENCY_MS),
  sendRenewalReminder: () => wait(SIMULATED_LATENCY_MS),
};
