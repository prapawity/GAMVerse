const features = {
  "activity-kart": "activityKart",
  "activity-race": "activityRace",
  "activity-chess": "activityChess",
  "activity-basketball": "activityBasketball",
  "activity-tennis": "activityTennis",
  "activity-badminton": "activityBadminton",
  "activity-golf": "activityGolf",
  "activity-football": "activityFootball",
  "activity-pingpong": "activityPingpong",
} as const;

export type ActivityFeature = (typeof features)[keyof typeof features];

export function activityFeature(asset: string): ActivityFeature | undefined {
  return Object.hasOwn(features, asset) ? features[asset as keyof typeof features] : undefined;
}
