import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "@/components/mobile-nav";
import { SignInPrompt } from "@/components/sign-in-prompt";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { MyAnnouncements } from "@/components/my-announcements";

export default async function MyAnnouncementsPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return <SignInPrompt title="Connectez-vous pour voir vos annonces" />;
  }

  let announcements: Array<{
    id: string;
    type: "offer" | "need";
    quantity: number | null;
    remaining_quantity: number | null;
    status: string;
    wilaya: string | null;
    daira: string | null;
    travel_date: string | null;
    message: string | null;
    created_at: string;
    product: { id: string; name: string } | null;
  }> = [];
  const reservationsByAnnouncement: Record<string, Array<{
    id: string;
    quantity: number;
    status: string;
    created_at: string;
    client_name: string;
  }>> = {};
  let fetchError: string | null = null;

  try {
    const { data, error } = await supabase
      .from("announcements")
      .select("id, type, quantity, remaining_quantity, status, wilaya, daira, travel_date, message, created_at, product:products(id, name)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    announcements = (data ?? []).map((a) => ({
      ...a,
      // supabase-js types to-one embeds as arrays; at runtime it is an object
      product: (Array.isArray(a.product) ? a.product[0] ?? null : a.product ?? null) as { id: string; name: string } | null,
    }));

    // Fetch reservations for all user's announcements
    if (announcements.length > 0) {
      const announcementIds = announcements.map((a) => a.id);
      const { data: convs } = await supabase
        .from("conversations")
        .select("announcement_id, id, client_id")
        .in("announcement_id", announcementIds);

      if (convs && convs.length > 0) {
        const convIds = convs.map((c) => c.id);
        const { data: resRows } = await supabase
          .from("reservations")
          .select("id, quantity, status, created_at, conversation_id")
          .in("conversation_id", convIds)
          .order("created_at", { ascending: false });

        // Fetch client names
        const clientIds = [...new Set(convs.map((c) => c.client_id))];
        const { data: clients } = await supabase
          .from("user_public_profile")
          .select("id, name")
          .in("id", clientIds);

        const clientMap = new Map<string, string>(
          (clients ?? []).map((c: { id: string; name: string | null }) => [c.id, c.name ?? "Utilisateur"]),
        );
        const convToAnn = new Map(convs.map((c) => [c.id, c.announcement_id]));

        for (const r of resRows ?? []) {
          const annId = convToAnn.get(r.conversation_id);
          if (!annId) continue;
          if (!reservationsByAnnouncement[annId]) reservationsByAnnouncement[annId] = [];
          const conv = convs.find((c) => c.id === r.conversation_id);
          reservationsByAnnouncement[annId].push({
            id: r.id,
            quantity: r.quantity,
            status: r.status,
            created_at: r.created_at,
            client_name: clientMap.get(conv?.client_id) ?? "Utilisateur",
          });
        }
      }
    }
  } catch (err) {
    fetchError = err instanceof Error ? err.message : "Erreur lors du chargement de vos annonces.";
  }

  return (
    <main className="flex min-h-screen flex-col pb-16 lg:pb-0">
      <SiteHeader user={user} />

      <div className="mx-auto w-full max-w-[1280px] px-4 py-8 md:px-6 xl:px-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight text-on-surface md:text-4xl">Mes annonces</h1>
          <p className="mt-1 text-base text-on-surface-variant md:text-lg">Gérez vos annonces publiées.</p>
        </div>

        {fetchError ? (
          <div className="rounded-xl border border-dashed border-error/30 bg-error-container/20 px-6 py-12 text-center">
            <span className="material-symbols-outlined mb-2 text-3xl text-error">error</span>
            <p className="text-error">{fetchError}</p>
          </div>
        ) : (
          <MyAnnouncements announcements={announcements} reservationsByAnnouncement={reservationsByAnnouncement} />
        )}
      </div>
      <SiteFooter />
      <MobileNav user={user} />
    </main>
  );
}
