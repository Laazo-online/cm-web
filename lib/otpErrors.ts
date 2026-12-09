export function rateLimitMessage(error: {
  message?: string;
  status?: number;
}): string {
  const msg = error.message?.toLowerCase() ?? "";
  const isRateLimit =
    error.status === 429 ||
    msg.includes("rate limit") ||
    msg.includes("over_email_send_rate_limit") ||
    msg.includes("too many");
  return isRateLimit
    ? "We're seeing unusual traffic right now. Please try again in a few minutes."
    : (!msg.trim() || /^[\s{}[\]]+$/.test(msg)
      ? "We couldn’t send a code. Check your email address and try again."
      : error.message!);
}

export function verifyOtpErrorMessage(error: {
  message?: string;
  status?: number;
}): string {
  const msg = error.message?.toLowerCase() ?? "";
  const isRateLimit =
    error.status === 429 ||
    msg.includes("rate limit") ||
    msg.includes("too many");
  if (isRateLimit) {
    return "We're seeing unusual traffic right now. Please try again in a few minutes.";
  }
  const isExpiredOrInvalid =
    msg.includes("expired") || msg.includes("invalid") || msg.includes("token");
  if (isExpiredOrInvalid) {
    return "That code is incorrect or has expired. Request a new one and try again.";
  }
  return error.message ?? "Something went wrong. Please try again.";
}
