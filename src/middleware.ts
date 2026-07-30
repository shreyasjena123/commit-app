import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Supabase session refresh.
 *
 * NOTE ON LOCATION: this file must live at `src/middleware.ts`, not the
 * repository root, because this project keeps its app under `src/`. Next.js
 * silently ignores a root-level middleware.ts in that layout — verified by the
 * build output, which only reports "ƒ Middleware" with the file here.
 *
 * Server Components have read-only cookies, so they cannot persist a rotated
 * access token themselves. Without middleware, a session simply dies when the
 * access token expires (~1h) and the dashboard/history pages start bouncing
 * otherwise-valid users to /login.
 *
 * Calling `getUser()` here forces the refresh, and the rotated cookies are
 * written onto both the forwarded request and the outgoing response.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: Array<{
            name: string;
            value: string;
            options?: CookieOptions;
          }>
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Do not remove: this call is what triggers the refresh. Nothing between the
  // client creation and this line, per Supabase's Next.js integration guidance.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: [
    /*
     * Every path except Next.js internals and static assets — those never carry
     * a session and refreshing on them just burns requests.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
