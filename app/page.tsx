import { CONTACT_EMAIL } from "@/lib/contact";
import { cookies } from "next/headers";
import { Suspense } from "react";
import Link from "next/link";
import { AnnouncementCard, type AnnouncementPreview } from "@/components/announcement-card";
import { LandingAnnouncementSearch } from "@/components/landing-announcement-search";
import { MobileNav } from "@/components/mobile-nav";
import { ProductVisual } from "@/components/product-visual";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { createClient } from "@/utils/supabase/server";
import { resolveProductImageSrc } from "@/lib/product-images";

const relay = [
  { icon: "volunteer_activism", title: "Un donateur", text: "a du Fortimel en trop et le propose gratuitement." },
  { icon: "directions_car", title: "Un bénévole", text: "l'emporte sur un trajet qu'il fait déjà." },
  { icon: "favorite", title: "Un patient", text: "le reçoit en main propre, dans sa wilaya." },
] as const;

const paths = [
  {
    title: "J'ai besoin de Fortimel",
    text: "Pour vous-même ou pour un proche en traitement.",
    steps: [
      "Publiez votre demande : type, saveur, quantité et wilaya.",
      "Un donateur ou un bénévole vous écrit sur la messagerie.",
      "Convenez ensemble d'un lieu et récupérez le produit.",
    ],
    href: "/publish?intent=need",
    action: "Publier une demande",
    tone: "need",
  },
  {
    title: "Je veux aider",
    text: "Vous avez un surplus, ou vous voyagez entre deux wilayas.",
    steps: [
      "Publiez votre offre avec la date et la destination du trajet.",
      "Réservez les unités pour la personne qui vous contacte.",
      "Remettez le produit en main propre, sans contrepartie.",
    ],
    href: "/publish?intent=offer",
    action: "Proposer mon aide",
    tone: "offer",
  },
] as const;

const safety = [
  {
    icon: "lock",
    title: "Votre numéro reste privé",
    text: "Il n'apparaît jamais sur une annonce. Vous seul décidez de le partager, dans une conversation.",
  },
  {
    icon: "money_off",
    title: "Toujours gratuit",
    text: "La revente est interdite. Si quelqu'un vous demande de l'argent, ne payez pas et utilisez le bouton Signaler.",
  },
  {
    icon: "fact_check",
    title: "Vérifiez le produit",
    text: "Contrôlez la date d'expiration et que chaque bouteille est bien scellée avant de l'accepter.",
  },
  {
    icon: "stethoscope",
    title: "Suivez l'avis médical",
    text: "Le type et la quantité de Fortimel se décident avec le médecin ou le diététicien du patient.",
  },
] as const;

function AnnouncementSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-16 md:px-6 md:py-20 xl:px-8">
      <div className="h-9 w-64 animate-pulse rounded-lg bg-surface-container-high" />
      <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-60 animate-pulse rounded-xl border border-outline-variant/60 bg-surface" />
        ))}
      </div>
    </div>
  );
}

