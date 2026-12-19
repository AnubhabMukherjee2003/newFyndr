// Only the app-owned return path is handled; no query parameter can grant verification.
export function isIdentityReturn(url:string|null|undefined):boolean {
  return typeof url==="string" && /^match:\/\/identity-verification\/?$/i.test(url);
}
