"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { createClient } from "@/utils/supabase/client";

type Announcement = {
  id: string;
  type: "offer" | "need";
  quantity: number | null;
  remaining_quantity: number | null;
  status: string;
  wilaya: string | null;
  daira: string | null;
  travel_date: string | null;
  message: string | null;
  created_at: string;
  product: { id: string; name: string } | null;
};

type Props = {
  announcements: Announcement[];
  reservationsByAnnouncement?: Record<string, Array<{
    id: string;
    quantity: number;
    status: string;
    created_at: string;
    client_name: string;
  }>>;
};

type WilayaOption = {
  code: number;
  name: string;
};

const statusConfig: Record<string, { label: string; className: string }> = {
  active: { label: "Active", className: "bg-secondary-container text-on-secondary-container" },
  fulfilled: { label: "Entièrement réservé", className: "bg-primary-container text-on-primary-container" },
  expired: { label: "Expirée", className: "bg-tertiary-container text-on-tertiary-container" },
  cancelled: { label: "Annulée", className: "bg-error-container/50 text-on-error-container" },
};

function formatRelativeTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diffMinutes = Math.max(1, Math.round((Date.now() - date.getTime()) / 60000));
  if (diffMinutes < 60) return `Il y a ${diffMinutes} min`;
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `Il y a ${diffHours}h`;
  const diffDays = Math.round(diffHours / 24);
  return `Il y a ${diffDays}j`;
}

