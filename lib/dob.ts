// Age math ported from cm-app's lib/dob.ts. getMinDobIso/getMaxDobIso are
// web-specific: cm-app returns a Date for its native picker's minimumDate;
// a native <input type="date"> instead needs "YYYY-MM-DD" strings for its
// min/max attributes.
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DOB_AGE = 35;

export function isValidDobString(value: string): boolean {
  return DATE_PATTERN.test(value);
}

export function calculateAgeFromDob(dob: string): number {
  const [year, month, day] = dob.split("-").map(Number);
  const birthDate = new Date(year, month - 1, day);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const hasHadBirthdayThisYear =
    today.getMonth() > birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() &&
      today.getDate() >= birthDate.getDate());
  if (!hasHadBirthdayThisYear) age -= 1;
  return age;
}

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Oldest selectable birth date — recomputed from today on every call, same
// rolling-forward behavior as cm-app's getMinimumDob.
export function getMinDobIso(): string {
  const today = new Date();
  return toIsoDate(
    new Date(
      today.getFullYear() - MAX_DOB_AGE,
      today.getMonth(),
      today.getDate(),
    ),
  );
}

// Newest selectable birth date — today, so a future date of birth can't be picked.
export function getMaxDobIso(): string {
  return toIsoDate(new Date());
}
