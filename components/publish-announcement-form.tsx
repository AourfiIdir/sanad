"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";

type PublishIntent = "offer" | "need";

type PublishAnnouncementFormProps = {
  initialIntent?: PublishIntent;
  initialUser: User | null;
};

type FormState = {
  intent: PublishIntent;
  productName: string;
  flavor: string;
  quantity: string;
  expiryDate: string;
  date: string;
  wilaya: string;
  commune: string;
  description: string;
};

type ProductOption = {
  id: string;
  name: string;
  category: string | null;
};

const wilayas = [
  "01 - Adrar",
  "02 - Chlef",
  "03 - Laghouat",
  "04 - Oum El Bouaghi",
  "05 - Batna",
  "06 - Béjaïa",
  "07 - Biskra",
  "08 - Béchar",
  "09 - Blida",
  "10 - Bouira",
  "11 - Tamanrasset",
  "12 - Tébessa",
  "13 - Tlemcen",
  "14 - Tiaret",
  "15 - Tizi Ouzou",
  "16 - Alger",
  "17 - Djelfa",
  "18 - Jijel",
  "19 - Sétif",
  "20 - Saïda",
  "21 - Skikda",
  "22 - Sidi Bel Abbès",
  "23 - Annaba",
  "24 - Guelma",
  "25 - Constantine",
  "26 - Médéa",
  "27 - Mostaganem",
  "28 - M'Sila",
  "29 - Mascara",
  "30 - Ouargla",
  "31 - Oran",
  "32 - El Bayadh",
  "33 - Illizi",
  "34 - Bordj Bou Arréridj",
  "35 - Boumerdès",
  "36 - El Tarf",
  "37 - Tindouf",
  "38 - Tissemsilt",
  "39 - El Oued",
  "40 - Khenchela",
  "41 - Souk Ahras",
  "42 - Tipaza",
  "43 - Mila",
  "44 - Aïn Defla",
  "45 - Naâma",
  "46 - Aïn Témouchent",
  "47 - Ghardaïa",
  "48 - Relizane",
  "49 - El M'Ghair",
  "50 - El Meniaa",
] as const;

const flavorOptions = ["Vanille", "Chocolat", "Fraise", "Neutre", "Abricot", "Moka"] as const;

const intentLabels: Record<PublishIntent, string> = {
  offer: "Proposer un don",
  need: "Exprimer un besoin",
};

const intentDescriptions: Record<PublishIntent, string> = {
  offer: "Je souhaite publier un surplus de Fortimel pour aider un patient.",
  need: "Je souhaite publier un besoin pour un patient ou une famille.",
};

