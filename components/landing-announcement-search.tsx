"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type AnnouncementType = "offer" | "need";

type WilayaOption = {
  code: number;
  name: string;
};

// Someone looking for Fortimel wants to see offers; a helper wants to see requests.
const typeLabels: Record<AnnouncementType, string> = {
  offer: "Je cherche du Fortimel",
  need: "Je veux aider",
};

export function LandingAnnouncementSearch() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [announcementType, setAnnouncementType] = useState<AnnouncementType>("offer");
  const [destinationWilaya, setDestinationWilaya] = useState("");
  const [wilayasList, setWilayasList] = useState<WilayaOption[]>([]);

  useEffect(() => {
    let active = true;

    const loadWilayas = async () => {
      const { data } = await supabase
        .from("wilayas")
        .select("code, name")
        .order("code");

      if (active) {
        setWilayasList((data ?? []) as WilayaOption[]);
      }
    };

    void loadWilayas();

    return () => {
      active = false;
    };
  }, [supabase]);

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const params = new URLSearchParams();
    if (destinationWilaya) {
      params.set("wilaya", destinationWilaya);
    }
    params.set("type", announcementType);

    router.push(`/announcements?${params.toString()}`);
  };

  return (
    <form className="mt-8 max-w-xl rounded-2xl border border-outline-variant/60 bg-surface-container-low p-3 md:p-4" onSubmit={onSubmit}>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface-container-high p-1">
        {(["offer", "need"] as AnnouncementType[]).map((type) => {
          const active = announcementType === type;

          return (
            <button
              key={type}
              type="button"
              aria-pressed={active}
              onClick={() => setAnnouncementType(type)}
              className={`rounded-md px-2 py-2.5 text-sm font-semibold transition-colors sm:text-[15px] ${
                active ? "bg-surface text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {typeLabels[type]}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
        <select
          aria-label="Wilaya"
          className="h-12 w-full min-w-0 rounded-lg border border-outline-variant bg-surface px-3 text-base text-on-surface"
          value={destinationWilaya}
          onChange={(event) => setDestinationWilaya(event.target.value)}
        >
          <option value="">Toutes les wilayas</option>
          {wilayasList.map((wilaya) => (
            <option key={wilaya.code} value={wilaya.name}>
              {String(wilaya.code).padStart(2, "0")} - {wilaya.name}
            </option>
          ))}
        </select>

        <button
          className="h-12 shrink-0 rounded-lg bg-primary px-6 font-semibold text-on-primary transition-colors hover:bg-primary-hover"
          type="submit"
        >
          Voir les annonces
        </button>
      </div>
    </form>
  );
}
