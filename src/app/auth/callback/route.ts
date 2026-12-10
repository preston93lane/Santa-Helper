import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const rawNext = searchParams.get("next") ?? "/";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
  const supabase = await createClient();

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const handoff = searchParams.get("h");

  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  if (ok) return NextResponse.redirect(new URL(next, origin));

  // The link opened in a different browser than the one that asked for it (on iPhone: Safari
  // instead of the home-screen app). Pass the code back so the app can finish signing in.
  if (code && handoff && /^[A-Za-z0-9-]{20,100}$/.test(handoff)) {
    const { error } = await supabase.rpc("put_sign_in_handoff", { p_id: handoff, p_code: code });
    if (!error) return NextResponse.redirect(new URL("/auth/handoff", origin));
  }
  return NextResponse.redirect(new URL("/login?error=link", origin));
}
