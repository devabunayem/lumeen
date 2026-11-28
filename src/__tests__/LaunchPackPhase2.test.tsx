import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "../settings";

const { invokeMock, listeners } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  listeners: new Map<string, (event: { payload: unknown }) => void>(),
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: invokeMock,
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async (eventName: string, handler: (event: { payload: unknown }) => void) => {
    listeners.set(eventName, handler);
    return () => {
      listeners.delete(eventName);
    };
  }),
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    label: "island",
    minimize: vi.fn(async () => {}),
  }),
}));

vi.mock("@tauri-apps/api/webview", () => ({
  getCurrentWebview: () => ({
    onDragDropEvent: vi.fn(async () => () => {}),
  }),
}));

import { IslandShell } from "../app/IslandShell";
import { INITIAL_ISLAND_CONTEXT, useIslandStore } from "../app/stateMachine";
import { CalendarHubPage } from "../calendar/CalendarHubPage";
import { DayArc } from "../home/components/DayArc";
import { WaterCard } from "../home/components/WaterCard";
import { SettingsWindow } from "../settings/SettingsWindow";

describe("Launch Pack Phase 2 — Scenes P1-P7 & Empty/Error States", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    listeners.clear();
    (window as unknown as { __TAURI_INTERNALS__?: Record<string, unknown> }).__TAURI_INTERNALS__ =
      {};
  });

  afterEach(() => {
    delete (window as unknown as { __TAURI_INTERNALS__?: Record<string, unknown> })
      .__TAURI_INTERNALS__;
  });

  it("renders WaterCard 0L empty tank visually empty and fills once water is logged (P4)", () => {
    const onLogWater = vi.fn();
    const { rerender } = render(
      <WaterCard
        water={{
          today_ml: 0,
          goal_ml: 1500,
          percentage: 0,
          goal_reached: false,
          last_entry_id: null,
          weekly: [],
        }}
        banglaDigits={false}
        reduceMotion
        onLogWater={onLogWater}
        onOpenWaterPage={vi.fn()}
      />,
    );

    const visual = screen.getByTestId("water-liquid-visual");
    expect(visual).toHaveAttribute("data-empty", "true");
    expect(screen.getByTestId("home-water-card")).toHaveTextContent("0.0 L");

    rerender(
      <WaterCard
        water={{
          today_ml: 500,
          goal_ml: 1500,
          percentage: 33.3,
          goal_reached: false,
          last_entry_id: 1,
          weekly: [],
        }}
        banglaDigits={false}
        reduceMotion
        onLogWater={onLogWater}
        onOpenWaterPage={vi.fn()}
      />,
    );
    expect(screen.getByTestId("water-liquid-visual")).toHaveAttribute("data-empty", "false");
  });

  it("renders P1 dashed DayArc & dismissible Set your city banner and P5 offline weather age", () => {
    const onDismiss = vi.fn();
    render(
      <DayArc
        geometry={{
          startMin: 300,
          endMin: 1200,
          nowMin: 720,
          isNightMode: false,
          nowPoint: { x: 364, y: 30, u: 0.5 },
          fullArcPath: "M 20 110 Q 364 -50 708 110",
          progressArcPath: "M 20 110 Q 192 30 364 30",
          markers: [],
          ramadanMarkers: [],
          events: [],
        }}
        schedule={null}
        cities={[]}
        weather={{
          tempC: 29,
          weatherCode: 0,
          condition: "clear",
          precipNote: null,
          city: "Khulna",
          fetchedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          offline: true,
        }}
        locationNotSet
        locationDenied
        cityPromptDismissed={false}
        tasbih={{ count: 0, target: 33 }}
        zoomMode="day"
        language="en"
        banglaDigits={false}
        reduceMotion
        isFirstOpenOfDay={false}
        isVisible
        onToggleZoom={vi.fn()}
        onDismissCityPrompt={onDismiss}
        onOpenLocationSettings={vi.fn()}
        onOpenAgenda={vi.fn()}
        onIncrementTasbih={vi.fn()}
        onResetTasbih={vi.fn()}
      />,
    );

    expect(screen.getByTestId("day-arc-section")).toHaveAttribute("data-location-unset", "true");
    const banner = screen.getByTestId("day-arc-set-city-banner");
    expect(banner).toHaveTextContent(/Set your city/i);
    fireEvent.click(screen.getByTestId("day-arc-set-city-dismiss"));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/updated 2 h ago/i)).toBeInTheDocument();
  });

  it("shows P2 Windows notification permission guide when notify_request_access returns denied", async () => {
    invokeMock.mockImplementation(async (cmd: string) => {
      if (cmd === "monitors_list") return [];
      if (cmd === "plugins_list") return [];
      if (cmd === "notify_get_config") {
        return {
          enabled: false,
          hide_previews: false,
          quiet_during_fullscreen: true,
          respect_focus_assist: true,
          allow_list: [],
          deny_list: [],
          masked_keywords: ["OTP"],
          suppress_native_toast: false,
        };
      }
      if (cmd === "notify_request_access") return "denied";
      if (cmd === "system_open_notification_settings") return null;
      return null;
    });

    render(<SettingsWindow initialSettings={DEFAULT_SETTINGS} />);
    fireEvent.click(screen.getByRole("button", { name: /Notifications/i }));

    const toggles = screen.getAllByRole("switch");
    fireEvent.click(toggles[0]);

    const deniedBanner = await screen.findByTestId("notify-denied-banner");
    expect(deniedBanner).toHaveTextContent(/Turn on Windows notifications for Lumen/i);

    fireEvent.click(screen.getByRole("button", { name: /Open Windows settings/i }));
    await waitFor(() => {
      expect(invokeMock).toHaveBeenCalledWith("system_open_notification_settings");
    });
  });

  it("shows P3 Local calendar and P5 calm calendar sync error notice", () => {
    const basePom = {
      phase: "focus" as const,
      remaining_secs: 1500,
      total_secs: 1500,
      running: false,
      cycle_index: 0,
      cycles_before_long: 4,
      daily_focus_minutes: 0,
      chime_tick: 0,
    };
    const { rerender } = render(
      <CalendarHubPage
        snapshot={null}
        nowDate={new Date()}
        pomodoro={basePom}
        firstDayOfWeek={0}
        colorBlindMarks={false}
        socialBlockedArmed
        language="en"
        banglaDigits={false}
        reduceMotion
        reduceTransparency={false}
        syncStatusOverride="local"
        onOpenSettings={vi.fn()}
        onToggleTask={vi.fn()}
        onToggleFocus={vi.fn()}
      />,
    );
    expect(screen.getByText(/Local calendar/i)).toBeInTheDocument();

    rerender(
      <CalendarHubPage
        snapshot={null}
        nowDate={new Date()}
        pomodoro={basePom}
        firstDayOfWeek={0}
        colorBlindMarks={false}
        socialBlockedArmed
        language="en"
        banglaDigits={false}
        reduceMotion
        reduceTransparency={false}
        syncStatusOverride="error"
        onOpenSettings={vi.fn()}
        onToggleTask={vi.fn()}
        onToggleFocus={vi.fn()}
      />,
    );
    expect(screen.getByText(/Couldn't sync, retry/i)).toBeInTheDocument();
  });

  it("displays P7 crash recovery banner and P6 link-only update notice inside expanded notch", async () => {
    invokeMock.mockImplementation(async (cmd: string) => {
      if (cmd === "prayer_list_cities") return [];
      if (cmd === "shelf_list") return [];
      if (cmd === "clipboard_history_list") return [];
      if (cmd === "plugins_list") return [];
      if (cmd === "system_privacy_indicators") return [false, false];
      if (cmd === "system_get_mic_muted") return false;
      if (cmd === "clipboard_get_capture_paused") return false;
      if (cmd === "app_get_crash_recovery") {
        return {
          recovered: true,
          doubleCrash: false,
          logPath: "C:\\Users\\<user>\\AppData\\Roaming\\Lumen\\logs\\lumen.log",
        };
      }
      if (cmd === "app_report_problem") return "report.txt";
      if (cmd === "app_dismiss_crash_recovery") return null;
      return null;
    });

    useIslandStore.setState({ ...INITIAL_ISLAND_CONTEXT, state: "expanded" });
    render(<IslandShell onboardingDone cityConfirmed />);

    const crashBanner = await screen.findByTestId("crash-recovery-banner");
    expect(crashBanner).toHaveTextContent(/Lumen restarted · Data is safe/i);

    fireEvent.click(screen.getByRole("button", { name: /^Report$/i }));
    await waitFor(() => {
      expect(invokeMock).toHaveBeenCalledWith("app_report_problem");
    });

    fireEvent.click(screen.getByRole("button", { name: /^Dismiss$/i }));
    await waitFor(() => {
      expect(invokeMock).toHaveBeenCalledWith("app_dismiss_crash_recovery");
    });

    listeners.get("lumen://update-check-result")?.({
      payload: {
        available: true,
        upToDate: false,
        currentVersion: "0.1.0",
        latestTag: "v0.2.0",
        releaseUrl: "https://github.com/devabunayem/lumen/releases/tag/v0.2.0",
        manual: true,
      },
    });

    const updateBanner = await screen.findByTestId("update-available-banner");
    expect(updateBanner).toHaveTextContent(/Lumen v0.2.0 available/i);
    fireEvent.click(screen.getByRole("button", { name: /View release/i }));
    await waitFor(() => {
      expect(invokeMock).toHaveBeenCalledWith("calendar_hub_open_external_url", {
        url: "https://github.com/devabunayem/lumen/releases/tag/v0.2.0",
      });
    });
  });
});