async function AnnouncementsPreviewSection() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { data: raw, error } = await supabase
    .from('announcements')
    .select(`
      *,
      product:products(*)
    `)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(6);

  if (error) {
    console.error("Failed to load announcements preview:", error);
  }

  const rows = (raw ?? []) as (Omit<AnnouncementPreview, "user"> & { user_id: string; remaining_quantity: number | null; status: string })[];
  const userIds = [...new Set(rows.map((a) => a.user_id).filter(Boolean))];
  const userMap: Record<string, { id: string; name: string; city: string | null }> = {};

  if (userIds.length > 0) {
    const { data: users } = await supabase
      .from("user_public_profile")
      .select("id, name, city")
      .in("id", userIds);
    for (const u of users ?? []) {
      userMap[u.id] = u;
    }
  }

  const announcements = rows.map((a) => ({
    ...a,
    product: a.product
      ? {
          ...a.product,
          imageUrl: (() => {
            const imageSrc = resolveProductImageSrc(a.product);

            if (!imageSrc) {
              return null;
            }

            if (typeof imageSrc === "string") {
              return imageSrc;
            }

            return supabase.storage.from(imageSrc.bucket).getPublicUrl(imageSrc.path).data.publicUrl;
          })(),
        }
      : null,
    user: userMap[a.user_id] ?? null,
  })) as AnnouncementPreview[];

  return (
    <section className="mx-auto w-full max-w-[1280px] px-4 py-16 md:px-6 md:py-20 xl:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-3xl font-bold tracking-tight text-on-surface md:text-4xl">Dernières annonces</h2>
        <Link className="font-semibold text-primary underline-offset-4 hover:underline" href="/announcements">
          Voir toutes les annonces
        </Link>
      </div>

      {announcements.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {announcements.map((announcement) => (
            <AnnouncementCard key={announcement.id} announcement={announcement} />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-outline-variant/60 bg-surface px-6 py-12 text-center">
          <p className="text-lg font-semibold text-on-surface">
            {error ? "Impossible de charger les annonces" : "Aucune annonce pour le moment"}
          </p>
          <p className="mx-auto mt-2 max-w-xl text-on-surface-variant">
            {error ? "Rechargez la page dans quelques instants." : "Publiez la première, elle apparaîtra ici."}
          </p>
        </div>
      )}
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
    <div className="flex min-h-screen flex-col pb-16 lg:pb-0">
      <SiteHeader user={user} />

      <main>
        <section className="border-b border-outline-variant/60 bg-surface">
          <div className="mx-auto grid w-full max-w-[1280px] items-center gap-12 px-4 py-12 md:px-6 md:py-20 lg:grid-cols-[1.15fr_1fr] xl:gap-20 xl:px-8">
            <div>
              <h1 className="text-[2.5rem] font-extrabold leading-[1.08] tracking-[-0.03em] text-on-surface md:text-6xl">
                Un geste d&apos;espoir, <span className="text-primary">une nutrition vitale.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-8 text-on-surface-variant md:text-xl">
                Donateurs, voyageurs et familles s&apos;entraident pour faire parvenir du Fortimel aux patients atteints de cancer, partout en Algérie. C&apos;est bénévole et gratuit.
              </p>
              <LandingAnnouncementSearch />
            </div>

            <div className="overflow-hidden rounded-2xl bg-primary-container">
              <ProductVisual className="mx-auto h-44 w-full pt-6 md:h-52" />
              <ol className="m-3 rounded-xl bg-surface px-5 py-6 md:m-4 md:px-7">
                {relay.map((stop, index) => (
                  <li key={stop.title} className="relative flex gap-4 pb-7 last:pb-0">
                    {index < relay.length - 1 && (
                      <span aria-hidden="true" className="absolute bottom-1 left-[21px] top-12 border-l-2 border-dashed border-primary/50" />
                    )}
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                        index === relay.length - 1 ? "bg-hope-urgent-container text-hope-urgent" : "bg-primary text-on-primary"
                      }`}
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[22px]">{stop.icon}</span>
                    </span>
                    <p className="leading-6 text-on-surface-variant">
                      <strong className="block text-lg font-bold text-on-surface">{stop.title}</strong>
                      {stop.text}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <Suspense fallback={<AnnouncementSkeleton />}>
          <AnnouncementsPreviewSection />
        </Suspense>

        <section className="border-y border-outline-variant/60 bg-surface">
          <div className="mx-auto w-full max-w-[1280px] px-4 py-16 md:px-6 md:py-20 xl:px-8">
            <h2 className="text-3xl font-bold tracking-tight text-on-surface md:text-4xl">Comment ça fonctionne ?</h2>
            <p className="mt-3 max-w-2xl text-lg leading-8 text-on-surface-variant">
              Le Fortimel est souvent difficile à trouver en Algérie. Deux façons simples de rejoindre la chaîne de solidarité.
            </p>

            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              {paths.map((path) => (
                <div
                  key={path.title}
                  className={`flex flex-col rounded-2xl p-6 md:p-9 ${path.tone === "need" ? "bg-hope-urgent-container/60" : "bg-primary-container/60"}`}
                >
                  <h3 className="text-2xl font-bold text-on-surface">{path.title}</h3>
                  <p className="mt-1.5 text-on-surface-variant">{path.text}</p>
                  <ol className="mb-8 mt-6 space-y-4">
                    {path.steps.map((step, index) => (
                      <li key={step} className="flex gap-3.5 leading-7 text-on-surface">
                        <span
                          aria-hidden="true"
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface text-sm font-bold ${
                            path.tone === "need" ? "text-hope-urgent" : "text-primary"
                          }`}
                        >
                          {index + 1}
                        </span>
                        {step}
                      </li>
                    ))}
                  </ol>
                  <Link
                    className={`mt-auto inline-flex h-12 items-center justify-center self-start rounded-lg px-6 font-semibold text-white transition-colors ${
                      path.tone === "need" ? "bg-hope-urgent hover:bg-[#743011]" : "bg-primary hover:bg-primary-hover"
                    }`}
                    href={path.href}
                  >
                    {path.action}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="aide" className="mx-auto w-full max-w-[1280px] px-4 py-16 md:px-6 md:py-20 xl:px-8">
          <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-on-surface md:text-4xl">Aide et sécurité</h2>
              <p className="mt-3 text-lg leading-8 text-on-surface-variant">
                Quelques règles simples pour que chaque échange se passe bien. Une question ou un problème ? Écrivez à{" "}
                <a className="break-words font-semibold text-primary underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
              </p>
            </div>

            <dl className="grid gap-x-10 gap-y-9 sm:grid-cols-2">
              {safety.map((item) => (
                <div key={item.title}>
                  <dt className="flex items-center gap-2.5 text-lg font-bold text-on-surface">
                    <span aria-hidden="true" className="material-symbols-outlined text-[26px] text-primary">{item.icon}</span>
                    {item.title}
                  </dt>
                  <dd className="mt-2 leading-7 text-on-surface-variant">{item.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <SiteFooter />
      <MobileNav user={user} />
    </div>
  );
}
