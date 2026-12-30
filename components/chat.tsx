"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient as createBrowserClient } from "@/utils/supabase/client";

const supabase = createBrowserClient();

type ExistingReservation = {
  id: string;
  quantity: number;
  status: string;
};

type Props = {
  conversationId: string;
  currentUserId: string;
  otherUserName?: string;
  announcementType?: "offer" | "need";
  totalQuantity?: number | null;
  remainingQuantity?: number | null;
  announcementStatus?: string | null;
  isOwner?: boolean;
  existingReservation?: ExistingReservation | null;
};

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  message_type: string;
  created_at: string;
};

const STATUS_LABELS: Record<string, string> = {
  pending: "En attente",
  accepted: "Acceptée",
  completed: "Terminée",
  cancelled: "Annulée",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-tertiary-container text-on-tertiary-container",
  accepted: "bg-secondary-container text-on-secondary-container",
  completed: "bg-surface-container-high text-on-surface-variant",
  cancelled: "bg-error-container/40 text-on-error-container",
};

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 2);
}

export default function Chat({
  conversationId,
  currentUserId,
  otherUserName,
  announcementType,
  totalQuantity,
  remainingQuantity,
  announcementStatus,
  isOwner,
  existingReservation,
}: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sharingPhone, setSharingPhone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stockRemaining, setStockRemaining] = useState<number | null>(remainingQuantity ?? null);
  const [annStatus, setAnnStatus] = useState(announcementStatus ?? "active");
  const [newMsgIds, setNewMsgIds] = useState<Set<string>>(new Set());

  // Reservation state
  const [reservation, setReservation] = useState<ExistingReservation | null>(existingReservation ?? null);
  const [showReserveInput, setShowReserveInput] = useState(false);
  const [reserveQty, setReserveQty] = useState(1);
  const [reserving, setReserving] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const [initialLoadDone, setInitialLoadDone] = useState(false);

  const isFulfilled = annStatus === "fulfilled" || annStatus === "expired" || annStatus === "cancelled";
  const isStockOffer = (announcementType === "offer" || announcementType === "need") && stockRemaining != null && stockRemaining > 0;

  const scrollToBottom = useCallback(() => {
    // Scroll the message list only, never the whole page.
    const list = listRef.current;
    list?.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, []);

  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    // Clears the unread badge for this conversation (owner_/client_last_read_at).
    const markRead = () => {
      void supabase.rpc("mark_conversation_read", { p_conversation_id: conversationId });
    };

    async function init() {
      const { data: msgs } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });

      if (cancelled) return;
      setMessages((msgs ?? []) as Message[]);
      setInitialLoadDone(true);
      markRead();

      const topic = `realtime:public:messages:conversation_id=eq.${conversationId}`;
      const stale = supabase.getChannels().find((ch) => ch.topic === topic);
      if (stale) await supabase.removeChannel(stale);

      if (cancelled) return;
      channel = supabase
        .channel(topic)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
          markRead();
          setNewMsgIds((prev) => new Set(prev).add(newMsg.id));
          setTimeout(() => {
            setNewMsgIds((prev) => {
              const next = new Set(prev);
              next.delete(newMsg.id);
              return next;
            });
          }, 15000);
        })
        .subscribe();
    }

    init();

    return () => {
      cancelled = true;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [conversationId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const send = async () => {
    if (!text.trim() || sending || isFulfilled) return;
    setSending(true);
    setError(null);

    try {
      const { error: msgErr } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversationId,
          sender_id: currentUserId,
          content: text.trim(),
        });

      if (msgErr) {
        setError(msgErr.message);
        return;
      }

      setText("");
    } catch (err) {
      setError("Une erreur est survenue lors de l'envoi");
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  const sharePhone = async () => {
    setSharingPhone(true);
    setError(null);

    try {
      const { error: rpcErr } = await supabase.rpc("share_phone_number", {
        p_conversation_id: conversationId,
      });

      if (rpcErr) {
        if (rpcErr.message?.includes("not a participant")) {
          setError("Vous n'êtes pas un participant de cette conversation.");
        } else if (rpcErr.message?.includes("no phone number")) {
          setError("Ajoutez un numéro de téléphone à votre profil pour le partager.");
        } else {
          setError(rpcErr.message);
        }
        return;
      }
    } catch (err) {
      setError("Une erreur est survenue lors du partage du numéro.");
      console.error(err);
    } finally {
      setSharingPhone(false);
    }
  };

  const createReservation = async () => {
    if (!isOwner || reserving || reserveQty < 1) return;
    setReserving(true);
    setError(null);

    try {
      const { data, error: insErr } = await supabase
        .from("reservations")
        .insert({
          conversation_id: conversationId,
          quantity: reserveQty,
          status: "pending",
        })
        .select("id, quantity, status")
        .single();

      if (insErr) {
        if (insErr.message?.includes("Stock insuffisant") || insErr.message?.includes("remaining_quantity") || insErr.message?.includes("check constraint")) {
          setError("Stock insuffisant. La réservation a été rejetée par le serveur.");
        } else {
          setError(insErr.message ?? "Erreur lors de la réservation");
        }
        return;
      }

      if (data) {
        setReservation(data as ExistingReservation);
        // Refresh remaining quantity locally
        if (stockRemaining != null) {
          const newRemaining = stockRemaining - reserveQty;
          setStockRemaining(Math.max(0, newRemaining));
          if (newRemaining <= 0) {
            setAnnStatus("fulfilled");
          }
        }
      }

      setShowReserveInput(false);
      setReserveQty(1);
    } catch (err) {
      setError("Une erreur est survenue lors de la réservation.");
      console.error(err);
    } finally {
      setReserving(false);
    }
  };

  const updateReservationStatus = async (newStatus: string) => {
    if (!reservation) return;
    setReserving(true);
    setError(null);

    try {
      const { error: updErr } = await supabase
        .from("reservations")
        .update({ status: newStatus })
        .eq("id", reservation.id);

      if (updErr) {
        setError(updErr.message ?? "Erreur lors de la mise à jour");
        return;
      }

      setReservation({ ...reservation, status: newStatus });

      // Re-fetch actual remaining_quantity from DB
      if (newStatus === "cancelled" || newStatus === "completed") {
        const { data: ann } = await supabase
          .from("conversations")
          .select("announcement:announcements(remaining_quantity)")
          .eq("id", conversationId)
          .single();
        const annRaw = ann?.announcement as unknown as { remaining_quantity: number | null } | { remaining_quantity: number | null }[] | null;
        const remaining = Array.isArray(annRaw) ? (annRaw[0]?.remaining_quantity ?? null) : annRaw?.remaining_quantity ?? null;
        if (remaining != null) {
          setStockRemaining(remaining);
          if (remaining > 0) setAnnStatus("active");
        }
      }
    } catch (err) {
      setError("Une erreur est survenue.");
      console.error(err);
    } finally {
      setReserving(false);
    }
  };

  const deleteReservation = async () => {
    if (!reservation || !isOwner) return;
    setReserving(true);
    setError(null);

    try {
      const { error: delErr } = await supabase
        .from("reservations")
        .delete()
        .eq("id", reservation.id);

      if (delErr) {
        setError(delErr.message ?? "Erreur lors de la suppression");
        return;
      }

      // Re-fetch actual remaining_quantity from DB
      const { data: ann } = await supabase
        .from("conversations")
        .select("announcement:announcements(remaining_quantity)")
        .eq("id", conversationId)
        .single();
      const annRaw = ann?.announcement as unknown as { remaining_quantity: number | null } | { remaining_quantity: number | null }[] | null;
      const remaining = Array.isArray(annRaw) ? (annRaw[0]?.remaining_quantity ?? null) : annRaw?.remaining_quantity ?? null;
      if (remaining != null) {
        setStockRemaining(remaining);
        if (remaining > 0) setAnnStatus("active");
      }
      setReservation(null);
    } catch (err) {
      setError("Une erreur est survenue.");
      console.error(err);
    } finally {
      setReserving(false);
    }
  };

  const copyPhone = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setError(null);
    } catch {
      setError("Impossible de copier le numéro.");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  function formatTime(iso: string) {
    return new Date(iso).toLocaleString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function renderMessageBubble(m: Message) {
    const isOwn = currentUserId === m.sender_id;
    const isNew = newMsgIds.has(m.id) && initialLoadDone;

    if (m.message_type === "reservation") {
      const parts = m.content.split("|");
      const qty = parts[0] ?? "?";
      const remaining = parts[1];
      return (
        <div className="flex justify-center">
          <div className="flex w-full max-w-[85%] items-center gap-2 rounded-xl bg-secondary-container/40 px-4 py-3 text-sm md:max-w-[65%]">
            <span className="material-symbols-outlined text-secondary">check_circle</span>
            <div>
              <p className="font-semibold text-on-secondary-container">
                Réservation : {qty} unité{qty !== "1" ? "s" : ""} effectuée{qty !== "1" ? "s" : ""}
              </p>
              {remaining != null && (
                <p className="text-xs text-on-secondary-container/70">
                  Stock restant : {remaining} unité{remaining !== "1" ? "s" : ""}
                </p>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (m.message_type === "phone_share") {
      return (
        <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
          <div className={`flex max-w-[75%] flex-col gap-1 ${isNew ? "animate-pulse" : ""}`}>
            {!isOwn && otherUserName && (
              <div className="flex items-center gap-1.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-container text-[10px] font-semibold text-on-primary-container">
                  {getInitials(otherUserName) || "?"}
                </div>
                <span className="text-xs font-medium text-primary">{otherUserName}</span>
              </div>
            )}
            <div className="flex items-center gap-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest px-4 py-3 shadow-sm">
              <span className="material-symbols-outlined text-primary">phone_in_talk</span>
              <div>
                <p className="text-sm font-semibold text-on-surface">Numéro de téléphone partagé</p>
                <p className="text-xs text-on-surface-variant">{m.content}</p>
              </div>
              <button
                type="button"
                onClick={() => copyPhone(m.content)}
                className="ml-auto shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                Copier
              </button>
            </div>
            <span className="text-[11px] text-on-surface-variant">{formatTime(m.created_at)}</span>
          </div>
        </div>
      );
    }

    return (
      <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
        <div className={`flex max-w-[75%] flex-col gap-1 ${isOwn ? "items-end" : "items-start"}`}>
          {!isOwn && otherUserName && (
            <div className="flex items-center gap-1.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-container text-[10px] font-semibold text-on-primary-container">
                  {getInitials(otherUserName) || "?"}
                </div>
                <span className="text-xs font-medium text-primary">{otherUserName}</span>
              </div>
            )}
          <div
            className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
              isNew
                ? "border-2 border-secondary bg-secondary-container/20 text-on-secondary-container"
                : isOwn
                  ? "rounded-br-md bg-primary text-on-primary"
                  : "rounded-bl-md bg-surface-container-highest text-on-surface"
            }`}
          >
            {m.content}
            {isNew && <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider text-secondary">Nouveau</span>}
          </div>
          <span className={`text-[11px] text-on-surface-variant ${isOwn ? "text-right" : "text-left"}`}>
            {formatTime(m.created_at)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Fulfilled banner */}
      {isFulfilled && (
        <div className="flex items-center gap-2 rounded-xl bg-secondary-container/30 px-4 py-3 text-sm text-on-secondary-container">
          <span className="material-symbols-outlined text-lg">check_circle</span>
          Cette annonce est clôturée. Le stock a été entièrement réservé.
        </div>
      )}

      {/* Stock info + Reserve button (owner only, offers only, stock available) */}
      {isStockOffer && isOwner && !reservation && stockRemaining != null && (
        <div className="flex items-center justify-between rounded-xl bg-surface-container-low px-4 py-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="material-symbols-outlined text-[18px] text-primary">inventory_2</span>
            <span className="font-medium text-on-surface">Stock :</span>
            <span className="text-on-surface-variant">
              {stockRemaining} / {totalQuantity} disponible{stockRemaining > 1 ? "s" : ""}
            </span>
          </div>
          {!showReserveInput && (
            <button
              type="button"
              onClick={() => {
                setReserveQty(stockRemaining ?? 1);
                setShowReserveInput(true);
              }}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
            >
              Réserver
            </button>
          )}
        </div>
      )}

      {/* Reserve quantity input (owner only) */}
      {isStockOffer && isOwner && showReserveInput && !reservation && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-container-low px-4 py-3">
          <span className="text-sm font-medium text-on-surface">Réserver :</span>
          <input
            type="number"
            min={1}
            max={stockRemaining ?? 1}
            value={reserveQty}
            onChange={(e) => setReserveQty(Math.min(Math.max(1, Number(e.target.value)), stockRemaining ?? 1))}
            className="w-20 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-center text-sm outline-none focus:border-primary"
          />
          <span className="text-xs text-on-surface-variant">/ {stockRemaining}</span>
          {stockRemaining != null && stockRemaining > 1 && (
            <button
              type="button"
              onClick={() => setReserveQty(stockRemaining)}
              className="rounded-lg border border-outline-variant px-3 py-2 text-sm font-medium text-on-surface-variant transition hover:bg-surface-container-high"
            >
              Tout réserver
            </button>
          )}
          <button
            type="button"
            onClick={createReservation}
            disabled={reserving}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50"
          >
            {reserving ? "..." : "Confirmer"}
          </button>
          <button
            type="button"
            onClick={() => setShowReserveInput(false)}
            className="rounded-lg border border-outline-variant px-4 py-2 text-sm font-semibold text-on-surface-variant transition hover:bg-surface-container-high"
          >
            Annuler
          </button>
        </div>
      )}

      {/* Reservation status card — visible to both participants when a reservation exists */}
      {reservation && (
        <div className="rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px] text-primary">bookmark</span>
              <div>
                <p className="text-sm font-semibold text-on-surface">
                  Réservation : {reservation.quantity} unité{reservation.quantity > 1 ? "s" : ""}
                </p>
                <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLORS[reservation.status] ?? "bg-surface-container-high text-on-surface-variant"}`}>
                  {STATUS_LABELS[reservation.status] ?? reservation.status}
                </span>
              </div>
            </div>
          </div>

          {/* Owner actions */}
          {isOwner && reservation.status !== "cancelled" && reservation.status !== "completed" && (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-outline-variant/60 pt-3">
              {reservation.status === "pending" && (
                <button
                  type="button"
                  onClick={() => updateReservationStatus("accepted")}
                  disabled={reserving}
                  className="rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-on-secondary transition hover:opacity-90 disabled:opacity-50"
                >
                  Accepter
                </button>
              )}
              {(reservation.status === "pending" || reservation.status === "accepted") && (
                <button
                  type="button"
                  onClick={() => updateReservationStatus("completed")}
                  disabled={reserving}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50"
                >
                  Terminée
                </button>
              )}
              <button
                type="button"
                onClick={() => updateReservationStatus("cancelled")}
                disabled={reserving}
                className="rounded-lg border border-outline-variant px-4 py-2 text-sm font-semibold text-on-surface-variant transition hover:bg-surface-container-high disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={deleteReservation}
                disabled={reserving}
                className="rounded-lg border border-error/30 px-4 py-2 text-sm font-semibold text-error transition hover:bg-error-container/30 disabled:opacity-50"
              >
                Supprimer
              </button>
            </div>
          )}

          {/* Client — no reservation actions */}
        </div>
      )}

      {/* Messages */}
      <div ref={listRef} className="flex h-[420px] flex-col overflow-y-auto rounded-xl border border-outline-variant/60 bg-surface p-4 md:h-[500px]">
        {messages.length > 0 ? (
          <div className="mt-auto space-y-3">
            {messages.map((m) => (
              <div key={m.id}>{renderMessageBubble(m)}</div>
            ))}
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <div className="text-center">
              <span className="material-symbols-outlined mb-2 block text-4xl text-outline">chat</span>
              <p className="text-sm text-on-surface-variant">Aucun message pour l&apos;instant.</p>
              <p className="text-xs text-outline">Envoyez le premier message.</p>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-error-container px-4 py-2 text-sm text-on-error-container">
          <span className="material-symbols-outlined text-lg">error</span>
          {error}
        </div>
      )}

      {!isFulfilled && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={sharePhone}
            disabled={sharingPhone}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-outline-variant text-on-surface-variant transition hover:bg-surface-container-low disabled:opacity-50"
            aria-label="Partager mon numéro de téléphone"
            title="Partager mon numéro de téléphone"
          >
            <span className="material-symbols-outlined text-xl">phone</span>
          </button>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Message"
            placeholder="Écrire un message..."
            className="flex-1 min-w-0 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          <button
            onClick={send}
            disabled={sending || !text.trim()}
            className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100 md:px-5"
          >
            {sending ? (
              <span className="material-symbols-outlined text-lg">hourglass_top</span>
            ) : (
              <span className="material-symbols-outlined text-lg">send</span>
            )}
            <span className="hidden sm:inline">Envoyer</span>
          </button>
        </div>
      )}
    </div>
  );
}
