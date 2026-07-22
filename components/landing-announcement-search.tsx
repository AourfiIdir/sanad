"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type AnnouncementType = "offer" | "need";

type WilayaOption = {
  code: number;
  name: string;
};

const typeLabels: Record<AnnouncementType, string> = {
  offer: "Offrir un trajet",
  need: "Demander du Fortimel",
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

    if (!destinationWilaya) {
      return;
    }

    const params = new URLSearchParams();
    params.set("wilaya", destinationWilaya);
    params.set("type", announcementType);

    router.push(`/announcements?${params.toString()}`);
  };

  return (
    <form className="mt-8 overflow-hidden rounded-[1.5rem] border border-outline-variant/30 bg-surface-container-lowest shadow-[0_12px_30px_rgba(15,82,186,0.12)]" onSubmit={onSubmit}>
      <div className="flex border-b border-outline-variant/20">
        {(["offer", "need"] as AnnouncementType[]).map((type) => {
          const active = announcementType === type;

          return (
            <button
              key={type}
              type="button"
              onClick={() => setAnnouncementType(type)}
              className={`flex-1 border-b-2 px-4 py-4 text-sm font-semibold transition-colors ${
                active ? "border-primary bg-primary/5 text-primary" : "border-transparent text-on-surface-variant hover:bg-surface-container-low"
              }`}
            >
              {typeLabels[type]}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 p-3 md:flex-row md:items-stretch">
        <label className="flex min-h-14 flex-1 items-center gap-2 rounded-lg border border-outline-variant/50 bg-surface-container-low px-3">
          
          <select
            className="w-full bg-transparent py-3 text-base outline-none"
            value={destinationWilaya}
            onChange={(event) => setDestinationWilaya(event.target.value)}
          >
            <option value="">Choisir la wilaya de destination</option>
            {wilayasList.map((wilaya) => (
              <option key={wilaya.code} value={wilaya.name}>
                {wilaya.name}
              </option>
            ))}
          </select>
        </label>

        <button
          className="rounded-lg bg-primary px-6 py-4 text-sm font-semibold text-on-primary transition hover:shadow-[0_10px_24px_rgba(15,82,186,0.24)] disabled:cursor-not-allowed disabled:opacity-60"
          disabled={!destinationWilaya}
          type="submit"
        >
          Rechercher
        </button>
      </div>
    </form>
  );
}