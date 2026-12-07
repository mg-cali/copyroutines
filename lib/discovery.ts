import type { Routine, Pack } from './content';
import { tagsFor } from './tags';
export const categoryName = (p: Pick<Pack, 'name'>) => p.name.replace(/^The /, '').replace(/ Pack$/, '').replace(/ Bundle$/, '');
export const categoryHref = (p: Pick<Pack, 'slug' | 'includes'>) => p.slug === 'all-access-bundle' ? '/routines' : '/routines?category=' + p.slug;
export const GOALS = [
  ['Get organized', 'work-inbox-pack'], ['Make home easier', 'home-errands-pack'],
  ['Learn something', 'learn-grow-pack'], ['Enjoy my time', 'personal-time-pack'],
  ['Plan a trip', 'travel-events-pack'], ['Games & hobbies', 'gaming-pack'],
] as const;
const groups = [
  ['plan', 'plans', 'planning', 'planner'],
  ['meal', 'meals', 'dinner', 'dinners', 'food', 'cooking', 'grocery', 'groceries'],
  ['email', 'emails', 'inbox', 'mail'], ['trip', 'trips', 'travel', 'holiday', 'vacation'],
  ['exercise', 'fitness', 'workout', 'workouts'], ['learn', 'learning', 'study', 'practice'],
  ['money', 'bill', 'bills', 'subscription', 'renewal'], ['meeting', 'meetings', 'calendar'],
];
export function matchesSearch(r: Routine, query: string): boolean {
  const hay = (r.title + ' ' + r.summary + ' ' + tagsFor(r).join(' ')).toLowerCase();
  return query.toLowerCase().trim().split(/\s+/).filter(Boolean).every(term => {
    const alternatives = groups.find(g => g.includes(term)) ?? [term];
    return alternatives.some(t => hay.includes(t));
  });
}
export const FEATURED_ROUTINE_SLUGS = [
  "weekly-dinner-plan-and-grocery-list",
  "daily-word-and-idea",
  "language-practice-drill",
] as const;

/** One pick per topic, excluding homepage features. Stable for a UTC date; picks can carry over. */
export function dailyPicks(routines: Routine[], day: number, count = 6): Routine[] {
  const topic = (r: Routine) => r.area.startsWith("fantasy") ? "fantasy" : r.area;
  const candidates = routines.filter(r => !FEATURED_ROUTINE_SLUGS.some(slug => slug === r.slug));
  const areas = [...new Set(candidates.map(topic))];
  const selected: Routine[] = [];
  for (let i=0; i<Math.min(count, areas.length); i++) {
    const pool = candidates.filter(r => topic(r) === areas[(day+i)%areas.length]);
    selected.push(pool[Math.floor(day / areas.length) % pool.length]);
  }
  return selected;
}
export function relatedRoutines(r: Routine, all: Routine[]): Routine[] {
  const tags = tagsFor(r);
  return all.filter(x => x.slug !== r.slug).map(x => ({r:x, score: (x.area===r.area ? 3:0) + tagsFor(x).filter(t=>tags.includes(t)).length}))
    .sort((a,b)=>b.score-a.score || a.r.title.localeCompare(b.r.title)).slice(0,3).map(x=>x.r);
}
