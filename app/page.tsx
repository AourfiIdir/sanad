
import Image from "next/image";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { AuthPanel } from "@/components/auth-panel";
import { LandingAnnouncementSearch } from "@/components/landing-announcement-search";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";

const features = [
  { icon: "healing", label: "Nutrition Vitale" },
  { icon: "groups", label: "Entraide Citoyenne" },
  { icon: "favorite", label: "100% Gratuit" },
] as const;

type AnnouncementPreview = {
  id: string;
  type: "offer" | "need";
  quantity: number | string | null;
  wilaya: string | null;
  daira: string | null;
  travel_date: string | null;
  message: string | null;
  created_at: string;
  product: {
    id: string;
    name: string;
    photo_path: string | null;
    category: string | null;
  } | null;
  user: {
    id: string;
    name: string;
    city: string | null;
  } | null;
};

function formatTravelDate(value: string | null) {
  if (!value) {
    return "Date à confirmer";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
  }).format(date);
}

function getAnnouncementBadge(announcement: AnnouncementPreview) {
  if (announcement.type === "need") {
    return {
      label: "DEMANDE",
      className: "bg-error-container text-on-error-container",
      icon: "medical_services",
    };
  }

  return {
    label: "OFFRE",
    className: "bg-secondary-container text-on-secondary-container",
    icon: announcement.product?.category === "medicine" ? "medication_liquid" : "local_shipping",
  };
}

function AnnouncementSkeleton() {
  return (
    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <article key={index} className="overflow-hidden rounded-[1rem] border border-outline-variant/30 bg-surface-container-lowest shadow-[0_1px_0_rgba(15,82,186,0.03)]">
          <div className="flex items-start justify-between border-b border-outline-variant/20 bg-surface-container-low/50 p-5">
            <div className="space-y-3">
              <div className="h-5 w-24 animate-pulse rounded-full bg-surface-container-high" />
              <div className="h-5 w-44 animate-pulse rounded bg-surface-container-high" />
            </div>
            <div className="h-6 w-6 animate-pulse rounded-full bg-surface-container-high" />
          </div>

          <div className="space-y-4 p-5">
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-center gap-1">
                <div className="h-2 w-2 rounded-full bg-surface-container-high" />
                <div className="h-4 border-l border-dashed border-surface-container-high" />
                <div className="h-2 w-2 rounded-full border-2 border-surface-container-high" />
              </div>
              <div className="flex flex-1 flex-col gap-2 text-sm">
                <div className="h-4 w-32 animate-pulse rounded bg-surface-container-high" />
                <div className="h-4 w-24 animate-pulse rounded bg-surface-container-high" />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-outline-variant/10 pt-4">
              <div className="h-4 w-28 animate-pulse rounded bg-surface-container-high" />
              <div className="text-right space-y-2">
                <div className="h-3 w-16 animate-pulse rounded bg-surface-container-high" />
                <div className="h-4 w-20 animate-pulse rounded bg-surface-container-high" />
              </div>
            </div>
          </div>

          <div className="p-5 pt-0">
            <div className="h-12 w-full animate-pulse rounded-lg bg-surface-container-high" />
          </div>
        </article>
      ))}
    </div>
  );
}

function AnnouncementEmptyState() {
  return (
    <div className="rounded-[1.5rem] border border-dashed border-outline-variant/40 bg-surface-container-lowest px-6 py-12 text-center">
      <p className="text-lg font-semibold text-primary">Aucune annonce pour le moment</p>
      <p className="mx-auto mt-2 max-w-2xl text-base text-on-surface-variant">
        Les premières annonces apparaîtront ici dès qu&apos;elles seront publiées. Le lien ci-dessous vous mènera vers la liste complète quand elle sera prête.
      </p>
    </div>
  );
}

