const { AndroidConfig, withDangerousMod } = require("expo/config-plugins");
const { X509Certificate } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

// A development build can reach a local HTTPS API over adb reverse.
// Only its localhost connection trusts the supplied public certificate.
module.exports = function withLoopbackApi(config, { certificate }) {
  if (new URL(process.env.EXPO_PUBLIC_RESOURCE).hostname !== "localhost")
    throw new Error("A local API certificate requires a localhost resource");
  return withDangerousMod(config, ["android", async (mod) => {
    const debug = path.join(mod.modRequest.platformProjectRoot, "app/src/debug");
    const certificateText = await fs.readFile(certificate, "utf8");
    const publicCertificate = new X509Certificate(certificateText).toString();
    const manifestPath = path.join(debug, "AndroidManifest.xml");
    const manifest = await AndroidConfig.Manifest.readAndroidManifestAsync(manifestPath);
    const apps = manifest.manifest.application ?? [];
    if (apps.length !== 1) throw new Error("Expected one application in the debug manifest");
    const app = apps[0];
    const setting = "@xml/customer_loopback_trust";
    if (app.$["android:networkSecurityConfig"] && app.$["android:networkSecurityConfig"] !== setting)
      throw new Error("The Android debug manifest already configures network security");
    app.$["android:networkSecurityConfig"] = setting;
    await AndroidConfig.Manifest.writeAndroidManifestAsync(manifestPath, manifest);
    await fs.mkdir(path.join(debug, "res/xml"), { recursive: true });
    await fs.mkdir(path.join(debug, "res/raw"), { recursive: true });
    await fs.writeFile(path.join(debug, "res/raw/customer_loopback_ca.crt"), publicCertificate);
    await fs.writeFile(path.join(debug, "res/xml/customer_loopback_trust.xml"), `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false" />
    <domain-config cleartextTrafficPermitted="false">
        <domain includeSubdomains="false">localhost</domain>
        <trust-anchors><certificates src="@raw/customer_loopback_ca" /></trust-anchors>
    </domain-config>
    <domain-config cleartextTrafficPermitted="true">
        <domain includeSubdomains="false">127.0.0.1</domain>
    </domain-config>
</network-security-config>
`);
    return mod;
  }]);
};
