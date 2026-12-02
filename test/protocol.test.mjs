import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { settings, idSubject, checkDiscovery } from "../src/protocol.mjs";
test("the ID token is bound to the hosted issuer, client, signing key and original request", async () => {
  const c = settings(
    "https://signin.example.com",
    "mobile",
    "https://api.example.com/api/me",
  );
  const { privateKey, publicKey } = await generateKeyPair("ES256");
  const keys = {
    keys: [{ ...(await exportJWK(publicKey)), kid: "test", alg: "ES256" }],
  };
  const token = await new SignJWT({ nonce: "original" })
    .setProtectedHeader({ alg: "ES256", kid: "test" })
    .setExpirationTime("1m")
    .setIssuedAt()
    .setIssuer(c.issuer)
    .setAudience(c.clientId)
    .setSubject("customer-1")
    .sign(privateKey);
  assert.equal(
    await idSubject(token, keys, c, { nonce: "original" }),
    "customer-1",
  );
  await assert.rejects(idSubject(token, keys, c, { nonce: "other" }));
  await assert.rejects(
    idSubject(token, keys, { ...c, clientId: "other" }, { nonce: "original" }),
  );
  assert.throws(() =>
    checkDiscovery(c, {
      issuer: c.issuer,
      authorization_endpoint: "https://elsewhere.example.com/oauth",
    }),
  );
});
