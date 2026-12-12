export type ChannelMeta = { tv: number | null; color: string };

// Per-channel accent colour and TVMaze id (for artwork)
export const CHANNEL_META: Record<string, ChannelMeta> = {
  "rick-and-morty": { tv: 216, color: "#8ee04a" },
  "aqua-teen-hunger-force": { tv: 382, color: "#ff6a3d" },
  "the-venture-bros": { tv: 304, color: "#f5a524" },
  "off-the-air-smalls": { tv: 3971, color: "#9b8cff" },
  metalocalypse: { tv: 928, color: "#ff4d52" },
  primal: { tv: 42184, color: "#e8863a" },
  "robot-chicken": { tv: 686, color: "#ffd23f" },
  "samurai-jack": { tv: 1603, color: "#ff6a55" },
  "the-eric-andre-show": { tv: 3970, color: "#ff5fa8" },
  "channel-5": { tv: null, color: "#4da3ff" },
  infomercials: { tv: 26853, color: "#ffe45e" },
  "black-jesus": { tv: 3155, color: "#e0b43a" },
  "your-pretty-face-is-going-to-hell": { tv: 2446, color: "#b46bff" },
};

export const CHANNEL_NAMES: Record<string, string> = {
  "rick-and-morty": "Rick and Morty",
  "aqua-teen-hunger-force": "Aqua Teen Hunger Force",
  "the-venture-bros": "The Venture Bros",
  "off-the-air-smalls": "Off the Air",
  metalocalypse: "Metalocalypse",
  primal: "Primal",
  "robot-chicken": "Robot Chicken",
  "samurai-jack": "Samurai Jack",
  "the-eric-andre-show": "The Eric Andre Show",
  "channel-5": "Channel 5",
  infomercials: "Infomercials",
  "black-jesus": "Black Jesus",
  "your-pretty-face-is-going-to-hell": "Your Pretty Face Is Going to Hell",
};

// Offline fallback so the guide still renders when /api/shows fails
export const FALLBACK_SHOWS = Object.entries(CHANNEL_NAMES).map(([slug, name]) => ({
  slug,
  name,
}));

export const channelColor = (slug: string) =>
  CHANNEL_META[slug]?.color ?? "#ffffff";

export const channelName = (slug: string) => CHANNEL_NAMES[slug] ?? "";
