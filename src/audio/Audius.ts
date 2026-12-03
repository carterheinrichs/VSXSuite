const API = "https://api.audius.co/v1";
export interface AudiusTrack {
  id: string;
  title: string;
  user: { name: string };
  is_downloadable: boolean;
  is_download_gated?: boolean;
  download_conditions?: unknown;
  orig_filename?: string;
  is_original_available?: boolean;
}
export const canDownload = (track: AudiusTrack) =>
  track.is_downloadable === true &&
  !track.is_download_gated &&
  !track.download_conditions;

export async function searchAudius(
  query: string,
  signal: AbortSignal,
): Promise<AudiusTrack[]> {
  const params = new URLSearchParams({
    query,
    limit: "25",
    app_name: "VSXSuite",
  });
  const response = await fetch(`${API}/tracks/search?${params}`, { signal });
  if (!response.ok)
    throw new Error("Audius search is unavailable. Please try again.");
  const result = await response.json();
  if (!Array.isArray(result.data))
    throw new Error("Invalid response from Audius.");
  return result.data.filter(canDownload);
}
export async function downloadAudius(
  track: AudiusTrack,
  signal: AbortSignal,
): Promise<File> {
  if (!canDownload(track))
    throw new Error("This track is not available for free download.");
  const response = await fetch(
    `${API}/tracks/${encodeURIComponent(track.id)}/download?app_name=VSXSuite`,
    { signal },
  );
  if (!response.ok)
    throw new Error(
      "Audius could not download this track. It may require access on Audius.",
    );
  const blob = await response.blob();
  if (!blob.size || /json|text|html/i.test(blob.type))
    throw new Error("Audius returned an invalid audio file.");
  const originalExtension = track.is_original_available
    ? track.orig_filename?.split(".").pop()?.toLowerCase()
    : undefined;
  const extension =
    originalExtension &&
    /^(mp3|wav|ogg|flac|m4a|aac|opus)$/.test(originalExtension)
      ? originalExtension
      : ({
          "audio/wav": "wav",
          "audio/x-wav": "wav",
          "audio/flac": "flac",
          "audio/ogg": "ogg",
          "audio/mp4": "m4a",
        }[blob.type] ?? "mp3");
  const base = `${track.title} - ${track.user.name}`
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .slice(0, 140)
    .replace(/[. ]+$/, "");
  return new File(
    [blob],
    `${base} [Audius-${track.id.replace(/[^a-zA-Z0-9_-]/g, "")}].${extension}`,
    { type: blob.type },
  );
}
