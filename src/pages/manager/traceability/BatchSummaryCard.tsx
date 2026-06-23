import type { BatchLifecycleResponse } from '@/api/types';
import { useI18n } from '@/i18n/I18nContext';
import { formatTraceCurrency, formatTraceQty, statusBadgeClass, statusLabel } from './traceFormat';

export function BatchSummaryCard({ lifecycle }: { lifecycle: BatchLifecycleResponse }) {
  const { t } = useI18n();
  const b = lifecycle.batch;

  return (
    <div className="card trace-summary-card">
      <div className="trace-summary-grid">
        <div>
          <p className="muted trace-summary-label">{t('traceability.batchId')}</p>
          <p className="trace-summary-value cell-mono">{b.batchId}</p>
        </div>
        <div>
          <p className="muted trace-summary-label">{t('stock.product')}</p>
          <p className="trace-summary-value">{b.productName ?? '—'}</p>
        </div>
        <div>
          <p className="muted trace-summary-label">{t('traceability.species')}</p>
          <p className="trace-summary-value">{b.species ?? b.woodType ?? '—'}</p>
        </div>
        <div>
          <p className="muted trace-summary-label">{t('stock.supplier')}</p>
          <p className="trace-summary-value">{b.supplierName ?? '—'}</p>
        </div>
        <div>
          <p className="muted trace-summary-label">{t('traceability.receptionDate')}</p>
          <p className="trace-summary-value">{b.receivedDate ?? '—'}</p>
        </div>
        <div>
          <p className="muted trace-summary-label">{t('traceability.initialQty')}</p>
          <p className="trace-summary-value">{formatTraceQty(b.initialQty)}</p>
        </div>
        <div>
          <p className="muted trace-summary-label">{t('stock.available')}</p>
          <p className="trace-summary-value">{formatTraceQty(b.availableQty)}</p>
        </div>
        <div>
          <p className="muted trace-summary-label">{t('common.status')}</p>
          <span className={statusBadgeClass(b.status)}>{statusLabel(b.status, t)}</span>
        </div>
      </div>
      <div className="trace-summary-footer muted">
        {t('traceability.totalCost')}: {formatTraceCurrency(b.totalCost)}
      </div>
    </div>
  );
}
