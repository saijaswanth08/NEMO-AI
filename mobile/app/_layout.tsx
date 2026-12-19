import "react-native-reanimated";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Provider, useNemo } from "../src/store";
import { bg } from "../src/ui";
function Routes() {
  const { token, s } = useNemo();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: bg },
        animation: "slide_from_right",
      }}
    >
      <Stack.Protected guard={!token}>
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={!!token}>
        <Stack.Protected guard={s.ready}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="chat" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="entry" />
          <Stack.Screen name="history" />
          <Stack.Screen name="loans" />
        </Stack.Protected>
        <Stack.Screen name="setup" />
        <Stack.Screen name="statement" />
      </Stack.Protected>
    </Stack>
  );
}
export default function Layout() {
  return (
    <Provider>
      <StatusBar style="light" />
      <Routes />
    </Provider>
  );
}
