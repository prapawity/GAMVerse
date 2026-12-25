import { searchJourney } from "./journeySearch.js";
import { routeSearchWorld, type RouteSearchRequest, type RouteSearchResult, type RouteSearchSnapshot } from "./routeSearchProtocol.js";

/** Pure worker operation, also used by deterministic tests. */
export function executeRouteSearch(snapshot: RouteSearchSnapshot, request: RouteSearchRequest): RouteSearchResult {
  return searchJourney(snapshot, routeSearchWorld(snapshot, request), request.start, request.journey);
}
