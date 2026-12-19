import { IdentityVerificationStatus } from "@prisma/client";

export function resolveIdentityStatus(status: string, documentRequested: string[], documentConsent: string[]) {
  if (status === "AUTHENTICATED" && documentRequested.includes("AADHAAR") && documentConsent.includes("AADHAAR")) {
    return IdentityVerificationStatus.VERIFIED;
  }
  if (status === "EXPIRED") return IdentityVerificationStatus.EXPIRED;
  if (status === "CONSENT_DENIED" || status === "FAILED") return IdentityVerificationStatus.FAILED;
  return IdentityVerificationStatus.PENDING;
}
