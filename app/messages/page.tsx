import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { listConversations } from "@/lib/conversations";
import { MobileNav } from "@/components/mobile-nav";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ConversationList } from "@/components/conversation-list";

export default async function MessagesPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return <SignInPrompt title="Connectez-vous pour voir vos messages" />;
  }

  let conversations: Awaited<ReturnType<typeof listConversations>> = [];
  let fetchError: string | null = null;

  try {
    conversations = await listConversations(supabase, user.id);
  } catch (err) {
    fetchError = err instanceof Error ? err.message : "Erreur lors du chargement des messages.";
  }

  return (
    <main className="flex min-h-screen flex-col pb-16 lg:pb-0">
      <SiteHeader user={user} />

      <div className="mx-auto w-full max-w-[1280px] px-4 py-8 md:px-6 xl:px-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight text-on-surface md:text-4xl">Messages</h1>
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
      <SiteFooter />
      <MobileNav user={user} />
    </main>
  );
}
