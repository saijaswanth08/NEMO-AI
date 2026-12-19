import { File } from "expo-file-system";
import { spokenAmount } from "../src/spokenAmount";
import { fetch } from "expo/fetch";
jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));
jest.mock("expo-file-system", () => ({ File: class {} }));
beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = "https://test.invalid";
});
test("connection failure has a user-facing retry message", async () => {
  const { api } = jest.requireActual<typeof import("../src/api")>("../src/api");
  jest
    .mocked(fetch)
    .mockRejectedValueOnce(new Error("internal transport details"));
  await expect(api("/health")).rejects.toThrow("Check your connection");
});
test("rate limiting preserves retry information", async () => {
  const { api } = jest.requireActual<typeof import("../src/api")>("../src/api");
  jest.mocked(fetch).mockResolvedValueOnce({
    ok: false,
    status: 429,
    json: async () => ({}),
  } as Awaited<ReturnType<typeof fetch>>);
  await expect(
    api("/chat", "test", { question: "test" }),
  ).rejects.toMatchObject({
    status: 429,
    message: "Too many requests. Retry in a minute.",
  });
});

test.each([
  ["/voice", "audio/x-m4a", "audio/mp4", "0000ftypM4A "],
  ["/voice?field=name", "audio/x-m4a", "audio/mp4", "0000ftypM4A "],
  [
    "/voice?field=Financial%20charges",
    "audio/x-m4a",
    "audio/mp4",
    "0000ftypM4A ",
  ],
  ["/statement", "application/octet-stream", "application/pdf", "%PDF-1.4"],
])(
  "sends %s as raw bytes without Android overriding its type",
  async (path, type, expected, content) => {
    const { api } =
      jest.requireActual<typeof import("../src/api")>("../src/api");

    const bytes = Uint8Array.from(
      content.split("").map((c) => c.charCodeAt(0)),
    );
    const file = Object.assign(new File(), {
      type,
      size: bytes.length,
      bytes: async () => bytes,
    });
    jest
      .mocked(fetch)
      .mockResolvedValueOnce({ ok: true, json: async () => ({}) } as Awaited<
        ReturnType<typeof fetch>
      >);
    await api(path, "session", file);
    expect(fetch).toHaveBeenLastCalledWith(
      "https://test.invalid" + path,
      expect.objectContaining({
        body: bytes,
        headers: expect.objectContaining({ "Content-Type": expected }),
      }),
    );
  },
);

test("invalid recordings and oversized documents stay on the device", async () => {
  const { api } = jest.requireActual<typeof import("../src/api")>("../src/api");

  jest.mocked(fetch).mockClear();
  await expect(
    api(
      "/voice",
      "session",
      Object.assign(new File(), {
        size: 0,
        bytes: async () => new Uint8Array(),
      }),
    ),
  ).rejects.toMatchObject({ status: 400 });
  await expect(
    api("/statement", "session", Object.assign(new File(), { size: 7000000 })),
  ).rejects.toMatchObject({ status: 413 });
  expect(fetch).not.toHaveBeenCalled();
});

test("startup warmup runs once per minute even on quick switches", async () => {
  const { warmServer } =
    jest.requireActual<typeof import("../src/api")>("../src/api");
  jest
    .mocked(fetch)
    .mockClear()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ok: true }),
    } as Awaited<ReturnType<typeof fetch>>);
  warmServer();
  warmServer();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith(
    "https://test.invalid/health",
    expect.anything(),
  );
});

test("spoken answers extract one amount without joining multiple numbers", () => {
  expect(spokenAmount("My salary is ₹50,000 a month.")).toBe("50000");
  expect(spokenAmount("Fifty thousand rupees")).toBe("50000");
  expect(spokenAmount("I receive 1.5 lakh")).toBe("150000");
  expect(spokenAmount("I earn 50000 and spend 10000")).toBeUndefined();
  expect(spokenAmount("twenty five thousand")).toBe("25000");
});
