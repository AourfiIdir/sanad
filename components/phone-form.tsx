"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";

type PhoneFormProps = {
  user: User;
  redirectTo: string;
};

export function PhoneForm({ user, redirectTo }: PhoneFormProps) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const cleaned = phone.replace(/[\s\-().]/g, "");

    if (!/^\d{10}$/.test(cleaned)) {
      setError("Le numéro doit contenir exactement 10 chiffres.");
      return;
    }

    startTransition(async () => {
      const { error: updateError } = await supabase
        .from("users")
        .update({ phone: cleaned })
        .eq("id", user.id);

      if (updateError) {
        setError("Une erreur est survenue. Veuillez réessayer.");
        return;
      }

      router.push(redirectTo);
      router.refresh();
    });
  };

  const handleSkip = () => {
    router.push(redirectTo);
  };

  return (
    <div className="w-full max-w-md rounded-[1.5rem] border border-outline-variant/30 bg-surface-container-lowest p-6 shadow-[0_10px_24px_rgba(15,82,186,0.05)] sm:p-8">
      <div className="mb-6 flex justify-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
          <span className="material-symbols-outlined text-[32px]">phone</span>
        </div>
      </div>

      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-on-surface">
          Ajoutez votre numéro
        </h1>
        <p className="text-sm leading-6 text-on-surface-variant">
          Pour faciliter la coordination lors des échanges, vous pouvez nous communiquer votre numéro de téléphone.
        </p>
      </div>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
        <label className="space-y-2">
          <span className="block text-sm font-semibold text-on-surface-variant">
            Numéro de téléphone
          </span>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-on-surface-variant">
              <span className="material-symbols-outlined text-[20px]">smartphone</span>
            </span>
            <input
              className="h-12 w-full rounded-lg border border-outline-variant bg-surface py-2 pl-11 pr-4 text-on-surface outline-none transition-all focus:border-primary"
              maxLength={14}
              name="phone"
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0551234567"
              type="tel"
              value={phone}
            />
          </div>
        </label>

        {error ? (
          <p className="rounded-lg border border-error-container bg-error-container px-4 py-3 text-sm text-on-error-container">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-3 pt-2">
          <button
            className="inline-flex h-12 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-on-primary shadow-md transition hover:bg-primary-container hover:shadow-xl active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isPending || !phone.trim()}
            type="submit"
          >
            <span className="material-symbols-outlined mr-2 text-[18px]">check</span>
            Enregistrer
          </button>

          <button
            className="inline-flex h-12 items-center justify-center rounded-full border border-outline-variant bg-surface-container-low px-6 text-sm font-medium text-on-surface-variant transition hover:bg-surface-container active:scale-95"
            onClick={handleSkip}
            type="button"
          >
            Passer pour l&apos;instant
          </button>
        </div>
      </form>
    </div>
  );
}
