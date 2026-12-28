import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * The decisions of the way in are tested where they are made. These places only ask for them, and they are large or
 * changed by many: when a merge drops one of the calls, no other test notices it.
 */
const ASKED_FOR: Record<string, string[]> = {
  "../OfficeApp.tsx": ["signedInRoute(normalizedRoutePath, authUser.role, hasCharacter)", "if (landing.notice) setEntryNotice(landing.notice);\n    leaveAddress(page);", "endpoint, path: page,", "noticeAtSignIn(shown, answer.paused)", "noticeAfterLoss(end, problem.wasInside, message)", "cover={initialLobbyLoading && <EntryWait", "cover={entering && <OfficeEntryWait", "<InvitationGate", "onStay=", "<WayIn ", "savedLookText(", "useOfficeCreationDraft(createOfficeDialogOpen)", "generatedLayout = creation.layout()", "creation.afterCreated()"],
  "../workspace/useOfficeCreationDraft.ts": ["language: personSettings.shown().language", "draft.preview(latest.current)", "draft.submit(latest.current)"],
  "../office/OfficeStage.tsx": ["withTenTeamNames(withCampusNames(layout, say), language)", "walkablePlaces(named, language)", "layout={named}"],
  "../settings/DeviceCheck.tsx": ["besideTalk(browserTrial, micInUse)", "background, micOn]", "<DeviceProblems faults={faults}", "{micOpen && <LevelMeter", "soundWord(true, lists.speakers.length)"],
  "../office/useDevices.ts": ["besideTalk(browserTrial", "trialListener({", "trialRuns(tried)", "background, micOn]"],
  "../PlatformSwitches.tsx": ["pressSwitch(enabled)", "<Question"],
  "./InvitationGate.tsx": ["return <InvitationAnswer"],
  "./PasswordResetPage.tsx": ["if (done) return <PasswordSaved", ": stepToSignIn(endpoint, username)"],
  "./PasswordForm.tsx": ["done ? <PasswordChanged"],
  "../workspace/WorkspaceDialog.tsx": ["{...dialogEvents(onClose)}"],
};
test("the screens ask for the tested decisions", () => {
  for (const [file, calls] of Object.entries(ASKED_FOR)) {
    const text = readFileSync(new URL(file, import.meta.url), "utf8").replaceAll("\r\n", "\n");
    for (const call of calls) assert.ok(text.includes(call), `${file} no longer has ${call}`);
  }
});
test("a notice ends with its reason: after signing in, and when an office is opened", () => {
  const text = readFileSync(new URL("../OfficeApp.tsx", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  for (const start of ["const completeSignIn = ", "const activateOffice = "]) assert.match(text.slice(text.indexOf(start)).split("\n  };")[0]!, /setEntryNotice\(null\)/, start);
});
