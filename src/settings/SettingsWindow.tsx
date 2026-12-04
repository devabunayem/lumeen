import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useState } from "react";
import { BellIcon, SettingsIcon, ShieldIcon } from "../design/icons";
import { getMessages } from "../i18n";
import {
  calendarHubDeleteAllData,
  calendarHubOpenExternalUrl,
  closeSettingsWindow,
  type InstalledAppEntry,
  isTauriRuntime,
  type LoadedPlugin,
  type MonitorInfo,
  monitorsList,
  type NotificationPrivacyConfig,
  notifyGetConfig,
  notifyPushTest,
  notifyRequestAccess,
  notifySetConfig,
  onboardingSetState,
  pluginsList,
  prayerSetMethod,
  privacyDeleteAllData,
  privacyExportLogs,
  settingsGet,
  settingsPatch,
  subscribeSettingsNavigate,
  subscribeSettingsUpdated,
  systemAppIcon,
  systemIsLaptop,
  systemListInstalledApps,
  systemOpenNotificationSettings,
  systemPickAppExecutable,
} from "../lib/ipc";
import {
  ALL_HOME_SHORTCUTS,
  DEFAULT_SETTINGS,
  DESKTOP_DEFAULT_SHORTCUTS,
  LAPTOP_DEFAULT_SHORTCUTS,
  resolveHomeShortcuts,
  type HomeShortcutId,
  type LumenSettings,
} from "./index";

export type SettingsSection =
  | "general"
  | "appearance"
  | "shortcuts"
  | "pages"
  | "notifications"
  | "widgets"
  | "plugins"
  | "privacy"
  | "about";

interface SidebarItem {
  id: SettingsSection;
  label: string;
  iconBg: string;
  icon: (props: { size?: number }) => React.ReactNode;
}

export interface SettingsWindowProps {
  initialSettings?: LumenSettings;
  onSettingsCommitted?: (next: LumenSettings) => void;
  pluginCards?: Array<{ id: string; name: string; version: string; permissions: string[] }>;
  onReloadPlugins?: () => void;
}

const VALID_SECTIONS: ReadonlyArray<SettingsSection> = [
  "general",
  "appearance",
  "shortcuts",
  "pages",
  "notifications",
  "widgets",
  "plugins",
  "privacy",
  "about",
];

function resolveInitialSection(): SettingsSection {
  if (typeof window === "undefined") {
    return "general";
  }
  const param = new URLSearchParams(window.location.search).get("section");
  return param && VALID_SECTIONS.includes(param as SettingsSection)
    ? (param as SettingsSection)
    : "general";
}

