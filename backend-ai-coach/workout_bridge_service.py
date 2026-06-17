"""
Workout Bridge Service.

Resolves the UX contradiction between a user's scheduled weekly workout
and the AI's daily adaptive recommendation.

Core principle: Never frame adaptation as failure.
"Wir verändern heute nur die Methode, damit du weiter Fortschritt machst."

Architecture:
    ScheduledWorkout (from weekly plan)
         +
    DailyWorkout (from daily_decision_engine)
         +
    UserState (recovery, stress, sleep, pain, time)
         ↓
    compute_workout_bridge()
         ↓
    AdaptiveWorkoutBridgeResult ──→ DailyDecisionResponse.workout_bridge
"""
from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Dict, List, Optional

from pydantic import BaseModel, Field

from pain_engine import PainInput


# ── Pain Aggravation Map ──────────────────────────────────────────────────────
# Maps pain area → workout_types that place load on the affected area.
# Used to penalise match score when the scheduled workout stresses a painful area.

PAIN_AGGRAVATION_MAP: Dict[str, List[str]] = {
    "shoulder":   ["hypertrophy", "strength", "circuit", "light_strength", "interval_training"],
    "lower_back": ["strength", "hypertrophy", "plyometric", "interval_training"],
    "knee":       ["plyometric", "circuit", "interval_training"],
    "wrist":      ["strength", "hypertrophy", "light_strength", "circuit"],
    "neck":       ["strength", "hypertrophy"],
    "hip":        ["plyometric", "interval_training", "strength"],
    "upper_back": ["strength", "hypertrophy"],
    "ankle":      ["plyometric", "interval_training", "zone2_cardio"],
}

# ── Adaptive Selection Map ────────────────────────────────────────────────────
# Maps scheduled workout_type → (preserved_goal, modified_method).
# The actual adaptive workout is already selected by daily_decision_engine.
# This map provides the human-readable explanation of what was preserved/changed.

ADAPTIVE_GOAL_MAP: Dict[str, tuple] = {
    "hypertrophy":        ("Oberkörper-/Muskelstärke-Stimulus",              "Geringere Gelenkbelastung, niedrigere Intensität, Aktivierungsfokus"),
    "strength":           ("Muskelkraftentwicklung",                          "Kontrollierte Bewegungsqualität, reduzierte Last"),
    "circuit":            ("Körperliche Kapazität erhalten",                  "Niedrige Intensität, kein Impact, Mobilität priorisiert"),
    "interval_training":  ("Kardiovaskuläre Basis aufbauen",                  "Niedriger Puls, aerobes Training, kein HIIT"),
    "plyometric":         ("Explosive Kraft langfristig sichern",             "Mobilität und Aktivierung ohne Impact"),
    "zone2_cardio":       ("Aerobe Basis erhalten",                           "Leichtes Gehen statt moderater Ausdauer"),
    "strength_endurance": ("Muskuläre Ausdauer langfristig sichern",          "Leichte Aktivierung, keine Ermüdung"),
    "mobility":           ("Beweglichkeit und Körperbewusstsein",             "Sanftes Yoga statt aktiver Mobilisation"),
    "pilates":            ("Rumpfstabilität und Beweglichkeit",               "Sanftes Yoga als schonende Alternative"),
    "light_strength":     ("Leichte muskuläre Aktivierung erhalten",         "Aktive Erholung statt Kraftstimulus"),
    "yoga":               ("Bewegung, Entspannung und Parasympathikus",       "Spaziergang als sanftes Bewegungsformat"),
    "walking":            ("Leichte Bewegung",                               "Aktive Erholung mit minimalem Aufwand"),
    "active_recovery":    ("Erholung und Regeneration",                      "Yoga als parasympathische Aktivierung"),
}

# ── Mock Weekly Plan ──────────────────────────────────────────────────────────
# Lightweight mock for Phase 1. Represents a typical 7-day training plan.
# Replace with DB-backed plan when persistent weekly plans are implemented.

