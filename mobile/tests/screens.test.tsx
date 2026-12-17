let mockDone: (text: string) => void;
const mockPicker = jest.fn();
jest.mock("../src/LocalReader", () => ({
  LocalReader: ({ done }: { done: (text: string) => void }) => {
    mockDone = done;
    return null;
  },
}));
import { api } from "../src/api";
import { render, screen, fireEvent, act } from "@testing-library/react-native";
import { router } from "expo-router";
import { initial } from "../src/finance";
import { ConnectionStatus } from "../src/ui";
import Setup from "../app/setup";
import Plan from "../app/(tabs)/plan";
import Ledger from "../app/(tabs)/ledger";
import Chat from "../app/(tabs)/chat";
import Settings from "../app/(tabs)/settings";
import History from "../app/history";
import Entry from "../app/entry";
import Statement from "../app/statement";
const mockUpdate = jest.fn();
const mockState = {
  ...initial,
  profile: { name: "Sam", pay: "50000" },
  step: 16,
};
jest.mock("../src/store", () => ({
  useNemo: () => ({
    s: mockState,
    update: mockUpdate,
    email: "test@example.org",
  }),
}));
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "new-id" }));
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
jest.mock("expo-speech", () => ({ stop: jest.fn(), speak: jest.fn() }));
jest.mock("expo-audio", () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  useAudioRecorder: () => ({}),
}));
jest.mock("../src/api", () => ({ api: jest.fn(), warmServer: jest.fn() }));
jest.mock("../src/reminders", () => ({
  reminders: { budget: "Monthly budget check" },
}));
jest.mock("expo-document-picker", () => ({
  getDocumentAsync: async () => mockPicker() ?? { canceled: true },
}));
jest.mock("react-native-reanimated", () =>
  jest.requireActual("react-native-reanimated/mock"),
);
const press = (label: string) => fireEvent.press(screen.getByText(label));
beforeEach(() => jest.clearAllMocks());
test("finishing the first setup routes to Home after the state is saved", () => {
  const view = render(<Setup />);
  press("Save and open dashboard");
  expect(mockUpdate.mock.calls[0][0].entries[0].amount).toBe(50000);
  expect(router.replace).not.toHaveBeenCalled();
  mockState.ready = true;
  view.rerender(<Setup />);
  expect(router.replace).toHaveBeenCalledWith("/home");
  mockState.ready = false;
});
test("plan sets monthly budget", () => {
  render(<Plan />);
  press("Set or change a budget");
  fireEvent.changeText(screen.getByLabelText(/Monthly limit/), "20000");
  press("Save limit");
  expect(mockUpdate.mock.calls[0][0].limits.Monthly).toBe(20000);
});
test("activity opens PDF review", () => {
  render(<Ledger />);
  press("Import PDF");
  expect(router.push).toHaveBeenCalledWith("/statement");
});
test("PDF picker cancellation leaves the import form available", async () => {
  render(<Statement />);
  await act(async () => {
    press("Select PDF");
  });
  expect(screen.getByText("Select PDF")).toBeTruthy();
});
test("chat opens history", () => {
  render(<Chat />);
  press("History  ↗");
  expect(router.push).toHaveBeenCalledWith("/history");
});
test("new chat opens with a separate id", () => {
  render(<History />);
  press("+ New conversation");
  expect(router.replace).toHaveBeenCalledWith({
    pathname: "/chat",
    params: { id: "new-id" },
  });
});
test("settings opens profile editor", () => {
  render(<Settings />);
  press("Profile & financial answers");
  expect(router.push).toHaveBeenCalledWith("/setup");
});
test("empty entries cannot be saved", () => {
  render(<Entry />);
  press("Save entry");
  expect(mockUpdate).not.toHaveBeenCalled();
});
test("cold start guidance appears and mascot switches pose", () => {
  jest.useFakeTimers();
  try {
    render(<ConnectionStatus />);
    fireEvent.press(screen.getByLabelText("Change Nemo pose"));
    expect(screen.getByLabelText("Nemo holding savings")).toBeTruthy();
    act(() => jest.advanceTimersByTime(4100));
    expect(screen.getByText(/Nemo is waking/)).toBeTruthy();
  } finally {
    jest.useRealTimers();
  }
});
test("review works before AI returns and a manual correction survives", async () => {
  mockPicker.mockReturnValueOnce({
    canceled: false,
    assets: [{ uri: "file:///mock.pdf", name: "mock.pdf" }],
  });
  let finish!: (v: unknown) => void;
  jest.mocked(api).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(<Statement />);
  await act(async () => press("Select PDF"));
  press("Extract transactions");
  expect(screen.getByText("Statement review")).toBeTruthy();
  act(() => mockDone("01/12/2026 UPI/Alex/Cafe/1234 120.00 DR"));
  expect(api).toHaveBeenCalledWith(
    "/categories",
    undefined,
    { hints: ["cafe"] },
    "POST",
    expect.anything(),
  );
  expect(screen.queryByText("Confirm import")).toBeNull();
  press("Correct");
  press("Shopping");
  press("Apply correction");
  press("Confirm import");
  expect(mockUpdate.mock.calls[0][0].entries[0]).toMatchObject({
    learned: true,
    category: "Shopping",
  });
  await act(async () => finish({ categories: ["Dining"] }));
  expect(screen.getByText(/expense · Shopping/)).toBeTruthy();
});
test("loan review stays local and imports only payments", async () => {
  mockPicker.mockReturnValueOnce({
    canceled: false,
    assets: [{ uri: "file:///loan.pdf", name: "loan.pdf" }],
  });
  render(<Statement />);
  await act(async () => press("Select PDF"));
  press("Extract transactions");
  act(() =>
    mockDone(
      "Loan statement\nPrincipal\n01-Nov-2026 Amount Received for Cleared 0.00 120.00 0.00 0.00 0.00 0.00 0 0.00\n- Total - 0.00 120.00 0.00 0.00 0.00 0.00",
    ),
  );
  expect(api).not.toHaveBeenCalled();
  expect(screen.getByText(/Source columns match/)).toBeTruthy();
  press("Confirm import");
  expect(mockUpdate.mock.calls[0][0].entries[0]).toMatchObject({
    amount: 120,
    category: "Debt repayment",
  });
});
