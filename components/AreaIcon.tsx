import { Inbox, BookOpen, House, Sprout, Plane, Gamepad2, Trophy, Goal, Medal, Snowflake, Sparkles, LayoutGrid, CalendarDays } from "lucide-react";

const MAP = {
  "work-inbox": Inbox, "learning-growth": BookOpen, "home-errands": House, "habits-personal-time": Sprout,
  "travel-deals-events": Plane, gaming: Gamepad2, "fantasy-football": Trophy, "fantasy-basketball": Goal,
  "fantasy-baseball": Medal, "fantasy-hockey": Snowflake, fantasy: Trophy, all: LayoutGrid, "google-calendar": CalendarDays,
} as const;

export function AreaIcon({ slug, size = 22 }: { slug: string; size?: number }) {
  const I = (MAP as Record<string, typeof Inbox>)[slug] ?? Sparkles;
  return <span className="aicon" aria-hidden="true"><I size={size} strokeWidth={2} /></span>;
}
