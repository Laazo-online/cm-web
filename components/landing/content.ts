interface FooterLink {
  label: string;
  href: string;
}

export const FOOTER_LINKS: FooterLink[] = [
  { label: "Anonymous", href: "#anonymity" },
  { label: "Verified", href: "#verified" },
  { label: "Privacy", href: "#privacy" },
  { label: "Privacy policy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Feedback & support", href: "/contact" },
];
