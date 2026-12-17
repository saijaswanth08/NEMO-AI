import { OAuth2Client } from "google-auth-library";
import { z } from "zod";
import { Failure } from "./ai.ts";

const client = new OAuth2Client();
export function googleClientId() {
  const id = process.env.GOOGLE_WEB_CLIENT_ID?.trim();
  return id && /^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(id)
    ? id
    : undefined;
}
export async function verifyGoogle(idToken: string) {
  const audience = googleClientId();
  if (!audience)
    throw new Failure(
      503,
      "Google sign-in is unavailable. Use email and password.",
    );
  try {
    const ticket = await client.verifyIdToken({ idToken, audience });
    return z
      .object({
        sub: z.string().min(1).max(255),
        email: z.string().trim().email().max(254).toLowerCase(),
        email_verified: z.literal(true),
        aud: z.literal(audience),
      })
      .parse(ticket.getPayload());
  } catch {
    throw new Failure(
      403,
      "Google couldn't verify this account. Please try again.",
    );
  }
}
