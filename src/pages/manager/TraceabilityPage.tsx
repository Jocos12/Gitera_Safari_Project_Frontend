import { useEffect, useMemo, useState } from 'react';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { BatchLifecycleResponse, StockBatchResponse } from '@/api/types';
import { useI18n } from '@/i18n/I18nContext';
import { BatchAnalyticsCharts } from './traceability/BatchAnalyticsCharts';
import { BatchSummaryCard } from './traceability/BatchSummaryCard';
import { LifecycleTimeline } from './traceability/LifecycleTimeline';
import '@/styles/traceability.css';

function toNum(v: unknown): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function asArray<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

export function TraceabilityPage() {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<StockBatchResponse[]>([]);
  const [err, setErr] = useState('');
  const [lifecycle, setLifecycle] = useState<BatchLifecycleResponse | null>(null);
  const [selectedBatch, setSelectedBatch] = useState<StockBatchResponse | null>(null);
  const [sortBy, setSortBy] = useState<'receivedDate' | 'quantityAvailable' | 'batchNumber'>('receivedDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [loading, setLoading] = useState(false);
  const [lifecycleLoading, setLifecycleLoading] = useState(false);
  const [batchOptions, setBatchOptions] = useState<StockBatchResponse[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const page = await api.listStockBatches({ page: 0, size: 300 });
        setBatchOptions(asArray<StockBatchResponse>(page?.content));
      } catch {
        setBatchOptions([]);
      }
    })();
  }, []);

  async function loadLifecycle(batch: StockBatchResponse) {
    setSelectedBatch(batch);
    setLifecycleLoading(true);
    setErr('');
    try {
      const data = await api.getBatchFullLifecycle(batch.id);
      setLifecycle(data);
    } catch (ex) {
      setLifecycle(null);
      setErr(apiErrorMessage(ex));
    } finally {
      setLifecycleLoading(false);
    }
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    if (!term) return;
    setErr('');
    setLoading(true);
    setLifecycle(null);
    setSelectedBatch(null);
    try {
      const exact = await api.getStockBatchByNumber(term);
      setRows([exact]);
      await loadLifecycle(exact);
    } catch {
      try {
        const page = await api.listStockBatches({ page: 0, size: 300 });
        const filtered = asArray<StockBatchResponse>(page?.content).filter((b: StockBatchResponse) => {
          const s = term.toLowerCase();
          return (
            (b.batchNumber ?? '').toLowerCase().includes(s) ||
            (b.woodProductName ?? '').toLowerCase().includes(s) ||
            (b.supplierName ?? '').toLowerCase().includes(s) ||
            (b.storageLocation ?? '').toLowerCase().includes(s)
          );
        });
        setRows(filtered);
        if (filtered.length === 1) {
          await loadLifecycle(filtered[0]);
        }
      } catch (ex) {
        setErr(apiErrorMessage(ex));
      }
    } finally {
      setLoading(false);
    }
  }

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      let v = 0;
      if (sortBy === 'quantityAvailable') {
        v = toNum(a.quantityAvailable) - toNum(b.quantityAvailable);
      } else if (sortBy === 'batchNumber') {
        v = (a.batchNumber ?? '').localeCompare(b.batchNumber ?? '');
      } else {
        v = (a.receivedDate ?? '').localeCompare(b.receivedDate ?? '');
      }
      return sortDir === 'asc' ? v : -v;
    });
    return copy;
  }, [rows, sortBy, sortDir]);

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>{t('traceability.title')}</h1>
          <p>{t('traceability.subtitle')}</p>
        </div>
      </div>

      <div className="card">
        <form onSubmit={search} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ minWidth: 240 }}
            aria-label={t('traceability.batchCombo')}
          >
            <option value="">{t('traceability.batchCombo')}</option>
            {batchOptions.map((b) => (
              <option key={b.id} value={b.batchNumber}>
                {b.batchNumber}
              </option>
            ))}
          </select>
          <input
            placeholder={t('traceability.placeholder')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ flex: 1, minWidth: 220 }}
          />
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)}>
            <option value="receivedDate">{t('traceability.sortReceived')}</option>
            <option value="quantityAvailable">{t('traceability.sortQty')}</option>
            <option value="batchNumber">{t('traceability.sortBatch')}</option>
          </select>
          <select value={sortDir} onChange={(e) => setSortDir(e.target.value as 'asc' | 'desc')}>
            <option value="desc">{t('deliveries.desc')}</option>
            <option value="asc">{t('deliveries.asc')}</option>
          </select>
          <button type="submit" className="btn btn-primary">
            {t('traceability.search')}
          </button>
        </form>
        {loading && <p className="muted">{t('common.loading')}</p>}
        {err && <p className="err">{err}</p>}
      </div>

      {sortedRows.length > 1 && (
        <div className="card table-wrap trace-results-table">
          <table>
            <thead>
              <tr>
                <th>{t('stock.batch')}</th>
                <th>{t('stock.product')}</th>
                <th>{t('stock.supplier')}</th>
                <th>{t('stock.available')}</th>
                <th>{t('stock.received')}</th>
                <th>{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {sortedRows.map((b) => (
                <tr key={b.id} className={selectedBatch?.id === b.id ? 'active-row' : undefined}>
                  <td className="cell-mono">{b.batchNumber}</td>
                  <td>{b.woodProductName ?? '—'}</td>
                  <td>{b.supplierName ?? '—'}</td>
                  <td>{b.quantityAvailable ?? '0'}</td>
                  <td>{b.receivedDate?.slice(0, 10) ?? '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => void loadLifecycle(b)}
                    >
                      {t('traceability.viewLifecycle')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {lifecycleLoading && <p className="muted">{t('traceability.loadingLifecycle')}</p>}

      {lifecycle && !lifecycleLoading && (
        <>
          <BatchSummaryCard lifecycle={lifecycle} />
          <LifecycleTimeline lifecycle={lifecycle} />
          <BatchAnalyticsCharts lifecycle={lifecycle} />
        </>
      )}
    </>
  );
}
