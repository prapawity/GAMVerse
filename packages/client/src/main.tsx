import "./ui/village/village.css";
import React from "react";
import { createRoot } from "react-dom/client";
import { OfficeApp } from "./ui/OfficeApp";
import "./ui/workspace/WorkspaceShell.css";
import { appUpdate } from "./ui/pwa/appUpdate";
import { AppUpdateBanner } from "./ui/pwa/AppUpdateBanner";
import { NetworkStatusBanner } from "./ui/pwa/NetworkStatusBanner";
import { startPersonSettings } from "./settings/browserSettings";
import "./ui/styles.css";
import "./ui/theme/fonts.css";
import "./ui/kit/tokens.css";
import "./ui/kit/parts.css";
// After the parts of which they are made.
import "./ui/frame/frame.css";
import "./ui/office/office.css";
import "./ui/editing/editing.css";
import "./ui/workspace/calmDialog.css";
import "./ui/media/ConnectionTest.css";
import "./ui/entry/entryPage.css";
import "./ui/characters/CharacterPreview.css";
import "./ui/characters/PersonalUploads.css";

startPersonSettings();
appUpdate.start();
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <>
      <NetworkStatusBanner />
      <AppUpdateBanner />
      <OfficeApp />
    </>
  </React.StrictMode>,
);
