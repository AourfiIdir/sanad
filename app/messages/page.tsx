import { cookies } from "next/headers";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { listConversations } from "@/lib/conversations";
import { MobileNav } from "@/components/mobile-nav";
import { ConversationList } from "@/components/conversation-list";

export default async function MessagesPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className="bg-background text-on-background pt-28 md:pt-0">
        <header className="sticky top-0 z-50 border-b border-outline-variant/30 bg-surface/95 shadow-sm">
          <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 md:h-20 md:px-6 xl:px-8">
            <Link className="text-xl font-semibold tracking-tight text-primary md:text-2xl" href="/">
              L&apos;Escale Médicale
            </Link>
            <nav className="hidden items-center gap-8 md:flex">
              <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/">
                Accueil
              </Link>
              <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/announcements">
                Dons
              </Link>
              <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/my-announcements">
                Mes annonces
              </Link>
            </nav>
            <Link className="hidden rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition hover:opacity-90 md:inline-flex" href="/">
              Retour
            </Link>
          </div>
        </header>
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-center px-4 py-20 text-center">
          <span className="material-symbols-outlined mb-4 text-5xl text-outline">chat</span>
          <p className="text-lg text-on-surface-variant">Connectez-vous pour voir vos messages.</p>
          <Link className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary" href="/">
            Retour à l&apos;accueil
          </Link>
        </div>
        <MobileNav user={null} />
      </main>
    );
  }

  let conversations: Awaited<ReturnType<typeof listConversations>> = [];
  let fetchError: string | null = null;

  try {
    conversations = await listConversations(supabase, user.id);
  } catch (err) {
    fetchError = err instanceof Error ? err.message : "Erreur lors du chargement des messages.";
  }

  return (
    <main className="bg-background text-on-background pt-28 md:pt-0">
      <header className="sticky top-0 z-50 border-b border-outline-variant/30 bg-surface/95 shadow-sm">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 md:h-20 md:px-6 xl:px-8">
          <Link className="text-xl font-semibold tracking-tight text-primary md:text-2xl" href="/">
            L&apos;Escale Médicale
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/">
              Accueil
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/announcements">
              Dons
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/my-announcements">
              Mes annonces
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/my-demands">
              Mes demandes
            </Link>
            <Link className="border-b-2 border-primary pb-1 text-sm font-semibold text-primary" href="/messages">
              Messages
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link className="hidden rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition hover:opacity-90 md:inline-flex" href="/publish">
              Publier
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1280px] px-4 py-8 md:px-6 xl:px-8">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold text-primary md:text-[32px] md:leading-10">Messages</h1>
          <p className="mt-1 text-base text-on-surface-variant md:text-lg">Toutes vos conversations d&apos;entraide.</p>
        </div>

        {fetchError ? (
          <div className="rounded-xl border border-dashed border-error/30 bg-error-container/20 px-6 py-12 text-center">
            <span className="material-symbols-outlined mb-2 text-3xl text-error">error</span>
            <p className="text-error">{fetchError}</p>
          </div>
        ) : (
          <ConversationList conversations={conversations} userId={user.id} />
        )}
      </div>
      <MobileNav user={user} />
    </main>
  );
}
