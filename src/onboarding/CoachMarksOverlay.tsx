import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { getMotionTransition } from "../design/motion";
import { COLOR_TOKENS } from "../design/tokens";
import { getMessages, type AppLanguage } from "../i18n";

export interface CoachMarksOverlayProps {
  language: AppLanguage;
  reduceMotion: boolean;
  disableAutoDismiss?: boolean;
  onDismiss: () => void;
}

export function CoachMarksOverlay({
  language,
  reduceMotion,
  disableAutoDismiss = false,
  onDismiss,
}: CoachMarksOverlayProps) {
  const msg = getMessages(language);

  useEffect(() => {
    if (disableAutoDismiss) {
      return;
    }
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 12_000);
    return () => window.clearTimeout(timer);
  }, [disableAutoDismiss, onDismiss]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onDismiss();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDismiss]);

  return (
    <AnimatePresence>
      <motion.div
        data-testid="coach-marks-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={getMotionTransition("smooth", reduceMotion)}
        className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between px-[16px] py-[12px]"
      >
        {/* Top-center bubble: Day Arc & Prayer */}
        <div className="mt-[42px] flex justify-center">
          <div
            data-testid="coach-bubble-1"
            className="pointer-events-auto max-w-[270px] rounded-[14px] border px-3 py-1.5 shadow-lg backdrop-blur-md"
            style={{
              background: COLOR_TOKENS.arcTooltipBg,
              borderColor: COLOR_TOKENS.accentBlue,
              color: COLOR_TOKENS.textPrimary,
            }}
          >
            <div className="text-[11px] font-semibold" style={{ color: COLOR_TOKENS.accentBlue }}>
              1 · {msg.onboarding.coach.bubble1Title}
            </div>
            <div className="text-[10px] leading-snug" style={{ color: COLOR_TOKENS.textSecondary }}>
              {msg.onboarding.coach.bubble1Desc}
            </div>
          </div>
        </div>

        {/* Middle-bottom pair: Cards + Pages */}
        <div className="mb-[26px] flex items-end justify-between gap-2">
          <div
            data-testid="coach-bubble-2"
            className="pointer-events-auto max-w-[250px] rounded-[14px] border px-3 py-1.5 shadow-lg backdrop-blur-md"
            style={{
              background: COLOR_TOKENS.arcTooltipBg,
              borderColor: COLOR_TOKENS.accentGreen,
              color: COLOR_TOKENS.textPrimary,
            }}
          >
            <div className="text-[11px] font-semibold" style={{ color: COLOR_TOKENS.accentGreen }}>
              2 · {msg.onboarding.coach.bubble2Title}
            </div>
            <div className="text-[10px] leading-snug" style={{ color: COLOR_TOKENS.textSecondary }}>
              {msg.onboarding.coach.bubble2Desc}
            </div>
          </div>

          <div
            data-testid="coach-bubble-3"
            className="pointer-events-auto flex items-center gap-2.5 rounded-[14px] border px-3 py-1.5 shadow-lg backdrop-blur-md"
            style={{
              background: COLOR_TOKENS.arcTooltipBg,
              borderColor: COLOR_TOKENS.accentOrange,
              color: COLOR_TOKENS.textPrimary,
            }}
          >
            <div className="max-w-[190px]">
              <div
                className="text-[11px] font-semibold"
                style={{ color: COLOR_TOKENS.accentOrange }}
              >
                3 · {msg.onboarding.coach.bubble3Title}
              </div>
              <div
                className="text-[10px] leading-snug"
                style={{ color: COLOR_TOKENS.textSecondary }}
              >
                {msg.onboarding.coach.bubble3Desc}
              </div>
            </div>
            <button
              type="button"
              data-testid="coach-marks-dismiss-btn"
              onClick={onDismiss}
              className="shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[10.5px] font-semibold text-white"
              style={{ backgroundColor: COLOR_TOKENS.accentBlue }}
            >
              {msg.onboarding.coach.gotIt}
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
