import * as Auth from "expo-auth-session";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as Browser from "expo-web-browser";
import { requireNativeModule } from "expo";
import { Platform } from "react-native";
import { checkDiscovery, idSubject, settings } from "./protocol.mjs";

const config = () =>
  settings(
    process.env.EXPO_PUBLIC_ISSUER,
    process.env.EXPO_PUBLIC_CLIENT_ID,
    process.env.EXPO_PUBLIC_RESOURCE,
  );
async function discovery(c) {
  const result = await Auth.fetchDiscoveryAsync(c.issuer);
  checkDiscovery(c, result.discoveryDocument);
  return result;
}
async function key(c) {
  return (
    "customer." +
    (await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      JSON.stringify(c),
    ))
  );
}
const protection = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};
async function read(c) {
  return JSON.parse(
    (await SecureStore.getItemAsync(await key(c), protection)) || "null",
  );
}
async function save(c, session) {
  await SecureStore.setItemAsync(
    await key(c),
    JSON.stringify(session),
    protection,
  );
}
async function verify(c, d, token, expected) {
  const response = await fetch(d.discoveryDocument.jwks_uri, {
    redirect: "error",
  });
  if (!response.ok) throw Error("Signing keys unavailable.");
  return idSubject(token, await response.json(), c, expected);
}
export async function signIn() {
  const c = config(),
    d = await discovery(c);
  const saved = await read(c);
  if (saved?.revoking) throw Error("Finish the pending sign-out.");
  if (saved) return callApi();
  const nonce = Crypto.randomUUID();
  const request = new Auth.AuthRequest({
    clientId: c.clientId,
    redirectUri: c.callback,
    scopes: ["openid", "email", "offline_access"],
    responseType: Auth.ResponseType.Code,
    usePKCE: true,
    codeChallengeMethod: Auth.CodeChallengeMethod.S256,
    extraParams: { resource: c.resource, nonce },
  });
  const result = await request.promptAsync(d, { preferUniversalLinks: true });
  if (result.type !== "success" || !request.codeVerifier || !result.params.code)
    throw Error("Sign-in was not completed.");
  const grant = await Auth.exchangeCodeAsync(
    {
      clientId: c.clientId,
      redirectUri: c.callback,
      code: result.params.code,
      extraParams: {
        code_verifier: request.codeVerifier,
        resource: c.resource,
      },
    },
    d,
  );
  if (!grant.idToken || !grant.accessToken || !grant.refreshToken)
    throw Error("Incomplete grant.");
  const subject = await verify(c, d, grant.idToken, { nonce });
  await save(c, {
    subject,
    access: grant.accessToken,
    refresh: grant.refreshToken,
    hint: grant.idToken,
  });
  return callApi();
}
export async function callApi() {
  const c = config(),
    session = await read(c);
  if (!session || session.revoking) throw Error("Sign in to call the API.");
  const response = await fetch(c.resource, {
    headers: { Authorization: "Bearer " + session.access },
    redirect: "error",
    cache: "no-store",
  });
  if (!response.ok) throw Error("The API refused access.");
  const identity = await response.json();
  if (identity.subject !== session.subject)
    throw Error("Unexpected API identity.");
  return "Signed in as " + identity.subject;
}
export async function refresh() {
  const c = config(),
    session = await read(c);
  if (!session || session.revoking) throw Error("Sign in to refresh.");
  const d = await discovery(c);
  const grant = await Auth.refreshAsync(
    {
      clientId: c.clientId,
      refreshToken: session.refresh,
      extraParams: { resource: c.resource },
    },
    d,
  );
  if (!grant.refreshToken || !grant.accessToken)
    throw Error("Refresh was refused.");
  if (grant.idToken)
    await verify(c, d, grant.idToken, { subject: session.subject });
  await save(c, {
    ...session,
    access: grant.accessToken,
    refresh: grant.refreshToken,
    hint: grant.idToken ?? session.hint,
  });
  return callApi();
}
export async function signOut() {
  const c = config(),
    session = await read(c);
  if (!session) return "Signed out.";
  await save(c, { ...session, revoking: true });
  const d = await discovery(c);
  if (
    !(await Auth.revokeAsync(
      {
        clientId: c.clientId,
        token: session.refresh,
        tokenTypeHint: Auth.TokenTypeHint.RefreshToken,
      },
      d,
    ))
  )
    throw Error("Revocation is pending. Retry sign-out.");
  const address = new URL(d.endSessionEndpoint);
  const state = Crypto.randomUUID();
  address.searchParams.set("state", state);
  address.searchParams.set("id_token_hint", session.hint);
  address.searchParams.set("post_logout_redirect_uri", c.callback);
  let responseUrl;
  if (Platform.OS === "android") {
    responseUrl = await requireNativeModule("CustomerAuthTab").open(address.href, c.callback);
  } else {
    const result = await Browser.openAuthSessionAsync(address.href, c.callback, { preferUniversalLinks: true });
    if (result.type !== "success") throw Error("Complete hosted sign-out, then return.");
    responseUrl = result.url;
  }
  const returned = new URL(responseUrl);
  if (returned.origin + returned.pathname !== c.callback || returned.searchParams.get("state") !== state)
    throw Error("Unexpected sign-out return.");
  await SecureStore.deleteItemAsync(await key(c), protection);
  return "Signed out.";
}
