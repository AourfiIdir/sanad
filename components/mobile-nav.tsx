"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { UnreadBadge } from "@/components/unread-badge";

type MobileNavProps = {
  user: User | null;
};

const navItems = [
  { href: "/", icon: "home", label: "Accueil" },
  { href: "/announcements", icon: "volunteer_activism", label: "Dons" },
  { href: "/publish", icon: "add_circle", label: "Publier" },
  { href: "/my-announcements", icon: "badge", label: "Annonces" },
  { href: "/my-demands", icon: "shopping_bag", label: "Demandes" },
  { href: "/messages", icon: "chat", label: "Messages" },
] as const;

export function MobileNav({ user }: MobileNavProps) {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-outline-variant/30 bg-surface/95 px-1 py-1 backdrop-blur-md md:hidden">
      {navItems.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`relative flex flex-1 flex-col items-center gap-0.5 py-1.5 text-center transition ${
              active ? "text-primary" : "text-on-surface-variant"
            }`}
          >
            <span className="relative inline-flex">
              <span className="material-symbols-outlined text-[20px]">
                {item.icon}
              </span>
              {user && item.href === "/messages" && <UnreadBadge />}
            </span>
          </Link>
        );
      })}
      <Link
        href={user ? "/phone?next=/" : "/"}
        className={`relative flex flex-1 flex-col items-center gap-0.5 py-1.5 text-center transition ${
          pathname === "/phone" ? "text-primary" : "text-on-surface-variant"
        }`}
      >
        <span className="material-symbols-outlined text-[20px]">
          {user ? "account_circle" : "login"}
        </span>
      </Link>
    </nav>
  );
}
