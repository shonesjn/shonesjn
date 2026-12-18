const ACCENTS = {
  red: {
    light: ["#F1E2DD", "#F7C6BF", "#F08A80", "#E1141A", "#9A0B10"],
    dark: ["#24100F", "#5A0D12", "#9A1218", "#E1141A", "#FF5A5E"],
    portraitLight: ["#F1E2DD", "#F8D7D2", "#F5B2AA", "#EC7A70", "#E1141A", "#B80E13", "#7E080C"],
    portraitDark: ["#24100F", "#471113", "#6E1318", "#9A1218", "#CE171D", "#F04A4F", "#FF8588"]
  },
  blue: {
    light: ["#E2EAF4", "#BFD6F6", "#7FB0F2", "#2563EB", "#1E3A8A"],
    dark: ["#111827", "#172554", "#1D4ED8", "#3B82F6", "#93C5FD"],
    portraitLight: ["#E2EAF4", "#CFE0F7", "#A5C5F4", "#6B9FEF", "#2563EB", "#1D4ED8", "#1E3A8A"],
    portraitDark: ["#111827", "#172554", "#1E3A8A", "#1D4ED8", "#3B82F6", "#60A5FA", "#BFDBFE"]
  },
  green: {
    light: ["#E2EFE7", "#BCE3C8", "#74C68E", "#16A34A", "#14532D"],
    dark: ["#0F1F15", "#14532D", "#15803D", "#22C55E", "#86EFAC"],
    portraitLight: ["#E2EFE7", "#CDE8D6", "#9ED6B0", "#58B979", "#16A34A", "#15803D", "#14532D"],
    portraitDark: ["#0F1F15", "#14532D", "#166534", "#15803D", "#22C55E", "#4ADE80", "#BBF7D0"]
  }
};

export function getTheme(mode, accentColor = "red") {
  const accent = ACCENTS[accentColor] ?? ACCENTS.red;
  if (mode === "dark") {
    return {
      mode: "dark",
      bg: "#140A0B",
      surface: "#1B0F10",
      border: "#2E1A1C",
      text: "#FBF3EC",
      muted: "#A98F8B",
      squares: accent.dark,
      portrait: accent.portraitDark
    };
  }
  return {
    mode: "light",
    bg: "#FBF3EC",
    surface: "#F5EAE2",
    border: "#EAD3CC",
    text: "#1E0B0C",
    muted: "#7A5E5A",
    squares: accent.light,
    portrait: accent.portraitLight
  };
}
