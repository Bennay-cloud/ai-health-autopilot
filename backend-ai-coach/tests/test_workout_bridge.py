"""
Tests for workout_bridge_service.py

10 acceptance-criteria tests:
 1. High stress reduces match score for high intensity workout.
 2. Shoulder pain reduces match score for push/chest/shoulder workout.
 3. Low recovery reduces match score for heavy workout.
 4. Time window mismatch reduces match score.
 5. Adaptive workout is selected when scheduled match < 60.
 6. Adaptation preserves weekly goal.
 7. Bridge explanation contains scheduled workout, adaptive workout, and reason.
 8. No adaptation if scheduled match is high.
 9. ADAPTED_AND_COMPLETED status is used after adaptive workout completion.
10. No weekly plan returns safe null bridge.
"""
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import pytest
from workout_bridge_service import (
    calculate_match_score,
    compute_workout_bridge,
    update_weekly_plan_slot_status,
    get_weekly_slot_status,
    ScheduledWorkout,
    WeeklySlotStatus,
    PAIN_AGGRAVATION_MAP,
)
from pain_engine import PainInput


# ── Shared fixtures ───────────────────────────────────────────────────────────

def _scheduled(
    workout_type: str = "hypertrophy",
    intensity: str = "high",
    duration_minutes: int = 55,
    weekly_goal: str = "Muskelaufbau",
) -> ScheduledWorkout:
    return ScheduledWorkout(
        id="WP-TEST",
        title="Test Workout",
        workout_type=workout_type,
        target_muscle_groups=["chest", "triceps"],
        intensity=intensity,
        duration_minutes=duration_minutes,
        weekly_goal=weekly_goal,
        scheduled_day="monday",
    )


def _bridge(
    scheduled_type: str = "hypertrophy",
    scheduled_intensity: str = "high",
    scheduled_duration: int = 55,
    daily_type: str = "mobility",
    daily_intensity: str = "low",
    daily_duration: int = 20,
    recovery_score: int = 75,
    stress_level: int = 3,
    sleep_hours: float = 8.0,
    pain_areas=None,
    available_window: int = None,
    day_type: str = "performance",
    weekly_goal: str = "Muskelaufbau",
):
    return compute_workout_bridge(
        scheduled_workout=_scheduled(scheduled_type, scheduled_intensity, scheduled_duration, weekly_goal),
        daily_workout_type=daily_type,
        daily_workout_name="Adaptive Workout",
        daily_workout_intensity=daily_intensity,
        daily_workout_duration=daily_duration,
        recovery_score=recovery_score,
        stress_level=stress_level,
        sleep_hours=sleep_hours,
        pain_areas=pain_areas or [],
        available_window_minutes=available_window,
        day_type=day_type,
    )


# ── Test 1: High stress reduces match score for high intensity workout ─────────

def test_high_stress_reduces_match_score_for_high_intensity():
    score_low_stress, _ = calculate_match_score(
        workout_type="hypertrophy", intensity="high", duration_minutes=55,
        recovery_score=80, stress_level=3, sleep_hours=8.0,
        pain_areas=[], available_window_minutes=None, day_type="performance",
    )
    score_high_stress, reasons = calculate_match_score(
        workout_type="hypertrophy", intensity="high", duration_minutes=55,
        recovery_score=80, stress_level=8, sleep_hours=8.0,
        pain_areas=[], available_window_minutes=None, day_type="performance",
    )
    assert score_high_stress < score_low_stress
    assert score_low_stress - score_high_stress >= 25, (
        f"Expected >=25 point reduction, got {score_low_stress - score_high_stress}"
    )
    assert any("Stress" in r for r in reasons)


def test_moderate_stress_6_7_reduces_match_score():
    score_neutral, _ = calculate_match_score(
        workout_type="strength", intensity="high", duration_minutes=50,
        recovery_score=75, stress_level=4, sleep_hours=7.5,
        pain_areas=[], available_window_minutes=None, day_type="normal",
    )
    score_moderate_stress, reasons = calculate_match_score(
        workout_type="strength", intensity="high", duration_minutes=50,
        recovery_score=75, stress_level=6, sleep_hours=7.5,
        pain_areas=[], available_window_minutes=None, day_type="normal",
    )
    assert score_moderate_stress < score_neutral
    assert any("Stress" in r for r in reasons)


