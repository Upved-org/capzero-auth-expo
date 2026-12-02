import { createLocalJWKSet, jwtVerify } from "jose";

export function settings(issuer, clientId, resource) {
  const server = new URL(issuer),
    api = new URL(resource);
  if (
    !clientId ||
    server.href !== server.origin + "/" ||
    [server, api].some(
      (u) =>
        u.protocol !== "https:" ||
        u.username ||
        u.password ||
        u.search ||
        u.hash,
    )
  )
    throw Error("Set the registered issuer, client ID and HTTPS API.");
  return {
    issuer: server.origin,
    clientId,
    resource: api.href,
    callback: server.origin + "/app/callback",
  };
}
export function checkDiscovery(config, metadata) {
  if (metadata?.issuer !== config.issuer) throw Error("Unexpected issuer.");
  for (const field of [
    "authorization_endpoint",
    "token_endpoint",
    "revocation_endpoint",
    "jwks_uri",
    "end_session_endpoint",
  ]) {
    const url = new URL(metadata[field]);
    if (url.origin !== config.issuer || url.username || url.password)
      throw Error("Unexpected endpoint.");
  }
}
export async function idSubject(token, keys, config, expected) {
  const { payload, protectedHeader } = await jwtVerify(
    token,
    createLocalJWKSet(keys),
    {
      algorithms: ["ES256"],
      issuer: config.issuer,
      audience: config.clientId,
      requiredClaims: ["iat", "exp", "sub"],
      clockTolerance: 5,
    },
  );
  if (
    protectedHeader.typ === "at+jwt" ||
    typeof payload.sub !== "string" ||
    !payload.sub ||
    (expected.nonce && payload.nonce !== expected.nonce) ||
    (expected.subject && payload.sub !== expected.subject) ||
    (payload.azp && payload.azp !== config.clientId) ||
    (Array.isArray(payload.aud) &&
      payload.aud.length > 1 &&
      payload.azp !== config.clientId)
  )
    throw Error("Invalid identity.");
  return payload.sub;
}
