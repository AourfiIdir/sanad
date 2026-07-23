import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "@/components/mobile-nav";
import { PhoneForm } from "@/components/phone-form";

type PhonePageSearchParams = {
  next?: string | string[];
};

function normalizeSearchParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function PhonePage(props: { searchParams?: PhonePageSearchParams | Promise<PhonePageSearchParams> }) {
  const searchParams = props.searchParams ? await props.searchParams : {};
  const redirectTo = normalizeSearchParam(searchParams.next) || "/";

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const { data: profile } = await supabase
    .from("users")
    .select("phone")
    .eq("id", user.id)
    .single();

  if (profile?.phone) {
    redirect(redirectTo);
  }

  return (
    <main className="bg-surface text-on-surface selection:bg-secondary-container pt-28 md:pt-0">
      <header className="sticky top-0 z-50 bg-surface shadow-sm">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 md:h-20 md:px-6 xl:px-8">
          <Link className="text-xl font-bold text-primary md:text-[32px]" href="/">
            L&apos;Escale Médicale
          </Link>

          <nav className="hidden items-center gap-8 md:flex">
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-secondary" href="/">
              Accueil
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-secondary" href="/announcements">
              Dons
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-secondary" href="/my-announcements">
              Mes annonces
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-secondary" href="/my-demands">
              Mes demandes
            </Link>
            <Link className="text-sm font-medium text-on-surface-variant transition-colors hover:text-secondary" href="/messages">
              Messages
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-[1280px] px-4 py-16 md:px-6 md:py-24 xl:px-8">
        <div className="mx-auto max-w-[720px] text-center">
          <h1 className="mb-4 text-3xl font-semibold text-primary md:text-[32px] md:leading-10">
            Votre numéro de téléphone
          </h1>
          <p className="text-base leading-7 text-on-surface-variant md:text-lg">
            Cette étape est facultative. Vous pouvez la passer et compléter votre profil plus tard.
          </p>
        </div>

        <div className="mx-auto mt-10 flex justify-center">
          <PhoneForm user={user} redirectTo={redirectTo} />
        </div>
      </section>

      <footer className="border-t border-outline-variant bg-surface-container-highest">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-4 px-4 py-6 text-center md:flex-row md:px-6 xl:px-8">
          <div>
            <p className="text-lg font-bold text-primary">L&apos;Escale Médicale</p>
            <p className="mt-1 text-xs text-on-surface-variant">&copy; 2024 L&apos;Escale Médicale. Solidarité Fortimel Algérie.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-sm text-on-surface-variant">
            <Link className="transition-colors hover:text-secondary" href="/">
              À propos
            </Link>
            <Link className="transition-colors hover:text-secondary" href="#">
              Contact
            </Link>
            <Link className="transition-colors hover:text-secondary" href="#">
              Mentions légales
            </Link>
            <Link className="transition-colors hover:text-secondary" href="#">
              Aide
            </Link>
          </div>
        </div>
      </footer>
      <MobileNav user={user} />
    </main>
  );
}
