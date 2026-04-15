/** Sentinel value for the bank name &lt;select&gt; (never sent to the API). */
export const BANK_NAME_OTHER_VALUE = '__OTHER__';

/** Preset institutions shown in payment forms (Rwanda / regional). */
export const PRESET_BANK_NAMES: readonly string[] = [
  'Bank of Kigali',
  'Equity Bank',
  'Ecobank',
  'Western Union',
  'MoneyGram',
  'I&M Bank Rwanda',
  'GTBank Rwanda',
  'Cogebanque',
  'Urwego Bank',
  'Access Bank Rwanda',
  'NCBA Bank Rwanda',
  'KCB Bank Rwanda',
  'AB Bank Rwanda',
  'Bank of Africa Rwanda',
] as const;

export function isPresetBankName(name: string): boolean {
  return PRESET_BANK_NAMES.includes(name);
}
