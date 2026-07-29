export interface NavLink {
  label: string;
  href: string;
}

export const NAV_LINKS: NavLink[] = [
  { label: "Anonymous", href: "#anonymity" },
  { label: "Matches", href: "#matches" },
  { label: "Verified", href: "#verified" },
  { label: "Private", href: "#privacy" },
];

export const FOOTER_LINKS: NavLink[] = [
  { label: "Anonymous", href: "#anonymity" },
  { label: "Verified", href: "#verified" },
  { label: "Privacy", href: "#privacy" },
  { label: "Contact", href: "#" },
];
