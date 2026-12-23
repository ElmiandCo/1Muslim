import {GUEST_MAINTENANCE} from "../../app/lib/guest-maintenance";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  // Keep OAuth PKCE cookies and callback on one origin. A cross-domain callback
  // can lose the stored OAuth state and strand viewers on an error screen.
  const host = request.nextUrl.hostname.toLowerCase();
  if (host === "1muslim.vercel.app" || host === "www.1muslim.live" || host === "1muslimlive.com" || host === "www.1muslimlive.com") {
    const canonical = new URL(request.nextUrl.pathname + request.nextUrl.search, "https://1muslim.live");
    return NextResponse.redirect(canonical, 307);
  }
  // Exactly this device-only page is guest-safe. Never allow a /drive prefix:
  // private collection routes and APIs keep their own authorization boundaries.
  const deviceFilesPage = request.nextUrl.pathname === "/drive";
  if(GUEST_MAINTENANCE){
    const path=request.nextUrl.pathname;
    // Server boundary: existing signed-in cookies do not grant member pages
    // while the maintenance UI is guest-only. No Supabase auth call here.
    if(path.startsWith("/api/")){
      // Keep provider callbacks (including Stripe webhooks) and existing
      // endpoint-level authorization intact; reject user-facing auth APIs.
      if(path==="/api/auth"||path.startsWith("/api/auth/"))
        return NextResponse.json({error:"Account access is temporarily unavailable.",maintenance:true},{status:503,headers:{"Cache-Control":"no-store"}});
      return NextResponse.next({request});
    }
    const publicPath=deviceFilesPage||path==="/"||path==="/search"||path==="/about"||path==="/platform"||
      path==="/features"||path.startsWith("/features/")||path==="/growth"||path==="/data-policy"||
      path.startsWith("/quran-recitals")||path.startsWith("/terms")||path.startsWith("/privacy")||
      path.startsWith("/_next/")||path.startsWith("/assets/")||path.startsWith("/videos/")||
      path.startsWith("/favicon")||path.startsWith("/robots")||path.startsWith("/sitemap")||
      path.startsWith("/.well-known/")||/\\.[a-z0-9]{2,6}$/i.test(path);
    if(publicPath)return NextResponse.next({request});
    const destination=new URL("/search",request.url);
    if(path!=="/hudhud")destination.searchParams.set("maintenance","account");
    return NextResponse.redirect(destination,307);
  }
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );

          supabaseResponse = NextResponse.next({ request });

          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );

          Object.entries(headers).forEach(([key, value]) => {
            supabaseResponse.headers.set(key, value);
          });
        },
      },
    }
  );

  // The public Search Home is the landing page for everybody. Visitors may search
  // without an account, while protected profile, post and messaging routes still
  // require authentication. Never elevate guest access to member-only data.
  // Keep auth callbacks, static assets, legal pages and API endpoints accessible.
  const pathname = request.nextUrl.pathname;
  // Only editorial/marketing pages are public. Keep member content, profiles,
  // conversations, and application tools behind the existing auth boundary.
  // This also allows search and AI crawlers to read genuine product information.
  const publicInformationPage = pathname === "/about" ||
    pathname === "/platform" || pathname === "/features" ||
    pathname.startsWith("/features/") || pathname === "/growth" ||
    pathname === "/data-policy" || pathname === "/llms.txt" ||
    // Public pricing only; payment, claim and entitlement verification still require authentication.
    pathname === "/membership" || pathname === "/membership/sponsor" ||
    (process.env.VERCEL_ENV==="preview"&&process.env.MEMBERSHIP_GUEST_TEST_ENABLED==="true"&&pathname === "/membership/guest-test");
  const guestAllowed = deviceFilesPage || publicInformationPage || pathname === "/" || pathname === "/search" || pathname.startsWith("/quran-recitals") || pathname === "/messages" || pathname.startsWith("/messages/call/") || pathname === "/messenger-design" || pathname.startsWith("/auth") ||
    pathname.startsWith("/terms") || pathname.startsWith("/privacy") ||
    pathname.startsWith("/api/") || pathname.startsWith("/_next/") ||
    pathname.startsWith("/assets/") || pathname.startsWith("/videos/") ||
    pathname.startsWith("/favicon") || pathname.startsWith("/robots") ||
    pathname.startsWith("/sitemap") || pathname.startsWith("/.well-known/") ||
    /\\.[a-z0-9]{2,6}$/i.test(pathname);
  if (!guestAllowed) {
    const user = await Promise.race([supabase.auth.getUser().then(({data})=>data.user).catch(()=>null),new Promise<null>(resolve=>setTimeout(()=>resolve(null),3500))]);
    if (!user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/auth";
      loginUrl.search = "";
      loginUrl.searchParams.set("next", pathname + request.nextUrl.search);
      const redirect = NextResponse.redirect(loginUrl);
      supabaseResponse.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie));
      return redirect;
    }
  }
  // Public routes must not block on an external auth refresh: Supabase latency
  // can otherwise exhaust the Vercel middleware 25-second response deadline.
  return supabaseResponse;
}
