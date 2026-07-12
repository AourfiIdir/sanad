"use client";

import { useEffect, useState, useTransition } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";

type AuthPanelProps = {
  initialUser: User | null;
  variant?: "card" | "header";
  className?: string;
};

export function AuthPanel({ initialUser, variant = "card", className }: AuthPanelProps) {
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState<User | null>(initialUser);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const getRedirectTo = () => {
    const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL?.trim();

    if (configuredOrigin) {
      return `${configuredOrigin.replace(/\/$/, "")}/auth/callback`;
    }

    return `${window.location.origin}/auth/callback`;
  };

  useEffect(() => {
    let active = true;

    supabase.auth.getUser().then(({ data, error }) => {
      if (!active) {
        return;
      }

      if (error) {
        setError(error.message);
        return;
      }

      setUser(data.user);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      startTransition(() => {
        setUser(session?.user ?? null);
      });
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const signInWithGoogle = async () => {
    setError(null);

    const redirectTo = getRedirectTo();

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
        },
      });

      if (error) {
        setError(`${error.message} (callback: ${redirectTo})`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Échec de la connexion Google.";
      setError(`${message} (callback: ${redirectTo})`);
    }
  };

  const signOut = async () => {
    setError(null);

    const { error } = await supabase.auth.signOut();

    if (error) {
      setError(error.message);
      return;
    }

    setUser(null);
  };

  const onPrimaryAction = user ? signOut : signInWithGoogle;

  if (variant === "header") {
    return (
      <div className={className}>
        <button
          type="button"
          onClick={onPrimaryAction}
          disabled={isPending}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {user ? "Se déconnecter" : "Se connecter"}
        </button>
        {error ? (
          <p className="mt-2 max-w-56 text-right text-xs leading-5 text-error">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className={`w-full max-w-md rounded-[1.5rem] border border-outline-variant/30 bg-surface-container-lowest p-6 shadow-[0_10px_24px_rgba(15,82,186,0.05)] sm:p-8 ${className ?? ""}`}>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-on-surface-variant">
          Authentification
        </p>
        <h2 className="text-2xl font-semibold tracking-tight text-on-surface">
          {user ? "Vous êtes connecté" : "Connectez-vous pour continuer"}
        </h2>
        <p className="text-sm leading-6 text-on-surface-variant">
          {user
            ? "Votre session est active et prête pour une utilisation."
            : "Connectez votre compte Google pour accéder à toutes les fonctionnalités."}
        </p>
      </div>

      <div className="mt-6 rounded-2xl bg-surface-container-low p-4 text-sm text-on-surface">
        {user ? (
          <div className="space-y-2">
            <p className="font-medium text-on-surface">{user.email ?? user.id}</p>
            <p>Fournisseur : {user.app_metadata.provider ?? "google"}</p>
          </div>
        ) : (
          <p>Aucune session active.</p>
        )}
      </div>

      {error ? (
        <p className="mt-4 rounded-2xl border border-error-container bg-error-container px-4 py-3 text-sm text-on-error-container">
          {error}
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-3">
        {user ? (
          <button
            type="button"
            onClick={onPrimaryAction}
            disabled={isPending}
            className="inline-flex h-12 items-center justify-center rounded-full bg-slate-950 px-5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Se déconnecter
          </button>
        ) : (
          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={isPending}
            className="inline-flex h-12 items-center justify-center rounded-full bg-slate-950 px-5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Continuer avec Google
          </button>
        )}
        <p className="text-xs leading-5 text-on-surface-variant">
          Redirection via : /auth/callback.
        </p>
      </div>
    </div>
  );
}