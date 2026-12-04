import { motion } from "motion/react";
import { BellIcon, SettingsIcon, TrashIcon } from "../design/icons";
import { BASE_GEOMETRY, COLOR_TOKENS } from "../design/tokens";
import type { AppLanguage } from "../i18n";
import { formatDigits } from "../i18n/digits";
import { notificationsActivateApp, type RecentNotificationItem } from "../lib/ipc";
import { ScrollOverflowList } from "../systemShelf/ScrollOverflowList";

export interface NotificationsPageProps {
  items: RecentNotificationItem[];
  notificationsEnabled: boolean;
  nowDate: Date;
  language: AppLanguage;
  banglaDigits: boolean;
  reduceMotion: boolean;
  reduceTransparency?: boolean;
  glowEnabled?: boolean;
  onClearAll: () => void;
  onOpenSettings: () => void;
  onOpenNotificationSettings: () => void;
  onAfterActivate?: () => void;
}

function formatAge(iso: string, nowDate: Date, banglaDigits: boolean, isBn: boolean): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  const secs = Math.max(0, Math.floor((nowDate.getTime() - ts) / 1000));
  if (secs < 45) return isBn ? "এইমাত্র" : "Just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${formatDigits(mins, banglaDigits)}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${formatDigits(hrs, banglaDigits)}h`;
  const days = Math.floor(hrs / 24);
  return `${formatDigits(days, banglaDigits)}d`;
}

/**
 * Built-in Recent Notifications feed (`640×312` secondary page) allowing 1-click app/message
 * activation (e.g. Discord, WhatsApp, Chrome) directly from the notch carousel.
 */
