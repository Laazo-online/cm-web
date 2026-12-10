export const accountCheckError = "We couldn’t check your account. Please try again.";

export function readSignupAccount(data: unknown) {
  if (data && typeof data === "object" &&
      "exists" in data && typeof data.exists === "boolean" &&
      "blocked" in data && typeof data.blocked === "boolean") {
    return { exists: data.exists, blocked: data.blocked, error: null };
  }
  return { exists: false, blocked: false, error: accountCheckError };
}
