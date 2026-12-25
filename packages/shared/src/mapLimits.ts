/** The most that one office map may hold: enough for a village of 1,000 people. The server refuses more. */
export const MAP_LIMITS = { props: 10_000, zones: 1500, walls: 2500, doors: 2500, floors: 2000, roadways: 500 } as const;
/** Maximum number of persisted props accepted for one office. */
export const MAX_OFFICE_PROPS = MAP_LIMITS.props;
