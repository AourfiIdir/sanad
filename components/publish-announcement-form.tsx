"use client";

import Link from "next/link";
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

type WilayaOption = {
  code: number;
  name: string;
};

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
  const [wilayasList, setWilayasList] = useState<WilayaOption[]>([]);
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
    wilaya: "Alger",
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

    const loadWilayas = async () => {
      const { data, error: wilayasError } = await supabase
        .from("wilayas")
        .select("code, name")
        .order("code");

      if (!active) {
        return;
      }

      if (wilayasError) {
        setError(wilayasError.message);
        return;
      }

      setWilayasList((data ?? []) as WilayaOption[]);
    };

    void loadProducts();
    void loadWilayas();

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
    <form className="space-y-5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-5 md:p-8" onSubmit={handleSubmit}>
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
              <div className={`flex h-full flex-col items-center rounded-xl border-2 p-5 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary/55 text-center transition-all ${
                active
                  ? intent === "offer"
                    ? "border-primary bg-primary-container/50"
                    : "border-hope-urgent bg-hope-urgent-container/50"
                  : "border-outline-variant hover:border-secondary/50"
              }`}>
                <span aria-hidden="true" className={`material-symbols-outlined mb-2 text-[28px] ${intent === "offer" ? "text-primary" : "text-hope-urgent"}`}>
                  {intent === "offer" ? "volunteer_activism" : "favorite"}
                </span>
                <span className="font-semibold text-on-surface">{intentLabels[intent]}</span>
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
            {wilayasList.map((wilaya) => (
              <option key={wilaya.code} value={wilaya.name}>
                {String(wilaya.code).padStart(2, "0")} - {wilaya.name}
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

      <label className="block space-y-2">
        <span className="block text-sm font-semibold text-on-surface-variant">Description libre (détails, urgence...)</span>
        <textarea
          className="min-h-28 w-full rounded-lg border border-outline-variant bg-surface p-4"
          placeholder="Précisez ici toute information utile pour les bénéficiaires ou donateurs..."
          rows={4}
          value={formState.description}
          onChange={(event) => updateField("description", event.target.value)}
        />
        <span className="block text-sm leading-6 text-on-surface-variant">
          Votre annonce est publique : n&apos;écrivez ni diagnostic, ni nom de patient, ni numéro de téléphone.
        </span>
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

      {formState.intent === "need" ? (
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-outline-variant p-4">
          <input required type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-primary" />
          <span className="text-sm leading-6 text-on-surface-variant">
            J&apos;accepte que cette demande soit publique, même si elle peut révéler une information de santé. Si je
            publie pour un proche, j&apos;ai son accord.{" "}
            <Link className="font-semibold text-primary underline underline-offset-4" href="/confidentialite" target="_blank">
              Confidentialité
            </Link>
          </span>
        </label>
      ) : null}

      {error ? <p className="rounded-lg border border-error-container bg-error-container px-4 py-3 text-sm text-on-error-container">{error}</p> : null}
      {success ? <p className="rounded-lg border border-secondary-container bg-secondary-container/15 px-4 py-3 text-sm text-on-secondary-container">{success}</p> : null}

      {!canSubmit ? (
        <p className="rounded-lg border border-outline-variant/60 bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">
          Connectez-vous pour publier votre annonce.
        </p>
      ) : null}

      <div className="flex justify-center pt-2">
        <button
          className="inline-flex items-center justify-center gap-3 rounded-lg bg-primary px-8 py-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          disabled={!canSubmit || isPending}
          type="submit"
        >
          <span>Publier l&apos;annonce</span>
          
        </button>
      </div>
    </form>
  );
}