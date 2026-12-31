export type ChannelMeta = { tv: number | null };

// TVMaze id (for artwork), keyed by stream slug
export const CHANNEL_META: Record<string, ChannelMeta> = {
  "rick-and-morty": { tv: 216 },
  "aqua-teen-hunger-force": { tv: 382 },
  "the-venture-bros": { tv: 304 },
  "off-the-air-smalls": { tv: 3971 },
  metalocalypse: { tv: 928 },
  primal: { tv: 42184 },
  "robot-chicken": { tv: 686 },
  "samurai-jack": { tv: 1603 },
  "the-eric-andre-show": { tv: 3970 },
  "channel-5": { tv: null },
  infomercials: { tv: 26853 },
  "black-jesus": { tv: 3155 },
  "your-pretty-face-is-going-to-hell": { tv: 2446 },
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

export const channelName = (slug: string) => CHANNEL_NAMES[slug] ?? "";

export function formatTitle(s?: string | null): string {
  const raw = (s ?? "").trim();
  const m = raw.match(/^(.*),\s*(The|An|A)$/i);
  if (!m || !m[1].trim()) return raw;
  return `${m[2]} ${m[1].trim()}`;
}
