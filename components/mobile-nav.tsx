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
  { href: "/my-announcements", icon: "badge", label: "Mes annonces" },
  { href: "/publish", icon: "add_circle", label: "Publier" },
  { href: "/messages", icon: "chat", label: "Messages" },
] as const;

export function MobileNav({ user }: MobileNavProps) {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-outline-variant/30 bg-surface/95 backdrop-blur-md md:hidden safe-area-bottom">
      <nav className="flex items-center justify-around px-1 py-1">
        {navItems.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-center transition ${
                active ? "text-primary" : "text-on-surface-variant"
              }`}
            >
              <span className="relative inline-flex">
                <span className={`material-symbols-outlined text-[22px] ${active ? "fill-primary/15" : ""}`}>
                  {item.icon}
                </span>
                {user && item.href === "/messages" && <UnreadBadge />}
              </span>
              <span className={`text-[10px] leading-tight ${active ? "font-semibold" : "font-medium"}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
        <Link
          href={user ? "/phone?next=/" : "/"}
          className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-center transition ${
            pathname === "/phone" ? "text-primary" : "text-on-surface-variant"
          }`}
        >
          <span className="material-symbols-outlined text-[22px]">
            {user ? "account_circle" : "login"}
          </span>
          <span className={`text-[10px] leading-tight ${pathname === "/phone" ? "font-semibold" : "font-medium"}`}>
            {user ? "Profil" : "Connexion"}
          </span>
        </Link>
      </nav>
    </div>
  );
}
