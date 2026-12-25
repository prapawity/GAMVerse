import React from "react";
import { createRoot } from "react-dom/client";
import { OfficeApp } from "./ui/OfficeApp";
import { appUpdate } from "./ui/pwa/appUpdate";
import { AppUpdateBanner } from "./ui/pwa/AppUpdateBanner";
import { NetworkStatusBanner } from "./ui/pwa/NetworkStatusBanner";
import { startPersonSettings } from "./settings/browserSettings";
import "./ui/styles.css";
import "./ui/pwa/install-app.css";
import "./ui/theme/fonts.css";
import "./ui/theme/retroNebula.css";
import "./ui/kit/tokens.css";
import "./ui/kit/parts.css";
import "./ui/settings/olderScreens.css";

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
