import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin) {
    let originUrl: URL;
    try {
      originUrl = new URL(origin);
    } catch {
      return NextResponse.json({ error: "Недопустимый источник запроса." }, { status: 403 });
    }
    const requestHosts = [request.headers.get("x-forwarded-host"), request.headers.get("host")]
      .filter((host): host is string => Boolean(host))
      .map((host) => host.split(",")[0].trim().toLowerCase());
    if (!requestHosts.includes(originUrl.host.toLowerCase())) {
      return NextResponse.json({ error: "Недопустимый источник запроса." }, { status: 403 });
    }
  }

  const form = await request.formData();
  const displayName = String(form.get("displayName") ?? "").trim();
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (displayName.length < 2 || displayName.length > 60 || !email || password.length < 8) {
    return NextResponse.redirect(new URL("/auth?mode=signup&result=error", request.url), 303);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return NextResponse.redirect(new URL("/auth?mode=signup&result=error", request.url), 303);
  }

  const supabase = createClient(url, key, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  });
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  });
  if (error) {
    return NextResponse.redirect(new URL("/auth?mode=signup&result=error", request.url), 303);
  }

  const result = data.session ? "created" : "check-email";
  return NextResponse.redirect(new URL(`/auth?result=${result}`, request.url), 303);
}
