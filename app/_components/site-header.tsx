"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "../_lib/cart";

const links = [
  { href: "/shop", label: "Shop" },
  { href: "/cart", label: "Cart" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const count = useCart((state) =>
    state.lines.reduce((total, line) => total + line.quantity, 0),
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur-sm">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
        <Link href="/" className="display text-xl text-ink">
          Vesper
        </Link>
        <nav className="flex items-center gap-7 text-sm">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`transition-colors hover:text-ink ${
                pathname === link.href ? "text-ink" : "text-ink-soft"
              }`}
            >
              {link.label}
              {link.href === "/cart" && count > 0 ? (
                <span className="numeric ml-1.5 text-ink">({count})</span>
              ) : null}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
