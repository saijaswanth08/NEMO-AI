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
  jest
    .mocked(fetch)
    .mockResolvedValueOnce({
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
