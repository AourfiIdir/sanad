import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { AuthPanel } from "@/components/auth-panel";
import { MobileNav } from "@/components/mobile-nav";
import { PublishAnnouncementForm } from "@/components/publish-announcement-form";
import { createClient } from "@/utils/supabase/server";

type PublishIntent = "offer" | "need";

type PublishPageSearchParams = {
  intent?: string | string[];
};

function normalizeSearchParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function toIntent(value: string | undefined): PublishIntent {
  return value === "need" ? "need" : "offer";
}

async function PublishPageContent({ initialIntent }: { initialIntent: PublishIntent }) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="bg-surface text-on-surface selection:bg-secondary-container pb-20 md:pb-0">
      <header className="sticky top-0 z-50 bg-surface shadow-sm">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 md:h-20 md:px-6 xl:px-8">
          <Link className="text-xl font-bold text-primary md:text-[32px]" href="/">
            L&apos;Escale Médicale
          </Link>

          <nav className="hidden items-center gap-8 md:flex">
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-secondary" href="/">
              Accueil
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-secondary" href="/announcements">
              Dons
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-secondary" href="/my-announcements">
              Mes annonces
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-secondary" href="/messages">
              Messages
            </Link>
            <Link className="border-b-2 border-secondary pb-1 text-sm font-semibold text-secondary" href="/publish">
              Publier
            </Link>
          </nav>

          <div className="flex items-center gap-2 md:gap-4">
            <AuthPanel initialUser={user} variant="header" />
            <Link className="hidden rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary transition hover:shadow-lg active:scale-95 md:inline-flex" href="/announcements">
              Profil
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-10 md:px-6 md:py-14 xl:px-8">
        <div className="mx-auto mb-10 max-w-[720px] text-center">
          <h1 className="mb-4 text-3xl font-semibold text-primary md:text-[32px] md:leading-10">Contribuez à la chaîne de solidarité</h1>
          <p className="text-base leading-7 text-on-surface-variant md:text-lg">
            Que vous ayez un surplus de compléments alimentaires Fortimel à offrir ou que vous soyez dans le besoin, votre annonce aide à stabiliser la santé d&apos;un patient en Algérie.
          </p>
        </div>

        <div className="mx-auto grid max-w-[840px] gap-8">
          <PublishAnnouncementForm initialIntent={initialIntent} initialUser={user} />

          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-center">
            <div className="h-[300px] overflow-hidden rounded-xl shadow-lg">
              <Image
                alt="Solidarity in medical care"
                className="h-full w-full object-cover"
                data-alt="A warm and compassionate scene showing two people's hands joined together in a gesture of support and mutual aid, set in a bright, airy room with soft morning sunlight streaming through a window. The aesthetic is clean and modern light-mode, with a focus on clinical excellence and humanist warmth. The color palette features soft teals and deep marine blues, evoking a sense of calm and professional trust."
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuBLeHL_N9jIUCyPBB3YdfFN7IfpIkqxqdzaqJYdCCizxEMJ6-nV_FMujAgh7UyI1ohmfMW8QJECfAwyrV0tuJn9-wmGwfUaOyK5KBdUas4RYCjBsg1s6e6XtmV63fPuyxYGT8rFi4CfyOYdP8KaODQJg5CXgdrHQGyahlJ2mCLl_60tX1Gp_5nEEmeLKlbwXu6qZIQ0zLlTJ8DCFng0Tmt6olJnOM04AlJ06yZLjl9-2rlngF78IEEu9Hs8QEyWWIYIod48I60NmNs"
                width={1200}
                height={900}
              />
            </div>

            <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low p-6 shadow-sm">
              <h3 className="mb-4 text-[24px] font-semibold text-primary">Pourquoi publier ici ?</h3>
              <ul className="space-y-4 text-sm md:text-base">
                <li className="flex gap-3">
                  <span className="material-symbols-outlined text-secondary">check_circle</span>
                  <span className="text-on-surface-variant">Lutte contre le gaspillage médical</span>
                </li>
                <li className="flex gap-3">
                  <span className="material-symbols-outlined text-secondary">check_circle</span>
                  <span className="text-on-surface-variant">Aide directe aux patients atteints de cancer</span>
                </li>
                <li className="flex gap-3">
                  <span className="material-symbols-outlined text-secondary">check_circle</span>
                  <span className="text-on-surface-variant">Transparence et traçabilité locale</span>
                </li>
              </ul>
            </div>
          </section>
        </div>
      <MobileNav user={user} />
    </main>

      <footer className="border-t border-outline-variant bg-surface-container-highest">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-4 px-4 py-6 text-center md:flex-row md:px-6 xl:px-8">
          <div>
            <p className="text-lg font-bold text-primary">L&apos;Escale Médicale</p>
            <p className="mt-1 text-xs text-on-surface-variant">© 2024 L&apos;Escale Médicale. Solidarité Fortimel Algérie.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-sm text-on-surface-variant">
            <Link className="transition-colors hover:text-secondary" href="/">
              À propos
            </Link>
            <Link className="transition-colors hover:text-secondary" href="#">
              Contact
            </Link>
            <Link className="transition-colors hover:text-secondary" href="#">
              Mentions légales
            </Link>
            <Link className="transition-colors hover:text-secondary" href="#">
              Aide
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

export default async function PublishPage(props: { searchParams?: PublishPageSearchParams | Promise<PublishPageSearchParams> }) {
  const searchParams = props.searchParams ? await props.searchParams : {};

  return <PublishPageContent initialIntent={toIntent(normalizeSearchParam(searchParams.intent))} />;
}