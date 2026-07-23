import { cookies } from "next/headers";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "@/components/mobile-nav";
import { MyAnnouncements } from "@/components/my-announcements";

export default async function MyAnnouncementsPage() {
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
              <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/messages">
                Messages
              </Link>
            </nav>
            <Link className="hidden rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition hover:opacity-90 md:inline-flex" href="/">
              Retour
            </Link>
          </div>
        </header>
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-center px-4 py-20 text-center">
          <span className="material-symbols-outlined mb-4 text-5xl text-outline">campaign</span>
          <p className="text-lg text-on-surface-variant">Connectez-vous pour voir vos annonces.</p>
          <Link className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary" href="/">
            Retour à l&apos;accueil
          </Link>
        </div>
        <MobileNav user={null} />
      </main>
    );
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
  let reservationsByAnnouncement: Record<string, Array<{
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

    announcements = (data ?? []).map((a: any) => ({
      ...a,
      product: Array.isArray(a.product) ? a.product[0] ?? null : a.product ?? null,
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

        const clientMap = new Map((clients ?? []).map((c: any) => [c.id, c.name ?? "Utilisateur"]));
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
            <Link className="border-b-2 border-primary pb-1 text-sm font-semibold text-primary" href="/my-announcements">
              Mes annonces
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/my-demands">
              Mes demandes
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-primary" href="/messages">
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
          <h1 className="text-3xl font-semibold text-primary md:text-[32px] md:leading-10">Mes annonces</h1>
          <p className="mt-1 text-base text-on-surface-variant md:text-lg">Gérez vos annonces publiées.</p>
        </div>

        {fetchError ? (
          <div className="rounded-xl border border-dashed border-error/30 bg-error-container/20 px-6 py-12 text-center">
            <span className="material-symbols-outlined mb-2 text-3xl text-error">error</span>
            <p className="text-error">{fetchError}</p>
          </div>
        ) : (
          <MyAnnouncements announcements={announcements} userId={user.id} reservationsByAnnouncement={reservationsByAnnouncement} />
        )}
      </div>
      <MobileNav user={user} />
    </main>
  );
}
