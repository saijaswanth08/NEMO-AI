import { File } from "expo-file-system";
import { fetch } from "expo/fetch";
const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
let lastWake = 0;
// Only on user activity. Never poll a sleeping free instance.
export function warmServer() {
  if (Date.now() - lastWake < 60000) return;
  lastWake = Date.now();
  void api("/health").catch(() => {
    lastWake = 0;
  });
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  token = "",
  data?: unknown,
  method = data ? "POST" : "GET",
  signal?: AbortSignal,
): Promise<T> {
  if (!base || (!__DEV__ && !base.startsWith("https://")))
    throw new Error("A secure API address is missing from this build.");
  const c = new AbortController(),
    stop = () => c.abort(),
    timeout = setTimeout(
      stop,
      path === "/chat" || path === "/voice" ? 135000 : 100000,
    );
  if (signal?.aborted) {
    clearTimeout(timeout);
    throw new Error("Cancelled.");
  }
  signal?.addEventListener("abort", stop);
  try {
    // Expo fetch replaces a File's explicit Content-Type with Android's
    // inferred MIME type. Send bytes to preserve the API's exact media type.
    const file = data instanceof File ? data : null;
    const voice = path === "/voice";
    if (file && file.size > (voice ? 5 : 6) * 1024 * 1024)
      throw new ApiError(
        413,
        voice ? "Record a shorter answer." : "Choose a PDF under 6 MB.",
      );
    const bytes = file ? await file.bytes() : undefined;
    if (
      bytes &&
      voice &&
      (bytes.length < 12 ||
        String.fromCharCode(...bytes.subarray(4, 8)) !== "ftyp")
    )
      throw new ApiError(
        400,
        "The microphone didn't save a valid clip. Record again for a few seconds.",
      );
    if (c.signal.aborted) throw new Error("Cancelled.");
    const res = await fetch(base + path, {
      method,
      headers: {
        ...(token ? { Authorization: "Bearer " + token } : {}),
        "Content-Type": file
          ? path === "/voice"
            ? "audio/mp4"
            : "application/pdf"
          : "application/json",
      },
      body: bytes ?? JSON.stringify(data),
      signal: c.signal,
    });
    const result = await res.json().catch(() => null);
    if (!res.ok || !result)
      throw new ApiError(
        res.status,
        result?.error ||
          (res.status === 429
            ? "Too many requests. Retry in a minute."
            : "Server unavailable. Please retry."),
      );
    return result;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(
      0,
      signal?.aborted
        ? "Cancelled."
        : "Could not reach Nemo. Check your connection and retry.",
    );
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", stop);
  }
}
