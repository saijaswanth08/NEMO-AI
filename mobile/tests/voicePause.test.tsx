import { voicePause } from "../src/voicePause";
test("waits through a short pause and stops after 1.3 seconds of quiet", () => {
  const step = voicePause();
  for (let ms = 100; ms < 5300; ms += 100) {
    const speaking = (ms >= 2100 && ms < 2900) || (ms >= 3700 && ms <= 4000);
    expect(step(ms, speaking ? -20 : -61)).toBeUndefined();
  }
  expect(step(5300, -62)).toBe("finish");
});
test("a single click and initial silence do not submit a recording", () => {
  const step = voicePause();
  for (let ms = 100; ms < 9000; ms += 100)
    expect(step(ms, ms === 400 ? -11 : -75)).toBeUndefined();
  expect(step(9000, -74)).toBe("quiet");
});
test("manual fallback when no meter is available, bounded recording", () => {
  const step = voicePause();
  expect(step(5000, undefined)).toBeUndefined();
  expect(step(30000, undefined)).toBe("finish");
});
test("brief name in steady background noise", () => {
  const step = voicePause();
  for (let ms = 100; ms < 2400; ms += 100)
    expect(step(ms, ms >= 900 && ms <= 1100 ? -15 : -41)).toBeUndefined();
  expect(step(2400, -41)).toBe("finish");
});
