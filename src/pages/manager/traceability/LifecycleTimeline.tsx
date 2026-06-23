import type { BatchLifecycleResponse } from '@/api/types';
import { useI18n } from '@/i18n/I18nContext';
import { formatTraceCurrency, formatTraceQty } from './traceFormat';

type StepProps = {
  title: string;
  completed: boolean;
  children: React.ReactNode;
  isLast?: boolean;
};

function TimelineStep({ title, completed, children, isLast }: StepProps) {
  return (
    <div className={`trace-step ${completed ? 'trace-step--done' : 'trace-step--pending'}`}>
      <div className="trace-step-rail">
        <span
          className={`trace-step-icon ${completed ? 'trace-step-icon--done' : 'trace-step-icon--pending'}`}
          aria-hidden
        >
          <i className={`fa-solid ${completed ? 'fa-circle-check' : 'fa-circle'}`} />
        </span>
        {!isLast && <span className="trace-step-line" aria-hidden />}
      </div>
      <div className="trace-step-card">
        <header className="trace-step-header">
          <h3>{title}</h3>
        </header>
        <div className="trace-step-body">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="trace-field">
      <span className="trace-field-label">{label}</span>
      <span className="trace-field-value">{value ?? '—'}</span>
    </div>
  );
}

function NoData({ label }: { label: string }) {
  return <p className="trace-no-data">{label}</p>;
}

export function LifecycleTimeline({ lifecycle }: { lifecycle: BatchLifecycleResponse }) {
  const { t } = useI18n();
  const noData = t('traceability.noDataYet');
  const r = lifecycle.reception;
  const s = lifecycle.stockEntry;
  const movements = lifecycle.movements ?? [];
  const orders = lifecycle.orders ?? [];

  const allPayments = orders.flatMap((o) => o.payments ?? []);
  const invoices = orders.map((o) => o.invoice).filter((i) => i?.reached);
  const deliveries = orders.map((o) => o.delivery).filter((d) => d?.reached);

  return (
    <div className="card trace-timeline-wrap">
      <h2 className="trace-section-title">{t('traceability.lifecycleTitle')}</h2>
      <div className="trace-timeline">
        <TimelineStep title={t('traceability.stepReception')} completed={r.reached}>
          <div className="trace-fields-grid">
            <Field label={t('stock.supplier')} value={r.supplierName} />
            <Field label={t('traceability.receptionDate')} value={r.dateReceived} />
            <Field label={t('traceability.qtyReceived')} value={formatTraceQty(r.quantityReceived)} />
            <Field label={t('traceability.unitPrice')} value={formatTraceCurrency(r.unitPrice)} />
            <Field label={t('traceability.totalCost')} value={formatTraceCurrency(r.totalCost)} />
            <Field label={t('traceability.reference')} value={r.batchReference} />
          </div>
        </TimelineStep>

        <TimelineStep title={t('traceability.stepStockEntry')} completed={s.reached}>
          {s.reached ? (
            <div className="trace-fields-grid">
              <Field label={t('traceability.dateAdded')} value={s.date} />
              <Field label={t('traceability.location')} value={s.location} />
              <Field label={t('stock.batch')} value={s.batchNumber} />
              <Field label={t('traceability.qtyAtEntry')} value={formatTraceQty(s.quantityAtEntry)} />
            </div>
          ) : (
            <NoData label={noData} />
          )}
        </TimelineStep>

        <TimelineStep title={t('traceability.stepMovements')} completed={movements.length > 0}>
          {movements.length === 0 ? (
            <NoData label={noData} />
          ) : (
            <div className="trace-substeps">
              {movements.map((m, i) => (
                <div key={`${m.date}-${m.type}-${i}`} className="trace-substep">
                  <div className="trace-fields-grid">
                    <Field label={t('traceability.movementDate')} value={m.date} />
                    <Field label={t('traceability.movementType')} value={m.type} />
                    <Field label={t('traceability.movementQty')} value={formatTraceQty(m.quantity)} />
                    <Field label={t('traceability.reason')} value={m.reason} />
                    <Field label={t('traceability.doneBy')} value={m.doneBy} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </TimelineStep>

        <TimelineStep title={t('traceability.stepOrders')} completed={orders.length > 0}>
          {orders.length === 0 ? (
            <NoData label={noData} />
          ) : (
            <div className="trace-substeps">
              {orders.map((o) => (
                <div key={o.orderId} className="trace-substep">
                  <div className="trace-fields-grid">
                    <Field label={t('traceability.orderId')} value={o.orderId} />
                    <Field label={t('traceability.customer')} value={o.customerName} />
                    <Field label={t('traceability.orderDate')} value={o.date} />
                    <Field label={t('traceability.qtyOrdered')} value={formatTraceQty(o.quantity)} />
                    <Field label={t('traceability.unitPrice')} value={formatTraceCurrency(o.unitPrice)} />
                    <Field label={t('traceability.lineTotal')} value={formatTraceCurrency(o.lineTotal)} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </TimelineStep>

        <TimelineStep title={t('traceability.stepDeliveries')} completed={deliveries.length > 0}>
          {deliveries.length === 0 ? (
            <NoData label={noData} />
          ) : (
            <div className="trace-substeps">
              {orders
                .filter((o) => o.delivery?.reached)
                .map((o) => (
                  <div key={`del-${o.orderId}`} className="trace-substep">
                    <div className="trace-fields-grid">
                      <Field label={t('traceability.deliveryId')} value={o.delivery?.deliveryId} />
                      <Field label={t('traceability.deliveryDate')} value={o.delivery?.deliveryDate} />
                      <Field
                        label={t('traceability.deliveredQty')}
                        value={formatTraceQty(o.delivery?.deliveredQuantity)}
                      />
                      <Field label={t('traceability.proof')} value={o.delivery?.proofUrl ? 'YES' : 'NO'} />
                    </div>
                  </div>
                ))}
            </div>
          )}
        </TimelineStep>

        <TimelineStep title={t('traceability.stepPayments')} completed={allPayments.length > 0}>
          {allPayments.length === 0 ? (
            <NoData label={noData} />
          ) : (
            <div className="trace-substeps">
              {allPayments.map((p, i) => (
                <div key={`${p.paymentId}-${i}`} className="trace-substep">
                  <div className="trace-fields-grid">
                    <Field label={t('traceability.paymentId')} value={p.paymentId} />
                    <Field label={t('traceability.paymentDate')} value={p.date} />
                    <Field label={t('traceability.amount')} value={formatTraceCurrency(p.amount)} />
                    <Field label={t('traceability.method')} value={p.method} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </TimelineStep>

        <TimelineStep title={t('traceability.stepInvoices')} completed={invoices.length > 0} isLast>
          {invoices.length === 0 ? (
            <NoData label={noData} />
          ) : (
            <div className="trace-substeps">
              {orders
                .filter((o) => o.invoice?.reached)
                .map((o) => (
                  <div key={`inv-${o.orderId}`} className="trace-substep">
                    <div className="trace-fields-grid">
                      <Field label={t('traceability.invoiceId')} value={o.invoice?.invoiceId} />
                      <Field label={t('traceability.issueDate')} value={o.invoice?.issueDate} />
                      <Field label={t('traceability.dueDate')} value={o.invoice?.dueDate} />
                      <Field label={t('traceability.amount')} value={formatTraceCurrency(o.invoice?.amount)} />
                      <Field label={t('common.status')} value={o.invoice?.status} />
                    </div>
                  </div>
                ))}
            </div>
          )}
        </TimelineStep>
      </div>
    </div>
  );
}
