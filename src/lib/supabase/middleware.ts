import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { isProtectedPath, safeReturnTo } from "@/lib/navigation";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          const existingCookies = response.cookies.getAll();
          request.cookies.set({ name, value, ...options });
          response = NextResponse.next({ request });
          for (const cookie of existingCookies) response.cookies.set(cookie);
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          const existingCookies = response.cookies.getAll();
          request.cookies.set({ name, value: "", ...options });
          response = NextResponse.next({ request });
          for (const cookie of existingCookies) response.cookies.set(cookie);
          response.cookies.set({ name, value: "", ...options });
        }
      }
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  if (!user && isProtectedPath(request.nextUrl.pathname)) {
    const destination = request.nextUrl.clone();
    destination.pathname = "/login";
    destination.search = "";
    destination.searchParams.set("returnTo", safeReturnTo(request.nextUrl.pathname + request.nextUrl.search));
    const redirect = NextResponse.redirect(destination);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }
  if (isProtectedPath(request.nextUrl.pathname) || ["/login", "/register", "/"].includes(request.nextUrl.pathname)) response.headers.set("Cache-Control", "private, no-store");
  return response;
}
