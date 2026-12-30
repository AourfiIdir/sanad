"use client";

import { useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { MobileNav } from "@/components/mobile-nav";
import { AnnouncementCard, type AnnouncementPreview } from "@/components/announcement-card";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export type { AnnouncementPreview };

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

  const resetFilters = () => {
    setTab("all");
    setSearchTerm("");
    setWilaya("");
    setCommune("");
    setProductTypes([]);
    setFlavors([]);
  };

  return (
    <div className="flex min-h-screen flex-col pb-16 lg:pb-0">
      <SiteHeader user={user} />

      <main className="mx-auto w-full flex max-w-[1280px] flex-col gap-6 px-4 py-6 md:px-6 xl:flex-row xl:px-8 xl:py-8">
        <aside className="w-full flex-shrink-0 xl:w-72">
          <div className="xl:hidden mb-3">
            <button
              type="button"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen(!filtersOpen)}
              className="flex w-full items-center justify-between rounded-xl border border-outline-variant/60 bg-surface-container-lowest px-4 py-3 text-sm font-semibold text-primary shadow-sm"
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
          <div className="sticky top-24 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-5">
            <div className="mb-5 hidden items-center justify-between xl:flex">
              <h2 className="text-xl font-semibold text-on-surface">Filtres</h2>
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
                onClick={() => setFiltersOpen(false)}
                className="mt-1 w-full xl:hidden rounded-lg bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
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
              <h1 className="text-3xl font-bold tracking-tight text-on-surface md:text-4xl">Annonces Fortimel</h1>
              <p className="mt-1 text-base text-on-surface-variant md:text-lg">{filteredAnnouncements.length} annonce{filteredAnnouncements.length > 1 ? "s" : ""} d&apos;entraide</p>
            </div>

            <div className="flex rounded-lg bg-surface-container-high p-1">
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
                    aria-pressed={active}
                    className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
                      active ? "bg-white text-primary shadow-sm" : "text-on-surface-variant hover:text-primary"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredAnnouncements.length ? (
            <div className="grid gap-5 md:grid-cols-2">
              {filteredAnnouncements.map((announcement) => (
                <AnnouncementCard key={announcement.id} announcement={announcement} />
              ))}
            </div>
          ) : announcements.length ? (
            <div className="rounded-2xl border border-solid border-outline-variant/60 bg-surface-container-lowest px-6 py-12 text-center">
              <p className="text-lg font-semibold text-on-surface">Aucune annonce ne correspond à vos critères</p>
              <p className="mx-auto mt-2 max-w-2xl text-base text-on-surface-variant">
                Ajustez les filtres ou revenez à l&apos;ensemble des annonces.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-6 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                Réinitialiser
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-solid border-outline-variant/60 bg-surface-container-lowest px-6 py-12 text-center">
              <p className="text-lg font-semibold text-on-surface">Aucune annonce pour le moment</p>
              <p className="mx-auto mt-2 max-w-2xl text-base text-on-surface-variant">
                Les premières annonces apparaîtront ici dès qu&apos;elles seront publiées.
              </p>
            </div>
          )}
        </section>

      </main>

      <SiteFooter />
      <MobileNav user={user} />
    </div>
  );
}
