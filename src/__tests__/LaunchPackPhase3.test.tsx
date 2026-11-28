import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DevStatesPage } from "../dev/DevStatesPage";
import { CoachMarksOverlay } from "../onboarding/CoachMarksOverlay";
import { NotchOnboarding } from "../onboarding/NotchOnboarding";
import { DEFAULT_SETTINGS, type LumenSettings } from "../settings";

describe("Launch Pack Phase 3 — In-Notch Onboarding S1-S8 & DevStates", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("walks S1 -> S2 -> S3 -> S5 -> S6 -> S7 cleanly and persists every step", async () => {
    let curStep = 0;
    let curSettings: LumenSettings = { ...DEFAULT_SETTINGS };
    const onStepChange = vi.fn((next: number) => {
      curStep = next;
    });
    const onPatchSettings = vi.fn((patch: Partial<LumenSettings>) => {
      curSettings = { ...curSettings, ...patch };
    });
    const onSelectCity = vi.fn();
    const onRequestNotifications = vi.fn(async () => "denied" as const);
    const onOpenNotificationSettings = vi.fn();
    const onOpenCalendarConnect = vi.fn();
    const onOpenPrivacySettings = vi.fn();
    const onFinish = vi.fn();
    const onSkipAll = vi.fn();

    const makeElement = () => (
      <NotchOnboarding
        step={curStep}
        settings={curSettings}
        cities={[]}
        reduceMotion
        onStepChange={onStepChange}
        onPatchSettings={onPatchSettings}
        onSelectCity={onSelectCity}
        onRequestNotifications={onRequestNotifications}
        onOpenNotificationSettings={onOpenNotificationSettings}
        onOpenCalendarConnect={onOpenCalendarConnect}
        onOpenPrivacySettings={onOpenPrivacySettings}
        onFinish={onFinish}
        onSkipAll={onSkipAll}
      />
    );

    const { rerender } = render(makeElement());

    // S1 Welcome
    expect(screen.getByTestId("onboarding-step-0")).toBeInTheDocument();
    expect(screen.getByText(/Meet Lumen/i)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("onboarding-next-btn"));
    expect(onStepChange).toHaveBeenLastCalledWith(1);
    rerender(makeElement());

    // S2 Language & Size (EN/BN live + 150%)
    expect(screen.getByTestId("onboarding-step-1")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("onboarding-lang-bn"));
    expect(curSettings.language).toBe("bn");
    fireEvent.click(screen.getByTestId("onboarding-lang-en"));
    fireEvent.click(screen.getByTestId("onboarding-scale-150"));
    expect(curSettings.scale).toBe("150");
    rerender(makeElement());
    fireEvent.click(screen.getByTestId("onboarding-next-btn"));
    expect(onStepChange).toHaveBeenLastCalledWith(2);
    rerender(makeElement());

    // S3 City & Prayer (search local cities, GPS OFF by default)
    expect(screen.getByTestId("onboarding-step-2")).toBeInTheDocument();
    expect(screen.getByTestId("onboarding-gps-toggle")).toHaveAttribute("aria-checked", "false");
    fireEvent.change(screen.getByTestId("onboarding-city-search"), { target: { value: "Khulna" } });
    fireEvent.click(screen.getByTestId("onboarding-city-khulna"));
    expect(onSelectCity).toHaveBeenCalledWith("khulna");
    fireEvent.click(screen.getByTestId("onboarding-next-btn"));
    expect(onStepChange).toHaveBeenLastCalledWith(3);
    rerender(makeElement());

    // S5 Optional Connections (Notifications OFF + Calendar Connect + Music checkmark)
    expect(screen.getByTestId("onboarding-step-3")).toBeInTheDocument();
    expect(screen.getByTestId("onboarding-notify-toggle")).toHaveAttribute("aria-checked", "false");
    fireEvent.click(screen.getByTestId("onboarding-notify-toggle"));
    expect(onRequestNotifications).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("onboarding-calendar-connect"));
    expect(onOpenCalendarConnect).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("onboarding-next-btn"));
    expect(onStepChange).toHaveBeenLastCalledWith(4);
    rerender(makeElement());

    // S6 Privacy & Basics (Hide share ON, Start Win ON, Sounds OFF, Lumi ON)
    expect(screen.getByTestId("onboarding-step-4")).toBeInTheDocument();
    expect(screen.getByTestId("onboarding-toggle-hide-share")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByTestId("onboarding-toggle-start-win")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByTestId("onboarding-toggle-sounds")).toHaveAttribute("aria-checked", "false");
    expect(screen.getByTestId("onboarding-toggle-lumi-talk")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    fireEvent.click(screen.getByTestId("onboarding-next-btn"));
    expect(onStepChange).toHaveBeenLastCalledWith(5);
    rerender(makeElement());

    // S7 All set! + 1 sample Try Lumen task checkbox
    expect(screen.getByTestId("onboarding-step-5")).toBeInTheDocument();
    expect(screen.getByTestId("onboarding-sample-task-checkbox")).toBeChecked();
    fireEvent.click(screen.getByTestId("onboarding-finish-btn"));
    expect(onFinish).toHaveBeenCalledWith(true);
  });

  it("resumes cleanly at saved onboardingStep after restart", () => {
    render(
      <NotchOnboarding
        step={4}
        settings={{ ...DEFAULT_SETTINGS, onboardingStep: 4 }}
        cities={[]}
        reduceMotion
        onStepChange={vi.fn()}
        onPatchSettings={vi.fn()}
        onSelectCity={vi.fn()}
        onRequestNotifications={vi.fn()}
        onOpenNotificationSettings={vi.fn()}
        onOpenCalendarConnect={vi.fn()}
        onOpenPrivacySettings={vi.fn()}
        onFinish={vi.fn()}
        onSkipAll={vi.fn()}
      />,
    );
    expect(screen.getByTestId("onboarding-step-4")).toBeInTheDocument();
    expect(screen.getByText(/Privacy & Basics/i)).toBeInTheDocument();
  });

  it("renders 3 non-blocking Coach Marks bubbles (S8) and auto-dismisses after 12s", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<CoachMarksOverlay language="en" reduceMotion onDismiss={onDismiss} />);

    expect(screen.getByTestId("coach-bubble-1")).toBeInTheDocument();
    expect(screen.getByTestId("coach-bubble-2")).toBeInTheDocument();
    expect(screen.getByTestId("coach-bubble-3")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(12_000);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("renders all Launch Pack S1-S8 & P1/P4 scenes inside /dev/states including 150% scale and Bangla", () => {
    render(<DevStatesPage />);
    fireEvent.click(screen.getByTestId("dev-tab-launch-pack"));

    for (const id of [
      "s1-welcome-en",
      "s1-welcome-bn",
      "s2-lang-size-150",
      "s3-city-prayer",
      "s5-connections-p2",
      "s6-privacy-basics",
      "s7-all-set-bn",
      "s8-coach-marks",
      "p1-location-unset",
      "p4-water-empty",
    ]) {
      expect(screen.getByTestId(`dev-launch-state-${id}`)).toBeInTheDocument();
    }
    expect(screen.getByText("960×468 px")).toBeInTheDocument();
  });
});
