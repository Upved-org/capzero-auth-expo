# CapZero Auth for Expo

Sign a customer in using their system browser, return to the installed app through a verified HTTPS link, and fetch the customer identity from your own protected API.

On Android, use a browser that supports verified HTTPS Auth Tab returns, such as Chrome 137 or later. The local Expo module in `modules/customer-auth-tab` uses AndroidX to receive the logout result. If a return is canceled or verification fails, the app keeps access disabled and lets the customer retry sign-out.

[Open the CapZero Auth quickstart](https://docs.capzero.ai/auth/mobile-quickstarts/#expo)

## Connect the application

1. Create a workspace, finish MFA and install CapZero Auth. Open **Auth → Developer → Application settings** and register a **Development** application with your HTTPS API resource, such as `https://api.example.com/api/me`. Use a callback you control for initial registration. Copy the issued hostname and client ID.
2. In **Application settings**, select your framework, then **Use this phone callback**. The registered address is `https://<issued-host>/app/callback`. Confirm that address as the sign-out return when issuing the API credential. Sign in and sign out use separate browser requests and both return to the same registered path.
3. Under **Developer → Native applications**, register the iOS team and bundle ID and/or Android package and SHA-256 signing fingerprints. Set each return path to `/app/callback`. On iOS enable browser sign-in, and add both `applinks:<issued-host>` and `webcredentials:<issued-host>` to the app’s associated domains. Check `/.well-known/apple-app-site-association` or `/.well-known/assetlinks.json` on the issued hostname. Save the links and issue the resource-server credential. Allow time for the OS to verify the association.
4. Deploy the [public Express resource server](https://github.com/Upved-org/capzero-auth-express) at the registered HTTPS resource. Configure its issuer, client ID, API resource and server credential. Use an API reachable from your device. Only the API service holds this credential. Its `GET /api/me` endpoint checks the bearer token with the issuer on each call.
5. In **Users → All users**, invite an inbox you control. Open the installed example, choose **Sign in**, receive the code, and return to the app. **Call the protected API** shows the subject returned by your own service. **Refresh session** renews access. **Sign out** revokes the grant and opens hosted sign-out. After a suspension the next protected API call is refused.

## Build or add to an existing project

Install Node.js 24 and run `npm ci`. Copy `.env.example` to `.env` and set the issuer, client ID and resource. Select your own bundle ID and Android package in `app.config.js`. Build and install with `npm run ios` or `npm run android`, then use the development client. Rebuild after an issuer or association change. This project uses secure device storage and the system browser. In an existing Expo app, install the dependencies in package.json, add the associated domains, Android intent filter and plugins from app.config.js, initialize native Web Crypto as in index.js, and import the session methods in src.

Production has its own client, resource credential, permanent account hostname and verified sender. Build the production app with the production hostname and public client ID. Physical iOS builds need a provisioning profile with associated domains. Keep production signing material, the API credential, tokens and authentication logs out of the repository.

## Run the API on your computer

For an Android development client, serve your API on loopback using HTTPS and a certificate valid for `localhost`. Register its exact address, such as `https://localhost:34321/api/me`, and set `EXPO_PUBLIC_RESOURCE` to it. Set `CAPZERO_LOOPBACK_CA` to the path of your public CA certificate outside the checkout when running `npx expo prebuild --platform android`. Rebuild the development client. Only the Android debug build trusts that certificate for `localhost`.

Use `adb reverse tcp:34321 tcp:34321` for the API and `adb reverse tcp:8081 tcp:8081` for Metro. Open the development server at `http://127.0.0.1:8081`. Remove the reverse mappings after testing. Keep the API private key on the computer.
