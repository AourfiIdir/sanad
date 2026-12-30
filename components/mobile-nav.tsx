"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { UnreadBadge } from "@/components/unread-badge";

type MobileNavProps = {
  user: User | null;
};

const navItems = [
  { href: "/", icon: "home", label: "Accueil", member: false },
  { href: "/announcements", icon: "search", label: "Annonces", member: false },
  { href: "/publish", icon: "add_circle", label: "Publier", member: false },
  { href: "/my-announcements", icon: "campaign", label: "Miennes", member: true },
  { href: "/my-demands", icon: "volunteer_activism", label: "Demandes", member: true },
  { href: "/messages", icon: "chat", label: "Messages", member: false },
] as const;

export function MobileNav({ user }: MobileNavProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigation mobile"
      className="safe-area-bottom fixed inset-x-0 bottom-0 z-50 flex border-t border-outline-variant/60 bg-surface px-1 pt-1 lg:hidden"
    >
      {navItems
        .filter((item) => user || !item.member)
        .map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] transition-colors ${
                active ? "font-bold text-primary" : "font-medium text-on-surface-variant"
              }`}
              href={item.href}
            >
              <span className="relative inline-flex">
                <span aria-hidden="true" className="material-symbols-outlined text-[24px]">{item.icon}</span>
                {user && item.href === "/messages" && <UnreadBadge />}
              </span>
              {item.label}
            </Link>
          );
        })}
    </nav>
  );
}
