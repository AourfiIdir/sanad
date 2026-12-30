import { ReportButton } from "@/components/report-button";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "@/components/mobile-nav";
import { ProductVisual } from "@/components/product-visual";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { resolveProductImageSrc } from "@/lib/product-images";

type AnnouncementDetail = {
  id: string;
  type: "offer" | "need";
  quantity: number | string | null;
  remaining_quantity: number | null;
  status: string;
  wilaya: string | null;
  daira: string | null;
  travel_date: string | null;
  message: string | null;
  created_at: string;
  product: {
    id: string;
    name: string;
    photo_path: string | null;
    imageUrl: string | null;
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
    year: "numeric",
  }).format(date);
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 2);
}

function getTypeMeta(type: AnnouncementDetail["type"]) {
  if (type === "need") {
    return {
      label: "Demande",
      badgeClass: "bg-hope-urgent-container text-hope-urgent",
      icon: "favorite",
      actionLabel: "Envoyer un message à l'auteur",
    };
  }

  return {
    label: "Offre",
    badgeClass: "bg-hope-verified-container text-hope-verified",
    icon: "volunteer_activism",
    actionLabel: "Envoyer un message à l'auteur",
  };
}

export default async function AnnouncementDetailPage({ params }: { params: Promise<{ id: string }> | { id: string } }) {
  const { id } = await params;
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase
    .from("announcements")
    .select(`
      *,
      product:products(*)
    `)
    .eq("id", id)
    .single();

  if (error || !data) {
    notFound();
  }

  const { data: { user } } = await supabase.auth.getUser();

  const { data: author } = await supabase
    .from("user_public_profile")
    .select("id, name, city")
    .eq("id", data.user_id)
    .maybeSingle();

  const product = data.product
    ? {
        ...data.product,
        imageUrl: (() => {
          const imageSrc = resolveProductImageSrc(data.product);

          if (!imageSrc) {
            return null;
          }

          if (typeof imageSrc === "string") {
            return imageSrc;
          }

          return supabase.storage.from(imageSrc.bucket).getPublicUrl(imageSrc.path).data.publicUrl;
        })(),
      }
    : null;
  const announcement = { ...data, product, user: author ?? null } as AnnouncementDetail;
  const meta = getTypeMeta(announcement.type);
  const authorName = announcement.user?.name ?? "Anonyme";
  const isOwner = user?.id === data.user_id;

  return (
    <main className="flex min-h-screen flex-col pb-16 lg:pb-0">
      <SiteHeader user={user} />

      <div className="mx-auto w-full max-w-[1280px] px-4 py-10 md:px-6 md:py-10 xl:px-8">
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <Link className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-outline-variant bg-surface px-4 py-2 text-sm font-semibold text-on-surface-variant transition hover:bg-surface-container-low" href="/announcements">
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            <span className="hidden sm:inline">Retour aux annonces</span>
            <span className="sm:hidden">Retour</span>
          </Link>
          <span className={`inline-flex items-center rounded-md px-3 py-1 text-sm font-semibold ${meta.badgeClass}`}>
            <span className="material-symbols-outlined mr-1 text-[16px]">{meta.icon}</span>
            {meta.label}
          </span>
          {announcement.status !== "active" && (
            <span className={`inline-flex items-center rounded-md px-3 py-1 text-sm font-semibold ${
              announcement.status === "fulfilled" ? "bg-secondary-container text-on-secondary-container" :
              announcement.status === "expired" ? "bg-tertiary-container text-on-tertiary-container" :
              "bg-error-container text-on-error-container"
            }`}>
              {announcement.status === "fulfilled" ? "Entièrement réservé" :
               announcement.status === "expired" ? "Expirée" :
               announcement.status === "cancelled" ? "Annulée" : announcement.status}
            </span>
          )}
          <span className="font-semibold text-primary">Gratuit</span>
        </div>

        <h1 className="mb-6 text-3xl font-bold tracking-tight text-on-surface md:text-4xl">
          {announcement.product?.name ?? "Fortimel"}
          {announcement.wilaya ? ` à ${announcement.wilaya}` : ""}
        </h1>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">

          <div className="space-y-6 lg:col-span-2">
            <div className="relative aspect-[16/8] overflow-hidden rounded-xl bg-primary-container">
              {announcement.product?.imageUrl ? (
                <Image
                  alt={announcement.product.name}
                  className="object-cover"
                  fill
                  preload
                  sizes="(min-width: 1024px) 800px, 100vw"
                  src={announcement.product.imageUrl}
                />
              ) : (
                <ProductVisual className="h-full w-full p-6" />
              )}
            </div>

            <section>
              <div className="rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-5">
                <h3 className="mb-2 flex items-center gap-2 text-lg font-bold text-on-surface">
                  <span className="material-symbols-outlined text-secondary">info</span>
                  Détails
                </h3>
                <ul className="text-base">
                  <li className="flex items-center justify-between gap-4 border-b border-outline-variant/60 py-3"><span className="shrink-0 text-on-surface-variant font-medium">Type</span><span className="min-w-0 truncate text-right font-medium text-on-surface">{announcement.product?.name ?? "Non précisé"}</span></li>
                  <li className="flex items-center justify-between gap-4 border-b border-outline-variant/60 py-3">
                    <span className="shrink-0 text-on-surface-variant font-medium">Quantité</span>
                    <span className={`min-w-0 truncate text-right ${announcement.remaining_quantity != null && announcement.remaining_quantity === 0 ? "font-semibold text-error" : "font-medium text-on-surface"}`}>
                      {announcement.remaining_quantity != null && announcement.quantity != null
                        ? `${announcement.remaining_quantity} / ${announcement.quantity}`
                        : (announcement.quantity ?? "Non précisée")
                      }
                      {announcement.remaining_quantity != null && announcement.remaining_quantity === 0 && (
                        <span className="ml-2 text-xs font-semibold uppercase">Réservé</span>
                      )}
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-4 border-b border-outline-variant/60 py-3"><span className="shrink-0 text-on-surface-variant font-medium">Lieu</span><span className="min-w-0 truncate text-right font-medium text-on-surface">{announcement.wilaya ?? "Non précisée"}{announcement.daira ? `, ${announcement.daira}` : ""}</span></li>
                  <li className="flex items-center justify-between gap-4 py-3"><span className="shrink-0 text-on-surface-variant font-medium">{announcement.type === "offer" ? "Date du voyage" : "Date limite"}</span><span className="min-w-0 truncate text-right font-semibold text-on-surface">{formatTravelDate(announcement.travel_date)}</span></li>
                </ul>
              </div>
            </section>

            <section className="rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-5">
              <h3 className="mb-3 text-lg font-bold text-on-surface">Description de l&apos;annonce</h3>
              <p className="leading-relaxed text-on-surface-variant whitespace-pre-line">
                {announcement.message ?? "Aucune description fournie."}
              </p>
            </section>

            <section className="flex items-start gap-4 rounded-xl bg-primary-container/60 p-5">
              <span className="material-symbols-outlined text-secondary">volunteer_activism</span>
              <div>
                <h4 className="text-sm font-semibold text-on-secondary-container">Engagement de solidarité</h4>
                <p className="mt-1 text-sm text-on-surface-variant">Ce produit est offert gratuitement pour aider les patients. Toute revente est strictement interdite sur cette plateforme.</p>
              </div>
            </section>
          </div>

          <aside className="space-y-6">
            <div className="sticky top-24 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-5">
              <div className="mb-6 flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-container text-2xl font-bold text-on-primary-container">
                  {getInitials(authorName)}
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-primary">{authorName}</span>
                  </div>
                  <p className="flex items-center gap-1 text-sm text-on-surface-variant">
                    <span className="material-symbols-outlined text-[16px]">location_on</span>
                    {announcement.user?.city ?? "Ville à préciser"}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {isOwner ? (
                  <Link
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-4 text-center font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                    href="/messages"
                  >
                   
                    Voir mes messages
                  </Link>
                ) : user ? (
                  <Link
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-4 text-center font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                    href={`/announcements/${announcement.id}/chat`}
                  >
                   
                    {meta.actionLabel}
                  </Link>
                ) : (
                  <Link
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-4 text-center font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                    href={`/announcements/${announcement.id}/chat`}
                  >
                    
                    <span className="hidden sm:inline">Connectez-vous pour envoyer un message</span>
                    <span className="sm:hidden">Envoyer un message</span>
                  </Link>
                )}
              </div>

              {!isOwner ? (
                <div className="mt-4 flex justify-center border-t border-outline-variant/60 pt-3">
                  <ReportButton announcementId={announcement.id} signedIn={Boolean(user)} />
                </div>
              ) : null}
            </div>
          </aside>
        </div>
      </div>
      <SiteFooter />
      <MobileNav user={user} />
    </main>
  );
}
