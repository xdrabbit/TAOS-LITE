// The TAOS Mac app download (2026-12-22). Tom's decision: the Mac app is not
// in the Mac App Store (its sandbox stops it typing into other apps), so it is
// a Developer ID–signed, notarized zip, downloadable only by signed-in people.
// The zip lives in a PRIVATE Storage bucket; GET /api/mac-download hands a
// signed-in caller a short-lived link to it. A new release = upload the new zip
// to the bucket and change MAC_APP_FILE / MAC_APP_VERSION here.

export const MAC_APP_BUCKET = "mac-app";
export const MAC_APP_FILE = "TAOS-Dictate-1.0.2-13.zip";
export const MAC_APP_VERSION = "1.0.2";
/** How long a download link works. Long enough to start a 3 MB download. */
export const MAC_APP_LINK_SECONDS = 300;
