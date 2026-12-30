import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { MobileNav } from "@/components/mobile-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { createClient } from "@/utils/supabase/server";

export async function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  const supabase = createClient(await cookies());
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <div className="flex min-h-screen flex-col pb-16 lg:pb-0">
      <SiteHeader user={user} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 md:py-16">
        <h1 className="text-3xl font-bold tracking-tight text-on-surface md:text-4xl">{title}</h1>
        <p className="mt-4 text-lg leading-8 text-on-surface-variant">{intro}</p>
        <div className="mt-10 space-y-10">{children}</div>
        <p className="mt-12 border-t border-outline-variant/60 pt-6 text-sm text-on-surface-variant">
          Dernière mise à jour : 30 décembre 2026
        </p>
      </main>
      <SiteFooter />
      <MobileNav user={user} />
    </div>
  );
}

export function LegalSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="text-xl font-bold text-on-surface md:text-2xl">{title}</h2>
      <div className="mt-3 space-y-3 leading-7 text-on-surface-variant [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_li]:pl-1 [&_strong]:text-on-surface [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}
