import { EditorSourceChangedError, readAcceptedEditorSource } from "./editing/readAcceptedEditorSource";
import { MapEditorLock } from "./editing/mapEditorLock";
import { openMapEditorSource } from "./editing/openMapEditorSource";
import { readOfficeLayoutKind } from "@gammyverse/shared";
import { loadEditorMap } from "./editing/readEditorSource";
import { useOfficeMapRead } from "./village/useOfficeMapRead";
import { CreateOfficeButton } from "./workspace/CreateOfficeButton";
import { useOfficeCreationAvailability } from "./workspace/useOfficeCreationAvailability";
import { useAlignGeneratedAircraft } from "./airfield/useAlignGeneratedAircraft";
import { FigureDialog, type PersonalAvatarModel } from "./characters/FigureDialog";
import { setCamera } from "./media/localMediaControls";
import { openOfficeVoice, tellOfficeAgain, voiceOutsideOffice, voiceThroughConnection, type OfficeVoiceParts } from "./media/officeVoice";
import { voiceProblems, watchJoin } from "./media/voiceProblemReport";
import { microphoneActs } from "./media/microphoneActs";
import { useMicrophoneCare } from "./media/useMicrophoneCare";
import { useScreenShare } from "./media/share/useScreenShare";
import { moveSelection, selectedPropIds, selectProp, selectProps } from "./propSelection";
import { rotatedPropElevation } from "./propRotation";
import { seatFacingRotation, seatUnreachable, duplicatePosition, propPlacementIssue } from "@gammyverse/shared";
import type { LocalPreviewTile } from "./media/localPreviewTile";
import { useRemoteMediaViewer } from "./media/useRemoteMediaViewer";
import { playerName } from "../identity/playerName";
import { MaintainerDiagnosticsPage } from "./diagnostics/MaintainerDiagnosticsPage";
import { voiceParticipantUsername } from "./media/mediaIdentity";
import type { ChatTransport } from "./social/chatTypes";
import { useWaves } from "./social/useWaves";
import { waveAnswer } from "./social/waves";
import { OfficeStage } from "./office/OfficeStage";
import { useFrameUi } from "./office/useFrameUi";
import { withSpeakers } from "./office/talk";
import { deviceTrouble } from "./office/englishNews";
import { playTrialSound } from "./office/trialSound";
import type { Said } from "./frame/said";
import { personSettings } from "../settings/browserSettings";
import { sayNow } from "./words/sayNow";
import { serverText } from "./words/serverText";
import { useWords } from "./words/useWords";
import { Button } from "./kit";
import { FirstFigure } from "./characters/FirstFigure";
import { figureDetails, type FigureId } from "./characters/figureDetails";
import { SettingsWindow, type SettingsPart } from "./settings/SettingsWindow";
import type { DeviceCheckProps } from "./settings/DeviceCheck";
import { AccountDialog } from "./lobby/AccountDialog";
import { OfficeLobby } from "./lobby/OfficeLobby";
import { NO_MAP_CONTROLS, type MapControls, type MapLook } from "../world/controls/mapControls";
import type { FreeBox } from "../world/controls/freeMiddle";
import { readVoiceRosterActivity } from "./media/voiceRosterActivity";
import { useOfficeSocial } from "./social/useOfficeSocial";
import { turnOffOthers, type MediaSource } from "./media/turnOffOthers";
import { useOnAir } from "./social/useOnAir";
import { OfficeSocialOverlay, OfficeSpeech } from "./social/OfficeSocialOverlay";
import { CalmDialog } from "./workspace/CalmDialog";
import { ProfileDialog } from "./workspace/ProfileDialog";
import { isWorkspaceInputBlocked } from "./workspace/workspaceInput";
import { isTyping, zoneMapKeyAction } from "./workspace/zoneMapKeys";
import { clearLastOfficePositions, readLastOfficePosition, saveLastOfficePosition } from "./lastOfficePosition";
import { useAutoDismiss } from "./workspace/useAutoDismiss";
import { useJourneys } from "./journeys/useJourneys";
import { useAvailabilityStatus } from "./workspace/useAvailabilityStatus";
import { useOfficeDesks } from "./workspace/useOfficeDesks";
import { useOfficeShareLinks } from "./workspace/useOfficeShareLinks";
import { entryLinkOf } from "./workspace/officeEntryLink";
import { savedLookText } from "./workspace/savedLook";
import { SignInMethods } from "./auth/SignInMethods";
import { parseSettingsReturn, type SettingsReturn } from "./auth/settingsReturn";
import { FORGOT_ROUTE, isKnownAppRoute, resetTokenOf } from "./workspace/defaultAppRoute";
import { useSignOutConfirmation } from "./workspace/useSignOutConfirmation";
import { CreateOfficeDialog } from "./workspace/CreateOfficeDialog";
import { areOfficeTeamNamesValid, normalizeOfficeTeamNames, resizeOfficeTeamNames } from "./workspace/teamNames";
import { DeskManagerDialog } from "./workspace/DeskManagerDialog";
import { useDeskAssignmentNotice } from "./workspace/useDeskAssignmentNotice";
import { isChordKey, isKeyChord } from "../world/keyChord";
import { changeNames } from "./editing/mapMerge";
import { EDITOR_WORDS } from "./editing/editorWords";
import { LeaveQuestionDialog, StoredWorkOffer } from "./editing/EditorQuestions";
import { furnitureNames, useOfficeEditors } from "./editing/useOfficeEditors";
import { EMPTY_HAND, planSet, type InHand } from "./editing/placeSet";
import { MapEditing, type MapTool } from "./editing/MapEditing";
import { planOf } from "./editing/newRoom";
import type { RoomPlan } from "./editing/roomDraft";
import { desksPerTeam, newOfficeMap, keptTeamCount, NEW_OFFICE_PEOPLE_COUNT, teamsNeeded, type NewOfficeMapKind } from "./workspace/newOfficeMap";
import { snapPropCenterToGrid } from "@gammyverse/shared";
import { checkOfficeCreationAvailability, createOfficeWithLayout } from "./workspace/officeCreation";
import { availabilityPolicy, USER_STATUSES, type UserStatus } from "@gammyverse/shared";
import "./social/social.css";
import { Client, type Room } from "@colyseus/sdk";
import { type ServerMapState, MAP_REVISION_EVENT, OFFICE_ROLE_EVENT, SERVER_VERSION_EVENT, isOfficeRoleChange, INPUT_HEARTBEAT_INTERVAL_MS, InputSendGate, type MovementInput, CAMPUS_WORLD, DEFAULT_CAMERA_YAW, DEFAULT_CHARACTER_ID, KENNEY_BLASTER_IDS, KENNEY_CHARACTER_IDS, KENNEY_PET_IDS, OfficeState, isValidJumpEvent, readRoomLayout, roomPropPlacementSupport, ROOM_PROP_CATALOG, type KenneyBlasterId, type KenneyCharacterId, type KenneyPetId, type KenneyVehicleId, type OfficeState as OfficeStateType, type PlayerState, type RoomLayout, type RoomLayoutProp, spawnProblem, JOURNEY_STATUS_EVENT, MOVED_ASIDE_EVENT, SEAT_OFFER_EVENT, isMovedAside } from "@gammyverse/shared";
import { OfficeMapLoader, loadOfficeMap } from "./officeMapLoader";
import { applyDeskOwners, createLeadingTrailingScheduler, OFFICE_MAP_APPLY_WINDOW_MS, readOfficeMapMessage, resolvePropsPatch, sameRoomLayout, afterFurnitureSave, afterMapSave } from "./officeMapUpdates";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { createVoiceRoom } from "./media/voiceRoomSdk";
import { useRemoteAudio } from "./media/useRemoteAudio";
import { useVoiceAudience } from "./media/useVoiceAudience";
import { useVoiceHold } from "./media/voiceHold";
import { distanceToPlayer } from "./media/playerDistance";
import { applyCameraBackgroundMode, readCameraBackgroundMode, saveCameraBackgroundMode, type CameraBackgroundMode } from "./media/cameraBackground";
import { persistMediaDevicePreferences, readMediaDevicePreferences } from "./media/mediaDevicePreferences";
import type { VoiceRoomSession } from "./media/voiceRoomSession";
import type { VoiceSessionState } from "./media/voiceRoomTypes";
import { fetchVoiceToken } from "./media/voiceToken";
import { applyAudioInputPreference, readAudioDevicePreferences, saveAudioInputDevice, saveAudioOutputDevice, type AudioDevicePreferences } from "./media/audioDevicePreferences";
import { readVoiceParticipantAudioLevels, saveVoiceParticipantAudioLevels } from "./media/voiceParticipantPreferences";
import type { VoiceTarget } from "./media/voiceTarget";
import { useOfficeConversations } from "./conversations/useOfficeConversations";
import { conversationAccessZones } from "./conversations/conversationAccessState";
import { WalkPad } from "./office/WalkPad";
import { TalksDialog } from "./conversations/TalksDialog";
import { useOfficeVoiceIntent } from "./media/useOfficeVoiceIntent";
import { onlineUsernames } from "./media/onlineUsernames";
import type { LocalAudioTrack, LocalVideoTrack, Room as LiveKitRoomInstance } from "livekit-client";
import { boxModelThumbnailUrl } from "../world/map2d/boxModelThumbnail";
import { getRealtimeEndpoint } from "../realtimeEndpoint";
import { AuthCard, type AuthSubmission } from "./auth/AuthCard";
import { ManageOfficeDialog } from "./lobby/ManageOfficeDialog";
import { SessionEndedPrompt } from "./auth/SessionEndedPrompt";
import { GoogleSignupPage } from "./auth/GoogleSignupPage";
import { browserSessionStorage, clearEntryRoute, peekEntryRoute, takeEntryRoute } from "./auth/entryRouteStash";
import { capturePendingToken } from "./auth/pendingSignupToken";
import { GOOGLE_SIGNUP_ROUTE } from "./auth/googleSignupRoute";
import type { Map2dLocateRequest } from "../world/map2d/map2dInput";
import { WorldCanvas } from "../world/WorldCanvas";
import { clientRuntimeMetrics } from "../world/clientRuntimeMetrics";
import { recentLockedRotation, type LockedTurnState } from "../world/camera/lockedMovement";
import { resolveHeldMovement } from "../world/camera/heldMovement";
import type { WalkPace } from "../world/firstPerson/walkPace";
import { FullScreenLoading } from "./FullScreenLoading";
import { ACCOUNT_WORDS, readAccount, submitAccount } from "./entry/account";
import { noticeAtSignIn, rememberSignedIn } from "./entry/signedInBefore";
import { loadArrival, notInvitedNotice, readOfficeList, wayBack } from "./entry/arrival";
import { noticeAfterLoss, noticeForAddress, type EntryNotice } from "./entry/entryNotice";
import { CoveredPage } from "./entry/CoveredPage";
import { EntryPage, EntryTop } from "./entry/EntryPage";
import { WayIn } from "./entry/WayIn";
import { EntryNoticeBox } from "./entry/EntryNoticeBox";
import { EntryWait } from "./entry/EntryWait";
import { ForgotPasswordPage } from "./entry/ForgotPasswordPage";
import { InvitationGate } from "./entry/InvitationGate";
import { OfficeEntryWait } from "./entry/OfficeEntryWait";
import { PasswordDialog } from "./entry/PasswordDialog";
import { PasswordResetPage } from "./entry/PasswordResetPage";
import { usePatientLoad } from "./entry/usePatientLoad";
import { plainText, requestJson } from "./entry/plainRequest";
import { usePwaInstall } from "./pwa/usePwaInstall";
import { LobbyDirectory } from "./lobby/LobbyDirectory";
import { MaintainerSystemPanel } from "./MaintainerSystemPanel";
import { MaintainerWorkspaceNav, type MaintainerWorkspaceSection } from "./MaintainerWorkspaceNav";
import { createMeetingRoomUrl, getMeetingRouteOfficeId, getMeetingRouteZoneId, shouldPreserveMeetingRoute } from "./meetings/meetingRoute";
import { MeetingNotesDialog } from "./meetings/MeetingNotesDialog";
import { browserPrejoinStorage, readPrejoinSkipPreference, writePrejoinSkipPreference } from "./meetings/prejoinPreference";
import { clearOfficeForReload, officeReloadStorage, rememberOfficeForReload, shouldResumeOfficeAfterReload } from "./connection/officeReloadEntry";
import { useMeetingRecording } from "./meetings/useMeetingRecording";
import type { VoiceCircle } from "./meetings/recordedSound";
import { CHARACTER_MODEL_MAX_BYTES, CHARACTER_MODEL_SIZE_ERROR, countMeetingRoomSeats } from "@gammyverse/shared";
import { playSocialNotificationSound, unlockSocialNotificationAudio } from "../audio/notificationSounds";
import { unlockMovementAudio } from "../audio/movementSounds";
import { onNoiseFilterLost, setNoiseReduction, type NoiseReductionResult } from "../audio/noiseReduction";
import { DROP_EVENT_LABEL, LEAVE_EVENT_LABEL, CONSENTED_CLOSE_CODE, installOfficeReconnection } from "./connection/officeReconnection";
import { endOfClose, endOfFailedJoin, joinInTime, messageOfClose, messageOfFailedJoin, triesAgain, type ConnectionEnd, type ConnectionProblem } from "./connection/officeRejoin";
import { useOfficeRejoin } from "./connection/useOfficeRejoin";
import { freshHttpLines } from "./connection/freshHttpLines";
import { type ConnectionAction, type ConnectionStatus } from "./connection/connectionBannerView";
import "./connection/connection.css";
import "./entry/entry.css";
import { appUpdate } from "./pwa/appUpdate";

type CharacterSelectionId = FigureId;
type PlayerSnapshot = { x: number; z: number; rotation: number; username: string; displayName: string; isMaintainer: boolean; characterId: CharacterSelectionId; petId: KenneyPetId | ""; weaponId: KenneyBlasterId | ""; vehicleId: KenneyVehicleId | ""; vehicleMode: "" | "manual" | "auto"; vehiclePropId: string; vehiclePropX: number; vehiclePropZ: number; vehiclePropRotation: number; sittingPropId: string; dancing: boolean; status: UserStatus; customStatusText: string; customStatusEmoji: string; customStatusExpiresAtMs: number; presence: "online" | "away"; nearby: boolean; hasDetailedPosition: boolean; handRaised: boolean; microphoneEnabled: boolean; cameraEnabled: boolean; screenShareEnabled: boolean };

type FollowAlert = { followerSessionId: string; followerName: string };
type BlasterVector = { x: number; y: number; z: number };
type BlasterShotEvent = { shooterSessionId: string; weaponId?: string; start: BlasterVector; end: BlasterVector };
type AuthUser = { username: string; nickname: string | null; role: "maintainer" | "user"; characterId: CharacterSelectionId | null };
type Office = { id: string; name: string; ownerUsername: string; role: "owner" | "admin" | "user" | "maintainer" };
type OfficeInvite = { id: string; officeId: string; officeName: string; inviter: string; role: "admin" | "user"; expiresAt: string };

const movementKeys = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"];
const FIRST_LOOK: MapLook = { view: "2d", behindMe: true, has3d: true };
/** Voice messages say what happened to the person's own microphone or camera, so they stay longer than other alerts. */
const VOICE_NOTICE_DISMISS_MS = 8_000;
const RESET_LINK_NOT_MADE_LABEL = "Could not make the link. Try again.";
const NO_PROPS: RoomLayoutProp[] = [];

const endpoint = getRealtimeEndpoint();
const getOfficeRouteId = (path = window.location.pathname) => path.match(/^\/office\/([0-9a-f-]{36})\/?$/i)?.[1] ?? null;