export function NotificationsPage({
  items,
  notificationsEnabled,
  nowDate,
  language,
  banglaDigits,
  reduceMotion,
  reduceTransparency = false,
  glowEnabled = true,
  onClearAll,
  onOpenSettings,
  onOpenNotificationSettings,
  onAfterActivate,
}: NotificationsPageProps) {
  const isBn = language === "bn";

  return (
    <div
      data-testid="notifications-feed-page"
      data-reduce-motion={reduceMotion ? "true" : "false"}
      data-reduce-transparency={reduceTransparency ? "true" : "false"}
      className="relative flex flex-col justify-between overflow-hidden px-[14px] pt-[12px] pb-[14px]"
      style={{
        width: `${BASE_GEOMETRY.systemShelfExpanded.width}px`,
        height: `${BASE_GEOMETRY.systemShelfExpanded.height}px`,
        backgroundColor: COLOR_TOKENS.surface,
      }}
    >
      {glowEnabled && !reduceTransparency && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <motion.div
            animate={
              reduceMotion
                ? undefined
                : { scale: [1, 1.09, 1], opacity: [0.72, 0.95, 0.72], x: [0, 8, 0] }
            }
            transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -bottom-16 -left-14 h-[205px] w-[235px] rounded-full blur-3xl"
            style={{ backgroundColor: COLOR_TOKENS.calGlowIndigo }}
          />
          <motion.div
            animate={reduceMotion ? undefined : { scale: [1, 1.07, 1], opacity: [0.68, 0.9, 0.68] }}
            transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-12 left-1/2 h-[120px] w-[260px] -translate-x-1/2 rounded-full blur-3xl"
            style={{ backgroundColor: COLOR_TOKENS.glowAccentDefault }}
          />
          <motion.div
            animate={
              reduceMotion
                ? undefined
                : { scale: [1.05, 0.96, 1.05], opacity: [0.75, 0.96, 0.75], x: [0, -8, 0] }
            }
            transition={{ duration: 8.5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -right-12 -bottom-14 h-[195px] w-[225px] rounded-full blur-3xl"
            style={{ backgroundColor: COLOR_TOKENS.sysGlowCyan }}
          />
        </div>
      )}

      <div className="relative z-10 flex h-full w-full flex-col gap-[8px]">
        <header className="grid h-[26px] w-full shrink-0 grid-cols-[1fr_auto_1fr] items-center">
          <div className="flex min-w-0 items-center gap-1.5">
            <h1
              className="m-0 truncate text-[13px] font-semibold tracking-tight"
              style={{ color: COLOR_TOKENS.textPrimary }}
            >
              {isBn ? "সাম্প্রতিক নোটিফিকেশন" : "Notifications"}
            </h1>
            <span
              className="rounded-full px-2 py-[2px] text-[10px] font-medium tabular-nums"
              style={{
                backgroundColor: COLOR_TOKENS.calPillBg,
                color: COLOR_TOKENS.textSecondary,
              }}
            >
              {formatDigits(items.length, banglaDigits)}
            </span>
          </div>

          <div className="flex items-center justify-center gap-1.5">
            {!notificationsEnabled && (
              <button
                type="button"
                onClick={onOpenNotificationSettings}
                className="cursor-pointer rounded-full border-0 px-2.5 py-[3px] text-[10px] font-medium"
                style={{
                  backgroundColor: "rgba(10, 132, 255, 0.18)",
                  color: COLOR_TOKENS.accentBlue,
                }}
              >
                {isBn ? "নোটিফিকেশন সিঙ্ক চালু করুন" : "Enable notification sync"}
              </button>
            )}
            {items.length > 0 && (
              <button
                type="button"
                data-testid="notifications-clear-all-btn"
                onClick={onClearAll}
                className="flex cursor-pointer items-center gap-1 rounded-full border-0 px-2.5 py-[3px] text-[10px] font-medium transition-colors hover:bg-white/15"
                style={{
                  backgroundColor: COLOR_TOKENS.calPillBg,
                  color: COLOR_TOKENS.textSecondary,
                }}
              >
                <TrashIcon size={10} />
                <span>{isBn ? "সব মুছুন" : "Clear all"}</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              aria-label={isBn ? "সেটিংস" : "Settings"}
              title={isBn ? "সেটিংস" : "Settings"}
              onClick={onOpenSettings}
              className="flex h-[24px] w-[24px] cursor-pointer items-center justify-center rounded-full border-0 transition-colors hover:bg-white/15"
              style={{
                backgroundColor: COLOR_TOKENS.calPillBg,
                color: COLOR_TOKENS.textSecondary,
              }}
            >
              <SettingsIcon size={13} />
            </button>
          </div>
        </header>

        <div
          className="cal-glass-card flex min-h-0 flex-1 flex-col overflow-hidden p-[10px]"
          style={{ backgroundColor: COLOR_TOKENS.sysSubcardBg }}
        >
          <ScrollOverflowList
            itemCount={items.length}
            reduceMotion={reduceMotion}
            scrollLabel={isBn ? "নিচে আরও আছে" : "Scroll for more"}
            scrollBtnTestId="notifications-scroll-btn"
            emptyNode={
              <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center">
                <span style={{ color: COLOR_TOKENS.textTertiary }}>
                  <BellIcon size={20} />
                </span>
                <span
                  className="text-[11.5px] font-medium"
                  style={{ color: COLOR_TOKENS.textSecondary }}
                >
                  {isBn ? "এখনো কোনো সাম্প্রতিক মেসেজ আসেনি" : "No recent notifications yet"}
                </span>
                <span
                  className="max-w-[340px] text-[10px]"
                  style={{ color: COLOR_TOKENS.textTertiary }}
                >
                  {isBn
                    ? "Discord, WhatsApp বা যেকোনো অ্যাপের নোটিফিকেশন এলে এখানে দেখাবে—ক্লিক করলেই সরাসরি ওই অ্যাপে নিয়ে যাবে।"
                    : "Incoming messages from Discord, WhatsApp, or browsers appear here—click any item to jump straight to that app."}
                </span>
              </div>
            }
          >
            {items.map((item) => {
              const age = formatAge(item.receivedAt, nowDate, banglaDigits, isBn);
              return (
                <button
                  key={`${item.id}-${item.receivedAt}`}
                  type="button"
                  data-testid={`recent-notif-item-${item.id}`}
                  onClick={() => {
                    void notificationsActivateApp(item.sourceAppId, item.appName);
                    onAfterActivate?.();
                  }}
                  className="group flex w-full cursor-pointer items-center gap-2.5 rounded-[12px] border border-white/[0.06] bg-white/[0.03] px-2.5 py-2 text-left transition-colors hover:bg-white/[0.08]"
                >
                  {item.appIconDataUrl ? (
                    <img
                      src={item.appIconDataUrl}
                      alt={item.appName}
                      className="h-[26px] w-[26px] shrink-0 rounded-[7px] object-cover"
                    />
                  ) : (
                    <span
                      className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[7px]"
                      style={{
                        backgroundColor: COLOR_TOKENS.calPillBg,
                        color: COLOR_TOKENS.accentBlue,
                      }}
                    >
                      <BellIcon size={12} />
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="truncate text-[11px] font-semibold"
                        style={{ color: COLOR_TOKENS.textPrimary }}
                      >
                        {item.title || item.appName}
                      </span>
                      <span
                        className="shrink-0 text-[9.5px] tabular-nums"
                        style={{ color: COLOR_TOKENS.textTertiary }}
                      >
                        {item.appName}
                        {age ? ` · ${age}` : ""}
                      </span>
                    </div>
                    {item.body && (
                      <div
                        className="truncate text-[10.5px]"
                        style={{ color: COLOR_TOKENS.textSecondary }}
                      >
                        {item.body}
                      </div>
                    )}
                  </div>

                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-medium opacity-0 transition-opacity group-hover:opacity-100"
                    style={{
                      backgroundColor: COLOR_TOKENS.accentBlue,
                      color: COLOR_TOKENS.textPrimary,
                    }}
                  >
                    {isBn ? "খুলুন" : "Open"}
                  </span>
                </button>
              );
            })}
          </ScrollOverflowList>
        </div>
      </div>
    </div>
  );
}
