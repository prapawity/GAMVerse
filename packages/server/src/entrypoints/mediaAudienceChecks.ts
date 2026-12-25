import { MEDIA_AUDIENCE_CHECK_INTERVAL_MS } from "../media/mediaAudience.js";
import { mediaAudience } from "../media/service.js";
import { OfficeRoom } from "../offices/OfficeRoom.js";
import { logServerError, logServerEvent } from "../infra/logger.js";

/** While LiveKit is unreachable every check fails; one line per outage is enough. */
export function startMediaAudienceChecks() {
  let failing = false;
  setInterval(() => {
    void mediaAudience.check(() => OfficeRoom.mediaAudiences()).then(removedCount => {
      failing = false;
      if (removedCount) logServerEvent("realtime", "media.strangers.removed", { removedCount });
    }, error => {
      if (!failing) logServerError("realtime", "media.audience.check.failed", error);
      failing = true;
    });
  }, MEDIA_AUDIENCE_CHECK_INTERVAL_MS).unref();
}
