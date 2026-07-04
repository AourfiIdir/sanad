import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

type AnnouncementDetail = {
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
      icon: "error",
      actionLabel: "Envoyer un message au propriétaire",
    };
  }

  return {
    label: "Don certifié",
    badgeClass: "bg-hope-verified-container text-hope-verified",
    icon: "verified",
    actionLabel: "Envoyer un message au propriétaire",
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
      product:products(id, name, photo_path, category),
      user:users(id, name, city)
    `)
    .eq("id", id)
    .single();

  if (error || !data) {
    notFound();
  }

  const announcement = data as AnnouncementDetail;
  const meta = getTypeMeta(announcement.type);
  const authorName = announcement.user?.name ?? "Anonyme";

  return (
    <main className="bg-background text-on-background">
      <header className="sticky top-0 z-50 bg-surface shadow-sm">
        <div className="mx-auto flex h-20 max-w-[1280px] items-center justify-between px-4 md:px-6 xl:px-8">
          <Link className="text-[32px] font-bold text-primary" href="/">
            L&apos;Escale Médicale
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-secondary" href="/">
              Accueil
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-secondary" href="/announcements">
              Dons
            </Link>
            <Link className="border-b-2 border-secondary pb-1 text-sm font-semibold text-secondary" href="/announcements">
              Détail
            </Link>
          </nav>
          <div className="flex items-center gap-4">
            <Link className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary transition hover:opacity-90 active:scale-95" href="/publish">
              Publier
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-10 md:px-6 md:py-14 xl:px-8">
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <Link className="rounded-full border border-outline-variant px-4 py-2 text-sm font-semibold text-on-surface-variant transition hover:bg-surface-container-low" href="/announcements">
            ← Retour aux annonces
          </Link>
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}>
            <span className="material-symbols-outlined mr-1 text-[16px]">{meta.icon}</span>
            {meta.label}
          </span>
          <span className="text-lg font-bold text-secondary">Gratuit</span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className="overflow-hidden rounded-xl bg-surface-container-low aspect-video relative shadow-sm border border-outline-variant/30">
              <Image
                alt={announcement.product?.name ?? "Annonce Fortimel"}
                className="h-full w-full object-cover"
                src={announcement.product?.photo_path ?? "https://lh3.googleusercontent.com/aida-public/AB6AXuDVCKAMsfK1FVK2wlJ3TlutQSe4HwWn62T5zzUKA-FIVz06SVGFhbvZWu8I6x1CdViXue0t6_-ywhjtX96tzf5C8NFAnFc_6h-wHOeut5_WY9p0KJC1jCQ9Z5dlAMJe7ndcD8siYPBPW9SFc0g9p2ACN63JZiM9kw9ns2n3bRmF5HuReD35HM8W8OUqnkrbT3djOcVBukg3v9atPdorowzrJ6kKcehLzmrgeSXOqqzXWcW90mkclVZCYNL3ANYq-2mvszfrS3pQ0bE"}
                fill
                priority
              />
            </div>

            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-sm">
                <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-primary">
                  <span className="material-symbols-outlined text-secondary">info</span>
                  Spécifications
                </h3>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center justify-between border-b border-outline-variant/10 py-2"><span className="text-on-surface-variant font-medium">Type</span><span className="text-primary">{announcement.product?.name ?? "Non précisé"}</span></li>
                  <li className="flex items-center justify-between border-b border-outline-variant/10 py-2"><span className="text-on-surface-variant font-medium">Quantité</span><span className="text-primary">{announcement.quantity ?? "Non précisée"}</span></li>
                  <li className="flex items-center justify-between border-b border-outline-variant/10 py-2"><span className="text-on-surface-variant font-medium">Wilaya</span><span className="text-primary">{announcement.wilaya ?? "Non précisée"}</span></li>
                  <li className="flex items-center justify-between py-2"><span className="text-on-surface-variant font-medium">Date</span><span className="text-error font-semibold">{formatTravelDate(announcement.travel_date)}</span></li>
                </ul>
              </div>

              <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-sm">
                <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-primary">
                  <span className="material-symbols-outlined text-secondary">location_on</span>
                  Localisation
                </h3>
                <div className="space-y-4">
                  <div>
                    <p className="text-sm text-on-surface-variant">Wilaya / Commune</p>
                    <p className="text-lg font-semibold text-primary">{announcement.wilaya ?? "Non précisée"}{announcement.daira ? `, ${announcement.daira}` : ""}</p>
                  </div>
                  <div className="h-24 overflow-hidden rounded-lg bg-surface-container grayscale transition-all hover:grayscale-0">
                    <Image
                      alt="Carte de localisation"
                      className="h-full w-full object-cover opacity-60"
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuAhHIgVMr8E4QdTmpjiLkyDVW8tYP4tDd49e0As-3rDN7btuNhgSRtuGp1WjysSr5unhCTP_RQrsWFbamz7x2iaZnz0NhX2mwD4PPUCcgTQkpQfWZi0u8yrFCzSaEcgZHFb01SN6ABp310lOgZNKS6ZH1nN9EnIBQ_09F4LZUJ-V6knVBB03-D4W8ihCoyI79v-eRPBeQw8BRCU371hXQY2eUJJJ9kHjjXog5V1VaiK2m6qbMNvArOkg08pvKeVVwFgMVunnbieMo8"
                      fill
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-semibold text-primary">Description de l&apos;annonce</h3>
              <p className="leading-relaxed text-on-surface-variant whitespace-pre-line">
                {announcement.message ?? "Aucune description fournie."}
              </p>
            </section>

            <section className="flex items-start gap-4 rounded-xl border-l-4 border-secondary bg-secondary-container/10 p-5">
              <span className="material-symbols-outlined text-secondary">volunteer_activism</span>
              <div>
                <h4 className="text-sm font-semibold text-on-secondary-container">Engagement de solidarité</h4>
                <p className="mt-1 text-sm text-on-surface-variant">Ce produit est offert gratuitement pour aider les patients. Toute revente est strictement interdite sur cette plateforme.</p>
              </div>
            </section>
          </div>

          <aside className="space-y-6">
            <div className="sticky top-24 rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-sm">
              <div className="mb-6 flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-container text-2xl font-bold text-on-primary-container">
                  {getInitials(authorName)}
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    <span className="font-semibold text-primary">{authorName}</span>
                    <span className="material-symbols-outlined text-[16px] text-secondary">verified</span>
                  </div>
                  <p className="flex items-center gap-1 text-sm text-on-surface-variant">
                    <span className="material-symbols-outlined text-[14px]">history</span>
                    {announcement.user?.city ?? "Ville à préciser"}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <Link
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-4 text-sm font-semibold text-on-primary shadow-md transition hover:opacity-95 active:scale-[0.98]"
                  href={`/announcements/${announcement.id}/chat`}
                >
                  <span className="material-symbols-outlined">chat_bubble</span>
                  {meta.actionLabel}
                </Link>
                <div className="grid grid-cols-2 gap-3">
                  <button className="flex items-center justify-center gap-2 rounded-xl border border-outline-variant py-3 text-sm text-on-surface-variant transition hover:bg-surface-container-low" type="button">
                    <span className="material-symbols-outlined text-[20px]">share</span>
                    Partager
                  </button>
                  <button className="flex items-center justify-center gap-2 rounded-xl border border-outline-variant py-3 text-sm text-on-surface-variant transition hover:bg-surface-container-low" type="button">
                    <span className="material-symbols-outlined text-[20px]">flag</span>
                    Signaler
                  </button>
                </div>
              </div>

              <div className="mt-6 border-t border-outline-variant/20 pt-4 text-center">
                <p className="text-xs font-medium uppercase tracking-wider text-outline">Temps de réponse habituel</p>
                <p className="text-sm font-semibold text-secondary">Moins de 2 heures</p>
              </div>
            </div>

            <div className="rounded-xl border border-tertiary/10 bg-tertiary-container/5 p-4">
                <p className="text-xs text-on-surface-variant">
                  <strong className="text-tertiary">Conseil de sécurité :</strong> Privilégiez les lieux publics pour la remise du don et vérifiez l&apos;emballage à réception.
                </p>
            </div>
          </aside>
        </div>
      </main>

      <footer className="border-t border-outline-variant bg-surface-container-highest">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-4 px-4 py-6 md:flex-row md:px-6 xl:px-8">
          <div className="flex flex-col items-center gap-2 md:items-start">
            <span className="text-xl font-bold text-primary">L&apos;Escale Médicale</span>
            <p className="text-sm text-on-surface-variant">© 2024 L&apos;Escale Médicale. Solidarité Fortimel Algérie.</p>
          </div>
          <div className="flex gap-4 text-sm">
            <Link className="transition-colors hover:text-secondary" href="/announcements">
              Retour aux annonces
            </Link>
            <Link className="transition-colors hover:text-secondary" href="/publish">
              Publier
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}