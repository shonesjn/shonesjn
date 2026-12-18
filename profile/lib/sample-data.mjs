function seededRandom(seed) {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

export function buildSampleData(username) {
  const rand = seededRandom(42);
  const end = new Date("2026-12-18T00:00:00Z");
  const start = new Date(end);
  start.setUTCDate(end.getUTCDate() - 52 * 7 - 6);

  const weeks = [];
  let totalContributions = 0;

  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + w * 7 + d);
      const iso = date.toISOString().slice(0, 10);

      // Force a nice 18-day streak around weeks 30-32 and an active recent week.
      const inHighlightStreak = (w === 30 && d >= 2) || w === 31 || (w === 32 && d <= 5);
      const inRecentStreak = w === 52 && d >= 3;
      let count = 0;
      if (inHighlightStreak || inRecentStreak) {
        count = 3 + Math.floor(rand() * 7);
      } else {
        const r = rand();
        if (r > 0.35) count = 1 + Math.floor(rand() * 8);
      }

      const level =
        count === 0 ? "NONE"
        : count <= 2 ? "FIRST_QUARTILE"
        : count <= 4 ? "SECOND_QUARTILE"
        : count <= 7 ? "THIRD_QUARTILE"
        : "FOURTH_QUARTILE";

      totalContributions += count;
      days.push({ date: iso, contributionCount: count, contributionLevel: level });
    }
    weeks.push({ contributionDays: days });
  }

  return {
    username,
    isSample: true,
    stats: {
      commits: 642,
      prs: 38,
      issues: 24,
      stars: 112,
      repos: 19
    },
    calendar: {
      totalContributions,
      weeks
    },
    languages: [
      { name: "Python", color: "#E1141A", size: 52000 },
      { name: "JavaScript", color: "#F08A80", size: 22000 },
      { name: "TypeScript", color: "#9A0B10", size: 14000 },
      { name: "Shell", color: "#F7C6BF", size: 7000 },
      { name: "Other", color: "#7A5E5A", size: 5000 }
    ]
  };
}

export function computeStreaks(calendar) {
  const days = (calendar?.weeks ?? []).flatMap((w) => w.contributionDays ?? []);
  let longest = 0;
  let longestStart = "";
  let longestEnd = "";
  let run = 0;
  let runStart = "";

  for (const day of days) {
    if ((day.contributionCount ?? 0) > 0) {
      if (run === 0) runStart = day.date;
      run += 1;
      if (run > longest) {
        longest = run;
        longestStart = runStart;
        longestEnd = day.date;
      }
    } else {
      run = 0;
    }
  }

  let current = 0;
  let currentStart = "";
  let currentEnd = "";
  for (let i = days.length - 1; i >= 0; i--) {
    const day = days[i];
    if ((day.contributionCount ?? 0) > 0) {
      if (current === 0) currentEnd = day.date;
      currentStart = day.date;
      current += 1;
    } else if (current > 0 || i < days.length - 2) {
      break;
    }
  }

  return {
    total: calendar?.totalContributions ?? days.reduce((s, d) => s + (d.contributionCount ?? 0), 0),
    longest: { count: longest, start: longestStart, end: longestEnd },
    current: { count: current, start: currentStart, end: currentEnd }
  };
}
