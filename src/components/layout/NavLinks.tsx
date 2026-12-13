"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Dimension View" },
  { href: "/reviews", label: "Table View" },
  { href: "/causal", label: "Causal Graph" },
  { href: "/counterfactual", label: "Rating-Shift Illustration" },
  { href: "/methodology", label: "Methodology" },
];

export default function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className="nav" aria-label="Main navigation">
      {links.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`nav-link ${active ? "active" : ""}`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
