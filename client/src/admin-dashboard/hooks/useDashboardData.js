import { useCallback, useEffect, useRef, useState } from 'react';
import { dashboardApi } from '../api/dashboardApi';
import { mapDashboard } from '../api/mapDashboard';

/**
 * Loads the dashboard summary and exposes the admin actions.
 * status: 'loading' | 'success' | 'error'
 */
export function useDashboardData() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [actionError, setActionError] = useState(null);
  const controllerRef = useRef(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setStatus((s) => (s === 'success' ? s : 'loading'));
    setError(null);
    try {
      const raw = await dashboardApi.getSummary(controller.signal);
      setData(mapDashboard(raw));
      setStatus('success');
    } catch (err) {
      if (err.name === 'AbortError') return;
      console.error('[dashboard] summary failed', err);
      setError(err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
    return () => controllerRef.current?.abort();
  }, [load]);

  const setBusy = (id, on) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      on ? next.add(id) : next.delete(id);
      return next;
    });

  // Remove the request from the list only after the server confirms,
  // so a failed call never makes a request silently disappear.
  const decideRequest = useCallback(async (id, action) => {
    setBusy(id, true);
    setActionError(null);
    try {
      await (action === 'approve' ? dashboardApi.approveRequest(id) : dashboardApi.rejectRequest(id));
      setData((d) => {
        if (!d) return d;
        const items = d.requests.items.filter((r) => r.id !== id);
        const members =
          action === 'approve' ? { ...d.members, total: d.members.total + 1 } : d.members;
        return { ...d, members, requests: { count: Math.max(0, d.requests.count - 1), items } };
      });
    } catch (err) {
      console.error(`[dashboard] ${action} failed`, err);
      setActionError(`Couldn't ${action} this request. ${err.message}`);
    } finally {
      setBusy(id, false);
    }
  }, []);

  const remind = useCallback(async (memberId) => {
    setBusy(memberId, true);
    setActionError(null);
    try {
      await dashboardApi.sendRenewalReminder(memberId);
      setData((d) => d && {
        ...d,
        expiring: {
          ...d.expiring,
          items: d.expiring.items.map((e) => (e.id === memberId ? { ...e, reminded: true } : e)),
        },
      });
    } catch (err) {
      console.error('[dashboard] reminder failed', err);
      setActionError(`Couldn't send the reminder. ${err.message}`);
    } finally {
      setBusy(memberId, false);
    }
  }, []);

  return {
    data,
    status,
    error,
    retry: load,
    busyIds,
    actionError,
    dismissActionError: () => setActionError(null),
    approve: (id) => decideRequest(id, 'approve'),
    reject: (id) => decideRequest(id, 'reject'),
    remind,
  };
}
