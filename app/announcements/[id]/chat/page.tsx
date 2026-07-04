import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { startConversation } from "@/lib/conversations";

export default async function AnnouncementChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className="bg-background text-on-background">
        <div className="mx-auto flex min-h-screen max-w-[1280px] flex-col items-center justify-center px-4">
          <p className="text-on-surface-variant">Vous devez être connecté pour envoyer un message.</p>
          <Link className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary" href="/">
            Retour à l&apos;accueil
          </Link>
        </div>
      </main>
    );
  }

  let conversation: Awaited<ReturnType<typeof startConversation>>;

  try {
    conversation = await startConversation(supabase, user.id, id);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Une erreur est survenue";

    return (
      <main className="bg-background text-on-background">
        <div className="mx-auto flex min-h-screen max-w-[1280px] flex-col items-center justify-center px-4 text-center">
          <span className="material-symbols-outlined mb-4 text-5xl text-outline">error</span>
          <p className="text-on-surface-variant">{message}</p>
          <Link className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary" href={`/announcements/${id}`}>
            Retour à l&apos;annonce
          </Link>
        </div>
      </main>
    );
  }

  redirect(`/announcements/${id}/${conversation.id}`);
}
