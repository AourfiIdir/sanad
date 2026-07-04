"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient as createBrowserClient } from "@/utils/supabase/client";

const supabase = createBrowserClient();

type Props = {
  conversationId: string;
  currentUserId: string;
  otherUserName?: string;
  announcementId?: string;
  announcementType?: "offer" | "need";
  totalQuantity?: number | null;
  reservedQuantity?: number | null;
  isPoster?: boolean;
  status?: string;
};

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  message_type: string;
  created_at: string;
};

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function Chat({
  conversationId,
  currentUserId,
  otherUserName,
  announcementId,
  announcementType,
  totalQuantity,
  reservedQuantity,
  isPoster,
  status,
}: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sharingPhone, setSharingPhone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stockRemaining, setStockRemaining] = useState<number | null>(
    totalQuantity != null && reservedQuantity != null ? totalQuantity - reservedQuantity : null,
  );
  const [annStatus, setAnnStatus] = useState(status ?? "active");
  const [reserving, setReserving] = useState(false);
  const [showReserveInput, setShowReserveInput] = useState(false);
  const [reserveQty, setReserveQty] = useState(1);
  const [newMsgIds, setNewMsgIds] = useState<Set<string>>(new Set());

  const bottomRef = useRef<HTMLDivElement>(null);
  const initialLoadDone = useRef(false);

  const isFulfilled = annStatus === "fulfilled" || annStatus === "closed";
  const isStockOffer = announcementType === "offer" && stockRemaining != null && stockRemaining > 0;

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function init() {
      const { data: msgs } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });

      setMessages((msgs ?? []) as Message[]);
      initialLoadDone.current = true;

      channel = supabase
        .channel(`public:messages:conversation_id=eq.${conversationId}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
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

  const reserveStock = async () => {
    if (!announcementId || reserving || reserveQty < 1) return;
    setReserving(true);
    setError(null);

    try {
      const { data, error: rpcErr } = await supabase.rpc("reserve_stock", {
        p_announcement_id: announcementId,
        p_conversation_id: conversationId,
        p_quantity: reserveQty,
      });

      const result = data as { success?: boolean; quantity?: number; remaining?: number; error?: string } | null;

      if (rpcErr || result?.error) {
        setError(rpcErr?.message ?? result?.error ?? "Erreur lors de la réservation");
        return;
      }

      if (result?.remaining != null) {
        setStockRemaining(result.remaining);
        if (result.remaining <= 0) {
          setAnnStatus("fulfilled");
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
    const isNew = newMsgIds.has(m.id) && !initialLoadDone.current;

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
                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-container text-[10px] font-semibold text-on-primary-container">
                  {getInitials(otherUserName) || "?"}
                </div>
                <span className="text-xs font-medium text-primary">{otherUserName}</span>
              </div>
            )}
            <div className="flex items-center gap-3 rounded-xl border border-outline-variant/30 bg-surface-container-lowest px-4 py-3 shadow-sm">
              <span className="material-symbols-outlined text-primary">phone_in_talk</span>
              <div>
                <p className="text-sm font-semibold text-on-surface">Numéro de téléphone partagé</p>
                <p className="text-xs text-on-surface-variant">{m.content}</p>
              </div>
              <button
                type="button"
                onClick={() => copyPhone(m.content)}
                className="ml-auto shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition hover:opacity-90"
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
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-container text-[10px] font-semibold text-on-primary-container">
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
      {isStockOffer && isPoster && stockRemaining != null && (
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
              onClick={() => setShowReserveInput(true)}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition hover:opacity-90"
            >
              Réserver
            </button>
          )}
        </div>
      )}

      {isStockOffer && isPoster && showReserveInput && (
        <div className="flex items-center gap-2 rounded-xl bg-surface-container-low px-4 py-3">
          <span className="text-sm font-medium text-on-surface">Réserver :</span>
          <input
            type="number"
            min={1}
            max={stockRemaining ?? 1}
            value={reserveQty}
            onChange={(e) => setReserveQty(Math.min(Math.max(1, Number(e.target.value)), stockRemaining ?? 1))}
            className="w-20 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-sm text-center outline-none focus:border-primary"
          />
          <span className="text-xs text-on-surface-variant">/ {stockRemaining}</span>
          <button
            type="button"
            onClick={reserveStock}
            disabled={reserving}
            className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition hover:opacity-90 disabled:opacity-50"
          >
            {reserving ? "..." : "Confirmer"}
          </button>
          <button
            type="button"
            onClick={() => setShowReserveInput(false)}
            className="rounded-lg border border-outline-variant px-3 py-1.5 text-xs font-semibold text-on-surface-variant transition hover:bg-surface-container-high"
          >
            Annuler
          </button>
        </div>
      )}

      {isFulfilled && (
        <div className="flex items-center gap-2 rounded-xl bg-secondary-container/30 px-4 py-3 text-sm text-on-secondary-container">
          <span className="material-symbols-outlined text-lg">check_circle</span>
          Cette annonce est clôturée. Le stock a été entièrement réservé.
        </div>
      )}

      <div className="flex h-[420px] flex-col overflow-y-auto rounded-xl border border-outline-variant/30 bg-surface-container-low p-4 md:h-[500px]">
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
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-error-container px-4 py-2 text-sm text-on-error-container">
          <span className="material-symbols-outlined text-lg">error</span>
          {error}
        </div>
      )}

      {!isFulfilled && (
        <div className="flex gap-3">
          <button
            type="button"
            onClick={sharePhone}
            disabled={sharingPhone}
            className="flex items-center justify-center rounded-xl border border-outline-variant px-3 text-on-surface-variant transition hover:bg-surface-container-low disabled:opacity-50"
            title="Partager mon numéro de téléphone"
          >
            <span className="material-symbols-outlined text-lg">phone</span>
          </button>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Écrire un message..."
            className="flex-1 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          <button
            onClick={send}
            disabled={sending || !text.trim()}
            className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition hover:opacity-90 active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100"
          >
            {sending ? (
              <span className="material-symbols-outlined text-lg">hourglass</span>
            ) : (
              <span className="material-symbols-outlined text-lg">send</span>
            )}
            Envoyer
          </button>
        </div>
      )}
    </div>
  );
}
