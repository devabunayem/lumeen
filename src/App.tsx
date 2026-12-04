import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { IslandShell } from "./app/IslandShell";
import type { ShapeStyle } from "./design/tokens";
import { DevLumiPage } from "./dev/DevLumiPage";
import { DevStatesPage } from "./dev/DevStatesPage";
import {
  isTauriRuntime,
  monitorAutoScaleFactor,
  settingsGet,
  settingsPatch,
  subscribeSettingsUpdated,
} from "./lib/ipc";
import { DEFAULT_SETTINGS, type LumenSettings, resolveSettingsScaleFactor } from "./settings";
import { SettingsWindow } from "./settings/SettingsWindow";

function detectIsSettingsWindow(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get("window") === "settings") {
      return true;
    }
  } catch {
    // ignore
  }
  if (window.location.hash.includes("settings")) {
    return true;
  }
  try {
    if (getCurrentWindow().label === "settings") {
      return true;
    }
  } catch {
    // ignore
  }
  const anyWin = window as unknown as {
    __TAURI_INTERNALS__?: { metadata?: { currentWindow?: { label?: string } } };
  };
  return anyWin.__TAURI_INTERNALS__?.metadata?.currentWindow?.label === "settings";
}

function detectIsDevStatesRoute(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return (
    window.location.pathname.startsWith("/dev/states") ||
    window.location.hash.includes("/dev/states") ||
    new URLSearchParams(window.location.search).get("route") === "dev-states"
  );
}

function detectIsDevLumiRoute(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return (
    window.location.pathname.startsWith("/dev/lumi") ||
    window.location.hash.includes("/dev/lumi") ||
    new URLSearchParams(window.location.search).get("route") === "dev-lumi"
  );
}

export function App() {
  const [settings, setSettings] = useState<LumenSettings>(DEFAULT_SETTINGS);
  const [settingsLoaded, setSettingsLoaded] = useState(!isTauriRuntime());
  const [autoMonitorScale, setAutoMonitorScale] = useState<number | null>(null);
  const isSettingsWindow = detectIsSettingsWindow();
  const isDevStatesRoute = detectIsDevStatesRoute();
  const isDevLumiRoute = detectIsDevLumiRoute();

  useEffect(() => {
    if (isDevStatesRoute || isDevLumiRoute) {
      return;
    }
    let unlisten: (() => void) | undefined;
    void settingsGet().then((loaded) => {
      if (loaded) {
        setSettings(loaded);
      }
      setSettingsLoaded(true);
    });
    if (isTauriRuntime()) {
      void monitorAutoScaleFactor().then((f) => setAutoMonitorScale(f));
    }
    void subscribeSettingsUpdated((next) => {
      setSettings(next);
      setSettingsLoaded(true);
      if (isTauriRuntime()) {
        void monitorAutoScaleFactor().then((f) => setAutoMonitorScale(f));
      }
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, [isDevStatesRoute, isDevLumiRoute]);

  if (isDevLumiRoute) {
    return <DevLumiPage />;
  }

  if (isDevStatesRoute) {
    return <DevStatesPage />;
  }

  if (isSettingsWindow) {
    return (
      <SettingsWindow
        initialSettings={settingsLoaded ? settings : undefined}
        onSettingsCommitted={(next) => setSettings(next)}
      />
    );
  }

  const handleShapeChange = (nextShape: ShapeStyle) => {
    setSettings((cur) => ({ ...cur, shapeStyle: nextShape }));
    void settingsPatch({ shapeStyle: nextShape });
  };

  const scaleFactor =
    settings.scale === "auto" && autoMonitorScale !== null
      ? autoMonitorScale
      : resolveSettingsScaleFactor(settings.scale);

  return (
    <IslandShell
      shapeStyle={settings.shapeStyle}
      scaleFactor={scaleFactor}
      hideInFullscreen={settings.hideInFullscreen}
      minimalNotch={settings.minimalNotch}
      hoverToOpen={settings.hoverToOpen}
      hoverReturnSeconds={settings.hoverReturnSeconds}
      mascotEnabled={settings.mascotEnabled}
      showHeaderClockSetting={settings.showHeaderClock}
      language={settings.language}
      reducedMotionOverride={settings.reducedMotionOverride}
      reduceTransparency={settings.reduceTransparency}
      glowEnabled={settings.glowEnabled}
      parallaxEnabled={settings.parallaxEnabled}
      banglaDigits={settings.banglaDigits}
      locationOptIn={settings.locationOptIn}
      onboardingDone={settings.onboardingDone}
      onboardingStep={settings.onboardingStep}
      cityConfirmed={settings.cityConfirmed}
      cityPromptDismissedUntil={settings.cityPromptDismissedUntil}
      coachMarksDone={settings.coachMarksDone}
      hideFromScreenSharing={settings.hideFromScreenSharing}
      lastSeenUpdateTag={settings.lastSeenUpdateTag}
      fullSettings={settings}
      chipFocusEnabled={settings.chipFocusEnabled}
      chipLedgerEnabled={settings.chipLedgerEnabled}
      chipClipboardEnabled={settings.chipClipboardEnabled}
      chipDevPulseEnabled={settings.chipDevPulseEnabled}
      reminderSnoozeMinutes={settings.reminderSnoozeMinutes}
      reminderDefaultLeadMinutes={settings.reminderDefaultLeadMinutes}
      restingShowClock={settings.restingShowClock}
      restingShowWaveform={settings.restingShowWaveform}
      restingShowSensorDots={settings.restingShowSensorDots}
      restingShowBatteryRing={settings.restingShowBatteryRing}
      nowPlayingBannerEnabled={settings.nowPlayingBannerEnabled}
      nowPlayingBannerSeconds={settings.nowPlayingBannerSeconds}
      notificationDurationSeconds={settings.notificationDurationSeconds}
      actionGlowMode={settings.actionGlowMode}
      pageOrder={settings.pageOrder}
      hiddenPages={settings.hiddenPages}
      initialWaterGoalMl={settings.waterGoalMl}
      mediaExclusions={settings.mediaExclusions}
      lumiTalkLess={settings.lumiTalkLess}
      lumiSoundsEnabled={settings.lumiSoundsEnabled}
      lumiAccessories={settings.lumiAccessories}
      calendarFirstDayOfWeek={settings.calendarFirstDayOfWeek}
      calendarColorBlindMarks={settings.calendarColorBlindMarks}
      calendarSocialBlockArmed={settings.calendarSocialBlockArmed}
      calendarGoogleClientId={settings.calendarGoogleClientId}
      calendarMicrosoftClientId={settings.calendarMicrosoftClientId}
      calendarWritebackTasks={settings.calendarWritebackTasks}
      onUpdateCalendarSettings={(patch) => {
        setSettings((cur) => ({ ...cur, ...patch }));
        void settingsPatch(patch);
      }}
      onUpdateSettings={(patch) => {
        setSettings((cur) => ({ ...cur, ...patch }));
        void settingsPatch(patch);
      }}
      onShapeChange={handleShapeChange}
    />
  );
}

export default App;