export function MyAnnouncements({ announcements: initial, reservationsByAnnouncement: initialReservations = {} }: Props) {
  const [announcements, setAnnouncements] = useState(initial);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [wilayasList, setWilayasList] = useState<WilayaOption[]>([]);
  const [expandedReservations, setExpandedReservations] = useState<Set<string>>(new Set());
  const [reservationsByAnnouncement, setReservationsByAnnouncement] = useState(initialReservations);

  const supabase = createClient();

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

  function clearMessages() {
    setError(null);
    setSuccess(null);
  }

  function handleEdit(announcement: Announcement) {
    clearMessages();
    setEditingId(announcement.id);
    setDeletingId(null);
  }

  function handleCancelEdit() {
    clearMessages();
    setEditingId(null);
  }

  function handleDeleteClick(id: string) {
    clearMessages();
    setDeletingId(id);
    setEditingId(null);
  }

  function handleCancelDelete() {
    clearMessages();
    setDeletingId(null);
  }

  function handleDeleteReservation(announcementId: string, reservationId: string) {
    clearMessages();
    startTransition(async () => {
      const { error: delErr } = await supabase
        .from("reservations")
        .delete()
        .eq("id", reservationId);

      if (delErr) {
        setError(delErr.message ?? "Erreur lors de la suppression de la réservation");
        return;
      }

      setReservationsByAnnouncement((prev) => {
        const updated = { ...prev };
        updated[announcementId] = (updated[announcementId] ?? []).filter((r) => r.id !== reservationId);
        return updated;
      });
      setSuccess("Réservation supprimée.");
    });
  }

  function handleMarkFulfilled(id: string) {
    clearMessages();
    startTransition(async () => {
      const { error: updateError } = await supabase
        .from("announcements")
        .update({ status: "fulfilled" })
        .eq("id", id);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setAnnouncements((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: "fulfilled" } : a))
      );
      setSuccess("Annonce marquée comme entièrement réservée.");
    });
  }

  function handleConfirmDelete(id: string) {
    clearMessages();
    startTransition(async () => {
      const { error: updateError } = await supabase
        .from("announcements")
        .update({ status: "cancelled" })
        .eq("id", id);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setAnnouncements((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: "cancelled" } : a))
      );
      setDeletingId(null);
      setSuccess("Annonce annulée. Elle n&apos;est plus visible par les autres utilisateurs.");
    });
  }

  function handleSaveEdit(id: string, formData: {
    quantity: string;
    wilaya: string;
    daira: string;
    travel_date: string;
    message: string;
  }) {
    clearMessages();
    startTransition(async () => {
      const payload: Record<string, unknown> = {
        quantity: formData.quantity ? Number(formData.quantity) : null,
        wilaya: formData.wilaya,
        daira: formData.daira || null,
        travel_date: formData.travel_date || null,
        message: formData.message || null,
      };

      const { error: updateError } = await supabase
        .from("announcements")
        .update(payload)
        .eq("id", id);

      if (updateError) {
        const msg = updateError.message;
        if (msg.includes("remaining_quantity") || msg.includes("check constraint") || msg.includes("quantité")) {
          setError("La quantité ne peut pas être inférieure au déjà réservé par les clients.");
        } else if (msg.includes("wilayas") || msg.includes("invalid") || msg.includes("violates foreign key")) {
          setError("Wilaya invalide. Veuillez choisir une wilaya dans la liste.");
        } else {
          setError(msg);
        }
        return;
      }

      setAnnouncements((prev) =>
        prev.map((a) => {
          if (a.id !== id) return a;
          return {
            ...a,
            quantity: formData.quantity ? Number(formData.quantity) : null,
            wilaya: formData.wilaya,
            daira: formData.daira || null,
            travel_date: formData.travel_date || null,
            message: formData.message || null,
          };
        })
      );
      setEditingId(null);
      setSuccess("Annonce mise à jour avec succès.");
    });
  }

  if (announcements.length === 0) {
    return (
      <div className="rounded-xl border border-solid border-outline-variant/60 bg-surface-container-lowest px-6 py-16 text-center">
        <span className="material-symbols-outlined mb-3 block text-5xl text-outline">campaign</span>
        <p className="text-lg font-semibold text-on-surface">Aucune annonce publiée</p>
        <p className="mx-auto mt-2 max-w-md text-base text-on-surface-variant">
          Vous n&apos;avez pas encore publié d&apos;annonce. Commencez dès maintenant !
        </p>
        <a
          className="mt-6 inline-flex rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
          href="/publish"
        >
          Publier une annonce
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-error-container px-4 py-3 text-sm text-on-error-container">
          <span className="material-symbols-outlined text-lg">error</span>
          <span dangerouslySetInnerHTML={{ __html: error }} />
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-secondary-container bg-secondary-container/15 px-4 py-3 text-sm text-on-secondary-container">
          <span className="material-symbols-outlined text-lg">check_circle</span>
          <span dangerouslySetInnerHTML={{ __html: success }} />
        </div>
      )}

      {announcements.map((announcement) => {
        const isEditing = editingId === announcement.id;
        const isDeleting = deletingId === announcement.id;
        const status = statusConfig[announcement.status] ?? statusConfig.active;
        const productName = announcement.product?.name ?? "Annonce";
        const reserved = announcement.quantity != null && announcement.remaining_quantity != null
          ? announcement.quantity - announcement.remaining_quantity
          : 0;

        return (
          <div
            key={announcement.id}
            className="overflow-hidden rounded-xl border border-outline-variant/60 bg-surface-container-lowest"
          >
            {isEditing ? (
              <EditForm
                announcement={announcement}
                isPending={isPending}
                wilayas={wilayasList}
                onSave={(formData) => handleSaveEdit(announcement.id, formData)}
                onCancel={handleCancelEdit}
              />
            ) : (
              <>
                <div className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          announcement.type === "need"
                            ? "bg-hope-urgent-container text-hope-urgent"
                            : "bg-hope-verified-container text-hope-verified"
                        }`}>
                          {announcement.type === "need" ? "Demande" : "Offre"}
                        </span>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.className}`}>
                          {status.label}
                        </span>
                      </div>
                      <h3 className="mt-2 text-lg font-bold text-on-surface">{productName}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-on-surface-variant">
                        {announcement.quantity != null && (
                          <span className="flex items-center gap-1">
                            <span className={`material-symbols-outlined text-[16px] ${announcement.remaining_quantity === 0 ? "text-error" : "text-primary"}`}>
                              inventory
                            </span>
                            {announcement.remaining_quantity != null
                              ? `${announcement.remaining_quantity} / ${announcement.quantity} disponible${announcement.remaining_quantity !== 1 ? "s" : ""}`
                              : `${announcement.quantity} unité${announcement.quantity !== 1 ? "s" : ""}`
                            }
                            {reserved > 0 && (
                              <span className="text-xs text-on-surface-variant">({reserved} réservé{reserved !== 1 ? "s" : ""})</span>
                            )}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-on-surface-variant transition hover:bg-surface-container-high hover:text-primary">
                          <span className="material-symbols-outlined text-[16px] text-primary">location_on</span>
                          <span className="font-medium text-on-surface">
                            {announcement.wilaya ?? "Wilaya à préciser"}
                            {announcement.daira ? `, ${announcement.daira}` : ""}
                          </span>
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-[16px]">schedule</span>
                          {formatRelativeTime(announcement.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-outline-variant/60 pt-3">
                    {announcement.status === "active" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleEdit(announcement)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant px-3 py-1.5 text-sm font-medium text-on-surface-variant transition hover:bg-surface-container-high"
                        >
                          <span className="material-symbols-outlined text-[16px]">edit</span>
                          Modifier
                        </button>
                        {announcement.remaining_quantity != null && announcement.remaining_quantity > 0 && (
                          <button
                            type="button"
                            onClick={() => handleMarkFulfilled(announcement.id)}
                            disabled={isPending}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant px-3 py-1.5 text-sm font-medium text-on-surface-variant transition hover:bg-surface-container-high disabled:opacity-50"
                          >
                            <span className="material-symbols-outlined text-[16px]">check_circle</span>
                            Entièrement réservé
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(announcement.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-error/30 px-3 py-1.5 text-sm font-medium text-error transition hover:bg-error-container/30"
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                          Annuler
                        </button>
                      </>
                    )}
                    {announcement.status !== "active" && (
                      <Link
                        href={`/announcements/${announcement.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant px-3 py-1.5 text-sm font-medium text-on-surface-variant transition hover:bg-surface-container-high"
                      >
                        <span className="material-symbols-outlined text-[16px]">visibility</span>
                        Voir
                      </Link>
                    )}
                  </div>

                  {/* Reservation tracking — owner only */}
                  {(() => {
                    const reservations = reservationsByAnnouncement[announcement.id];
                    if (!reservations || reservations.length === 0) return null;
                    const isExpanded = expandedReservations.has(announcement.id);
                    const activeCount = reservations.filter((r) => r.status === "pending" || r.status === "accepted").length;
                    const totalReserved = reservations
                      .filter((r) => r.status !== "cancelled")
                      .reduce((sum, r) => sum + r.quantity, 0);

                    return (
                      <div className="mt-3 border-t border-outline-variant/60 pt-3">
                        <button
                          type="button"
                          onClick={() => {
                            setExpandedReservations((prev) => {
                              const next = new Set(prev);
                              if (next.has(announcement.id)) next.delete(announcement.id);
                              else next.add(announcement.id);
                              return next;
                            });
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition hover:bg-surface-container-high"
                        >
                          <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-[16px] text-primary">group</span>
                            <span className="font-medium text-on-surface">
                              {totalReserved} réservé{totalReserved !== 1 ? "s" : ""}
                              {activeCount > 0 && (
                                <span className="ml-1 text-on-surface-variant">
                                  ({activeCount} en cours)
                                </span>
                              )}
                            </span>
                          </div>
                          <span className={`material-symbols-outlined text-[18px] text-on-surface-variant transition-transform ${isExpanded ? "rotate-180" : ""}`}>
                            expand_more
                          </span>
                        </button>
                        {isExpanded && (
                          <div className="mt-2 space-y-1.5 pl-2">
                            {reservations.map((r) => (
                              <div key={r.id} className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2 text-sm">
                                <div className="flex items-center gap-2">
                                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-container text-[10px] font-semibold text-on-primary-container">
                                    {r.client_name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("").slice(0, 2)}
                                  </div>
                                  <span className="font-medium text-on-surface">{r.client_name}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-on-surface-variant">
                                    {r.quantity} unité{r.quantity > 1 ? "s" : ""}
                                  </span>
                                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                                    r.status === "pending" ? "bg-tertiary-container text-on-tertiary-container"
                                      : r.status === "accepted" ? "bg-secondary-container text-on-secondary-container"
                                        : r.status === "completed" ? "bg-surface-container-high text-on-surface-variant"
                                          : "bg-error-container/40 text-on-error-container"
                                  }`}>
                                    {r.status === "pending" ? "En attente"
                                      : r.status === "accepted" ? "Acceptée"
                                        : r.status === "completed" ? "Terminée"
                                          : "Annulée"}
                                  </span>
                                  {r.status !== "cancelled" && r.status !== "completed" && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteReservation(announcement.id, r.id)}
                                      disabled={isPending}
                                      className="ml-1 rounded p-1 text-on-surface-variant transition hover:bg-error-container/30 hover:text-error disabled:opacity-50"
                                      title="Supprimer cette réservation"
                                    >
                                      <span className="material-symbols-outlined text-[16px]">delete</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {isDeleting && (
                  <div className="border-t border-error/20 bg-error-container/10 px-5 py-4">
                    <p className="text-sm text-on-surface">
                      Voulez-vous vraiment annuler cette annonce ?
                    </p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                      Elle sera masquée des recherches publiques mais vos conversations existantes seront conservées.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleConfirmDelete(announcement.id)}
                        disabled={isPending}
                        className="rounded-lg bg-error px-4 py-2 text-sm font-semibold text-on-error transition hover:opacity-90 disabled:opacity-50"
                      >
                        {isPending ? "..." : "Confirmer"}
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelDelete}
                        className="rounded-lg border border-outline-variant px-4 py-2 text-sm font-medium text-on-surface-variant transition hover:bg-surface-container-high"
                      >
                        Non, garder
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function EditForm({
  announcement,
  isPending,
  wilayas,
  onSave,
  onCancel,
}: {
  announcement: Announcement;
  isPending: boolean;
  wilayas: WilayaOption[];
  onSave: (data: { quantity: string; wilaya: string; daira: string; travel_date: string; message: string }) => void;
  onCancel: () => void;
}) {
  const [quantity, setQuantity] = useState(announcement.quantity?.toString() ?? "");
  const [wilaya, setWilaya] = useState(announcement.wilaya ?? "Alger");
  const [daira, setDaira] = useState(announcement.daira ?? "");
  const [travelDate, setTravelDate] = useState(announcement.travel_date ?? "");
  const [message, setMessage] = useState(announcement.message ?? "");

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({ quantity, wilaya, daira, travel_date: travelDate, message });
  }

  return (
    <form onSubmit={handleSubmit} className="p-5">
      <h3 className="mb-4 text-sm font-semibold text-on-surface">
        Modifier l&apos;annonce
        <span className="ml-2 text-on-surface-variant">
          {announcement.product?.name ?? ""}
        </span>
      </h3>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="space-y-1">
          <span className="block text-xs font-semibold text-on-surface-variant">Quantité</span>
          <input
            type="number"
            min="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="h-11 w-full rounded-lg border border-outline-variant bg-surface px-3 text-sm outline-none focus:border-primary"
          />
        </label>

        <label className="space-y-1">
          <span className="block text-xs font-semibold text-on-surface-variant">Wilaya</span>
          <select
            value={wilaya}
            onChange={(e) => setWilaya(e.target.value)}
            className="h-11 w-full rounded-lg border border-outline-variant bg-surface px-3 text-sm outline-none focus:border-primary"
          >
            {wilayas.map((w) => (
              <option key={w.code} value={w.name}>{String(w.code).padStart(2, "0")} - {w.name}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="block text-xs font-semibold text-on-surface-variant">Commune / Daïra</span>
          <input
            type="text"
            value={daira}
            onChange={(e) => setDaira(e.target.value)}
            placeholder="Ex: Kouba, Akbou..."
            className="h-11 w-full rounded-lg border border-outline-variant bg-surface px-3 text-sm outline-none placeholder:text-outline/50 focus:border-primary"
          />
        </label>

        <label className="space-y-1">
          <span className="block text-xs font-semibold text-on-surface-variant">
            {announcement.type === "offer" ? "Date du voyage" : "Date limite"}
          </span>
          <input
            type="date"
            value={travelDate}
            onChange={(e) => setTravelDate(e.target.value)}
            className="h-11 w-full rounded-lg border border-outline-variant bg-surface px-3 text-sm outline-none focus:border-primary"
          />
        </label>
      </div>

      <label className="mt-4 block space-y-1">
        <span className="text-xs font-semibold text-on-surface-variant">Description</span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          className="w-full rounded-lg border border-outline-variant bg-surface p-3 text-sm outline-none focus:border-primary"
        />
      </label>

      <div className="mt-4 flex gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50"
        >
          {isPending ? "..." : "Enregistrer"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-outline-variant px-4 py-2 text-sm font-medium text-on-surface-variant transition hover:bg-surface-container-high"
        >
          Annuler
        </button>
      </div>
    </form>
  );
}
