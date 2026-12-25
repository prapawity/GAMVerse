import { lazy, Suspense } from "react";
import type { LightChoice } from "../../settings/personSettings";
import { LightChoiceRow } from "../settings/ScreenSettings";

const SurfaceMaterialPreview = lazy(() => import("./SurfaceMaterialPreview").then(({ SurfaceMaterialPreview: Preview }) => ({ default: Preview })));

export function OfficeThemeSettings({ theme, onThemeChange }: Readonly<{ theme: LightChoice; onThemeChange(theme: LightChoice): void }>) {
  return <section className="office-theme-settings">
    <div className="k-area k-in-older-screen"><LightChoiceRow light={theme} onChoose={onThemeChange} /></div>
    <Suspense fallback={null}><SurfaceMaterialPreview /></Suspense>
  </section>;
}
