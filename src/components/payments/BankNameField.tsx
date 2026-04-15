import { useEffect, useState } from 'react';
import { BANK_NAME_OTHER_VALUE, PRESET_BANK_NAMES, isPresetBankName } from '@/constants/bankOptions';
import { useI18n } from '@/i18n/I18nContext';

type Props = {
  value: string;
  onChange: (v: string) => void;
  label: React.ReactNode;
  required?: boolean;
  error?: string;
  disabled?: boolean;
  /** Increment when the parent form is reset so "Other" UI state clears correctly. */
  resetKey?: number;
  onClearError?: () => void;
};

export function BankNameField({
  value,
  onChange,
  label,
  required,
  error,
  disabled,
  resetKey = 0,
  onClearError,
}: Props) {
  const { t } = useI18n();
  const [showOtherInput, setShowOtherInput] = useState(() => value !== '' && !isPresetBankName(value));

  useEffect(() => {
    setShowOtherInput(false);
  }, [resetKey]);

  useEffect(() => {
    if (value && !isPresetBankName(value)) {
      setShowOtherInput(true);
    } else if (value && isPresetBankName(value)) {
      setShowOtherInput(false);
    }
  }, [value]);

  const selectValue = showOtherInput ? BANK_NAME_OTHER_VALUE : isPresetBankName(value) ? value : '';
  const otherInputValue = showOtherInput ? value : '';

  function handleSelectChange(e: React.ChangeEvent<HTMLSelectElement>) {
    onClearError?.();
    const v = e.target.value;
    if (v === '') {
      setShowOtherInput(false);
      onChange('');
      return;
    }
    if (v === BANK_NAME_OTHER_VALUE) {
      setShowOtherInput(true);
      onChange('');
      return;
    }
    setShowOtherInput(false);
    onChange(v);
  }

  function handleOtherInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    onClearError?.();
    onChange(e.target.value);
  }

  return (
    <div className="form-group">
      <label>{label}</label>
      <select value={selectValue} onChange={handleSelectChange} required={required && !showOtherInput} disabled={disabled}>
        <option value="">{t('payments.bankNameSelectPlaceholder')}</option>
        {PRESET_BANK_NAMES.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
        <option value={BANK_NAME_OTHER_VALUE}>{t('payments.bankNameOther')}</option>
      </select>
      {showOtherInput && (
        <input
          type="text"
          value={otherInputValue}
          onChange={handleOtherInputChange}
          placeholder={t('payments.bankNameOtherPlaceholder')}
          disabled={disabled}
          required={required}
          style={{ marginTop: 10 }}
        />
      )}
      {error && (
        <p className="err" style={{ marginTop: 6 }}>
          {error}
        </p>
      )}
    </div>
  );
}
