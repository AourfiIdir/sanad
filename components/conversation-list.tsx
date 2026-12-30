"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient as createBrowserClient } from "@/utils/supabase/client";

const supabase = createBrowserClient();

type Conversation = {
  id: string;
  announcement_id: string;
  owner_id: string;
  client_id: string;
  created_at: string;
  last_message_at: string | null;
  last_message_preview: string | null;
  owner_last_read_at: string | null;
  client_last_read_at: string | null;
  announcement: {
    type: string;
    message: string | null;
    product: { name: string } | null;
  };
  other_participant: {
    id: string;
    name: string | null;
    city: string | null;
  };
  reservation: {
    id: string;
    quantity: number;
    status: string;
  } | null;
};

type Props = {
  conversations: Conversation[];
  userId: string;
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

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 2);
}

function truncate(text: string, max: number) {
  if (text.length <= max) return text;
  return text.slice(0, max).trimEnd() + "\u2026";
}

export function ConversationList({ conversations: initial, userId }: Props) {
  const [conversations, setConversations] = useState(initial);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const topic = `realtime:inbox:${userId}`;
    const stale = supabase.getChannels().find((ch) => ch.topic === topic);
    if (stale) {
      supabase.removeChannel(stale);
    }

    channel = supabase
      .channel(topic)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const newMsg = payload.new as {
            conversation_id: string;
            content: string;
            message_type: string;
            created_at: string;
            sender_id: string;
          };
          // Same wording as the update_conversation_last_message() trigger.
          const preview =
            newMsg.message_type === "phone_share"
              ? "📞 Numéro de téléphone partagé"
              : newMsg.message_type === "reservation"
                ? `✅ Réservation de ${newMsg.content.split("|")[0]} unité(s)`
                : newMsg.content;

          setConversations((prev) => {
            const idx = prev.findIndex((c) => c.id === newMsg.conversation_id);
            if (idx >= 0) {
              const updated = [...prev];
              const conv = { ...updated[idx] };
              conv.last_message_at = newMsg.created_at;
              conv.last_message_preview = preview;
              updated.splice(idx, 1);
              updated.unshift(conv);
              return updated;
            }
            return prev;
          });
        },
      )
      .subscribe();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [userId]);

  if (conversations.length === 0) {
    return (
      <div className="rounded-xl border border-solid border-outline-variant/60 bg-surface-container-lowest px-6 py-16 text-center">
        <span className="material-symbols-outlined mb-3 block text-5xl text-outline">chat</span>
        <p className="text-lg font-semibold text-on-surface">Aucune conversation pour le moment</p>
        <p className="mx-auto mt-2 max-w-md text-base text-on-surface-variant">
          Les conversations apparaîtront ici lorsque vous contacterez un membre ou que quelqu&apos;un vous contactera à propos d&apos;une annonce.
        </p>
        <Link className="mt-6 inline-flex rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover" href="/announcements">
          Voir les annonces
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {conversations.map((conv) => {
        const announcementLabel =
          conv.announcement.type === "need" ? "Demande" : "Offre";
        const previewText =
          conv.last_message_preview
            ? truncate(conv.last_message_preview, 80)
            : null;

        return (
          <Link
            key={conv.id}
            href={`/messages/${conv.id}`}
            className="group flex items-center gap-4 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-4 transition hover:shadow-md md:p-5"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-sm font-bold text-primary md:h-14 md:w-14 md:text-lg">
              {getInitials(conv.other_participant.name ?? "?")}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="truncate text-base font-semibold text-on-surface md:text-lg">
                  {conv.other_participant.name ?? "Utilisateur"}
                </h3>
                {conv.last_message_at && (
                  <span className="shrink-0 text-xs text-on-surface-variant">
                    {formatRelativeTime(conv.last_message_at)}
                  </span>
                )}
              </div>

              <p className="mt-0.5 text-sm text-on-surface-variant">
                {conv.announcement.product?.name ?? "Annonce"} · {announcementLabel}
              </p>

              {conv.reservation && (
                <div className="mt-1 flex items-center gap-1.5">
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    conv.reservation.status === "pending" ? "bg-tertiary-container text-on-tertiary-container"
                      : conv.reservation.status === "accepted" ? "bg-secondary-container text-on-secondary-container"
                        : conv.reservation.status === "completed" ? "bg-surface-container-high text-on-surface-variant"
                          : "bg-error-container/40 text-on-error-container"
                  }`}>
                    {conv.reservation.status === "pending" ? "Réservation en attente"
                      : conv.reservation.status === "accepted" ? "Réservation acceptée"
                        : conv.reservation.status === "completed" ? "Réservation terminée"
                          : "Réservation annulée"}
                  </span>
                  <span className="text-[11px] text-on-surface-variant">
                    · {conv.reservation.quantity} unité{conv.reservation.quantity > 1 ? "s" : ""}
                  </span>
                </div>
              )}

              {previewText && (
                <p className="mt-1 truncate text-sm text-outline">
                  {previewText}
                </p>
              )}
            </div>

            <span className="material-symbols-outlined shrink-0 text-on-surface-variant group-hover:text-primary">
              chevron_right
            </span>
          </Link>
        );
      })}
    </div>
  );
}
