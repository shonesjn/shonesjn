import * as simpleIcons from "simple-icons";

const ALIASES = {
  "node.js": "siNodedotjs",
  "nodejs": "siNodedotjs",
  "huggingface": "siHuggingface",
  "hugging face": "siHuggingface",
  "scikit-learn": "siScikitlearn",
  "tailwind css": "siTailwindcss",
  "tailwindcss": "siTailwindcss",
  "c++": "siCplusplus",
  "c#": "siSharp",
  "next.js": "siNextdotjs",
  "nextjs": "siNextdotjs",
  "email": "siGmail",
  "gmail": "siGmail",
  "linkedin": "siLinkedin",
  "instagram": "siInstagram",
  "github": "siGithub"
};

const FALLBACK_PATH =
  "M12 2L14.8 8.5L22 9.3L16.5 14L18.2 21L12 17.3L5.8 21L7.5 14L2 9.3L9.2 8.5Z";

export function getIconPath(name) {
  const key = name.trim().toLowerCase();
  const aliased = ALIASES[key];
  if (aliased && simpleIcons[aliased]) {
    return simpleIcons[aliased].path;
  }

  const normalized = key.replace(/[^a-z0-9]/g, "");
  const exportName = "si" + normalized.charAt(0).toUpperCase() + normalized.slice(1);
  if (simpleIcons[exportName]) {
    return simpleIcons[exportName].path;
  }
  return FALLBACK_PATH;
}
