import { render, fireEvent, screen } from "@testing-library/react-native";
import { useState } from "react";
import Welcome from "../app/index";
import Home from "../app/(tabs)/home";
import { EntryForm, valid } from "../src/EntryForm";
import { day, initial as mockInitial, type Entry } from "../src/finance";
import { router } from "expo-router";
const mockLogin = jest.fn();
jest.mock("../src/store", () => ({
  useNemo: () => ({
    login: mockLogin,
    s: { ...mockInitial, profile: { name: "Sam" }, limits: { Monthly: 3000 } },
  }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
jest.mock("react-native-reanimated", () =>
  jest.requireActual("react-native-reanimated/mock"),
);
test("welcome switches to registration and rejects short passwords", () => {
  render(<Welcome />);
  fireEvent.press(screen.getByText("Create my account"));
  fireEvent.changeText(screen.getByLabelText("Email"), "sample@example.org");
  const input = screen.getByLabelText(/Password/);
  fireEvent.changeText(input, "123");
  fireEvent.press(screen.getByText("Create account"));
  expect(mockLogin).not.toHaveBeenCalled();
  fireEvent.changeText(input, "sample-1234");
  fireEvent.press(screen.getByText("Create account"));
  expect(mockLogin).toHaveBeenCalledWith(
    "sample@example.org",
    "sample-1234",
    true,
  );
});
test("dashboard actions route to entry, AI and import", () => {
  render(<Home />);
  for (const [label, route] of [
    ["+ Add entry", "/entry"],
    ["Ask Nemo  ↗", "/chat"],
    ["Review a statement", "/statement"],
  ]) {
    fireEvent.press(screen.getByText(label));
    expect(router.push).toHaveBeenCalledWith(route);
  }
});
test("edit expense, reject invalid date and convert to income forecast", () => {
  let current: Entry;
  function Form() {
    const [x, set] = useState<Entry>({
      id: "1",
      amount: 0,
      kind: "expense",
      category: "Other",
      period: "Once",
      date: day(),
      description: "",
    });
    current = x;
    return <EntryForm x={x} set={set} />;
  }
  render(<Form />);
  fireEvent.changeText(screen.getByLabelText(/Amount/), "59.99");
  fireEvent.changeText(screen.getByLabelText("Description"), "Bus");
  fireEvent.press(screen.getByText("Transport"));
  expect(valid(current!)).toBe(true);
  fireEvent.changeText(screen.getByLabelText(/Date/), "2026-02-31");
  expect(valid(current!)).toBe(false);
  fireEvent.press(screen.getByText("Income"));
  fireEvent.press(screen.getByText("Weekly"));
  expect(current!.period).toBe("Weekly");
});