def _build_mock_weekly_plan() -> Dict[str, "ScheduledWorkout"]:
    return {
        "monday": ScheduledWorkout(
            id="WP-MON",
            title="Brust & Trizeps Hypertrophie",
            workout_type="hypertrophy",
            target_muscle_groups=["chest", "triceps", "shoulder"],
            intensity="high",
            duration_minutes=55,
            weekly_goal="Oberkörperhypertrophie und Muskelaufbau",
            scheduled_day="monday",
        ),
        "tuesday": ScheduledWorkout(
            id="WP-TUE",
            title="Unterkörper Power",
            workout_type="strength",
            target_muscle_groups=["quads", "hamstrings", "glutes"],
            intensity="high",
            duration_minutes=60,
            weekly_goal="Bein- und Gesäßmuskelkraft",
            scheduled_day="tuesday",
        ),
        "wednesday": ScheduledWorkout(
            id="WP-WED",
            title="Rücken & Bizeps Kraft",
            workout_type="strength",
            target_muscle_groups=["back", "biceps"],
            intensity="high",
            duration_minutes=50,
            weekly_goal="Rückenmuskelkraft und Körperhaltung",
            scheduled_day="wednesday",
        ),
        "thursday": ScheduledWorkout(
            id="WP-THU",
            title="Schulter & Core Circuit",
            workout_type="circuit",
            target_muscle_groups=["shoulder", "core"],
            intensity="moderate",
            duration_minutes=40,
            weekly_goal="Schultergesundheit und Rumpfstabilität",
            scheduled_day="thursday",
        ),
        "friday": ScheduledWorkout(
            id="WP-FRI",
            title="Ganzkörper Hypertrophie",
            workout_type="hypertrophy",
            target_muscle_groups=["full_body"],
            intensity="high",
            duration_minutes=60,
            weekly_goal="Gesamtmuskelaufbau",
            scheduled_day="friday",
        ),
        "saturday": ScheduledWorkout(
            id="WP-SAT",
            title="Aktive Erholung",
            workout_type="active_recovery",
            target_muscle_groups=[],
            intensity="low",
            duration_minutes=25,
            weekly_goal="Erholung und Regeneration",
            scheduled_day="saturday",
        ),
        "sunday": ScheduledWorkout(
            id="WP-SUN",
            title="Mobilität & Yoga",
            workout_type="yoga",
            target_muscle_groups=[],
            intensity="low",
            duration_minutes=30,
            weekly_goal="Beweglichkeit und mentale Erholung",
            scheduled_day="sunday",
        ),
    }


# ── In-memory slot status store ───────────────────────────────────────────────
# Keyed by "user_id:scheduled_workout_id:date".
# Replace with MongoDB persistence when weekly plan persistence is implemented.

_SLOT_STATUS_STORE: Dict[str, dict] = {}


# ── Data Models ───────────────────────────────────────────────────────────────

class WeeklySlotStatus(str, Enum):
    SCHEDULED             = "SCHEDULED"
    COMPLETED_AS_PLANNED  = "COMPLETED_AS_PLANNED"
    ADAPTED_AND_COMPLETED = "ADAPTED_AND_COMPLETED"
    SKIPPED               = "SKIPPED"
    RESCHEDULED           = "RESCHEDULED"


class ScheduledWorkout(BaseModel):
    id: str
    title: str
    workout_type: str
    target_muscle_groups: List[str] = []
    intensity: str                   # "low" | "moderate" | "high"
    duration_minutes: int
    weekly_goal: str
    scheduled_day: str               # "monday" | "tuesday" | ...


class AdaptiveWorkoutBridgeResult(BaseModel):
    scheduled_workout: ScheduledWorkout
    daily_workout_type: str
    daily_workout_name: str
    daily_workout_intensity: str
    daily_workout_duration: int
    scheduled_match_score: int        # 0–100
    adaptive_match_score: int         # 0–100
    adaptation_delta: int             # adaptive_score - scheduled_score
    adaptation_triggered: bool
    adaptation_reasons: List[str]
    preserved_goal: str
    modified_method: str
    bridge_explanation: str
    weekly_slot_status: WeeklySlotStatus
    computed_at: str


# ── Internal Helpers ──────────────────────────────────────────────────────────

def _normalize_intensity(intensity: str) -> str:
    """Collapse raw intensity strings → low | moderate | high."""
    mapping = {
        "very low":      "low",
        "low":           "low",
        "moderate":      "moderate",
        "moderate-high": "high",
        "high":          "high",
        "very high":     "high",
    }
    return mapping.get(intensity.lower().strip(), "moderate")


def _is_high_intensity(workout_type: str, intensity: str) -> bool:
    norm = _normalize_intensity(intensity)
    return norm == "high" or workout_type in (
        "hypertrophy", "interval_training", "plyometric", "circuit"
    )


def _is_heavy_workout(workout_type: str, intensity: str) -> bool:
    norm = _normalize_intensity(intensity)
    return norm == "high" or workout_type in ("hypertrophy", "strength", "plyometric")


# ── Match Score ───────────────────────────────────────────────────────────────