export function PublishAnnouncementForm({ initialIntent = "offer", initialUser }: PublishAnnouncementFormProps) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [formState, setFormState] = useState<FormState>({
    intent: initialIntent,
    productName: "",
    flavor: flavorOptions[0],
    quantity: "",
    expiryDate: "",
    date: "",
    wilaya: "16 - Alger",
    commune: "",
    description: "",
  });

  const canSubmit = Boolean(initialUser);

  const guidanceText = useMemo(() => intentDescriptions[formState.intent], [formState.intent]);

  useEffect(() => {
    let active = true;

    const loadProducts = async () => {
      const { data, error: productsError } = await supabase
        .from("products")
        .select("id, name, category")
        .order("name");

      if (!active) {
        return;
      }

      if (productsError) {
        setError(productsError.message);
        return;
      }

      const nextProducts = (data ?? []) as ProductOption[];
      setProducts(nextProducts);

      setFormState((current) => {
        if (current.productName && nextProducts.some((product) => product.name === current.productName)) {
          return current;
        }

        return {
          ...current,
          productName: nextProducts[0]?.name ?? "",
        };
      });
    };

    void loadProducts();

    return () => {
      active = false;
    };
  }, [supabase]);

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setFormState((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!initialUser) {
      setError("Veuillez vous connecter avant de publier une annonce.");
      return;
    }

    startTransition(async () => {
      const selectedProduct = products.find((product) => product.name === formState.productName);

      if (!selectedProduct) {
        setError("Produit introuvable, veuillez réessayer.");
        return;
      }

      const announcementPayload = {
        type: formState.intent,
        quantity: formState.quantity ? Number(formState.quantity) : null,
        wilaya: formState.wilaya,
        daira: formState.commune,
        travel_date: formState.date || null,
        message: [
          formState.description,
          `Produit: ${formState.productName}`,
          `Saveur: ${formState.flavor}`,
          formState.expiryDate ? `Date d'expiration: ${formState.expiryDate}` : null,
        ]
          .filter(Boolean)
          .join("\n"),
        product_id: selectedProduct.id,
        user_id: initialUser.id,
      };

      const { error: announcementError } = await supabase.from("announcements").insert(announcementPayload);

      if (announcementError) {
        setError(announcementError.message);
        return;
      }

      setSuccess("Annonce publiée avec succès.");
      router.push(`/announcements?type=${formState.intent}&wilaya=${encodeURIComponent(formState.wilaya)}`);
      router.refresh();
    });
  };

  return (
    <form className="space-y-5 rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-sm md:p-8" onSubmit={handleSubmit}>
      <div className="grid grid-cols-2 gap-4">
        {(["offer", "need"] as PublishIntent[]).map((intent) => {
          const active = formState.intent === intent;

          return (
            <label key={intent} className="group cursor-pointer">
              <input
                checked={active}
                className="peer sr-only"
                name="intent"
                onChange={() => updateField("intent", intent)}
                type="radio"
                value={intent}
              />
              <div className={`flex flex-col items-center rounded-xl border-2 p-5 text-center transition-all ${
                active
                  ? intent === "offer"
                    ? "border-secondary bg-secondary-container/10"
                    : "border-primary bg-primary-container/10"
                  : "border-outline-variant hover:border-secondary/50"
              }`}>
                <span className={`material-symbols-outlined mb-2 text-[32px] ${intent === "offer" ? "text-secondary" : "text-primary"}`}>
                  {intent === "offer" ? "volunteer_activism" : "handshake"}
                </span>
                <span className="text-sm font-semibold text-on-surface">{intentLabels[intent]}</span>
              </div>
            </label>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="space-y-2">
          <span className="block text-sm font-semibold text-on-surface-variant">Type de Fortimel</span>
          <select
            className="h-12 w-full rounded-lg border border-outline-variant bg-surface px-4 transition-all focus:border-secondary"
            value={formState.productName}
            onChange={(event) => updateField("productName", event.target.value)}
          >
            {products.map((option) => (
              <option key={option.id} value={option.name}>
                {option.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="block text-sm font-semibold text-on-surface-variant">Saveur</span>
          <select
            className="h-12 w-full rounded-lg border border-outline-variant bg-surface px-4 transition-all focus:border-secondary"
            value={formState.flavor}
            onChange={(event) => updateField("flavor", event.target.value)}
          >
            {flavorOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="block text-sm font-semibold text-on-surface-variant">Quantité (Unités/Bouteilles)</span>
          <input
            className="h-12 w-full rounded-lg border border-outline-variant bg-surface px-4"
            min="1"
            placeholder="Ex: 12"
            type="number"
            value={formState.quantity}
            onChange={(event) => updateField("quantity", event.target.value)}
          />
        </label>

        <label className="space-y-2">
          <span className="block text-sm font-semibold text-on-surface-variant">
            <span className="material-symbols-outlined mr-1 align-middle text-[18px] text-outline">calendar_today</span>
            Date d&apos;expiration du produit
          </span>
          <input
            className="h-12 w-full rounded-lg border border-outline-variant bg-surface px-4"
            type="date"
            value={formState.expiryDate}
            onChange={(event) => updateField("expiryDate", event.target.value)}
          />
        </label>

        {formState.intent === "offer" ? (
          <label className="space-y-2">
            <span className="block text-sm font-semibold text-on-surface-variant">
              <span className="material-symbols-outlined mr-1 align-middle text-[18px] text-secondary">flight_takeoff</span>
              Date du voyage
            </span>
            <input
              className="h-12 w-full rounded-lg border border-outline-variant bg-surface px-4"
              type="date"
              value={formState.date}
              onChange={(event) => updateField("date", event.target.value)}
            />
          </label>
        ) : (
          <label className="space-y-2">
            <span className="block text-sm font-semibold text-on-surface-variant">
              <span className="material-symbols-outlined mr-1 align-middle text-[18px] text-primary">calendar_month</span>
              Date limite de besoin
            </span>
            <input
              className="h-12 w-full rounded-lg border border-outline-variant bg-surface px-4"
              type="date"
              value={formState.date}
              onChange={(event) => updateField("date", event.target.value)}
            />
          </label>
        )}

        <label className="space-y-2">
          <span className="block text-sm font-semibold text-on-surface-variant">Wilaya (Algérie)</span>
          <select
            className="h-12 w-full rounded-lg border border-outline-variant bg-surface px-4 transition-all focus:border-secondary"
            value={formState.wilaya}
            onChange={(event) => updateField("wilaya", event.target.value)}
          >
            {wilayas.map((wilaya) => (
              <option key={wilaya} value={wilaya}>
                {wilaya}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-2">
          <span className="block text-sm font-semibold text-on-surface-variant">Commune / Quartier</span>
          <input
            className="h-12 w-full rounded-lg border border-outline-variant bg-surface px-4"
            placeholder="Ex: Kouba, Akbou, El Khroub..."
            type="text"
            value={formState.commune}
            onChange={(event) => updateField("commune", event.target.value)}
          />
        </label>
      </div>

      <label className="space-y-2">
        <span className="block text-sm font-semibold text-on-surface-variant">Description libre (Détails, urgence, contact additionnel...)</span>
        <textarea
          className="min-h-28 w-full rounded-lg border border-outline-variant bg-surface p-4"
          placeholder="Précisez ici toute information utile pour les bénéficiaires ou donateurs..."
          rows={4}
          value={formState.description}
          onChange={(event) => updateField("description", event.target.value)}
        />
      </label>

      <div className={`rounded-xl border p-4 ${formState.intent === "offer" ? "border-secondary-container bg-secondary-container/10" : "border-primary-fixed bg-primary-fixed/20"}`}>
        <div className="flex items-start gap-3">
          <span className={`material-symbols-outlined ${formState.intent === "offer" ? "text-secondary" : "text-primary"}`}>info</span>
          <div>
            <p className={`mb-1 text-sm font-semibold ${formState.intent === "offer" ? "text-on-secondary-container" : "text-on-primary-fixed-variant"}`}>
              Engagement de solidarité
            </p>
            <p className={`text-sm leading-relaxed ${formState.intent === "offer" ? "text-on-secondary-container/80" : "text-on-primary-fixed-variant/80"}`}>
              {guidanceText} La vente de dons est strictement interdite sur cette plateforme.
            </p>
          </div>
        </div>
      </div>

      {error ? <p className="rounded-lg border border-error-container bg-error-container px-4 py-3 text-sm text-on-error-container">{error}</p> : null}
      {success ? <p className="rounded-lg border border-secondary-container bg-secondary-container/15 px-4 py-3 text-sm text-on-secondary-container">{success}</p> : null}

      {!canSubmit ? (
        <p className="rounded-lg border border-outline-variant/30 bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">
          Connectez-vous pour publier votre annonce.
        </p>
      ) : null}

      <div className="flex justify-center pt-2">
        <button
          className="inline-flex items-center justify-center gap-3 rounded-full bg-primary px-8 py-4 text-sm font-semibold text-on-primary shadow-md transition hover:bg-primary-container hover:shadow-xl active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={!canSubmit || isPending}
          type="submit"
        >
          <span>Publier l&apos;annonce</span>
          <span className="material-symbols-outlined text-[20px]">send</span>
        </button>
      </div>
    </form>
  );
}