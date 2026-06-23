import { useCallback, useEffect, useMemo, useState } from 'react';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { StockBatchResponse } from '@/api/types';
import { ManagerPerm } from '@/components/permissions/ManagerPerm';
import { useI18n } from '@/i18n/I18nContext';
import { downloadSupplierReceiptPdf, supplierReceiptTotal } from '@/utils/supplierReceiptPdf';
import '@/styles/suppliers.css';
import '@/styles/stock.css';
import '@/styles/supplierReceipts.css';

async function fetchAllReceipts(): Promise<StockBatchResponse[]> {
  const first = await api.listStockBatches({ page: 0, size: 1 });
  const total = first.totalElements;
  if (total === 0) return [];
  const size = 500;
  const pages = Math.ceil(total / size);
  const rows: StockBatchResponse[] = [];
  for (let page = 0; page < pages; page += 1) {
    const res = await api.listStockBatches({ page, size });
    rows.push(...res.content);
  }
  return rows;
}

function dateText(v?: string | null) {
  return v ? String(v).slice(0, 10) : '-';
}

function formatMoney(v: number, locale: string) {
  return new Intl.NumberFormat(locale === 'fr' ? 'fr-FR' : 'en-US', {
    style: 'currency',
    currency: 'RWF',
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  }).format(v);
}