# ── Test 2: Shoulder pain reduces match score for push/chest/shoulder workout ─

def test_shoulder_pain_reduces_match_for_hypertrophy():
    no_pain_score, _ = calculate_match_score(
        workout_type="hypertrophy", intensity="high", duration_minutes=55,
        recovery_score=80, stress_level=3, sleep_hours=8.0,
        pain_areas=[], available_window_minutes=None, day_type="performance",
    )
    pain = [PainInput(area="shoulder", severity=7)]
    with_pain_score, reasons = calculate_match_score(
        workout_type="hypertrophy", intensity="high", duration_minutes=55,
        recovery_score=80, stress_level=3, sleep_hours=8.0,
        pain_areas=pain, available_window_minutes=None, day_type="performance",
    )
    assert with_pain_score < no_pain_score
    assert no_pain_score - with_pain_score >= 25, (
        f"Severity 7 shoulder pain should reduce score by >=25, got {no_pain_score - with_pain_score}"
    )
    assert any("shoulder" in r.lower() or "Shoulder" in r for r in reasons)


def test_severe_shoulder_pain_8_reduces_by_40():
    baseline, _ = calculate_match_score(
        workout_type="strength", intensity="high", duration_minutes=50,
        recovery_score=80, stress_level=3, sleep_hours=8.0,
        pain_areas=[], available_window_minutes=None, day_type="performance",
    )
    pain = [PainInput(area="shoulder", severity=8)]
    with_pain, _ = calculate_match_score(
        workout_type="strength", intensity="high", duration_minutes=50,
        recovery_score=80, stress_level=3, sleep_hours=8.0,
        pain_areas=pain, available_window_minutes=None, day_type="performance",
    )
    assert baseline - with_pain >= 40


def test_pain_not_in_aggravation_map_has_no_effect():
    """Lower back pain should NOT penalise a yoga workout."""
    pain = [PainInput(area="lower_back", severity=9)]
    assert "yoga" not in PAIN_AGGRAVATION_MAP.get("lower_back", [])
    score, reasons = calculate_match_score(
        workout_type="yoga", intensity="low", duration_minutes=30,
        recovery_score=80, stress_level=3, sleep_hours=8.0,
        pain_areas=pain, available_window_minutes=None, day_type="recovery",
    )
    assert not any("lower back" in r.lower() or "lower_back" in r for r in reasons)


# ── Test 3: Low recovery reduces match score for heavy workout ────────────────

def test_low_recovery_reduces_match_for_heavy_workout():
    score_good, _ = calculate_match_score(
        workout_type="strength", intensity="high", duration_minutes=50,
        recovery_score=80, stress_level=4, sleep_hours=7.5,
        pain_areas=[], available_window_minutes=None, day_type="normal",
    )
    score_poor, reasons = calculate_match_score(
        workout_type="strength", intensity="high", duration_minutes=50,
        recovery_score=35, stress_level=4, sleep_hours=7.5,
        pain_areas=[], available_window_minutes=None, day_type="normal",
    )
    assert score_poor < score_good
    assert score_good - score_poor >= 30
    assert any("Erholung" in r for r in reasons)


def test_moderately_low_recovery_reduces_by_15():
    score_good, _ = calculate_match_score(
        workout_type="hypertrophy", intensity="high", duration_minutes=55,
        recovery_score=80, stress_level=4, sleep_hours=7.5,
        pain_areas=[], available_window_minutes=None, day_type="normal",
    )
    score_moderate, _ = calculate_match_score(
        workout_type="hypertrophy", intensity="high", duration_minutes=55,
        recovery_score=50, stress_level=4, sleep_hours=7.5,
        pain_areas=[], available_window_minutes=None, day_type="normal",
    )
    assert score_good - score_moderate >= 15


# ── Test 4: Time window mismatch reduces match score ─────────────────────────

