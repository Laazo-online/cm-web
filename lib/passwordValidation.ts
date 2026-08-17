// Ported verbatim from cm-app's components/PasswordForm.tsx.
export function validatePassword(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Z]/.test(password))
    return "Password must contain at least one uppercase letter.";
  if (!/\d/.test(password)) return "Password must contain at least one number.";
  if (!/[^A-Za-z\d]/.test(password))
    return "Password must contain at least one special character.";
  return null;
}
