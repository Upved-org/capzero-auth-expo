import React, { useRef, useState } from "react";
import { Button, SafeAreaView, Text, View } from "react-native";
import { callApi, refresh, signIn, signOut } from "./src/session";
export default function App() {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const pending = useRef(false);
  async function run(action) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      setMessage(await action());
    } catch {
      setMessage(
        "Request did not complete. Check your connection and access, then try again.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <SafeAreaView
      style={{ flex: 1, justifyContent: "center", backgroundColor: "white" }}
    >
      <View style={{ padding: 24, gap: 16 }}>
        <Text
          accessibilityRole="header"
          style={{ fontSize: 26, color: "black" }}
        >
          Customer account
        </Text>
        {[
          ["Sign in", signIn],
          ["Call the protected API", callApi],
          ["Refresh session", refresh],
          ["Sign out", signOut],
        ].map(([label, action]) => (
          <Button
            key={label}
            title={label}
            disabled={busy}
            onPress={() => run(action)}
          />
        ))}
        <Text accessibilityLiveRegion="polite" style={{ color: "black" }}>
          {busy ? "Working…" : message}
        </Text>
      </View>
    </SafeAreaView>
  );
}
