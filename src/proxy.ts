import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase auth session on every request.
 *
 * Server Components cannot write cookies, so the refreshed access/refresh
 * tokens have to be written here instead. Without this, a signed-in user's
 * session would silently expire.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          // Make the new cookies visible to the rest of this request...
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }

          // ...then rebuild the response so it carries them downstream.
          response = NextResponse.next({ request });

          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }

          // Responses that set auth cookies must never be cached by a CDN or
          // reverse proxy, or one user's token could be served to another.
          for (const [key, value] of Object.entries(headers)) {
            response.headers.set(key, value);
          }
        },
      },
    },
  );

  // Touching the session is what triggers the refresh. This must happen before
  // the response is returned, otherwise refreshed cookies are lost.
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  matcher: [
    /*
     * Run on every path except:
     * - _next/static, _next/image (build output)
     * - favicon.ico, and common static image/font files
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?)$).*)",
  ],
};