export function SettingsWindow({
  initialSettings,
  onSettingsCommitted,
  pluginCards = [],
  onReloadPlugins,
}: SettingsWindowProps) {
  const [section, setSection] = useState<SettingsSection>(resolveInitialSection);
  const [settings, setSettings] = useState<LumenSettings>(initialSettings ?? DEFAULT_SETTINGS);
  const [syncedInitial, setSyncedInitial] = useState<LumenSettings | undefined>(initialSettings);
  if (initialSettings && initialSettings !== syncedInitial) {
    setSyncedInitial(initialSettings);
    setSettings(initialSettings);
  }
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [notifyCfg, setNotifyCfg] = useState<NotificationPrivacyConfig>({
    enabled: initialSettings?.notificationsEnabled ?? false,
    hide_previews: false,
    quiet_during_fullscreen: true,
    respect_focus_assist: true,
    allow_list: [],
    deny_list: [],
    masked_keywords: ["otp", "pin", "code", "password", "tk", "bdt"],
    suppress_native_toast: false,
  });
  const [notifyDenied, setNotifyDenied] = useState(false);
  const [statusSaved, setStatusSaved] = useState(false);
  const showSavedBanner = () => {
    setStatusSaved(true);
    setTimeout(() => setStatusSaved(false), 2500);
  };
  const [warningBanner, setWarningBanner] = useState<string | null>(null);
  const [discoveredPlugins, setDiscoveredPlugins] = useState<LoadedPlugin[]>([]);
  const [installedApps, setInstalledApps] = useState<InstalledAppEntry[]>([]);
  const [appsLoading, setAppsLoading] = useState(false);
  const [appQuery, setAppQuery] = useState("");

  const msg = getMessages(settings.language);
  const isBn = settings.language === "bn";

  useEffect(() => {
    document.documentElement.style.background = "#000000";
    document.body.style.background = "#000000";

    if (!initialSettings || isTauriRuntime()) {
      void settingsGet().then((loaded) => {
        if (loaded) {
          setSettings(loaded);
        }
      });
    }
    void monitorsList().then(setMonitors);
    void notifyGetConfig().then((cfg) => cfg && setNotifyCfg(cfg));
    void pluginsList().then(setDiscoveredPlugins);

    let unlistenNav: (() => void) | undefined;
    let unlistenSettings: (() => void) | undefined;
    void subscribeSettingsNavigate((sec) => {
      if (VALID_SECTIONS.includes(sec as SettingsSection)) {
        setSection(sec as SettingsSection);
      }
    }).then((fn) => {
      unlistenNav = fn;
    });
    void subscribeSettingsUpdated((next) => {
      setSettings(next);
    }).then((fn) => {
      unlistenSettings = fn;
    });
    return () => {
      unlistenNav?.();
      unlistenSettings?.();
    };
    // Mount-only initialization; initialSettings sync is handled by the effect above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const effectivePlugins =
    pluginCards.length > 0
      ? pluginCards
      : discoveredPlugins.map((p) => ({
          id: p.manifest.id,
          name: p.manifest.name,
          version: p.manifest.version,
          permissions: p.manifest.permissions,
        }));

  const commit = async (next: LumenSettings) => {
    const patch: Partial<LumenSettings> = {};
    for (const key of Object.keys(next) as (keyof LumenSettings)[]) {
      if (!Object.is(settings[key], next[key])) {
        (patch as Record<string, unknown>)[key] = next[key];
      }
    }
    setSettings((cur) => ({ ...cur, ...patch }));
    onSettingsCommitted?.({ ...settings, ...patch });
    if (Object.keys(patch).length > 0) {
      const res = await settingsPatch(patch);
      if (res) {
        setSettings(res.settings);
        onSettingsCommitted?.(res.settings);
        const warns = [res.hotkey_warning, res.autostart_warning].filter(Boolean);
        setWarningBanner(warns.length > 0 ? warns.join(" · ") : null);
      }
    }
    showSavedBanner();
  };

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [exportPathNotice, setExportPathNotice] = useState<string | null>(null);

  const commitNotify = async (next: NotificationPrivacyConfig) => {
    if (next.enabled && !notifyCfg.enabled) {
      const access = await notifyRequestAccess();
      if (access === "denied") {
        setNotifyDenied(true);
        return;
      }
      setNotifyDenied(false);
    }
    if (!next.enabled) {
      setNotifyDenied(false);
    }
    setNotifyCfg(next);
    const saved = await notifySetConfig(next);
    if (saved) {
      setNotifyCfg(saved);
      setSettings((cur) => ({ ...cur, notificationsEnabled: saved.enabled }));
    }
    showSavedBanner();
  };

  const handleExportLogs = async () => {
    const exportedPath = await privacyExportLogs();
    if (exportedPath) {
      setExportPathNotice(exportedPath);
    } else {
      setExportPathNotice("Sanitized diagnostics ready locally.");
    }
    showSavedBanner();
  };

  const handleDeleteAllData = async () => {
    setDeleteBusy(true);
    try {
      const reset = await privacyDeleteAllData();
      const nextSettings = reset ?? DEFAULT_SETTINGS;
      setSettings(nextSettings);
      onSettingsCommitted?.(nextSettings);
      setNotifyCfg((cur) => ({ ...cur, enabled: false }));
      setDeleteConfirmOpen(false);
      showSavedBanner();
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleReplayOnboarding = async (coachOnly: boolean) => {
    const next = coachOnly
      ? ((await onboardingSetState(7, true, false)) ?? {
          ...settings,
          onboardingDone: true,
          coachMarksDone: false,
        })
      : ((await onboardingSetState(0, false, false)) ?? {
          ...settings,
          onboardingStep: 0,
          onboardingDone: false,
          coachMarksDone: false,
        });
    setSettings(next);
    onSettingsCommitted?.(next);
    showSavedBanner();
  };

  const handleClose = () => {
    void closeSettingsWindow();
  };

  const handleMinimize = () => {
    try {
      void getCurrentWindow().minimize();
    } catch {
      // ignore outside Tauri
    }
  };

  const visiblePageOrder = settings.pageOrder.filter(
    (id) => !["music", "prayer", "control", "water", "shelf"].includes(id),
  );

  const movePage = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= visiblePageOrder.length) {
      return;
    }
    const order = [...visiblePageOrder];
    const [moved] = order.splice(idx, 1);
    order.splice(target, 0, moved);
    void commit({ ...settings, pageOrder: order });
  };

  const togglePageVisibility = (id: string) => {
    const hidden = settings.hiddenPages.includes(id)
      ? settings.hiddenPages.filter((p) => p !== id)
      : [...settings.hiddenPages, id];
    void commit({ ...settings, hiddenPages: hidden });
  };

  const SIDEBAR_ITEMS: SidebarItem[] = [
    {
      id: "general",
      label: msg.settings.sections.general || "General",
      iconBg: "linear-gradient(180deg, #8e8e93 0%, #636366 100%)",
      icon: (p) => <SettingsIcon {...p} />,
    },
    {
      id: "appearance",
      label: msg.settings.sections.appearance || "Appearance",
      iconBg: "linear-gradient(180deg, #d874ff 0%, #9b30d9 100%)",
      icon: (p) => (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.85}
          className="h-3.5 w-3.5"
          {...p}
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" />
        </svg>
      ),
    },
    {
      id: "shortcuts",
      label: isBn ? "শর্টকাট" : "Shortcuts",
      iconBg: "linear-gradient(180deg, #ff9f0a 0%, #e07b00 100%)",
      icon: (p) => (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-3.5 w-3.5"
          {...p}
        >
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      ),
    },
    {
      id: "pages",
      label: msg.settings.sections.pages || "Pages",
      iconBg: "linear-gradient(180deg, #4cd964 0%, #24b445 100%)",
      icon: (p) => (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          className="h-3.5 w-3.5"
          {...p}
        >
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="18" x2="20" y2="18" />
        </svg>
      ),
    },
    {
      id: "notifications",
      label: isBn ? "নোটিফিকেশন" : "Notifications",
      iconBg: "linear-gradient(180deg, #ff6259 0%, #e62e24 100%)",
      icon: (p) => <BellIcon {...p} />,
    },
    {
      id: "widgets",
      label: msg.settings.sections.widgets || "Widgets",
      iconBg: "linear-gradient(180deg, #329aff 0%, #0066ff 100%)",
      icon: (p) => (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.85}
          className="h-3.5 w-3.5"
          {...p}
        >
          <rect
            x="3"
            y="3"
            width="7.5"
            height="7.5"
            rx="2"
            fill="currentColor"
            fillOpacity={0.25}
          />
          <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
          <rect
            x="13.5"
            y="13.5"
            width="7.5"
            height="7.5"
            rx="2"
            fill="currentColor"
            fillOpacity={0.25}
          />
          <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
        </svg>
      ),
    },
    {
      id: "plugins",
      label: msg.settings.sections.plugins || "Plugins",
      iconBg: "linear-gradient(180deg, #ff9f0a 0%, #e07b00 100%)",
      icon: (p) => (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.85}
          strokeLinecap="round"
          className="h-3.5 w-3.5"
          {...p}
        >
          <path d="M12 2v4M8 6h8v4a4 4 0 0 1-8 0V6Z" />
          <path d="M12 14v8" />
        </svg>
      ),
    },
    {
      id: "privacy",
      label: msg.settings.sections.privacy || "Privacy",
      iconBg: "linear-gradient(180deg, #30d158 0%, #248a3d 100%)",
      icon: (p) => <ShieldIcon size={p.size ?? 14} />,
    },
    {
      id: "about",
      label: msg.settings.sections.about || "About",
      iconBg: "linear-gradient(180deg, #7c7c80 0%, #48484a 100%)",
      icon: (p) => (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          className="h-3.5 w-3.5"
          {...p}
        >
          <circle cx="12" cy="12" r="9.5" />
          <line x1="12" y1="16" x2="12" y2="11.5" />
          <circle cx="12" cy="8" r="0.75" fill="currentColor" />
        </svg>
      ),
    },
  ];

  const currentItem = SIDEBAR_ITEMS.find((s) => s.id === section) ?? SIDEBAR_ITEMS[0];

  return (
    <div
      data-testid="settings-window"
      className="flex h-screen w-screen overflow-hidden select-none font-sans text-white"
      style={{
        backgroundColor: "var(--surface)",
        color: "var(--text-primary)",
      }}
    >
      {/* Clean Minimal Sidebar */}
      <aside
        aria-label="Settings sections"
        className="flex w-60 shrink-0 flex-col p-3 pt-4"
        style={{
          backgroundColor: "#070709",
          borderRight: "1px solid var(--hairline)",
        }}
      >
        <div data-tauri-drag-region className="mb-4 flex items-center justify-between px-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              title="Close"
              className="flex h-3 w-3 cursor-pointer items-center justify-center rounded-full border-0 bg-[#ff5f56] p-0 hover:opacity-80 active:opacity-60"
            />
            <button
              type="button"
              onClick={handleMinimize}
              title="Minimize"
              className="h-3 w-3 cursor-pointer rounded-full border-0 bg-[#febc2e] p-0 hover:opacity-80 active:opacity-60"
            />
            <div className="h-3 w-3 rounded-full bg-[#28c840] opacity-40" />
          </div>
          <span
            data-tauri-drag-region
            className="text-xs font-semibold tracking-wide text-[#8e8e93]"
          >
            {msg.settings.title}
          </span>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto pr-1">
          {SIDEBAR_ITEMS.map((item) => {
            const active = item.id === section;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left transition-all ${
                  active
                    ? "bg-[#1a1a1d] text-white"
                    : "bg-transparent text-[#98989d] hover:bg-[#121215] hover:text-[#e5e5ea]"
                }`}
                style={{
                  border: active ? "1px solid var(--hairline-top)" : "1px solid transparent",
                }}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white shadow-sm"
                    style={{ background: item.iconBg }}
                  >
                    {item.icon({ size: 13 })}
                  </span>
                  <span className="text-[13px] font-medium">{item.label}</span>
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main
        className="flex flex-1 flex-col overflow-hidden"
        style={{ backgroundColor: "var(--surface)" }}
      >
        <header
          data-tauri-drag-region
          className="flex h-14 shrink-0 items-center justify-between px-8"
          style={{ borderBottom: "1px solid var(--hairline)" }}
        >
          <h1 data-tauri-drag-region className="text-xl font-bold tracking-tight text-white">
            {currentItem.label}
          </h1>
          <div className="flex items-center gap-3">
            {statusSaved && (
              <span className="rounded-full border border-[#30d158]/30 bg-[#30d158]/15 px-3 py-1 text-xs font-medium text-[#30d158]">
                {msg.settings.saved}
              </span>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-0 bg-[#2c2c2e] text-xs text-[#8e8e93] hover:bg-[#3a3a3c] hover:text-white"
              title="Close window"
            >
              ✕
            </button>
          </div>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto p-8">
          {warningBanner && (
            <div
              role="alert"
              className="rounded-xl border border-[#ff9f0a]/40 bg-[#ff9f0a]/10 p-3 text-xs text-[#ff9f0a]"
            >
              {warningBanner}
            </div>
          )}

          {/* 1. GENERAL (Startup, Notch Size & Placement, Resting Bar Indicators, Playback Banner, Language & Hotkeys) */}
          {section === "general" && (
            <div className="space-y-6">
              <AppleGroup title={isBn ? "স্টার্টআপ ও আচরণ" : "Startup & Behavior"}>
                <div className="divide-y divide-[#2c2c2e]/50">
                  <AppleRow
                    label={isBn ? "Windows-এর সাথে চালু করুন" : "Start with Windows"}
                    hint={
                      isBn
                        ? "লগইন করার পর স্বয়ংক্রিয়ভাবে লুমেন চালু হবে"
                        : "Launch Lumen automatically when you sign in"
                    }
                  >
                    <AppleToggle
                      checked={settings.startWithWindows}
                      onChange={(v) => void commit({ ...settings, startWithWindows: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "ফুলস্ক্রিনে লুকিয়ে রাখুন" : "Hide in full screen"}
                    hint={
                      isBn
                        ? "গেম, মুভি বা স্লাইড চলাকালীন নচ অটো-হাইড থাকবে"
                        : "Games, videos and slides that fill the screen"
                    }
                  >
                    <AppleToggle
                      checked={settings.hideInFullscreen}
                      onChange={(v) => void commit({ ...settings, hideInFullscreen: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "হোভার করলে খুলবে" : "Hover to open"}
                    hint={
                      isBn
                        ? "মাউস নিলে বড় হবে এবং সরিয়ে নিলে ছোট হয়ে যাবে"
                        : "Expands on cursor hover and shrinks on mouse leave"
                    }
                  >
                    <AppleToggle
                      checked={settings.hoverToOpen}
                      onChange={(v) => void commit({ ...settings, hoverToOpen: v })}
                    />
                  </AppleRow>

                  {settings.hoverToOpen && (
                    <AppleRow
                      label={msg.settings.appearance.hoverReturnSeconds}
                      hint={msg.settings.appearance.hoverReturnSecondsHint}
                    >
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {[0, 3, 5, 10, 15].map((secs) => (
                          <button
                            key={secs}
                            type="button"
                            onClick={() => void commit({ ...settings, hoverReturnSeconds: secs })}
                            className={`cursor-pointer rounded-lg border-0 px-2.5 py-1 text-xs font-semibold transition-all ${
                              settings.hoverReturnSeconds === secs
                                ? "bg-[#0a84ff] text-white"
                                : "bg-[#2c2c2e] text-[#8e8e93] hover:text-white"
                            }`}
                          >
                            {secs === 0 ? "Immediate" : `${secs}s`}
                          </button>
                        ))}
                      </div>
                    </AppleRow>
                  )}
                </div>
              </AppleGroup>

              <AppleGroup
                title={isBn ? "ডিফল্ট নচ ও স্ট্যাটাস ইন্ডিকেটর" : "Resting Notch & Indicators"}
              >
                <div className="divide-y divide-[#2c2c2e]/50">
                  <AppleRow
                    label={isBn ? "মাঝখানে সময় (ঘড়ি)" : "Centered Time Clock"}
                    hint={
                      isBn
                        ? "নচের একদম মাঝখানে সবসময় সময় দেখাবে"
                        : "Always keep the live clock centered in the resting notch"
                    }
                  >
                    <AppleToggle
                      checked={settings.restingShowClock}
                      onChange={(v) => void commit({ ...settings, restingShowClock: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "ডানদিকে মিউজিক ওয়েভ" : "Right-Side Music Wave"}
                    hint={
                      isBn
                        ? "গান বা ইউটিউব চললে নড়বে, বন্ধ থাকলে স্থির থাকবে"
                        : "Animates during music/YouTube playback and rests idle when stopped"
                    }
                  >
                    <AppleToggle
                      checked={settings.restingShowWaveform}
                      onChange={(v) => void commit({ ...settings, restingShowWaveform: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "বামদিকে মাইক্রোফোন ও ক্যামেরা ডট" : "Left Mic & Camera Dots"}
                    hint={
                      isBn
                        ? "ক্যামেরা চালু হলে সবুজ ও মাইক চালু হলে কমলা ডট জ্বলবে"
                        : "Show green camera and orange microphone indicator dots"
                    }
                  >
                    <AppleToggle
                      checked={settings.restingShowSensorDots}
                      onChange={(v) => void commit({ ...settings, restingShowSensorDots: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={
                      isBn ? "বামদিকে চার্জিং রিং ও ব্যাটারি %" : "Left Charging Ring & Battery %"
                    }
                    hint={
                      isBn
                        ? "ল্যাপটপ চার্জে থাকলে গোল চার্জিং আইকন ও % দেখাবে"
                        : "Show circular charging ring and battery percentage when plugged in or low"
                    }
                  >
                    <AppleToggle
                      checked={settings.restingShowBatteryRing}
                      onChange={(v) => void commit({ ...settings, restingShowBatteryRing: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "মিনিমাল নচ" : "Minimal notch"}
                    hint={
                      isBn
                        ? "আইডল অবস্থায় আরও ছোট পিল দেখাবে"
                        : "A smaller resting pill when nothing is active"
                    }
                  >
                    <AppleToggle
                      checked={settings.minimalNotch}
                      onChange={(v) => void commit({ ...settings, minimalNotch: v })}
                    />
                  </AppleRow>
                </div>
              </AppleGroup>

              <AppleGroup
                title={isBn ? "ইউটিউব / মিডিয়া নাউ-প্লেইং ব্যানার" : "Now-Playing Start Banner"}
              >
                <div className="divide-y divide-[#2c2c2e]/50">
                  <AppleRow
                    label={isBn ? "প্লে শুরু হলে কী চলছে দেখাও" : "Brief Now-Playing Banner"}
                    hint={
                      isBn
                        ? "ইউটিউব বা গান শুরু হলে হালকা বড় করে নাম দেখাবে, তারপর ডিফল্ট ঘড়িতে ফিরবে"
                        : "Briefly expand to show track info on playback start, then return to default clock"
                    }
                  >
                    <AppleToggle
                      checked={settings.nowPlayingBannerEnabled}
                      onChange={(v) => void commit({ ...settings, nowPlayingBannerEnabled: v })}
                    />
                  </AppleRow>

                  {settings.nowPlayingBannerEnabled && (
                    <AppleRow
                      label={isBn ? "ব্যানার দেখানোর সময়" : "Track Banner Duration"}
                      hint={
                        isBn
                          ? "কতক্ষণ পর আবার ডিফল্ট নচ ভিউতে ফিরে আসবে"
                          : "Seconds before smoothly returning to the centered clock notch"
                      }
                    >
                      <div className="flex gap-1.5">
                        {[2, 4, 6, 8].map((secs) => (
                          <button
                            key={secs}
                            type="button"
                            onClick={() =>
                              void commit({ ...settings, nowPlayingBannerSeconds: secs })
                            }
                            className={`cursor-pointer rounded-lg border-0 px-2.5 py-1 text-xs font-semibold ${
                              settings.nowPlayingBannerSeconds === secs
                                ? "bg-[#0a84ff] text-white"
                                : "bg-[#2c2c2e] text-[#8e8e93] hover:text-white"
                            }`}
                          >
                            {secs}s
                          </button>
                        ))}
                      </div>
                    </AppleRow>
                  )}
                </div>
              </AppleGroup>

              <AppleGroup title={isBn ? "সাইজ ও মনিটর পজিশন" : "Size & Display Placement"}>
                <div className="space-y-4 p-4">
                  <div>
                    <div className="text-[13px] font-medium text-white">
                      {isBn ? "আইল্যান্ডের আকার" : "Scale Size"}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#8e8e93]">
                      {isBn
                        ? "ডায়নামিক আইল্যান্ডের সামগ্রিক আকার নির্ধারণ করুন"
                        : "Adjust overall scale of the Dynamic Island"}
                    </div>
                    <div className="mt-3 flex max-w-md rounded-lg border border-[#2c2c2e]/50 bg-[#141416] p-1">
                      {(["auto", "100", "115", "130", "150"] as const).map((s) => {
                        const active = String(settings.scale) === s;
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => void commit({ ...settings, scale: s })}
                            className={`flex-1 cursor-pointer rounded-md border-0 py-1 text-xs font-medium transition-all ${
                              active
                                ? "bg-[#3a3a3c] text-white shadow"
                                : "bg-transparent text-[#8e8e93] hover:text-[#d1d1d6]"
                            }`}
                          >
                            {s === "auto" ? "Auto" : `${s}%`}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="h-[1px] bg-[#2c2c2e]/50" />

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-[13px] font-medium text-white">Monitor Placement</div>
                      <div className="text-[12px] text-[#8e8e93]">Which display shows Lumen</div>
                    </div>
                    <div className="flex gap-2">
                      {(["primary", "active", "index"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => void commit({ ...settings, monitorMode: mode })}
                          className={`cursor-pointer rounded-lg border-0 px-3 py-1.5 text-xs font-semibold capitalize ${
                            settings.monitorMode === mode
                              ? "bg-[#0a84ff] text-white"
                              : "bg-[#2c2c2e] text-[#8e8e93] hover:text-white"
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  {monitors.length > 0 && settings.monitorMode === "index" && (
                    <select
                      value={settings.monitorIndex}
                      onChange={(e) =>
                        void commit({ ...settings, monitorIndex: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-[#2c2c2e] bg-[#141416] px-3 py-2 text-xs text-white outline-none"
                    >
                      {monitors.map((m) => (
                        <option key={m.index} value={m.index}>
                          #{m.index + 1}: {m.name} ({m.width}x{m.height})
                        </option>
                      ))}
                    </select>
                  )}

                  <div>
                    <div className="flex items-center justify-between">
                      <div className="text-[13px] font-medium text-white">Horizontal Offset</div>
                      <span className="font-mono text-xs text-[#0a84ff]">
                        {settings.positionOffsetX} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-400}
                      max={400}
                      step={4}
                      value={settings.positionOffsetX}
                      onChange={(e) =>
                        void commit({ ...settings, positionOffsetX: Number(e.target.value) })
                      }
                      className="mt-2 w-full accent-[#0a84ff]"
                    />
                  </div>
                </div>
              </AppleGroup>

              <AppleGroup title={isBn ? "ভাষা ও শর্টকাট" : "Language & Shortcuts"}>
                <div className="space-y-4 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[13px] font-medium text-white">Language</div>
                      <div className="text-[12px] text-[#8e8e93]">
                        Switch between English and Bangla
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {(["en", "bn"] as const).map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => void commit({ ...settings, language: lang })}
                          className={`cursor-pointer rounded-lg border-0 px-3 py-1.5 text-xs font-semibold transition-all ${
                            settings.language === lang
                              ? "bg-[#0a84ff] text-white"
                              : "bg-[#2c2c2e] text-[#8e8e93] hover:text-white"
                          }`}
                        >
                          {lang === "en" ? "English" : "বাংলা"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="h-[1px] bg-[#2c2c2e]/50" />

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="mb-1 text-xs text-[#8e8e93]">Global Hotkey: Show / Hide</div>
                      <input
                        type="text"
                        value={settings.hotkeyHide}
                        onChange={(e) => void commit({ ...settings, hotkeyHide: e.target.value })}
                        className="w-full rounded-lg border border-[#2c2c2e] bg-[#141416] px-3 py-1.5 text-xs text-white outline-none focus:border-[#0a84ff]"
                      />
                    </div>
                    <div>
                      <div className="mb-1 text-xs text-[#8e8e93]">
                        Global Hotkey: Open / Collapse
                      </div>
                      <input
                        type="text"
                        value={settings.hotkeyExpand}
                        onChange={(e) => void commit({ ...settings, hotkeyExpand: e.target.value })}
                        className="w-full rounded-lg border border-[#2c2c2e] bg-[#141416] px-3 py-1.5 text-xs text-white outline-none focus:border-[#0a84ff]"
                      />
                    </div>
                  </div>
                </div>
              </AppleGroup>
            </div>
          )}

          {/* 2. APPEARANCE & SOUND */}
          {section === "appearance" && (
            <div className="space-y-6">
              <AppleGroup title={isBn ? "আকৃতি ও ভিজ্যুয়াল" : "Shape & Visuals"}>
                <div className="divide-y divide-[#2c2c2e]/50">
                  <div className="flex items-center justify-between p-4">
                    <div>
                      <div className="text-[13px] font-medium text-white">
                        {isBn ? "আইল্যান্ডের ধরন" : "Island Shape"}
                      </div>
                      <div className="text-[12px] text-[#8e8e93]">
                        {isBn ? "টপ নচ অথবা ভাসমান পিল" : "Attached top notch or floating pill"}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void commit({ ...settings, shapeStyle: "notch" })}
                        className={`cursor-pointer rounded-lg border-0 px-3 py-1.5 text-xs font-semibold ${
                          settings.shapeStyle === "notch"
                            ? "bg-[#bf5af2] text-white"
                            : "bg-[#2c2c2e] text-[#8e8e93] hover:text-white"
                        }`}
                      >
                        Notch
                      </button>
                      <button
                        type="button"
                        onClick={() => void commit({ ...settings, shapeStyle: "pill" })}
                        className={`cursor-pointer rounded-lg border-0 px-3 py-1.5 text-xs font-semibold ${
                          settings.shapeStyle === "pill"
                            ? "bg-[#bf5af2] text-white"
                            : "bg-[#2c2c2e] text-[#8e8e93] hover:text-white"
                        }`}
                      >
                        Floating Pill
                      </button>
                    </div>
                  </div>

                  <AppleRow
                    label={isBn ? "অ্যাকশন ম্যাসকট (Lumi)" : "Lumi Mascot"}
                    hint={
                      isBn
                        ? "লুমি ও তার মুড প্রতিক্রিয়া চালু/বন্ধ করুন"
                        : "Show living Lumi mascot & expressive mood reactions"
                    }
                  >
                    <AppleToggle
                      checked={settings.mascotEnabled}
                      onChange={(v) => void commit({ ...settings, mascotEnabled: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "লুমি কম কথা বলবে" : "Lumi: Talk Less"}
                    hint={
                      isBn
                        ? "অতিরিক্ত টিপস ও কথার বাবল কমায়"
                        : "Keeps casual speech bubbles and tips minimal"
                    }
                  >
                    <AppleToggle
                      checked={settings.lumiTalkLess}
                      onChange={(v) => void commit({ ...settings, lumiTalkLess: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "লুমি চার্প সাউন্ড" : "Lumi Chirp Sounds"}
                    hint={
                      isBn
                        ? "হ্যালো ও আনন্দের মৃদু সাউন্ড (সর্বোচ্চ ৩০%, ডিফল্ট বন্ধ)"
                        : "Gentle synthesized hello/happy chirps (max 30%, off by default)"
                    }
                  >
                    <AppleToggle
                      checked={settings.lumiSoundsEnabled}
                      onChange={(v) => void commit({ ...settings, lumiSoundsEnabled: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "লুমি সিজনাল অ্যাক্সেসরিজ" : "Lumi Seasonal Layers"}
                    hint={
                      isBn
                        ? "ঐচ্ছিক প্রসাধনী লেয়ার (ডিফল্ট বন্ধ)"
                        : "Optional festive decorative accents (off by default)"
                    }
                  >
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ["ramadanLantern", isBn ? "রমজান লণ্ঠন" : "Ramadan lantern"],
                          ["eidSparkle", isBn ? "ঈদ স্পার্কল" : "Eid sparkle"],
                          ["boishakhHat", isBn ? "বৈশাখী টুপি" : "Boishakh hat"],
                        ] as const
                      ).map(([id, label]) => {
                        const active = settings.lumiAccessories.includes(id);
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              const next = active
                                ? settings.lumiAccessories.filter((x) => x !== id)
                                : [...settings.lumiAccessories, id];
                              void commit({ ...settings, lumiAccessories: next });
                            }}
                            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                              active ? "bg-[#0a84ff] text-white" : "bg-[#2c2c2e] text-white/75"
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "মুভেবল অ্যাকশন গ্লো" : "Movable Action Glow"}
                    hint={
                      isBn
                        ? "নচের নিচের কিনারায় চলমান মাল্টি-কালার অরোরা আলো"
                        : "Flowing multi-color aurora glow along the bottom rim of the notch"
                    }
                  >
                    <div className="flex gap-1.5">
                      {(
                        [
                          ["action", isBn ? "অ্যাকশনে" : "On Action"],
                          ["always", isBn ? "সবসময়" : "Always"],
                          ["off", isBn ? "বন্ধ" : "Off"],
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => void commit({ ...settings, actionGlowMode: mode })}
                          className={`cursor-pointer rounded-lg border-0 px-2.5 py-1 text-xs font-semibold transition-colors ${
                            settings.actionGlowMode === mode
                              ? "bg-[#bf5af2] text-white"
                              : "bg-[#2c2c2e] text-[#8e8e93] hover:text-white"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </AppleRow>

                  <AppleRow
                    label="Show Full Date in Expanded Header"
                    hint="Show date beside the clock on expanded secondary pages"
                  >
                    <AppleToggle
                      checked={settings.showHeaderClock}
                      onChange={(v) => void commit({ ...settings, showHeaderClock: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={msg.settings.homeTab.banglaDigits}
                    hint="Render clocks, countdowns, and hydration totals in Bangla digits"
                  >
                    <AppleToggle
                      checked={settings.banglaDigits}
                      onChange={(v) => void commit({ ...settings, banglaDigits: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={msg.settings.homeTab.glowEnabled}
                    hint="Adaptive dawn, day, dusk, night, and album-art ambient glow"
                  >
                    <AppleToggle
                      checked={settings.glowEnabled}
                      onChange={(v) => void commit({ ...settings, glowEnabled: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={msg.settings.homeTab.parallaxEnabled}
                    hint="Gently shift ambient glows up to 12 px toward the pointer"
                  >
                    <AppleToggle
                      checked={settings.parallaxEnabled}
                      onChange={(v) => void commit({ ...settings, parallaxEnabled: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label="Reduce Motion Override"
                    hint="Use faster 120ms transitions regardless of Windows OS settings"
                  >
                    <AppleToggle
                      checked={settings.reducedMotionOverride}
                      onChange={(v) => void commit({ ...settings, reducedMotionOverride: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={msg.settings.homeTab.reduceTransparency}
                    hint="Use opaque card backgrounds without backdrop blur"
                  >
                    <AppleToggle
                      checked={settings.reduceTransparency}
                      onChange={(v) => void commit({ ...settings, reduceTransparency: v })}
                    />
                  </AppleRow>
                </div>
              </AppleGroup>

              <AppleGroup title={msg.settings.homeTab.chipsGroup}>
                <div className="divide-y divide-[#2c2c2e]/50">
                  <AppleRow label={msg.settings.homeTab.chipFocus}>
                    <AppleToggle
                      checked={settings.chipFocusEnabled}
                      onChange={(v) => void commit({ ...settings, chipFocusEnabled: v })}
                    />
                  </AppleRow>
                  <AppleRow label={msg.settings.homeTab.chipLedger}>
                    <AppleToggle
                      checked={settings.chipLedgerEnabled}
                      onChange={(v) => void commit({ ...settings, chipLedgerEnabled: v })}
                    />
                  </AppleRow>
                  <AppleRow label={msg.settings.homeTab.chipClipboard}>
                    <AppleToggle
                      checked={settings.chipClipboardEnabled}
                      onChange={(v) => void commit({ ...settings, chipClipboardEnabled: v })}
                    />
                  </AppleRow>
                  <AppleRow label={msg.settings.homeTab.chipDevPulse}>
                    <AppleToggle
                      checked={settings.chipDevPulseEnabled}
                      onChange={(v) => void commit({ ...settings, chipDevPulseEnabled: v })}
                    />
                  </AppleRow>
                </div>
              </AppleGroup>

              <AppleGroup title="Sound Design">
                <div className="divide-y divide-[#2c2c2e]/50">
                  <AppleRow
                    label={msg.settings.homeTab.soundsEnabled}
                    hint="Subtle synthesized UI tones — automatically silenced in calls, Focus, or mute"
                  >
                    <AppleToggle
                      checked={settings.soundEnabled}
                      onChange={(v) => void commit({ ...settings, soundEnabled: v })}
                    />
                  </AppleRow>

                  <div className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="text-[13px] font-medium text-white">
                        {msg.settings.homeTab.soundVolume}
                      </div>
                      <span className="font-mono text-xs text-[#0a84ff]">
                        {settings.soundVolume}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={settings.soundVolume}
                      onChange={(e) =>
                        void commit({ ...settings, soundVolume: Number(e.target.value) })
                      }
                      className="mt-2 w-full accent-[#0a84ff]"
                    />
                  </div>

                  <AppleRow
                    label={msg.settings.homeTab.soundInterface}
                    hint="Expand, collapse, toggles, water drops, and arc scrub ticks"
                  >
                    <AppleToggle
                      checked={settings.soundInterface}
                      onChange={(v) => void commit({ ...settings, soundInterface: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={msg.settings.homeTab.soundReminders}
                    hint="Prayer reminders and incoming alarms"
                  >
                    <AppleToggle
                      checked={settings.soundReminders}
                      onChange={(v) => void commit({ ...settings, soundReminders: v })}
                    />
                  </AppleRow>
                </div>
              </AppleGroup>
            </div>
          )}

          {/* 3. PAGES */}
          {section === "shortcuts" &&
            (() => {
              const activeShortcuts = resolveHomeShortcuts(settings.homeShortcuts, false);
              const shortcutMeta: Record<HomeShortcutId, { label: string; desc: string }> = {
                screenshot: {
                  label: isBn ? "স্ক্রিনশট (Snipping Tool)" : "Screenshot (Snipping Tool)",
                  desc: isBn ? "তাৎক্ষণিক স্ক্রিন ক্যাপচার" : "Instant screen capture",
                },
                screen_record: {
                  label: isBn ? "স্ক্রিন রেকর্ড" : "Screen Record",
                  desc: isBn ? "উইন্ডোজ স্ক্রিন রেকর্ডিং" : "Windows screen recording",
                },
                focus: {
                  label: isBn ? "ফোকাস টাইমার" : "Focus Timer",
                  desc: isBn ? "পোমোডোরো / ফোকাস সেশন" : "Pomodoro / Focus session",
                },
                mic: {
                  label: isBn ? "মাইক টগল (On/Off)" : "Mic Toggle (On/Off)",
                  desc: isBn ? "সিস্টেম মাইক্রোফোন মিউট/আনমিউট" : "Mute or unmute system mic",
                },
                camera: {
                  label: isBn ? "ক্যামেরা টগল (On/Off)" : "Camera Toggle (On/Off)",
                  desc: isBn ? "ওয়েবক্যাম প্রাইভেসি টগল" : "Toggle webcam access",
                },
                lock: {
                  label: isBn ? "পিসি লক" : "Lock PC",
                  desc: isBn ? "তাৎক্ষণিক লক স্ক্রিন" : "Lock Windows workstation",
                },
                dnd: {
                  label: isBn ? "ডিএনডি / সাইলেন্ট মোড" : "DND / Silent Mode",
                  desc: isBn ? "নোটিফিকেশন ও সাউন্ড নীরব করুন" : "Silence notifications & sounds",
                },
                wifi: {
                  label: isBn ? "ওয়াইফাই টগল" : "Wi-Fi Toggle",
                  desc: isBn ? "ওয়াইফাই অন বা অফ করুন" : "Toggle Wi-Fi adapter",
                },
                bluetooth: {
                  label: isBn ? "ব্লুটুথ টগল" : "Bluetooth Toggle",
                  desc: isBn ? "ব্লুটুথ অন বা অফ করুন" : "Toggle Bluetooth radio",
                },
                airplane: {
                  label: isBn ? "এরোপ্লেন মোড" : "Airplane Mode",
                  desc: isBn ? "উইন্ডোজ এরোপ্লেন সেটিংস খুলুন" : "Open Windows Airplane settings",
                },
                hotspot: {
                  label: isBn ? "মোবাইল হটস্পট" : "Mobile Hotspot",
                  desc: isBn ? "উইন্ডোজ হটস্পট সেটিংস খুলুন" : "Open Windows Hotspot settings",
                },
              };

              const toggleShortcut = (id: HomeShortcutId) => {
                const exists = activeShortcuts.includes(id);
                const next = exists
                  ? activeShortcuts.filter((item) => item !== id)
                  : [...activeShortcuts, id];
                commit({ ...settings, homeShortcuts: next });
              };

              const moveShortcut = (id: HomeShortcutId, dir: -1 | 1) => {
                const idx = activeShortcuts.indexOf(id);
                if (idx < 0) return;
                const target = idx + dir;
                if (target < 0 || target >= activeShortcuts.length) return;
                const copy = [...activeShortcuts];
                const [removed] = copy.splice(idx, 1);
                copy.splice(target, 0, removed);
                commit({ ...settings, homeShortcuts: copy });
              };

              return (
                <div className="space-y-4" data-testid="shortcuts-settings-section">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-white">
                        {isBn ? "হোম শর্টকাট কাস্টমাইজ করুন" : "Home Quick Shortcuts"}
                      </h2>
                      <p className="text-xs text-white/55">
                        {isBn
                          ? "পিসি বা ল্যাপটপ অনুযায়ী আপনার পছন্দের শর্টকাট অন/অফ এবং সাজান (সর্বোচ্চ ৮টি হোমে দেখাবে)।"
                          : "Enable, disable, and reorder shortcuts for your PC or laptop (up to 8 shown on Home)."}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          commit({ ...settings, homeShortcuts: [...DESKTOP_DEFAULT_SHORTCUTS] })
                        }
                        className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/80 hover:bg-white/10"
                      >
                        {isBn ? "পিসি ডিফল্ট" : "PC Default"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          commit({ ...settings, homeShortcuts: [...LAPTOP_DEFAULT_SHORTCUTS] })
                        }
                        className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/80 hover:bg-white/10"
                      >
                        {isBn ? "ল্যাপটপ ডিফল্ট" : "Laptop Default"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void systemIsLaptop().then((laptop) => {
                            commit({
                              ...settings,
                              homeShortcuts: laptop
                                ? [...LAPTOP_DEFAULT_SHORTCUTS]
                                : [...DESKTOP_DEFAULT_SHORTCUTS],
                            });
                          });
                        }}
                        className="cursor-pointer rounded-lg border border-[#0a84ff]/40 bg-[#0a84ff]/15 px-2.5 py-1 text-[11px] font-medium text-[#5ac8fa] hover:bg-[#0a84ff]/25"
                      >
                        {isBn ? "অটো ডিটেক্ট" : "Auto-Detect"}
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-white/8 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                    {ALL_HOME_SHORTCUTS.map((id) => {
                      const enabled = activeShortcuts.includes(id);
                      const orderIdx = activeShortcuts.indexOf(id);
                      const meta = shortcutMeta[id];
                      return (
                        <div
                          key={id}
                          className="flex items-center justify-between gap-3 px-4 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-white">{meta.label}</div>
                            <div className="text-[11px] text-white/50">{meta.desc}</div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {enabled && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={orderIdx === 0}
                                  onClick={() => moveShortcut(id, -1)}
                                  className="cursor-pointer rounded bg-white/8 px-1.5 py-0.5 text-[11px] text-white/75 disabled:opacity-30"
                                  aria-label={`Move ${meta.label} up`}
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  disabled={orderIdx === activeShortcuts.length - 1}
                                  onClick={() => moveShortcut(id, 1)}
                                  className="cursor-pointer rounded bg-white/8 px-1.5 py-0.5 text-[11px] text-white/75 disabled:opacity-30"
                                  aria-label={`Move ${meta.label} down`}
                                >
                                  ↓
                                </button>
                              </div>
                            )}
                            <button
                              type="button"
                              role="switch"
                              aria-checked={enabled}
                              data-testid={`shortcut-toggle-${id}`}
                              onClick={() => toggleShortcut(id)}
                              className={`relative h-5 w-9 cursor-pointer rounded-full transition-colors ${
                                enabled ? "bg-[#30d158]" : "bg-white/20"
                              }`}
                            >
                              <span
                                className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                                  enabled ? "translate-x-4" : "translate-x-0"
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 border-t border-white/10 pt-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-white">
                          {isBn
                            ? "কাস্টম অ্যাপ শর্টকাট (হোম → আরও)"
                            : "Custom App Shortcuts (Home → More)"}
                        </div>
                        <div className="text-[11px] text-white/50">
                          {isBn
                            ? "পিসির যেকোনো অ্যাপ বা .exe যুক্ত করলে হোমের 'আরও' মেনু থেকে সরাসরি চালু করা যাবে"
                            : "Pin any installed PC app or .exe to launch directly from the Home 'More' dropdown"}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="settings-browse-installed-apps-btn"
                          onClick={() => {
                            setAppsLoading(true);
                            void systemListInstalledApps()
                              .then((list) => setInstalledApps(list))
                              .finally(() => setAppsLoading(false));
                          }}
                          className="cursor-pointer rounded-lg border-0 bg-[#0a84ff] px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90"
                        >
                          {appsLoading
                            ? isBn
                              ? "লোড হচ্ছে..."
                              : "Scanning..."
                            : isBn
                              ? "পিসির অ্যাপ খুঁজুন"
                              : "Browse Installed Apps"}
                        </button>
                        <button
                          type="button"
                          data-testid="settings-pick-exe-btn"
                          onClick={() => {
                            void systemPickAppExecutable().then((picked) => {
                              if (!picked) return;
                              const nextApps = [
                                ...(settings.customApps ?? []).filter(
                                  (a) => a.target !== picked.target,
                                ),
                                {
                                  id: `app-${Date.now()}`,
                                  name: picked.name,
                                  target: picked.target,
                                  iconDataUrl: picked.iconDataUrl ?? null,
                                },
                              ];
                              commit({ ...settings, customApps: nextApps });
                            });
                          }}
                          className="cursor-pointer rounded-lg border-0 bg-[#2c2c2e] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#3a3a3c]"
                        >
                          {isBn ? ".exe বাছাই করুন" : "Pick .exe"}
                        </button>
                      </div>
                    </div>

                    {(settings.customApps ?? []).length > 0 && (
                      <div className="mb-2.5 flex flex-wrap gap-1.5">
                        {(settings.customApps ?? []).map((app) => (
                          <span
                            key={app.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] text-white"
                          >
                            {app.iconDataUrl && (
                              <img
                                src={app.iconDataUrl}
                                alt=""
                                className="h-3.5 w-3.5 shrink-0 rounded-[3px] object-contain"
                              />
                            )}
                            <span>{app.name}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${app.name}`}
                              onClick={() => {
                                const nextApps = (settings.customApps ?? []).filter(
                                  (a) => a.id !== app.id,
                                );
                                commit({ ...settings, customApps: nextApps });
                              }}
                              className="cursor-pointer border-0 bg-transparent p-0 text-white/60 hover:text-[#ff453a]"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    {installedApps.length > 0 && (
                      <div className="space-y-1.5 rounded-xl border border-[#2c2c2e]/70 bg-[#141416] p-2.5">
                        <input
                          type="text"
                          value={appQuery}
                          onChange={(e) => setAppQuery(e.target.value)}
                          placeholder={isBn ? "অ্যাপের নাম লিখুন..." : "Search installed apps..."}
                          className="w-full rounded-lg border border-white/10 bg-[#0b0b0d] px-2.5 py-1 text-xs text-white outline-none focus:border-[#0a84ff]"
                        />
                        <div className="max-h-[150px] space-y-1 overflow-y-auto pr-1">
                          {installedApps
                            .filter((a) =>
                              a.name.toLowerCase().includes(appQuery.trim().toLowerCase()),
                            )
                            .slice(0, 40)
                            .map((app) => {
                              const alreadyAdded = (settings.customApps ?? []).some(
                                (c) => c.target === app.target,
                              );
                              return (
                                <div
                                  key={app.target}
                                  className="flex items-center justify-between rounded-lg px-2 py-1 text-xs hover:bg-white/[0.05]"
                                >
                                  <span className="truncate text-white/90">{app.name}</span>
                                  <button
                                    type="button"
                                    disabled={alreadyAdded}
                                    onClick={() => {
                                      const newId = `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                                      const nextApps = [
                                        ...(settings.customApps ?? []),
                                        {
                                          id: newId,
                                          name: app.name,
                                          target: app.target,
                                          iconDataUrl: app.iconDataUrl ?? null,
                                        },
                                      ];
                                      commit({ ...settings, customApps: nextApps });
                                      if (!app.iconDataUrl) {
                                        void systemAppIcon(app.target).then((icon) => {
                                          if (!icon) return;
                                          commit({
                                            ...settings,
                                            customApps: nextApps.map((item) =>
                                              item.id === newId
                                                ? { ...item, iconDataUrl: icon }
                                                : item,
                                            ),
                                          });
                                        });
                                      }
                                    }}
                                    className="cursor-pointer rounded bg-[#2c2c2e] px-2 py-0.5 text-[10.5px] font-medium text-white hover:bg-[#0a84ff] disabled:opacity-40"
                                  >
                                    {alreadyAdded
                                      ? isBn
                                        ? "যুক্ত আছে"
                                        : "Added"
                                      : isBn
                                        ? "অ্যাড"
                                        : "Add"}
                                  </button>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

          {section === "pages" && (
            <div className="space-y-6">
              <AppleGroup title={msg.settings.sections.pages}>
                <div className="space-y-2 p-4">
                  <div className="mb-3 text-xs text-[#8e8e93]">
                    {msg.settings.pagesTab.description}
                  </div>
                  {visiblePageOrder.map((pageId, idx) => {
                    const isHidden = settings.hiddenPages.includes(pageId);
                    return (
                      <div
                        key={pageId}
                        className="flex items-center justify-between rounded-xl border border-[#2c2c2e]/60 bg-[#141416] p-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-4 font-mono text-xs text-[#8e8e93]">{idx + 1}.</span>
                          <span className="text-sm font-medium capitalize text-white">
                            {pageId === "calendar_hub"
                              ? isBn
                                ? "ক্যালেন্ডার হাব"
                                : "Calendar Hub"
                              : pageId === "notifications_feed"
                                ? isBn
                                  ? "সাম্প্রতিক নোটিফিকেশন"
                                  : "Recent Notifications"
                                : pageId === "system_shelf"
                                  ? isBn
                                    ? "সিস্টেম ও শেলফ"
                                    : "System & Shelf"
                                  : pageId}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePage(idx, -1)}
                            className="cursor-pointer rounded-lg border-0 bg-[#2c2c2e] px-2.5 py-1 text-xs text-white hover:bg-[#3a3a3c] disabled:opacity-30"
                          >
                            {msg.settings.pagesTab.moveUp}
                          </button>
                          <button
                            type="button"
                            disabled={idx === visiblePageOrder.length - 1}
                            onClick={() => movePage(idx, 1)}
                            className="cursor-pointer rounded-lg border-0 bg-[#2c2c2e] px-2.5 py-1 text-xs text-white hover:bg-[#3a3a3c] disabled:opacity-30"
                          >
                            {msg.settings.pagesTab.moveDown}
                          </button>
                          <button
                            type="button"
                            onClick={() => togglePageVisibility(pageId)}
                            className={`cursor-pointer rounded-lg border-0 px-2.5 py-1 text-xs font-semibold ${
                              isHidden
                                ? "bg-[#ff453a]/20 text-[#ff453a]"
                                : "bg-[#30d158]/20 text-[#30d158]"
                            }`}
                          >
                            {isHidden
                              ? msg.settings.pagesTab.hidden
                              : msg.settings.pagesTab.visible}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </AppleGroup>
            </div>
          )}

          {/* 4. NOTIFICATIONS & REMINDERS */}
          {section === "notifications" && (
            <div className="space-y-6">
              <AppleGroup title={isBn ? "নোটিফিকেশন ও প্রাইভেসি" : "Notification Popups & Preview"}>
                <div className="divide-y divide-[#2c2c2e]/50">
                  <AppleRow
                    label={isBn ? "নোটিফিকেশন পপআপ" : "Notification Popups"}
                    hint={
                      isBn
                        ? "ডায়নামিক আইল্যান্ডে উইন্ডোজ ও ব্রাউজার টোস্ট দেখান"
                        : "Show live OS & browser toasts inside the Dynamic Island"
                    }
                  >
                    <AppleToggle
                      checked={notifyCfg.enabled}
                      onChange={(v) => void commitNotify({ ...notifyCfg, enabled: v })}
                    />
                  </AppleRow>

                  {notifyDenied && (
                    <div
                      data-testid="notify-denied-banner"
                      className="space-y-2 bg-[#1c150c] px-4 py-3 text-xs"
                    >
                      <div className="font-semibold text-[#ff9f0a]">
                        {msg.home.scenes.notifyDeniedTitle}
                      </div>
                      <ul className="m-0 list-none space-y-0.5 p-0 text-[11px] text-[#d1d1d6]">
                        <li>{msg.home.scenes.notifyDeniedStep1}</li>
                        <li>{msg.home.scenes.notifyDeniedStep2}</li>
                        <li>{msg.home.scenes.notifyDeniedStep3}</li>
                      </ul>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void systemOpenNotificationSettings()}
                          className="cursor-pointer rounded-lg border-0 bg-[#0a84ff] px-3 py-1 text-[11px] font-semibold text-white"
                        >
                          {msg.home.scenes.openWindowsSettings}
                        </button>
                        <button
                          type="button"
                          onClick={() => void commitNotify({ ...notifyCfg, enabled: true })}
                          className="cursor-pointer rounded-lg border-0 bg-[#2c2c2e] px-3 py-1 text-[11px] font-medium text-white"
                        >
                          {msg.home.scenes.retry}
                        </button>
                      </div>
                    </div>
                  )}

                  <AppleRow
                    label="Hide Previews"
                    hint="Off shows standard-capped message previews with a More button for long texts"
                  >
                    <AppleToggle
                      checked={notifyCfg.hide_previews}
                      onChange={(v) => void commitNotify({ ...notifyCfg, hide_previews: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "নোটিফিকেশন থাকার সময়" : "Notification Display Time"}
                    hint={
                      isBn
                        ? "কত সেকেন্ড পর অটো-ডিসমিস হবে"
                        : "How long incoming notifications remain visible"
                    }
                  >
                    <div className="flex gap-1.5">
                      {[5, 8, 12, 15].map((secs) => (
                        <button
                          key={secs}
                          type="button"
                          onClick={() =>
                            void commit({ ...settings, notificationDurationSeconds: secs })
                          }
                          className={`cursor-pointer rounded-lg border-0 px-2.5 py-1 text-xs font-semibold ${
                            settings.notificationDurationSeconds === secs
                              ? "bg-[#0a84ff] text-white"
                              : "bg-[#2c2c2e] text-[#8e8e93] hover:text-white"
                          }`}
                        >
                          {secs}s
                        </button>
                      ))}
                    </div>
                  </AppleRow>

                  <AppleRow
                    label="Quiet in Full Screen"
                    hint="Suppress popups when games or presentations are active"
                  >
                    <AppleToggle
                      checked={notifyCfg.quiet_during_fullscreen}
                      onChange={(v) =>
                        void commitNotify({ ...notifyCfg, quiet_during_fullscreen: v })
                      }
                    />
                  </AppleRow>

                  <div className="flex items-center justify-between gap-3 p-4">
                    <button
                      type="button"
                      onClick={() =>
                        void notifyPushTest(
                          "Lumen",
                          "Test Alert",
                          "Your dynamic island notifications are active with crisp previews and More reader support.",
                        )
                      }
                      className="cursor-pointer rounded-lg border-0 bg-[#0a84ff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0071e3]"
                    >
                      Send Test Notification
                    </button>
                    <span className="text-[11px] text-[#30d158]">
                      Desktop & Browser Logo Sync Active
                    </span>
                  </div>
                </div>
              </AppleGroup>

              <AppleGroup title={isBn ? "টাইমড রিমাইন্ডার" : "Timed Reminders"}>
                <div className="divide-y divide-[#2c2c2e]/50">
                  <div className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <div className="text-[13px] font-medium text-white">Reminder Snooze</div>
                      <div className="text-[12px] text-[#8e8e93]">
                        Auto re-alert delay when clicking Snooze
                      </div>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-[#2c2c2e] p-0.5">
                      {[2, 3, 5, 10].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => void commit({ ...settings, reminderSnoozeMinutes: mins })}
                          className={`cursor-pointer rounded-md border-0 px-2.5 py-1 text-xs font-medium transition-colors ${
                            settings.reminderSnoozeMinutes === mins
                              ? "bg-[#636366] text-white shadow-sm"
                              : "bg-transparent text-[#8e8e93] hover:text-white"
                          }`}
                        >
                          {mins}m
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <div className="text-[13px] font-medium text-white">
                        Default Lead Reminder
                      </div>
                      <div className="text-[12px] text-[#8e8e93]">
                        How early to warn before a scheduled reminder
                      </div>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg bg-[#2c2c2e] p-0.5">
                      {[0, 5, 10, 15, 30].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() =>
                            void commit({ ...settings, reminderDefaultLeadMinutes: mins })
                          }
                          className={`cursor-pointer rounded-md border-0 px-2 py-1 text-xs font-medium transition-colors ${
                            settings.reminderDefaultLeadMinutes === mins
                              ? "bg-[#636366] text-white shadow-sm"
                              : "bg-transparent text-[#8e8e93] hover:text-white"
                          }`}
                        >
                          {mins === 0 ? "Exact" : `${mins}m`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </AppleGroup>
            </div>
          )}

          {/* 5. WIDGETS (Media, Hydration, Prayer & Location consolidated) */}
          {section === "widgets" && (
            <div className="space-y-6">
              <AppleGroup title="Media Exclusions">
                <div className="p-4">
                  <div className="text-[13px] font-medium text-white">Excluded Media Apps</div>
                  <div className="mb-2 text-[12px] text-[#8e8e93]">
                    Hide sessions from specific apps (comma-separated, e.g. discord, slack)
                  </div>
                  <input
                    type="text"
                    value={settings.mediaExclusions.join(", ")}
                    onChange={(e) => {
                      const arr = e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean);
                      void commit({ ...settings, mediaExclusions: arr });
                    }}
                    className="w-full rounded-lg border border-[#2c2c2e] bg-[#141416] px-3 py-2 text-xs text-white outline-none focus:border-[#0a84ff]"
                    placeholder="discord, zoom"
                  />
                </div>
              </AppleGroup>

              <AppleGroup title="Hydration Goal">
                <div className="space-y-3 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[13px] font-medium text-white">Daily Water Goal</div>
                      <div className="text-[12px] text-[#8e8e93]">Default is 1500 mL per day</div>
                    </div>
                    <span className="font-mono text-sm text-[#32ade6]">
                      {settings.waterGoalMl} mL
                    </span>
                  </div>
                  <input
                    type="range"
                    min={500}
                    max={4000}
                    step={100}
                    value={settings.waterGoalMl}
                    onChange={(e) =>
                      void commit({ ...settings, waterGoalMl: Number(e.target.value) })
                    }
                    className="w-full accent-[#32ade6]"
                  />
                </div>
              </AppleGroup>

              <AppleGroup title="Prayer Times & Location">
                <div className="divide-y divide-[#2c2c2e]/50">
                  <div className="p-4">
                    <div className="mb-2 text-[13px] font-medium text-white">
                      Calculation Method
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ["karachi", "Karachi (Bangladesh)"],
                          ["muslim_world_league", "MWL"],
                          ["egyptian", "Egyptian"],
                          ["umm_al_qura", "Umm al-Qura"],
                          ["north_america", "ISNA"],
                        ] as const
                      ).map(([method, label]) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => void prayerSetMethod(method, "hanafi")}
                          className="cursor-pointer rounded-lg border-0 bg-[#2c2c2e] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3a3a3c]"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <AppleRow
                    label={msg.settings.homeTab.locationOptIn}
                    hint={
                      isBn
                        ? "চালু থাকলে Windows লোকেশন থেকে নামাজ, সেহরি/ইফতার, কিবলা, সূর্যের আর্ক ও আবহাওয়া স্বয়ংক্রিয়ভাবে আপডেট হবে"
                        : "Automatically syncs prayer times, Iftar/Sehri, Qibla compass, Day Arc, and weather from your Windows location"
                    }
                  >
                    <AppleToggle
                      checked={settings.locationOptIn}
                      onChange={(v) => void commit({ ...settings, locationOptIn: v })}
                    />
                  </AppleRow>
                </div>
              </AppleGroup>

              <AppleGroup
                title={isBn ? "ক্যালেন্ডার হাব, সিঙ্ক ও ফোকাস" : "Calendar Hub, Sync & Focus"}
              >
                <div className="divide-y divide-[#2c2c2e]/70">
                  <AppleRow
                    label={isBn ? "সপ্তাহের প্রথম দিন" : "First Day of Week"}
                    hint={isBn ? "ক্যালেন্ডার গ্রিডের প্রথম কলাম" : "First column of the calendar grid"}
                  >
                    <select
                      value={settings.calendarFirstDayOfWeek}
                      onChange={(e) =>
                        void commit({
                          ...settings,
                          calendarFirstDayOfWeek: Number(e.target.value) === 6 ? 6 : 0,
                        })
                      }
                      className="rounded-lg border border-[#38383a] bg-[#2c2c2e] px-2.5 py-1 text-xs text-white outline-none"
                    >
                      <option value={0}>{isBn ? "রবিবার (Sunday)" : "Sunday"}</option>
                      <option value={6}>{isBn ? "শনিবার (Saturday)" : "Saturday"}</option>
                    </select>
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "কালার-ব্লাইন্ড মার্কার" : "Color-Blind Friendly Marks"}
                    hint={
                      isBn
                        ? "শুধু রঙের বদলে ডট, বার, ডায়মন্ড ও রিং শেপ ব্যবহার করে"
                        : "Renders distinct shapes (dot, bar, diamond, ring) beside legend keys"
                    }
                  >
                    <AppleToggle
                      checked={settings.calendarColorBlindMarks}
                      onChange={(v) => void commit({ ...settings, calendarColorBlindMarks: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "নামাজের সময় ফোকাস চললে" : "When Prayer Arrives During Focus"}
                    hint={
                      isBn
                        ? "ফোকাস টাইমার চলার সময় আজান/ওয়াক্ত এলে আচরণ"
                        : "Ask first (default), auto-pause Focus, or ignore prayer arrival"
                    }
                  >
                    <select
                      value={settings.calendarPrayerPauseMode}
                      onChange={(e) =>
                        void commit({
                          ...settings,
                          calendarPrayerPauseMode: e.target.value as
                            "ask" | "auto_pause" | "ignore",
                        })
                      }
                      className="rounded-lg border border-[#38383a] bg-[#2c2c2e] px-2.5 py-1 text-xs text-white outline-none"
                    >
                      <option value="ask">{isBn ? "জিজ্ঞাসা করুন" : "Ask"}</option>
                      <option value="auto_pause">{isBn ? "অটো পজ" : "Auto-pause"}</option>
                      <option value="ignore">{isBn ? "চালিয়ে যান" : "Ignore"}</option>
                    </select>
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "ফোকাস টাইমার (মি.)" : "Focus Flow Timings"}
                    hint={
                      isBn
                        ? "ফোকাস / ছোট বিরতি / দীর্ঘ বিরতি (মিনিট) এবং রাউন্ড"
                        : "Focus / short break / long break (min) and rounds per cycle"
                    }
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <input
                        type="number"
                        min={5}
                        max={120}
                        aria-label="Focus minutes"
                        value={settings.focusMinutes}
                        onChange={(e) =>
                          void commit({
                            ...settings,
                            focusMinutes: Math.max(5, Math.min(120, Number(e.target.value) || 25)),
                          })
                        }
                        className="w-12 rounded border border-[#38383a] bg-[#2c2c2e] px-1.5 py-1 text-center text-white"
                      />
                      <input
                        type="number"
                        min={1}
                        max={30}
                        aria-label="Short break minutes"
                        value={settings.focusShortBreakMinutes}
                        onChange={(e) =>
                          void commit({
                            ...settings,
                            focusShortBreakMinutes: Math.max(
                              1,
                              Math.min(30, Number(e.target.value) || 5),
                            ),
                          })
                        }
                        className="w-12 rounded border border-[#38383a] bg-[#2c2c2e] px-1.5 py-1 text-center text-white"
                      />
                      <input
                        type="number"
                        min={5}
                        max={60}
                        aria-label="Long break minutes"
                        value={settings.focusLongBreakMinutes}
                        onChange={(e) =>
                          void commit({
                            ...settings,
                            focusLongBreakMinutes: Math.max(
                              5,
                              Math.min(60, Number(e.target.value) || 15),
                            ),
                          })
                        }
                        className="w-12 rounded border border-[#38383a] bg-[#2c2c2e] px-1.5 py-1 text-center text-white"
                      />
                      <input
                        type="number"
                        min={1}
                        max={8}
                        aria-label="Focus rounds"
                        value={settings.focusRounds}
                        onChange={(e) =>
                          void commit({
                            ...settings,
                            focusRounds: Math.max(1, Math.min(8, Number(e.target.value) || 4)),
                          })
                        }
                        className="w-12 rounded border border-[#38383a] bg-[#2c2c2e] px-1.5 py-1 text-center text-white"
                      />
                    </div>
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "সোশ্যাল ব্লকার সক্রিয়" : "Social Blocker Chip Armed"}
                    hint={
                      isBn
                        ? "ফোকাস চলাকালীন সোশ্যাল ডিস্ট্র্যাকশন গার্ড সক্রিয় রাখে"
                        : "Arms distraction blocking during active Focus sessions"
                    }
                  >
                    <AppleToggle
                      checked={settings.calendarSocialBlockArmed}
                      onChange={(v) => void commit({ ...settings, calendarSocialBlockArmed: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label="Google OAuth Client ID"
                    hint="Bring-your-own Desktop App Client ID for PKCE loopback sync"
                  >
                    <input
                      type="text"
                      value={settings.calendarGoogleClientId}
                      placeholder="xxx.apps.googleusercontent.com"
                      onChange={(e) =>
                        void commit({ ...settings, calendarGoogleClientId: e.target.value })
                      }
                      className="w-48 rounded-lg border border-[#38383a] bg-[#2c2c2e] px-2.5 py-1 text-xs text-white outline-none"
                    />
                  </AppleRow>

                  <AppleRow
                    label="Microsoft OAuth Client ID"
                    hint="Bring-your-own Entra Public Client ID for Graph calendarView/delta"
                  >
                    <input
                      type="text"
                      value={settings.calendarMicrosoftClientId}
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                      onChange={(e) =>
                        void commit({ ...settings, calendarMicrosoftClientId: e.target.value })
                      }
                      className="w-48 rounded-lg border border-[#38383a] bg-[#2c2c2e] px-2.5 py-1 text-xs text-white outline-none"
                    />
                  </AppleRow>

                  <AppleRow
                    label={
                      isBn ? "লুমেনের কাজ ক্যালেন্ডারে যুক্ত করুন" : "Add Lumen Tasks to My Calendar"
                    }
                    hint={
                      isBn
                        ? "ঐচ্ছিক write-back: সময়যুক্ত কাজগুলো সংযুক্ত ক্যালেন্ডারে পাঠায়"
                        : "Off by default · requires write scope when connecting Google or Microsoft"
                    }
                  >
                    <AppleToggle
                      checked={settings.calendarWritebackTasks}
                      onChange={(v) => void commit({ ...settings, calendarWritebackTasks: v })}
                    />
                  </AppleRow>

                  <AppleRow
                    label={isBn ? "সব ক্যালেন্ডার ডেটা মুছুন" : "Delete All Calendar Data"}
                    hint={
                      isBn
                        ? "লোকাল কাজ, রিমাইন্ডার, ক্যাশড ইভেন্ট ও Credential Manager টোকেন মুছে দেয়"
                        : "Wipes local tasks, reminders, cached external events, and stored OAuth tokens"
                    }
                  >
                    <button
                      type="button"
                      onClick={() => void calendarHubDeleteAllData()}
                      className="cursor-pointer rounded-lg border border-[#ff453a]/40 bg-[#ff453a]/15 px-3 py-1 text-xs font-semibold text-[#ff453a]"
                    >
                      {isBn ? "সব ডেটা মুছুন" : "Delete all calendar data"}
                    </button>
                  </AppleRow>
                </div>
              </AppleGroup>
            </div>
          )}

          {/* 6. PLUGINS */}
          {section === "plugins" && (
            <div className="space-y-6">
              <AppleGroup title="Installed Plugins">
                <div className="space-y-3 p-4">
                  {effectivePlugins.length === 0 ? (
                    <div className="py-2 text-xs text-[#8e8e93]">
                      No third-party plugins installed. Drop plugins into{" "}
                      <code className="text-[#0a84ff]">%APPDATA%\Lumen\plugins</code>.
                    </div>
                  ) : (
                    effectivePlugins.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border border-[#2c2c2e]/60 bg-[#141416] p-3"
                      >
                        <div>
                          <div className="text-sm font-medium text-white">{p.name}</div>
                          <div className="text-xs text-[#8e8e93]">
                            v{p.version} · {p.permissions.join(", ")}
                          </div>
                        </div>
                        <span className="rounded bg-[#30d158]/20 px-2 py-0.5 text-xs text-[#30d158]">
                          Active
                        </span>
                      </div>
                    ))
                  )}
                  {onReloadPlugins && (
                    <button
                      type="button"
                      onClick={onReloadPlugins}
                      className="mt-2 cursor-pointer rounded-lg border-0 bg-[#2c2c2e] px-3 py-1.5 text-xs text-white hover:bg-[#3a3a3c]"
                    >
                      Reload Plugins
                    </button>
                  )}
                </div>
              </AppleGroup>
            </div>
          )}

          {/* 7. PRIVACY */}
          {section === "privacy" && (
            <div className="space-y-6" data-testid="settings-privacy-section">
              <AppleGroup title={msg.settings.privacyTab.title}>
                <div className="space-y-4 p-4">
                  <div className="rounded-xl border border-[#30d158]/30 bg-[#30d158]/10 px-3.5 py-2.5 text-xs text-[#e5e5ea]">
                    {msg.settings.privacyTab.promise}
                  </div>
                  <div className="text-xs font-semibold text-[#98989d]">
                    {msg.settings.privacyTab.tableTitle}
                  </div>
                  <div className="overflow-hidden rounded-xl border border-[#2c2c2e]/70 bg-[#141416]">
                    <div className="grid grid-cols-12 border-b border-[#2c2c2e]/70 px-3 py-2 text-[11px] font-semibold text-[#8e8e93]">
                      <div className="col-span-4">{msg.settings.privacyTab.colItem}</div>
                      <div className="col-span-5">{msg.settings.privacyTab.colWhere}</div>
                      <div className="col-span-3 text-right">
                        {msg.settings.privacyTab.colDefault}
                      </div>
                    </div>
                    {[
                      msg.settings.privacyTab.rows.tasks,
                      msg.settings.privacyTab.rows.clipboard,
                      msg.settings.privacyTab.rows.notifications,
                      msg.settings.privacyTab.rows.location,
                      msg.settings.privacyTab.rows.calendar,
                      msg.settings.privacyTab.rows.sounds,
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="grid grid-cols-12 items-center gap-2 border-b border-[#2c2c2e]/40 px-3 py-2 text-xs last:border-b-0"
                      >
                        <div className="col-span-4 font-medium text-white">{row.label}</div>
                        <div className="col-span-5 text-[#98989d]">{row.where}</div>
                        <div className="col-span-3 text-right text-[11px] text-[#30d158]">
                          {row.status}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </AppleGroup>

              <AppleGroup title={msg.settings.privacyTab.protectionGroup}>
                <div className="divide-y divide-[#2c2c2e]/50">
                  <AppleRow
                    label={msg.settings.privacyTab.hideShare}
                    hint={msg.settings.privacyTab.hideShareHint}
                  >
                    <AppleToggle
                      checked={settings.hideFromScreenSharing}
                      onChange={(v) => void commit({ ...settings, hideFromScreenSharing: v })}
                    />
                  </AppleRow>
                  <AppleRow
                    label={msg.settings.privacyTab.updateCheck}
                    hint={msg.settings.privacyTab.updateCheckHint}
                  >
                    <AppleToggle
                      checked={settings.updateCheckEnabled}
                      onChange={(v) => void commit({ ...settings, updateCheckEnabled: v })}
                    />
                  </AppleRow>
                </div>
              </AppleGroup>

              <AppleGroup title={msg.settings.privacyTab.actionsGroup}>
                <div className="divide-y divide-[#2c2c2e]/50">
                  <AppleRow
                    label={msg.settings.privacyTab.exportLogs}
                    hint={msg.settings.privacyTab.exportLogsHint}
                  >
                    <button
                      type="button"
                      data-testid="privacy-export-logs-btn"
                      onClick={() => void handleExportLogs()}
                      className="cursor-pointer rounded-lg border border-[#38383a] bg-[#2c2c2e] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3a3a3c]"
                    >
                      {msg.settings.privacyTab.exportLogs}
                    </button>
                  </AppleRow>
                  {exportPathNotice && (
                    <div
                      data-testid="privacy-export-result"
                      className="bg-[#141416] px-4 py-2.5 text-[11px] text-[#30d158]"
                    >
                      {msg.settings.privacyTab.exportSaved}{" "}
                      <span className="font-mono text-[#e5e5ea]">{exportPathNotice}</span>
                    </div>
                  )}

                  <AppleRow
                    label={msg.settings.privacyTab.deleteAll}
                    hint={msg.settings.privacyTab.deleteAllHint}
                  >
                    {!deleteConfirmOpen ? (
                      <button
                        type="button"
                        data-testid="privacy-delete-all-btn"
                        onClick={() => setDeleteConfirmOpen(true)}
                        className="cursor-pointer rounded-lg border border-[#ff453a]/40 bg-[#ff453a]/15 px-3 py-1.5 text-xs font-semibold text-[#ff453a] hover:bg-[#ff453a]/25"
                      >
                        {msg.settings.privacyTab.deleteAll}
                      </button>
                    ) : (
                      <span className="text-[11px] font-medium text-[#ff9f0a]">Confirm below</span>
                    )}
                  </AppleRow>

                  {deleteConfirmOpen && (
                    <div
                      data-testid="privacy-delete-confirm-box"
                      className="space-y-3 bg-[#1c1012] px-4 py-3.5"
                    >
                      <div className="text-xs font-semibold text-white">
                        {msg.settings.privacyTab.confirmTitle}
                      </div>
                      <div className="text-[11px] text-[#d1d1d6]">
                        {msg.settings.privacyTab.confirmBody}
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmOpen(false)}
                          disabled={deleteBusy}
                          className="cursor-pointer rounded-lg border-0 bg-[#2c2c2e] px-3 py-1.5 text-xs text-white hover:bg-[#3a3a3c]"
                        >
                          {msg.settings.privacyTab.cancelAction}
                        </button>
                        <button
                          type="button"
                          data-testid="privacy-confirm-erase-btn"
                          onClick={() => void handleDeleteAllData()}
                          disabled={deleteBusy}
                          className="cursor-pointer rounded-lg border-0 bg-[#ff453a] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                        >
                          {msg.settings.privacyTab.confirmAction}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </AppleGroup>
            </div>
          )}

          {/* 8. ABOUT */}
          {section === "about" && (
            <div className="space-y-6" data-testid="settings-about-section">
              <AppleGroup title="About Lumen">
                <div className="space-y-3 p-6 text-center">
                  <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0a84ff] to-[#bf5af2] text-3xl font-black text-white shadow-lg">
                    L
                  </div>
                  <h2 className="m-0 text-lg font-bold text-white">Lumen for Windows</h2>
                  <p className="mx-auto m-0 max-w-sm text-xs text-[#8e8e93]">
                    Free, open-source Dynamic Island engineered for Windows 10 & 11 with native DWM
                    and 60fps/120fps motion.
                  </p>
                  <div className="pt-2 text-[11px] text-[#636366]">
                    Version 0.1.0 Public Beta · {msg.settings.aboutTab.licenseBadge}
                  </div>
                </div>
              </AppleGroup>

              <AppleGroup title={msg.settings.aboutTab.linksTitle}>
                <div className="divide-y divide-[#2c2c2e]/50">
                  <AppleRow label={msg.settings.aboutTab.repo} hint="github.com/devabunayem/lumen">
                    <button
                      type="button"
                      onClick={() =>
                        void calendarHubOpenExternalUrl("https://github.com/devabunayem/lumen")
                      }
                      className="cursor-pointer rounded-lg border-0 bg-[#2c2c2e] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3a3a3c]"
                    >
                      GitHub
                    </button>
                  </AppleRow>
                  <AppleRow
                    label={msg.settings.aboutTab.reportBug}
                    hint="github.com/devabunayem/lumen/issues"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        void calendarHubOpenExternalUrl(
                          "https://github.com/devabunayem/lumen/issues",
                        )
                      }
                      className="cursor-pointer rounded-lg border-0 bg-[#2c2c2e] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3a3a3c]"
                    >
                      Issues
                    </button>
                  </AppleRow>
                  <AppleRow
                    label={msg.settings.aboutTab.privacyPolicy}
                    hint="Local-first guarantee & full controls"
                  >
                    <button
                      type="button"
                      onClick={() => setSection("privacy")}
                      className="cursor-pointer rounded-lg border-0 bg-[#2c2c2e] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3a3a3c]"
                    >
                      {msg.settings.sections.privacy}
                    </button>
                  </AppleRow>
                </div>
              </AppleGroup>

              <AppleGroup title={msg.settings.aboutTab.onboardingGroup}>
                <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <button
                    type="button"
                    data-testid="about-replay-welcome-btn"
                    onClick={() => void handleReplayOnboarding(false)}
                    className="cursor-pointer rounded-lg border-0 bg-[#0a84ff] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
                  >
                    {msg.settings.aboutTab.replayWelcome}
                  </button>
                  <button
                    type="button"
                    data-testid="about-replay-coach-btn"
                    onClick={() => void handleReplayOnboarding(true)}
                    className="cursor-pointer rounded-lg border-0 bg-[#2c2c2e] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#3a3a3c]"
                  >
                    {msg.settings.aboutTab.replayCoach}
                  </button>
                </div>
              </AppleGroup>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function AppleGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="px-1 text-xs font-semibold tracking-wide text-[#8e8e93]">{title}</div>
      <div
        className="overflow-hidden rounded-2xl shadow-sm"
        style={{
          backgroundColor: "#0c0c0e",
          border: "1px solid var(--hairline)",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function AppleRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between p-4">
      <div className="pr-4">
        <div className="text-[13px] font-medium text-white">{label}</div>
        {hint && <div className="mt-0.5 text-[12px] text-[#8e8e93]">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function AppleToggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
        checked ? "bg-[#30d158]" : "bg-[#39393d]"
      }`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}
