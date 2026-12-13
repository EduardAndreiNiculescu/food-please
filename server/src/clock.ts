// Un singur ceas pentru tot serverul. „Sari +5 min” din demo mută doar ceasul ăsta.
let offsetMs = 0;

export const clock = {
  now: (): number => Date.now() + offsetMs,
  jump(minutes: number): void {
    offsetMs += Math.round(minutes * 60_000);
  },
  reset(): void {
    offsetMs = 0;
  },
  offsetMin: (): number => offsetMs / 60_000,
};
