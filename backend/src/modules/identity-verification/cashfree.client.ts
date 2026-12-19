import {documentTypes} from "./identityVerification.rules";
import crypto from "node:crypto";
import { env } from "../../config/env";
import { AppError } from "../../middleware/errorHandler";

type ProviderSession = { url?: unknown; reference_id?: unknown };

function endpoint() {
  const base = env.CASHFREE_ENV === "production"
    ? "https://api.cashfree.com/verification"
    : "https://sandbox.cashfree.com/verification";
  return `${base}/digilocker`;
}

function headers() {
  if (!env.CASHFREE_CLIENT_ID || !env.CASHFREE_CLIENT_SECRET) {
    throw new AppError(503, "Identity verification is not configured");
  }
  return { "Content-Type": "application/json", "x-client-id": env.CASHFREE_CLIENT_ID, "x-client-secret": env.CASHFREE_CLIENT_SECRET };
}

export function newVerificationId() {
  return `fyndr-${crypto.randomUUID()}`;
}

export async function createDigilockerSession(verificationId: string) {
  if (!env.CASHFREE_REDIRECT_URL || new URL(env.CASHFREE_REDIRECT_URL).protocol !== "https:")
    throw new AppError(503, "Configure an HTTPS identity verification return URL.");
  const requestHeaders = headers();
  let response: Response;
  try {
    response = await fetch(endpoint(), {
      method: "POST",
      headers: requestHeaders,
      body: JSON.stringify({
        verification_id: verificationId,
        redirect_url: env.CASHFREE_REDIRECT_URL,
        user_flow: "signup",
        document_requested: ["AADHAAR"],
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new AppError(502, "Cashfree identity verification is temporarily unavailable");
  }
  const body = await response.json().catch(() => ({})) as ProviderSession;
  if (!response.ok || typeof body.url !== "string") {
    throw new AppError(502, `Cashfree session creation failed (${response.status})`);
  }
  let redirectUrl: URL;
  try { redirectUrl = new URL(body.url); } catch { throw new AppError(502, "Cashfree returned an invalid redirect URL"); }
  if (redirectUrl.protocol !== "https:") throw new AppError(502, "Cashfree returned an invalid redirect URL");
  const referenceId = body.reference_id == null ? null : Number(body.reference_id);
  return { url: redirectUrl.toString(), referenceId: referenceId !== null && Number.isSafeInteger(referenceId) ? referenceId : null };
}

export async function getDigilockerStatus(verificationId: string) {
  const requestHeaders = headers();
  const url = new URL(endpoint());
  url.searchParams.set("verification_id", verificationId);
  let response: Response;
  try {
    response = await fetch(url, { method: "GET", headers: requestHeaders, signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new AppError(502, "Cashfree identity status is temporarily unavailable");
  }
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new AppError(502, `Cashfree identity status failed (${response.status})`);
  return {
    status: typeof body.status === "string" ? body.status.toUpperCase() : "",
    documentRequested: documentTypes(body.document_requested),
    documentConsent: documentTypes(body.document_consent,true),
  };
}
