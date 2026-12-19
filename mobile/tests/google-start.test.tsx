import { render, screen, fireEvent, act } from "@testing-library/react-native";
import { Provider } from "../src/store";
import Welcome from "../app/index";
import { chooseGoogle } from "../src/google";
import { api } from "../src/api";

jest.mock("expo-secure-store", () => ({ getItemAsync: async () => null }));
jest.mock("expo-notifications", () => ({
  useLastNotificationResponse: () => null,
}));
jest.mock("expo-router", () => ({ router: {} }));
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
jest.mock("../src/reminders", () => ({}));
jest.mock("../src/google", () => ({ chooseGoogle: jest.fn(async () => null) }));
jest.mock("../src/api", () => ({
  api: jest.fn(() => new Promise(() => {})),
  warmServer: jest.fn(),
}));
jest.mock("react-native-reanimated", () =>
  jest.requireActual("react-native-reanimated/mock"),
);

test("Google opens on first launch even when Render has not answered", async () => {
  const previous = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const id = "123-example.apps.googleusercontent.com";
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = id;
  try {
    render(
      <Provider>
        <Welcome />
      </Provider>,
    );
    fireEvent.press(await screen.findByText("Sign in"));
    const button = await screen.findByText("Continue with Google");
    expect(api).toHaveBeenCalledWith("/google/config");
    await act(async () => fireEvent.press(button));
    expect(chooseGoogle).toHaveBeenCalledWith(id);

    expect(screen.getByText("Continue with Google")).toBeTruthy();
    fireEvent.press(screen.getByText("Create a new account"));
    expect(screen.getByText("Continue with Google")).toBeTruthy();
  } finally {
    if (previous === undefined)
      delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    else process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = previous;
  }
});
