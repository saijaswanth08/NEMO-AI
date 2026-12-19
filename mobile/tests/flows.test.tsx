import { render, fireEvent, screen } from "@testing-library/react-native";
import { useState } from "react";
import Welcome from "../app/index";
import Home from "../app/(tabs)/home";
import { EntryForm, valid } from "../src/EntryForm";
import { day, initial as mockInitial, type Entry } from "../src/finance";
import { router } from "expo-router";
const mockLogin = jest.fn();
const mockGoogle = jest.fn();
jest.mock("../src/store", () => ({
  useNemo: () => ({
    login: mockLogin,
    googleLogin: mockGoogle,
    googleEnabled: true,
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
test("dashboard actions route to entry and import", () => {
  render(<Home />);
  expect(screen.queryByText("All dates")).toBeNull();
  expect(screen.queryByText(/Ask Nemo/)).toBeNull();
  expect(screen.queryByText(/Saved loans/)).toBeNull();
  for (const [label, route] of [
    ["+ Add entry", "/entry"],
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
test.each(["Create my account", "Sign in"])(
  "password feedback and visibility on %s",
  (mode) => {
    render(<Welcome />);
    fireEvent.press(screen.getByText(mode));
    expect(screen.getByText("Continue with Google")).toBeTruthy();
    const password = () => screen.getByLabelText(/Password/);
    fireEvent.changeText(password(), "1234567");
    expect(screen.getByText(/Add 1 more character\./)).toBeTruthy();
    expect(password().props.secureTextEntry).toBe(true);
    fireEvent.press(screen.getByLabelText("Show password"));
    expect(password().props.secureTextEntry).toBe(false);
    expect(password().props.value).toBe("1234567");
    fireEvent.press(screen.getByLabelText("Hide password"));
    expect(password().props.secureTextEntry).toBe(true);
    fireEvent.changeText(password(), "12345678");
    expect(screen.queryByText(/Add 1 more character/)).toBeNull();
    fireEvent.press(screen.getByLabelText("Show password"));
    fireEvent.press(
      screen.getByText(
        mode === "Sign in"
          ? "Create a new account"
          : "Already a member? Sign in",
      ),
    );
    expect(password().props.secureTextEntry).toBe(true);
    expect(password().props.value).toBe("");
  },
);
test("Google can be selected without entering a password", () => {
  render(<Welcome />);
  expect(screen.queryByText("Continue with Google")).toBeNull();
  fireEvent.press(screen.getByText("Sign in"));
  fireEvent.press(screen.getByText("Continue with Google"));
  expect(mockGoogle).toHaveBeenCalledTimes(1);
});
