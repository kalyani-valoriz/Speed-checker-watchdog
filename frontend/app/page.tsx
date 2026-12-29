'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Gauge,
  LogOut,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { ScoreChart } from '@/components/ScoreChart';
import {
  api,
  clearAuth,
  getSavedUser,
  getToken,
  SiteHistoryResponse,
  SiteWithLatest,
  Strategy,
  User,
} from '@/lib/api';

function scoreBadgeClass(score: number | null | undefined): string {
  if (score === null || score === undefined) {
    return 'bg-slate-100 text-slate-600';
  }
  if (score >= 90) return 'bg-emerald-100 text-emerald-800';
  if (score >= 50) return 'bg-amber-100 text-amber-800';
  return 'bg-red-100 text-red-800';
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [sites, setSites] = useState<SiteWithLatest[]>([]);
  const [selectedSiteId, setSelectedSiteId] = useState<number | null>(null);
  const [history, setHistory] = useState<SiteHistoryResponse | null>(null);
  const [days, setDays] = useState<number>(30);

  const [loadingSites, setLoadingSites] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [checkingSiteId, setCheckingSiteId] = useState<number | null>(null);
  const [addingSite, setAddingSite] = useState(false);

  const [newUrl, setNewUrl] = useState('');
  const [newStrategy, setNewStrategy] = useState<Strategy>('MOBILE');
  const [newThreshold, setNewThreshold] = useState<number>(10);
  const [error, setError] = useState<string | null>(null);

  const fetchSites = useCallback(async () => {
    setLoadingSites(true);
    setError(null);
    try {
      const data = await api.listSites();
      setSites(data);
      setSelectedSiteId((prev) => {
        if (prev && data.some((s) => s.id === prev)) return prev;
        return data[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sites');
    } finally {
      setLoadingSites(false);
    }
  }, []);

  const fetchHistory = useCallback(async (siteId: number, rangeDays: number) => {
    setLoadingHistory(true);
    try {
      const data = await api.getHistory(siteId, rangeDays);
      setHistory(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load history');
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace('/login');
      return;
    }

    let cancelled = false;
    async function init() {
      const saved = getSavedUser();
      if (!cancelled) {
        setUser(saved);
      }
      await fetchSites();
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [router, fetchSites]);

  useEffect(() => {
    if (selectedSiteId === null) {
      return;
    }

    let cancelled = false;
    async function load() {
      try {
        const data = await api.getHistory(selectedSiteId as number, days);
        if (!cancelled) {
          setHistory(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load history');
        }
      } finally {
        if (!cancelled) {
          setLoadingHistory(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [selectedSiteId, days]);

  async function handleAddSite(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setAddingSite(true);
    try {
      const created = await api.createSite(newUrl, newStrategy, newThreshold);
      setNewUrl('');
      await fetchSites();
      setSelectedSiteId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add site');
    } finally {
      setAddingSite(false);
    }
  }

  async function handleRunCheck(siteId: number) {
    setError(null);
    setCheckingSiteId(siteId);
    try {
      await api.runCheck(siteId);
      await fetchSites();
      if (selectedSiteId === siteId) {
        await fetchHistory(siteId, days);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check failed');
    } finally {
      setCheckingSiteId(null);
    }
  }

  async function handleDeleteSite(siteId: number) {
    setError(null);
    try {
      await api.deleteSite(siteId);
      if (selectedSiteId === siteId) {
        setHistory(null);
      }
      await fetchSites();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete site');
    }
  }

  function handleLogout() {
    clearAuth();
    router.push('/login');
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Gauge className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">Site Speed Watchdog</h1>
              <p className="text-xs text-slate-500">Lab performance monitoring via PageSpeed Insights</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user && <span className="hidden text-sm text-slate-600 sm:inline">{user.email}</span>}
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-4 w-4" />
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Add Site Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-base font-semibold text-slate-900">Add a site to monitor</h2>
          <form onSubmit={handleAddSite} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <input
                type="url"
                required
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
            <div className="sm:col-span-2">
              <select
                value={newStrategy}
                onChange={(e) => setNewStrategy(e.target.value as Strategy)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              >
                <option value="MOBILE">Mobile</option>
                <option value="DESKTOP">Desktop</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <input
                type="number"
                min={1}
                max={100}
                value={newThreshold}
                onChange={(e) => setNewThreshold(Number(e.target.value))}
                title="Alert drop threshold (points)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={addingSite}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {addingSite ? 'Adding...' : 'Add site'}
              </button>
            </div>
          </form>
          <p className="mt-2 text-xs text-slate-500">
            Public http/https URLs only. Up to 5 sites per account, 10 manual checks/hour.
          </p>
        </section>

        {/* Monitored Sites */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Your sites ({sites.length}/5)</h2>
          {loadingSites ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Loading sites...
            </div>
          ) : sites.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No sites yet. Add a public URL above to start daily monitoring.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {sites.map((site) => {
                const isSelected = selectedSiteId === site.id;
                const latest = site.latestCheck;
                return (
                  <div
                    key={site.id}
                    onClick={() => setSelectedSiteId(site.id)}
                    className={`cursor-pointer rounded-2xl border bg-white p-5 transition ${
                      isSelected
                        ? 'border-blue-500 ring-2 ring-blue-500/15'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{site.url}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                            {site.strategy}
                          </span>
                          <span>Warn on ≥{site.dropThreshold} pt drop</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-full px-3 py-1 text-sm font-semibold ${scoreBadgeClass(
                            latest?.performanceScore,
                          )}`}
                        >
                          {latest?.status === 'FAILED'
                            ? 'Failed'
                            : latest?.performanceScore !== null && latest?.performanceScore !== undefined
                              ? `${latest.performanceScore}`
                              : '—'}
                        </span>
                      </div>
                    </div>

                    {site.dropStatus.hasDropWarning && (
                      <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        Score dropped by {site.dropStatus.dropAmount} pts (from{' '}
                        {site.dropStatus.previousScore} to {site.dropStatus.latestScore})
                      </div>
                    )}

                    {latest?.status === 'FAILED' && latest.errorMessage && (
                      <p className="mt-2 text-xs text-red-600">Last error: {latest.errorMessage}</p>
                    )}

                    {latest?.status === 'SUCCESS' && (
                      <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded-lg bg-slate-50 p-2">
                          <span className="block text-slate-500">LCP</span>
                          <span className="font-semibold text-slate-800">
                            {latest.lcpMs !== null ? `${(latest.lcpMs / 1000).toFixed(2)}s` : '—'}
                          </span>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-2">
                          <span className="block text-slate-500">CLS</span>
                          <span className="font-semibold text-slate-800">
                            {latest.cls !== null ? latest.cls.toFixed(3) : '—'}
                          </span>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-2">
                          <span className="block text-slate-500">TBT</span>
                          <span className="font-semibold text-slate-800">
                            {latest.tbtMs !== null ? `${latest.tbtMs}ms` : '—'}
                          </span>
                        </div>
                      </div>
                    )}

                    <div
                      className="mt-4 flex items-center justify-end gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={checkingSiteId === site.id}
                        onClick={() => handleRunCheck(site.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        <Play className="h-3.5 w-3.5" />
                        {checkingSiteId === site.id ? 'Checking...' : 'Run now'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSite(site.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* History Chart & Table */}
        {selectedSiteId !== null && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Performance History {history ? `— ${history.site.url}` : ''}
                </h2>
                <p className="text-xs text-slate-500">
                  Simulated Lighthouse lab score (0–100) over time
                </p>
              </div>
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
                <option value={90}>Last 90 days</option>
              </select>
            </div>

            {loadingHistory ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                Loading history...
              </div>
            ) : history ? (
              <>
                <ScoreChart checks={history.checks} />

                {history.checks.length > 0 && (
                  <div className="mt-6 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="py-2 pr-4">Date</th>
                          <th className="py-2 pr-4">Status</th>
                          <th className="py-2 pr-4">Score</th>
                          <th className="py-2 pr-4">LCP</th>
                          <th className="py-2 pr-4">CLS</th>
                          <th className="py-2 pr-4">TBT</th>
                          <th className="py-2">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {[...history.checks].reverse().map((c) => (
                          <tr key={c.id}>
                            <td className="py-2 pr-4 text-slate-600">
                              {new Date(c.runAt).toLocaleString()}
                            </td>
                            <td className="py-2 pr-4">
                              <span
                                className={`rounded px-2 py-0.5 font-medium ${
                                  c.status === 'SUCCESS'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-red-50 text-red-700'
                                }`}
                              >
                                {c.status}
                              </span>
                            </td>
                            <td className="py-2 pr-4 font-semibold">
                              {c.performanceScore ?? '—'}
                            </td>
                            <td className="py-2 pr-4">
                              {c.lcpMs !== null ? `${(c.lcpMs / 1000).toFixed(2)}s` : '—'}
                            </td>
                            <td className="py-2 pr-4">{c.cls !== null ? c.cls.toFixed(3) : '—'}</td>
                            <td className="py-2 pr-4">
                              {c.tbtMs !== null ? `${c.tbtMs}ms` : '—'}
                            </td>
                            <td className="py-2 text-red-600">{c.errorMessage ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : null}
          </section>
        )}
      </main>
    </div>
  );
}
