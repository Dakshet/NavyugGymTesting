import { dashboardApi } from './dashboardApi';
import sampleSummary from './dashboardSummary.sample.json';

describe('dashboardApi (sample-backed)', () => {
  test('getSummary resolves with the sample summary', async () => {
    await expect(dashboardApi.getSummary()).resolves.toBe(sampleSummary);
  });

  test('getSummary rejects with AbortError when the signal is aborted', async () => {
    const controller = new AbortController();
    const pending = dashboardApi.getSummary(controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  test('getSummary rejects immediately for an already-aborted signal', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(dashboardApi.getSummary(controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  });

  test.each(['approveRequest', 'rejectRequest', 'sendRenewalReminder'])('%s resolves', async (action) => {
    await expect(dashboardApi[action]('id-1')).resolves.toBeUndefined();
  });
});