def test_time_window_mismatch_reduces_score():
    score_fits, _ = calculate_match_score(
        workout_type="strength", intensity="high", duration_minutes=50,
        recovery_score=80, stress_level=3, sleep_hours=8.0,
        pain_areas=[], available_window_minutes=60, day_type="performance",
    )
    score_tight, reasons = calculate_match_score(
        workout_type="strength", intensity="high", duration_minutes=50,
        recovery_score=80, stress_level=3, sleep_hours=8.0,
        pain_areas=[], available_window_minutes=45, day_type="performance",
    )
    assert score_tight < score_fits
    assert score_fits - score_tight >= 30
    assert any("Zeitfenster" in r or "Zeit" in r for r in reasons)


def test_severe_time_mismatch_over_20min_reduces_by_45():
    score_no_window, _ = calculate_match_score(
        workout_type="strength", intensity="high", duration_minutes=50,
        recovery_score=80, stress_level=3, sleep_hours=8.0,
        pain_areas=[], available_window_minutes=None, day_type="performance",
    )
    score_severe, _ = calculate_match_score(
        workout_type="strength", intensity="high", duration_minutes=50,
        recovery_score=80, stress_level=3, sleep_hours=8.0,
        pain_areas=[], available_window_minutes=25, day_type="performance",
    )
    # duration(50) > window(25) + 20 = 45 → -45
    assert score_no_window - score_severe >= 45


# ── Test 5: Adaptive workout is selected when scheduled match < 60 ────────────

def test_adaptation_triggered_when_scheduled_score_below_60():
    result = _bridge(
        scheduled_type="hypertrophy",
        scheduled_intensity="high",
        scheduled_duration=55,
        daily_type="mobility",
        daily_intensity="low",
        daily_duration=20,
        stress_level=9,
        recovery_score=30,
        sleep_hours=5.5,
        day_type="recovery",
    )
    assert result is not None
    assert result.scheduled_match_score < 60
    assert result.adaptation_triggered is True
    assert result.adaptive_match_score >= result.scheduled_match_score


def test_no_adaptation_when_scheduled_score_high():
    # Test 8 also covered here as a positive case
    result = _bridge(
        scheduled_type="mobility",
        scheduled_intensity="low",
        scheduled_duration=20,
        daily_type="mobility",
        daily_intensity="low",
        daily_duration=20,
        stress_level=3,
        recovery_score=85,
        sleep_hours=8.0,
        day_type="performance",
    )
    assert result is not None
    assert result.scheduled_match_score >= 60
    assert result.adaptation_triggered is False


# ── Test 6: Adaptation preserves weekly goal ──────────────────────────────────

def test_adaptation_preserves_weekly_goal():
    result = _bridge(
        scheduled_type="hypertrophy",
        scheduled_intensity="high",
        scheduled_duration=55,
        daily_type="light_strength",
        daily_intensity="moderate",
        daily_duration=35,
        stress_level=9,
        recovery_score=30,
        sleep_hours=5.5,
        day_type="recovery",
        weekly_goal="Oberkörperhypertrophie",
    )
    assert result is not None
    assert result.adaptation_triggered is True
    # preserved_goal should reference the adaptation goal (from ADAPTIVE_GOAL_MAP)
    assert result.preserved_goal != ""
    assert result.modified_method != ""
    # The weekly goal intent is still present
    assert "Oberkörper" in result.preserved_goal or "Muskel" in result.preserved_goal


# ── Test 7: Bridge explanation contains required content ──────────────────────

def test_bridge_explanation_contains_scheduled_and_adaptive_and_reason():
    pain = [PainInput(area="shoulder", severity=8)]
    result = _bridge(
        scheduled_type="hypertrophy",
        scheduled_intensity="high",
        scheduled_duration=55,
        daily_type="mobility",
        daily_intensity="low",
        daily_duration=20,
        stress_level=9,
        recovery_score=30,
        sleep_hours=5.5,
        pain_areas=pain,
        day_type="recovery",
    )
    assert result is not None
    assert result.adaptation_triggered is True
    exp = result.bridge_explanation
    # Scheduled workout title should appear
    assert "Test Workout" in exp
    # Adaptive workout name should appear
    assert "Adaptive Workout" in exp
    # At least one reason should appear in the explanation
    assert any(reason[:10] in exp for reason in result.adaptation_reasons)
    # Key persuasive phrases
    assert "%" in exp  # match scores
    assert "Methode" in exp or "Ziel" in exp


