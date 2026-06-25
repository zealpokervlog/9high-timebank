export function secondsToMinutesSeconds(totalSeconds: number): { minutes: number; seconds: number } {
  const safe = Math.max(0, Math.round(totalSeconds));
  return { minutes: Math.floor(safe / 60), seconds: safe % 60 };
}

export function minutesSecondsToSeconds(minutes: number, seconds: number): number {
  const safeMinutes = Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  return safeMinutes * 60 + safeSeconds;
}
