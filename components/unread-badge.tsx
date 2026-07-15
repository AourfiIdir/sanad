"use client";

import { useEffect, useState } from "react";
import { createClient as createBrowserClient } from "@/utils/supabase/client";

const supabase = createBrowserClient();

type Conversation = {
  id: string;
  owner_id: string;
  client_id: string;
  last_message_at: string | null;
  owner_last_read_at: string | null;
  client_last_read_at: string | null;
};

function countUnread(conversations: Conversation[], userId: string): number {
  let count = 0;
  for (const conv of conversations) {
    if (!conv.last_message_at) continue;
    const isOwner = conv.owner_id === userId;
    const lastRead = isOwner ? conv.owner_last_read_at : conv.client_last_read_at;
    if (!lastRead || new Date(conv.last_message_at) > new Date(lastRead)) {
      count++;
    }
  }
  return count;
}

export function UnreadBadge() {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let focusHandler: (() => void) | null = null;

    async function init() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const uid = user.id;

      async function refetch() {
        const res = await fetch("/api/conversations");
        if (!res.ok) return;
        const conversations: Conversation[] = await res.json();
        if (!cancelled) setUnread(countUnread(conversations, uid));
      }

      await refetch();
      if (cancelled) return;

      const topic = `realtime:unread:${user.id}`;
      const stale = supabase.getChannels().find((ch) => ch.topic === topic);
      if (stale) await supabase.removeChannel(stale);
      if (cancelled) return;

      channel = supabase
        .channel(topic)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages" },
          () => {
            refetch();
          },
        )
        .subscribe();

      focusHandler = refetch;
      window.addEventListener("focus", focusHandler);
    }

    init();

    return () => {
      cancelled = true;
      if (focusHandler) window.removeEventListener("focus", focusHandler);
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, []);

  if (unread === 0) return null;

  return (
    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[9px] font-bold leading-none text-on-error">
      {unread > 99 ? "99+" : unread}
    </span>
  );
}
