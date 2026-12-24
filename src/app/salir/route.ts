import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

/** Borra una sesión vencida o cerrada y manda al login. */
export function GET(req: NextRequest) {
  const url = new URL("/login", req.url);
  url.searchParams.set("expirada", "1");
  const res = NextResponse.redirect(url);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
