"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { CONTACT_EMAIL } from "@/lib/contact";
import { createClient } from "@/utils/supabase/client";

// Values are checked by the report_content function in the database.
const reasons = [
  { value: "money", label: "On me demande de l'argent" },
  { value: "scam", label: "Annonce fausse ou arnaque" },
  { value: "product", label: "Produit périmé, ouvert ou douteux" },
  { value: "abuse", label: "Propos déplacés ou harcèlement" },
  { value: "other", label: "Autre problème" },
];

type ReportButtonProps = { signedIn: boolean } & (
  | { announcementId: string; conversationId?: undefined }
  | { conversationId: string; announcementId?: undefined }
);

const triggerClass =
  "inline-flex min-h-10 items-center gap-1.5 rounded-lg text-sm font-semibold text-on-surface-variant transition-colors hover:text-error";

export function ReportButton({ signedIn, announcementId, conversationId }: ReportButtonProps) {
  const [supabase] = useState(() => createClient());
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const label = (
    <>
      <span aria-hidden="true" className="material-symbols-outlined text-[18px]">flag</span>
      Signaler
    </>
  );

  // Reports are tied to an account; visitors can still write to us.
  if (!signedIn) {
    const subject = encodeURIComponent("Signalement");
    const body = encodeURIComponent(`Annonce concernée : ${announcementId ?? conversationId}\n\nLe problème : `);
    return (
      <a className={triggerClass} href={`mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`}>
        {label}
      </a>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setStatus("sending");
    const { error } = await supabase.rpc("report_content", {
      p_reason: reason,
      p_announcement_id: announcementId ?? null,
      p_conversation_id: conversationId ?? null,
      p_details: details || null,
    });
    setStatus(error ? "error" : "sent");
  };

  const close = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        className={triggerClass}
        onClick={() => {
          setStatus("idle");
          dialogRef.current?.showModal();
        }}
      >
        {label}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-surface p-6 text-on-surface backdrop:bg-black/50"
      >
        {status === "sent" ? (
          <div role="status">
            <h2 id={titleId} className="text-xl font-bold">Merci, c&apos;est signalé</h2>
            <p className="mt-2 leading-7 text-on-surface-variant">
              Nous allons vérifier. La personne ne saura pas que le signalement vient de vous. En attendant, ne versez
              pas d&apos;argent et ne partagez pas votre numéro.
            </p>
            <button
              type="button"
              className="mt-6 h-12 w-full rounded-lg bg-primary font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              onClick={close}
            >
              Fermer
            </button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <h2 id={titleId} className="text-xl font-bold">Signaler un problème</h2>
            <fieldset className="mt-4">
              <legend className="font-medium text-on-surface-variant">Que se passe-t-il ?</legend>
              <div className="mt-2 space-y-1">
                {reasons.map((item) => (
                  <label key={item.value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-surface-container-low">
                    <input
                      required
                      type="radio"
                      name="reason"
                      value={item.value}
                      checked={reason === item.value}
                      onChange={() => setReason(item.value)}
                      className="h-4 w-4 accent-primary"
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="mt-4 block">
              <span className="font-medium text-on-surface-variant">Précisions (facultatif)</span>
              <textarea
                className="mt-2 min-h-24 w-full rounded-lg border border-outline-variant bg-surface p-3"
                maxLength={1000}
                value={details}
                onChange={(event) => setDetails(event.target.value)}
              />
            </label>
            {status === "error" ? (
              <p role="alert" className="mt-3 rounded-lg bg-error-container px-4 py-3 text-sm text-on-error-container">
                Le signalement n&apos;est pas parti. Réessayez, ou écrivez à {CONTACT_EMAIL}.
              </p>
            ) : null}
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                className="h-12 flex-1 rounded-lg border border-outline-variant font-semibold transition-colors hover:border-primary"
                onClick={close}
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={status === "sending"}
                className="h-12 flex-1 rounded-lg bg-primary font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
              >
                {status === "sending" ? "Envoi..." : "Envoyer"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