def calculate_match_score(
    workout_type: str,
    intensity: str,
    duration_minutes: int,
    recovery_score: int,
    stress_level: int,
    sleep_hours: float,
    pain_areas: List[PainInput],
    available_window_minutes: Optional[int],
    day_type: str,
) -> tuple[int, List[str]]:
    """
    Compare a workout against the user's current state.
    Returns (score: 0–100, reasons: list of contributing limiting factors).
    Score 100 = perfect match; lower = worse fit for current state.
    """
    score = 100
    reasons: List[str] = []

    high = _is_high_intensity(workout_type, intensity)
    heavy = _is_heavy_workout(workout_type, intensity)

    # ── Stress penalties ──────────────────────────────────────────
    if stress_level >= 8 and high:
        score -= 25
        reasons.append(f"Hoher Stress ({stress_level}/10)")
    elif stress_level in (6, 7) and high:
        score -= 10
        reasons.append(f"Erhöhter Stress ({stress_level}/10)")

    # ── Recovery penalties ────────────────────────────────────────
    if recovery_score < 40 and heavy:
        score -= 30
        reasons.append(f"Niedrige Erholung ({recovery_score}/100)")
    elif recovery_score < 60 and heavy:
        score -= 15
        reasons.append(f"Reduzierte Erholung ({recovery_score}/100)")

    # ── Sleep penalties ───────────────────────────────────────────
    if sleep_hours < 6 and (high or duration_minutes > 45):
        score -= 20
        reasons.append(f"Zu wenig Schlaf ({sleep_hours}h)")
    elif sleep_hours < 7 and high:
        score -= 10
        reasons.append(f"Schlaf unter Zielwert ({sleep_hours}h)")

    # ── Pain penalties ────────────────────────────────────────────
    for pain in pain_areas:
        affected_types = PAIN_AGGRAVATION_MAP.get(pain.area, [])
        if workout_type in affected_types:
            area_label = pain.area.replace("_", " ").title()
            if pain.severity >= 8:
                score -= 40
                reasons.append(f"Starke Beschwerden: {area_label} ({pain.severity}/10)")
            elif pain.severity >= 6:
                score -= 25
                reasons.append(f"Gemeldete Beschwerden: {area_label} ({pain.severity}/10)")
            elif pain.severity >= 4:
                score -= 10
                reasons.append(f"Leichte Beschwerden: {area_label} ({pain.severity}/10)")

    # ── Time window mismatch ──────────────────────────────────────
    if available_window_minutes is not None:
        if duration_minutes > available_window_minutes + 20:
            score -= 45
            reasons.append(
                f"Zeitfenster zu eng ({duration_minutes} Min geplant, {available_window_minutes} Min verfügbar)"
            )
        elif duration_minutes > available_window_minutes:
            score -= 30
            reasons.append(
                f"Zeitfenster knapp ({available_window_minutes} Min verfügbar)"
            )

    # ── Day-type mismatch ─────────────────────────────────────────
    if day_type == "recovery" and high:
        score -= 35
        reasons.append("Recovery-Tag nicht kompatibel mit hoher Intensität")
    elif day_type == "recovery" and heavy:
        score -= 35
        reasons.append("Recovery-Tag: schweres Training nicht empfohlen")

    return max(0, min(100, score)), reasons


# ── Bridge Explanation ────────────────────────────────────────────────────────

def _generate_bridge_explanation(
    scheduled: ScheduledWorkout,
    adaptive_workout_name: str,
    scheduled_score: int,
    adaptive_score: int,
    adaptation_reasons: List[str],
    preserved_goal: str,
    modified_method: str,
    adaptation_triggered: bool,
) -> str:
    if not adaptation_triggered:
        return (
            f"Dein geplantes Training '{scheduled.title}' passt heute sehr gut zu deinem "
            f"aktuellen Zustand ({scheduled_score} % Match). "
            "Die KI empfiehlt, den Wochenplan wie geplant umzusetzen."
        )

    reasons_text = " · ".join(adaptation_reasons) if adaptation_reasons else "heutiger Körperzustand"

    return (
        f"Dein Wochenplan sieht heute '{scheduled.title}' vor. "
        f"Aufgrund von {reasons_text} passt dieses Training heute nur zu "
        f"{scheduled_score}\u202f% zu deinem aktuellen Zustand.\n\n"
        f"Die KI hat deshalb eine schonendere Alternative gewählt: {adaptive_workout_name} "
        f"({adaptive_score}\u202f% Match).\n\n"
        f"Wichtig: Dein Wochenziel bleibt erhalten \u2014 {preserved_goal}. "
        f"Wir ver\u00e4ndern heute nur die Methode: {modified_method}. "
        f"Diese Einheit z\u00e4hlt f\u00fcr deinen Wochenfortschritt."
    )


# ── Public API ────────────────────────────────────────────────────────────────

def get_scheduled_workout_for_day(day_name: str) -> Optional[ScheduledWorkout]:
    """
    Return the mock weekly plan entry for a given day name (lowercase English).
    Returns None on Sunday if no workout is scheduled, etc.
    """
    plan = _build_mock_weekly_plan()
    return plan.get(day_name.lower())


