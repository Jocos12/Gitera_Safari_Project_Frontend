import { useMemo } from 'react';

export type ReportLang = 'fr' | 'en';

const dict = {
  en: {
    title: 'Reports',
    reportOf: 'Report',
    back: 'Back',
    generate: 'Generate report',
    refresh: 'Refresh',
    exportPdf: 'Export PDF',
    exportExcel: 'Export Excel',
    print: 'Print',
    loading: 'Loading...',
    noData: 'No data',
    from: 'From',
    to: 'To',
    groupBy: 'Group by',
    day: 'Day',
    week: 'Week',
    month: 'Month',
    year: 'Year',
    dashboard: 'Reporting Dashboard',
  },
  fr: {
    title: 'Rapports',
    reportOf: 'Rapport',
    back: 'Retour',
    generate: 'Generer le rapport',
    refresh: 'Actualiser',
    exportPdf: 'Exporter PDF',
    exportExcel: 'Exporter Excel',
    print: 'Imprimer',
    loading: 'Chargement...',
    noData: 'Aucune donnee',
    from: 'Du',
    to: 'Au',
    groupBy: 'Grouper par',
    day: 'Jour',
    week: 'Semaine',
    month: 'Mois',
    year: 'Annee',
    dashboard: 'Tableau des rapports',
  },
} as const;

export function useReportTranslations(lang: ReportLang) {
  return useMemo(() => dict[lang], [lang]);
}

