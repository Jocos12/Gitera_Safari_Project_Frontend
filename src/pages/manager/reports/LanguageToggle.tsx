import type { ReportLang } from './useReportTranslations';

export function LanguageToggle({
  lang,
  onChange,
}: {
  lang: ReportLang;
  onChange: (l: ReportLang) => void;
}) {
  return (
    <div className="reports-lang">
      <button className={`btn btn-sm ${lang === 'fr' ? 'btn-primary' : ''}`} onClick={() => onChange('fr')} type="button">
        FR
      </button>
      <button className={`btn btn-sm ${lang === 'en' ? 'btn-primary' : ''}`} onClick={() => onChange('en')} type="button">
        EN
      </button>
    </div>
  );
}

