import { cookies } from "next/headers";
import { Suspense } from "react";
import { AnnouncementsBrowser, type AnnouncementPreview } from "@/components/announcements-browser";
import { createClient } from "@/utils/supabase/server";
import { resolveProductImageSrc } from "@/lib/product-images";


type AnnouncementSearchParams = {
  wilaya?: string | string[];
  type?: string | string[];
};

type AnnouncementsPageProps = {
  searchParams?: AnnouncementSearchParams | Promise<AnnouncementSearchParams>;
};

function AnnouncementsPageSkeleton() {
  return (
    <main className="bg-background text-on-background">
      <header className="sticky top-0 z-50 border-b border-outline-variant/30 bg-surface/95 shadow-[0_1px_0_rgba(15,82,186,0.04)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 md:h-20 md:px-6 xl:px-8">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 animate-pulse rounded-full bg-surface-container-high" />
            <div className="h-6 w-48 animate-pulse rounded bg-surface-container-high" />
          </div>
          <div className="hidden h-5 w-80 animate-pulse rounded bg-surface-container-high md:block" />
          <div className="flex items-center gap-2">
            <div className="h-10 w-28 animate-pulse rounded-lg bg-surface-container-high" />
            <div className="h-10 w-24 animate-pulse rounded-lg bg-surface-container-high" />
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 py-6 md:px-6 xl:flex-row xl:px-8 xl:py-8">
        <aside className="w-full xl:w-72">
          <div className="h-[620px] animate-pulse rounded-xl border border-outline-variant/30 bg-surface-container-lowest" />
        </aside>

        <section className="min-w-0 flex-1 space-y-6">
          <div className="h-28 animate-pulse rounded-[1.25rem] border border-outline-variant/30 bg-surface-container-lowest" />
          <div className="grid gap-6 lg:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-[380px] animate-pulse rounded-xl border border-outline-variant/30 bg-surface-container-lowest" />
            ))}
          </div>
        </section>

        <aside className="w-full xl:w-80">
          <div className="h-[420px] animate-pulse rounded-xl border border-outline-variant/30 bg-surface-container-lowest" />
        </aside>
      </main>
    </main>
  );
}

function normalizeSearchParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function AnnouncementsPageContent({ searchParams }: AnnouncementsPageProps) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const resolvedSearchParams = searchParams ? await searchParams : {};

  const { data: { user } } = await supabase.auth.getUser();

  const { data: announcements, error } = await supabase
    .from('announcements')
    .select(`
      *,
      product:products(*)
    `)
    .order('created_at', { ascending: false });

  if (error) {
    console.error("Failed to load announcements page:", error);
  }

  const raw = (announcements ?? []) as (Omit<AnnouncementPreview, "user"> & { user_id: string; remaining_quantity: number | null; status: string })[];

  // fetch users separately (avoids dependency on FK relationships for joins)
  const userIds = [...new Set(raw.map((a) => a.user_id).filter(Boolean))];
  const userMap: Record<string, { id: string; name: string; city: string | null }> = {};

  if (userIds.length > 0) {
    const { data: users } = await supabase
      .from("user_public_profile")
      .select("id, name, city")
      .in("id", userIds);
    for (const u of users ?? []) {
      userMap[u.id] = u;
    }
  }

  const enriched = raw.map((a) => ({
    ...a,
    product: a.product
      ? {
          ...a.product,
          imageUrl: (() => {
            const imageSrc = resolveProductImageSrc(a.product);

            if (!imageSrc) {
              return null;
            }

            if (typeof imageSrc === "string") {
              return imageSrc;
            }

            return supabase.storage.from(imageSrc.bucket).getPublicUrl(imageSrc.path).data.publicUrl;
          })(),
        }
      : null,
    user: userMap[a.user_id] ?? null,
  })) as AnnouncementPreview[];

  return (
    <AnnouncementsBrowser
      announcements={enriched}
      initialTab={normalizeSearchParam(resolvedSearchParams.type) === "need" ? "need" : normalizeSearchParam(resolvedSearchParams.type) === "offer" ? "offer" : "all"}
      initialWilaya={normalizeSearchParam(resolvedSearchParams.wilaya) ?? ""}
      user={user}
    />
  );
}

export default function AnnouncementsPage(props: AnnouncementsPageProps) {
  return (
    <Suspense fallback={<AnnouncementsPageSkeleton />}>
      <AnnouncementsPageContent {...props} />
    </Suspense>
  );
}