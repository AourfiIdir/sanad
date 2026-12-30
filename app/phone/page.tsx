import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { MobileNav } from "@/components/mobile-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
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
    <main className="flex min-h-screen flex-col pb-16 lg:pb-0">
      <SiteHeader user={user} />

      <section className="mx-auto w-full max-w-[1280px] px-4 py-16 md:px-6 md:py-24 xl:px-8">
        <div className="mx-auto max-w-[720px] text-center">
          <h1 className="mb-4 text-3xl font-bold tracking-tight text-on-surface md:text-4xl">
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
      <SiteFooter />
      <MobileNav user={user} />
    </main>
  );
}
