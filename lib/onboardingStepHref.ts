export function onboardingStepHref(path: string) {
  return path.startsWith("/onboarding/") && new URLSearchParams(window.location.search).get("fromYou") === "1"
    ? path + "?fromYou=1"
    : path;
}
