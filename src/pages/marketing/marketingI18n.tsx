export type MarketingLang = 'en' | 'fr';

export function Mt({ lang, en, fr }: { lang: MarketingLang; en: string; fr: string }) {
  return <>{lang === 'en' ? en : fr}</>;
}
