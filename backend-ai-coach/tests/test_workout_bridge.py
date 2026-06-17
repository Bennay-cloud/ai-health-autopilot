"""
Tests for workout_bridge_service.py

10 acceptance-criteria tests (original) + 10 new tier/continuity tests:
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
    compute_bridge_and_select,
    select_goal_preserving_adaptive_workout,
    update_weekly_plan_slot_status,
    get_weekly_slot_status,
    ScheduledWorkout,
    WeeklySlotStatus,
    AdaptationTier,
    PAIN_AGGRAVATION_MAP,
    _get_goal_family,
    _determine_adaptation_tier,
    _compute_goal_continuity,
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
    # Use conditions that trigger DELOAD_SAME_GOAL (score ~45) so goal preservation applies.
    # day_type=normal avoids the recovery-day penalty; sleep_hours=6.5 avoids sleep penalty.
    # stress=9 (-25) + recovery=38 (-30) → score=45 → DELOAD_SAME_GOAL preserves goal.
    result = _bridge(
        scheduled_type="hypertrophy",
        scheduled_intensity="high",
        scheduled_duration=55,
        daily_type="light_strength",
        daily_intensity="moderate",
        daily_duration=35,
        stress_level=9,
        recovery_score=38,
        sleep_hours=6.5,
        day_type="normal",
        weekly_goal="Oberkörperhypertrophie",
    )
    assert result is not None
    assert result.adaptation_triggered is True
    # preserved_goal should reference the adaptation goal (from ADAPTIVE_GOAL_MAP)
    assert result.preserved_goal != ""
    assert result.modified_method != ""
    # The weekly goal intent is still present (DELOAD_SAME_GOAL preserves muscle focus)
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
    # DELOAD/ACTIVATION tiers use goal/method framing; FULL_RECOVERY uses progress framing
    assert "Methode" in exp or "Ziel" in exp or "Fortschritt" in exp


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


# ══════════════════════════════════════════════════════════════════════════════
# New Tier & Continuity Tests (10)
# ══════════════════════════════════════════════════════════════════════════════

# ── Tier A: Goal family detection ────────────────────────────────────────────

def test_goal_family_upper_body_push_for_chest_triceps():
    """chest + triceps → upper_body_push (no pull muscles)."""
    family = _get_goal_family(["chest", "triceps"])
    assert family == "upper_body_push"


def test_goal_family_upper_body_pull_for_back_biceps():
    """back + biceps → upper_body_pull."""
    family = _get_goal_family(["back", "biceps"])
    assert family == "upper_body_pull"


def test_goal_family_lower_body_for_quads_hamstrings_glutes():
    """quads + hamstrings + glutes → lower_body."""
    family = _get_goal_family(["quads", "hamstrings", "glutes"])
    assert family == "lower_body"


def test_goal_family_full_body_when_upper_and_lower_present():
    """chest + quads together → full_body."""
    family = _get_goal_family(["chest", "quads"])
    assert family == "full_body"


# ── Tier B: Adaptation tier logic ────────────────────────────────────────────

def test_deload_tier_for_score_50_no_pain():
    """Score 50, no pain → DELOAD_SAME_GOAL."""
    tier = _determine_adaptation_tier(
        scheduled_score=50,
        pain_areas=[],
        target_muscle_groups=["chest", "triceps"],
        day_type="normal",
    )
    assert tier == AdaptationTier.DELOAD_SAME_GOAL


def test_activation_tier_for_severe_pain_in_target():
    """Severe shoulder pain (8/10) with shoulder in target → ACTIVATION_TECHNIQUE."""
    pain = [PainInput(area="shoulder", severity=8)]
    tier = _determine_adaptation_tier(
        scheduled_score=75,  # score is high, pain drives the tier
        pain_areas=pain,
        target_muscle_groups=["chest", "shoulder", "triceps"],
        day_type="normal",
    )
    assert tier == AdaptationTier.ACTIVATION_TECHNIQUE


def test_full_recovery_tier_for_score_below_15():
    """Score below 15 → FULL_RECOVERY regardless of day_type."""
    tier = _determine_adaptation_tier(
        scheduled_score=10,
        pain_areas=[],
        target_muscle_groups=["quads"],
        day_type="normal",
    )
    assert tier == AdaptationTier.FULL_RECOVERY


def test_as_planned_tier_for_high_score_no_pain():
    """Score 80, no pain → AS_PLANNED."""
    tier = _determine_adaptation_tier(
        scheduled_score=80,
        pain_areas=[],
        target_muscle_groups=["chest"],
        day_type="performance",
    )
    assert tier == AdaptationTier.AS_PLANNED


# ── Tier C: compute_bridge_and_select ────────────────────────────────────────

def test_compute_bridge_and_select_returns_none_tuple_for_no_weekly_plan():
    """No scheduled workout → (None, None)."""
    bridge, workout = compute_bridge_and_select(
        scheduled_workout=None,
        day_type="normal",
        recovery_score=80,
        stress_level=3,
        sleep_hours=8.0,
        pain_areas=[],
        available_window_minutes=None,
    )
    assert bridge is None
    assert workout is None


def test_compute_bridge_and_select_returns_adaptive_workout_when_adaptation_triggered():
    """Severe impairment → adaptation triggered, adaptive workout dict returned."""
    scheduled = ScheduledWorkout(
        id="WP-TEST",
        title="Heavy Leg Day",
        workout_type="strength",
        target_muscle_groups=["quads", "hamstrings", "glutes"],
        intensity="high",
        duration_minutes=60,
        weekly_goal="Beinmuskelkraft",
        scheduled_day="tuesday",
    )
    bridge, workout = compute_bridge_and_select(
        scheduled_workout=scheduled,
        day_type="recovery",
        recovery_score=25,
        stress_level=9,
        sleep_hours=5.0,
        pain_areas=[],
        available_window_minutes=None,
    )
    assert bridge is not None
    assert bridge.adaptation_triggered is True
    assert workout is not None
    assert isinstance(workout, dict)
    assert "name" in workout


# ── Tier D: Continuity score ordering ────────────────────────────────────────

def test_goal_continuity_score_ordering_across_tiers():
    """Continuity score must decrease monotonically from AS_PLANNED to FULL_RECOVERY."""
    scores = []
    for tier in [
        AdaptationTier.AS_PLANNED,
        AdaptationTier.DELOAD_SAME_GOAL,
        AdaptationTier.ACTIVATION_TECHNIQUE,
        AdaptationTier.RECOVERY_CROSSOVER,
        AdaptationTier.FULL_RECOVERY,
    ]:
        score, _ = _compute_goal_continuity(tier, True)
        scores.append(score)
    # Each tier should have a lower or equal score than the one before
    for i in range(1, len(scores)):
        assert scores[i] <= scores[i - 1], (
            f"Tier continuity not monotone: tier {i} score {scores[i]} > tier {i-1} score {scores[i-1]}"
        )


# ── Tier E: New fields present in legacy compute_workout_bridge result ────────

def test_new_fields_present_in_legacy_bridge_result():
    """AdaptiveWorkoutBridgeResult has adaptation_tier, goal_continuity_score, continuity_explanation."""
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
    assert hasattr(result, "adaptation_tier")
    assert hasattr(result, "goal_continuity_score")
    assert hasattr(result, "continuity_explanation")
    assert isinstance(result.adaptation_tier, str)
    assert isinstance(result.goal_continuity_score, int)
    assert 0 <= result.goal_continuity_score <= 100
