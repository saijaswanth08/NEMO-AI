let mockDone: (text: string) => void;
const mockPicker = jest.fn();
jest.mock("../src/LocalReader", () => ({
  LocalReader: ({ done }: { done: (text: string) => void }) => {
    mockDone = done;
    return null;
  },
}));
import { api } from "../src/api";
import {
  render,
  screen,
  fireEvent,
  act,
  within,
} from "@testing-library/react-native";
import { router } from "expo-router";
import { initial } from "../src/finance";
import { ConnectionStatus, money } from "../src/ui";
import Setup from "../app/setup";
import Plan from "../app/(tabs)/plan";
import Ledger from "../app/(tabs)/ledger";
import Home from "../app/(tabs)/home";
import Loans from "../app/loans";
import { Alert, View } from "react-native";
import { day } from "../src/finance";
import Chat from "../app/chat";
import Settings from "../app/settings";
import History from "../app/history";
import Entry from "../app/entry";
import Statement from "../app/statement";
const mockUpdate = jest.fn();
let mockLinked: boolean | undefined;
const mockState = {
  ...initial,
  profile: { name: "Sam", pay: "50000" },
  step: 16,
};
jest.mock("../src/store", () => ({
  problem: (error: Error) =>
    require("react-native").Alert.alert("Nemo", error.message),
  useNemo: () => ({
    s: mockState,
    googleEnabled: true,
    googleLinked: mockLinked,
    update: mockUpdate,
    email: "test@example.org",
  }),
}));
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock("expo-crypto", () => {
  let next = 0;
  return { randomUUID: () => "new-id-" + ++next };
});
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
jest.mock("expo-speech", () => ({
  stop: jest.fn(async () => {}),
  speak: jest.fn(),
}));
jest.mock("expo-file-system", () => ({
  File: class {
    exists = false;
  },
}));
const mockMeter = jest.fn(() => -70);
jest.mock("expo-audio", () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  AudioModule: {
    requestRecordingPermissionsAsync: async () => ({ granted: true }),
  },
  setAudioModeAsync: async () => {},
  useAudioRecorder: () => ({
    uri: "file:///mock.m4a",
    getStatus: () => ({ metering: mockMeter() }),
    prepareToRecordAsync: async () => {},
    record: jest.fn(),
    stop: async () => {},
  }),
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
// Reuse the actual PDF.js output from scripts/check-statements.ts.
if (process.env.NEMO_PDF_TEST === "1") {
  const cases: {
    name: string;
    text: string;
    expected: number[];
    isLoan: boolean;
  }[] = JSON.parse(
    require("node:fs").readFileSync(
      ".expo/statement-tests/review.json",
      "utf8",
    ),
  );
  test.each(cases)(
    "statement screen displays correct totals for $name",
    async ({ name, text, expected, isLoan }) => {
      mockPicker.mockReturnValueOnce({
        canceled: false,
        assets: [{ uri: "file:///" + name + ".pdf", name: name + ".pdf" }],
      });
      jest.mocked(api).mockResolvedValue({ categories: [] });
      render(<Statement />);
      await act(async () => press("Select PDF"));
      press("Extract transactions");
      await act(async () => mockDone(text));
      expect(screen.queryByRole("progressbar")).toBeNull();
      if (!expected.length) {
        expect(screen.getByText(/No readable transactions/)).toBeTruthy();
        expect(screen.queryByText("Confirm import")).toBeNull();
        return;
      }
      const total = (sign: number) =>
        money(
          Math.round(
            expected.reduce((sum, x) => sum + Math.max(0, sign * x), 0) * 100,
          ) / 100,
        );
      expect(screen.getByText(total(-1) + " out")).toBeTruthy();
      if (!isLoan) expect(screen.getByText(total(1) + " in")).toBeTruthy();
      expect(mockUpdate).not.toHaveBeenCalled();
    },
  );
}
beforeEach(() => jest.clearAllMocks());
test.each([
  [0, "Age or range", "age", "21"],
  [0, "Employment status", "employment", "Student"],
  [0, "Occupation", "occupation", "Data analyst"],
  [4, "Income source", "source", "Freelance"],
  [4, "Pay frequency", "frequency", "Fortnightly"],
  [4, "₹ per payment", "pay", "45000"],
  [4, "Sources and amounts per month", "extra", "Tutoring 5000 monthly"],
  [8, "₹ current savings", "savings", "25000"],
  [8, "₹ total debt", "debt", "90000"],
  [8, "₹ monthly repayment", "repayment", "3200"],
  [8, "Details and amounts", "commitments", "Insurance 1200 monthly"],
  [13, "Financial goal", "goal", "Build savings for a house"],
  [13, "Biggest challenge", "challenge", "Irregular income"],
  ...[
    "Housing",
    "Groceries",
    "Transport",
    "Bills",
    "Shopping",
    "Entertainment",
    "Subscriptions",
    "Healthcare",
    "Dining",
    "Financial charges",
    "Other",
  ].map((g) => [8, g + " · ₹ / month", g, "1200"]),
] as [number, string, string, string][])(
  "voice on page %i for %s targets just %s",
  async (step, label, key, value) => {
    const old = mockState.step;
    try {
      mockState.step = step;
      jest.mocked(api).mockResolvedValueOnce({ text: value, filtered: true });
      render(<Setup />);
      if (label.includes("/ month")) press(key);
      await act(async () =>
        fireEvent.press(screen.getByLabelText("Voice for " + label)),
      );
      await act(async () => press("Done"));
      expect(api).toHaveBeenCalledWith(
        "/voice?field=" + encodeURIComponent(key),
        undefined,
        expect.anything(),
        "POST",
        expect.anything(),
      );
      expect(screen.getByLabelText(label).props.value).toBe(value);
    } finally {
      mockState.step = old;
    }
  },
);
test("an unfiltered response never overwrites typed occupation", async () => {
  const old = mockState.step;
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  try {
    mockState.step = 0;
    render(<Setup />);
    fireEvent.changeText(screen.getByLabelText("Occupation"), "Teacher");
    jest.mocked(api).mockResolvedValueOnce({ text: "I live in Delhi" });
    await act(async () =>
      fireEvent.press(screen.getByLabelText("Voice for Occupation")),
    );
    await act(async () => press("Done"));
    expect(screen.getByLabelText("Occupation").props.value).toBe("Teacher");
    expect(alert).toHaveBeenCalledWith(
      "Nemo",
      expect.stringContaining("try a shorter answer"),
    );
  } finally {
    mockState.step = old;
    alert.mockRestore();
  }
});
test("ambiguous Sy waits for spelling choice before updating the name", async () => {
  const old = mockState.step;
  const dialog = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  try {
    mockState.step = 0;
    jest.mocked(api).mockResolvedValueOnce({ text: "Sy" });
    render(<Setup />);
    await act(async () =>
      fireEvent.press(screen.getByLabelText("Voice for Name")),
    );
    await act(async () => press("Done"));
    expect(screen.queryByDisplayValue("Sy")).toBeNull();
    const choices = dialog.mock.calls[0][2]!;
    act(() => choices.find((c) => c.text === "Sai")!.onPress!());
    expect(screen.getByDisplayValue("Sai")).toBeTruthy();
  } finally {
    mockState.step = old;
    dialog.mockRestore();
  }
});
test("speech followed by quiet fills the name without tapping Done and submits once", async () => {
  const old = mockState.step;
  jest.useFakeTimers();
  try {
    mockState.step = 0;
    jest.mocked(api).mockResolvedValueOnce({ text: "Chinni" });
    render(<Setup />);
    await act(async () =>
      fireEvent.press(screen.getByLabelText("Voice for Name")),
    );
    act(() => jest.advanceTimersByTime(2000));
    expect(api).not.toHaveBeenCalled();
    mockMeter.mockReturnValue(-18);
    act(() => jest.advanceTimersByTime(700));
    mockMeter.mockReturnValue(-65);
    act(() => jest.advanceTimersByTime(1100));
    expect(api).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(400));
    expect(api).toHaveBeenCalledTimes(1);
    expect(screen.getByDisplayValue("Chinni")).toBeTruthy();
    expect(screen.queryByText("Done")).toBeNull();
  } finally {
    mockState.step = old;
    mockMeter.mockReturnValue(-70);
    jest.useRealTimers();
  }
});
test("one tap records and fills only Chinni with no technical status text", async () => {
  const old = mockState.step;
  try {
    mockState.step = 0;
    let finish!: (value: { text: string }) => void;
    jest.mocked(api).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(<Setup />);
    await act(async () =>
      fireEvent.press(screen.getByLabelText("Voice for Name")),
    );
    expect(screen.getByText(/Listening/)).toBeTruthy();
    await act(async () => press("Done"));
    expect(screen.getByText("One moment…")).toBeTruthy();
    expect(
      screen.queryByText(/transcrib|transcription|convert|Speak now/i),
    ).toBeNull();
    await act(async () => finish({ text: "My name was Chinni" }));
    expect(screen.getByDisplayValue("Chinni")).toBeTruthy();
    expect(screen.queryByText("Done")).toBeNull();
    press("Continue");
    expect(mockUpdate.mock.calls[0][0].profile.name).toBe("Chinni");
  } finally {
    mockState.step = old;
  }
});
test("four sections keep voice, save expenses and offer PDF only at the end", () => {
  mockState.step = 0;
  try {
    render(<Setup />);
    const advance = () => {
      press("Continue");
      act(() => mockUpdate.mock.calls.at(-1)![1]());
    };
    expect(screen.getByText(/About you \/ 1 of 4/)).toBeTruthy();
    press("Employed");
    advance();
    expect(screen.getByText(/Income \/ 2 of 4/)).toBeTruthy();
    press("Weekly");
    expect(screen.getByLabelText("Voice for ₹ per payment")).toBeTruthy();
    advance();
    expect(screen.getByText(/Expenses \/ 3 of 4/)).toBeTruthy();
    expect(screen.queryByText("Choose a PDF")).toBeNull();
    press("Housing");
    fireEvent.changeText(screen.getByLabelText("Housing · ₹ / month"), "12000");
    advance();
    expect(screen.getByText(/Goals \/ 4 of 4/)).toBeTruthy();
    press("Build savings");
    press("Choose a PDF");
    expect(mockUpdate.mock.calls.at(-1)![0]).toMatchObject({
      step: 13,
      profile: { Housing: "12000", frequency: "Weekly", goal: "Build savings" },
    });
    act(() => mockUpdate.mock.calls.at(-1)![1]());
    expect(router.push).toHaveBeenCalledWith("/statement");
    press("Save and open dashboard");
    expect(mockUpdate.mock.calls.at(-1)![0].entries[0].period).toBe("Weekly");
  } finally {
    mockState.step = 16;
  }
});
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
test("chat refreshes market data and offers an AI explanation", async () => {
  const prior = global.fetch;
  const fetcher = jest.fn(async () => ({
    ok: true,
    text: async () =>
      JSON.stringify({
        rate: 91,
        date: new Date().toISOString().slice(0, 10),
        base: "USD",
        quote: "INR",
      }),
  }));
  global.fetch = fetcher as any;
  const old = mockState.threads;
  try {
    const page = render(<Chat />);
    await act(async () => press("USD/INR"));
    expect(api).not.toHaveBeenCalled();
    mockState.threads = mockUpdate.mock.calls[0][0].threads;
    page.rerender(<Chat />);
    expect(screen.getByText(/₹91 per USD/)).toBeTruthy();
    expect(screen.getByRole("link")).toBeTruthy();
    await act(async () => press("Refresh data"));
    expect(fetcher).toHaveBeenCalledTimes(2);
    jest.mocked(api).mockResolvedValueOnce({
      answer: "Check your budget",
      field: "none",
      value: "",
    });
    await act(async () => press("Explain for my budget"));
    expect(api).toHaveBeenCalledTimes(1);
  } finally {
    global.fetch = prior;
    mockState.threads = old;
  }
});
test("money check falls back safely and what-if preview makes no updates", async () => {
  const old = mockState.threads;
  try {
    jest.mocked(api).mockRejectedValueOnce(Error("Unavailable"));
    const page = render(<Chat />);
    await act(async () => press("My money check"));
    mockState.threads = mockUpdate.mock.calls[0][0].threads;
    page.rerender(<Chat />);
    expect(screen.getByText("Based on recorded figures only.")).toBeTruthy();
    press("What if my costs rise?");
    fireEvent.changeText(screen.getByLabelText(/Extra cost/), "500");
    expect(screen.getByText(/Spending would reach/)).toBeTruthy();
    press("Groceries");
    expect(screen.getByText(/If Groceries/)).toBeTruthy();
    press("Close preview");
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledTimes(1);
  } finally {
    mockState.threads = old;
  }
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
    params: { id: expect.stringMatching(/^new-id-/) },
  });
});
test("settings shows Google linking only for unlinked accounts and opens loans", () => {
  const view = render(<Settings />);
  expect(screen.queryByText("Connect Google")).toBeNull();
  mockLinked = false;
  view.rerender(<Settings />);
  expect(screen.getByText("Connect Google")).toBeTruthy();
  mockLinked = true;
  view.rerender(<Settings />);
  expect(screen.queryByText("Connect Google")).toBeNull();
  press("Saved loans");
  expect(router.push).toHaveBeenCalledWith("/loans");
  mockLinked = undefined;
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
test("one accessible Nemo loader stays visible during server wake-up", () => {
  jest.useFakeTimers();
  try {
    render(<ConnectionStatus />);
    expect(
      screen.getByRole("progressbar", { name: "Connecting to Nemo…" }),
    ).toBeTruthy();
    act(() => jest.advanceTimersByTime(4100));
    expect(
      screen.getByRole("progressbar", { name: /Nemo is waking/ }),
    ).toBeTruthy();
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
  expect(
    screen.getByRole("progressbar", { name: /Checking categories/ }),
  ).toBeTruthy();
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
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.queryByText("Correct")).toBeNull();
  press("View transactions · 1");
  fireEvent.press(screen.getByText(/2026-12-01 · UPI/));
  expect(screen.getByText(/expense · Shopping/)).toBeTruthy();
});
async function reviewPdf(text: string) {
  mockPicker.mockReturnValueOnce({
    canceled: false,
    assets: [{ uri: "file:///review.pdf", name: "review.pdf" }],
  });
  render(<Statement />);
  await act(async () => press("Select PDF"));
  press("Extract transactions");
  await act(async () => mockDone(text));
}
test.each(["bank", "loan"])(
  "historical %s import replaces stale filters after save and preserves monthly totals",
  async (kind) => {
    const saved = mockState.entries;
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    try {
      const loan = kind === "loan";
      mockState.entries = [
        {
          id: "now",
          period: "Once",
          date: day(),
          kind: "income",
          description: "Current",
          amount: 500,
          category: "Deposit",
        },
      ];
      mockPicker.mockReturnValueOnce({
        canceled: false,
        assets: [{ uri: "file:///test.pdf", name: "test.pdf" }],
      });
      const tree = () => (
        <>
          <View testID="home">
            <Home />
          </View>
          <View testID="ledger">
            <Ledger />
          </View>
          <Statement />
        </>
      );
      const tabs = render(tree());
      fireEvent.press(screen.getAllByText("Monthly")[1]);
      await act(async () => press("Select PDF"));
      press("Extract transactions");
      await act(async () =>
        mockDone(
          loan
            ? "Loan statement\nPrincipal\nLoan Amount 250.00\nLoan Status Closed\nOutstanding balance 0.00\n01-Nov-2020 Amount Received 0.00 120.00 0.00 0.00 0.00 0.00 0 0.00\n- Total - 0.00 120.00 0.00 0.00 0.00 0.00"
            : "01/11/2020 Uber 120 DR",
        ),
      );
      press("Confirm import");
      expect(alert).not.toHaveBeenCalled();
      const [patch, done] = mockUpdate.mock.calls[0];
      mockState.entries = patch.entries;
      mockState.loans = patch.loans;
      act(() => done());
      expect(alert).toHaveBeenCalledWith(
        "Import successful",
        expect.stringContaining("1 transaction saved · ₹0 in · ₹120 out"),
      );
      tabs.rerender(tree());
      const dashboard = within(screen.getByTestId("home")),
        ledger = within(screen.getByTestId("ledger"));
      expect(dashboard.getByText("₹380")).toBeTruthy();
      expect(
        dashboard.getByText(
          loan ? "Latest loan statement" : "Latest bank statement",
        ),
      ).toBeTruthy();
      if (loan) expect(dashboard.getByText("Outstanding · ₹0")).toBeTruthy();
      expect(ledger.getByText(loan ? "Loan payment" : "Uber")).toBeTruthy();
      expect(ledger.getByText(/Latest import first/)).toBeTruthy();
      fireEvent.press(dashboard.getByText("Monthly"));
      expect(dashboard.queryByText("₹380")).toBeNull();
      expect(dashboard.getByText("Recorded net · this month")).toBeTruthy();
      fireEvent.press(ledger.getByText("Monthly"));
      expect(ledger.queryByText(loan ? "Loan payment" : "Uber")).toBeNull();
      fireEvent.press(ledger.getByText("All time"));
      expect(ledger.getByText(loan ? "Loan payment" : "Uber")).toBeTruthy();
    } finally {
      alert.mockRestore();
      mockState.entries = saved;
      mockState.loans = undefined;
    }
  },
);
test("bank summary imports known transactions in one tap", async () => {
  await reviewPdf("01/12/2026 Uber 120 DR\n02/12/2026 Salary 500 CR");
  expect(screen.queryByText("Correct")).toBeNull();
  expect(screen.queryByText(/Uber/)).toBeNull();
  press("Confirm import");
  expect(mockUpdate).toHaveBeenCalledTimes(1);
  expect(mockUpdate.mock.calls[0][0].entries).toHaveLength(2);
});
test("only one uncertain row at a time and optional transaction controls", async () => {
  await reviewPdf(
    "01/12/2026 Uber 120 DR\n02/12/2026 Alex 20 DR\n03/12/2026 Sam 30 DR",
  );
  expect(screen.queryByText(/Uber|Sam/)).toBeNull();
  expect(screen.getByText(/Alex/)).toBeTruthy();
  press("Accept");
  expect(screen.getByText(/Sam/)).toBeTruthy();
  press("Exclude");
  expect(screen.getByText("₹140 out")).toBeTruthy();
  press("View transactions · 2");
  expect(screen.queryByText("Correct")).toBeNull();
  fireEvent.press(screen.getByText(/Uber/));
  press("Exclude");
  press("Hide transactions");
  expect(screen.getByText("₹20 out")).toBeTruthy();
  press("Confirm import");
  expect(mockUpdate.mock.calls[0][0].entries).toHaveLength(1);
});
test("unverified loan asks about a receipt before saving and skips it on reimport", async () => {
  const text =
    "Loan statement\nPrincipal\n01-Nov-2026 Amount Received 0.00 120.00 0.00 0.00 0.00 0.00 0 0.00";
  await reviewPdf(text);
  expect(screen.queryByText("Confirm import")).toBeNull();
  press("Accept");
  expect(screen.queryByText("Correct")).toBeNull();
  press("Confirm import");
  const saved = mockState.entries;
  try {
    mockState.entries = mockUpdate.mock.calls[0][0].entries;
    await reviewPdf(text);
    press("Save loan details only");
    expect(mockUpdate.mock.calls[1][0].entries).toHaveLength(1);
    mockState.loans = mockUpdate.mock.calls[1][0].loans;
    await reviewPdf(text);
    expect(screen.queryByText("Save loan details only")).toBeNull();
    expect(screen.queryByText("Confirm import")).toBeNull();
    expect(
      screen.getByText(/possible duplicate entries left out/),
    ).toBeTruthy();
  } finally {
    mockState.entries = saved;
    mockState.loans = undefined;
  }
});
test("loan review saves ledger after confirmation and offers separate deletion choices", async () => {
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
  expect(screen.queryByText("Correct")).toBeNull();
  expect(screen.queryByText("Principal received")).toBeNull();
  press("View loan details");
  expect(screen.getByText("Principal received")).toBeTruthy();
  press("Statement history · 1 rows");
  expect(screen.getByText("Amount Received for Cleared")).toBeTruthy();
  press("Hide statement history");
  press("Confirm import");
  expect(mockUpdate.mock.calls[0][0].entries[0]).toMatchObject({
    amount: 120,
    category: "Debt repayment",
  });
  const before = mockState.entries;
  const dialog = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  try {
    const patch = mockUpdate.mock.calls[0][0];
    mockState.entries = patch.entries;
    mockState.loans = patch.loans;
    expect(patch.loans[0].history).toHaveLength(1);
    render(<Loans />);
    press("Delete saved loan");
    const buttons = dialog.mock.calls[0][2]!;
    buttons[1].onPress!();
    expect(mockUpdate.mock.calls[1][0]).toEqual({ loans: [] });
    buttons[2].onPress!();
    expect(mockUpdate.mock.calls[2][0]).toEqual({ loans: [], entries: [] });
  } finally {
    dialog.mockRestore();
    mockState.entries = before;
    mockState.loans = undefined;
  }
});

test("PDF reading has one cancellable Nemo loader", async () => {
  mockPicker.mockReturnValueOnce({
    canceled: false,
    assets: [{ uri: "file:///mock.pdf", name: "mock.pdf" }],
  });
  render(<Statement />);
  await act(async () => press("Select PDF"));
  press("Extract transactions");
  expect(
    screen.getByRole("progressbar", { name: /Reading on this phone/ }),
  ).toBeTruthy();
  press("Cancel");
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.getByText("Extract transactions")).toBeTruthy();
});
test("a missing transaction changes totals only after adding it to review", async () => {
  mockPicker.mockReturnValueOnce({
    canceled: false,
    assets: [{ uri: "file:///missing.pdf", name: "missing.pdf" }],
  });
  render(<Statement />);
  await act(async () => press("Select PDF"));
  press("Extract transactions");
  act(() =>
    mockDone("01/12/2026 Uber 120.00 DR\n02/12/2026 Payment UNREADABLE"),
  );
  expect(screen.getByText(/dated rows could not be read/)).toBeTruthy();
  press("Add missing payment");
  fireEvent.changeText(screen.getByLabelText("Amount · ₹"), "50.25");
  fireEvent.changeText(screen.getByLabelText("Description"), "Metro");
  press("Add to review");
  expect(screen.getByText("₹170.25 out")).toBeTruthy();
  expect(mockUpdate).not.toHaveBeenCalled();
  press("Confirm import");
  expect(mockUpdate.mock.calls[0][0].entries).toHaveLength(2);
});
test("chat cancels without a stale loader", async () => {
  jest
    .mocked(api)
    .mockImplementationOnce(
      (_p, _t, _d, _m, signal) =>
        new Promise((_resolve, reject) =>
          signal?.addEventListener("abort", () => reject(Error("Cancelled."))),
        ),
    );
  render(<Chat />);
  fireEvent.changeText(screen.getByLabelText("Message Nemo"), "My budget?");
  press("Send");
  expect(
    screen.getByRole("progressbar", { name: /Nemo is thinking/ }),
  ).toBeTruthy();
  await act(async () => press("Cancel"));
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.getByText("Retry")).toBeTruthy();
});
