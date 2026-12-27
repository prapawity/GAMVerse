import type { VoiceProblemCounts } from "@gammyverse/shared";
import { LOBBY_PAGE_SIZE_ITEMS } from "../lobby/lobbyCollection";
import type { AccountChange } from "../maintainerAccountActions";
import type {
  PlatformFeatureKey,
  PlatformFeatures,
} from "../workspace/platformFeatureSwitch";
import type { PlainKey, Say } from "../words/words";

export const CHANGE_KEYS = {
  pause: ["maint.pause", "maint.pauseAsk", "maint.pauseDone"],
  resume: ["maint.resume", "maint.resumeAsk", "maint.resumeDone"],
  maintainer: [
    "maint.giveRights",
    "maint.giveRightsAsk",
    "maint.giveRightsDone",
  ],
  user: ["maint.takeRights", "maint.takeRightsAsk", "maint.takeRightsDone"],
  google: [
    "maint.disconnectGoogle",
    "maint.disconnectGoogleAsk",
    "maint.disconnectGoogleDone",
  ],
  email: ["maint.clearEmail", "maint.clearEmailAsk", "maint.clearEmailDone"],
} as const;
export const accountWords = (
  say: Say,
  change: AccountChange,
  name: string,
) => ({
  action: say(CHANGE_KEYS[change][0]),
  question: say(CHANGE_KEYS[change][1], { name }),
  done: say(CHANGE_KEYS[change][2], { name }),
});
export const roleWord = (say: Say, role: string) =>
  say(
    role === "owner"
      ? "maint.ownerRole"
      : role === "admin"
        ? "maint.adminRole"
        : role === "maintainer"
          ? "maint.maintainerRole"
          : "maint.memberRole",
  );
export const serviceTone = (status?: string | null) =>
  ["ok", "healthy", "up", "ready", "connected"].includes(
    status?.toLowerCase() ?? "",
  )
    ? "healthy"
    : ["degraded", "starting", "reconnecting", "warning"].includes(
          status?.toLowerCase() ?? "",
        )
      ? "warning"
      : ["down", "unhealthy", "failed", "error", "unavailable"].includes(
            status?.toLowerCase() ?? "",
          )
        ? "down"
        : "unknown";
export const serviceWord = (say: Say, status?: string | null) =>
  say(`maint.${serviceTone(status)}`);
export function readableDate(
  value: string | number | null,
  write: (value: string | number) => string,
  say: Say,
): string {
  if (value === null) return say("maint.never");
  return Number.isFinite(new Date(value).getTime())
    ? write(value)
    : say("maint.unknown");
}
export const countWord = (
  value: number | null | undefined,
  write: (value: number) => string,
  say: Say,
): string =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? write(value)
    : say("maint.unknown");
export const featureWord = (
  say: Say,
  key: PlatformFeatureKey,
  part: "title" | "on" | "off" | "effect",
) => say(`maint.feature.${key}.${part}` as PlainKey);
const AUDIT_KEYS: Readonly<Record<string, PlainKey>> = {
  "password_reset.issued": "maint.audit.password_reset.issued",
  "platform.help_contact_changed": "maint.audit.platform.help_contact_changed",
  "office.created": "maint.audit.office.created",
  "office.deleted": "maint.audit.office.deleted",
  "office.renamed": "maint.audit.office.renamed",
  "office_invite.issued": "maint.audit.office_invite.issued",
  "office_member.role_changed": "maint.audit.office_member.role_changed",
  "office_member.removed": "maint.audit.office_member.removed",
  "office_member.joined": "maint.audit.office_member.joined",
  "office.owner_changed": "maint.audit.office.owner_changed",
  "office.restored": "maint.audit.office.restored",
  "office.version_restored": "maint.audit.office.version_restored",
  "desk.assigned": "maint.audit.desk.assigned",
  "account.password_set": "maint.audit.account.password_set",
  "account.suspended": "maint.audit.account.suspended",
  "account.reactivated": "maint.audit.account.reactivated",
  "account.role_changed": "maint.audit.account.role_changed",
  "account.email_cleared": "maint.audit.account.email_cleared",
  "google.linked": "maint.audit.google.linked",
  "google.unlinked": "maint.audit.google.unlinked",
  "google.signup": "maint.audit.google.signup",
  "platform.feature_changed": "maint.audit.platform.feature_changed",
};
export const auditWord = (say: Say, action: string) =>
  AUDIT_KEYS[action] ? say(AUDIT_KEYS[action]!) : say("maint.action");
export const AUDIT_ACTIONS = Object.keys(AUDIT_KEYS);

export const officeCreationReason = (
  say: Say,
  enabled: boolean | null,
): string | undefined =>
  enabled === true
    ? undefined
    : say(enabled === false ? "maint.creationOff" : "maint.creationUnknown");

export function platformFeaturePresentation(
  say: Say,
  features: PlatformFeatures,
  key: PlatformFeatureKey,
) {
  const enabled = features[key] === true;
  const missing = typeof features[key] !== "boolean";
  const googleNotReady =
    key === "googleSignIn" && features.googleConfigured === false && !enabled;
  return {
    enabled,
    unavailable: missing || googleNotReady,
    help: missing
      ? say("maint.unknown")
      : googleNotReady
        ? say("maint.googleNotReady")
        : featureWord(say, key, enabled ? "on" : "off"),
  };
}

export function collectionRange(
  say: Say,
  page: number,
  total: number | null,
  loading: boolean,
): string {
  if (total === null) return say(loading ? "maint.loading" : "maint.unknown");
  if (total === 0) return say("maint.noResults");
  return say("maint.range", {
    from: (page - 1) * LOBBY_PAGE_SIZE_ITEMS + 1,
    to: Math.min(page * LOBBY_PAGE_SIZE_ITEMS, total),
    total,
  });
}

export function voiceServerText(
  say: Say,
  status: string | null | undefined,
  silentSinceMs: number | null | undefined,
  write: (value: string | number) => string,
): string | null {
  if (status !== "unavailable") return null;
  return typeof silentSinceMs === "number" && Number.isFinite(silentSinceMs)
    ? say("maint.voiceSilentSince", {
        time: readableDate(silentSinceMs, write, say),
      })
    : say("maint.voiceSilent");
}
export function voiceProblemText(
  say: Say,
  counts: VoiceProblemCounts | null | undefined,
  number: (value: number) => string,
) {
  return {
    label: say("maint.voice24"),
    value: countWord(counts?.people, number, say),
    blocked: counts?.blocked
      ? say("maint.blockedVoice", {
          count: countWord(counts.blocked, number, say),
        })
      : null,
  };
}

type QuestionButton = {
  textContent: string | null;
  disabled: boolean;
  getAttribute?(name: string): string | null;
};
export function buttonAfterQuestion<B extends QuestionButton>(
  buttons: B[],
  action: string,
): B | undefined {
  const usable = buttons.filter(
    (button) =>
      !button.disabled && button.getAttribute?.("aria-disabled") !== "true",
  );
  return usable.find((button) => button.textContent === action) ?? usable[0];
}

/** Keep browser link gestures such as opening a new tab intact. */
export function isSectionClick(event: Pick<MouseEvent, "button" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "defaultPrevented">) {
  return event.button === 0 && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
}
