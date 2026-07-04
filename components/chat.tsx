"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient as createBrowserClient } from "@/utils/supabase/client";

const supabase = createBrowserClient();

type Props = {
  announcementId: string;
  initialConversationId: string | null;
};

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  sender?: { id: string; name?: string };
};

export default function Chat({ announcementId, initialConversationId }: Props) {
  const [conversationId, setConversationId] = useState<string | null>(initialConversationId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function init() {
      // If no conversation id, try to find or create one server-side via a simple upsert
      if (!conversationId) {
        const { data } = await supabase
          .from("conversations")
          .select("id")
          .eq("announcement_id", announcementId)
          .limit(1)
          .maybeSingle();

        if (data?.id) {
          setConversationId(data.id);
        }
      }

      if (!conversationId) return;

      // load existing messages
      const { data: msgs } = await supabase
        .from("messages")
        .select(`*, sender:users(id,name)`)
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });

      setMessages((msgs ?? []) as Message[]);

      // subscribe to new messages
      channel = supabase
        .channel(`public:messages:conversation_id=eq.${conversationId}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, (payload) => {
          setMessages((prev) => [...prev, payload.new as Message]);
        })
        .subscribe();
    }

    init();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [announcementId, conversationId]);

  const send = async () => {
    if (!text.trim()) return;
    setLoading(true);

    try {
      // create conversation if missing
      let convId = conversationId;
      if (!convId) {
        const { data: convData, error: convErr } = await supabase
          .from("conversations")
          .insert({ announcement_id: announcementId })
          .select("id")
          .limit(1)
          .single();

        if (convErr) throw convErr;
        convId = convData.id;
        setConversationId(convId);
      }

      const { error } = await supabase.from("messages").insert({ conversation_id: convId, content: text });

      if (error) throw error;
      setText("");
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const grouped = useMemo(() => {
    return messages;
  }, [messages]);

  return (
    <div className="flex flex-col gap-4">
      <div className="h-[480px] overflow-y-auto rounded-lg border border-outline-variant/30 bg-surface-container-low p-4">
        {grouped.length ? (
          grouped.map((m) => (
            <div key={m.id} className="mb-3">
              <div className="mb-1 flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold">{(m.sender?.name ?? "?").split(" ").map(s=>s[0]).slice(0,2).join("")}</div>
                <div>
                  <p className="text-sm font-semibold text-primary">{m.sender?.name ?? "Utilisateur"}</p>
                  <p className="text-xs text-on-surface-variant">{new Date(m.created_at).toLocaleString()}</p>
                </div>
              </div>
              <div className="rounded-lg bg-surface p-3 text-sm text-on-surface-variant">{m.content}</div>
            </div>
          ))
        ) : (
          <p className="text-sm text-on-surface-variant">Aucun message pour l&apos;instant. Envoyez le premier message.</p>
        )}
      </div>

      <div className="flex gap-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Écrire un message..."
          className="flex-1 rounded-lg border border-outline-variant bg-surface-container-low p-3 text-sm outline-none"
        />
        <button onClick={send} disabled={loading} className="rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-on-primary">
          Envoyer
        </button>
      </div>
    </div>
  );
}
