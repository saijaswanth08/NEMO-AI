import {
  renderRouter,
  testRouter,
  screen,
  fireEvent,
} from "expo-router/testing-library";
import { initial as mockInitial } from "../src/finance";
import { Stack } from "expo-router";
import Tabs from "../app/(tabs)/_layout";
import Home from "../app/(tabs)/home";
import Ledger from "../app/(tabs)/ledger";
import Plan from "../app/(tabs)/plan";
import Chat from "../app/(tabs)/chat";
import Settings from "../app/(tabs)/settings";
import Entry from "../app/entry";
import History from "../app/history";
jest.mock("../src/store", () => ({
  useNemo: () => ({
    s: { ...mockInitial, ready: true, profile: { name: "Sam" } },
    email: "sample@example.org",
  }),
}));
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "test-id" }));
jest.mock("../src/api", () => ({ api: jest.fn() }));
jest.mock("../src/reminders", () => ({ reminders: {} }));
jest.mock("react-native-reanimated", () =>
  jest.requireActual("react-native-reanimated/mock"),
);
test("Expo Router switches tabs, opens a form, goes back and opens chat history", () => {
  const routes = renderRouter(
    {
      _layout: () => <Stack screenOptions={{ headerShown: false }} />,
      "(tabs)/_layout": Tabs,
      "(tabs)/home": Home,
      "(tabs)/ledger": Ledger,
      "(tabs)/plan": Plan,
      "(tabs)/chat": Chat,
      "(tabs)/settings": Settings,
      entry: Entry,
      history: History,
    },
    { initialUrl: "/home" },
  );
  expect(routes.getPathname()).toBe("/home");
  fireEvent.press(screen.getByText("+ Add entry"));
  expect(routes.getPathname()).toBe("/entry");
  testRouter.back("/home");
  for (const path of ["/ledger", "/plan", "/settings", "/chat"])
    testRouter.navigate(path);
  fireEvent.press(screen.getByText("History  ↗"));
  expect(routes.getPathname()).toBe("/history");
});
