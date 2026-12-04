import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, type LumenSettings } from "../settings";

const { invokeMock, listenMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  listenMock: vi.fn(async () => () => {}),
}));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: invokeMock,
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: listenMock,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    label: "settings",
    minimize: vi.fn(async () => {}),
  }),
}));

vi.mock("@tauri-apps/api/webview", () => ({
  getCurrentWebview: () => ({
    onDragDropEvent: vi.fn(async () => () => {}),
  }),
}));

import { IslandShell } from "../app/IslandShell";
import { SettingsWindow } from "../settings/SettingsWindow";

describe("Launch Pack Phase 1 — Privacy Defaults & Settings P11", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    listenMock.mockClear();
    (window as unknown as { __TAURI_INTERNALS__?: Record<string, unknown> }).__TAURI_INTERNALS__ =
      {};
  });

  afterEach(() => {
    delete (window as unknown as { __TAURI_INTERNALS__?: Record<string, unknown> })
      .__TAURI_INTERNALS__;
  });

  it("enforces privacy-first opt-in defaults on fresh install", () => {
    expect(DEFAULT_SETTINGS.locationOptIn).toBe(false);
    expect(DEFAULT_SETTINGS.soundEnabled).toBe(false);
    expect(DEFAULT_SETTINGS.notificationsEnabled).toBe(false);
    expect(DEFAULT_SETTINGS.hideFromScreenSharing).toBe(true);
    expect(DEFAULT_SETTINGS.startWithWindows).toBe(true);
    expect(DEFAULT_SETTINGS.updateCheckEnabled).toBe(true);
    expect(DEFAULT_SETTINGS.onboardingDone).toBe(false);
    expect(DEFAULT_SETTINGS.onboardingStep).toBe(0);
    expect(DEFAULT_SETTINGS.cityConfirmed).toBe(false);
    expect(DEFAULT_SETTINGS.cityPromptDismissedUntil).toBeNull();
    expect(DEFAULT_SETTINGS.screenShareNoticeShown).toBe(false);
    expect(DEFAULT_SETTINGS.coachMarksDone).toBe(false);
    expect(DEFAULT_SETTINGS.lastSeenUpdateTag).toBeNull();
  });

  it("renders Privacy transparency table, exports sanitized logs, and runs 2-step Delete all my data", async () => {
    const exportedPath = "C:\\Users\\<user>\\AppData\\Roaming\\Lumen\\exports\\lumen-diag.txt";
    const activeSettings: LumenSettings = {
      ...DEFAULT_SETTINGS,
      onboardingDone: true,
      onboardingStep: 7,
      cityConfirmed: true,
    };

    invokeMock.mockImplementation(async (cmd: string) => {
      if (cmd === "monitors_list") return [];
      if (cmd === "plugins_list") return [];
      if (cmd === "settings_get") return activeSettings;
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
      if (cmd === "privacy_export_logs") return exportedPath;
      if (cmd === "privacy_delete_all_data") return { ...DEFAULT_SETTINGS };
      return null;
    });

    const onCommitted = vi.fn();
    render(<SettingsWindow initialSettings={activeSettings} onSettingsCommitted={onCommitted} />);

    fireEvent.click(screen.getByRole("button", { name: /Privacy/i }));
    expect(screen.getByTestId("settings-privacy-section")).toBeInTheDocument();
    expect(screen.getByText(/Zero analytics, telemetry uploads/i)).toBeInTheDocument();
    expect(screen.getByText(/Tasks, water log, tasbih & ledger/i)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("privacy-export-logs-btn"));
    await waitFor(() => {
      expect(invokeMock).toHaveBeenCalledWith("privacy_export_logs");
      expect(screen.getByTestId("privacy-export-result")).toHaveTextContent(exportedPath);
    });

    fireEvent.click(screen.getByTestId("privacy-delete-all-btn"));
    expect(screen.getByTestId("privacy-delete-confirm-box")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("privacy-confirm-erase-btn"));
    await waitFor(() => {
      expect(invokeMock).toHaveBeenCalledWith("privacy_delete_all_data");
      expect(onCommitted).toHaveBeenCalledWith(expect.objectContaining({ onboardingDone: false }));
    });
  });

  it("supports About transparency links, Show welcome again, and Replay coach marks", async () => {
    invokeMock.mockImplementation(async (cmd: string, args?: Record<string, unknown>) => {
      if (cmd === "monitors_list") return [];
      if (cmd === "plugins_list") return [];
      if (cmd === "settings_get") {
        return { ...DEFAULT_SETTINGS, onboardingDone: true, coachMarksDone: true };
      }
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
      if (cmd === "onboarding_set_state") {
        return {
          ...DEFAULT_SETTINGS,
          onboardingStep: args?.step ?? 0,
          onboardingDone: args?.done ?? false,
          coachMarksDone: args?.coachMarksDone ?? false,
        };
      }
      return null;
    });

    const onCommitted = vi.fn();
    render(
      <SettingsWindow
        initialSettings={{ ...DEFAULT_SETTINGS, onboardingDone: true, coachMarksDone: true }}
        onSettingsCommitted={onCommitted}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /About/i }));
    expect(screen.getByTestId("settings-about-section")).toBeInTheDocument();
    expect(screen.getByText(/MIT License/i)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("about-replay-welcome-btn"));
    await waitFor(() => {
      expect(invokeMock).toHaveBeenCalledWith("onboarding_set_state", {
        step: 0,
        done: false,
        coachMarksDone: false,
      });
    });

    fireEvent.click(screen.getByTestId("about-replay-coach-btn"));
    await waitFor(() => {
      expect(invokeMock).toHaveBeenCalledWith("onboarding_set_state", {
        step: 7,
        done: true,
        coachMarksDone: false,
      });
    });
  });

  it("does not trigger outbound weather or geolocation requests before onboarding consent", async () => {
    invokeMock.mockImplementation(async (cmd: string) => {
      if (cmd === "prayer_list_cities") return [];
      if (cmd === "shelf_list") return [];
      if (cmd === "clipboard_history_list") return [];
      if (cmd === "plugins_list") return [];
      if (cmd === "system_privacy_indicators") return [false, false];
      if (cmd === "system_get_mic_muted") return false;
      if (cmd === "clipboard_get_capture_paused") return false;
      return null;
    });

    render(<IslandShell onboardingDone={false} cityConfirmed={false} locationOptIn={false} />);

    await waitFor(() => {
      expect(invokeMock).toHaveBeenCalled();
    });
    expect(invokeMock).not.toHaveBeenCalledWith("weather_get_current");
  });

  it("syncs updated initialSettings and patches only the changed setting key without resetting others", async () => {
    const savedSettings: LumenSettings = {
      ...DEFAULT_SETTINGS,
      onboardingDone: true,
      onboardingStep: 7,
      hideFromScreenSharing: false,
      startWithWindows: true,
    };

    invokeMock.mockImplementation(async (cmd: string, args?: Record<string, unknown>) => {
      if (cmd === "monitors_list") return [];
      if (cmd === "plugins_list") return [];
      if (cmd === "settings_get") return savedSettings;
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
      if (cmd === "settings_patch") {
        const patch = (args?.patch ?? {}) as Partial<LumenSettings>;
        return {
          settings: { ...savedSettings, ...patch },
          hotkey_warning: null,
          autostart_warning: null,
        };
      }
      return null;
    });

    const onCommitted = vi.fn();
    const { rerender } = render(
      <SettingsWindow initialSettings={DEFAULT_SETTINGS} onSettingsCommitted={onCommitted} />,
    );

    rerender(<SettingsWindow initialSettings={savedSettings} onSettingsCommitted={onCommitted} />);

    const startupRow = screen.getByText("Start with Windows").closest(".flex");
    expect(startupRow).not.toBeNull();
    const startupToggle = within(startupRow as HTMLElement).getByRole("switch");
    fireEvent.click(startupToggle);

    await waitFor(() => {
      expect(invokeMock).toHaveBeenCalledWith("settings_patch", {
        patch: { startWithWindows: false },
      });
    });

    const lastCall = onCommitted.mock.calls[onCommitted.mock.calls.length - 1]?.[0] as
      LumenSettings | undefined;
    expect(lastCall?.hideFromScreenSharing).toBe(false);
    expect(lastCall?.onboardingDone).toBe(true);
    expect(lastCall?.startWithWindows).toBe(false);
  });
});
