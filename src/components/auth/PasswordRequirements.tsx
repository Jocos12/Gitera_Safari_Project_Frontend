import { useI18n } from '@/i18n/I18nContext';
import { getPasswordRulesState } from '@/lib/passwordValidation';

type Props = { password: string; idPrefix?: string };

export function PasswordRequirements({ password, idPrefix = 'pw-req' }: Props) {
  const { t } = useI18n();
  const r = getPasswordRulesState(password);
  const rows: { ok: boolean; labelKey: string }[] = [
    { ok: r.lengthRange, labelKey: 'auth.passwordRule.lengthRange' },
    { ok: r.upper, labelKey: 'auth.passwordRule.upper' },
    { ok: r.lower, labelKey: 'auth.passwordRule.lower' },
    { ok: r.digit, labelKey: 'auth.passwordRule.digit' },
    { ok: r.special, labelKey: 'auth.passwordRule.special' },
  ];

  return (
    <ul className="password-requirements" aria-live="polite">
      {rows.map((row, i) => (
        <li key={row.labelKey} className={row.ok ? 'password-requirements__item password-requirements__item--ok' : 'password-requirements__item'}>
          <span className="password-requirements__icon" aria-hidden>
            {row.ok ? '✓' : '○'}
          </span>
          <span id={`${idPrefix}-${i}`}>{t(row.labelKey)}</span>
        </li>
      ))}
    </ul>
  );
}
