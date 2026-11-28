import { useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BellIcon,
  CalendarIcon,
  CheckIcon,
  CompassIcon,
  MusicNoteIcon,
  ShieldIcon,
} from "../design/icons";
import { Lumi } from "../design/lumi";
import { getMotionTransition } from "../design/motion";
import { BASE_GEOMETRY, COLOR_TOKENS } from "../design/tokens";
import { getMessages } from "../i18n";
import { formatDigits, interpolateMsg } from "../i18n/digits";
import type { PrayerCityPreset } from "../lib/ipc";
import { resolveSettingsScaleFactor, type LumenSettings } from "../settings";

function StepPresence({ animated, children }: { animated: boolean; children: ReactNode }) {
  if (!animated) {
    return <>{children}</>;
  }
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {children}
    </AnimatePresence>
  );
}

const FALLBACK_CITIES: PrayerCityPreset[] = [
  {
    id: "dhaka",
    name_en: "Dhaka",
    name_bn: "ঢাকা",
    latitude: 23.8103,
    longitude: 90.4125,
    tz_offset_minutes: 360,
  },
  {
    id: "chattogram",
    name_en: "Chattogram",
    name_bn: "চট্টগ্রাম",
    latitude: 22.3569,
    longitude: 91.7832,
    tz_offset_minutes: 360,
  },
  {
    id: "khulna",
    name_en: "Khulna",
    name_bn: "খুলনা",
    latitude: 22.8456,
    longitude: 89.5403,
    tz_offset_minutes: 360,
  },
  {
    id: "sylhet",
    name_en: "Sylhet",
    name_bn: "সিলেট",
    latitude: 24.8949,
    longitude: 91.8687,
    tz_offset_minutes: 360,
  },
  {
    id: "rajshahi",
    name_en: "Rajshahi",
    name_bn: "রাজশাহী",
    latitude: 24.3745,
    longitude: 88.6042,
    tz_offset_minutes: 360,
  },
  {
    id: "barishal",
    name_en: "Barishal",
    name_bn: "বরিশাল",
    latitude: 22.701,
    longitude: 90.3535,
    tz_offset_minutes: 360,
  },
  {
    id: "rangpur",
    name_en: "Rangpur",
    name_bn: "রংপুর",
    latitude: 25.7439,
    longitude: 89.2752,
    tz_offset_minutes: 360,
  },
  {
    id: "mymensingh",
    name_en: "Mymensingh",
    name_bn: "ময়মনসিংহ",
    latitude: 24.7471,
    longitude: 90.4203,
    tz_offset_minutes: 360,
  },
];

const SCALE_OPTIONS: ReadonlyArray<{ id: LumenSettings["scale"]; label: string }> = [
  { id: "auto", label: "Auto" },
  { id: "100", label: "100%" },
  { id: "115", label: "115%" },
  { id: "130", label: "130%" },
  { id: "150", label: "150%" },
];

export interface NotchOnboardingProps {
  step: number;
  settings: LumenSettings;
  cities: PrayerCityPreset[];
  selectedCityId?: string;
  notifyDenied?: boolean;
  calendarConnectedCount?: number;
  reduceMotion: boolean;
  onStepChange: (nextStep: number) => void;
  onPatchSettings: (patch: Partial<LumenSettings>) => void;
  onSelectCity: (cityId: string) => void;
  onRequestNotifications: () => Promise<"allowed" | "denied" | "unavailable"> | void;
  onOpenNotificationSettings: () => void;
  onOpenCalendarConnect: () => void;
  onOpenPrivacySettings: () => void;
  onFinish: (addSampleTask: boolean) => void;
  onSkipAll: () => void;
}

