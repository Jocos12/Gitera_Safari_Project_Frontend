import { useState } from 'react';
import * as api from '@/api/api';
import type { ExecutiveSummaryResponse } from '@/api/types';
import { apiErrorMessage } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { AiResponseRenderer } from '@/components/ai/AiResponseRenderer';
import '@/styles/suppliers.css';
import '@/styles/ai-assistant.css';

type AnalysisMode =
  | 'OVERVIEW'
  | 'FINANCIAL'
  | 'INVENTORY'
  | 'SUPPLIER'
  | 'ORDER'
  | 'EXECUTIVE_SUMMARY'
  | 'ASK_QUESTION';

export function AiAssistantPage() {
  const { t } = useI18n();
  const [analysisType, setAnalysisType] = useState<AnalysisMode>('OVERVIEW');
  const [question, setQuestion] = useState('');
  const [responseText, setResponseText] = useState('');
  /** Set when running analyze (OVERVIEW…); used to resolve CUSTOMER_/SUPPLIER_/ORDER_ codes locally. */
  const [aiSessionId, setAiSessionId] = useState<string | null>(null);
  const [executive, setExecutive] = useState<ExecutiveSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const isAskMode = analysisType === 'ASK_QUESTION';
  const isExecutive = analysisType === 'EXECUTIVE_SUMMARY';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setLoading(true);
    setResponseText('');
    setAiSessionId(null);
    setExecutive(null);
    try {
      if (isExecutive) {
        const ex = await api.getExecutiveSummary();
        setExecutive(ex);
        return;
      }
      if (isAskMode) {
        const q = question.trim();
        if (!q) {
          setErr(t('aiAssistant.askRequired'));
          return;
        }
        const ans = await api.askAi(q);
        setResponseText(ans);
        setAiSessionId(null);
        return;
      }
      const q = question.trim();
      const res = await api.analyzeAiByType(analysisType, q || undefined);
      setResponseText(res.response);
      setAiSessionId(res.sessionId ?? null);
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="suppliers-page">
      <div className="page-header suppliers-page-header">
        <div className="page-title">
          <h1>{t('aiAssistant.title')}</h1>
          <p>{t('aiAssistant.subtitle')}</p>
        </div>
      </div>

      <div className="ai-panel-header-sub" style={{ marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <span className="muted">{t('aiAssistant.poweredBy')}</span>
        <span className="privacy-badge" title={t('aiAssistant.privacyTooltip')}>
          {t('aiAssistant.privacyBadge')}
        </span>
      </div>

      <div className="card" style={{ maxWidth: 900 }}>
        <form onSubmit={submit} className="form-grid">
          <div className="form-group">
            <label>{t('aiAssistant.analysisType')}</label>
            <select
              value={analysisType}
              onChange={(e) => setAnalysisType(e.target.value as AnalysisMode)}
            >
              <option value="OVERVIEW">{t('aiAssistant.typeOverview')}</option>
              <option value="FINANCIAL">{t('aiAssistant.typeFinancial')}</option>
              <option value="INVENTORY">{t('aiAssistant.typeInventory')}</option>
              <option value="SUPPLIER">{t('aiAssistant.typeSupplier')}</option>
              <option value="ORDER">{t('aiAssistant.typeOrder')}</option>
              <option value="EXECUTIVE_SUMMARY">{t('aiAssistant.typeExecutive')}</option>
              <option value="ASK_QUESTION">{t('aiAssistant.typeAsk')}</option>
            </select>
          </div>

          {!isExecutive && (
            <div className="form-group">
              <label>{isAskMode ? t('aiAssistant.askLabel') : t('aiAssistant.question')}</label>
              <textarea
                rows={isAskMode ? 6 : 4}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={isAskMode ? t('aiAssistant.askPlaceholder') : t('aiAssistant.questionPlaceholder')}
              />
            </div>
          )}

          {isExecutive && (
            <p className="muted" style={{ margin: 0 }}>
              {t('aiAssistant.executiveHint')}
            </p>
          )}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? (
              <span className="ai-loading-inline">
                <span className="ai-spinner" aria-hidden />
                {t('common.loading')}
              </span>
            ) : isAskMode ? (
              t('aiAssistant.askButton')
            ) : isExecutive ? (
              t('aiAssistant.runExecutive')
            ) : (
              t('aiAssistant.run')
            )}
          </button>
        </form>
      </div>

      {err && (
        <p className="err" style={{ marginTop: 16 }}>
          {err}
        </p>
      )}

      {executive && (
        <div className="card ai-exec-summary" style={{ marginTop: 16, maxWidth: 900 }}>
          <h3 style={{ marginTop: 0 }}>{t('aiAssistant.executiveTitle')}</h3>
          <div className="ai-exec-grid">
            <div>
              <strong>{t('aiAssistant.healthScore')}</strong> {executive.health_score}
            </div>
            <div>
              <strong>{t('aiAssistant.financialStatus')}</strong>{' '}
              <span className={`ai-status ai-status-${executive.financial_status.toLowerCase()}`}>
                {executive.financial_status}
              </span>
            </div>
            <div>
              <strong>{t('aiAssistant.revenueMonth')}</strong> {String(executive.revenue_this_month)} RWF
            </div>
            <div>
              <strong>{t('aiAssistant.profitMargin')}</strong> {executive.profit_margin}
            </div>
            <div>
              <strong>{t('aiAssistant.stockHealth')}</strong> {executive.stock_health}
            </div>
          </div>
          <h4>{t('aiAssistant.alerts')}</h4>
          <ul className="ai-alert-list">
            {executive.top_3_alerts.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
          <h4>{t('aiAssistant.opportunities')}</h4>
          <ul className="ai-rec-list">
            {executive.top_3_opportunities.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
          <p className="ai-recommendation">
            <strong>{t('aiAssistant.todayAction')}</strong> {executive.ai_recommendation}
          </p>
        </div>
      )}

      {responseText && (
        <div className="card ai-result-card" style={{ marginTop: 16, maxWidth: 900 }}>
          <h3 style={{ marginTop: 0 }}>{t('aiAssistant.result')}</h3>
          <AiResponseRenderer text={responseText} sessionId={aiSessionId} />
          <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>
            {t('aiAssistant.anonymizedNote')}
          </p>
        </div>
      )}
    </div>
  );
}
