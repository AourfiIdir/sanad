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

    const redirectTo = `${window.location.origin}/auth/callback`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
      },
    });

    if (error) {
      setError(error.message);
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
    <div className={`w-full max-w-md rounded-[1.5rem] border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,23,42,0.08)] sm:p-8 ${className ?? ""}`}>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
          Authentication
        </p>
        <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
          {user ? "You are signed in" : "Sign in to continue"}
        </h2>
        <p className="text-sm leading-6 text-slate-600">
          {user
            ? "The session was restored from Supabase and is ready for server-side reads."
            : "Connect Google sign-in in the Supabase dashboard, then use this button to start the OAuth flow."}
        </p>
      </div>

      <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
        {user ? (
          <div className="space-y-2">
            <p className="font-medium text-slate-950">{user.email ?? user.id}</p>
            <p>Provider: {user.app_metadata.provider ?? "google"}</p>
          </div>
        ) : (
          <p>No active session yet.</p>
        )}
      </div>

      {error ? (
        <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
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
            Sign out
          </button>
        ) : (
          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={isPending}
            className="inline-flex h-12 items-center justify-center rounded-full bg-slate-950 px-5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Continue with Google
          </button>
        )}
        <p className="text-xs leading-5 text-slate-500">
          Redirect URI used by the app: /auth/callback.
        </p>
      </div>
    </div>
  );
}