export function NotchOnboarding({
  step,
  settings,
  cities,
  selectedCityId,
  notifyDenied = false,
  calendarConnectedCount = 0,
  reduceMotion,
  onStepChange,
  onPatchSettings,
  onSelectCity,
  onRequestNotifications,
  onOpenNotificationSettings,
  onOpenCalendarConnect,
  onOpenPrivacySettings,
  onFinish,
  onSkipAll,
}: NotchOnboardingProps) {
  const safeStep = Math.max(0, Math.min(5, step));
  const msg = getMessages(settings.language);
  const isBn = settings.language === "bn";
  const [cityQuery, setCityQuery] = useState("");
  const [chosenCityId, setChosenCityId] = useState(selectedCityId ?? "dhaka");
  const [addSampleTask, setAddSampleTask] = useState(true);
  const [localNotifyDenied, setLocalNotifyDenied] = useState(notifyDenied);

  const cityList = cities.length > 0 ? cities : FALLBACK_CITIES;
  const filteredCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) {
      return cityList.slice(0, 6);
    }
    return cityList
      .filter((c) => c.name_en.toLowerCase().includes(q) || c.name_bn.includes(q))
      .slice(0, 6);
  }, [cityList, cityQuery]);

  const activeCity = cityList.find((c) => c.id === chosenCityId) ?? cityList[0];
  const transition = getMotionTransition("smooth", reduceMotion);
  const effectiveDenied = notifyDenied || localNotifyDenied;

  const handleToggleNotify = async () => {
    if (settings.notificationsEnabled) {
      setLocalNotifyDenied(false);
      onPatchSettings({ notificationsEnabled: false });
      return;
    }
    const res = await onRequestNotifications();
    if (res === "denied") {
      setLocalNotifyDenied(true);
    } else {
      setLocalNotifyDenied(false);
    }
  };

  return (
    <div
      data-testid={`onboarding-step-${safeStep}`}
      className="relative flex h-full w-full flex-col justify-between overflow-hidden px-[18px] py-[14px]"
      style={{
        width: `${BASE_GEOMETRY.homeExpanded.width}px`,
        height: `${BASE_GEOMETRY.homeExpanded.height}px`,
        background: "var(--surface)",
        color: COLOR_TOKENS.textPrimary,
      }}
    >
      {/* Top progress header */}
      <div className="flex h-[24px] shrink-0 items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-md text-[10px] font-bold text-white"
            style={{ backgroundColor: COLOR_TOKENS.accentBlue }}
          >
            L
          </span>
          <span className="text-[11px] font-medium" style={{ color: COLOR_TOKENS.textSecondary }}>
            {formatDigits(
              interpolateMsg(msg.onboarding.stepOf, { step: safeStep + 1, total: 6 }),
              settings.banglaDigits,
            )}
          </span>
          <div className="flex items-center gap-1">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <span
                key={idx}
                className="h-[5px] rounded-full transition-all"
                style={{
                  width: idx === safeStep ? "14px" : "5px",
                  backgroundColor:
                    idx <= safeStep ? COLOR_TOKENS.accentBlue : "var(--surface-button)",
                }}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          data-testid="onboarding-skip-all"
          onClick={onSkipAll}
          className="cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-medium hover:underline"
          style={{ color: COLOR_TOKENS.textSecondary }}
        >
          {msg.onboarding.skip}
        </button>
      </div>

      {/* Main crossfading body */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center py-1">
        <StepPresence animated={!reduceMotion}>
          <motion.div
            key={safeStep}
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
            transition={transition}
            className="flex h-full w-full flex-col justify-center"
          >
            {/* S1 Welcome */}
            {safeStep === 0 && (
              <div className="flex items-center gap-5 px-2">
                <div className="shrink-0">
                  <Lumi size={72} mood="happy" reducedMotion={reduceMotion} talking={false} />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <h2 className="m-0 text-[17px] leading-snug font-semibold text-white">
                    {msg.onboarding.s1.title}
                  </h2>
                  <p
                    className="m-0 text-[12px] leading-relaxed"
                    style={{ color: COLOR_TOKENS.textSecondary }}
                  >
                    {msg.onboarding.s1.subtitle}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-medium"
                      style={{
                        backgroundColor: "var(--surface-button)",
                        color: COLOR_TOKENS.accentGreen,
                      }}
                    >
                      <ShieldIcon size={11} />
                      {isBn ? "১০০% লোকাল-ফার্স্ট" : "100% Local-First · Zero Telemetry"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* S2 Language & Size */}
            {safeStep === 1 && (
              <div className="flex flex-col gap-3 px-1">
                <div>
                  <h2 className="m-0 text-[15px] font-semibold text-white">
                    {msg.onboarding.s2.title}
                  </h2>
                  <p className="m-0 text-[11.5px]" style={{ color: COLOR_TOKENS.textSecondary }}>
                    {msg.onboarding.s2.subtitle}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div
                    className="rounded-[16px] border p-3"
                    style={{
                      backgroundColor: COLOR_TOKENS.glassCardBg,
                      borderColor: COLOR_TOKENS.glassCardBorder,
                    }}
                  >
                    <div
                      className="mb-2 text-[11px] font-semibold"
                      style={{ color: COLOR_TOKENS.textSecondary }}
                    >
                      {msg.onboarding.s2.languageLabel}
                    </div>
                    <div className="flex gap-2">
                      {(["en", "bn"] as const).map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          data-testid={`onboarding-lang-${lang}`}
                          onClick={() =>
                            onPatchSettings({
                              language: lang,
                              banglaDigits: lang === "bn",
                            })
                          }
                          className="flex-1 cursor-pointer rounded-xl py-1.5 text-xs font-semibold transition-colors"
                          style={{
                            backgroundColor:
                              settings.language === lang
                                ? COLOR_TOKENS.accentBlue
                                : "var(--surface-button)",
                            color: COLOR_TOKENS.textPrimary,
                          }}
                        >
                          {lang === "en" ? "English" : "বাংলা"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    className="rounded-[16px] border p-3"
                    style={{
                      backgroundColor: COLOR_TOKENS.glassCardBg,
                      borderColor: COLOR_TOKENS.glassCardBorder,
                    }}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span
                        className="text-[11px] font-semibold"
                        style={{ color: COLOR_TOKENS.textSecondary }}
                      >
                        {msg.onboarding.s2.scaleLabel}
                      </span>
                      <span className="text-[10.5px]" style={{ color: COLOR_TOKENS.accentBlue }}>
                        {formatDigits(
                          interpolateMsg(msg.onboarding.s2.previewSize, {
                            width: Math.round(
                              BASE_GEOMETRY.homeExpanded.width *
                                resolveSettingsScaleFactor(settings.scale),
                            ),
                            height: Math.round(
                              BASE_GEOMETRY.homeExpanded.height *
                                resolveSettingsScaleFactor(settings.scale),
                            ),
                          }),
                          settings.banglaDigits,
                        )}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SCALE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`onboarding-scale-${opt.id}`}
                          onClick={() => onPatchSettings({ scale: opt.id })}
                          className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold"
                          style={{
                            backgroundColor:
                              settings.scale === opt.id
                                ? COLOR_TOKENS.accentBlue
                                : "var(--surface-button)",
                            color: COLOR_TOKENS.textPrimary,
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* S3 City & Prayer */}
            {safeStep === 2 && (
              <div className="flex flex-col gap-2.5 px-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="m-0 text-[15px] font-semibold text-white">
                      {msg.onboarding.s3.title}
                    </h2>
                    <p className="m-0 text-[11px]" style={{ color: COLOR_TOKENS.textSecondary }}>
                      {msg.onboarding.s3.subtitle}
                    </p>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-medium"
                    style={{
                      backgroundColor: "var(--surface-button)",
                      color: COLOR_TOKENS.accentGreen,
                    }}
                  >
                    {msg.onboarding.s3.selectedPrefix}{" "}
                    {isBn ? activeCity.name_bn : activeCity.name_en}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <CompassIcon
                      size={13}
                      className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-white/50"
                    />
                    <input
                      type="text"
                      value={cityQuery}
                      onChange={(e) => setCityQuery(e.target.value)}
                      placeholder={msg.onboarding.s3.searchPlaceholder}
                      data-testid="onboarding-city-search"
                      className="w-full rounded-xl border py-1.5 pr-3 pl-8 text-xs text-white outline-none"
                      style={{
                        backgroundColor: COLOR_TOKENS.glassCardBg,
                        borderColor: COLOR_TOKENS.glassCardBorder,
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.locationOptIn}
                    data-testid="onboarding-gps-toggle"
                    onClick={() => onPatchSettings({ locationOptIn: !settings.locationOptIn })}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: COLOR_TOKENS.glassCardBg,
                      borderColor: settings.locationOptIn
                        ? COLOR_TOKENS.accentGreen
                        : COLOR_TOKENS.glassCardBorder,
                      color: COLOR_TOKENS.textPrimary,
                    }}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: settings.locationOptIn
                          ? COLOR_TOKENS.accentGreen
                          : "var(--surface-button)",
                      }}
                    />
                    <span className="whitespace-nowrap">{msg.onboarding.s3.gpsToggle}</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {filteredCities.map((c) => {
                    const active = c.id === chosenCityId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        data-testid={`onboarding-city-${c.id}`}
                        onClick={() => {
                          setChosenCityId(c.id);
                          onSelectCity(c.id);
                        }}
                        className="flex cursor-pointer items-center justify-between rounded-xl border px-2.5 py-1.5 text-left text-[11.5px] font-medium"
                        style={{
                          backgroundColor: active
                            ? COLOR_TOKENS.glassCardBg
                            : "var(--surface-raised)",
                          borderColor: active
                            ? COLOR_TOKENS.accentBlue
                            : COLOR_TOKENS.glassCardBorder,
                          color: COLOR_TOKENS.textPrimary,
                        }}
                      >
                        <span className="truncate">{isBn ? c.name_bn : c.name_en}</span>
                        <span className="text-[10px]" style={{ color: COLOR_TOKENS.textSecondary }}>
                          {isBn ? c.name_en : c.name_bn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* S5 Optional Connections */}
            {safeStep === 3 && (
              <div className="flex flex-col gap-2.5 px-1">
                <div>
                  <h2 className="m-0 text-[15px] font-semibold text-white">
                    {msg.onboarding.s5.title}
                  </h2>
                  <p className="m-0 text-[11px]" style={{ color: COLOR_TOKENS.textSecondary }}>
                    {msg.onboarding.s5.subtitle}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {/* Notifications */}
                  <div
                    className="flex flex-col justify-between rounded-[16px] border p-2.5"
                    style={{
                      backgroundColor: COLOR_TOKENS.glassCardBg,
                      borderColor: COLOR_TOKENS.glassCardBorder,
                    }}
                  >
                    <div>
                      <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-white">
                        <BellIcon size={13} />
                        <span>{msg.onboarding.s5.notifyTitle}</span>
                      </div>
                      <p
                        className="m-0 text-[10.5px] leading-snug"
                        style={{ color: COLOR_TOKENS.textSecondary }}
                      >
                        {effectiveDenied
                          ? msg.home.scenes.notifyDeniedTitle
                          : msg.onboarding.s5.notifyDesc}
                      </p>
                    </div>
                    <div className="mt-2 flex items-center gap-1.5">
                      {effectiveDenied ? (
                        <button
                          type="button"
                          onClick={onOpenNotificationSettings}
                          className="cursor-pointer rounded-lg px-2 py-1 text-[10.5px] font-semibold text-white"
                          style={{ backgroundColor: COLOR_TOKENS.accentOrange }}
                        >
                          {msg.home.scenes.openWindowsSettings}
                        </button>
                      ) : (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={settings.notificationsEnabled}
                          data-testid="onboarding-notify-toggle"
                          onClick={() => void handleToggleNotify()}
                          className="cursor-pointer rounded-lg px-2.5 py-1 text-[10.5px] font-semibold text-white"
                          style={{
                            backgroundColor: settings.notificationsEnabled
                              ? COLOR_TOKENS.accentGreen
                              : "var(--surface-button)",
                          }}
                        >
                          {settings.notificationsEnabled
                            ? isBn
                              ? "চালু আছে"
                              : "Enabled"
                            : isBn
                              ? "চালু করুন (ঐচ্ছিক)"
                              : "Off · Enable"}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Calendar */}
                  <div
                    className="flex flex-col justify-between rounded-[16px] border p-2.5"
                    style={{
                      backgroundColor: COLOR_TOKENS.glassCardBg,
                      borderColor: COLOR_TOKENS.glassCardBorder,
                    }}
                  >
                    <div>
                      <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-white">
                        <CalendarIcon size={13} />
                        <span>{msg.onboarding.s5.calendarTitle}</span>
                      </div>
                      <p
                        className="m-0 text-[10.5px] leading-snug"
                        style={{ color: COLOR_TOKENS.textSecondary }}
                      >
                        {calendarConnectedCount > 0
                          ? `${calendarConnectedCount} connected`
                          : msg.onboarding.s5.calendarDesc}
                      </p>
                    </div>
                    <div className="mt-2">
                      <button
                        type="button"
                        data-testid="onboarding-calendar-connect"
                        onClick={onOpenCalendarConnect}
                        className="cursor-pointer rounded-lg px-2.5 py-1 text-[10.5px] font-semibold text-white"
                        style={{ backgroundColor: COLOR_TOKENS.accentBlue }}
                      >
                        {msg.onboarding.s5.calendarCta}
                      </button>
                    </div>
                  </div>

                  {/* Music & Video */}
                  <div
                    className="flex flex-col justify-between rounded-[16px] border p-2.5"
                    style={{
                      backgroundColor: COLOR_TOKENS.glassCardBg,
                      borderColor: COLOR_TOKENS.glassCardBorder,
                    }}
                  >
                    <div>
                      <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-white">
                        <MusicNoteIcon size={13} />
                        <span>{msg.onboarding.s5.musicTitle}</span>
                      </div>
                      <p
                        className="m-0 text-[10.5px] leading-snug"
                        style={{ color: COLOR_TOKENS.textSecondary }}
                      >
                        {msg.onboarding.s5.musicDesc}
                      </p>
                    </div>
                    <div
                      className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-semibold"
                      style={{ color: COLOR_TOKENS.accentGreen }}
                    >
                      <CheckIcon size={12} />
                      <span>{isBn ? "অটোমেটিক প্রস্তুত" : "Ready automatically"}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* S6 Privacy & Basics */}
            {safeStep === 4 && (
              <div className="flex flex-col gap-2.5 px-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="m-0 text-[15px] font-semibold text-white">
                      {msg.onboarding.s6.title}
                    </h2>
                    <p className="m-0 text-[11px]" style={{ color: COLOR_TOKENS.textSecondary }}>
                      {msg.onboarding.s6.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenPrivacySettings}
                    className="shrink-0 cursor-pointer text-[11px] font-medium hover:underline"
                    style={{ color: COLOR_TOKENS.accentBlue }}
                  >
                    {msg.onboarding.s6.reviewPrivacy}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      id: "hide-share",
                      label: msg.onboarding.s6.hideShare,
                      checked: settings.hideFromScreenSharing,
                      onToggle: () =>
                        onPatchSettings({
                          hideFromScreenSharing: !settings.hideFromScreenSharing,
                        }),
                    },
                    {
                      id: "start-win",
                      label: msg.onboarding.s6.startWin,
                      checked: settings.startWithWindows,
                      onToggle: () =>
                        onPatchSettings({ startWithWindows: !settings.startWithWindows }),
                    },
                    {
                      id: "sounds",
                      label: msg.onboarding.s6.sounds,
                      checked: settings.soundEnabled,
                      onToggle: () => onPatchSettings({ soundEnabled: !settings.soundEnabled }),
                    },
                    {
                      id: "lumi-talk",
                      label: msg.onboarding.s6.lumiTalk,
                      checked: !settings.lumiTalkLess,
                      onToggle: () => onPatchSettings({ lumiTalkLess: !settings.lumiTalkLess }),
                    },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="switch"
                      aria-checked={item.checked}
                      data-testid={`onboarding-toggle-${item.id}`}
                      onClick={item.onToggle}
                      className="flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-medium"
                      style={{
                        backgroundColor: COLOR_TOKENS.glassCardBg,
                        borderColor: item.checked
                          ? COLOR_TOKENS.accentGreen
                          : COLOR_TOKENS.glassCardBorder,
                        color: COLOR_TOKENS.textPrimary,
                      }}
                    >
                      <span className="truncate">{item.label}</span>
                      <span
                        className="ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: item.checked
                            ? COLOR_TOKENS.accentGreen
                            : "var(--surface-button)",
                          color: item.checked ? COLOR_TOKENS.surface : COLOR_TOKENS.textSecondary,
                        }}
                      >
                        {item.checked ? (isBn ? "চালু" : "ON") : isBn ? "বন্ধ" : "OFF"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* S7 All set! */}
            {safeStep === 5 && (
              <div className="flex items-center gap-4 px-1">
                <div className="shrink-0">
                  <Lumi size={64} mood="celebrate" reducedMotion={reduceMotion} talking={false} />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div>
                    <h2 className="m-0 text-[16px] font-semibold text-white">
                      {msg.onboarding.s7.title}
                    </h2>
                    <p className="m-0 text-[11px]" style={{ color: COLOR_TOKENS.textSecondary }}>
                      {msg.onboarding.s7.subtitle}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                    {[
                      msg.onboarding.s7.tipHover,
                      msg.onboarding.s7.tipDrag,
                      msg.onboarding.s7.tipEsc,
                    ].map((tip) => (
                      <div
                        key={tip}
                        className="rounded-xl border px-2 py-1.5 leading-snug"
                        style={{
                          backgroundColor: COLOR_TOKENS.glassCardBg,
                          borderColor: COLOR_TOKENS.glassCardBorder,
                          color: COLOR_TOKENS.textPrimary,
                        }}
                      >
                        {tip}
                      </div>
                    ))}
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium">
                    <input
                      type="checkbox"
                      checked={addSampleTask}
                      onChange={(e) => setAddSampleTask(e.target.checked)}
                      data-testid="onboarding-sample-task-checkbox"
                    />
                    <span style={{ color: COLOR_TOKENS.textSecondary }}>
                      {msg.onboarding.s7.sampleTask}
                    </span>
                  </label>
                </div>
              </div>
            )}
          </motion.div>
        </StepPresence>
      </div>

      {/* Bottom CTA footer */}
      <div className="flex h-[34px] shrink-0 items-center justify-between gap-2 pt-1">
        <div>
          {safeStep > 0 && (
            <button
              type="button"
              data-testid="onboarding-back-btn"
              onClick={() => onStepChange(safeStep - 1)}
              className="cursor-pointer rounded-full px-3 py-1 text-xs font-medium"
              style={{
                backgroundColor: "var(--surface-button)",
                color: COLOR_TOKENS.textPrimary,
              }}
            >
              {msg.onboarding.back}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {safeStep === 2 && (
            <button
              type="button"
              data-testid="onboarding-skip-city-btn"
              onClick={() => {
                onPatchSettings({ cityConfirmed: false, locationOptIn: false });
                onStepChange(3);
              }}
              className="cursor-pointer rounded-full px-3 py-1 text-xs font-medium"
              style={{
                backgroundColor: "var(--surface-button)",
                color: COLOR_TOKENS.textSecondary,
              }}
            >
              {msg.onboarding.s3.skipCity}
            </button>
          )}

          {safeStep < 5 ? (
            <button
              type="button"
              data-testid="onboarding-next-btn"
              onClick={() => {
                if (safeStep === 2 && !settings.cityConfirmed && chosenCityId) {
                  onSelectCity(chosenCityId);
                }
                onStepChange(safeStep + 1);
              }}
              className="cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold text-white"
              style={{ backgroundColor: COLOR_TOKENS.accentBlue }}
            >
              {safeStep === 0 ? msg.onboarding.s1.cta : msg.onboarding.continue}
            </button>
          ) : (
            <button
              type="button"
              data-testid="onboarding-finish-btn"
              onClick={() => onFinish(addSampleTask)}
              className="cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold text-white"
              style={{ backgroundColor: COLOR_TOKENS.accentGreen, color: COLOR_TOKENS.surface }}
            >
              {msg.onboarding.finish}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
