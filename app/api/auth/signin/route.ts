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

  // Sign-in uses Supabase's browser client to establish the private auth session.
  // Keep the no-script fallback from putting a password into the URL.
  return NextResponse.redirect(new URL("/auth?result=javascript-required", request.url), 303);
}