export function SupplierReceiptsPage() {
  const { locale } = useI18n();
  const isFr = locale === 'fr';
  const [rows, setRows] = useState<StockBatchResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selected, setSelected] = useState<StockBatchResponse | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const data = await fetchAllReceipts();
      setRows(data.sort((a, b) => String(b.receivedDate ?? '').localeCompare(String(a.receivedDate ?? ''))));
    } catch (e) {
      setErr(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const d = String(r.receivedDate ?? '');
      if (from && d < from) return false;
      if (to && d > to) return false;
      if (!q) return true;
      return [r.batchNumber, r.supplierName, r.woodProductName, r.storageLocation, r.notes]
        .some((v) => String(v ?? '').toLowerCase().includes(q));
    });
  }, [rows, search, from, to]);

  const totalValue = filtered.reduce((sum, r) => sum + supplierReceiptTotal(r), 0);
  const totalQty = filtered.reduce((sum, r) => sum + Number(r.quantityReceived ?? 0), 0);

  return (
    <div className="suppliers-page supplier-receipts-page">
      <div className="supplier-receipts-hero">
        <div className="supplier-receipts-hero__content">
          <div className="supplier-receipts-hero__title">
            <span className="supplier-receipts-hero__icon">
              <i className="fa-solid fa-receipt" />
            </span>
            <div>
              <p className="eyebrow">{isFr ? 'Fournisseurs' : 'Suppliers'}</p>
              <h1>{isFr ? 'Reçus fournisseurs' : 'Supplier Receipts'}</h1>
            </div>
          </div>
          <p className="muted" style={{ marginTop: 12, maxWidth: 620 }}>
            {isFr
              ? 'Suivez chaque réception fournisseur, consultez les détails et téléchargez un reçu PDF professionnel.'
              : 'Track every supplier goods receipt, review details, and download a professional branded PDF.'}
          </p>
        </div>
        <div className="supplier-receipts-hero__actions">
          <button type="button" className="btn btn-primary" onClick={() => void load()}>
            <i className="fa-solid fa-rotate" style={{ marginRight: 8 }} />
            {isFr ? 'Actualiser' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="supplier-receipts-kpis">
        <div className="supplier-receipt-kpi">
          <span>{isFr ? 'Reçus' : 'Receipts'}</span>
          <strong>{filtered.length}</strong>
        </div>
        <div className="supplier-receipt-kpi">
          <span>{isFr ? 'Quantité totale' : 'Total quantity'}</span>
          <strong>{totalQty.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')}</strong>
        </div>
        <div className="supplier-receipt-kpi">
          <span>{isFr ? 'Valeur estimée' : 'Estimated value'}</span>
          <strong>{formatMoney(totalValue, locale)}</strong>
        </div>
      </div>

      <div className="supplier-receipts-filters">
        <div className="supplier-receipts-field">
          <label>{isFr ? 'Recherche' : 'Search'}</label>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isFr ? 'Reçu, fournisseur, produit...' : 'Receipt, supplier, product...'}
          />
        </div>
        <div className="supplier-receipts-field">
          <label>{isFr ? 'Depuis' : 'From'}</label>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="supplier-receipts-field">
          <label>{isFr ? "Jusqu'à" : 'To'}</label>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      {err && <div className="inventory-modal__error">{err}</div>}
      {loading ? (
        <div className="supplier-receipts-card supplier-receipts-empty">
          <i className="fa-solid fa-spinner fa-spin" />
          {isFr ? 'Chargement...' : 'Loading...'}
        </div>
      ) : filtered.length === 0 ? (
        <div className="supplier-receipts-card supplier-receipts-empty">
          <i className="fa-solid fa-box-open" />
          {isFr ? 'Aucun reçu fournisseur.' : 'No supplier receipts.'}
        </div>
      ) : (
        <div className="supplier-receipts-card">
          <div className="supplier-receipts-table-wrap">
          <table className="supplier-receipts-table">
            <thead>
              <tr>
                <th>{isFr ? 'Reçu' : 'Receipt'}</th>
                <th>{isFr ? 'Date' : 'Date'}</th>
                <th>{isFr ? 'Fournisseur' : 'Supplier'}</th>
                <th>{isFr ? 'Produit' : 'Product'}</th>
                <th>{isFr ? 'Qté amenée' : 'Qty supplied'}</th>
                <th>{isFr ? 'Total estimé' : 'Estimated total'}</th>
                <th>{isFr ? 'Actions' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span className="supplier-receipt-number">
                      <i className="fa-solid fa-file-invoice" />
                      {r.batchNumber}
                    </span>
                  </td>
                  <td>{dateText(r.receivedDate)}</td>
                  <td>
                    <span className="supplier-pill">{r.supplierName ?? r.supplierId ?? '-'}</span>
                  </td>
                  <td>{r.woodProductName ?? r.woodProductId}</td>
                  <td>{r.quantityReceived ?? '-'}</td>
                  <td>{formatMoney(supplierReceiptTotal(r), locale)}</td>
                  <td>
                    <div className="supplier-receipt-actions">
                      <button type="button" className="supplier-receipt-action" onClick={() => setSelected(r)} title={isFr ? 'Voir' : 'View'}>
                        <i className="fa-solid fa-eye" />
                      </button>
                      <ManagerPerm module="SUPPLIERS" action="view">
                        <button
                          type="button"
                          className="supplier-receipt-action"
                          onClick={() => void downloadSupplierReceiptPdf(r, locale)}
                          title={isFr ? 'Télécharger PDF' : 'Download PDF'}
                        >
                          <i className="fa-solid fa-file-arrow-down" />
                        </button>
                      </ManagerPerm>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {selected && (
        <div className="modal-overlay open" style={{ zIndex: 500 }} onClick={() => setSelected(null)}>
          <div className="modal inventory-modal inventory-modal--view" onClick={(e) => e.stopPropagation()}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{isFr ? 'Détail du reçu fournisseur' : 'Supplier receipt details'}</h2>
              <p>{selected.batchNumber}</p>
            </div>
            <div className="inventory-modal__body">
              <dl className="inventory-detail-grid">
                <div><dt>{isFr ? 'Fournisseur' : 'Supplier'}</dt><dd>{selected.supplierName ?? selected.supplierId ?? '-'}</dd></div>
                <div><dt>{isFr ? 'Produit' : 'Product'}</dt><dd>{selected.woodProductName ?? selected.woodProductId}</dd></div>
                <div><dt>{isFr ? 'Quantité amenée' : 'Quantity supplied'}</dt><dd>{selected.quantityReceived ?? '-'}</dd></div>
                <div><dt>{isFr ? 'Coût unitaire' : 'Unit cost'}</dt><dd>{selected.costPerUnit ?? '-'}</dd></div>
                <div><dt>{isFr ? 'Total estimé' : 'Estimated total'}</dt><dd>{formatMoney(supplierReceiptTotal(selected), locale)}</dd></div>
                <div><dt>{isFr ? 'Date réception' : 'Received date'}</dt><dd>{dateText(selected.receivedDate)}</dd></div>
                <div><dt>{isFr ? 'Emplacement' : 'Storage location'}</dt><dd>{selected.storageLocation ?? '-'}</dd></div>
                <div style={{ gridColumn: '1 / -1' }}><dt>{isFr ? 'Notes' : 'Notes'}</dt><dd>{selected.notes || '-'}</dd></div>
              </dl>
              <div className="inventory-modal__footer">
                <button type="button" className="btn btn-outline" onClick={() => setSelected(null)}>
                  {isFr ? 'Fermer' : 'Close'}
                </button>
                <button type="button" className="btn btn-primary" onClick={() => void downloadSupplierReceiptPdf(selected, locale)}>
                  <i className="fa-solid fa-file-arrow-down" style={{ marginRight: 8 }} />
                  {isFr ? 'Télécharger PDF' : 'Download PDF'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
