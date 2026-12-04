import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AirplaneIcon,
  BellOffIcon,
  BluetoothIcon,
  FocusTimerIcon,
  HotspotIcon,
  LockIcon,
  MicIcon,
  MicOffIcon,
  PlusIcon,
  ScreenRecordIcon,
  SettingsIcon,
  SnippingToolIcon,
  VideoCamIcon,
  VideoCamOffIcon,
  WifiIcon,
} from "../../design/icons";
import { CONTENT_STAGGER, MOTION_PRESETS } from "../../design/motion";
import { playUiSound } from "../../design/sounds";
import { COLOR_TOKENS } from "../../design/tokens";
import { getMessages } from "../../i18n";
import { formatDigits } from "../../i18n/digits";
import { systemAppIcon } from "../../lib/ipc";
import {
  ALL_HOME_SHORTCUTS,
  type CustomAppShortcut,
  DESKTOP_DEFAULT_SHORTCUTS,
  type HomeShortcutId,
} from "../../settings";

export interface TogglesState {
  focus: boolean;
  micMuted: boolean;
  cameraEnabled: boolean;
  silentMode: boolean;
  wifi?: boolean;
  bluetooth?: boolean;
  airplane?: boolean;
}

export interface TogglesRowProps {
  nowDate: Date;
  language: "en" | "bn";
  banglaDigits: boolean;
  toggles: TogglesState;
  shortcuts?: HomeShortcutId[];
  customApps?: CustomAppShortcut[];
  reduceMotion: boolean;
  onLaunchScreenshot: () => Promise<void> | void;
  onLaunchScreenRecord: () => Promise<void> | void;
  onToggleFocus: () => void;
  onToggleMic: () => void;
  onToggleCamera: () => Promise<boolean> | void;
  onLockWorkstation: () => void;
  onToggleSilentMode: () => void;
  onToggleWifi?: () => Promise<boolean> | void;
  onToggleBluetooth?: () => Promise<boolean> | void;
  onOpenAirplane?: () => Promise<void> | void;
  onOpenHotspot?: () => Promise<void> | void;
  onLaunchCustomApp?: (target: string) => Promise<void> | void;
  onOpenSettings: () => void;
  onToggleShape?: () => void;
}

function formatHeaderDate(
  now: Date,
  banglaDigits: boolean,
): { datePart: string; timePart: string } {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const day = days[now.getDay()];
  const dateNum = now.getDate();
  const month = months[now.getMonth()];
  const h24 = now.getHours();
  const m = now.getMinutes();
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;

  return {
    datePart: formatDigits(`${day} ${dateNum} ${month}`, banglaDigits),
    timePart: `${formatDigits(`${h12}:${String(m).padStart(2, "0")}`, banglaDigits)} ${suffix}`,
  };
}

