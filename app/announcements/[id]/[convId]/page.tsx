import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import Link from "next/link";
import Chat from "@/components/chat";

export default async function ConversationPage({ params }: { params: Promise<{ id: string; convId: string }> | { id: string; convId: string } }) {
    const { id, convId } = await params;
    const cookieStore = await cookies();
    const supabase = createClient(cookieStore);

    // fetch conversation and verify it belongs to the announcement
    const { data: conv, error: convErr } = await supabase
        .from("conversations")
        .select("*")
        .eq("id", convId)
        .maybeSingle();

    if (convErr || !conv) {
        notFound();
    }

    if (conv.announcement_id !== id) {
        notFound();
    }

    // fetch messages with sender info (server-side render initial messages)
    const { error: msgErr } = await supabase
        .from("messages")
        .select(`*, sender:users(id,name)`)
        .eq("conversation_id", convId)
        .order("created_at", { ascending: true });

    if (msgErr) {
        console.error("Failed to load messages:", msgErr);
    }

    return (
        <main className="bg-background text-on-background">
            <header className="sticky top-0 z-50 bg-surface shadow-sm">
                <div className="mx-auto flex h-20 max-w-[1280px] items-center justify-between px-4 md:px-6 xl:px-8">
                    <Link className="text-[32px] font-bold text-primary" href="/">
                        L&apos;Escale Médicale
                    </Link>
                </div>
            </header>

            <div className="mx-auto max-w-[1280px] px-4 py-10 md:px-6 md:py-14 xl:px-8">
                <div className="mx-auto max-w-2xl">
                    <h1 className="mb-4 text-2xl font-semibold text-primary">Conversation</h1>
                    <p className="mb-6 text-sm text-on-surface-variant">Échangez en privé avec la personne concernée par cette annonce.</p>

                    <Chat announcementId={id} initialConversationId={convId} />
                </div>
            </div>
        </main>
      );
    }