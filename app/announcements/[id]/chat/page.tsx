import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import Chat from "@/components/chat";

type Conversation = {
  id: string;
  announcement_id: string;
  patient_id: string | null;
  volunteer_id: string | null;
};

export default async function AnnouncementChatPage({ params }: { params: Promise<{ id: string }> | { id: string } }) {
  const { id } = await params;
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // Try to find an existing conversation for this announcement
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("announcement_id", id)
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("Failed to load conversation:", error);
  }

  const conversation = (data ?? null) as Conversation | null;

  // If a conversation exists, redirect to the canonical conversation page
  if (conversation?.id) {
    redirect(`/announcements/${id}/${conversation.id}`);
  }

  // If no conversation exists, render the chat UI which will create a conversation when the user sends the first message.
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

          <Chat announcementId={id} initialConversationId={null} />
        </div>
      </div>
    </main>
  );
}
