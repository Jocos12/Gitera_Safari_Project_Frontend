import { useI18n } from '@/i18n/I18nContext';

type Props = {
  iconClass?: string;
  titleKey: string;
  hintKey: string;
};

export function CustomerEmptyState({ iconClass = 'fa-inbox', titleKey, hintKey }: Props) {
  const { t } = useI18n();
  return (
    <div className="customer-empty" role="status">
      <div className={`customer-empty__icon fa-solid ${iconClass}`} aria-hidden />
      <p className="customer-empty__title">{t(titleKey)}</p>
      <p className="customer-empty__hint">{t(hintKey)}</p>
    </div>
  );
}
