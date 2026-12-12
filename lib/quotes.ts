export const BREAKS = [
  "Commercial break",
  "Station break",
  "Bump",
  "Intermission",
  "Pool break",
];

// Shown between episodes, bumper style.
export const BUMPS = [
  "We\u2019ll be right back. Probably. No promises.",
  "Go grab some snacks. We\u2019ll wait.",
  "You\u2019re watching Adult Swim. Yes, at this hour.",
  "Perfect time to contemplate the void. Or get a drink.",
  "This is the part where you look at your phone.",
  "Hey. We\u2019re still here. Are you?",
  "It\u2019s late. You should probably go to bed. But you won\u2019t.",
  "The pool is closed for maintenance. Be right back.",
  "Do something productive. Or don\u2019t. We don\u2019t judge.",
];

export const randomBump = () => BUMPS[Math.floor(Math.random() * BUMPS.length)];