async function AnnouncementsPreviewSection() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { data, error } = await supabase
    .from('announcements')
    .select(`
      *,
      product:products(id, name, photo_path, category),
      user:users(id, name, city)
    `)
    .order('created_at', { ascending: false })
    .limit(6);

  if (error) {
    console.error("Failed to load announcements preview:", error);
  }

  const announcements = (data ?? []) as AnnouncementPreview[];

  return (
    <section id="assistance" className="py-16 md:py-20">
      <div className="mx-auto max-w-[1280px] px-4 md:px-6 xl:px-8">
        <div className="mb-10 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-semibold text-primary md:text-[32px] md:leading-10">Annonces récentes</h2>
            <p className="mt-2 text-base text-on-surface-variant md:text-lg">
              Un aperçu des dernières annonces publiées sur la plateforme.
            </p>
          </div>
          <Link className="hidden items-center gap-2 text-sm font-semibold text-primary hover:underline md:flex" href="/announcements">
            See More
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </Link>
        </div>

        {announcements.length ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {announcements.map((announcement) => {
              const badge = getAnnouncementBadge(announcement);
              const authorName = announcement.user?.name ?? "Anonyme";
              const destination = announcement.daira ?? announcement.user?.city ?? "À préciser";

              return (
                <article key={announcement.id} className="overflow-hidden rounded-[1rem] border border-outline-variant/30 bg-surface-container-lowest shadow-[0_1px_0_rgba(15,82,186,0.03)] transition hover:shadow-[0_14px_30px_rgba(15,82,186,0.1)]">
                  <div className="flex items-start justify-between border-b border-outline-variant/20 bg-surface-container-low/50 p-5">
                    <div>
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${badge.className}`}>
                        {badge.label}
                      </span>
                      <h3 className="mt-3 text-lg font-bold text-on-surface">
                        {announcement.product?.name ?? "Annonce sans produit"}
                      </h3>
                    </div>
                    <span className="material-symbols-outlined text-primary">{badge.icon}</span>
                  </div>

                  <div className="space-y-4 p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex flex-col items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-primary" />
                        <span className="h-4 border-l border-dashed border-primary" />
                        <span className="h-2 w-2 rounded-full border-2 border-primary" />
                      </div>
                      <div className="flex flex-col text-sm">
                        <span className="font-bold text-on-surface">{announcement.wilaya ?? "Wilaya à préciser"}</span>
                        <span className="text-on-surface-variant">{destination}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-outline-variant/10 pt-4">
                      <div className="flex items-center gap-2 text-sm text-on-surface-variant">
                        <span className="material-symbols-outlined text-[18px]">calendar_today</span>
                        {formatTravelDate(announcement.travel_date)}
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-on-surface-variant">Publié par</p>
                        <p className="text-sm font-semibold text-primary">{authorName}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 pt-0">
                    <button className="w-full rounded-lg bg-primary py-3 text-sm font-semibold text-on-primary transition hover:opacity-90 active:scale-[0.99]">
                      Voir l&apos;annonce
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : error ? (
          <AnnouncementEmptyState />
        ) : (
          <AnnouncementEmptyState />
        )}

        <div className="mt-10 flex justify-center">
          <Link className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-on-primary transition hover:opacity-90" href="/announcements">
            See More
          </Link>
        </div>
      </div>
    </section>
  );
}

export default async function Home() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="bg-background text-on-background">
      <header className="sticky top-0 z-50 border-b border-outline-variant/30 bg-surface/95 shadow-[0_1px_0_rgba(15,82,186,0.04)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 md:h-20 md:px-6 xl:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-on-primary shadow-[0_10px_24px_rgba(15,82,186,0.18)]">
              <span className="material-symbols-outlined text-[20px]">medical_services</span>
            </div>
            <span className="text-xl font-semibold tracking-tight text-primary md:text-2xl">
              L&apos;Escale Médicale
            </span>
          </div>

          <nav className="hidden items-center gap-6 md:flex">
            <a className="border-b-2 border-primary pb-1 text-sm font-semibold text-primary" href="#accueil">
              Accueil
            </a>
            <a className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="#assistance">
              Assistance
            </a>
            <a className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="#mission">
              Notre Mission
            </a>
            <Link
              className="inline-flex items-center gap-2 rounded-full bg-secondary-container px-4 py-2 text-sm font-semibold text-on-secondary-container shadow-[0_8px_18px_rgba(15,82,186,0.08)] transition hover:bg-secondary hover:text-on-secondary"
              href="/announcements"
            >
              <span className="material-symbols-outlined text-[18px]">list_alt</span>
              Annonces
            </Link>
            <a className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="#aide">
              Aide
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <AuthPanel
              initialUser={user}
              variant="header"
            />
            <Link className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition hover:opacity-90 active:scale-[0.98]" href="/publish">
              Publier
            </Link>
          </div>
        </div>
      </header>

      <section id="accueil" className="relative overflow-hidden py-12 md:py-16">
        <div className="absolute inset-x-0 top-0 -z-10 h-[540px] bg-[radial-gradient(circle_at_top_left,_rgba(15,82,186,0.12),_transparent_38%),radial-gradient(circle_at_85%_12%,_rgba(110,231,183,0.14),_transparent_25%),linear-gradient(180deg,_#ffffff_0%,_#f7f9fb_58%,_#f7f9fb_100%)]" />

        <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-12 px-4 lg:grid-cols-2 lg:px-6 xl:px-8">
          <div className="relative z-10">
            <span className="mb-4 inline-flex rounded-full bg-secondary-container px-3 py-1 text-sm font-semibold text-on-secondary-container shadow-[0_10px_30px_rgba(15,82,186,0.05)]">
              Fortimel pour le Cancer - Solidarité Gratuite
            </span>
            <h1 className="max-w-2xl text-[40px] font-bold leading-[1.06] tracking-[-0.03em] text-primary md:text-6xl">
              Un geste d&apos;espoir,
              <br />
              <span className="text-secondary">une nutrition vitale.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-on-surface-variant md:text-[20px]">
              Mise en relation gratuite entre voyageurs et familles pour le transport de Fortimel à travers l&apos;Algérie. Un soutien bénévole pour ceux qui luttent contre le cancer.
            </p>

            <LandingAnnouncementSearch />
          </div>

          <div className="relative hidden lg:block">
            <div className="absolute -right-10 -top-10 h-64 w-64 rounded-full bg-primary-fixed-dim/30 blur-3xl" />
            <div className="relative overflow-hidden rounded-[1.5rem] border-4 border-surface-container-lowest shadow-[0_20px_40px_rgba(15,82,186,0.14)] [transform:rotate(1deg)] transition-transform duration-500 hover:[transform:rotate(0deg)]">
              <Image
                alt="Soutien et Solidarité"
                className="h-[500px] w-full object-cover"
                src="/stitch/hero.jpg"
                width={1280}
                height={800}
                priority
              />
            </div>

            <div className="absolute -left-8 bottom-8 flex max-w-xs items-center gap-3 rounded-[1rem] border border-outline-variant/20 bg-surface-container-lowest p-4 shadow-[0_12px_24px_rgba(15,82,186,0.12)]">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary/10 text-secondary">
                <span className="material-symbols-outlined">volunteer_activism</span>
              </div>
              <div>
                <p className="text-sm font-semibold text-on-surface">100% Gratuit</p>
                <p className="text-sm leading-tight text-on-surface-variant">Une action purement solidaire et bénévole.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="mission" className="bg-primary py-16 text-on-primary md:py-20">
        <div className="mx-auto max-w-[1280px] px-4 text-center md:px-6 xl:px-8">
          <div className="mx-auto max-w-3xl">
            <h2 className="text-3xl font-semibold md:text-[32px] md:leading-10">Solidarité et Espoir</h2>
            <p className="mt-4 text-lg leading-8 opacity-95 md:text-[20px]">
              En Algérie, le Fortimel est essentiel pour les patients atteints de cancer mais reste souvent introuvable. Ce manque de nutrition spécifique fragilise les traitements et diminue les chances de guérison. L&apos;Escale Médicale est née pour briser cet isolement par la solidarité citoyenne.
            </p>

            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              {features.map((feature) => (
                <div key={feature.label} className="rounded-[1rem] border border-white/20 bg-white/10 p-5 backdrop-blur-sm">
                  <span className="material-symbols-outlined mb-3 block text-4xl">{feature.icon}</span>
                  <span className="text-base font-semibold">{feature.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-surface-container-low py-16 md:py-20">
        <div className="mx-auto max-w-[1280px] px-4 md:px-6 xl:px-8">
          <div className="mb-10 text-center">
            <h2 className="text-3xl font-semibold text-primary md:text-[32px] md:leading-10">Comment ça fonctionne ?</h2>
            <p className="mx-auto mt-3 max-w-2xl text-base text-on-surface-variant md:text-lg">
              Deux façons simples de rejoindre notre chaîne de solidarité.
            </p>
          </div>

          <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-2">
            <div className="group rounded-[1.5rem] border border-outline-variant/20 bg-surface-container-lowest p-6 shadow-[0_10px_24px_rgba(15,82,186,0.05)] transition-transform duration-300 hover:-translate-y-1 md:p-8">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-[1rem] bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-on-primary">
                <span className="material-symbols-outlined text-3xl">edit_note</span>
              </div>
              <h3 className="text-2xl font-bold text-primary">Demander du Fortimel</h3>
              <p className="mt-3 text-base leading-7 text-on-surface-variant">
                Vous êtes une famille ou un patient ? Publiez votre demande gratuitement en précisant le type et le goût nécessaire.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-on-surface-variant">
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[18px]">check_circle</span>
                  Inscription gratuite
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[18px]">check_circle</span>
                  Détails du produit
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[18px]">check_circle</span>
                  Trajet souhaité
                </li>
              </ul>
              <button className="mt-7 w-full rounded-lg border-2 border-primary px-4 py-3 text-sm font-semibold text-primary transition hover:bg-primary hover:text-on-primary">
                Publier une demande
              </button>
            </div>

            <div className="group rounded-[1.5rem] border border-outline-variant/20 bg-surface-container-lowest p-6 shadow-[0_10px_24px_rgba(15,82,186,0.05)] transition-transform duration-300 hover:-translate-y-1 md:p-8">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-[1rem] bg-secondary/10 text-secondary transition-colors group-hover:bg-secondary group-hover:text-on-secondary">
                <span className="material-symbols-outlined text-3xl">directions_car</span>
              </div>
              <h3 className="text-2xl font-bold text-primary">Offrir un trajet</h3>
              <p className="mt-3 text-base leading-7 text-on-surface-variant">
                Vous voyagez entre deux villes ? Transportez bénévolement les compléments pour un patient sur votre route.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-on-surface-variant">
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[18px]">check_circle</span>
                  Aucun détour requis
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[18px]">check_circle</span>
                  Remise en main propre
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[18px]">check_circle</span>
                  Impact direct et vital
                </li>
              </ul>
              <button className="mt-7 w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-on-primary transition hover:opacity-90">
                Proposer mon trajet
              </button>
            </div>
          </div>
        </div>
      </section>

      <Suspense fallback={<AnnouncementSkeleton />}>
        <AnnouncementsPreviewSection />
      </Suspense>

      <section id="aide" className="py-16 md:py-20">
        <div className="mx-auto max-w-[1280px] px-4 md:px-6 xl:px-8">
          <div className="relative overflow-hidden rounded-[2rem] bg-secondary p-8 shadow-[0_20px_50px_rgba(15,82,186,0.22)] md:flex md:items-center md:justify-between md:gap-10 md:p-10">
            <div className="absolute inset-0 opacity-10">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_2px_2px,_white_1px,_transparent_0)] [background-size:40px_40px]" />
            </div>

            <div className="relative z-10 max-w-2xl text-on-secondary">
              <h2 className="text-3xl font-semibold md:text-[32px] md:leading-10">
                Prêt à aider ou besoin d&apos;aide ?
              </h2>
              <p className="mt-4 text-lg leading-8 opacity-90 md:text-[20px]">
                Que vous soyez voyageur bénévole ou une famille cherchant du Fortimel, votre action compte. Ensemble, formons une chaîne de solidarité.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link className="rounded-lg bg-surface-container-lowest px-6 py-3 text-sm font-semibold text-secondary transition hover:shadow-[0_10px_20px_rgba(15,82,186,0.18)]" href="/publish?intent=offer">
                  Proposer un trajet
                </Link>
                <Link className="rounded-lg border border-on-secondary/50 bg-transparent px-6 py-3 text-sm font-semibold text-on-secondary transition hover:bg-white/10" href="/publish?intent=need">
                  Publier une demande
                </Link>
              </div>
            </div>

            <div className="relative z-10 mt-8 hidden h-72 w-72 md:block md:mt-0 md:flex-none">
              <div className="absolute inset-0 animate-pulse rounded-full bg-white/20" />
              <Image
                alt="Geste de Solidarité"
                className="h-full w-full rounded-full border-8 border-white/20 object-cover"
                src="/stitch/cta.jpg"
                width={512}
                height={512}
              />
            </div>
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-outline-variant/30 bg-surface-container-highest py-16">
        <div className="mx-auto grid max-w-[1280px] gap-8 px-4 md:grid-cols-4 md:px-6 xl:px-8">
          <div>
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-on-primary">
                <span className="material-symbols-outlined text-[18px]">medical_services</span>
              </div>
              <span className="text-xl font-bold text-primary">L&apos;Escale Médicale</span>
            </div>
            <p className="text-base leading-7 text-on-surface-variant opacity-80">
              Première plateforme algérienne dédiée au transport solidaire de Fortimel. Action bénévole et 100% gratuite.
            </p>
          </div>

          <div>
            <h5 className="mb-4 font-bold text-primary">Navigation</h5>
            <ul className="space-y-3 text-on-surface-variant">
              <li><a className="transition-colors hover:text-secondary" href="#assistance">Assistance</a></li>
              <li><a className="transition-colors hover:text-secondary" href="#mission">Notre Mission</a></li>
              <li><a className="transition-colors hover:text-secondary" href="/publish">Publier</a></li>
            </ul>
          </div>

          <div>
            <h5 className="mb-4 font-bold text-primary">Solidarité</h5>
            <ul className="space-y-3 text-on-surface-variant">
              <li><a className="transition-colors hover:text-secondary" href="#aide">Aide</a></li>
              <li><a className="transition-colors hover:text-secondary" href="#aide">Contact</a></li>
              <li><a className="transition-colors hover:text-secondary" href="#aide">Charte éthique</a></li>
            </ul>
          </div>

          <div>
            <h5 className="mb-4 font-bold text-primary">Nous suivre</h5>
            <div className="flex gap-3">
              <a className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary transition-all hover:bg-primary hover:text-on-primary" href="#">
                <span className="material-symbols-outlined">favorite</span>
              </a>
              <a className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary transition-all hover:bg-primary hover:text-on-primary" href="#">
                <span className="material-symbols-outlined">share</span>
              </a>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-[1280px] border-t border-outline-variant/10 px-4 pt-4 text-center text-xs text-on-surface-variant md:px-6 xl:px-8">
          © 2024 L&apos;Escale Médicale. Solidarité Citoyenne Gratuite pour les Patients.
        </div>
      </footer>

      <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-outline-variant/30 bg-surface/95 px-4 py-2 backdrop-blur-md md:hidden">
        <div className="grid grid-cols-4 text-center text-xs text-on-surface-variant">
          <button className="flex flex-col items-center gap-1 font-semibold text-primary">
            <span className="material-symbols-outlined text-[22px]">home</span>
            Accueil
          </button>
          <button className="flex flex-col items-center gap-1">
            <span className="material-symbols-outlined text-[22px]">favorite</span>
            Mission
          </button>
          <Link className="flex flex-col items-center gap-1" href="/publish">
            <span className="material-symbols-outlined text-[22px]">add_circle</span>
            Publier
          </Link>
          <button className="flex flex-col items-center gap-1">
            <span className="material-symbols-outlined text-[22px]">account_circle</span>
            Compte
          </button>
        </div>
      </div>
    </main>
  );
}
