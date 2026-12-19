// Sample Expo's peak meter every 100 ms. This measures pauses, not words.
export function voicePause() {
  let lastSound = 0,
    peak = -160,
    run = 0,
    samples = 0,
    heard = false;
  const levels: number[] = [];
  return (ms: number, db?: number): "finish" | "quiet" | undefined => {
    if (db !== undefined && Number.isFinite(db)) {
      samples++;
      levels.push(db);
      if (levels.length > 40) levels.shift();
      const sorted = [...levels].sort((a, b) => a - b);
      const floor = sorted[Math.floor((sorted.length - 1) * 0.15)];
      const threshold = heard
        ? Math.max(-54, Math.min(-24, peak - 19, Math.max(-49, floor + 8)))
        : Math.max(-49, Math.min(-32, floor + 9));
      if (db >= threshold) {
        run++;
        peak = Math.max(peak, db);
        if (run >= 2 || heard) {
          lastSound = ms;
          heard = true;
        }
      } else run = 0;
      if (heard && ms - lastSound >= 1300) return "finish";
      if (!heard && samples >= 30 && ms >= 9000 && !run) return "quiet";
    }
    if (ms >= 30000) return !heard && samples >= 30 ? "quiet" : "finish";
  };
}
