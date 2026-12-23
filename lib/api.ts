export type Episode = {
  episodeName: string;
  seasonNumber: number | null;
  episodeNumber: number | null;
  duration: number; // minutes
  startTime: number; // epoch ms
  startTimeFormatted: string;
  seriesName: string;
  description: string;
  slug: string;
};

export type Show = {
  slug: string;
  name: string;
  channel_id: string;
  category: string;
  poster: string;
  epg_url: string;
  stream_url: string;
};

export type CurrentResponse = {
  now_playing: Episode | null;
  up_next: Episode | null;
  show: string;
  poster: string;
  last_updated: string | null;
};

export type ScheduleResponse = {
  schedule: Episode[];
  show: string;
  hours: number;
  total_episodes: number;
  last_updated: string | null;
};

export async function fetchShows(): Promise<Show[]> {
  const r = await fetch("/api/shows");
  if (!r.ok) throw new Error("failed to load shows");
  const d = await r.json();
  return (d.shows ?? []) as Show[];
}

export async function fetchCurrent(slug: string): Promise<CurrentResponse> {
  const r = await fetch(`/api/current?show=${encodeURIComponent(slug)}`);
  if (!r.ok) throw new Error("failed to load current episode");
  return (await r.json()) as CurrentResponse;
}

export async function fetchSchedule(
  slug: string,
  hours: number,
): Promise<ScheduleResponse> {
  const r = await fetch(
    `/api/schedule/${hours}?show=${encodeURIComponent(slug)}`,
  );
  if (!r.ok) throw new Error("failed to load schedule");
  return (await r.json()) as ScheduleResponse;
}

export async function refreshShow(slug: string): Promise<boolean> {
  const r = await fetch(`/api/refresh?show=${encodeURIComponent(slug)}`, {
    method: "POST",
  });
  if (!r.ok) throw new Error("failed to refresh");
  const d = await r.json();
  return Boolean(d.success);
}
