const host = new URL(
  process.env.EXPO_PUBLIC_ISSUER ?? "https://signin.example.com",
).hostname;
module.exports = {
  name: "Customer sign-in",
  slug: "customer-sign-in",
  version: "1.0.0",
  ios: {
    bundleIdentifier: "com.example.customerlogin",
    associatedDomains: [`applinks:${host}`, `webcredentials:${host}`],
  },
  android: {
    package: "com.example.customerlogin",
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        category: ["DEFAULT", "BROWSABLE"],
        data: [{ scheme: "https", host, path: "/app/callback" }],
      },
    ],
  },
  plugins: [
    "expo-dev-client", "expo-secure-store", "expo-web-browser",
    ...(process.env.CAPZERO_LOOPBACK_CA ? [["./plugins/loopback-api.js", {certificate: process.env.CAPZERO_LOOPBACK_CA}]] : []),
  ],
};
