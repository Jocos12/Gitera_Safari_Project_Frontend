import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import * as api from '@/api/api';
import { useI18n } from '@/i18n/I18nContext';
import '@/styles/reports.css';

const categories = [
  'sales-orders',
  'invoices',
  'payments',
  'customer-debts',
  'suppliers',
  'products',
  'stock-movements',
  'stock-batches',
  'deliveries',
  'user-activity',
  'user-activity-by-role',
  'price-changes',
  'financial-summary',
];

export function ReportsPage() {
  const { locale } = useI18n();
  const lang: 'fr' | 'en' = locale === 'fr' ? 'fr' : 'en';
  const [kpis, setKpis] = useState<Record<string, unknown>>({});
  const [monthly, setMonthly] = useState<Record<string, unknown>[]>([]);
  const [payMethods, setPayMethods] = useState<Record<string, unknown>[]>([]);
  const [invStatus, setInvStatus] = useState<Record<string, unknown>[]>([]);
  const [species, setSpecies] = useState<Record<string, unknown>[]>([]);
  const [weekly, setWeekly] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);

  function saveBlob(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.reportDashboardKpis(new Date().getMonth() + 1, new Date().getFullYear()),
      api.reportFinancialMonthly(new Date().getFullYear()),
      api.reportPaymentsByMethod(),
      api.reportInvoicesByStatus(),
      api.reportTopSpecies(5),
      api.reportDeliveriesWeeklyTrend(),
    ])
      .then(([a, b, c, d, e, f]) => {
        setKpis(a);
        setMonthly(b);
        setPayMethods(c);
        setInvStatus(d);
        setSpecies(e);
        setWeekly(f);
      })
      .finally(() => setLoading(false));
  }, []);

  const labels = useMemo(
    () =>
      lang === 'fr'
        ? {
            title: 'Reports - TimberTrace IT',
            subtitle: 'PDF · Excel · Filtres par periode · Langue FR/EN',
            revenue: "Chiffre d'affaires",
            paid: 'Paiements recus',
            debt: 'Dettes en cours',
            orders: 'Nb commandes',
            exportPdf: 'Exporter PDF',
            exportExcel: 'Exporter Excel',
            detailedReport: 'Rapport detaille',
            monthlyRevenue: 'Revenus mensuels',
            paymentsMethods: 'Methodes de paiement',
            invoiceStatus: 'Statut factures',
            topSpecies: 'Top especes',
            weeklyDeliveries: 'Livraisons hebdomadaires',
            invoiced: 'Facture',
            paidSeries: 'Paye',
            loading: 'Chargement des rapports...',
          }
        : {
            title: 'Reports - TimberTrace IT',
            subtitle: 'PDF · Excel · Period filters · Language FR/EN',
            revenue: 'Revenue',
            paid: 'Payments',
            debt: 'Outstanding debt',
            orders: 'Orders',
            exportPdf: 'Export PDF',
            exportExcel: 'Export Excel',
            detailedReport: 'Detailed report',
            monthlyRevenue: 'Monthly revenue',
            paymentsMethods: 'Payment methods',
            invoiceStatus: 'Invoice status',
            topSpecies: 'Top species',
            weeklyDeliveries: 'Weekly deliveries',
            invoiced: 'Invoiced',
            paidSeries: 'Paid',
            loading: 'Loading reports...',
          },
    [lang],
  );

  const kpiCards = [
    { label: labels.revenue, value: String(kpis.totalRevenue ?? '0'), color: '#1a6b3f', change: String(kpis.revenueChange ?? 0) + '%' },
    { label: labels.paid, value: String(kpis.totalPaid ?? '0'), color: '#1a5fa6', change: String(kpis.paidChange ?? 0) + '%' },
    { label: labels.debt, value: String(kpis.totalDebt ?? '0'), color: '#b45309', change: String(kpis.debtChange ?? 0) + '%' },
    { label: labels.orders, value: String(kpis.totalOrders ?? '0'), color: '#7c3aed', change: String(kpis.ordersChange ?? 0) + '%' },
  ];

  return (
    <>
      <div className="page-header suppliers-page-header reports-topbar">
        <div className="page-title">
          <h1>{labels.title}</h1>
          <p>{labels.subtitle}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="btn btn-sm"
            disabled={loading}
            onClick={async () => saveBlob(await api.exportSystemReportPdf(lang), 'system-full-report.pdf')}
          >
            {labels.exportPdf}
          </button>
          <button
            className="btn btn-sm"
            disabled={loading}
            onClick={async () => saveBlob(await api.exportSystemReportExcel(lang), 'system-full-report.xlsx')}
          >
            {labels.exportExcel}
          </button>
        </div>
      </div>

      <div className="reports-kpi-grid">
        {kpiCards.map((k) => (
          <div className="card reports-kpi-card" key={k.label}>
            <div className="reports-kpi-bar" style={{ background: k.color }} />
            <div>
              <p className="muted">{k.label}</p>
              <h3>{k.value}</h3>
              <small style={{ color: '#166534' }}>{k.change}</small>
            </div>
          </div>
        ))}
      </div>

      <div className="card reports-nav-grid">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 12 }}>
          {categories.map((c) => (
            <Link key={c} to={`/app/reports/${c}`} className="reports-nav-card">
              <div className="reports-emoji">📊</div>
              <div>
                <div style={{ textTransform: 'capitalize', fontWeight: 600 }}>{c.replace(/-/g, ' ')}</div>
                <small className="muted">{labels.detailedReport}</small>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className="reports-charts-grid">
        <div className="card reports-chart-big">
          <h3>{labels.monthlyRevenue}</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="invoiced" fill="#1a6b3f" name={labels.invoiced} />
              <Bar dataKey="paid" fill="#6abf8a" name={labels.paidSeries} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>{labels.paymentsMethods}</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={payMethods} dataKey="total" nameKey="method" outerRadius={90}>
                {payMethods.map((_, i) => (
                  <Cell key={i} fill={['#1a6b3f', '#1a5fa6', '#c17f1a', '#8b5cf6'][i % 4]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>{labels.invoiceStatus}</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={invStatus} dataKey="count" nameKey="status" outerRadius={85}>
                {invStatus.map((_, i) => (
                  <Cell key={i} fill={['#16a34a', '#f59e0b', '#dc2626', '#9ca3af'][i % 4]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>{labels.topSpecies}</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={species} layout="vertical">
              <XAxis type="number" />
              <YAxis dataKey="species" type="category" width={90} />
              <Tooltip />
              <Bar dataKey="volume" fill="#1a6b3f" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card" style={{ gridColumn: '1 / -1' }}>
          <h3>{labels.weeklyDeliveries}</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={weekly}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="week" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="completed" stroke="#16a34a" strokeWidth={2} />
              <Line type="monotone" dataKey="inProgress" stroke="#f59e0b" strokeDasharray="5 5" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      {loading && <p className="muted">{labels.loading}</p>}
    </>
  );
}