# ── Test 8: No adaptation if scheduled match is high (extended) ───────────────

def test_no_adaptation_for_low_intensity_recovery_workout_on_recovery_day():
    result = _bridge(
        scheduled_type="yoga",
        scheduled_intensity="low",
        scheduled_duration=30,
        daily_type="yoga",
        daily_intensity="low",
        daily_duration=30,
        stress_level=8,
        recovery_score=30,
        sleep_hours=5.5,
        day_type="recovery",
    )
    assert result is not None
    # yoga/low intensity should not be penalised by stress or recovery rules
    assert result.scheduled_match_score >= 60
    assert result.adaptation_triggered is False
    assert result.weekly_slot_status == WeeklySlotStatus.SCHEDULED


# ── Test 9: ADAPTED_AND_COMPLETED status after completion ────────────────────

def test_adapted_and_completed_status_set_after_adaptive_workout_completion():
    update_weekly_plan_slot_status(
        user_id="user-123",
        scheduled_workout_id="WP-MON",
        status=WeeklySlotStatus.ADAPTED_AND_COMPLETED,
        date="2026-06-17",
        adapted_workout_type="mobility",
    )
    record = get_weekly_slot_status("user-123", "WP-MON", "2026-06-17")
    assert record is not None
    assert record["status"] == "ADAPTED_AND_COMPLETED"
    assert record["adapted_workout_type"] == "mobility"


def test_skipped_not_used_for_adaptive_completion():
    """SKIPPED should never be applied when the user completed an adaptation."""
    update_weekly_plan_slot_status(
        user_id="user-456",
        scheduled_workout_id="WP-TUE",
        status=WeeklySlotStatus.ADAPTED_AND_COMPLETED,
        date="2026-06-17",
    )
    record = get_weekly_slot_status("user-456", "WP-TUE", "2026-06-17")
    assert record["status"] != "SKIPPED"
    assert record["status"] == "ADAPTED_AND_COMPLETED"


def test_adaptation_triggered_sets_bridge_status_to_adapted_and_completed():
    """When adaptation is triggered at decision time, bridge status is ADAPTED_AND_COMPLETED."""
    result = _bridge(
        scheduled_type="hypertrophy",
        scheduled_intensity="high",
        scheduled_duration=55,
        daily_type="mobility",
        daily_intensity="low",
        daily_duration=20,
        stress_level=9,
        recovery_score=25,
        sleep_hours=5.0,
        day_type="recovery",
    )
    assert result is not None
    assert result.adaptation_triggered is True
    assert result.weekly_slot_status == WeeklySlotStatus.ADAPTED_AND_COMPLETED


# ── Test 10: No weekly plan returns safe null bridge ─────────────────────────

def test_no_weekly_plan_returns_null_bridge():
    result = compute_workout_bridge(
        scheduled_workout=None,
        daily_workout_type="mobility",
        daily_workout_name="Gentle Mobility",
        daily_workout_intensity="low",
        daily_workout_duration=20,
        recovery_score=75,
        stress_level=4,
        sleep_hours=7.5,
        pain_areas=[],
        available_window_minutes=None,
        day_type="normal",
    )
    assert result is None


def test_adaptation_delta_is_positive_when_daily_workout_better_fit():
    result = _bridge(
        scheduled_type="hypertrophy",
        scheduled_intensity="high",
        scheduled_duration=55,
        daily_type="mobility",
        daily_intensity="low",
        daily_duration=20,
        stress_level=9,
        recovery_score=25,
        sleep_hours=5.0,
        day_type="recovery",
    )
    assert result is not None
    assert result.adaptation_delta == result.adaptive_match_score - result.scheduled_match_score
    # The adaptive workout should be a better fit
    assert result.adaptation_delta > 0
