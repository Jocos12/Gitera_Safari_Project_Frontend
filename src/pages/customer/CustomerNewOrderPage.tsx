import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '@/api/api';
import { apiErrorMessage, getInsufficientStockProducts, type InsufficientStockProductDetail } from '@/api/client';
import type { WoodProductResponse } from '@/api/types';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';

type CartLine = { woodProductId: number; quantity: string };

async function fetchAllCatalog(): Promise<WoodProductResponse[]> {
  const size = 100;
  let page = 0;
  const acc: WoodProductResponse[] = [];
  for (;;) {
    const res = await api.listCustomerCatalogProducts({ page, size });
    acc.push(...res.content);
    if (res.isLast) break;
    page++;
  }
  return acc;
}

const PAYMENT_LABELS: Record<string, string> = {
  CASH: 'Cash',
  MOBILE_MONEY: 'Mobile Money',
  BANK_TRANSFER: 'Bank Transfer',
};

export function CustomerNewOrderPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const customerId = user?.customerProfile?.id;

  const [products, setProducts] = useState<WoodProductResponse[]>([]);
  const [lines, setLines] = useState<CartLine[]>([{ woodProductId: 0, quantity: '1' }]);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'MOBILE_MONEY' | 'BANK_TRANSFER'>('CASH');
  const [expected, setExpected] = useState(() => new Date().toISOString().slice(0, 10));
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [allowPreOrder, setAllowPreOrder] = useState(false);
  const [allowBackOrder, setAllowBackOrder] = useState(false);
  const [preOrderNote, setPreOrderNote] = useState('');
  const [stockModal, setStockModal] = useState<InsufficientStockProductDetail[] | null>(null);
  const stockModalRef = useRef<HTMLDivElement | null>(null);
  const [err, setErr] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const addr = user?.customerProfile?.address?.trim();
    if (addr) setDeliveryAddress(addr);
  }, [user?.customerProfile?.address]);

  useEffect(() => {
    fetchAllCatalog()
      .then(setProducts)
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!stockModal || !stockModalRef.current) return;
    stockModalRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [stockModal]);

  const walletHint = useMemo(() => {
    const b = user?.customerProfile?.creditBalance;
    if (b == null || b === '') return null;
    const n = Number(b);
    if (!Number.isFinite(n) || n <= 0) return null;
    return n;
  }, [user?.customerProfile?.creditBalance]);

  async function submit(
    e: React.FormEvent | null,
    opts?: { allowPreOrder?: boolean; allowBackOrder?: boolean },
  ) {
    if (e) e.preventDefault();
    setErr('');
    setOkMsg('');
    setStockModal(null);
    if (!customerId) {
      setErr(t('customer.newOrderNoProfile'));
      return;
    }
    const orderItems = lines
      .filter((l) => l.woodProductId > 0 && Number(l.quantity) > 0)
      .map((l) => ({ woodProductId: l.woodProductId, quantity: Number(l.quantity) }));
    if (orderItems.length === 0) {
      setErr(t('customer.newOrderLinesError'));
      return;
    }
    const useBack = opts?.allowBackOrder ?? allowBackOrder;
    const usePre = opts?.allowPreOrder ?? allowPreOrder;
    setSubmitting(true);
    try {
      const created = await api.customerCreateOrder({
        customerId,
        paymentMethod,
        expectedDeliveryDate: expected,
        deliveryAddress: deliveryAddress.trim() || undefined,
        notes: notes.trim() || undefined,
        allowBackOrder: useBack || undefined,
        allowPreOrder: usePre && !useBack ? true : undefined,
        preOrderNote:
          (usePre || useBack) && preOrderNote.trim() ? preOrderNote.trim() : undefined,
        orderItems,
      });
      const paid = created.paidAmount != null ? Number(created.paidAmount) : 0;
      const tot = created.totalAmount != null ? Number(created.totalAmount) : 0;
      let msg = t('customer.newOrderSuccess', { ref: created.orderNumber });
      if (paid > 0 && tot > 0 && paid < tot) {
        msg += ' ' + t('customer.newOrderWalletApplied', { amount: paid.toFixed(2) });
      } else if (paid > 0 && paid >= tot) {
        msg += ' ' + t('customer.newOrderFullyPaidWallet');
      }
      if (created.preOrder) msg += ' ' + t('customer.newOrderPreOrderNote');
      if (created.backOrder) msg += ' ' + t('customer.newOrderBackOrderNote');
      const debtCarry = created.debtCarriedOver != null ? Number(created.debtCarriedOver) : 0;
      if (debtCarry > 0) msg += ' ' + t('customer.newOrderDebtCarried', { amount: debtCarry.toFixed(2) });
      setOkMsg(msg);
      setLines([{ woodProductId: 0, quantity: '1' }]);
      setNotes('');
      setPreOrderNote('');
      setAllowPreOrder(false);
      setAllowBackOrder(false);
    } catch (ex) {
      const prods = getInsufficientStockProducts(ex);
      if (prods?.length) {
        setStockModal(prods);
        setErr('');
      } else {
        setErr(apiErrorMessage(ex));
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Backend now always accepts reqPre=true (customer's explicit consent).
  // Show "pre-order" retry whenever there is a stock shortage.
  const modalCanPre = stockModal != null && stockModal.length > 0;
  const modalCanBack = stockModal ? stockModal.every((p) => p.allowBackorder) : false;

  if (!user || user.role !== 'CUSTOMER') {
    return <p className="err">{t('customer.newOrderCustomersOnly')}</p>;
  }

  return (
    <div className="new-order-page">
      {/* ── Hero banner ── */}
      <div className="new-order-hero">
        <div className="new-order-hero__inner">
          <div className="new-order-hero__icon">
            <i className="fa-solid fa-cart-shopping" />
          </div>
          <h1 className="new-order-hero__title">{t('customer.newOrderTitle')}</h1>
          <p className="new-order-hero__subtitle">{t('customer.newOrderSubtitle')}</p>
          <Link to="/app/my-orders" className="new-order-hero__link">
            <i className="fa-solid fa-list-ul" />
            {t('customer.myOrders')}
          </Link>
        </div>
      </div>

      {/* ── Content area ── */}
      <div className="new-order-content">

        {/* Wallet credit banner */}
        {walletHint != null && (
          <div className="new-order-wallet-banner">
            <i className="fa-solid fa-wallet new-order-wallet-banner__icon" />
            <div>
              <p className="new-order-wallet-banner__amount">
                {t('customer.walletAvailable', { amount: walletHint.toFixed(2) })}
              </p>
              <p className="new-order-wallet-banner__hint">{t('customer.walletHint')}</p>
            </div>
          </div>
        )}

        {/* Error */}
        {err && !stockModal && (
          <div className="new-order-alert new-order-alert--error" role="alert">
            <i className="fa-solid fa-circle-exclamation" />
            <span>{err}</span>
          </div>
        )}

        {/* Insufficient stock modal */}
        {stockModal && (
          <div className="new-order-stock-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="stock-modal-title">
            <div className="new-order-stock-modal" ref={stockModalRef}>
              {err && (
                <div className="new-order-alert new-order-alert--error" role="alert" style={{ marginBottom: 12 }}>
                  <i className="fa-solid fa-circle-exclamation" />
                  <span>{err}</span>
                </div>
              )}
              <div className="new-order-stock-modal__header">
                <i className="fa-solid fa-triangle-exclamation" />
                <h3 id="stock-modal-title">{t('customer.insufficientStockTitle')}</h3>
              </div>
              <p className="new-order-stock-modal__body">{t('customer.insufficientStockBody')}</p>
              <ul className="new-order-stock-modal__list">
                {stockModal.map((p) => (
                  <li key={p.woodProductId} className="new-order-stock-modal__item">
                    <b>{p.productName}</b>
                    {(p.allowPreorder || p.allowBackorder) && (
                      <span className="muted">
                        {' '}(
                        {p.allowPreorder ? t('customer.insufficientStockFlagPre') : ''}
                        {p.allowPreorder && p.allowBackorder ? ' · ' : ''}
                        {p.allowBackorder ? t('customer.insufficientStockFlagBack') : ''}
                        )
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <div className="new-order-stock-modal__actions">
                {modalCanPre && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={submitting}
                    onClick={() => {
                      setAllowPreOrder(true);
                      setAllowBackOrder(false);
                      void submit(null, { allowPreOrder: true, allowBackOrder: false });
                    }}
                  >
                    {t('customer.retryAsPreOrder')}
                  </button>
                )}
                {modalCanBack && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={submitting}
                    onClick={() => {
                      setAllowBackOrder(true);
                      setAllowPreOrder(false);
                      void submit(null, { allowPreOrder: false, allowBackOrder: true });
                    }}
                  >
                    {t('customer.retryAsBackOrder')}
                  </button>
                )}
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setStockModal(null)}>
                  {t('customer.closeInsufficientModal')}
                </button>
              </div>
            </div>
          </div>
        )}

        <form className="new-order-form" onSubmit={submit}>
          {loading ? (
            <div className="new-order-loading">
              <i className="fa-solid fa-spinner fa-spin" />
              <span>{t('common.loading')}</span>
            </div>
          ) : (
            <>
              {/* ── Section: Order details ── */}
              <div className="new-order-section">
                <div className="new-order-section__head">
                  <i className="fa-solid fa-receipt new-order-section__icon" />
                  <span>{t('orders.form_payment_method')}</span>
                </div>
                <div className="new-order-section__body">
                  <div className="new-order-payment-grid">
                    {(['CASH', 'MOBILE_MONEY', 'BANK_TRANSFER'] as const).map((m) => (
                      <label
                        key={m}
                        className={`new-order-payment-option${paymentMethod === m ? ' new-order-payment-option--active' : ''}`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={m}
                          checked={paymentMethod === m}
                          onChange={() => setPaymentMethod(m)}
                        />
                        <i className={`fa-solid ${m === 'CASH' ? 'fa-money-bill-wave' : m === 'MOBILE_MONEY' ? 'fa-mobile-screen-button' : 'fa-building-columns'}`} />
                        <span>{PAYMENT_LABELS[m]}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* ── Section: Delivery ── */}
              <div className="new-order-section">
                <div className="new-order-section__head">
                  <i className="fa-solid fa-truck new-order-section__icon" />
                  <span>{t('orders.form_expected_delivery')}</span>
                </div>
                <div className="new-order-section__body">
                  <div className="new-order-two-col">
                    <div className="form-group">
                      <label>{t('orders.form_expected_delivery')}</label>
                      <input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} required />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>{t('orders.form_delivery_address')}</label>
                    <textarea
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      rows={2}
                      placeholder="Enter delivery address…"
                    />
                  </div>
                  <div className="form-group">
                    <label>{t('orders.form_notes')}</label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={2}
                      placeholder="Any special instructions…"
                    />
                  </div>
                </div>
              </div>

              {/* ── Section: Advanced options ── */}
              <div className="new-order-section">
                <div className="new-order-section__head">
                  <i className="fa-solid fa-sliders new-order-section__icon" />
                  <span>Advanced options</span>
                </div>
                <div className="new-order-section__body">
                  <label className="new-order-check-row">
                    <input
                      type="checkbox"
                      checked={allowPreOrder}
                      onChange={(e) => {
                        const c = e.target.checked;
                        setAllowPreOrder(c);
                        if (c) setAllowBackOrder(false);
                      }}
                    />
                    <div>
                      <span className="new-order-check-label">{t('customer.allowPreOrder')}</span>
                      <p className="new-order-check-hint">{t('customer.allowPreOrderHint')}</p>
                    </div>
                  </label>
                  <label className="new-order-check-row">
                    <input
                      type="checkbox"
                      checked={allowBackOrder}
                      onChange={(e) => {
                        const c = e.target.checked;
                        setAllowBackOrder(c);
                        if (c) setAllowPreOrder(false);
                      }}
                    />
                    <div>
                      <span className="new-order-check-label">{t('customer.allowBackOrder')}</span>
                      <p className="new-order-check-hint">{t('customer.allowBackOrderHint')}</p>
                    </div>
                  </label>
                  {(allowPreOrder || allowBackOrder) && (
                    <div className="form-group" style={{ marginTop: 12 }}>
                      <label>{t('customer.preOrderNoteLabel')}</label>
                      <textarea value={preOrderNote} onChange={(e) => setPreOrderNote(e.target.value)} rows={2} />
                    </div>
                  )}
                </div>
              </div>

              {/* ── Section: Product lines ── */}
              <div className="new-order-section">
                <div className="new-order-section__head">
                  <i className="fa-solid fa-boxes-stacked new-order-section__icon" />
                  <span>{t('customer.newOrderLines')}</span>
                </div>
                <div className="new-order-section__body">
                  {lines.map((line, i) => (
                    <div key={i} className="new-order-line-row">
                      <div className="form-group" style={{ flex: 1, minWidth: 0 }}>
                        {i === 0 && <label>{t('orders.form_line_product')}</label>}
                        <select
                          value={line.woodProductId || ''}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setLines((prev) => {
                              const n = [...prev];
                              n[i] = { ...n[i], woodProductId: v };
                              return n;
                            });
                          }}
                        >
                          <option value="0">— Select product —</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group new-order-qty-group">
                        {i === 0 && <label>{t('orders.form_line_qty')}</label>}
                        <input
                          type="number"
                          min={0.01}
                          step={0.01}
                          value={line.quantity}
                          onChange={(e) =>
                            setLines((prev) => {
                              const n = [...prev];
                              n[i] = { ...n[i], quantity: e.target.value };
                              return n;
                            })
                          }
                        />
                      </div>
                      <button
                        type="button"
                        className="new-order-remove-btn"
                        onClick={() => setLines((prev) => prev.filter((_, j) => j !== i))}
                        disabled={lines.length <= 1}
                        title="Remove line"
                        style={{ marginTop: i === 0 ? 22 : 0 }}
                      >
                        <i className="fa-solid fa-xmark" />
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    className="new-order-add-line-btn"
                    onClick={() => setLines((l) => [...l, { woodProductId: 0, quantity: '1' }])}
                  >
                    <i className="fa-solid fa-plus" />
                    {t('orders.form_add_line')}
                  </button>
                </div>
              </div>

              {/* ── Submit ── */}
              <div className="new-order-footer">
                <button type="submit" className="new-order-submit-btn" disabled={submitting}>
                  {submitting ? (
                    <><i className="fa-solid fa-spinner fa-spin" /> Submitting…</>
                  ) : (
                    <><i className="fa-solid fa-paper-plane" /> {t('customer.newOrderSubmit')}</>
                  )}
                </button>
              </div>
            </>
          )}
        </form>
      </div>

      {/* ── Centered success overlay ── */}
      {okMsg && (
        <div className="new-order-success-overlay" role="dialog" aria-modal="true">
          <div className="new-order-success-card">
            <div className="new-order-success-icon">
              <i className="fa-solid fa-circle-check" />
            </div>
            <h2 className="new-order-success-title">Order placed!</h2>
            <p className="new-order-success-msg">{okMsg}</p>
            <div className="new-order-success-actions">
              <Link to="/app/my-orders" className="btn btn-primary">
                <i className="fa-solid fa-list-ul" /> View my orders
              </Link>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setOkMsg('')}
              >
                Place another order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
