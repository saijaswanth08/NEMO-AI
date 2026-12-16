import { File } from "expo-file-system";
import { fetch } from "expo/fetch";
const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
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
    const file = data instanceof File;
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
      body: file ? data : JSON.stringify(data),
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