def compute_workout_bridge(
    scheduled_workout: Optional[ScheduledWorkout],
    daily_workout_type: str,
    daily_workout_name: str,
    daily_workout_intensity: str,
    daily_workout_duration: int,
    recovery_score: int,
    stress_level: int,
    sleep_hours: float,
    pain_areas: List[PainInput],
    available_window_minutes: Optional[int],
    day_type: str,
) -> Optional[AdaptiveWorkoutBridgeResult]:
    """
    Core bridge computation.

    Compares the scheduled weekly workout against the AI's daily recommendation.
    Returns None if no weekly plan is available.
    """
    if scheduled_workout is None:
        return None

    # Score the scheduled (weekly plan) workout vs current state
    scheduled_score, adaptation_reasons = calculate_match_score(
        workout_type=scheduled_workout.workout_type,
        intensity=scheduled_workout.intensity,
        duration_minutes=scheduled_workout.duration_minutes,
        recovery_score=recovery_score,
        stress_level=stress_level,
        sleep_hours=sleep_hours,
        pain_areas=pain_areas,
        available_window_minutes=available_window_minutes,
        day_type=day_type,
    )

    # Score the daily (adaptive) workout vs current state
    adaptive_score, _ = calculate_match_score(
        workout_type=daily_workout_type,
        intensity=daily_workout_intensity,
        duration_minutes=daily_workout_duration,
        recovery_score=recovery_score,
        stress_level=stress_level,
        sleep_hours=sleep_hours,
        pain_areas=pain_areas,
        available_window_minutes=available_window_minutes,
        day_type=day_type,
    )

    adaptation_triggered = scheduled_score < 60

    # Lookup preserved goal and modified method
    goal_info = ADAPTIVE_GOAL_MAP.get(scheduled_workout.workout_type)
    if goal_info:
        preserved_goal, modified_method = goal_info
    else:
        preserved_goal = scheduled_workout.weekly_goal
        modified_method = "Angepasste Trainingsmethode für heutigen Zustand"

    # If no adaptation: goal/method are straightforward
    if not adaptation_triggered:
        preserved_goal = scheduled_workout.weekly_goal
        modified_method = "Wie geplant"
        adaptation_reasons = []

    bridge_explanation = _generate_bridge_explanation(
        scheduled=scheduled_workout,
        adaptive_workout_name=daily_workout_name,
        scheduled_score=scheduled_score,
        adaptive_score=adaptive_score,
        adaptation_reasons=adaptation_reasons,
        preserved_goal=preserved_goal,
        modified_method=modified_method,
        adaptation_triggered=adaptation_triggered,
    )

    slot_status = (
        WeeklySlotStatus.ADAPTED_AND_COMPLETED
        if adaptation_triggered
        else WeeklySlotStatus.SCHEDULED
    )

    return AdaptiveWorkoutBridgeResult(
        scheduled_workout=scheduled_workout,
        daily_workout_type=daily_workout_type,
        daily_workout_name=daily_workout_name,
        daily_workout_intensity=daily_workout_intensity,
        daily_workout_duration=daily_workout_duration,
        scheduled_match_score=scheduled_score,
        adaptive_match_score=adaptive_score,
        adaptation_delta=adaptive_score - scheduled_score,
        adaptation_triggered=adaptation_triggered,
        adaptation_reasons=adaptation_reasons,
        preserved_goal=preserved_goal,
        modified_method=modified_method,
        bridge_explanation=bridge_explanation,
        weekly_slot_status=slot_status,
        computed_at=datetime.now(timezone.utc).isoformat(),
    )


def update_weekly_plan_slot_status(
    user_id: str,
    scheduled_workout_id: str,
    status: WeeklySlotStatus,
    date: Optional[str] = None,
    adapted_workout_type: Optional[str] = None,
) -> dict:
    """
    Update the weekly plan slot status for a user.
    Currently in-memory; swap for MongoDB persistence when weekly plans are persisted.

    Call with ADAPTED_AND_COMPLETED after the user completes an adaptive workout.
    Never use SKIPPED when the user completed the adaptation — use ADAPTED_AND_COMPLETED.
    """
    key = f"{user_id}:{scheduled_workout_id}:{date or 'unknown'}"
    record = {
        "user_id": user_id,
        "scheduled_workout_id": scheduled_workout_id,
        "status": status.value,
        "date": date,
        "adapted_workout_type": adapted_workout_type,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    _SLOT_STATUS_STORE[key] = record
    return record


def get_weekly_slot_status(
    user_id: str,
    scheduled_workout_id: str,
    date: Optional[str] = None,
) -> Optional[dict]:
    """Retrieve the stored slot status for a user's weekly plan entry."""
    key = f"{user_id}:{scheduled_workout_id}:{date or 'unknown'}"
    return _SLOT_STATUS_STORE.get(key)
