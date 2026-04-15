/** Align checks with backend {@code PasswordPolicy} (Unicode-aware where possible). */

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;

export type PasswordRulesState = {
  lengthRange: boolean;
  upper: boolean;
  lower: boolean;
  digit: boolean;
  special: boolean;
};

function hasUpper(pw: string): boolean {
  return /\p{Lu}/u.test(pw);
}

function hasLower(pw: string): boolean {
  return /\p{Ll}/u.test(pw);
}

function hasDigit(pw: string): boolean {
  return /\p{N}/u.test(pw);
}

/** Not a Unicode letter nor a Unicode numeric character (matches Java !isLetterOrDigit). */
function hasSpecial(pw: string): boolean {
  return [...pw].some((ch) => !/^\p{L}$/u.test(ch) && !/^\p{N}$/u.test(ch));
}

export function getPasswordRulesState(pw: string): PasswordRulesState {
  const len = pw.length;
  return {
    lengthRange: len >= PASSWORD_MIN && len <= PASSWORD_MAX,
    upper: hasUpper(pw),
    lower: hasLower(pw),
    digit: hasDigit(pw),
    special: hasSpecial(pw),
  };
}

export function isPasswordStrong(pw: string): boolean {
  const r = getPasswordRulesState(pw);
  return r.lengthRange && r.upper && r.lower && r.digit && r.special;
}
