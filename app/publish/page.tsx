import { cookies } from "next/headers";
import { MobileNav } from "@/components/mobile-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { PublishAnnouncementForm } from "@/components/publish-announcement-form";
import { createClient } from "@/utils/supabase/server";

type PublishIntent = "offer" | "need";

type PublishPageSearchParams = {
  intent?: string | string[];
};

function normalizeSearchParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function toIntent(value: string | undefined): PublishIntent {
  return value === "need" ? "need" : "offer";
}

async function PublishPageContent({ initialIntent }: { initialIntent: PublishIntent }) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="flex min-h-screen flex-col pb-16 lg:pb-0">
      <SiteHeader user={user} />

      <div className="mx-auto w-full max-w-[1280px] px-4 py-10 md:px-6 md:py-14 xl:px-8">
        <div className="mx-auto mb-10 max-w-[720px] text-center">
          <h1 className="mb-4 text-3xl font-bold tracking-tight text-on-surface md:text-4xl">Publier une annonce</h1>
          <p className="text-base leading-7 text-on-surface-variant md:text-lg">
            Vous avez du Fortimel à offrir, ou vous en cherchez pour un patient ? Décrivez votre situation, cela prend deux minutes.
          </p>
        </div>

        <div className="mx-auto grid max-w-[840px] gap-8">
          <PublishAnnouncementForm initialIntent={initialIntent} initialUser={user} />

          <p className="text-center leading-7 text-on-surface-variant">
            Votre numéro n&apos;apparaît jamais sur l&apos;annonce : les personnes intéressées vous écrivent par la messagerie.
          </p>
        </div>
      </div>
      <SiteFooter />
      <MobileNav user={user} />
    </main>
  );
}

export default async function PublishPage(props: { searchParams?: PublishPageSearchParams | Promise<PublishPageSearchParams> }) {
  const searchParams = props.searchParams ? await props.searchParams : {};

  return <PublishPageContent initialIntent={toIntent(normalizeSearchParam(searchParams.intent))} />;
}