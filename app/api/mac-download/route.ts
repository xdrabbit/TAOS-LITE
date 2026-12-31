import { getUserFromRequest } from "@/lib/authServer";
import { MAC_APP_BUCKET, MAC_APP_FILE, MAC_APP_LINK_SECONDS, MAC_APP_VERSION } from "@/lib/macApp";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// GET /api/mac-download → { url, version } for any signed-in account.
// `Authorization: Bearer <Supabase access token>`, like every TAOS route.
// Signed out: 401. Zip not uploaded yet (or Storage down): 503.
// The link is a Storage signed URL that expires after MAC_APP_LINK_SECONDS.

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: Request): Promise<Response> {
  const user = await getUserFromRequest(req);
  if (!user) return Response.json({ error: "Sign in first." }, { status: 401, headers: NO_STORE });

  const { data, error } = await supabaseAdmin.storage
    .from(MAC_APP_BUCKET)
    .createSignedUrl(MAC_APP_FILE, MAC_APP_LINK_SECONDS, { download: MAC_APP_FILE });
  if (error || !data?.signedUrl) {
    return Response.json({ error: "The download isn't available right now." }, { status: 503, headers: NO_STORE });
  }
  return Response.json({ url: data.signedUrl, version: MAC_APP_VERSION }, { headers: NO_STORE });
}
