export type PillButtonVariant = "sand" | "fern";
export type PillButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<PillButtonVariant, string> = {
  sand: "bg-(--sand-500) text-(--accent-text) hover:bg-(--sand-400)",
  fern: "bg-(--fern-800) text-(--sand-300) hover:bg-(--fern-900)",
};

const SIZE_CLASSES: Record<PillButtonSize, string> = {
  sm: "h-[46px] gap-2 px-6 text-[15px]",
  md: "h-[58px] gap-3 px-[34px] text-[17px]",
  lg: "h-[60px] gap-3 px-10 text-[18px]",
};

/** Shared class list for the pill-shaped CTA — used by both the `<Link>` button and the flyout trigger `<button>`. */
export function pillButtonClassName(
  variant: PillButtonVariant,
  size: PillButtonSize,
  className = "",
) {
  return `inline-flex cursor-pointer items-center justify-center rounded-full font-semibold transition-[transform,background-color] duration-[120ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`;
}
