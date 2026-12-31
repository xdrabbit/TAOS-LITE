// fetch that never touches Next's Data Cache. Next 14 auto-caches fetch in a
// GET-only route handler even under `dynamic = "force-dynamic"`, POSTs and
// authorized requests included, and supabase-js does everything through fetch.
// That handed out one expired Mac download link to everybody (2026-12-29).
// Every server-side Supabase client takes this, so no route has to remember
// `fetchCache = "force-no-store"`.
export const noStoreFetch: typeof fetch = (input, init) => fetch(input, { ...init, cache: "no-store" });
