import { IdentityVerificationStatus } from "@prisma/client";

export function resolveIdentityStatus(status: string, documentRequested: string[], documentConsent: string[]) {
  if (status === "AUTHENTICATED" && documentRequested.includes("AADHAAR") && documentConsent.includes("AADHAAR")) {
    return IdentityVerificationStatus.VERIFIED;
  }
  if (status === "EXPIRED") return IdentityVerificationStatus.EXPIRED;
  if (status === "CONSENT_DENIED" || status === "FAILED") return IdentityVerificationStatus.FAILED;
  return IdentityVerificationStatus.PENDING;
}

/** The provider may return a document type or a document-consent object. */
export function documentTypes(value:unknown,consent=false):string[]{
  if(!Array.isArray(value))return [];
  return value.flatMap(item=>{
    if(typeof item==="string")return [item.toUpperCase()];
    if(!item||typeof item!=="object"||typeof item.document_type!=="string")return [];
    if(consent && ("consent" in item || "consent_status" in item)){
      const decision=item.consent_status??item.consent;
      if(decision!==true && !(typeof decision==="string" && ["GRANTED","CONSENTED","APPROVED","YES","TRUE"].includes(decision.toUpperCase())))return [];
    }
    return [item.document_type.toUpperCase()];
  });
}
