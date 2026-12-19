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
import Chat from "../app/chat";
import Settings from "../app/settings";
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
      chat: Chat,
      settings: Settings,
      entry: Entry,
      history: History,
    },
    { initialUrl: "/home" },
  );
  expect(routes.getPathname()).toBe("/home");
  fireEvent.press(screen.getByText("+ Add entry"));
  expect(routes.getPathname()).toBe("/entry");
  testRouter.back("/home");
  for (const path of ["/ledger", "/plan"]) testRouter.navigate(path);
  expect(screen.queryByText("Settings")).toBeNull();
  fireEvent.press(screen.getByLabelText("Open Nemo menu"));
  fireEvent.press(screen.getByLabelText("Dismiss menu"));
  expect(screen.queryByText("Ask Nemo")).toBeNull();
  expect(routes.getPathname()).toBe("/plan");
  fireEvent.press(screen.getByLabelText("Open Nemo menu"));
  fireEvent.press(screen.getByText("Settings"));
  expect(routes.getPathname()).toBe("/settings");
  testRouter.back("/plan");
  fireEvent.press(screen.getByLabelText("Open Nemo menu"));
  fireEvent.press(screen.getByText("Ask Nemo"));
  expect(routes.getPathname()).toBe("/chat");
  fireEvent.press(screen.getByText("History  ↗"));
  expect(routes.getPathname()).toBe("/history");
});