export function OfficeApp() {
  const say = useWords();
  const pwaInstall = usePwaInstall();
  // Why the person is not where the address or the click should have led. Read before the address is replaced.
  const [entryNotice, setEntryNotice] = useState<EntryNotice | null>(() => noticeForAddress(window.location.pathname));
  const [routePath, setRoutePath] = useState(() => {
    const path = window.location.pathname;
    // Strip the Google sign-up token from the address bar before anything else can read or log it.
    if (path.replace(/\/+$/, "") === GOOGLE_SIGNUP_ROUTE) capturePendingToken(window.location, window.history);
    // Coming back from Google to the landing page: resume the invite or share link the visitor started from.
    if (path === "/") {
      const resumed = peekEntryRoute(browserSessionStorage());
      if (resumed) { window.history.replaceState(window.history.state, "", `${resumed}${window.location.search}`); return resumed; }
    }
    if (isKnownAppRoute(path)) return path;
    window.history.replaceState(window.history.state, "", "/");
    return "/";
  });
  const [meetingEntry, setMeetingEntry] = useState(() => Boolean(getMeetingRouteOfficeId(window.location.pathname)));
  const [meetingTargetZoneId, setMeetingTargetZoneId] = useState(() => getMeetingRouteZoneId(window.location.search));
  const [meetingNotesOpen, setMeetingNotesOpen] = useState(false);
  useEffect(() => { if (routePath !== GOOGLE_SIGNUP_ROUTE) clearEntryRoute(browserSessionStorage()); }, []);
  const routePathRef = useRef(routePath);
  routePathRef.current = routePath;
  const normalizedRoutePath = routePath.replace(/\/+$/, "") || "/";
  const diagnosticsPage = normalizedRoutePath === "/maintainer/diagnostics";
  const maintainerPortal = normalizedRoutePath === "/maintainer" || normalizedRoutePath.startsWith("/maintainer/");
  const maintainerSection: MaintainerWorkspaceSection = normalizedRoutePath === "/maintainer/offices" ? "offices"
    : normalizedRoutePath === "/maintainer/platform" ? "platform"
      : diagnosticsPage ? "diagnostics" : "overview";
  const maintainerPage = maintainerPortal && !diagnosticsPage;
  const entryLink = entryLinkOf(routePath), inviteLinkToken = entryLink?.kind === "join" ? entryLink.token : null;
  const resetLinkToken = resetTokenOf(routePath);
  const meetingLinkOfficeId = getMeetingRouteOfficeId(routePath);
  const client = useMemo(() => new Client(endpoint), []);
  const roomRef = useRef<Room<OfficeStateType> | null>(null);
  const voiceHold = useVoiceHold();
  const [voiceRealtimeSessionKey, setVoiceRealtimeSessionKey] = useState<string | null>(null);
  const voiceTeardownRef = useRef<Promise<void>>(Promise.resolve());
  const voiceMutedIntentRef = useRef(true);
  const voiceSessionRef = useRef<VoiceRoomSession<LiveKitRoomInstance> | null>(null);
  const voiceTargetRef = useRef<VoiceTarget | null>(null);
  const [voiceReconnecting, setVoiceReconnecting] = useState(false);
  const [voiceLine, setVoiceLine] = useState<Pick<VoiceSessionState, "busy" | "problem">>({ busy: false, problem: null });
  const [voiceMediaNotice, setVoiceMediaNotice] = useState<string | null>(null);
  const liveKitRoomRef = useRef<LiveKitRoomInstance | null>(null);
  const privateLiveKitRoomRef = useRef<LiveKitRoomInstance | null>(null);
  const proximityLiveKitRoomRef = useRef<LiveKitRoomInstance | null>(null);
  const participantAudioLevelsRef = useRef(readVoiceParticipantAudioLevels());
  const speakingUsernamesRef = useRef(new Set<string>());
  const speakingRosterUsernamesRef = useRef<ReadonlySet<string>>(new Set());
  const speakingByVoiceRoomRef = useRef(new Map<LiveKitRoomInstance, Set<string>>());
  const audioOutputRef = useRef<HTMLDivElement>(null);
  const [headphonesOff, setHeadphonesOff] = useState(false);
  const inboundAudioMutedRef = useRef(false);
  const appPausedRef = useRef(false);
  /** What is open in the frame of the office. */
  const ui = useFrameUi();
  const wholeMapRef = useRef(false);
  wholeMapRef.current = ui.whole;
  const onAir = useOnAir();
  const playersRef = useRef<Map<string, PlayerSnapshot>>(new Map());
  const blasterEventsRef = useRef<BlasterShotEvent[]>([]);
  const jumpStartedAtRef = useRef(new Map<string, number>());
  const localSessionIdRef = useRef<string | null>(null);
  const lastPositionSavedAtRef = useRef(0);
  const positionStorageEpochRef = useRef(0);
  const cameraYawRef = useRef(DEFAULT_CAMERA_YAW);
  const cameraBehindCharacterRef = useRef(true);
  const lockedMovementRef = useRef<LockedTurnState | null>(null);
  const walkPaceRef = useRef<WalkPace | null>(null);
  /** Forgets held keys and every soft stop: from here on nothing of the old walk is sent any more. */
  const stopHeldMovement = () => { heldKeysRef.current.clear(); lockedMovementRef.current = null; walkPaceRef.current = null; };
  // The heading the player is steering toward. The locked camera follows it directly instead of waiting for the server to echo the rotation.
  const headingIntentRef = useRef<number | null>(null);
  const sendHeldMovementRef = useRef<() => void>(() => {});
  const firstPersonViewRef = useRef(false);
  const [eyeLevel, setEyeLevel] = useState(false);
  const map2dViewRef = useRef(false);
  const mapControlsRef = useRef<MapControls>(NO_MAP_CONTROLS);
  const freeBoxRef = useRef<FreeBox | null>(null);
  const [mapLook, setMapLook] = useState(FIRST_LOOK);
  const journeys = useJourneys({ room: () => roomRef.current, letGoOfKeys: stopHeldMovement });
  const locateRequestRef = useRef<Map2dLocateRequest | null>(null);
  const peopleSignatureRef = useRef("");
  const nearbySessionIdsRef = useRef(new Set<string>());
  const proximityGroupIdRef = useRef<string | null>(null);
  const meetingZoneActiveRef = useRef(false);
  const privateZoneIdRef = useRef<string | null>(null);
  const reconnectingRef = useRef(false);
  const heldKeysRef = useRef(new Set<string>());
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [featureDisabledDialog, setFeatureDisabledDialog] = useState<"mapEditing" | "propEditing" | null>(null);
  const [offices, setOffices] = useState<Office[]>([]);
  const [officeListVerified, setOfficeListVerified] = useState(false);
  const [invites, setInvites] = useState<OfficeInvite[]>([]);
  const [activeOffice, setActiveOffice] = useState<Office | null>(null);
  const [pendingOfficeEntry, setPendingOfficeEntry] = useState<{ office: Office; syncUrl: boolean } | null>(null);
  const [skipOfficePrejoin, setSkipOfficePrejoin] = useState(false);
  const activeOfficeRef = useRef(activeOffice);
  activeOfficeRef.current = activeOffice;
  useEffect(() => {
    setSkipOfficePrejoin(readPrejoinSkipPreference(browserPrejoinStorage(), authUser?.username));
  }, [authUser?.username]);
  const connectionUsername = authUser?.username;
  const connectionOfficeId = activeOffice?.id;
  const hasCharacter = Boolean(authUser?.characterId);
  /** The office this person has really been in since it was opened. Until then nothing in it works. */
  const [enteredOfficeId, setEnteredOfficeId] = useState<string | null>(null);
  const inputSendGateRef = useRef(new InputSendGate());
  const sendMovementInput = (input: MovementInput) => {
    const room = roomRef.current;
    if (!room?.connection.isOpen || reconnectingRef.current) return;
    const next = inputSendGateRef.current.take(input, performance.now());
    if (next) room.send("input", next);
  };
  const [blasterHitNotice, setBlasterHitNotice] = useState<number | null>(null);
  const blasterHitSequenceRef = useRef(0);
  const [officeName, setOfficeName] = useState("");
  const [createOfficeDialogOpen, setCreateOfficeDialogOpen] = useState(false);
  const officeCreationAvailability = useOfficeCreationAvailability(endpoint, authUser?.username ?? null, !activeOffice);
  const [newOfficeMapKind, setNewOfficeMapKind] = useState<NewOfficeMapKind>("village");
  const [deskManagerOpen, setDeskManagerOpen] = useState(false);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [lobbyBusy, setLobbyBusy] = useState(false);
  const [initialLobbyLoading, setInitialLobbyLoading] = useState(false);
  const [managingOffice, setManagingOffice] = useState<Office | null>(null);
  const [selectedMapBuildingAsset, setSelectedMapBuildingAsset] = useState<RoomLayoutProp["asset"] | null>(null);
  const [mapEditLockRequestPending, setMapEditLockRequestPending] = useState(false);
  const [serverMapLayout, setServerMapLayout] = useState<RoomLayout | null>(null);
  const [mapServerVersion, setMapServerVersion] = useState(1);
  // The newest state of map and desk owners this browser knows; an older answer that arrives late is dropped.
  const mapServerVersionRef = useRef(mapServerVersion);
  const recordMapServerVersion = useCallback((version: number) => {
    mapServerVersionRef.current = version;
    setMapServerVersion(version);
  }, []);
  const [mapPropsConfigVersion, setMapPropsConfigVersion] = useState(1);
  const officeMapSchedulerRef = useRef<{ cancel(): void } | null>(null);
  // The newest raw map the server sent this connection; props patches apply on top of it.
  const lastServerMapRef = useRef<ServerMapState | null>(null);
  const [modifyPropsVersion, setModifyPropsVersion] = useState(1);
  const [modifyPropsBusy, setModifyPropsBusy] = useState(false);
  const [modifyPropsError, setModifyPropsError] = useState<string | null>(null);
  const [selectedModifyPropId, setSelectedModifyPropId] = useState<string | null>(null);
  const [inHand, setInHand] = useState(EMPTY_HAND);
  const { asset: selectedModifyPropAsset, set: placingSet } = inHand;
  const mapEditorLock = useMemo(() => new MapEditorLock(), []);
  const editors = useOfficeEditors({
    endpoint, officeId: activeOffice?.id ?? null, username: authUser?.username ?? null,
    onMapSaved: (saved, base, versions) => {
      setServerMapLayout((shown) => afterMapSave(shown, base, saved));
      if (versions.desksVersion !== null) recordMapServerVersion(Math.max(versions.desksVersion, mapServerVersionRef.current));
      if (versions.furnitureVersion !== null) setMapPropsConfigVersion(versions.furnitureVersion);
    },
    onFurnitureSaved: (saved, base, version) => { setServerMapLayout((shown) => afterFurnitureSave(shown, base, saved)); if (version !== null) setModifyPropsVersion(version); },
    onLayoutChanged: (hadWork, refresh, preservePending) => { if (!preservePending) mapEditorLock.releasePending(); if (refresh) reloadVisibleMap(); if (hadWork) ui.tell(["editor.layoutChanged"], { problem: true }); },
    onMapClosed: () => leaveMapEditor(),
    onFurnitureClosed: () => { setInHand(EMPTY_HAND); setSelectedModifyPropId(null); setModifyPropsError(null); },
    onSwitchedOff: (feature) => { setFeatureDisabledDialog(feature); editors.closeKeeping(); },
  });
  const { map: mapEditor, furniture: furnitureEditor, guard: leaveGuard } = editors;
  const mapEditMode = mapEditor.isOpen, modifyPropsOpen = furnitureEditor.isOpen;
  // While somebody builds, the screen shows the draft; everybody else sees the map of the server.
  const officeMapLayout = mapEditor.value ?? serverMapLayout;
  const officeMapLayoutRef = useRef(officeMapLayout);
  officeMapLayoutRef.current = officeMapLayout;
  const modifyPropsDraft = furnitureEditor.value ?? NO_PROPS;
  const mapDimensions = officeMapLayout?.dimensions ?? { width: CAMPUS_WORLD.width, depth: CAMPUS_WORLD.depth };
  const [generatorTotalPeople, setGeneratorTotalPeople] = useState(NEW_OFFICE_PEOPLE_COUNT);
  /** Null: as many teams as the people need. */
  const [chosenTeamCount, setChosenTeamCount] = useState<number | null>(null);
  const [writtenTeamNames, setWrittenTeamNames] = useState<string[]>([]);
  const generatorTeamCount = chosenTeamCount ?? teamsNeeded(generatorTotalPeople), generatorTeamNames = resizeOfficeTeamNames(writtenTeamNames, generatorTeamCount);
  const createOfficePeoplePerTeam = desksPerTeam(generatorTotalPeople, generatorTeamCount), createOfficeInputsValid = !Number.isNaN(createOfficePeoplePerTeam);
  const createOfficeTeamNamesValid = areOfficeTeamNamesValid(generatorTeamNames, generatorTeamCount);
  const [mapTool, setMapTool] = useState<MapTool | null>(null), [newRoom, setNewRoom] = useState<RoomPlan | null>(null);
  const [ghostSessionIds, setGhostSessionIds] = useState<Set<string>>(() => new Set());
  const [selectedMapZoneId, setSelectedMapZoneId] = useState<string | null>(null);
  const [meetingZoneActive, setMeetingZoneActive] = useState(false);
  const [meetingZoneId, setMeetingZoneId] = useState<string | null>(null);
  const [activeCameraRoomKey, setActiveCameraRoomKey] = useState("lobby");
  const [privateZoneId, setPrivateZoneId] = useState<string | null>(null);
  const [selectedDeskZoneId, setSelectedDeskZoneId] = useState<string | null>(null);
  const [voiceConnected, setVoiceConnected] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(true);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [proximityVoiceConnected, setProximityVoiceConnected] = useState(false);
  const [privateVoiceConnected, setPrivateVoiceConnected] = useState(false);
  const remoteMediaViewer = useRemoteMediaViewer();
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [localPreviewTiles, setLocalPreviewTiles] = useState<readonly LocalPreviewTile[]>([]);
  const [participantAudioLevels, setParticipantAudioLevels] = useState<Map<string, number>>(readVoiceParticipantAudioLevels);
  const [conversationsOpen, setConversationsOpen] = useState(false);
  const [resetUrls, setResetUrls] = useState<Record<string, string>>({});
  const [accountOpen, setAccountOpen] = useState(false), [guideOpen, setGuideOpen] = useState(false);
  const [characterDialogOpen, setCharacterDialogOpen] = useState(false);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [activePetId, setActivePetId] = useState<KenneyPetId | "">("");
  const localPetIdRef = useRef<KenneyPetId | "">("");
  const [characterDialogInitialPetId, setCharacterDialogInitialPetId] = useState<KenneyPetId | "">("");
  const [following, setFollowing] = useState<{ sessionId: string; name: string } | null>(null);
  const [followAlerts, setFollowAlerts] = useState<FollowAlert[]>([]);
  const [settingsPart, setSettingsPart] = useState<SettingsPart | null>(null);
  const [settingsReturn, setSettingsReturn] = useState<SettingsReturn | null>(null);
  const [googleHasPassword, setGoogleHasPassword] = useState<boolean | null>(null);
  const handleGoogleStatus = useCallback((status: { hasPassword: boolean } | null) => setGoogleHasPassword(status ? status.hasPassword : null), []);
  useEffect(() => { if (!settingsPart) setSettingsReturn(null); }, [settingsPart]);
  useEffect(() => {
    // Back from the Google link flow: open Security settings once, then clean the URL.
    if (!authUser) return;
    const landed = parseSettingsReturn(window.location.pathname, window.location.search);
    if (!landed) return;
    window.history.replaceState(window.history.state, "", landed.cleanUrl);
    setRoutePath(window.location.pathname);
    setSettingsReturn(landed);
    setSettingsPart("account");
  }, [authUser]);
  const [idleAnimationsEnabled, setIdleAnimationsEnabled] = useState(() => {
    try { return window.localStorage.getItem("gammyverse.idleAnimationsEnabled") !== "false"; }
    catch { return true; }
  });
  const updateIdleAnimationsEnabled = (enabled: boolean) => {
    setIdleAnimationsEnabled(enabled);
    try { window.localStorage.setItem("gammyverse.idleAnimationsEnabled", String(enabled)); }
    catch { /* Keep the preference for this session when storage is unavailable. */ }
  };
  const [powerSaverEnabled, setPowerSaverEnabled] = useState(() => {
    try { return window.localStorage.getItem("gammyverse.powerSaverEnabled") === "true"; }
    catch { return false; }
  });
  const updatePowerSaverEnabled = (enabled: boolean) => {
    setPowerSaverEnabled(enabled);
    try { window.localStorage.setItem("gammyverse.powerSaverEnabled", String(enabled)); }
    catch { /* Keep the preference for this session when storage is unavailable. */ }
  };
  const [noiseReductionEnabled, setNoiseReductionEnabled] = useState(() => {
    try { return window.localStorage.getItem("gammyverse.noiseReductionEnabled") !== "false"; }
    catch { return true; }
  });
  const noiseReductionEnabledRef = useRef(noiseReductionEnabled);
  const [noiseReductionStatus, setNoiseReductionStatus] = useState<"unknown" | "checking" | "enabled" | "fallback" | "disabled">("unknown"), noiseFallback = noiseReductionStatus === "fallback";
  const [audioDevicePreferences, setAudioDevicePreferences] = useState<AudioDevicePreferences>(() => readAudioDevicePreferences());
  const audioDevicePreferencesRef = useRef(audioDevicePreferences);
  audioDevicePreferencesRef.current = audioDevicePreferences;
  const [cameraDeviceId, setCameraDeviceId] = useState(() => readMediaDevicePreferences().videoinput);
  const [cameraBackgroundMode, setCameraBackgroundMode] = useState<CameraBackgroundMode>(() => readCameraBackgroundMode());
  const cameraBackgroundModeRef = useRef(cameraBackgroundMode);
  cameraBackgroundModeRef.current = cameraBackgroundMode;
  const updateNoiseReductionPreference = (enabled: boolean) => {
    noiseReductionEnabledRef.current = enabled;
    setNoiseReductionEnabled(enabled);
    try { window.localStorage.setItem("gammyverse.noiseReductionEnabled", String(enabled)); }
    catch { /* Keep the preference for this session when storage is unavailable. */ }
    void applyNoiseReductionToActiveTracks(enabled);
  };
  const [characterDraft, setCharacterDraft] = useState<CharacterSelectionId | null>(null);
  const [characterBusy, setCharacterBusy] = useState(false);
  const [characterError, setCharacterError] = useState<string | null>(null);
  const [personalAvatarModels, setPersonalAvatarModels] = useState<PersonalAvatarModel[]>([]);
  const [personalModelsBusy, setPersonalModelsBusy] = useState(false);
  const [personalModelsError, setPersonalModelsError] = useState<string | null>(null);
  const [avatarUploadBusy, setAvatarUploadBusy] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  /** Carried from one entry page to the next, so that nobody types it twice. */
  const [signInName, setSignInName] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register">(() => entryLinkOf(window.location.pathname)?.kind === "join" ? "register" : "login");
  const [authBusy, setAuthBusy] = useState(false);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const meetingRecording = useMeetingRecording({ room: status === "connected" || voiceHold.active ? roomRef.current : null, online: status === "connected", zoneId: meetingZoneId, active: meetingZoneActive, connected: voiceConnected, officeName: activeOffice?.name ?? "GAMVerse", voiceCircle: () => liveKitRoomRef.current as VoiceCircle });
  const [connectionProblem, setConnectionProblem] = useState<ConnectionProblem | null>(null);
  const [people, setPeople] = useState<Array<[string, PlayerSnapshot]>>([]);
  const [userStatus, setUserStatus] = useState<UserStatus>("available");
  const waves = useWaves(activeOffice?.id ?? "", authUser?.username ?? "");
  const wavesRef = useRef(waves);
  wavesRef.current = waves;
  const userStatusRef = useRef<UserStatus>("available");
  userStatusRef.current = userStatus;
  const availability = useAvailabilityStatus(status === "connected" ? roomRef.current : null);
  const officeDesks = useOfficeDesks({ endpoint, officeId: activeOffice?.id ?? null, username: authUser?.username ?? null, sessionKey: status === "connected" ? roomRef.current?.sessionId ?? null : null, configVersion: mapServerVersion });
  const deskAssignmentNotice = useDeskAssignmentNotice({ room: status === "connected" ? roomRef.current : null,
    officeId: activeOffice?.id ?? null, sessionKey: status === "connected" ? roomRef.current?.sessionId ?? null : null,
    username: authUser?.username ?? null, desks: officeDesks.desks, configVersion: officeDesks.configVersion, onRefresh: officeDesks.refresh });
  useEffect(() => { setDeskManagerOpen(false); }, [activeOffice?.id]);
  const deskClaimBusy = officeDesks.pendingDeskId !== null || officeDesks.loading;
  const deskClaimingZoneId = officeDesks.desks.find((desk) => desk.id === officeDesks.pendingDeskId)?.zoneId ?? null;
  const deskClaimError = officeDesks.error;
  const refreshDesksRef = useRef(officeDesks.refresh);
  refreshDesksRef.current = officeDesks.refresh;
  useEffect(() => { if (status !== "connected") journeys.reset(); }, [status, journeys.reset]);
  const accessZones = useMemo(() => conversationAccessZones(officeMapLayout), [officeMapLayout]);
  const meetingRoomCapacities = useMemo(() => officeMapLayout
    ? countMeetingRoomSeats(officeMapLayout.zones.filter(zone => zone.kind === "meeting"), officeMapLayout.props)
    : {}, [officeMapLayout]);
  const zonePrivacyTargetId = meetingZoneId ?? privateZoneId ?? selectedDeskZoneId;
  const officeConversations = useOfficeConversations({ room: status === "connected" ? roomRef.current : null,
    officeId: activeOffice?.id ?? null, sessionKey: voiceRealtimeSessionKey, status: userStatus,
    accessZoneId: zonePrivacyTargetId, accessZones });
  const { conversation, listening, publicConversations, meetOffers,
    conversationTarget, statusVoice } = officeConversations;
  const voiceOffByStatus = statusVoice === "off";
  const voiceAudience = useVoiceAudience(conversation, nearbySessionIdsRef, localSessionIdRef);
  const myScreen = useScreenShare({ snapshot: conversation, mode: listening.effectiveMode, voiceOff: voiceOffByStatus, me: authUser?.username ?? null }, activeOffice && authUser && status !== "disconnected" ? `${activeOffice.id} ${authUser.username}` : null, voiceAudience, setVoiceMediaNotice);
  voiceTargetRef.current = conversationTarget;
  const social = useOfficeSocial({ officeId: activeOffice?.id ?? null, room: status === "connected" ? roomRef.current as unknown as ChatTransport : null, playersRef, localSessionId: localSessionIdRef.current, layout: officeMapLayout, heldKeys: heldKeysRef.current, paused: mapEditMode || modifyPropsOpen });
  appPausedRef.current = Boolean(social.interaction) || conversationsOpen || deskManagerOpen;
  const clearVoiceMediaNotice = useCallback(() => setVoiceMediaNotice(null), []);
  const clearVoiceError = useCallback(() => setVoiceError(null), []);
  // What the loss of the line did is said until the line is back, and then as long as everything else.
  useAutoDismiss(status === "connected" && voiceMediaNotice && !deviceTrouble(voiceMediaNotice) ? voiceMediaNotice : null, clearVoiceMediaNotice, VOICE_NOTICE_DISMISS_MS);
  useAutoDismiss(voiceError && !deviceTrouble(voiceError) ? voiceError : null, clearVoiceError, VOICE_NOTICE_DISMISS_MS);
  const { care: microphoneCare, facts: microphoneFacts } = useMicrophoneCare(() => ui.tell(["sound.back"]));
  const [connectionAttempt, setConnectionAttempt] = useState(0);
  const rejoin = useOfficeRejoin(() => setConnectionAttempt(attempt => attempt + 1));
  const officeOpen = activeOffice !== null;
  useEffect(() => appUpdate.setInOffice(officeOpen), [officeOpen]);

  /** Silences other people and alert sounds. The status, the microphone and the conversation stay as they are. */
  const toggleHeadphones = () => {
    inboundAudioMutedRef.current = !headphonesOff;
    remoteAudio.output.setMuted(!headphonesOff);
    setHeadphonesOff(!headphonesOff);
  };

  useEffect(() => {
    const unlockAudio = () => {
      unlockSocialNotificationAudio();
      unlockMovementAudio();
      remoteAudio.output.unlock();
      window.removeEventListener("pointerdown", unlockAudio, true);
      window.removeEventListener("keydown", unlockAudio, true);
      window.removeEventListener("touchstart", unlockAudio, true);
    };
    window.addEventListener("pointerdown", unlockAudio, true);
    window.addEventListener("keydown", unlockAudio, true);
    window.addEventListener("touchstart", unlockAudio, { capture: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlockAudio, true);
      window.removeEventListener("keydown", unlockAudio, true);
      window.removeEventListener("touchstart", unlockAudio, true);
    };
  }, []);

  useEffect(() => {
    setCharacterDraft(authUser?.characterId ?? null);
  }, [authUser?.username, authUser?.characterId]);

  useEffect(() => {
    if (!authUser) return;
    let active = true;
    setPersonalModelsBusy(true);
    void fetch(`${endpoint}/auth/models`, { credentials: "include" })
      .then(async (response) => {
        const result = await response.json() as { models?: PersonalAvatarModel[]; error?: string };
        if (!response.ok) throw new Error(result.error ? serverText(result.error) : sayNow("figure.notLoaded"));
        if (active) setPersonalAvatarModels(result.models ?? []);
      })
      .catch((cause) => { if (active) setPersonalModelsError(plainText(cause, sayNow("figure.notLoaded"))); })
      .finally(() => { if (active) setPersonalModelsBusy(false); });
    return () => { active = false; };
  }, [authUser?.username]);

  const accountLoad = usePatientLoad(authReady || resetLinkToken ? null : "account", (signal) => readAccount<AuthUser>(endpoint, { signal }), (answer) => {
    if (answer.user) { rememberSignedIn(true); setInitialLobbyLoading(true); setAuthUser(answer.user); }
    else setEntryNotice((shown) => noticeAtSignIn(shown, answer.paused));
    setAuthReady(true);
  }, ACCOUNT_WORDS.notLoaded);

  /** Replaces the address without a trace in the history, because it led nowhere. */
  const leaveAddress = (path = "/") => { window.history.replaceState(null, "", path); setRoutePath(path); };
  useEffect(() => {
    const back = authUser && wayBack(normalizedRoutePath, authUser.role);
    if (!back) return;
    if (back.notice) setEntryNotice(back.notice);
    leaveAddress();
  }, [authUser?.role, normalizedRoutePath]);

  const completeSignIn = (user: AuthUser) => {
    positionStorageEpochRef.current += 1;
    clearLastOfficePositions();
    rememberSignedIn(true);
    setEntryNotice(null);
    setInitialLobbyLoading(true);
    setAuthUser(user);
  };

  const submitAuth = async (submission: AuthSubmission) => {
    setAuthBusy(true);
    const outcome = await submitAccount<AuthUser>(endpoint, submission);
    setAuthBusy(false);
    if ("problem" in outcome) return outcome;
    completeSignIn(outcome.user);
    return null;
  };

  /** Says what was saved, if anything: the companion counts from the press on it. */
  const choosePet = (pet: KenneyPetId | "") => {
    localPetIdRef.current = pet; setActivePetId(pet);
    const place = `gammyverse.pet.${authUser?.username}`;
    if (pet) window.localStorage.setItem(place, pet); else window.localStorage.removeItem(place);
    roomRef.current?.send("pet", pet);
  };
  const closeCharacterDialog = (character = authUser?.characterId ?? null) => {
    setCharacterDialogOpen(false);
    if (savedLookText({ character: authUser?.characterId ?? null, companion: characterDialogInitialPetId }, { character, companion: localPetIdRef.current })) ui.tell(["look.saved"]);
  };
  const saveCharacter = async () => {
    const characterId = characterDraft;
    if (!authUser || !characterId) return;
    setCharacterBusy(true);
    setCharacterError(null);
    try {
      const result = await requestJson<{ characterId?: CharacterSelectionId }>(`${endpoint}/auth/character`, { method: "PATCH", body: { characterId }, failure: sayNow("figure.notSaved") });
      if (result.characterId !== characterId) throw new Error(sayNow("figure.notSaved"));
      setAuthUser((user) => user ? { ...user, characterId: result.characterId! } : user);
      roomRef.current?.send("character", characterId);
      if (characterDialogOpen) closeCharacterDialog(characterId);
    } catch (cause) {
      setCharacterError(plainText(cause, sayNow("figure.notSaved")));
    } finally {
      setCharacterBusy(false);
    }
  };

  const profileDialog = profileDialogOpen && authUser && <ProfileDialog endpoint={endpoint} username={authUser.username} nickname={authUser.nickname ?? null} onClose={() => setProfileDialogOpen(false)}
    onSaved={(nickname) => { setAuthUser((user) => user ? { ...user, nickname } : user); roomRef.current?.send("nickname"); }} />;

  const uploadPersonalAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setPersonalModelsError(null);
    if (!file.name.toLowerCase().endsWith(".glb")) {
      setPersonalModelsError(sayNow("figure.notGlb"));
      return;
    }
    if (file.size > CHARACTER_MODEL_MAX_BYTES) {
      setPersonalModelsError(serverText(CHARACTER_MODEL_SIZE_ERROR));
      return;
    }
    const header = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (header.length !== 4 || header[0] !== 0x67 || header[1] !== 0x6c || header[2] !== 0x54 || header[3] !== 0x46) {
      setPersonalModelsError(sayNow("figure.badFile"));
      return;
    }
    setAvatarUploadBusy(true);
    try {
      const response = await fetch(`${endpoint}/auth/models`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/octet-stream", "X-Model-Name": file.name },
        body: file,
      });
      const result = await response.json() as { model?: PersonalAvatarModel; error?: string };
      if (!response.ok || !result.model) throw new Error(result.error ? serverText(result.error) : sayNow("figure.notAdded"));
      setPersonalAvatarModels((models) => [...models, result.model!]);
      setCharacterDraft(result.model.id);
    } catch (cause) {
      setPersonalModelsError(plainText(cause, sayNow("figure.notAdded")));
    } finally {
      setAvatarUploadBusy(false);
    }
  };

  const removePersonalAvatar = async (model: PersonalAvatarModel) => {
    if (authUser?.characterId === model.id) {
      setPersonalModelsError(sayNow("figure.inUse"));
      return;
    }
    setPersonalModelsBusy(true);
    setPersonalModelsError(null);
    try {
      const response = await fetch(`${endpoint}/auth/models/${encodeURIComponent(model.id)}`, { method: "DELETE", credentials: "include" });
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(result.error ? serverText(result.error) : sayNow("figure.notRemoved"));
      }
      setPersonalAvatarModels((models) => models.filter((entry) => entry.id !== model.id));
      if (characterDraft === model.id) setCharacterDraft(authUser?.characterId ?? DEFAULT_CHARACTER_ID);
    } catch (cause) {
      setPersonalModelsError(plainText(cause, sayNow("figure.notRemoved")));
    } finally {
      setPersonalModelsBusy(false);
    }
  };

  const rebuildSpeakingUsernames = () => {
    const next = new Set<string>();
    for (const usernames of speakingByVoiceRoomRef.current.values()) {
      for (const username of usernames) next.add(username);
    }
    speakingUsernamesRef.current.clear();
    for (const username of next) speakingUsernamesRef.current.add(username);
    const current = speakingRosterUsernamesRef.current;
    if (current.size !== next.size || [...next].some((username) => !current.has(username))) {
      speakingRosterUsernamesRef.current = next;
      // Straight into the frame: only the faces are drawn again, not the office.
      ui.store.change({ talk: withSpeakers(ui.store.get().talk, next) });
    }
  };

  const updateVoiceRoomSpeakers = (room: LiveKitRoomInstance) => {
    const usernames = new Set(room.activeSpeakers.map(voiceParticipantUsername).filter(Boolean));
    if (usernames.size) speakingByVoiceRoomRef.current.set(room, usernames);
    else speakingByVoiceRoomRef.current.delete(room);
    rebuildSpeakingUsernames();
  };

  const reportVoiceActivity = (room: LiveKitRoomInstance | null) => {
    roomRef.current?.send("media-activity", room ? readVoiceRosterActivity(room.localParticipant) : { microphone: false, camera: false, screenShare: false });
  };

  const isCurrentVoiceRoom = (room: LiveKitRoomInstance) => [liveKitRoomRef.current, privateLiveKitRoomRef.current, proximityLiveKitRoomRef.current].includes(room);

  const reportNoiseReductionResult = (result: NoiseReductionResult) => {
      if (noiseReductionEnabledRef.current) {
        setNoiseReductionStatus(result.supported === false ? "fallback" : result.enabled ? "enabled" : "checking");
      }
      else setNoiseReductionStatus("disabled");
  };

  useEffect(() => onNoiseFilterLost(reportNoiseReductionResult), []);

  const configureNoiseReductionForTrack = async (room: LiveKitRoomInstance, track: LocalAudioTrack) => {
    const requestedEnabled = noiseReductionEnabledRef.current;
    if (requestedEnabled) setNoiseReductionStatus("checking");
    try {
      const result = await setNoiseReduction(track, requestedEnabled);
      if (!isCurrentVoiceRoom(room)) return;
      reportNoiseReductionResult(result);
    } catch (cause) {
      if (!isCurrentVoiceRoom(room)) return;
      console.warn("Could not apply microphone noise reduction; keeping browser audio processing enabled.", cause);
      setNoiseReductionStatus(noiseReductionEnabledRef.current ? "fallback" : "disabled");
    }
  };

  const applyNoiseReductionToActiveTracks = async (enabled: boolean) => {
    const rooms = [liveKitRoomRef.current, privateLiveKitRoomRef.current, proximityLiveKitRoomRef.current];
    const tracks = new Set<LocalAudioTrack>();
    for (const room of rooms) {
      if (!room) continue;
      for (const publication of room.localParticipant.audioTrackPublications.values()) {
        if (String(publication.source).toLowerCase() !== "microphone") continue;
        const track = publication.audioTrack;
        if (track) tracks.add(track);
      }
    }
    if (tracks.size === 0) {
      setNoiseReductionStatus(enabled ? "unknown" : "disabled");
      return;
    }
    if (enabled) setNoiseReductionStatus("checking");
    const results = await Promise.all([...tracks].map(async (track): Promise<NoiseReductionResult> => {
      try { return await setNoiseReduction(track, enabled); }
      catch (cause) {
        console.warn("Could not update microphone noise reduction.", cause);
        return { supported: false, enabled: false };
      }
    }));
    if (!noiseReductionEnabledRef.current) setNoiseReductionStatus("disabled");
    else if (results.some((result) => result.supported === false)) {
      setNoiseReductionStatus("fallback");
    }
    else if (results.some((result) => result.enabled)) setNoiseReductionStatus("enabled");
    else setNoiseReductionStatus("checking");
  };

  const switchMicrophoneDevice = async (deviceId: string) => {
    const previous = audioDevicePreferencesRef.current;
    const next = { ...previous, inputDeviceId: deviceId };
    audioDevicePreferencesRef.current = next;
    setAudioDevicePreferences(next);
    saveAudioInputDevice(deviceId);
    const rooms = [liveKitRoomRef.current, privateLiveKitRoomRef.current, proximityLiveKitRoomRef.current].filter((room): room is LiveKitRoomInstance => Boolean(room));
    try {
      await Promise.all(rooms.map((room) => room.switchActiveDevice("audioinput", deviceId || "default")));
    } catch (cause) {
      await Promise.allSettled(rooms.map((room) => room.switchActiveDevice("audioinput", previous.inputDeviceId || "default")));
      audioDevicePreferencesRef.current = previous;
      setAudioDevicePreferences(previous);
      saveAudioInputDevice(previous.inputDeviceId);
      throw cause;
    }
  };

  const switchSpeakerDevice = async (deviceId: string) => {
    const previous = audioDevicePreferencesRef.current;
    const next = { ...previous, outputDeviceId: deviceId };
    audioDevicePreferencesRef.current = next;
    setAudioDevicePreferences(next);
    saveAudioOutputDevice(deviceId);
    try { await remoteAudio.output.setSpeaker(deviceId); }
    catch (cause) {
      audioDevicePreferencesRef.current = previous;
      setAudioDevicePreferences(previous);
      saveAudioOutputDevice(previous.outputDeviceId);
      throw cause;
    }
  };

  const switchCameraDevice = async (deviceId: string) => {
    const previousPreferences = readMediaDevicePreferences();
    const nextDeviceId = deviceId || "default";
    const rooms = [liveKitRoomRef.current, privateLiveKitRoomRef.current, proximityLiveKitRoomRef.current]
      .filter((room): room is LiveKitRoomInstance => Boolean(room));
    try {
      await Promise.all(rooms.map((room) => room.switchActiveDevice("videoinput", nextDeviceId, nextDeviceId !== "default")));
      persistMediaDevicePreferences({ ...previousPreferences, videoinput: nextDeviceId });
      setCameraDeviceId(nextDeviceId);
    } catch (cause) {
      await Promise.allSettled(rooms.map((room) => room.switchActiveDevice("videoinput", previousPreferences.videoinput, previousPreferences.videoinput !== "default")));
      throw cause;
    }
  };

  const changeCameraBackgroundMode = async (mode: CameraBackgroundMode) => {
    const previousMode = cameraBackgroundModeRef.current;
    const { Track } = await import("livekit-client");
    const rooms = [liveKitRoomRef.current, privateLiveKitRoomRef.current, proximityLiveKitRoomRef.current]
      .filter((room): room is LiveKitRoomInstance => Boolean(room));
    const tracks = rooms.map((room) => room.localParticipant.getTrackPublication(Track.Source.Camera)?.track)
      .filter((track): track is LocalVideoTrack => Boolean(track && track.kind === Track.Kind.Video));
    try {
      await Promise.all(tracks.map((track) => applyCameraBackgroundMode(track, mode)));
      saveCameraBackgroundMode(mode);
      cameraBackgroundModeRef.current = mode;
      setCameraBackgroundMode(mode);
    } catch (cause) {
      await Promise.allSettled(tracks.map((track) => applyCameraBackgroundMode(track, previousMode)));
      throw cause;
    }
  };

  const syncLocalMediaControls = (room: LiveKitRoomInstance) => {
    const publications = [...room.localParticipant.videoTrackPublications.values()].filter((publication) => publication.track && !publication.isMuted);
    setCameraEnabled(publications.some((publication) => String(publication.source ?? publication.track?.source).toLowerCase().includes("camera")));
    const previews = publications.flatMap((publication): LocalPreviewTile[] => {
      const track = publication.track as LocalVideoTrack | undefined;
      return track && String(publication.source) === "camera" ? [{ source: "camera", track }] : [];
    }).filter((tile, index, all) => all.findIndex(other => other.track === tile.track) === index);
    setLocalPreviewTiles(current => current.length === previews.length && current.every((tile, index) => tile.track === previews[index]!.track) ? current : previews);
  };
  const remoteAudio = useRemoteAudio(audioOutputRef, {
    level: username => participantAudioLevelsRef.current.get(username.toLocaleLowerCase()) ?? 1,
    distance: username => distanceToPlayer(playersRef.current, localSessionIdRef.current, username),
    spotlightOff: availabilityPolicy(userStatus).suppressInterruptions,
  }, audioDevicePreferences.outputDeviceId);

  const setParticipantAudioLevel = (username: string, requestedLevel: number) => {
    const key = username.toLocaleLowerCase();
    const next = Math.max(0, Math.min(1.5, requestedLevel));
    participantAudioLevelsRef.current.set(key, next);
    setParticipantAudioLevels(new Map(participantAudioLevelsRef.current));
    saveVoiceParticipantAudioLevels(participantAudioLevelsRef.current);
    remoteAudio.output.refreshVolumes();
  };

  const moderateVoiceMedia = async (source: MediaSource, username: string | null) => {
    if (!activeOffice) return;
    const { text, problem } = await turnOffOthers(endpoint, activeOffice.id, source, username === null ? null : { username, name: personNameRef.current(username) });
    ui.tell(text, { problem });
  };

  const activateOffice = (office: Office, syncUrl = true) => {
    setPendingOfficeEntry(null);
    setEntryNotice(null);
    if (authUser) rememberOfficeForReload(officeReloadStorage(), authUser.username, office.id);
    if (activeOfficeRef.current?.id !== office.id) editors.closeKeeping();
    localStorage.setItem("gammyverse.activeOfficeId", office.id);
    if (syncUrl && window.location.pathname !== `/office/${office.id}`) {
      window.history.pushState({ officeId: office.id }, "", `/office/${office.id}`);
    }
    if (!shouldPreserveMeetingRoute(window.location.pathname, office.id)) {
      setMeetingEntry(false);
      setMeetingTargetZoneId(null);
    }
    setRoutePath(window.location.pathname);
    journeys.reset();
    setActiveOffice((current) => current?.id === office.id ? current : office);
  };

  const updateSkipOfficePrejoin = (skip: boolean) => {
    setSkipOfficePrejoin(skip);
    writePrejoinSkipPreference(browserPrejoinStorage(), authUser?.username, skip);
  };

  const selectOffice = (office: Office, syncUrl = true) => {
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const resume = !syncUrl && authUser && shouldResumeOfficeAfterReload(officeReloadStorage(), authUser.username, office.id, navigation?.type);
    if (activeOfficeRef.current?.id === office.id || resume || readPrejoinSkipPreference(browserPrejoinStorage(), authUser?.username)) {
      activateOffice(office, syncUrl);
      return;
    }
    setLobbyError(null);
    setSkipOfficePrejoin(false);
    setPendingOfficeEntry({ office, syncUrl });
  };

  const continueIntoPendingOffice = () => {
    if (!pendingOfficeEntry) return;
    writePrejoinSkipPreference(browserPrejoinStorage(), authUser?.username, skipOfficePrejoin);
    activateOffice(pendingOfficeEntry.office, pendingOfficeEntry.syncUrl);
  };

  const cancelPendingOfficeEntry = () => {
    const shouldReturnToLobby = Boolean(meetingLinkOfficeId || pendingOfficeEntry && !pendingOfficeEntry.syncUrl);
    setPendingOfficeEntry(null);
    if (shouldReturnToLobby) {
      window.history.replaceState(null, "", "/");
      setRoutePath("/");
      setMeetingEntry(false);
      setMeetingTargetZoneId(null);
    }
  };

  /** What closing the map editor means for the rest of the office. The editor itself is closed by editing/editorSession.ts. */
  const leaveMapEditor = () => {
    mapEditorLock.releaseEditor();
    setMapEditLockRequestPending(false);
    setMapTool(null);
    setNewRoom(null);
    setSelectedMapZoneId(null);
    setSelectedMapBuildingAsset(null);
    setSelectedModifyPropId(null);
  };

  const clearSelectedOffice = (syncUrl = true) => {
    setPendingOfficeEntry(null);
    clearOfficeForReload(officeReloadStorage());
    localStorage.removeItem("gammyverse.activeOfficeId");
    editors.closeKeeping();
    const returnPath = authUser?.role === "maintainer" ? "/maintainer/offices" : "/";
    if (syncUrl && (getOfficeRouteId() || getMeetingRouteOfficeId(window.location.pathname))) window.history.pushState({}, "", returnPath);
    if (syncUrl) setRoutePath(window.location.pathname);
    setActiveOffice(null);
    setMeetingEntry(false);
    setMeetingTargetZoneId(null);
  };

  useEffect(() => {
    if (!activeOffice) return;
    localStorage.setItem("gammyverse.activeOfficeId", activeOffice.id);
    // Keep a meeting invitation URL as the active deep link after joining.
    // Otherwise a refresh silently loses meeting-entry context and tutorials.
    if (!shouldPreserveMeetingRoute(window.location.pathname, activeOffice.id) && window.location.pathname !== `/office/${activeOffice.id}`) {
      window.history.replaceState({ officeId: activeOffice.id }, "", `/office/${activeOffice.id}`);
      setRoutePath(window.location.pathname);
    }
  }, [activeOffice]);

  useEffect(() => {
    const onPopState = () => {
      const open = activeOfficeRef.current;
      if (open && leaveGuard.blocks()) {
        // The browser has gone back already. Return to the office, ask, and go back again after the answer.
        window.history.pushState({ officeId: open.id }, "", officePathRef.current);
        leaveGuard.ask(() => window.history.back());
        return;
      }
      const wrongAddress = noticeForAddress(window.location.pathname);
      if (wrongAddress) { window.history.replaceState(window.history.state, "", "/"); setEntryNotice(wrongAddress); }
      const path = window.location.pathname;
      setRoutePath(path);
      setMeetingEntry(Boolean(getMeetingRouteOfficeId(path)));
      setMeetingTargetZoneId(getMeetingRouteZoneId(window.location.search));
      // Session and office membership are verified before restoring an office
      // from browser history. Never let a stale history entry revive a room.
      if (!authReady || !authUser) {
        setActiveOffice(null);
        return;
      }
      const officeId = getOfficeRouteId(path) ?? getMeetingRouteOfficeId(path);
      if (!officeId) {
        clearSelectedOffice(false);
        setLobbyError(null);
        return;
      }
      const office = offices.find((candidate) => candidate.id === officeId);
      if (office) {
        selectOffice(office, false);
      } else if (offices.length > 0 || !initialLobbyLoading) {
        localStorage.removeItem("gammyverse.activeOfficeId");
        editors.closeKeeping();
        setActiveOffice(null);
        setEntryNotice(notInvitedNotice(authUser.username, `${window.location.origin}${path}`));
        leaveAddress();
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [offices, authReady, authUser, initialLobbyLoading]);

  useEffect(() => {
    if (!authReady || !authUser || !officeListVerified || initialLobbyLoading) return;
    const officeId = getOfficeRouteId(routePath) ?? getMeetingRouteOfficeId(routePath);
    if (!officeId || activeOffice?.id === officeId) return;
    const destination = offices.find((candidate) => candidate.id === officeId);
    if (destination) {
      selectOffice(destination, false);
      return;
    }
    localStorage.removeItem("gammyverse.activeOfficeId");
    editors.closeKeeping();
    setActiveOffice(null);
    setEntryNotice(notInvitedNotice(authUser.username, `${window.location.origin}${routePath}`));
    leaveAddress();
  }, [authReady, authUser, officeListVerified, initialLobbyLoading, offices, routePath, activeOffice?.id]);

  useAlignGeneratedAircraft(activeOffice?.id, Boolean(authUser && activeOffice &&
    (authUser.role === "maintainer" || activeOffice.role === "owner" || activeOffice.role === "admin")), endpoint, setLobbyError, editors.layoutKind);

  const reloadVisibleMap = useOfficeMapRead({ endpoint, username: authUser?.username ?? null, officeId: activeOffice?.id ?? null, knownDeskVersion: () => mapServerVersionRef.current, knownState: () => lastServerMapRef.current, recordVersion: recordMapServerVersion, show: setServerMapLayout, receiveLayoutKind: editors.receiveLayoutKind });

  useEffect(() => {
    if (!meetingEntry || !meetingTargetZoneId || status !== "connected" || !activeOffice || !officeMapLayout) return;
    if (getMeetingRouteOfficeId(window.location.pathname) !== activeOffice.id.toLowerCase()) return;

    const zone = officeMapLayout.zones.find((item) => item.id === meetingTargetZoneId && item.kind === "meeting");
    if (!zone) {
      ui.tell(["way.roomGone"], { problem: true });
    } else {
      // Keep the one-time target until the office is there to take it.
      if (!journeys.toPlace(zone)) return;
      ui.open(null);
    }

    setMeetingTargetZoneId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("room");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [meetingEntry, meetingTargetZoneId, status, activeOffice?.id, officeMapLayout, journeys.toPlace]);

  const switchCamera = (on: boolean) => voiceSessionRef.current?.control(async (room) => {
    const notice = await setCamera(room, on, cameraBackgroundModeRef.current);
    if (notice) setVoiceMediaNotice(notice);
  }, "camera");

  const voiceParts: OfficeVoiceParts = {
    audience: voiceAudience, viewer: remoteMediaViewer, output: remoteAudio.output, share: myScreen.share,
    showState: (state) => {
      voiceMutedIntentRef.current = state.muted;
      setVoiceConnected(state.connected && state.target?.kind === "meeting");
      setPrivateVoiceConnected(state.connected && state.target?.kind === "private");
      setProximityVoiceConnected(state.connected && state.target?.kind === "proximity");
      setVoiceMuted(state.muted);
      if (!state.target) { setCameraEnabled(false); setLocalPreviewTiles([]); }
      setVoiceError(state.error?.message ?? null);
      setVoiceReconnecting(state.reconnecting);
      setVoiceLine({ busy: state.busy, problem: state.problem });
    },
    showRoom: (room, kind) => {
      speakingByVoiceRoomRef.current.clear();
      speakingUsernamesRef.current.clear();
      speakingRosterUsernamesRef.current = new Set();
      ui.store.change({ talk: withSpeakers(ui.store.get().talk, new Set()) });
      liveKitRoomRef.current = kind === "meeting" ? room : null;
      privateLiveKitRoomRef.current = kind === "private" ? room : null;
      proximityLiveKitRoomRef.current = kind === "proximity" ? room : null;
      if (room) void applyAudioInputPreference(room, audioDevicePreferencesRef.current).catch((cause) => console.warn("Could not apply the saved microphone.", cause));
    },
    showSpeakers: updateVoiceRoomSpeakers,
    showOwnTracks: syncLocalMediaControls,
    reportActivity: reportVoiceActivity,
    prepareMicrophone: (room, track) => void configureNoiseReductionForTrack(room, track),
    notice: setVoiceMediaNotice,
    microphone: microphoneCare,
    problems: voiceProblems(endpoint),
  };

  useEffect(() => {
    if (!activeOffice || !authUser) return;
    const { session, close } = openOfficeVoice({
      parts: voiceParts,
      dependencies: {
        initialMuted: availabilityPolicy(userStatusRef.current).voice !== "join" || voiceMutedIntentRef.current, previousTeardown: voiceTeardownRef.current,
        createRoom: async () => watchJoin(await createVoiceRoom(), voiceProblems(endpoint)),
        fetchToken: (target, signal) => fetchVoiceToken(endpoint, target, signal),
      },
      askForPlace: () => roomRef.current?.send("request-spatial-state"),
      currentTarget: () => voiceTargetRef.current,
    });
    voiceSessionRef.current = session;
    return () => {
      voiceHold.end(); officeVoice.intent.reset();
      voiceTeardownRef.current = close();
      if (voiceSessionRef.current === session) voiceSessionRef.current = null;
    };
  }, [activeOffice?.id, authUser?.username]);

  useEffect(() => {
    if (statusVoice !== "join") voiceMutedIntentRef.current = true;
    if (availabilityPolicy(userStatus).suppressInterruptions) setFollowAlerts([]);
  }, [userStatus, statusVoice]);
  const officeVoice = useOfficeVoiceIntent(voiceSessionRef, voiceHold, voiceAudience, { snapshot: conversation, target: conversationTarget, mode: listening.effectiveMode,
    sessionKey: voiceRealtimeSessionKey, voiceOff: voiceOffByStatus, me: authUser?.username ?? null, muted: voiceMuted }, () => onlineUsernames(playersRef.current.values()));
  officeVoice.intent.onArrived = (admission, maySpeak) => microphoneCare.arrived(admission, maySpeak); officeVoice.intent.onSameAgain = () => microphoneCare.sameAgain();

  const officeShare = useOfficeShareLinks(endpoint, window.location.origin, authUser?.username ?? null);
  const signOut = useSignOutConfirmation(endpoint, authUser?.username ?? null, () => returnToSignIn());

  const returnToSignIn = (reason: EntryNotice | null = null) => {
    positionStorageEpochRef.current += 1;
    clearLastOfficePositions();
    voiceSessionRef.current?.dispose();
    privateZoneIdRef.current = null; setPrivateZoneId(null);
    proximityGroupIdRef.current = null;
    setAuthUser(null);
    clearSelectedOffice();
    setOffices([]);
    setInvites([]);
    setOfficeListVerified(false);
    if (!reason) rememberSignedIn(false);
    setEntryNotice(reason);
    setStatus("disconnected");
    setConnectionProblem(null);
    setPeople([]);
  };

  /** Every way to lose the office ends here: a closed line or a join that did not work. */
  const officeLost = (end: ConnectionEnd, message?: string) => {
    if (end === "signIn") {
      returnToSignIn({ kind: "signedOut" });
      // The line only says that the sign-in is over. The account itself says whether it was paused.
      void readAccount<AuthUser>(endpoint).then((answer) => { if (!answer.user && answer.paused) setEntryNotice({ kind: "paused" }); }, () => undefined);
      return;
    }
    voiceOutsideOffice(voiceHold, voiceSessionRef.current, officeVoice.intent, triesAgain(end));
    const problem = rejoin.ended(end, message);
    setConnectionProblem(problem);
    setStatus(triesAgain(end) ? "reconnecting" : "disconnected");
    const lost = noticeAfterLoss(end, problem.wasInside, message);
    if (!lost) return;
    setOffices(list => list.filter(office => office.id !== activeOffice?.id));
    clearSelectedOffice();
    setEntryNotice(lost);
  };
  const onConnectionAction = (action: ConnectionAction) => {
    if (action === "lobby") { leaveGuard.ask(() => clearSelectedOffice()); return; }
    rejoin.byHand();
    setConnectionProblem(null);
    setStatus("connecting");
    setConnectionAttempt(attempt => attempt + 1);
  };

  const officesLoad = usePatientLoad(authReady && connectionUsername ? connectionUsername : null, (signal) => loadArrival<Office, OfficeInvite>({
    endpoint, path: routePathRef.current, origin: window.location.origin, username: connectionUsername!, savedOfficeId: localStorage.getItem("gammyverse.activeOfficeId"), signal,
  }), (arrival) => {
    setOffices(arrival.offices); setInvites(arrival.invites); setLobbyError(null);
    if (arrival.notice) setEntryNotice(arrival.notice);
    if (arrival.leaveAddress) { leaveAddress(); setMeetingEntry(false); }
    if (arrival.destination) selectOffice(arrival.destination, !arrival.addressed);
    else if (!maintainerPortal) localStorage.removeItem("gammyverse.activeOfficeId");
    setOfficeListVerified(true);
    setInitialLobbyLoading(false);
  }, say("lobby.notLoaded"));

  const issueResetLink = async (username: string) => {
    const { resetPath } = await requestJson<{ resetPath?: string }>(`${endpoint}/api/maintainer/users/${encodeURIComponent(username)}/password-reset`, { method: "POST", failure: RESET_LINK_NOT_MADE_LABEL });
    if (!resetPath) throw new Error(RESET_LINK_NOT_MADE_LABEL);
    setResetUrls((current) => ({ ...current, [username]: `${window.location.origin}${resetPath}` }));
  };

  const createOfficeAction = async () => {
    if (!createOfficeInputsValid || !createOfficeTeamNamesValid || lobbyBusy) return;
    setLobbyBusy(true);
    setLobbyError(null);
    const unavailable = await checkOfficeCreationAvailability(endpoint);
    if (unavailable) { setLobbyError(unavailable); setLobbyBusy(false); return; }
    let generatedLayout: RoomLayout;
    try {
      generatedLayout = newOfficeMap({ kind: newOfficeMapKind, people: generatorTotalPeople, teamNames: normalizeOfficeTeamNames(generatorTeamNames, generatorTeamCount), seed: Math.floor(Math.random() * 0x1_0000_0000), language: personSettings.shown().language });
    } catch (cause) {
      setLobbyError(plainText(cause, sayNow("create.checkCounts")));
      setLobbyBusy(false);
      return;
    }
    const outcome = await createOfficeWithLayout({ endpoint, name: officeName, layout: generatedLayout });
    if (outcome.office) setOffices((current) => [outcome.office!, ...current]);
    if (!outcome.ok) {
      // The office row can already be durable, but a half-saved office is not a
      // success: keep the dialog open with the failure instead of walking the
      // owner into an empty space.
      setLobbyError(outcome.error);
      setLobbyBusy(false);
      return;
    }
    setOfficeName("");
    setCreateOfficeDialogOpen(false);
    setLobbyBusy(false);
    if (authUser?.role === "maintainer") activateOffice(outcome.office);
    else selectOffice(outcome.office);
  };

  const reloadOffices = async () => {
    // The last known offices stay when the server does not answer.
    const list = await readOfficeList<Office, OfficeInvite>({ endpoint }).catch(() => null);
    if (list) { setOffices(list.offices); setInvites(list.invites); }
  };

  const acceptInvite = async (inviteId: string) => {
    setLobbyBusy(true);
    try {
      const { officeId } = await requestJson<{ officeId?: string }>(`${endpoint}/office-invites/accept`, { method: "POST", body: { inviteId }, failure: sayNow("lobby.notAccepted") });
      setInvites((current) => current.filter((invite) => invite.id !== inviteId));
      await reloadOffices();
      setLobbyError(null);
    } catch (cause) { setLobbyError(plainText(cause, sayNow("lobby.notAccepted"))); }
    finally { setLobbyBusy(false); }
  };

  const loadMapForEditing = (office: Office) => openMapEditorSource({
    lock: mapEditorLock, lease: mapEditorLock.capture(), capture: editors.captureRead, accept: (ticket, result) => result.desksVersion >= mapServerVersionRef.current && editors.acceptRead(ticket, result.layoutKind), current: editors.currentRead,
    read: () => loadEditorMap(endpoint, office.id),
    failed: (cause) => { if (cause instanceof EditorSourceChangedError) ui.tell(["editor.openChanged"], { problem: true }); else setLobbyError(plainText(cause, "Could not load the office map.")); },
    opened: (result) => {
      setLobbyError(null); setNewRoom(null); setMapTool(null); setSelectedDeskZoneId(null);
      recordMapServerVersion(Math.max(mapServerVersionRef.current, result.desksVersion)); setServerMapLayout(result.layout);
      setMapPropsConfigVersion(result.propsVersion);
      mapEditor.open(result.layout, result.version, result.layoutKind);
      heldKeysRef.current.clear(); sendMovementInput({ x: 0, z: 0, sprint: false }); ui.open(null);
    },
  });

  const checkPlatformFeature = async (feature: "mapEditing" | "propEditing") => {
    try {
      const response = await fetch(`${endpoint}/offices/platform-features`, { credentials: "include", cache: "no-store" });
      const flags = await response.json() as { mapEditing?: unknown; propEditing?: unknown; error?: string };
      if (!response.ok || typeof flags.mapEditing !== "boolean" || typeof flags.propEditing !== "boolean") throw new Error(flags.error ?? "Could not verify feature availability. Try again.");
      if (!flags[feature]) { setFeatureDisabledDialog(feature); return false; }
      return true;
    } catch (cause) {
      setLobbyError(plainText(cause, "Could not verify feature availability. Try again."));
      return false;
    }
  };

  const enterMapEditMode = async (office: Office) => {
    if (office.role !== "owner" && office.role !== "admin" && authUser?.role !== "maintainer") return;
    if (!await checkPlatformFeature("mapEditing")) return;
    const room = roomRef.current;
    if (!room) { setLobbyError("Connect to the office before editing its map."); return; }
    if (mapEditLockRequestPending) return;
    setMapEditLockRequestPending(true);
    setLobbyError(null);
    room.send("map-edit-lock", { active: true });
  };

  const enterModifyPropsMode = async () => {
    if (!activeOffice || !officeMapLayout || modifyPropsBusy) return;
    const ticket = editors.captureRead();
    if (!await checkPlatformFeature("propEditing") || !editors.acceptRead(ticket, ticket.layoutKind)) return;
    setModifyPropsBusy(true);
    setModifyPropsError(null);
    try {
      const result = await readAcceptedEditorSource({ read: () => loadEditorMap(endpoint, activeOffice.id), current: () => editors.currentRead(ticket),
        accept: value => value.desksVersion >= mapServerVersionRef.current && editors.acceptRead(ticket, value.layoutKind) });
      if (!result) return;
      recordMapServerVersion(Math.max(mapServerVersionRef.current, result.desksVersion)); setServerMapLayout(result.layout);
      setModifyPropsVersion(result.propsVersion);
      setSelectedModifyPropId(null);
      setInHand(EMPTY_HAND);
      furnitureEditor.open(result.layout.props, 1, result.layoutKind);
      ui.open(null);
    } catch (cause) {
      if (!editors.currentRead(ticket)) return;
      if (cause instanceof EditorSourceChangedError) ui.tell(["editor.openChanged"], { problem: true });
      else setLobbyError(plainText(cause, "Could not load office props."));
    } finally { setModifyPropsBusy(false); }
  };

  // Placement rules (shared/src/propPlacementRules.ts): a placement that overlaps, blocks a door, crosses a wall or
  // sticks out of its room is refused and the editor says why.
  // A seat with every side blocked still places, with a warning: nobody could walk up and sit on it.
  const warnIfSeatUnreachable = (prop: RoomLayoutProp, draft: readonly RoomLayoutProp[]) => {
    if (!officeMapLayout || !seatUnreachable(prop, { props: [...draft], walls: officeMapLayout.walls, doors: officeMapLayout.doors, zones: officeMapLayout.zones })) return;
    queueMicrotask(() => setModifyPropsError(sayNow("editor.noSeatWay")));
  };
  const placementRefused = (prop: RoomLayoutProp, draft: readonly RoomLayoutProp[]) => {
    if (!officeMapLayout) return false;
    const people = [...playersRef.current].filter(([id, person]) => id !== localSessionIdRef.current && person.presence === "online" && person.hasDetailedPosition && !person.sittingPropId && !person.vehicleId).map(([, person]) => person);
    const issue = propPlacementIssue(prop, { props: [...draft], walls: officeMapLayout.walls, doors: officeMapLayout.doors, zones: officeMapLayout.zones, people });
    queueMicrotask(() => setModifyPropsError(issue && sayNow(`editor.not.${issue}`)));
    return Boolean(issue);
  };
  const duplicateOfficeProp = (id: string) => {
    const source = modifyPropsDraft.find((prop) => prop.id === id);
    if (!source || !officeMapLayout) return;
    const spot = duplicatePosition(source, { props: modifyPropsDraft, walls: officeMapLayout.walls, doors: officeMapLayout.doors, zones: officeMapLayout.zones });
    if (!spot) { setModifyPropsError(sayNow("editor.noCopyRoom")); return; }
    const copy: RoomLayoutProp = { ...source, id: `prop-${crypto.randomUUID()}`, x: spot.x, z: spot.z };
    furnitureEditor.change((current) => [...current, copy]);
    setSelectedModifyPropId(copy.id);
    setModifyPropsError(null);
  };
  // Cmd/Ctrl+D duplicates the selected prop while the props editor is open.
  const duplicateShortcutRef = useRef<() => boolean>(() => false);
  duplicateShortcutRef.current = () => {
    if (!modifyPropsOpen || !selectedModifyPropId) return false;
    duplicateOfficeProp(selectedModifyPropId);
    return true;
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "d") return;
      // Only take the browser's bookmark shortcut while a prop is selected in the editor.
      if (duplicateShortcutRef.current()) event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Ready-made sets (shared/src/propSets.ts) are chosen, shown under the pointer and put down like one thing.
  const placingSetPlan = (at: { x: number; z: number }) => placingSet && officeMapLayout ? planSet(placingSet.id, placingSet.quarter, at, { ...officeMapLayout, props: modifyPropsDraft }, () => `prop-${crypto.randomUUID()}`) : null;
  const choosePlacement = (next: InHand) => { setInHand(next); setModifyPropsError(null); };
  const placeOfficeSet = (at: { x: number; z: number }) => {
    const plan = placingSetPlan(at);
    if (!plan) return;
    setModifyPropsError(plan.refused);
    if (plan.refused) return;
    furnitureEditor.change((current) => [...current, ...plan.props]);
    choosePlacement(EMPTY_HAND);
  };
  const placeOfficeProp = (asset: RoomLayoutProp["asset"], position: { x: number; z: number; elevation?: number }) => {
    const definition = ROOM_PROP_CATALOG.find((item) => item.asset === asset);
    if (!definition) return;
    const id = `prop-${crypto.randomUUID()}`;
    const x = Math.max(-mapDimensions.width / 2 + definition.width / 2, Math.min(mapDimensions.width / 2 - definition.width / 2, position.x));
    const z = Math.max(-mapDimensions.depth / 2 + definition.depth / 2, Math.min(mapDimensions.depth / 2 - definition.depth / 2, position.z));
    furnitureEditor.change((current) => {
      // Resolve height against the final clamped point and latest draft. This
      // keeps stacked shelf/tabletop placement from saving a stale preview Y.
      const support = roomPropPlacementSupport(current, asset, x, z);
      if (definition.placementClass === "small" && !definition.allowFloorPlacement && !support) return current;
      const elevation = support?.elevation ?? 0;
      // A seat dropped beside a table, desk or counter turns to face it (phase 5).
      const rotation = elevation > 0 ? 0 : seatFacingRotation({ asset, x, z }, current) ?? 0;
      const prop: RoomLayoutProp = { id, asset, x, z, rotation, collision: definition.collision, width: definition.width, depth: definition.depth, ...(elevation > 0 ? { elevation } : {}) };
      if (placementRefused(prop, current)) return current;
      warnIfSeatUnreachable(prop, [...current, prop]);
      return [...current, prop];
    });
    setSelectedModifyPropId(id);
  };

  const placeMapBuilding = (asset: RoomLayoutProp["asset"], position: { x: number; z: number; elevation?: number }) => {
    const definition = ROOM_PROP_CATALOG.find((item) => item.asset === asset && (item.editorRole === "building-prefab" || item.editorRole === "map-component"));
    if (!definition) return;
    const id = `map-building-${crypto.randomUUID()}`;
    const x = Math.max(-mapDimensions.width / 2 + definition.width / 2, Math.min(mapDimensions.width / 2 - definition.width / 2, position.x));
    const z = Math.max(-mapDimensions.depth / 2 + definition.depth / 2, Math.min(mapDimensions.depth / 2 - definition.depth / 2, position.z));
    mapEditor.change((layout) => {
      const support = roomPropPlacementSupport(layout.props, asset, x, z);
      const elevation = support?.elevation ?? 0;
      const prop: RoomLayoutProp = { id, asset, x, z, rotation: 0, collision: definition.collision, width: definition.width, depth: definition.depth, ...(elevation > 0 ? { elevation } : {}) };
      return { ...layout, props: [...layout.props, prop] };
    });
    setSelectedModifyPropId(id);
  };

  const moveOfficeProp = (id: string, position: { x: number; z: number; elevation?: number }) => {
    // Dragging one prop of a multi-selection moves the whole selection by the same offset (all or nothing).
    const group = selectedPropIds({ primary: selectedModifyPropId, extra: extraSelectedPropIds });
    if (group.length > 1 && group.includes(id)) {
      furnitureEditor.change((current) => moveSelection(current, group, id, position, (moved, others) => placementRefused(moved, others.filter((other) => other.id !== moved.id))) ?? current);
      return;
    }
    furnitureEditor.change((current) => current.map((prop) => {
      if (prop.id !== id) return prop;
      const support = roomPropPlacementSupport(current.filter((item) => item.id !== id), prop.asset, position.x, position.z, prop.rotation);
      const definition = ROOM_PROP_CATALOG.find((item) => item.asset === prop.asset);
      if (definition?.placementClass === "small" && !definition.allowFloorPlacement && !support) return prop;
      const elevation = support?.elevation ?? 0;
      const moved = { ...prop, x: position.x, z: position.z, ...(elevation > 0 ? { elevation } : { elevation: undefined }) };
      if (placementRefused(moved, current)) return prop;
      warnIfSeatUnreachable(moved, current.map((item) => item.id === id ? moved : item));
      return moved;
    }));
  };

  const rotateIn = (current: RoomLayoutProp[], id: string) => current.map((prop) => {
    if (prop.id !== id) return prop;
    const rotation = (prop.rotation + Math.PI / 2) % (Math.PI * 2);
    const isTabletopItem = ROOM_PROP_CATALOG.find((item) => item.asset === prop.asset)?.placementClass === "small";
    const cos = Math.abs(Math.cos(rotation));
    const sin = Math.abs(Math.sin(rotation));
    const footprintWidth = prop.width * cos + prop.depth * sin;
    const footprintDepth = prop.depth * cos + prop.width * sin;
    const snapCenter = (center: number, footprint: number, boundary: number) => snapPropCenterToGrid(center, footprint, 0, boundary) ?? center;
    const x = isTabletopItem ? prop.x : snapCenter(prop.x + mapDimensions.width / 2, footprintWidth, mapDimensions.width) - mapDimensions.width / 2;
    const z = isTabletopItem ? prop.z : snapCenter(prop.z + mapDimensions.depth / 2, footprintDepth, mapDimensions.depth) - mapDimensions.depth / 2;
    const support = roomPropPlacementSupport(current.filter((item) => item.id !== id), prop.asset, x, z, rotation);
    const elevation = rotatedPropElevation(prop.elevation, support);
    if (elevation === null) return prop;
    const rotated = {
      ...prop,
      rotation,
      x,
      z,
      ...(elevation > 0 ? { elevation } : { elevation: undefined }),
    };
    return placementRefused(rotated, current) ? prop : rotated;
  });
  const rotateOfficeProp = (id: string) => furnitureEditor.change((current) => rotateIn(current, id));

  const moveMapBuilding = (id: string, position: { x: number; z: number; elevation?: number }) => mapEditor.change((layout) => {
    return { ...layout, props: layout.props.map((prop) => {
      if (prop.id !== id) return prop;
      const support = roomPropPlacementSupport(layout.props.filter((item) => item.id !== id), prop.asset, position.x, position.z, prop.rotation);
      const definition = ROOM_PROP_CATALOG.find((item) => item.asset === prop.asset);
      if (definition?.placementClass === "small" && !support) return prop;
      const elevation = support?.elevation ?? 0;
      return { ...prop, x: position.x, z: position.z, ...(elevation > 0 ? { elevation } : { elevation: undefined }) };
    }) };
  });

  const rotateMapBuilding = (id: string) => mapEditor.change((layout) => {
    return { ...layout, props: layout.props.map((prop) => {
      if (prop.id !== id) return prop;
      const rotation = (prop.rotation + Math.PI / 2) % (Math.PI * 2);
      const cos = Math.abs(Math.cos(rotation));
      const sin = Math.abs(Math.sin(rotation));
      const footprintWidth = prop.width * cos + prop.depth * sin;
      const footprintDepth = prop.depth * cos + prop.width * sin;
      const snapCenter = (center: number, footprint: number, boundary: number) => snapPropCenterToGrid(center, footprint, 0, boundary) ?? center;
      const x = snapCenter(prop.x + mapDimensions.width / 2, footprintWidth, mapDimensions.width) - mapDimensions.width / 2;
      const z = snapCenter(prop.z + mapDimensions.depth / 2, footprintDepth, mapDimensions.depth) - mapDimensions.depth / 2;
      const wasElevated = (prop.elevation ?? 0) > 0.001;
      const support = roomPropPlacementSupport(layout.props.filter((item) => item.id !== id), prop.asset, x, z, rotation);
      if (wasElevated && !support) return prop;
      const elevation = support?.elevation ?? 0;
      return { ...prop, rotation, x, z, ...(elevation > 0 ? { elevation } : { elevation: undefined }) };
    }) };
  });

  const deleteMapBuilding = (id: string) => {
    mapEditor.change((layout) => ({ ...layout, props: layout.props.filter((prop) => prop.id !== id) }));
    setSelectedModifyPropId((current) => current === id ? null : current);
  };
  // Shift-click multi-selection (propSelection.ts): the extra props beside the primary selected one.
  const [extraSelectedPropIds, setExtraSelectedPropIds] = useState<readonly string[]>([]);
  const selectMapItem = (id: string | null, options?: { additive?: boolean }) => {
    const next = selectProp({ primary: selectedModifyPropId, extra: extraSelectedPropIds }, id, Boolean(options?.additive));
    setSelectedModifyPropId(next.primary);
    setExtraSelectedPropIds(next.extra);
  };
  const selectMapItems = (ids: readonly string[], options?: { additive?: boolean }) => {
    const next = selectProps({ primary: selectedModifyPropId, extra: extraSelectedPropIds }, ids, Boolean(options?.additive));
    setSelectedModifyPropId(next.primary);
    setExtraSelectedPropIds(next.extra);
  };
  const deleteOfficeProp = (id: string) => {
    furnitureEditor.change((current) => current.filter((prop) => prop.id !== id));
    setSelectedModifyPropId((current) => current === id ? null : current);
  };


  const saveMapSpawnPoint = (position: { x: number; z: number }) => {
    if (!activeOffice || !officeMapLayout) return;
    const layout = { ...officeMapLayout, spawnPoint: position }, problem = spawnProblem(layout);
    setLobbyError(problem);
    if (problem) return;
    mapEditor.change(layout);
    setMapTool(null);
  };

  const changeDeskOwnership = async (zoneId: string, action: "claim" | "unclaim") => {
    const desk = officeDesks.deskForZone(zoneId);
    if (!desk || deskClaimBusy) { void officeDesks.retry(); return false; }
    const result = await officeDesks[action](desk.id);
    if (!result || result.configVersion < mapServerVersionRef.current) return Boolean(result);
    recordMapServerVersion(result.configVersion);
    setServerMapLayout((current) => applyDeskOwners(current, result.desks));
    setSelectedDeskZoneId(action === "claim" ? zoneId : null);
    return true;
  };
  const claimDeskZone = (zoneId: string) => changeDeskOwnership(zoneId, "claim");
  const unclaimDeskZone = (zoneId: string) => changeDeskOwnership(zoneId, "unclaim");
  const returnToDesk = () => {
    if (!officeDesks.ownDesk || status !== "connected" || appPausedRef.current) return;
    journeys.toDesk(officeDesks.ownDesk.id);
  };

  useEffect(() => {
    const visit = authReady && connectionUsername && connectionOfficeId && hasCharacter ? `${connectionUsername}:${connectionOfficeId}` : null;
    if (rejoin.openFor(visit)) {
      setStatus("connecting"); setEnteredOfficeId(null); setConnectionProblem(null); setPeople([]); playersRef.current.clear();
    }
    if (!visit || !connectionUsername || !connectionOfficeId) return;
    setFollowing(null);
    let disposed = false;
    let lineEnded = false;
    let inputTimer: number | undefined;
    let disposeReconnection: (() => void) | undefined, stopMapLoader: (() => void) | undefined;
    const positionStorageEpoch = positionStorageEpochRef.current;
    const sendHeldMovement = () => {
      const room = roomRef.current;
      if (!room) return;
      if (isWorkspaceInputBlocked(null) || appPausedRef.current || mapEditor.opened() || furnitureEditor.opened()) { lockedMovementRef.current = walkPaceRef.current = null; sendMovementInput({ x: 0, z: 0, sprint: false }); return; }
      const localSessionId = localSessionIdRef.current;
      const localPlayer = localSessionId ? playersRef.current.get(localSessionId) : undefined;
      const movement = resolveHeldMovement({
        keys: heldKeysRef.current, map2d: map2dViewRef.current, firstPerson: firstPersonViewRef.current,
        behindCharacter: cameraBehindCharacterRef.current, cameraYawRad: cameraYawRef.current,
        playerRotationRad: localPlayer?.rotation, driving: Boolean(localPlayer?.vehicleId),
        nowMs: performance.now(), lockedTurn: lockedMovementRef.current, walk: walkPaceRef.current,
      });
      lockedMovementRef.current = movement.lockedTurn;
      walkPaceRef.current = movement.walk;
      headingIntentRef.current = recentLockedRotation(movement.lockedTurn, performance.now());
      sendMovementInput(movement.input);
    };
    const persistCurrentOfficePosition = () => {
      if (lineEnded || positionStorageEpoch !== positionStorageEpochRef.current) return;
      const localPlayer = localSessionIdRef.current ? playersRef.current.get(localSessionIdRef.current) : undefined;
      if (localPlayer) saveLastOfficePosition(connectionUsername, connectionOfficeId, { x: localPlayer.x, z: localPlayer.z });
    };
    window.addEventListener("pagehide", persistCurrentOfficePosition);
    sendHeldMovementRef.current = sendHeldMovement;
    const onKeyDown = (event: KeyboardEvent) => {
      const blocked = isWorkspaceInputBlocked(event.target);
      // A Mac does not tell when a key is released while Cmd is down: stop walking when it goes down.
      if (isChordKey(event.code) && heldKeysRef.current.size > 0) { stopHeldMovement(); sendHeldMovement(); return; }
      if (isKeyChord(event)) return;
      const zoneMap = zoneMapKeyAction({ code: event.code, repeat: event.repeat, typing: isTyping(event.target) }, { open: wholeMapRef.current, blocked, unavailable: appPausedRef.current || mapEditor.opened() || furnitureEditor.opened() });
      if (zoneMap) { event.preventDefault(); ui.setWhole(zoneMap === "open"); return; }
      if (blocked) { stopHeldMovement(); sendHeldMovement(); return; }
      if (event.code === "KeyZ" && !event.repeat && !appPausedRef.current && !mapEditor.opened() && !furnitureEditor.opened()) {
        event.preventDefault();
        roomRef.current?.send("dance", { toggle: true });
        return;
      }
      if ((appPausedRef.current || mapEditor.opened() || furnitureEditor.opened()) && movementKeys.includes(event.code)) { heldKeysRef.current.delete(event.code); event.preventDefault(); return; }
      if (movementKeys.includes(event.code)) {
        heldKeysRef.current.add(event.code);
        event.preventDefault();
        // Coalesce immediate changes with the heartbeat through the same send gate.
        // Browser key-repeat events are not useful movement updates and can
        // exceed Colyseus' inbound message limit while a key is held.
        if (!event.repeat) sendHeldMovement();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (!heldKeysRef.current.delete(event.code)) return;
      sendHeldMovement();
    };
    const onBlur = () => { stopHeldMovement(); sendHeldMovement(); };
    // Capture movement keys before buttons or other UI elements can consume
    // them, so WASD continues to drive while the world or HUD has focus.
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur);

    const connect = async () => {
      try {
        const lastPosition = readLastOfficePosition(connectionUsername, connectionOfficeId);
        if ("comeback" in rejoin.options) await freshHttpLines();
        if (disposed) return;
        const room = await joinInTime(client.joinOrCreate<OfficeStateType>("office", {
          officeId: connectionOfficeId, mapByHttp: true, ...rejoin.options, ...(lastPosition ? { lastPosition } : {}),
        }, OfficeState));
        if (disposed) {
          await room.leave();
          return;
        }
        roomRef.current = room;
        reconnectingRef.current = false;
        inputSendGateRef.current = new InputSendGate();
        disposeReconnection = installOfficeReconnection(room);
        localSessionIdRef.current = room.sessionId;
        setVoiceRealtimeSessionKey(room.sessionId);
        blasterEventsRef.current.length = 0;
        jumpStartedAtRef.current.clear();
        room.send("weapon-equip", "");
        const storedPet = window.localStorage.getItem(`gammyverse.pet.${connectionUsername}`) ?? "";
        const validStoredPet = KENNEY_PET_IDS.includes(storedPet as KenneyPetId) ? storedPet as KenneyPetId : "";
        localPetIdRef.current = validStoredPet;
        setActivePetId(validStoredPet);
        room.send("pet", validStoredPet);
        window.localStorage.removeItem(`gammyverse.vehicle.${connectionUsername}`);
        rejoin.joined();
        appUpdate.check();
        // After a lost line an editor is still open with its work: ask for the right to edit again.
        if (mapEditor.showing()) room.send("map-edit-lock", { active: true });
        setStatus("connected"); setEnteredOfficeId(connectionOfficeId);
        setConnectionProblem(null);

        const applyState = (state: OfficeState) => {
          const applyStartedAtMs = performance.now();
          const snapshot = new Map<string, PlayerSnapshot>();
          const localPlayer = localSessionIdRef.current
            ? state.players.get(localSessionIdRef.current)
            : undefined;
          for (const [sessionId, player] of state.players) {
            const entry = player as PlayerState;
            const hasDetailedPosition = entry.hasDetailedPosition === true;
            const x = hasDetailedPosition ? entry.x : entry.markerX;
            const z = hasDetailedPosition ? entry.z : entry.markerZ;
            const rotation = hasDetailedPosition ? entry.rotation : entry.markerRotation;
            // A stale/mismatched Colyseus schema can temporarily expose incomplete
            // records during development HMR. Never publish those into React state.
            if (
              typeof entry.username !== "string" ||
              typeof entry.displayName !== "string" ||
              !Number.isFinite(x) ||
              !Number.isFinite(z) ||
              !Number.isFinite(rotation)
            ) continue;
            snapshot.set(sessionId, {
              x,
              z,
              rotation,
              username: entry.username,
              displayName: entry.displayName,
              isMaintainer: entry.isMaintainer === true,
              characterId: entry.characterId as CharacterSelectionId,
              petId: (entry.petId || "") as KenneyPetId | "",
              weaponId: KENNEY_BLASTER_IDS.includes(entry.weaponId as KenneyBlasterId) ? entry.weaponId as KenneyBlasterId : "",
              vehicleId: (entry.vehicleId || "") as KenneyVehicleId | "",
              vehicleMode: entry.vehicleMode === "manual" || entry.vehicleMode === "auto" ? entry.vehicleMode : "",
              vehiclePropId: entry.vehiclePropId || "",
              vehiclePropX: hasDetailedPosition ? entry.vehiclePropX : x,
              vehiclePropZ: hasDetailedPosition ? entry.vehiclePropZ : z,
              vehiclePropRotation: hasDetailedPosition ? entry.vehiclePropRotation : rotation,
              sittingPropId: entry.sittingPropId || "",
              dancing: Boolean(entry.dancing),
              handRaised: Boolean(entry.handRaised),
              status: USER_STATUSES.includes(entry.status as UserStatus) ? entry.status as UserStatus : "available",
              customStatusText: entry.customStatusText, customStatusEmoji: entry.customStatusEmoji, customStatusExpiresAtMs: entry.customStatusExpiresAtMs,
              presence: entry.presence === "away" ? "away" : "online",
              nearby: Boolean(localPlayer && sessionId !== localSessionIdRef.current && entry.presence === "online" && nearbySessionIdsRef.current.has(sessionId)),
              hasDetailedPosition,
              microphoneEnabled: Boolean(entry.microphoneEnabled),
              cameraEnabled: Boolean(entry.cameraEnabled),
              screenShareEnabled: Boolean(entry.screenShareEnabled),
            });
          }
          playersRef.current = snapshot;
          const localSnapshot = localSessionIdRef.current ? snapshot.get(localSessionIdRef.current) : undefined;
          const now = performance.now();
          if (localSnapshot && now - lastPositionSavedAtRef.current >= 1000 && positionStorageEpoch === positionStorageEpochRef.current) {
            saveLastOfficePosition(connectionUsername, connectionOfficeId, { x: localSnapshot.x, z: localSnapshot.z });
            lastPositionSavedAtRef.current = now;
          }
          userStatusRef.current = localSnapshot?.status ?? "available";
          setUserStatus(userStatusRef.current);
          const storedPet = window.localStorage.getItem(`gammyverse.pet.${connectionUsername}`) ?? "";
          const snapshotPet = localSnapshot?.petId ?? "";
          const localPet = KENNEY_PET_IDS.includes(snapshotPet as KenneyPetId)
            ? snapshotPet as KenneyPetId
            : KENNEY_PET_IDS.includes(storedPet as KenneyPetId) ? storedPet as KenneyPetId : "";
          localPetIdRef.current = localPet;
          setActivePetId(localPet);
          remoteAudio.output.refreshVolumes();
          const signature = [...snapshot]
            .map(([id, player]) => `${id}:${player.presence}:${player.nearby}:${player.isMaintainer}:${player.microphoneEnabled}:${player.cameraEnabled}:${player.screenShareEnabled}:${player.displayName}:${player.characterId}:${player.petId}:${player.weaponId}:${player.vehicleId}:${player.vehicleMode}:${player.vehiclePropId}:${player.vehiclePropX}:${player.vehiclePropZ}:${player.vehiclePropRotation}:${player.sittingPropId}:${player.status}:${player.customStatusText}:${player.customStatusEmoji}:${player.customStatusExpiresAtMs}:${player.handRaised}`)
            .sort()
            .join("|");
          if (signature !== peopleSignatureRef.current) {
            peopleSignatureRef.current = signature;
            setPeople([...snapshot.entries()]);
          }
          clientRuntimeMetrics.recordStateApply(performance.now() - applyStartedAtMs, snapshot.size);
        };
        room.onMessage("blaster-shot", (payload: unknown) => {
          if (typeof payload !== "object" || payload === null || !("shooterSessionId" in payload) || !("start" in payload) || !("end" in payload)) return;
          const shot = payload as BlasterShotEvent;
          const vectorIsFinite = (vector: BlasterVector) => vector && [vector.x, vector.y, vector.z].every((coordinate) => Number.isFinite(coordinate));
          if (typeof shot.shooterSessionId !== "string" || !vectorIsFinite(shot.start) || !vectorIsFinite(shot.end)) return;
          blasterEventsRef.current.push(shot);
          if (blasterEventsRef.current.length > 24) blasterEventsRef.current.splice(0, blasterEventsRef.current.length - 24);
        });
        room.onMessage("player-jump", (payload: unknown) => {
          if (isValidJumpEvent(payload)) jumpStartedAtRef.current.set(payload.sessionId, performance.now());
        });
        room.onMessage("blaster-hit", (payload: unknown) => {
          if (typeof payload !== "object" || payload === null || !("shooterName" in payload) || typeof payload.shooterName !== "string") return;
          const sequence = ++blasterHitSequenceRef.current;
          setBlasterHitNotice(sequence);
          window.setTimeout(() => setBlasterHitNotice((current) => current === sequence ? null : current), 450);
        });
        room.onMessage("follow-status", (payload: unknown) => {
          if (disposed) return;
          if (typeof payload !== "object" || payload === null || !("status" in payload) || typeof payload.status !== "string") return;
          const targetSessionId = "targetSessionId" in payload && typeof payload.targetSessionId === "string" ? payload.targetSessionId : null;
          if (payload.status === "started" && targetSessionId) {
            const name = "targetName" in payload && typeof payload.targetName === "string" ? payload.targetName : "Someone";
            setFollowing({ sessionId: targetSessionId, name });
            return;
          }
          setFollowing((current) => current?.sessionId === targetSessionId ? null : current);
          if (payload.status === "unavailable" || payload.status === "unreachable" || payload.status === "blocked") {
            ui.tell([payload.status === "unavailable" ? "follow.notNow" : "follow.noWay"], { problem: true });
          }
        });
        room.onMessage("follow-alert", (payload: unknown) => {
          if (availabilityPolicy(userStatusRef.current).suppressInterruptions) return;
          if (typeof payload !== "object" || payload === null || !("followerSessionId" in payload) || typeof payload.followerSessionId !== "string" || !("followerName" in payload) || typeof payload.followerName !== "string") return;
          if (!inboundAudioMutedRef.current) playSocialNotificationSound("follow");
          setFollowAlerts((current) => [...current.filter((alert) => alert.followerSessionId !== payload.followerSessionId), { followerSessionId: payload.followerSessionId as string, followerName: payload.followerName as string }].slice(-3));
        });
        room.onMessage("follow-ended", (payload: unknown) => {
          if (typeof payload !== "object" || payload === null || !("followerSessionId" in payload) || typeof payload.followerSessionId !== "string") return;
          setFollowAlerts((current) => current.filter((alert) => alert.followerSessionId !== payload.followerSessionId));
        });
        room.onMessage("wave-notification", (payload: unknown) => {
          const quiet = availabilityPolicy(userStatusRef.current).suppressInterruptions || inboundAudioMutedRef.current;
          if (wavesRef.current.receive(payload) && !quiet) playSocialNotificationSound("wave");
        });
        room.onMessage("room-presence", (payload: unknown) => {
          if (typeof payload !== "object" || payload === null || !("direction" in payload) || (payload.direction !== "enter" && payload.direction !== "exit") || !("zoneId" in payload) || typeof payload.zoneId !== "string") return;
          if (!inboundAudioMutedRef.current && !appPausedRef.current && !availabilityPolicy(userStatusRef.current).suppressInterruptions) {
            playSocialNotificationSound(payload.direction === "enter" ? "room-enter" : "room-exit");
          }
        });
        room.onMessage("wave-status", (payload: unknown) => {
          const answer = waveAnswer(payload);
          if (answer) ui.tell([answer.status === "sent" ? "wave.sent" : answer.status === "waiting" ? "wave.waiting" : "wave.notHere", { name: answer.name }], { problem: answer.status === "not-here" });
        });
        room.onMessage("meeting-zone", (payload: unknown) => {
          if (typeof payload === "object" && payload !== null && "active" in payload && typeof payload.active === "boolean") {
            meetingZoneActiveRef.current = payload.active;
            setMeetingZoneActive(payload.active);
          }
        });
        officeMapSchedulerRef.current?.cancel();
        lastServerMapRef.current = null;
        const officeMapScheduler = createLeadingTrailingScheduler<{ state: ServerMapState; desksVersion: number }>(({ state, desksVersion }) => {
          if (desksVersion < mapServerVersionRef.current || !editors.matchesLayout(readOfficeLayoutKind(state.config)!)) return;
          const incomingLayout = readRoomLayout(state.config);
          setServerMapLayout((current) => sameRoomLayout(current, incomingLayout) ? current : incomingLayout);
          // Unsaved work stays as it is; only the owners of desks are taken over, because they are nobody's edit.
          mapEditor.receive(incomingLayout, state.configVersion);
          furnitureEditor.receive(incomingLayout.props);
          void refreshDesksRef.current();
        }, OFFICE_MAP_APPLY_WINDOW_MS);
        officeMapSchedulerRef.current = officeMapScheduler;
        const receiveMap = (payload: unknown) => {
          const state = readOfficeMapMessage(payload);
          if (!state || state.desksVersion < mapServerVersionRef.current) return;
          editors.receiveLayoutKind(readOfficeLayoutKind(state.config)!, connectionOfficeId);
          lastServerMapRef.current = state;
          recordMapServerVersion(state.desksVersion);
          // Every layout change rebuilds the 3D scene, so a burst of saves is applied
          // once per window and an update that changes nothing keeps the old layout.
          officeMapScheduler.push({ state, desksVersion: state.desksVersion });
        };
        const mapLoader = new OfficeMapLoader({ load: loadOfficeMap(endpoint, connectionOfficeId), known: () => lastServerMapRef.current?.revision, apply: receiveMap, askOverLine: () => room.send("request-office-map", {}) });
        stopMapLoader = () => mapLoader.stop();
        room.onMessage("office-map", receiveMap);
        room.onMessage(MAP_REVISION_EVENT, (payload: unknown) => mapLoader.announced(payload));
        room.onMessage(SERVER_VERSION_EVENT, (payload: unknown) => { void appUpdate.serverVersion(payload); });
        /** The right to edit ended while somebody was building. The work stays in this browser and is offered next time. */
        const stopEditing = (editor: { opened(): boolean; isDirty(): boolean; close(keep: boolean): void; setNote(note: string): void }) => {
          if (!editor.opened()) return false;
          if (editor.isDirty()) editor.setNote(EDITOR_WORDS.rightsLost);
          editor.close(true);
          return true;
        };
        room.onMessage(OFFICE_ROLE_EVENT, (payload: unknown) => {
          if (!isOfficeRoleChange(payload)) return;
          const { role } = payload;
          setActiveOffice(office => office && { ...office, role });
          setOffices(list => list.map(office => office.id === connectionOfficeId ? { ...office, role } : office));
          if (role !== "user") return;
          stopEditing(mapEditor);
          stopEditing(furnitureEditor);
        });
        room.onMessage("platform-features", (payload: unknown) => {
          if (typeof payload !== "object" || payload === null || !("mapEditing" in payload) || !("propEditing" in payload)
            || typeof payload.mapEditing !== "boolean" || typeof payload.propEditing !== "boolean") return;
          if (!payload.mapEditing && stopEditing(mapEditor)) setFeatureDisabledDialog("mapEditing");
          if (!payload.propEditing && stopEditing(furnitureEditor)) setFeatureDisabledDialog("propEditing");
        });
        // A props-only save arrives as a small patch. If it does not fit what this client
        // holds (a missed version), ask the server for the full map instead of guessing.
        room.onMessage("props-changed", (payload: unknown) => {
          const outcome = resolvePropsPatch(lastServerMapRef.current, payload);
          if (outcome.kind === "stale") return;
          if (outcome.kind === "resync") { mapLoader.announced(payload); return; }
          lastServerMapRef.current = outcome.next;
          officeMapScheduler.push({ state: outcome.next, desksVersion: outcome.next.desksVersion ?? mapServerVersionRef.current });
        });
        room.onMessage("map-edit-lock-result", (payload: unknown) => {
          setMapEditLockRequestPending(false);
          if (typeof payload !== "object" || payload === null || !("granted" in payload)) return;
          if (payload.granted === true) {
            const lease = mapEditorLock.grant(room);
            if (mapEditor.showing()) { mapEditorLock.own(lease); return; } // The line came back and the draft is still open.
            if (activeOfficeRef.current) void loadMapForEditing(activeOfficeRef.current);
            else mapEditorLock.release();
            return;
          }
          const editor = "editorUsername" in payload && typeof payload.editorUsername === "string" ? payload.editorUsername : null;
          const message = "error" in payload && typeof payload.error === "string"
            ? payload.error
            : editor ? EDITOR_WORDS.editorBusy(personNameRef.current(editor)) : "Somebody is editing the map now.";
          if (message.includes("Map editing is disabled platform-wide")) setFeatureDisabledDialog("mapEditing");
          else if (mapEditor.opened() && editor) mapEditor.setNote(EDITOR_WORDS.lockLost(personNameRef.current(editor)));
          else if (editor) ui.tell(["edit.busy", { name: personNameRef.current(editor) }], { problem: true });
          else setLobbyError(message);
        });
        room.onMessage("media-zone", (payload: unknown) => {
          if (typeof payload !== "object" || payload === null || !("zoneId" in payload)) return;
          const zoneId = typeof payload.zoneId === "string" ? payload.zoneId : null;
          const kind = "kind" in payload && payload.kind === "meeting" ? "meeting" : "private";
          meetingZoneActiveRef.current = Boolean(zoneId && kind === "meeting");
          privateZoneIdRef.current = zoneId && kind === "private" ? zoneId : null;
          setMeetingZoneActive(Boolean(zoneId && kind === "meeting"));
          setActiveCameraRoomKey(zoneId ?? "lobby");
          setMeetingZoneId(zoneId && kind === "meeting" ? zoneId : null);
          setPrivateZoneId(zoneId && kind === "private" ? zoneId : null);
        });
        room.onMessage("proximity", (payload: unknown) => {
          if (typeof payload !== "object" || payload === null || !("sessionIds" in payload) || !Array.isArray(payload.sessionIds)) return;
          nearbySessionIdsRef.current = new Set(payload.sessionIds.filter((id): id is string => typeof id === "string"));
          voiceAudience.refresh();
          if (room.state) applyState(room.state);
        });
        room.onMessage("proximity-group", (payload: unknown) => {
          if (typeof payload !== "object" || payload === null || !("groupId" in payload)) return;
          const groupId = typeof payload.groupId === "string" ? payload.groupId : null;
          proximityGroupIdRef.current = groupId;
        });
        room.onMessage("ghost-mode-status", (payload: unknown) => {
          if (typeof payload !== "object" || payload === null || !("enabled" in payload) || typeof payload.enabled !== "boolean") return;
          const sessionId = "sessionId" in payload && typeof payload.sessionId === "string" ? payload.sessionId : room.sessionId;
          setGhostSessionIds((previous) => {
            const next = new Set(previous);
            if (payload.enabled) next.add(sessionId);
            else next.delete(sessionId);
            return next;
          });
        });
        room.onMessage("ghost-mode-hint", () => {
          ui.tell(["way.ghost"]);
        });
        room.onMessage("private-zone", (payload: unknown) => {
          if (typeof payload !== "object" || payload === null || !("zoneId" in payload)) return;
          const zoneId = typeof payload.zoneId === "string" ? payload.zoneId : null;
          privateZoneIdRef.current = zoneId;
          setPrivateZoneId(zoneId);
        });
        room.onMessage("vehicle-interact-status", (payload: unknown) => {
          if (typeof payload !== "object" || payload === null || !("status" in payload) || typeof payload.status !== "string") return;
          if (payload.status === "entered") ui.tell(["ride.driving"]);
          else ui.tell([payload.status === "occupied" ? "ride.occupied" : "ride.closer"], { problem: true });
        });
        room.onMessage(JOURNEY_STATUS_EVENT, journeys.receive);
        room.onMessage(SEAT_OFFER_EVENT, journeys.receiveSeat);
        room.onMessage(MOVED_ASIDE_EVENT, (payload: unknown) => {
          if (!isMovedAside(payload)) return;
          ui.tell([payload.why === "placed" ? "way.placed" : "way.freed"]);
        });
        room.onMessage("vehicle-exited", () => {
          if (connectionUsername) window.localStorage.removeItem(`gammyverse.vehicle.${connectionUsername}`);
        });
        room.onStateChange(applyState);
        if (room.state) applyState(room.state);
        room.send("request-spatial-state");

        const voiceConnection = voiceThroughConnection(voiceHold, voiceAudience, () => voiceSessionRef.current, () => {
          meetingZoneActiveRef.current = false;
          privateZoneIdRef.current = null;
          setPrivateZoneId(null);
          voiceTargetRef.current = null;
          setMeetingZoneActive(false);
          proximityGroupIdRef.current = null;
        });
        tellOfficeAgain(voiceSessionRef.current, [liveKitRoomRef.current, privateLiveKitRoomRef.current, proximityLiveKitRoomRef.current], reportVoiceActivity);
        room.onDrop((code, reason) => {
          console.info(DROP_EVENT_LABEL, { roomId: room.roomId, sessionId: room.sessionId, code, reason });
          if (disposed) return;
          reconnectingRef.current = true;
          voiceConnection.lost();
          setStatus("reconnecting");
          setConnectionProblem(null);
        });
        room.onReconnect(() => {
          if (disposed) return;
          reconnectingRef.current = false;
          inputSendGateRef.current = new InputSendGate();
          voiceConnection.returned();
          room.send("request-spatial-state");
          appUpdate.check();
          setStatus("connected"); setEnteredOfficeId(connectionOfficeId);
        });
        room.onLeave((code, reason) => {
          console.info(LEAVE_EVENT_LABEL, { roomId: room.roomId, sessionId: room.sessionId, code, reason });
          mapEditorLock.left(room);
          if (disposed) return;
          lineEnded = true;
          stopMapLoader?.();
          const voiceGoesOn = voiceConnection.ended(code);
          reconnectingRef.current = false;
          if (!voiceGoesOn) {
            meetingZoneActiveRef.current = false;
            privateZoneIdRef.current = null;
            setPrivateZoneId(null);
            setMeetingZoneActive(false);
          }
          setFollowing(null);
          setFollowAlerts([]);
          nearbySessionIdsRef.current.clear();
          peopleSignatureRef.current = "";
          roomRef.current = null;
          setMapEditLockRequestPending(false);
          // An open editor stays open with its work. The new line asks for the right to edit again (see below).
          officeLost(endOfClose(code), messageOfClose(code, reason));
        });
        // The server closes the line after an error, so onLeave decides what happens next.
        room.onError((code, message) => console.info("office.connection.error", { roomId: room.roomId, code, message }));

        inputTimer = window.setInterval(() => {
          if (roomRef.current !== room) return;
          sendHeldMovement();
        }, INPUT_HEARTBEAT_INTERVAL_MS);
      } catch (cause) {
        if (disposed) return;
        const end = endOfFailedJoin(cause);
        officeLost(end, messageOfFailedJoin(end, cause));
      }
    };

    void connect();
    return () => {
      disposed = true;
      disposeReconnection?.();
      stopMapLoader?.();
      if (inputTimer !== undefined) window.clearInterval(inputTimer);
      sendHeldMovementRef.current = () => {};
      lockedMovementRef.current = null;
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pagehide", persistCurrentOfficePosition);
      persistCurrentOfficePosition();
      officeMapSchedulerRef.current?.cancel();
      officeMapSchedulerRef.current = null;
      const room = roomRef.current;
      roomRef.current = null;
      if (room?.connection.isOpen) void room.leave();
      else room?.onLeave.invoke(CONSENTED_CLOSE_CODE);
      reconnectingRef.current = false;
    };
  }, [client, connectionAttempt, authReady, connectionUsername, connectionOfficeId, hasCharacter]);

  const officePathRef = useRef(window.location.pathname);
  if (activeOffice && window.location.pathname.includes(activeOffice.id)) officePathRef.current = `${window.location.pathname}${window.location.search}`;
  // After an undo the framed thing may be gone.
  const framedPropId = (mapEditMode ? officeMapLayout?.props ?? NO_PROPS : modifyPropsDraft).some((prop) => prop.id === selectedModifyPropId) ? selectedModifyPropId : null;
  /** People are shown by the name they chose, not by their sign-in name. */
  const personNameRef = useRef((username: string) => username);
  personNameRef.current = (username) => [...playersRef.current.values()].find((player) => player.username === username)?.displayName || username;
  useEffect(() => {
    if (mapEditMode && mapLook.view === "2d") mapEditor.setNote(EDITOR_WORDS.switchedTo3d);
  }, [mapEditMode]);
  // In the office there is no page for these sentences: the frame says that it did not work.
  useEffect(() => {
    if (!activeOffice || !lobbyError || mapEditMode) return;
    ui.tell(["media.failed"], { problem: true });
    setLobbyError(null);
  }, [activeOffice, lobbyError, mapEditMode, ui.tell]);
  const displayedOfficeMapLayout = useMemo(
    () => modifyPropsOpen && officeMapLayout ? { ...officeMapLayout, props: modifyPropsDraft } : officeMapLayout,
    [modifyPropsOpen, officeMapLayout, modifyPropsDraft],
  );

  if (resetLinkToken) return <PasswordResetPage endpoint={endpoint} token={resetLinkToken} onStay={() => leaveAddress()} onForgot={() => leaveAddress(FORGOT_ROUTE)}
    onSignIn={(username) => { if (username) rememberSignedIn(false); setSignInName(username); setAuthMode("login"); leaveAddress(); }} />;
  if (!authReady) return <EntryWait label={say("who.opening")} state={accountLoad.state} onTryNow={accountLoad.tryNow} />;

  const sessionEndedPrompt = authUser && <SessionEndedPrompt endpoint={endpoint} username={authUser.username} onEnded={() => void voiceSessionRef.current?.setMuted(true)} onRestored={() => voiceSessionRef.current?.reconnect()} />;
  if (!authUser) {
    const authCard = (invitation: string | null) => <AuthCard key={signInName} endpoint={endpoint} mode={authMode} onModeChange={setAuthMode} invitation={invitation} username={signInName} busy={authBusy}
      onForgot={(username) => { setSignInName(username); setEntryNotice(null); window.history.pushState(null, "", FORGOT_ROUTE); setRoutePath(FORGOT_ROUTE); }} onSubmit={submitAuth} />;
    return <EntryPage>
      {entryNotice && <EntryNoticeBox notice={entryNotice} onClose={() => setEntryNotice(null)} />}
      {normalizedRoutePath === GOOGLE_SIGNUP_ROUTE
        ? <GoogleSignupPage endpoint={endpoint} onSignedIn={(user) => { completeSignIn(user as AuthUser); const next = takeEntryRoute(browserSessionStorage()) ?? "/"; window.history.replaceState(window.history.state, "", next); setRoutePath(next); }} />
        : normalizedRoutePath === FORGOT_ROUTE ? <ForgotPasswordPage endpoint={endpoint} username={signInName} onBack={(username) => { setSignInName(username); leaveAddress(); }} />
        : entryLink ? <InvitationGate key={routePath} endpoint={endpoint} link={entryLink} onSignIn={() => { setAuthMode("login"); leaveAddress(); }}>{authCard}</InvitationGate>
        : authCard(null)}
    </EntryPage>;
  }

  // Without a character the office refuses everybody, also the people who look after GAMVerse; their own pages work without one.
  if (!authUser.characterId && !maintainerPortal) return <FirstFigure endpoint={endpoint} shown={characterDraft ?? DEFAULT_CHARACTER_ID} chosen={characterDraft} busy={characterBusy} error={characterError} maintainer={authUser.role === "maintainer"} onChoose={setCharacterDraft} onGoOn={() => void saveCharacter()} />;

  const checkedOffice = activeOffice ?? pendingOfficeEntry?.office;
  const deviceCheck: DeviceCheckProps = { line: checkedOffice && { place: { endpoint, officeId: checkedOffice.id }, inTalk: voiceConnected || privateVoiceConnected || proximityVoiceConnected }, camera: cameraDeviceId, mic: audioDevicePreferences.inputDeviceId, speaker: audioDevicePreferences.outputDeviceId, background: cameraBackgroundMode, lessNoise: noiseReductionEnabled, noiseFallback, micOn: microphoneFacts.held, micInUse: microphoneCare.inUse,
    onDevice: (kind, id) => (kind === "mic" ? switchMicrophoneDevice : kind === "camera" ? switchCameraDevice : switchSpeakerDevice)(id), onBackground: changeCameraBackgroundMode, onLessNoise: updateNoiseReductionPreference };
  const settingsDialog = settingsPart && <SettingsWindow part={settingsPart} onPart={setSettingsPart} onClose={() => setSettingsPart(null)} devices={deviceCheck}
    idle={{ on: idleAnimationsEnabled, change: updateIdleAnimationsEnabled }} power={{ on: powerSaverEnabled, change: updatePowerSaverEnabled }} skipWayIn={{ on: skipOfficePrejoin, change: updateSkipOfficePrejoin }}
    account={<>{googleHasPassword !== false && <Button wide="start" icon="lock" word={say("pass.change")} onPress={() => setChangePasswordOpen(true)} />}<SignInMethods endpoint={endpoint} onStatus={handleGoogleStatus} onReauth={() => { setSettingsPart(null); returnToSignIn({ kind: "otherPassword" }); }} notice={settingsReturn?.notice ?? null} initialError={settingsReturn?.error ?? null} /></>} />;

  const passwordDialog = changePasswordOpen && <PasswordDialog<AuthUser> endpoint={endpoint} username={authUser.username} onChanged={setAuthUser} onClose={() => setChangePasswordOpen(false)} />;

  const manageOfficeDialog = managingOffice && <ManageOfficeDialog key={managingOffice.id} endpoint={endpoint} office={managingOffice} username={authUser.username} onClose={() => setManagingOffice(null)} onInvited={() => void reloadOffices()}
          onMapChanged={() => { if (activeOffice?.id === managingOffice.id) { reloadVisibleMap(); roomRef.current?.send("request-office-map", {}); } }}
          onLocate={activeOffice?.id === managingOffice.id ? point => { mapControlsRef.current.show("2d"); locateRequestRef.current = { center: point, requestId: performance.now() }; setManagingOffice(null); } : undefined}
          onChange={(changed) => { setManagingOffice(changed); setOffices((current) => current.map((office) => office.id === changed.id ? changed : office)); setActiveOffice((open) => open?.id === changed.id ? changed : open); }}
          onDeleted={(officeId, warning) => { setEntryNotice({ kind: "officeDeleted", title: say("notice.officeDeleted.named", { name: managingOffice.name }), more: warning }); setOffices((current) => current.filter((office) => office.id !== officeId)); if (activeOffice?.id === officeId || localStorage.getItem("gammyverse.activeOfficeId") === officeId) clearSelectedOffice(); setManagingOffice(null); }} />;

  if (diagnosticsPage) return <MaintainerDiagnosticsPage endpoint={endpoint} allowed={authUser.role === "maintainer"} />;

  if (!activeOffice) {
    const notice = entryNotice && <EntryNoticeBox notice={entryNotice} onClose={() => setEntryNotice(null)} />, openCreation = () => { setLobbyError(null); setCreateOfficeDialogOpen(true); };
    return <>
      <CoveredPage className="e-page k-area" cover={initialLobbyLoading && <EntryWait label={say("lobby.opening")} state={officesLoad.state} onTryNow={officesLoad.tryNow} />}>
        <EntryTop>{!pendingOfficeEntry && !maintainerPage && <Button icon="help" word={say("lobby.help")} onPress={() => setGuideOpen(true)} />}<Button icon="person" word={say("lobby.account")} onPress={() => setAccountOpen(true)} /></EntryTop>
        {pendingOfficeEntry ? <WayIn office={pendingOfficeEntry.office.name} devices={deviceCheck} skip={skipOfficePrejoin} busy={lobbyBusy} error={lobbyError && serverText(lobbyError)} onSkip={setSkipOfficePrejoin} onBack={cancelPendingOfficeEntry} onGo={continueIntoPendingOffice} />
        : maintainerPage && !meetingLinkOfficeId ? <section className="lobby-content">
          {notice}
          <MaintainerWorkspaceNav section={maintainerSection} />
          {maintainerSection === "overview" && <>
            <MaintainerSystemPanel endpoint={endpoint} view="overview" />
            <nav className="maintainer-workspace-shortcuts" aria-label="Platform management shortcuts">
              <a className="maintainer-workspace-shortcut" href="/maintainer/offices"><span><strong>Offices & people</strong><small>Browse offices, manage accounts, and review activity.</small></span><span aria-hidden="true">›</span></a>
              <a className="maintainer-workspace-shortcut" href="/maintainer/platform"><span><strong>Platform controls</strong><small>Choose which editing tools are available.</small></span><span aria-hidden="true">›</span></a>
            </nav>
          </>}
          {maintainerSection === "platform" && <MaintainerSystemPanel endpoint={endpoint} view="platform" onOfficeCreationChange={officeCreationAvailability.update} />}
          {maintainerSection === "offices" && <>
            <div className="maintainer-offices-actions"><p>Browse and manage workspaces, members, and platform activity.</p><CreateOfficeButton enabled={officeCreationAvailability.enabled} busy={lobbyBusy} onClick={openCreation} /></div>
            <LobbyDirectory endpoint={endpoint} username={authUser.username} maintainer={true}
              officesRevision={offices} invitesRevision={invites} busy={lobbyBusy} inviteToken={inviteLinkToken}
              resetUrls={resetUrls} onEnter={selectOffice} onManage={setManagingOffice} onOfficesChanged={() => void reloadOffices()}
              onShareOffice={officeShare.open} onAccept={(inviteId) => void acceptInvite(inviteId)} onResetLink={issueResetLink} />
          </>}
          {lobbyError && <p className="auth-error" role="alert">{lobbyError}</p>}
        </section>
        : <OfficeLobby endpoint={endpoint} username={authUser.username} officesRevision={offices} invitesRevision={invites} busy={lobbyBusy} error={createOfficeDialogOpen ? null : lobbyError && serverText(lobbyError)} creation={officeCreationAvailability.enabled} guide={guideOpen} onGuideClosed={() => setGuideOpen(false)}
          onEnter={selectOffice} onManage={setManagingOffice} onShareOffice={officeShare.open} onOfficesChanged={() => void reloadOffices()} onAccept={(inviteId) => void acceptInvite(inviteId)} onCreate={openCreation}>{notice}</OfficeLobby>}
      </CoveredPage>
      {createOfficeDialogOpen && <CreateOfficeDialog creationEnabled={officeCreationAvailability.enabled} name={officeName} totalPeople={generatorTotalPeople} teamCount={generatorTeamCount} teamNames={generatorTeamNames} teamNamesValid={createOfficeTeamNamesValid}
        peoplePerTeam={createOfficePeoplePerTeam} inputsValid={createOfficeInputsValid} mapKind={newOfficeMapKind} busy={lobbyBusy} error={lobbyError && serverText(lobbyError)}
        onNameChange={setOfficeName} onTotalPeopleChange={(people) => { setGeneratorTotalPeople(people); setChosenTeamCount((count) => keptTeamCount(people, count)); }} onTeamCountChange={setChosenTeamCount} onTeamNameChange={(index, value) => setWrittenTeamNames(generatorTeamNames.map((name, nameIndex) => nameIndex === index ? value : name))} onMapKindChange={setNewOfficeMapKind}
        onSubmit={() => void createOfficeAction()} onClose={() => setCreateOfficeDialogOpen(false)} />}
      {accountOpen && <AccountDialog name={authUser.nickname || authUser.username} username={authUser.username} maintainer={authUser.role === "maintainer"} install={pwaInstall} password={googleHasPassword !== false} onClose={() => setAccountOpen(false)}
        onName={() => { setAccountOpen(false); setProfileDialogOpen(true); }} onPassword={() => { setAccountOpen(false); setChangePasswordOpen(true); }} onSettings={() => { setAccountOpen(false); setSettingsPart("screen"); }} onSignOut={() => { setAccountOpen(false); leaveGuard.ask(signOut.request); }} />}
      {settingsDialog}{signOut.dialog}{officeShare.dialog}{profileDialog}{passwordDialog}{manageOfficeDialog}
      {sessionEndedPrompt}
    </>;
  }

  const selectedVoiceConnected = voiceConnected || privateVoiceConnected || proximityVoiceConnected;
  const selectedMicMuted = voiceMuted;
  const activeDeskZoneId = privateZoneId ?? selectedDeskZoneId;
  const activeDeskZone = activeDeskZoneId ? officeMapLayout?.zones.find((zone) => zone.id === activeDeskZoneId && zone.kind === "private") ?? null : null;
  const canClaimAnyDesk = status === "connected" && !deskClaimBusy && !officeDesks.ownDesk;
  const previewCharacterId = characterDraft ?? authUser.characterId ?? DEFAULT_CHARACTER_ID;
  const previewCharacter = figureDetails(previewCharacterId, personalAvatarModels);
  const setGhostMode = (enabled: boolean) => {
    if (enabled && appPausedRef.current) return;
    roomRef.current?.send("ghost-mode", { enabled });
  };

  const openConversations = () => {
    stopHeldMovement();
    sendHeldMovementRef.current();
    setConversationsOpen(true);
  };
  /** The sentence for something that the browser or the server refused. */
  const orSay = (work: Promise<unknown>, text: Said) => { void work.catch(() => ui.tell(text, { problem: true })); };
  const copyLink = (url: string) => { void navigator.clipboard.writeText(url).then(() => ui.tell(["done.linkCopied"]), () => ui.tell(["media.failed"], { problem: true })); };
  const leaveOffice = () => leaveGuard.ask(() => {
    meetingZoneActiveRef.current = false;
    const room = roomRef.current;
    roomRef.current = null;
    clearSelectedOffice();
    voiceSessionRef.current?.dispose();
    proximityGroupIdRef.current = null;
    void room?.leave();
  });
  const liveRoom = status === "connected" ? roomRef.current : null;
  const entering = enteredOfficeId !== activeOffice.id;
  return (<>
    <CoveredPage cover={entering && <OfficeEntryWait key={activeOffice.id} name={activeOffice.name} status={status} problem={connectionProblem} onAction={onConnectionAction} />}
      className={`app-shell office-experience${status === "connected" || status === "connecting" ? "" : " office-line-lost"}${eyeLevel ? " is-eye-level" : ""}`}>
      <OfficeStage key={activeOffice.id} ui={ui} endpoint={endpoint} office={activeOffice} user={authUser} editing={mapEditMode}
        furnishing={!modifyPropsOpen || !officeMapLayout ? null : {
          editor: furnitureEditor, inHand, pickedId: framedPropId, refused: modifyPropsError, take: choosePlacement, pick: setSelectedModifyPropId, turn: rotateOfficeProp, oneMore: duplicateOfficeProp, remove: deleteOfficeProp,
          leave: (then) => leaveGuard.ask(() => { furnitureEditor.close(); then?.(); }),
        }}
        map={<WorldCanvas activeRoomKey="lobby" cameraRoomKey={activeCameraRoomKey} playersRef={playersRef} localSessionIdRef={localSessionIdRef} proximityGroupIdRef={proximityGroupIdRef} headingIntentRef={headingIntentRef} localPetIdRef={localPetIdRef} controlsRef={mapControlsRef} freeBoxRef={freeBoxRef} onLookChange={setMapLook} onFirstPersonChange={setEyeLevel} selectedPlayerId={people.find(([, person]) => person.username === ui.chosen)?.[0] ?? null} speakingUsernamesRef={speakingUsernamesRef} heldKeysRef={heldKeysRef} cameraYawRef={cameraYawRef} cameraBehindCharacterRef={cameraBehindCharacterRef} firstPersonViewRef={firstPersonViewRef} map2dDecorationsRef={social.decorationsRef} map2dViewRef={map2dViewRef} locateRequestRef={locateRequestRef} travelDestination={journeys.view.destination} propsConfigVersion={modifyPropsOpen ? modifyPropsVersion : mapPropsConfigVersion} roomLayout={displayedOfficeMapLayout} deskClaimingZoneId={deskClaimingZoneId} currentPrivateZoneId={privateZoneId} inboundAudioMuted={headphonesOff || availabilityPolicy(userStatus).suppressInterruptions} appPaused={deskManagerOpen || conversationsOpen || Boolean(social.interaction)} idleAnimationsEnabled={idleAnimationsEnabled} powerSaverEnabled={powerSaverEnabled} ghostSessionIds={ghostSessionIds} mapEditMode={mapEditMode} selectedMapZoneId={selectedMapZoneId} buildMode={modifyPropsOpen || mapTool === "outside"} previewSet={modifyPropsOpen && placingSet ? placingSetPlan : undefined} selectedAsset={mapTool === "outside" ? selectedMapBuildingAsset : selectedModifyPropAsset} selectedMapItemId={framedPropId} onPlaceProp={(asset, position) => mapEditMode ? placeMapBuilding(asset, position) : placingSet ? placeOfficeSet(position) : placeOfficeProp(asset, position)} onPlacementComplete={() => { if (!mapEditMode) { if (!placingSet) setInHand(EMPTY_HAND); } else if (ROOM_PROP_CATALOG.find((item) => item.asset === selectedMapBuildingAsset)?.editorRole !== "map-component") setSelectedMapBuildingAsset(null); }} onMoveProp={(id, position) => mapEditMode ? moveMapBuilding(id, position) : moveOfficeProp(id, position)} onRotateProp={(id) => mapEditMode ? rotateMapBuilding(id) : rotateOfficeProp(id)} onDeleteProp={(id) => mapEditMode ? deleteMapBuilding(id) : deleteOfficeProp(id)} onSelectMapItem={selectMapItem} onSelectMapItems={selectMapItems} selectedMapItemIds={extraSelectedPropIds} spawnPlacementMode={mapTool === "entrance"} onMoveSpawnPoint={(position) => void saveMapSpawnPoint(position)} zoneDrawing={mapTool === "drawRoom"} onZoneAreaDrawn={(area) => { setNewRoom(planOf(area)); setMapTool(null); setLobbyError(null); }} onSelectDeskZone={(zoneId) => setSelectedDeskZoneId(zoneId)} onSelectMapZone={(zoneId) => setSelectedMapZoneId(zoneId)} onClaimDeskZone={(zoneId) => void claimDeskZone(zoneId)} canClaimDesk={canClaimAnyDesk} blasterEventsRef={blasterEventsRef} jumpStartedAtRef={jumpStartedAtRef} onJump={() => roomRef.current?.send("jump", true)} onBlasterShot={(shot) => { if (!appPausedRef.current) roomRef.current?.send("blaster-shot", shot); }} onWeaponEquip={(weaponId) => { if (!appPausedRef.current) roomRef.current?.send("weapon-equip", weaponId); }} onVehicleInteract={(vehicleId, propId) => { if (!appPausedRef.current) roomRef.current?.send("vehicle-interact", vehicleId ? { vehicleId, propId } : ""); }} onAutoMove={destination => { if (!appPausedRef.current) journeys.toPlace(destination); }} onSelectPlayer={(sessionId) => { const player = playersRef.current.get(sessionId); if (player?.presence === "online") ui.person(player.username); }} onGhostModeChange={setGhostMode} />}
        speech={<OfficeSpeech social={social} room={liveRoom as unknown as ChatTransport | null} endpoint={endpoint} officeId={activeOffice.id} username={authUser.username} sessionKey={localSessionIdRef.current} line={onAir.line} remoteAudio={remoteAudio.output} voiceHeld={voiceHold.active} />}
        line={{ status, problem: connectionProblem, nextTryAtMs: rejoin.nextTryAtMs, room: liveRoom as unknown as (ChatTransport & { sessionId: string }) | null, mySession: localSessionIdRef.current }}
        here={people} playersRef={playersRef} mySessionRef={localSessionIdRef} myStatus={userStatus} saveProblem={availability.error !== null} layout={displayedOfficeMapLayout} seats={meetingRoomCapacities}
        voiceZoneId={meetingZoneId ?? privateZoneId} doorZoneId={zonePrivacyTargetId}
        desk={{ myZoneId: officeDesks.ownDesk?.zoneId ?? null, freeZoneId: activeDeskZone && !activeDeskZone.ownerUsername && canClaimAnyDesk ? activeDeskZone.id : null, news: deskAssignmentNotice.notice !== null, problem: deskClaimError !== null }}
        conversations={officeConversations} journeys={journeys} following={following} followers={followAlerts} waves={waves.waves} social={social} air={onAir.air} recording={meetingRecording} viewer={remoteMediaViewer}
        voice={{ connected: selectedVoiceConnected, ...voiceLine, micAfterLoss: officeVoice.microphoneAfterLoss, reconnecting: voiceReconnecting, held: voiceHold.active && selectedVoiceConnected, mic: !selectedMicMuted, micFacts: microphoneFacts, micInUse: microphoneCare.inUse, camera: cameraEnabled, screen: myScreen, own: localPreviewTiles, notice: voiceMediaNotice, error: voiceError, headphonesOff, soundBlocked: remoteAudio.blocked, loudnessOf: (username) => participantAudioLevels.get(username.toLocaleLowerCase()) ?? 1 }}
        devices={{ camera: cameraDeviceId, mic: audioDevicePreferences.inputDeviceId, speaker: audioDevicePreferences.outputDeviceId, background: cameraBackgroundMode, lessNoise: noiseReductionEnabled }}
        invite={officeShare} look={mapLook} throughEyes={eyeLevel} walkPad={<WalkPad turns={eyeLevel} heldKeysRef={heldKeysRef} onChange={() => sendHeldMovementRef.current()} off={status !== "connected"} />} google={googleHasPassword === false} mayInstall={pwaInstall.canInstall}
        acts={{
          send: (event, payload) => roomRef.current?.send(event, payload), air: onAir.line.send, journeys, meet: meetOffers, waves, copyRoomLink: (zone) => copyLink(createMeetingRoomUrl(window.location.origin, activeOffice.id, zone)),
          voice: {
            mic: (on) => { if (!on) microphoneCare.pressedOff(); void voiceSessionRef.current?.setMuted(!on); }, camera: (on) => { void switchCamera(on); }, share: (on) => myScreen.act(on ? "again" : "stop"), ownScreen: myScreen.act, hearOthers: (on) => { if (on === headphonesOff) toggleHeadphones(); },
            again: () => voiceSessionRef.current?.reconnect(), unlock: () => remoteAudio.output.unlock(), loudness: setParticipantAudioLevel, turnOff: (what, person) => { void moderateVoiceMedia(what, person); },
            helpMic: microphoneActs(microphoneCare, { turn: (on) => voiceSessionRef.current?.setMuted(!on), use: switchMicrophoneDevice, openSettings: () => ui.open("settings") }),
            forgetTrouble: () => { setVoiceError(null); setVoiceMediaNotice(null); }, leaveMicOff: () => { officeVoice.intent.dismiss(); microphoneCare.pressedOff(); },
          },
          desks: { goToMine: returnToDesk, take: (zone) => { void claimDeskZone(zone); }, giveBack: () => { if (officeDesks.ownDesk) void unclaimDeskZone(officeDesks.ownDesk.zoneId).then((done) => { if (done) ui.tell(["desk.givenBack"]); }); }, forgetNews: deskAssignmentNotice.dismiss },
          map: {
            show: (view) => mapControlsRef.current.show(view), zoom: (step) => mapControlsRef.current.zoom(step), backToMe: () => mapControlsRef.current.backToMe(), stayBehindMe: (on) => mapControlsRef.current.stayBehindMe(on),
            locate: (sessionId) => { locateRequestRef.current = { sessionId, requestId: performance.now() }; }, free: (box) => { freeBoxRef.current = box; },
          },
          devices: {
            choose: (kind, id) => orSay((kind === "mic" ? switchMicrophoneDevice : kind === "camera" ? switchCameraDevice : switchSpeakerDevice)(id), ["media.deviceFailed"]),
            background: (mode) => orSay(changeCameraBackgroundMode(mode), ["media.behindFailed"]), lessNoise: updateNoiseReductionPreference, playSound: () => orSay(playTrialSound(audioDevicePreferences.outputDeviceId), ["media.deviceFailed"]),
          },
          invite: { make: (kind) => { void officeShare.make(activeOffice, kind); }, copy: () => { if (officeShare.link) copyLink(officeShare.link); } },
          app: {
            saveStatus: (next) => { void availability.save(next); }, rejoin: () => onConnectionAction("tryNow"), leave: leaveOffice, otherOffice: () => leaveGuard.ask(() => clearSelectedOffice()),
            furnish: () => { void enterModifyPropsMode(); }, notes: () => setMeetingNotesOpen(true), lookAfterSystem: () => leaveGuard.ask(() => window.location.assign("/maintainer")),
            run: (tool) => { if (tool === "map") void enterMapEditMode(activeOffice); else if (tool === "desks") setDeskManagerOpen(true); else setManagingOffice(activeOffice); },
            tool: (tool) => { if (tool === "talks") openConversations(); else if (tool === "links") officeShare.open(activeOffice); else setSettingsPart(tool === "permissions" ? "permissions" : tool === "connection" ? "sound" : "screen"); },
            account: (tool) => {
              if (tool === "name") setProfileDialogOpen(true);
              else if (tool === "notes") setMeetingNotesOpen(true);
              else if (tool === "install") void pwaInstall.promptInstall();
              else if (tool === "signOut") leaveGuard.ask(signOut.request);
              else if (tool === "figure") { setCharacterDraft(authUser.characterId ?? DEFAULT_CHARACTER_ID); setCharacterDialogInitialPetId(activePetId); setCharacterDialogOpen(true); }
              else setSettingsPart("account");
            },
          },
        }} />
      <OfficeSocialOverlay social={social} />
      {conversationsOpen && <TalksDialog model={officeConversations} connected={status === "connected"} onClose={() => setConversationsOpen(false)}
        onApproach={(id) => { journeys.ask(null, (requestId) => publicConversations.approach(id, requestId)); }} />}
      {blasterHitNotice !== null && <div className="blaster-hit-feedback" key={blasterHitNotice} aria-hidden="true" />}
      {characterDialogOpen && <FigureDialog endpoint={endpoint} shown={{ id: previewCharacterId, ...previewCharacter }} draft={characterDraft} current={authUser.characterId ?? DEFAULT_CHARACTER_ID} pet={activePetId}
        own={personalAvatarModels} ownBusy={personalModelsBusy} ownError={personalModelsError} adding={avatarUploadBusy} error={characterError} saving={characterBusy} changed={Boolean(characterDraft) && (characterDraft !== authUser.characterId || activePetId !== characterDialogInitialPetId)}
        onChoose={setCharacterDraft} onAdd={(event) => void uploadPersonalAvatar(event)} onRemove={(model) => void removePersonalAvatar(model)} onPet={choosePet} onClose={() => closeCharacterDialog()} onSave={() => { if (characterDraft === authUser.characterId) closeCharacterDialog(); else void saveCharacter(); }} />}

      {settingsDialog}{signOut.dialog}{officeShare.dialog}{manageOfficeDialog}

      {passwordDialog}

      {mapEditMode && officeMapLayout && <MapEditing editor={mapEditor} layout={officeMapLayout} map={mapDimensions} tool={mapTool} plan={newRoom} roomId={selectedMapZoneId} inHand={selectedMapBuildingAsset} thingId={selectedModifyPropId} problem={lobbyError}
        onTool={setMapTool} onPlan={setNewRoom} onRoom={setSelectedMapZoneId} onTake={setSelectedMapBuildingAsset} onThing={setSelectedModifyPropId} onDeleteThing={deleteMapBuilding} onProblem={setLobbyError} onLeave={() => leaveGuard.ask(() => mapEditor.close())} />}

      {deskManagerOpen && <DeskManagerDialog context={{ endpoint, officeId: activeOffice.id, username: authUser.username,
        sessionKey: status === "connected" ? roomRef.current?.sessionId ?? null : null, configVersion: mapServerVersion }}
        room={status === "connected" ? roomRef.current : null}
        officeName={activeOffice.name} onClose={() => setDeskManagerOpen(false)} onChanged={() => void officeDesks.refresh()} />}
      {meetingNotesOpen && <MeetingNotesDialog officeId={activeOffice.id} officeName={activeOffice.name} onClose={() => setMeetingNotesOpen(false)} />}
      <div ref={audioOutputRef} className="audio-output" aria-label={sayNow("keys.sound")} />
      <p className="screen-reader-only">{sayNow("keys.howToWalk")}</p>
      {featureDisabledDialog && <CalmDialog width="narrow" title={sayNow(featureDisabledDialog === "mapEditing" ? "off.map" : "off.furnish")} onClose={() => setFeatureDisabledDialog(null)}><p>{sayNow("off.why")}</p></CalmDialog>}
      <LeaveQuestionDialog guard={leaveGuard} />
      <StoredWorkOffer editor={mapEditor} names={changeNames} />
      <StoredWorkOffer editor={furnitureEditor} names={furnitureNames} />
      {!mapEditMode && !modifyPropsOpen && (mapEditor.note ?? furnitureEditor.note) && <div className="editor-toast" role="status">{mapEditor.note ?? furnitureEditor.note}</div>}
      {modifyPropsBusy && <FullScreenLoading label={say("wait.furniture")} />}
    </CoveredPage>
    {sessionEndedPrompt}
  </>);
}
