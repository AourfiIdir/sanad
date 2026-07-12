"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { MobileNav } from "@/components/mobile-nav";

export type AnnouncementPreview = {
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
    category: string | null;
  } | null;
  user: {
    id: string;
    name: string | null;
    city: string | null;
  } | null;
};

type AnnouncementsBrowserProps = {
  announcements: AnnouncementPreview[];
  initialTab?: TabValue;
  initialWilaya?: string;
  user?: User | null;
};

type TabValue = "all" | "need" | "offer";

const productTypeFilters = ["Fortimel Compact", "Fortimel Protein", "Fortimel Extra"] as const;
const flavorFilters = ["Vanille", "Chocolat", "Fraise", "Neutre"] as const;

function toggleItem(values: string[], item: string) {
  return values.includes(item) ? values.filter((value) => value !== item) : [...values, item];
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

function formatRelativeTime(value: string) {
  const createdAt = new Date(value);

  if (Number.isNaN(createdAt.getTime())) {
    return "Publié récemment";
  }

  const diffMinutes = Math.max(1, Math.round((Date.now() - createdAt.getTime()) / 60000));

  if (diffMinutes < 60) {
    return `Il y a ${diffMinutes} min`;
  }

  const diffHours = Math.round(diffMinutes / 60);

  if (diffHours < 24) {
    return `Il y a ${diffHours}h`;
  }

  const diffDays = Math.round(diffHours / 24);
  return `Il y a ${diffDays}j`;
}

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

function getTypeMeta(announcement: AnnouncementPreview) {
  if (announcement.type === "need") {
    return {
      label: "Urgent",
      detail: "Demande de Fortimel",
      badgeClass: "bg-hope-urgent-container text-hope-urgent",
      icon: "error",
      actionLabel: "Offrir mon aide",
    };
  }

  return {
    label: "Don Certifié",
    detail: "Offre de transport",
    badgeClass: "bg-hope-verified-container text-hope-verified",
    icon: "local_shipping",
    actionLabel: "Confier un colis",
  };
}

function normalizeText(value: string | null | undefined) {
  return (value ?? "").toLowerCase();
}

function matchesTypeFilters(announcement: AnnouncementPreview, selectedTypes: string[]) {
  if (!selectedTypes.length) {
    return true;
  }

  const haystack = normalizeText(`${announcement.product?.name ?? ""} ${announcement.message ?? ""}`);

  return selectedTypes.some((filter) => {
    switch (filter) {
      case "Fortimel Compact":
        return haystack.includes("compact");
      case "Fortimel Protein":
        return haystack.includes("protein");
      case "Fortimel Extra":
        return haystack.includes("extra");
      default:
        return false;
    }
  });
}

function matchesFlavorFilters(announcement: AnnouncementPreview, selectedFlavors: string[]) {
  if (!selectedFlavors.length) {
    return true;
  }

  const haystack = normalizeText(`${announcement.product?.name ?? ""} ${announcement.message ?? ""}`);

  return selectedFlavors.some((filter) => haystack.includes(filter.toLowerCase()));
}

export function AnnouncementsBrowser({ announcements, initialTab = "all", initialWilaya = "", user = null }: AnnouncementsBrowserProps) {
  const [tab, setTab] = useState<TabValue>(initialTab);
  const [searchTerm, setSearchTerm] = useState("");
  const [wilaya, setWilaya] = useState(initialWilaya);
  const [commune, setCommune] = useState("");
  const [productTypes, setProductTypes] = useState<string[]>([]);
  const [flavors, setFlavors] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(announcements[0]?.id ?? null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const wilayaOptions = useMemo(
    () =>
      Array.from(new Set(announcements.map((announcement) => announcement.wilaya).filter(Boolean)))
        .sort((left, right) => left!.localeCompare(right!)),
    [announcements],
  );

  const filteredAnnouncements = useMemo(() => {
    return announcements.filter((announcement) => {
      if (tab !== "all" && announcement.type !== tab) {
        return false;
      }

      if (wilaya && announcement.wilaya !== wilaya) {
        return false;
      }

      if (commune) {
        const communeHaystack = normalizeText(`${announcement.daira ?? ""} ${announcement.user?.city ?? ""}`);
        if (!communeHaystack.includes(commune.toLowerCase())) {
          return false;
        }
      }

      if (searchTerm) {
        const haystack = normalizeText(
          [
            announcement.product?.name,
            announcement.message,
            announcement.wilaya,
            announcement.daira,
            announcement.user?.name,
            announcement.user?.city,
            announcement.quantity?.toString(),
          ]
            .filter(Boolean)
            .join(" "),
        );

        if (!haystack.includes(searchTerm.toLowerCase())) {
          return false;
        }
      }

      if (!matchesTypeFilters(announcement, productTypes)) {
        return false;
      }

      if (!matchesFlavorFilters(announcement, flavors)) {
        return false;
      }

      return true;
    });
  }, [announcements, commune, flavors, productTypes, searchTerm, tab, wilaya]);

  const effectiveSelectedId = filteredAnnouncements.some((announcement) => announcement.id === selectedId)
    ? selectedId
    : filteredAnnouncements[0]?.id ?? null;

  const selectedAnnouncement = filteredAnnouncements.find((announcement) => announcement.id === effectiveSelectedId) ?? null;

  const resetFilters = () => {
    setTab("all");
    setSearchTerm("");
    setWilaya("");
    setCommune("");
    setProductTypes([]);
    setFlavors([]);
    setSelectedId(announcements[0]?.id ?? null);
  };

  return (
    <main className="bg-background text-on-background pb-20 md:pb-0">
      <header className="sticky top-0 z-50 border-b border-outline-variant/30 bg-surface/95 shadow-[0_1px_0_rgba(15,82,186,0.04)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 md:h-20 md:px-6 xl:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-on-primary shadow-[0_10px_24px_rgba(15,82,186,0.18)]">
              <span className="material-symbols-outlined text-[20px]">medical_services</span>
            </div>
            <Link className="text-xl font-semibold tracking-tight text-primary md:text-2xl" href="/">
              L&apos;Escale Médicale
            </Link>
          </div>

          <nav className="hidden items-center gap-10 md:flex">
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/">
              Accueil
            </Link>
            <Link className="border-b-2 border-primary pb-1 text-sm font-semibold text-primary" href="/announcements">
              Dons &amp; Entraide
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/messages">
              Messages
            </Link>
            <a className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="#aide">
              Aide
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button className="hidden rounded-lg px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-surface-container-low md:block">
              Se Connecter
            </button>
            <button className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition hover:opacity-90 active:scale-[0.98]">
              Publier
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 py-6 md:px-6 xl:flex-row xl:px-8 xl:py-8">
        <aside className="w-full flex-shrink-0 xl:w-72">
          <div className="xl:hidden mb-3">
            <button
              type="button"
              onClick={() => setFiltersOpen(!filtersOpen)}
              className="flex w-full items-center justify-between rounded-xl border border-outline-variant/30 bg-surface-container-lowest px-4 py-3 text-sm font-semibold text-primary shadow-sm"
            >
              <span className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">filter_list</span>
                Filtres
              </span>
              <span className={`material-symbols-outlined text-[18px] transition-transform ${filtersOpen ? "rotate-180" : ""}`}>
                expand_more
              </span>
            </button>
          </div>
          <div className={`${filtersOpen ? "block" : "hidden"} xl:block`}>
          <div className="sticky top-24 rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-sm">
            <div className="mb-5 hidden items-center justify-between xl:flex">
              <h2 className="text-xl font-semibold text-primary">Filtres</h2>
              <span className="material-symbols-outlined text-outline">filter_list</span>
            </div>

            <div className="space-y-5">
              <div>
                <label className="mb-1 block text-sm font-semibold text-on-surface-variant">Recherche</label>
                <input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  type="text"
                  placeholder="Annonce, produit, auteur..."
                  className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-low px-3 text-sm outline-none placeholder:text-outline/50 focus:border-primary"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-on-surface-variant">Wilaya</label>
                <select
                  value={wilaya}
                  onChange={(event) => setWilaya(event.target.value)}
                  className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-low px-3 text-sm outline-none focus:border-primary"
                >
                  <option value="">Toutes les Wilayas</option>
                  {wilayaOptions.map((option) => (
                    <option key={option} value={option ?? ""}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-on-surface-variant">Commune / Daïra</label>
                <input
                  value={commune}
                  onChange={(event) => setCommune(event.target.value)}
                  type="text"
                  placeholder="Ex: Hydra, Amizour..."
                  className="h-11 w-full rounded-lg border border-outline-variant bg-surface-container-low px-3 text-sm outline-none placeholder:text-outline/50 focus:border-primary"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-on-surface-variant">Type de Fortimel</label>
                <div className="mt-2 space-y-1">
                  {productTypeFilters.map((filter) => (
                    <label key={filter} className="group flex cursor-pointer items-center gap-2 py-1.5">
                      <input
                        checked={productTypes.includes(filter)}
                        onChange={() => setProductTypes((current) => toggleItem(current, filter))}
                        className="h-4 w-4 rounded border-outline-variant text-primary focus:ring-primary"
                        type="checkbox"
                      />
                      <span className="text-sm group-hover:text-primary">{filter}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-on-surface-variant">Saveurs</label>
                <div className="mt-2 grid grid-cols-2 gap-1">
                  {flavorFilters.map((filter) => (
                    <label key={filter} className="group flex cursor-pointer items-center gap-2 py-1.5">
                      <input
                        checked={flavors.includes(filter)}
                        onChange={() => setFlavors((current) => toggleItem(current, filter))}
                        className="h-4 w-4 rounded border-outline-variant text-primary focus:ring-primary"
                        type="checkbox"
                      />
                      <span className="text-sm group-hover:text-primary">{filter}</span>
                    </label>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedId(filteredAnnouncements[0]?.id ?? null)}
                className="mt-1 w-full rounded-lg bg-primary py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Appliquer
              </button>
              <button
                type="button"
                onClick={resetFilters}
                className="w-full text-sm font-semibold text-outline transition-colors hover:text-primary"
              >
                Réinitialiser
              </button>
            </div>
          </div>
          </div>
        </aside>

        <section className="min-w-0 flex-1">
          <div className="mb-5 flex flex-col items-start justify-between gap-3 md:flex-row md:items-center">
            <div>
              <h1 className="text-3xl font-semibold text-primary md:text-[32px] md:leading-10">Dons &amp; Besoins Fortimel</h1>
              <p className="mt-1 text-base text-on-surface-variant md:text-lg">Entraide communautaire pour les compléments nutritionnels.</p>
            </div>

            <div className="flex overflow-x-auto rounded-full border border-outline-variant/30 bg-surface-container-low p-1 scrollbar-hide">
              {[
                { value: "all", label: "Tous" },
                { value: "need", label: "Demandes" },
                { value: "offer", label: "Offres" },
              ].map((item) => {
                const active = tab === item.value;

                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setTab(item.value as TabValue)}
                    className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                      active ? "bg-white text-primary shadow-sm" : "text-on-surface-variant hover:text-primary"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedAnnouncement ? (
            <div className="mb-6 rounded-[1.25rem] border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-[0_10px_24px_rgba(15,82,186,0.05)]">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <span className="material-symbols-outlined text-[24px]">{getTypeMeta(selectedAnnouncement).icon}</span>
                  </div>
                  <div>
                    <div className="flex flex-wrap gap-2">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getTypeMeta(selectedAnnouncement).badgeClass}`}>
                        {getTypeMeta(selectedAnnouncement).label}
                      </span>
                      <span className="inline-flex rounded-full bg-secondary-container px-3 py-1 text-xs font-semibold text-on-secondary-container">
                        {selectedAnnouncement.product?.name ?? "Produit non précisé"}
                      </span>
                      <span className="inline-flex rounded-full bg-surface-container-high px-3 py-1 text-xs font-semibold text-on-surface-variant">
                        {selectedAnnouncement.remaining_quantity != null && selectedAnnouncement.quantity != null
                          ? `${selectedAnnouncement.remaining_quantity} / ${selectedAnnouncement.quantity} disponible${selectedAnnouncement.remaining_quantity > 1 ? "s" : ""}`
                          : (selectedAnnouncement.quantity ?? "Quantité non précisée")
                        }
                      </span>
                    </div>
                    <h2 className="mt-3 text-2xl font-bold text-on-surface">
                      {selectedAnnouncement.product?.name ?? (selectedAnnouncement.type === "need" ? "Besoin Fortimel" : "Offre de transport")}
                    </h2>
                    <p className="mt-2 max-w-3xl text-sm leading-6 text-on-surface-variant md:text-base">
                      {selectedAnnouncement.message ?? "Aucune description ajoutée pour cette annonce."}
                    </p>
                  </div>
                </div>

                <div className="grid min-w-0 gap-2 text-sm text-on-surface-variant md:text-right">
                  <div className="flex items-center gap-2 md:justify-end">
                    <span className="material-symbols-outlined text-[18px]">calendar_today</span>
                    {formatRelativeTime(selectedAnnouncement.created_at)}
                  </div>
                  <div className="flex items-center gap-2 md:justify-end">
                    <span className="material-symbols-outlined text-[18px]">{selectedAnnouncement.type === "offer" ? "flight_takeoff" : "calendar_month"}</span>
                    {formatTravelDate(selectedAnnouncement.travel_date)}
                  </div>
                </div>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl bg-surface-container-low px-4 py-3">
                  <p className="text-xs uppercase tracking-[0.14em] text-on-surface-variant">Wilaya</p>
                  <p className="mt-1 font-semibold text-on-surface">{selectedAnnouncement.wilaya ?? "Non précisée"}</p>
                </div>
                <div className="rounded-xl bg-surface-container-low px-4 py-3">
                  <p className="text-xs uppercase tracking-[0.14em] text-on-surface-variant">Daïra</p>
                  <p className="mt-1 font-semibold text-on-surface">{selectedAnnouncement.daira ?? "Non précisée"}</p>
                </div>
                <div className="rounded-xl bg-surface-container-low px-4 py-3">
                  <p className="text-xs uppercase tracking-[0.14em] text-on-surface-variant">Auteur</p>
                  <p className="mt-1 font-semibold text-on-surface">{selectedAnnouncement.user?.name ?? "Anonyme"}</p>
                </div>
                <div className="rounded-xl bg-surface-container-low px-4 py-3">
                  <p className="text-xs uppercase tracking-[0.14em] text-on-surface-variant">Ville</p>
                  <p className="mt-1 font-semibold text-on-surface">{selectedAnnouncement.user?.city ?? "Non précisée"}</p>
                </div>
              </div>
            </div>
          ) : null}

          {filteredAnnouncements.length ? (
            <div className="grid gap-6 lg:grid-cols-2">
              {filteredAnnouncements.map((announcement) => {
                const meta = getTypeMeta(announcement);
                const authorName = announcement.user?.name ?? "Anonyme";
                const authorCity = announcement.user?.city ?? "Ville à préciser";
                const productFlavor = announcement.product?.name?.includes("(") ? announcement.product.name.match(/\(([^)]+)\)/)?.[1] : null;
                const detailHref = `/announcements/${announcement.id}`;

                return (
                  <article
                    key={announcement.id}
                    className="group overflow-hidden rounded-xl border border-outline-variant/30 bg-surface-container-lowest transition hover:shadow-md"
                  >
                    <Link href={detailHref} className="block p-5">
                      <div className="mb-3 flex items-start justify-between gap-3">
                        <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}>
                          <span className="material-symbols-outlined text-[14px]">{meta.icon}</span>
                          {meta.label}
                        </span>
                        <span className="shrink-0 text-xs text-on-surface-variant">{formatTravelDate(announcement.travel_date)}</span>
                      </div>

                      <h3 className="text-lg font-bold text-on-surface">
                        {announcement.product?.name ?? (announcement.type === "need" ? "Besoin Fortimel" : "Offre de transport")}
                      </h3>

                      {announcement.remaining_quantity != null && announcement.quantity != null && (
                        <div className="mt-1.5 flex items-center gap-1 text-sm">
                          <span className={`material-symbols-outlined text-[16px] ${announcement.remaining_quantity === 0 ? "text-error" : "text-primary"}`}>
                            {announcement.remaining_quantity === 0 ? "inventory_2" : "inventory"}
                          </span>
                          <span className={announcement.remaining_quantity === 0 ? "font-semibold text-error" : "text-on-surface-variant"}>
                            {announcement.remaining_quantity === 0
                              ? "Entièrement réservé"
                              : `${announcement.remaining_quantity} / ${announcement.quantity} disponible${announcement.remaining_quantity > 1 ? "s" : ""}`
                            }
                          </span>
                        </div>
                      )}

                      <div className="mt-2 flex items-center gap-1.5 text-sm text-on-surface-variant">
                        <span className="material-symbols-outlined text-[16px]">location_on</span>
                        {announcement.wilaya ?? "Wilaya à préciser"}
                        {announcement.daira ? ` • ${announcement.daira}` : ""}
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-outline-variant/10 pt-3">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-container-high text-[11px] font-bold text-primary">
                            {getInitials(authorName)}
                          </span>
                          <span className="font-medium text-on-surface">{authorName}</span>
                        </div>
                        <span className="text-sm font-semibold text-primary group-hover:underline">
                          Voir l&apos;annonce →
                        </span>
                      </div>
                    </Link>
                  </article>
                );
              })}
            </div>
          ) : announcements.length ? (
            <div className="rounded-[1.5rem] border border-dashed border-outline-variant/40 bg-surface-container-lowest px-6 py-12 text-center">
              <p className="text-lg font-semibold text-primary">Aucune annonce ne correspond à vos critères</p>
              <p className="mx-auto mt-2 max-w-2xl text-base text-on-surface-variant">
                Ajustez les filtres ou revenez à l&apos;ensemble des annonces.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-6 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Réinitialiser
              </button>
            </div>
          ) : (
            <div className="rounded-[1.5rem] border border-dashed border-outline-variant/40 bg-surface-container-lowest px-6 py-12 text-center">
              <p className="text-lg font-semibold text-primary">Aucune annonce pour le moment</p>
              <p className="mx-auto mt-2 max-w-2xl text-base text-on-surface-variant">
                Les premières annonces apparaîtront ici dès qu&apos;elles seront publiées.
              </p>
            </div>
          )}
        </section>

        <aside className="w-full xl:w-80">
          <div className="sticky top-24 rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-primary">Détails</h2>
              <span className="material-symbols-outlined text-outline">info</span>
            </div>

            {selectedAnnouncement ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-xl bg-surface-container-low p-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <span className="material-symbols-outlined text-[24px]">{getTypeMeta(selectedAnnouncement).icon}</span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-on-surface-variant">Aperçu détaillé</p>
                    <h3 className="mt-1 text-lg font-bold text-on-surface">{selectedAnnouncement.product?.name ?? "Annonce"}</h3>
                    <p className="mt-1 text-sm text-on-surface-variant">{selectedAnnouncement.message ?? "Aucune description fournie."}</p>
                  </div>
                </div>

                <div className="grid gap-3 text-sm">
                  <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.14em] text-on-surface-variant">Auteur</p>
                    <p className="mt-1 font-semibold text-on-surface">{selectedAnnouncement.user?.name ?? "Anonyme"}</p>
                  </div>
                  <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.14em] text-on-surface-variant">Localisation</p>
                    <p className="mt-1 font-semibold text-on-surface">
                      {selectedAnnouncement.wilaya ?? "Wilaya à préciser"} {selectedAnnouncement.daira ? `• ${selectedAnnouncement.daira}` : ""}
                    </p>
                  </div>
                  <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.14em] text-on-surface-variant">Ville</p>
                    <p className="mt-1 font-semibold text-on-surface">{selectedAnnouncement.user?.city ?? "Ville à préciser"}</p>
                  </div>
                  <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.14em] text-on-surface-variant">{selectedAnnouncement.type === "offer" ? "Date du voyage" : "Date limite"}</p>
                    <p className="mt-1 font-semibold text-on-surface">{formatTravelDate(selectedAnnouncement.travel_date)}</p>
                  </div>
                  <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.14em] text-on-surface-variant">Quantité</p>
                    <p className={`mt-1 font-semibold ${selectedAnnouncement.remaining_quantity != null && selectedAnnouncement.remaining_quantity === 0 ? "text-error" : "text-on-surface"}`}>
                      {selectedAnnouncement.remaining_quantity != null && selectedAnnouncement.quantity != null
                        ? `${selectedAnnouncement.remaining_quantity} / ${selectedAnnouncement.quantity}`
                        : (selectedAnnouncement.quantity ?? "Non précisée")
                      }
                      {selectedAnnouncement.remaining_quantity != null && selectedAnnouncement.remaining_quantity === 0 && (
                        <span className="ml-2 text-xs font-semibold uppercase">Réservé</span>
                      )}
                    </p>
                  </div>
                </div>

                <button type="button" className="w-full rounded-lg bg-primary py-3 text-sm font-semibold text-white transition hover:opacity-90">
                  Contacter
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-outline-variant/40 bg-surface-container-low px-4 py-8 text-center text-sm text-on-surface-variant">
                Sélectionnez une annonce pour afficher ses détails.
              </div>
            )}
          </div>
        </aside>
      </main>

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
              <li><Link className="transition-colors hover:text-secondary" href="/">Accueil</Link></li>
              <li><Link className="transition-colors hover:text-secondary" href="/announcements">Annonces Fortimel</Link></li>
              <li><a className="transition-colors hover:text-secondary" href="#">Publier</a></li>
            </ul>
          </div>

          <div>
            <h5 className="mb-4 font-bold text-primary">Légal</h5>
            <ul className="space-y-3 text-on-surface-variant">
              <li><a className="transition-colors hover:text-secondary" href="#">Mentions légales</a></li>
              <li><a className="transition-colors hover:text-secondary" href="#">Confidentialité</a></li>
            </ul>
          </div>

          <div>
            <h5 className="mb-4 font-bold text-primary">Contact</h5>
            <p className="text-sm text-on-surface-variant">entraide@lescalemedicale.dz</p>
            <div className="mt-2 flex gap-4">
              <span className="material-symbols-outlined cursor-pointer text-on-surface-variant hover:text-primary">social_leaderboard</span>
              <span className="material-symbols-outlined cursor-pointer text-on-surface-variant hover:text-primary">share</span>
            </div>
          </div>
        </div>
      </footer>
      <MobileNav user={user} />
    </main>
  );
}