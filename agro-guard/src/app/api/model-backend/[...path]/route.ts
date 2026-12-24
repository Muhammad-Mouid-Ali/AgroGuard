import type { NextRequest } from "next/server";

/**
 * Reverse proxy to the Python FastAPI app.
 * Replaces next.config rewrites (often broken with Turbopack → external localhost).
 *
 * Browser calls: /api/model-backend/latest-pest, /api/model-backend/stream-logs, etc.
 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function upstreamBase(): string {
  const u =
    process.env.MODEL_BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:8000";
  return u.replace(/\/$/, "");
}

function targetUrl(req: NextRequest, segments: string[]): string {
  const path = segments.length ? segments.join("/") : "";
  const q = req.nextUrl.search || "";
  return `${upstreamBase()}/${path}${q}`;
}

async function proxy(req: NextRequest, segments: string[]): Promise<Response> {
  const url = targetUrl(req, segments);

  const headers = new Headers(req.headers);
  for (const h of [
    "host",
    "connection",
    "keep-alive",
    "transfer-encoding",
    "content-length",
  ]) {
    headers.delete(h);
  }

  const method = req.method;
  const hasBody = !["GET", "HEAD"].includes(method);
  const body = hasBody ? await req.arrayBuffer() : undefined;

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      cache: "no-store",
    });
  } catch (e) {
    console.error("[model-backend proxy] fetch failed:", url, e);
    return Response.json(
      {
        error: "upstream_unreachable",
        message:
          "Could not connect to the model backend. Start uvicorn and check MODEL_BACKEND_URL in .env.local.",
        target: url,
      },
      { status: 502 }
    );
  }

  const outHeaders = new Headers(res.headers);
  outHeaders.delete("transfer-encoding");

  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers: outHeaders,
  });
}

type RouteCtx = { params: Promise<{ path?: string[] }> };

export async function GET(req: NextRequest, ctx: RouteCtx) {
  const { path = [] } = await ctx.params;
  return proxy(req, path);
}

export async function POST(req: NextRequest, ctx: RouteCtx) {
  const { path = [] } = await ctx.params;
  return proxy(req, path);
}

export async function PUT(req: NextRequest, ctx: RouteCtx) {
  const { path = [] } = await ctx.params;
  return proxy(req, path);
}

export async function PATCH(req: NextRequest, ctx: RouteCtx) {
  const { path = [] } = await ctx.params;
  return proxy(req, path);
}

export async function DELETE(req: NextRequest, ctx: RouteCtx) {
  const { path = [] } = await ctx.params;
  return proxy(req, path);
}

export async function OPTIONS() {
  return new Response(null, { status: 204 });
}
