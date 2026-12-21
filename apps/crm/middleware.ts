import { NextResponse, type NextRequest } from "next/server";

/**
 * Filtro barato: sin cookie de sesión, a la pantalla de entrada. La firma y el
 * usuario se validan en el servidor (lib/sesion.ts), no aquí.
 */
const PUBLICAS = ["/entrar", "/registro"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLICAS.some((p) => pathname.startsWith(p)) || req.cookies.has("crm_sesion")) {
    return NextResponse.next();
  }
  return NextResponse.redirect(new URL("/entrar", req.url));
}

export const config = {
  matcher: ["/((?!_next/|api/|favicon|icon).*)"],
};
