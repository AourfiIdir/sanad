"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";

type AuthPanelProps = {
  initialUser: User | null;
  variant?: "card" | "header";
  className?: string;
  title?: string;
};

export function AuthPanel({ initialUser, variant = "card", className, title }: AuthPanelProps) {
  const router = useRouter();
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

      // "No session" is the normal state for a visitor, not an error to show.
      if (error && error.name !== "AuthSessionMissingError") {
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
    router.refresh();
  };

  const onPrimaryAction = user ? signOut : signInWithGoogle;

  if (variant === "header") {
    return (
      <div className={className}>
        <button
          type="button"
          onClick={onPrimaryAction}
          disabled={isPending}
          aria-label={user ? "Se déconnecter" : undefined}
          className="inline-flex h-10 min-w-10 items-center justify-center whitespace-nowrap rounded-lg border border-outline-variant bg-surface px-2 sm:px-4 text-sm font-semibold text-on-surface transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {user ? (
            <>
              <span aria-hidden="true" className="material-symbols-outlined text-[20px] sm:hidden">logout</span>
              <span className="hidden sm:inline">Se déconnecter</span>
            </>
          ) : (
            "Se connecter"
          )}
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
    <div className={`w-full max-w-md rounded-2xl border border-outline-variant/60 bg-surface p-6 sm:p-8 ${className ?? ""}`}>
      <h1 className="text-2xl font-bold tracking-tight text-on-surface">
        {user ? "Vous êtes connecté" : title ?? "Connectez-vous pour continuer"}
      </h1>
      <p className="mt-2 leading-7 text-on-surface-variant">
        {user
          ? user.email ?? "Votre session est active."
          : "Utilisez votre compte Google. Votre e-mail et votre numéro ne sont jamais affichés publiquement."}
      </p>

      {error ? (
        <p role="alert" className="mt-4 rounded-lg bg-error-container px-4 py-3 text-sm text-on-error-container">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={onPrimaryAction}
        disabled={isPending}
        className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-lg bg-primary px-5 font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {user ? "Se déconnecter" : "Continuer avec Google"}
      </button>

      {!user ? (
        <p className="mt-4 text-sm leading-6 text-on-surface-variant">
          En continuant, vous acceptez les{" "}
          <Link className="font-semibold text-primary underline underline-offset-4" href="/mentions-legales#regles">règles d&apos;utilisation</Link>{" "}
          et la{" "}
          <Link className="font-semibold text-primary underline underline-offset-4" href="/confidentialite">politique de confidentialité</Link>.
        </p>
      ) : null}
    </div>
  );
}
