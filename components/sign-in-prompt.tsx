import { AuthPanel } from "@/components/auth-panel";
import { MobileNav } from "@/components/mobile-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

/** Full page shown when a signed-out visitor opens a members-only page. */
export function SignInPrompt({ title }: { title: string }) {
  return (
    <div className="flex min-h-screen flex-col pb-16 lg:pb-0">
      <SiteHeader user={null} />
      <main className="mx-auto flex w-full max-w-[1280px] flex-1 items-center justify-center px-4 py-16">
        <AuthPanel initialUser={null} title={title} />
      </main>
      <SiteFooter />
      <MobileNav user={null} />
    </div>
  );
}
