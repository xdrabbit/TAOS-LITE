// A heartbeat the home screen asks while someone is recording, so a dead
// connection is noticed in seconds instead of at the next 4.5-minute chunk
// (lib/translate/turnStore.ts has why). No auth, no body, no work, no cost
// beyond the request itself; never cached, or the answer would be a lie.
export const runtime = "edge";
export const dynamic = "force-dynamic";

export function GET(): Response {
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}

export function HEAD(): Response {
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
