"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { AuthPanel } from "@/components/auth-panel";
import { Brand } from "@/components/brand";

const publicLinks = [
  { href: "/", label: "Accueil" },
  { href: "/announcements", label: "Annonces" },
];

const memberLinks = [
  { href: "/my-announcements", label: "Mes annonces" },
  { href: "/my-demands", label: "Mes demandes" },
  { href: "/messages", label: "Messages" },
];

export function SiteHeader({ user }: { user: User | null }) {
  const pathname = usePathname();
  const links = user
    ? [...publicLinks, ...memberLinks]
    : [...publicLinks, { href: "/#aide", label: "Aide et sécurité" }];

  return (
    <header className="sticky top-0 z-50 border-b border-outline-variant/60 bg-surface">
      <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-4 px-4 md:h-[72px] md:px-6 xl:px-8">
        <Brand />

        <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex">
          {links.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-[15px] font-medium transition-colors ${
                  active
                    ? "bg-primary-container text-on-primary-container"
                    : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                }`}
                href={link.href}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {user && (
            <Link
              aria-label="Mon numéro de téléphone"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
              href="/phone?next=/"
              title="Mon numéro de téléphone"
            >
              <span aria-hidden="true" className="material-symbols-outlined">account_circle</span>
            </Link>
          )}
          <AuthPanel initialUser={user} variant="header" />
          <Link
            className="hidden h-10 items-center whitespace-nowrap rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover sm:inline-flex"
            href="/publish"
          >
            Publier une annonce
          </Link>
        </div>
      </div>
    </header>
  );
}
