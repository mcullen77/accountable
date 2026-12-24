const NOON = 12
const EVENING = 18

export function greeting(now: Date) {
  const hour = now.getHours()
  if (hour < NOON) return 'Good morning'
  return hour < EVENING ? 'Good afternoon' : 'Good evening'
}