export function TogglesRow({
  nowDate,
  language,
  banglaDigits,
  toggles,
  shortcuts,
  customApps = [],
  reduceMotion,
  onLaunchScreenshot,
  onLaunchScreenRecord,
  onToggleFocus,
  onToggleMic,
  onToggleCamera,
  onLockWorkstation,
  onToggleSilentMode,
  onToggleWifi,
  onToggleBluetooth,
  onOpenAirplane,
  onOpenHotspot,
  onLaunchCustomApp,
  onOpenSettings,
  onToggleShape,
}: TogglesRowProps) {
  const msg = getMessages(language);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [resolvedAppIcons, setResolvedAppIcons] = useState<Record<string, string>>({});
  const moreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    for (const app of customApps) {
      if (app.iconDataUrl || resolvedAppIcons[app.target]) continue;
      void systemAppIcon(app.target).then((icon) => {
        if (!active || !icon) return;
        setResolvedAppIcons((prev) => (prev[app.target] ? prev : { ...prev, [app.target]: icon }));
      });
    }
    return () => {
      active = false;
    };
  }, [customApps, resolvedAppIcons]);
  const { datePart, timePart } = formatHeaderDate(nowDate, banglaDigits);

  useEffect(() => {
    if (!moreOpen) return;
    const onDocDown = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("mousedown", onDocDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDocDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  const triggerError = (key: string) => {
    void playUiSound("error");
    setErrorKey(key);
    window.setTimeout(() => {
      setErrorKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const triggerFlash = (key: string) => {
    setFlashKey(key);
    window.setTimeout(() => {
      setFlashKey((prev) => (prev === key ? null : prev));
    }, 850);
  };

  const handleAsyncAction = async (
    key: string,
    action: () => Promise<unknown> | void,
    flash = false,
  ) => {
    try {
      await action();
      if (flash) {
        triggerFlash(key);
      }
      void playUiSound("toggle_on");
    } catch {
      triggerError(key);
    }
  };

  const buttons = [
    {
      key: "screenshot",
      label: msg.home.toggles.screenshot,
      active: flashKey === "screenshot",
      activeColor: COLOR_TOKENS.accentCyan,
      pressable: false,
      icon: <SnippingToolIcon size={14} />,
      onClick: () => void handleAsyncAction("screenshot", onLaunchScreenshot, true),
    },
    {
      key: "record",
      label: msg.home.toggles.record,
      active: flashKey === "record",
      activeColor: COLOR_TOKENS.accentRed,
      pressable: false,
      icon: <ScreenRecordIcon size={14} />,
      onClick: () => void handleAsyncAction("record", onLaunchScreenRecord, true),
    },
    {
      key: "focus",
      label: msg.home.toggles.focus,
      active: toggles.focus,
      activeColor: COLOR_TOKENS.accentFocus,
      pressable: true,
      icon: <FocusTimerIcon size={14} />,
      onClick: () => {
        void playUiSound(toggles.focus ? "toggle_off" : "toggle_on");
        onToggleFocus();
      },
    },
    {
      key: "mic",
      label: msg.home.toggles.mic,
      active: toggles.micMuted,
      activeColor: COLOR_TOKENS.accentRed,
      pressable: true,
      icon: toggles.micMuted ? <MicOffIcon size={14} /> : <MicIcon size={14} />,
      onClick: () => {
        void playUiSound(toggles.micMuted ? "toggle_off" : "toggle_on");
        onToggleMic();
      },
    },
    {
      key: "camera",
      label: msg.home.toggles.camera,
      active: !toggles.cameraEnabled,
      activeColor: COLOR_TOKENS.accentRed,
      pressable: true,
      icon: toggles.cameraEnabled ? <VideoCamIcon size={14} /> : <VideoCamOffIcon size={14} />,
      onClick: () => {
        void playUiSound(toggles.cameraEnabled ? "toggle_off" : "toggle_on");
        void handleAsyncAction("camera", onToggleCamera);
      },
    },
    {
      key: "lock",
      label: msg.home.toggles.lock,
      active: false,
      activeColor: COLOR_TOKENS.surfaceButton,
      pressable: false,
      icon: <LockIcon size={14} />,
      onClick: () => {
        void playUiSound("toggle_on");
        onLockWorkstation();
      },
    },
    {
      key: "silent",
      label: msg.home.toggles.silent,
      active: toggles.silentMode,
      activeColor: COLOR_TOKENS.accentOrange,
      pressable: true,
      icon: <BellOffIcon size={14} />,
      onClick: () => {
        if (!toggles.silentMode) {
          void playUiSound("toggle_on");
        }
        onToggleSilentMode();
        if (toggles.silentMode) {
          void playUiSound("toggle_off");
        }
      },
    },
  ];

  const isBn = language === "bn";
  const shortcutById: Record<
    HomeShortcutId,
    {
      key: string;
      label: string;
      active: boolean;
      activeColor: string;
      pressable: boolean;
      icon: React.ReactNode;
      onClick: () => void;
    }
  > = {
    screenshot: buttons[0],
    screen_record: buttons[1],
    focus: buttons[2],
    mic: buttons[3],
    camera: buttons[4],
    lock: buttons[5],
    dnd: buttons[6],
    wifi: {
      key: "wifi",
      label: msg.home.toggles.wifi,
      active: Boolean(toggles.wifi),
      activeColor: COLOR_TOKENS.accentBlue,
      pressable: true,
      icon: <WifiIcon size={14} />,
      onClick: () => {
        if (onToggleWifi) {
          void playUiSound(toggles.wifi ? "toggle_off" : "toggle_on");
          void handleAsyncAction("wifi", onToggleWifi);
        }
      },
    },
    bluetooth: {
      key: "bluetooth",
      label: msg.home.toggles.bluetooth,
      active: Boolean(toggles.bluetooth),
      activeColor: COLOR_TOKENS.accentBlue,
      pressable: true,
      icon: <BluetoothIcon size={14} />,
      onClick: () => {
        if (onToggleBluetooth) {
          void playUiSound(toggles.bluetooth ? "toggle_off" : "toggle_on");
          void handleAsyncAction("bluetooth", onToggleBluetooth);
        }
      },
    },
    airplane: {
      key: "airplane",
      label: isBn ? "এরোপ্লেন মোড" : "Airplane mode",
      active: Boolean(toggles.airplane),
      activeColor: COLOR_TOKENS.accentOrange,
      pressable: false,
      icon: <AirplaneIcon size={14} />,
      onClick: () => {
        if (onOpenAirplane) {
          void playUiSound("toggle_on");
          void handleAsyncAction("airplane", onOpenAirplane);
        }
      },
    },
    hotspot: {
      key: "hotspot",
      label: isBn ? "মোবাইল হটস্পট" : "Mobile hotspot",
      active: false,
      activeColor: COLOR_TOKENS.accentGreen,
      pressable: false,
      icon: <HotspotIcon size={14} />,
      onClick: () => {
        if (onOpenHotspot) {
          void playUiSound("toggle_on");
          void handleAsyncAction("hotspot", onOpenHotspot);
        }
      },
    },
  };

  const activeShortcutList = (
    shortcuts && shortcuts.length > 0 ? shortcuts : DESKTOP_DEFAULT_SHORTCUTS
  ).slice(0, 8);
  const renderedButtons = activeShortcutList
    .map((id) => shortcutById[id])
    .filter((btn): btn is (typeof shortcutById)[HomeShortcutId] => Boolean(btn));
  const extraShortcuts = ALL_HOME_SHORTCUTS.filter((id) => !activeShortcutList.includes(id))
    .map((id) => shortcutById[id])
    .filter((btn): btn is (typeof shortcutById)[HomeShortcutId] => Boolean(btn));

  return (
    <header className="relative z-40 grid h-[28px] w-full grid-cols-[1fr_auto_1fr] items-center">
      <div
        data-testid="home-header-clock"
        title="Toggle date & time"
        onContextMenu={(e) => {
          e.preventDefault();
          onToggleShape?.();
        }}
        className="type-home-meta flex items-center gap-1 whitespace-nowrap"
        style={{ color: COLOR_TOKENS.textPrimary }}
      >
        <span>{datePart}</span>
        <span style={{ color: COLOR_TOKENS.textSecondary }}>·</span>
        <span className="font-semibold tabular-nums">{timePart}</span>
      </div>

      <div className="flex items-center gap-1" role="group" aria-label="Quick toggles">
        {renderedButtons.map((btn) => {
          const hasErr = errorKey === btn.key;
          return (
            <div key={btn.key} className="relative flex items-center justify-center">
              <motion.button
                type="button"
                data-testid={`home-toggle-${btn.key}`}
                aria-label={btn.label}
                aria-pressed={btn.pressable ? btn.active : undefined}
                title={hasErr ? msg.home.toggles.radioError : btn.label}
                onClick={btn.onClick}
                whileTap={
                  reduceMotion
                    ? undefined
                    : { scale: 0.94, transition: MOTION_PRESETS.pressFeedback }
                }
                animate={
                  hasErr && !reduceMotion ? { x: [...CONTENT_STAGGER.errorShakeX] } : { x: 0 }
                }
                transition={{ duration: 0.24 }}
                className="-my-[2px] flex h-[30px] w-[30px] items-center justify-center rounded-full"
                style={{ background: "transparent" }}
              >
                <span
                  className="flex h-[24px] w-[24px] items-center justify-center rounded-full transition-colors duration-150"
                  style={{
                    background: btn.active ? btn.activeColor : COLOR_TOKENS.toggleOff,
                    color: btn.active ? COLOR_TOKENS.textPrimary : COLOR_TOKENS.toggleIconOff,
                    border: `1px solid ${btn.active ? COLOR_TOKENS.hairlineTop : COLOR_TOKENS.hairline}`,
                  }}
                >
                  {btn.icon}
                </span>
              </motion.button>
              {hasErr && (
                <div
                  role="tooltip"
                  className="type-home-micro pointer-events-none absolute top-[30px] z-30 whitespace-nowrap rounded-lg px-2 py-0.5 text-white"
                  style={{
                    background: COLOR_TOKENS.arcTooltipBg,
                    border: `1px solid ${COLOR_TOKENS.chipGlassBorder}`,
                  }}
                >
                  {msg.home.toggles.radioError}
                </div>
              )}
            </div>
          );
        })}

        <div ref={moreRef} className="relative flex items-center justify-center">
          <motion.button
            type="button"
            data-testid="home-more-btn"
            aria-expanded={moreOpen}
            aria-label={isBn ? "আরও শর্টকাট ও অ্যাপ" : "More shortcuts and apps"}
            onClick={() => setMoreOpen((v) => !v)}
            whileTap={
              reduceMotion ? undefined : { scale: 0.94, transition: MOTION_PRESETS.pressFeedback }
            }
            className="-my-[2px] flex h-[24px] cursor-pointer items-center gap-1 rounded-full px-2 text-[10px] font-medium whitespace-nowrap transition-colors"
            style={{
              background: moreOpen ? COLOR_TOKENS.accentBlue : COLOR_TOKENS.toggleOff,
              color: moreOpen ? COLOR_TOKENS.textPrimary : COLOR_TOKENS.toggleIconOff,
              border: `1px solid ${moreOpen ? COLOR_TOKENS.hairlineTop : COLOR_TOKENS.hairline}`,
            }}
          >
            <span>{isBn ? "আরও" : "More"}</span>
            <span className="text-[9px] opacity-75">▾</span>
          </motion.button>

          {moreOpen && (
            <motion.div
              data-testid="home-more-dropdown"
              initial={reduceMotion ? false : { opacity: 0, y: -4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={MOTION_PRESETS.snappy}
              className="absolute top-[34px] right-0 z-50 w-max max-w-[214px] rounded-[20px] p-2"
              style={{
                background: COLOR_TOKENS.surface,
                border: `1px solid ${COLOR_TOKENS.chipGlassBorder}`,
                boxShadow: "0 18px 44px rgba(0, 0, 0, 0.94)",
                color: COLOR_TOKENS.textPrimary,
              }}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {extraShortcuts.map((btn) => (
                  <motion.button
                    key={btn.key}
                    type="button"
                    data-testid={`more-shortcut-${btn.key}`}
                    aria-label={btn.label}
                    aria-pressed={btn.pressable ? btn.active : undefined}
                    title={btn.label}
                    onClick={() => {
                      btn.onClick();
                      setMoreOpen(false);
                    }}
                    whileTap={
                      reduceMotion
                        ? undefined
                        : { scale: 0.92, transition: MOTION_PRESETS.pressFeedback }
                    }
                    className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-full transition-colors duration-150"
                    style={{
                      background: btn.active ? btn.activeColor : COLOR_TOKENS.toggleOff,
                      color: btn.active ? COLOR_TOKENS.textPrimary : COLOR_TOKENS.toggleIconOff,
                      border: `1px solid ${btn.active ? COLOR_TOKENS.hairlineTop : COLOR_TOKENS.hairline}`,
                    }}
                  >
                    {btn.icon}
                  </motion.button>
                ))}

                {customApps.map((app) => {
                  const iconUrl = app.iconDataUrl || resolvedAppIcons[app.target];
                  return (
                    <motion.button
                      key={app.id}
                      type="button"
                      data-testid={`more-app-${app.id}`}
                      aria-label={app.name}
                      title={app.name}
                      onClick={() => {
                        setMoreOpen(false);
                        void onLaunchCustomApp?.(app.target);
                      }}
                      whileTap={
                        reduceMotion
                          ? undefined
                          : { scale: 0.92, transition: MOTION_PRESETS.pressFeedback }
                      }
                      className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-full transition-colors duration-150 hover:bg-white/15"
                      style={{
                        background: COLOR_TOKENS.toggleOff,
                        color: COLOR_TOKENS.textPrimary,
                        border: `1px solid ${COLOR_TOKENS.hairline}`,
                      }}
                    >
                      {iconUrl ? (
                        <img
                          src={iconUrl}
                          alt=""
                          className="h-[16px] w-[16px] rounded-[3px] object-contain"
                        />
                      ) : (
                        <span
                          className="text-[11px] font-bold"
                          style={{ color: COLOR_TOKENS.accentBlue }}
                        >
                          {app.name.trim().slice(0, 1).toUpperCase() || "A"}
                        </span>
                      )}
                    </motion.button>
                  );
                })}

                <motion.button
                  type="button"
                  data-testid="more-add-shortcut-btn"
                  aria-label={isBn ? "অ্যাপ শর্টকাট যোগ করুন" : "Add shortcut"}
                  title={isBn ? "অ্যাপ শর্টকাট যোগ করুন" : "Add shortcut"}
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenSettings();
                  }}
                  whileTap={
                    reduceMotion
                      ? undefined
                      : { scale: 0.92, transition: MOTION_PRESETS.pressFeedback }
                  }
                  className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-full transition-colors duration-150 hover:bg-white/15"
                  style={{
                    background: COLOR_TOKENS.toggleOff,
                    color: COLOR_TOKENS.toggleIconOff,
                    border: `1px dashed ${COLOR_TOKENS.chipGlassBorder}`,
                  }}
                >
                  <PlusIcon size={13} />
                </motion.button>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end">
        <motion.button
          type="button"
          aria-label={msg.home.toggles.settings}
          title={msg.home.toggles.settings}
          onClick={onOpenSettings}
          whileTap={
            reduceMotion ? undefined : { scale: 0.96, transition: MOTION_PRESETS.pressFeedback }
          }
          className="-my-[2px] flex h-[32px] w-[32px] items-center justify-center rounded-full"
          style={{ color: COLOR_TOKENS.toggleIconOff }}
        >
          <SettingsIcon size={14} />
        </motion.button>
      </div>
    </header>
  );
}
