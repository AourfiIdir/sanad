import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextPath = requestUrl.searchParams.get("next") ?? "/";
  const redirectUrl = new URL(nextPath, request.url);

  if (!code) {
    redirectUrl.searchParams.set("error", "missing_oauth_code");
    return NextResponse.redirect(redirectUrl);
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    redirectUrl.searchParams.set("error", "oauth_exchange_failed");
    return NextResponse.redirect(redirectUrl);
  }

  const user = data.user;

  if (user) {
    await supabase.from("users").upsert(
      {
        id: user.id,
        name: user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "Anonyme",
        email: user.email,
        avatar_url: user.user_metadata?.avatar_url,
      },
      { onConflict: "id" },
    );

    const { data: profile } = await supabase
      .from("users")
      .select("phone")
      .eq("id", user.id)
      .single();

    if (!profile?.phone) {
      const phoneUrl = new URL("/phone", request.url);
      phoneUrl.searchParams.set("next", nextPath);
      return NextResponse.redirect(phoneUrl);
    }
  }

  return NextResponse.redirect(redirectUrl);
}