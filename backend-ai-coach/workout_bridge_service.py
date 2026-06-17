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
    compute_bridge_and_select()   ← new: couples bridge decision with workout selection
         ↓
    AdaptiveWorkoutBridgeResult ──→ DailyDecisionResponse.workout_bridge
         +
    selected adaptive workout dict ──→ replaces select_workout() output

Tiers (AS_PLANNED → DELOAD_SAME_GOAL → ACTIVATION_TECHNIQUE → RECOVERY_CROSSOVER → FULL_RECOVERY)
map to decreasing goal continuity but increasing honesty about what is being preserved.
"""
from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from enum import Enum
from typing import Dict, List, Optional

from pydantic import BaseModel, Field

from pain_engine import PainInput

WORKOUTS_PATH = os.path.join(os.path.dirname(__file__), "rag", "mock_workouts.json")


def _load_workouts() -> list:
    with open(WORKOUTS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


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
# Provides the human-readable explanation of what was preserved/changed.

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

# ── Goal Family Map ────────────────────────────────────────────────────────────
# Maps muscle group combinations → canonical goal family tag.
# Used by select_goal_preserving_adaptive_workout() to find catalog matches.

_UPPER_PUSH  = {"chest", "triceps", "shoulder"}
_UPPER_PULL  = {"back", "biceps", "lats", "rear_delt"}
_LOWER       = {"quads", "hamstrings", "glutes", "calves", "hip", "adductors"}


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

class AdaptationTier(str, Enum):
    """
    5-level tier system for workout adaptation.
    Ordered from highest to lowest goal continuity.
    """
    AS_PLANNED           = "AS_PLANNED"           # No adaptation, full score
    DELOAD_SAME_GOAL     = "DELOAD_SAME_GOAL"     # Same muscle group, reduced load (score 45-60)
    ACTIVATION_TECHNIQUE = "ACTIVATION_TECHNIQUE" # Target area, pain-safe technique focus
    RECOVERY_CROSSOVER   = "RECOVERY_CROSSOVER"   # Mobility for target area, minimal stimulus
    FULL_RECOVERY        = "FULL_RECOVERY"         # Complete rest/recovery, no strength claim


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
    # ── New tier & continuity fields ──────────────────────────────────────────
    adaptation_tier: str = "AS_PLANNED"
    goal_continuity_score: int = 100  # 0–100: how well weekly goal is preserved
    continuity_explanation: str = ""  # Human-readable continuity rationale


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


def _get_goal_family(target_muscle_groups: List[str]) -> str:
    """
    Map scheduled workout's target_muscle_groups → a canonical goal family tag.
    The tag must match entries in catalog workout `goal_tags` arrays.
    """
    groups = {g.lower() for g in target_muscle_groups}
    if "full_body" in groups:
        return "full_body"
    has_push  = bool(groups & _UPPER_PUSH)
    has_pull  = bool(groups & _UPPER_PULL)
    has_lower = bool(groups & _LOWER)
    if has_push and has_pull and not has_lower:
        return "upper_body_full"
    if has_push and not has_pull and not has_lower:
        return "upper_body_push"
    if has_pull and not has_push and not has_lower:
        return "upper_body_pull"
    if has_lower and not has_push and not has_pull:
        return "lower_body"
    if (has_push or has_pull) and has_lower:
        return "full_body"
    return "full_body"


def _check_adaptation_needed(
    scheduled_score: int,
    pain_areas: List[PainInput],
    target_muscle_groups: List[str],
    available_window_minutes: Optional[int],
    scheduled_duration: int,
) -> bool:
    """
    Return True if adaptation must be triggered based on:
    - Score at or below threshold (≤ 60)
    - Severe pain (severity ≥ 7) directly in a target muscle group
    - Time window insufficient by more than 15 minutes
    """
    if scheduled_score <= 60:
        return True
    target_set = {g.lower() for g in target_muscle_groups}
    for pain in pain_areas:
        if pain.severity >= 7 and pain.area.lower() in target_set:
            return True
    if available_window_minutes is not None:
        if scheduled_duration > available_window_minutes + 15:
            return True
    return False


def _determine_adaptation_tier(
    scheduled_score: int,
    pain_areas: List[PainInput],
    target_muscle_groups: List[str],
    day_type: str,
) -> AdaptationTier:
    """
    Map current state to the appropriate adaptation tier.
    Lower score → lower tier (more conservative adaptation).

    Recovery days are capped at RECOVERY_CROSSOVER: the context engine has
    already classified the day as needing rest, so deloaded strength work is
    not appropriate regardless of the scheduled score.
    """
    target_set = {g.lower() for g in target_muscle_groups}
    severe_pain_in_target = any(
        p.severity >= 7 and p.area.lower() in target_set
        for p in pain_areas
    )

    # Not below threshold and no severe pain → no adaptation needed
    if scheduled_score > 60 and not severe_pain_in_target:
        return AdaptationTier.AS_PLANNED

    # ── Recovery day: conservative caps ──────────────────────────────────────
    if day_type == "recovery":
        if scheduled_score < 20:
            return AdaptationTier.FULL_RECOVERY
        # All recovery-day adaptations max out at RECOVERY_CROSSOVER so that
        # the catalog returns workouts with day_type="recovery" (mobility/yoga).
        return AdaptationTier.RECOVERY_CROSSOVER

    # ── Non-recovery days ─────────────────────────────────────────────────────
    # Extreme conditions → full recovery
    if scheduled_score < 15:
        return AdaptationTier.FULL_RECOVERY

    # Severe pain affecting target muscle group → activation technique
    if severe_pain_in_target:
        return AdaptationTier.ACTIVATION_TECHNIQUE

    # Score < 30: recovery crossover (significant impairment)
    if scheduled_score < 30:
        return AdaptationTier.RECOVERY_CROSSOVER

    # Score 30-44: activation technique (medium impairment)
    if scheduled_score < 45:
        return AdaptationTier.ACTIVATION_TECHNIQUE

    # Score 45-60: deload same goal (mild impairment)
    return AdaptationTier.DELOAD_SAME_GOAL


def _compute_goal_continuity(
    tier: AdaptationTier,
    goal_family_match: bool,
) -> tuple[int, str]:
    """
    Return (continuity_score 0–100, continuity_explanation).
    Score reflects how well the weekly goal is served by today's adaptation.
    """
    if tier == AdaptationTier.AS_PLANNED:
        return 100, "Training wie im Wochenplan — vollständige Zielkontinuität."

    if tier == AdaptationTier.DELOAD_SAME_GOAL:
        if goal_family_match:
            return 85, "Gleiche Muskelgruppen, reduzierte Intensität — Wochenziel wird gut verfolgt."
        return 70, "Reduziertes Training in verwandter Zielregion — Wochenziel weitgehend erhalten."

    if tier == AdaptationTier.ACTIVATION_TECHNIQUE:
        if goal_family_match:
            return 60, "Aktivierungseinheit für Zielmuskelgruppen — neuromuskulärer Stimulus erhalten."
        return 45, "Techniktag — Bewegungsqualität verbessert, direkte Zielkontinuität reduziert."

    if tier == AdaptationTier.RECOVERY_CROSSOVER:
        if goal_family_match:
            return 30, "Sanfte Mobilisation der Zielregion — minimaler Stimulus, Regeneration priorisiert."
        return 20, "Erholung priorisiert — Wochenziel heute pausiert, Körper wird für morgen gestärkt."

    # FULL_RECOVERY
    return 10, (
        "Vollständige Erholung notwendig — kein Kraftstimulus heute. "
        "Dein Körper baut Stärke während der Erholung auf."
    )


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
    # Stress ≥ 8 is severe enough to warrant goal-preserving adaptation
    # on its own (score drops to ≤ 60, triggering DELOAD_SAME_GOAL).
    if stress_level >= 8 and high:
        score -= 40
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
    # < 5.5 h is severe deprivation — penalty strong enough to trigger
    # goal-preserving deload on its own for high-intensity / long sessions.
    if sleep_hours < 5.5 and (high or duration_minutes > 45):
        score -= 40
        reasons.append(f"Schwerer Schlafmangel ({sleep_hours}h)")
    elif sleep_hours < 6 and (high or duration_minutes > 45):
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
    tier: AdaptationTier = AdaptationTier.AS_PLANNED,
) -> str:
    if not adaptation_triggered:
        return (
            f"Dein geplantes Training '{scheduled.title}' passt heute sehr gut zu deinem "
            f"aktuellen Zustand ({scheduled_score}\u202f% Match). "
            "Die KI empfiehlt, den Wochenplan wie geplant umzusetzen."
        )

    reasons_text = " · ".join(adaptation_reasons) if adaptation_reasons else "heutiger Körperzustand"

    if tier == AdaptationTier.FULL_RECOVERY:
        return (
            f"Dein Wochenplan sieht heute '{scheduled.title}' vor. "
            f"Aufgrund von {reasons_text} ist intensives Training heute nicht empfehlenswert "
            f"(Match {scheduled_score}\u202f%).\n\n"
            f"Die KI hat stattdessen aktive Erholung gewählt: {adaptive_workout_name}. "
            f"Heute kein Kraftstimulus — das ist die richtige Entscheidung für langfristigen Fortschritt.\n\n"
            "Erholung ist Training. Dein Körper baut Stärke auf, wenn er ruht. "
            "Diese Einheit schützt deinen Wochenfortschritt."
        )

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


# ── Goal-Preserving Adaptive Workout Selection ────────────────────────────────

def select_goal_preserving_adaptive_workout(
    tier: AdaptationTier,
    goal_family: str,
    pain_areas: List[PainInput],
    available_window_minutes: Optional[int],
) -> Optional[dict]:
    """
    Select a goal-preserving adaptive workout from the catalog.

    Priority order:
    1. Matching adaptation_tier AND goal_tags contain goal_family AND pain-safe AND fits window
    2. Matching adaptation_tier (any goal) AND pain-safe AND fits window
    3. Recovery catalog fallback (for FULL_RECOVERY or when nothing else fits)
    """
    workouts = _load_workouts()

    # Tiers to search (in priority order)
    tier_search_order: Dict[AdaptationTier, List[str]] = {
        AdaptationTier.DELOAD_SAME_GOAL:     ["DELOAD_SAME_GOAL", "ACTIVATION_TECHNIQUE"],
        AdaptationTier.ACTIVATION_TECHNIQUE: ["ACTIVATION_TECHNIQUE", "DELOAD_SAME_GOAL"],
        AdaptationTier.RECOVERY_CROSSOVER:   ["RECOVERY_CROSSOVER"],
        AdaptationTier.FULL_RECOVERY:        [],   # goes straight to recovery catalog
    }

    # Pain areas that should be avoided (severity ≥ 4 = at least mild)
    active_pain = {p.area.lower() for p in pain_areas if p.severity >= 4}

    def fits_window(w: dict) -> bool:
        if available_window_minutes is None:
            return True
        return w.get("total_duration_minutes", w.get("duration_min", 9999)) <= available_window_minutes

    def is_pain_safe(w: dict) -> bool:
        return not active_pain.intersection(w.get("avoid_if_pain_areas", []))

    def has_goal_tag(w: dict) -> bool:
        return goal_family in w.get("goal_tags", [])

    for target_tier_str in tier_search_order.get(tier, []):
        adapt_pool = [w for w in workouts if w.get("adaptation_tier") == target_tier_str]

        # Pass 1: tier + goal + pain-safe + time
        for w in adapt_pool:
            if has_goal_tag(w) and is_pain_safe(w) and fits_window(w):
                return w

        # Pass 2: tier + pain-safe + time (any goal)
        for w in adapt_pool:
            if is_pain_safe(w) and fits_window(w):
                return w

    # Fallback: standard recovery catalog entries
    recovery_pool = [
        w for w in workouts
        if w.get("day_type") == "recovery" and is_pain_safe(w) and fits_window(w)
    ]
    if recovery_pool:
        return recovery_pool[0]

    return None


# ── Public API ────────────────────────────────────────────────────────────────

def get_scheduled_workout_for_day(day_name: str) -> Optional[ScheduledWorkout]:
    """
    Return the mock weekly plan entry for a given day name (lowercase English).
    Returns None on Sunday if no workout is scheduled, etc.
    """
    plan = _build_mock_weekly_plan()
    return plan.get(day_name.lower())


def compute_bridge_and_select(
    scheduled_workout: Optional[ScheduledWorkout],
    day_type: str,
    recovery_score: int,
    stress_level: int,
    sleep_hours: float,
    pain_areas: List[PainInput],
    available_window_minutes: Optional[int],
) -> tuple[Optional[AdaptiveWorkoutBridgeResult], Optional[dict]]:
    """
    Compute the adaptive bridge AND select the actual workout to use.

    Must be called BEFORE select_workout() in daily_decision_engine so the
    bridge decision drives which workout is shown to the user.

    Returns:
        (bridge_result, adaptive_workout_dict)
        - If no weekly plan:              (None, None)
        - If adaptation not needed:       (bridge_with_AS_PLANNED, None)
        - If adaptation triggered:        (bridge_result, adaptive_workout_dict)

    Caller: use adaptive_workout_dict when not None, else call select_workout() normally.
    """
    if scheduled_workout is None:
        return None, None

    # Score the scheduled workout vs current state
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

    adaptation_needed = _check_adaptation_needed(
        scheduled_score=scheduled_score,
        pain_areas=pain_areas,
        target_muscle_groups=scheduled_workout.target_muscle_groups,
        available_window_minutes=available_window_minutes,
        scheduled_duration=scheduled_workout.duration_minutes,
    )

    tier = _determine_adaptation_tier(
        scheduled_score=scheduled_score,
        pain_areas=pain_areas,
        target_muscle_groups=scheduled_workout.target_muscle_groups,
        day_type=day_type,
    )

    # ── No adaptation needed ──────────────────────────────────────────────────
    if not adaptation_needed or tier == AdaptationTier.AS_PLANNED:
        continuity_score, continuity_explanation = _compute_goal_continuity(AdaptationTier.AS_PLANNED, True)
        explanation = _generate_bridge_explanation(
            scheduled=scheduled_workout,
            adaptive_workout_name=scheduled_workout.title,
            scheduled_score=scheduled_score,
            adaptive_score=scheduled_score,
            adaptation_reasons=[],
            preserved_goal=scheduled_workout.weekly_goal,
            modified_method="Wie geplant",
            adaptation_triggered=False,
            tier=AdaptationTier.AS_PLANNED,
        )
        bridge = AdaptiveWorkoutBridgeResult(
            scheduled_workout=scheduled_workout,
            daily_workout_type=scheduled_workout.workout_type,
            daily_workout_name=scheduled_workout.title,
            daily_workout_intensity=scheduled_workout.intensity,
            daily_workout_duration=scheduled_workout.duration_minutes,
            scheduled_match_score=scheduled_score,
            adaptive_match_score=scheduled_score,
            adaptation_delta=0,
            adaptation_triggered=False,
            adaptation_reasons=[],
            preserved_goal=scheduled_workout.weekly_goal,
            modified_method="Wie geplant",
            bridge_explanation=explanation,
            weekly_slot_status=WeeklySlotStatus.SCHEDULED,
            computed_at=datetime.now(timezone.utc).isoformat(),
            adaptation_tier=AdaptationTier.AS_PLANNED.value,
            goal_continuity_score=continuity_score,
            continuity_explanation=continuity_explanation,
        )
        return bridge, None  # caller should use select_workout() normally

    # ── Adaptation triggered ──────────────────────────────────────────────────
    goal_family = _get_goal_family(scheduled_workout.target_muscle_groups)
    adaptive_workout = select_goal_preserving_adaptive_workout(
        tier=tier,
        goal_family=goal_family,
        pain_areas=pain_areas,
        available_window_minutes=available_window_minutes,
    )

    if adaptive_workout is None:
        # Could not find any suitable workout — signal caller to use default selection
        return None, None

    # Score the adaptive workout
    adaptive_score, _ = calculate_match_score(
        workout_type=adaptive_workout.get("workout_type", "mobility"),
        intensity=adaptive_workout.get("intensity", "low"),
        duration_minutes=adaptive_workout.get("total_duration_minutes", adaptive_workout.get("duration_min", 20)),
        recovery_score=recovery_score,
        stress_level=stress_level,
        sleep_hours=sleep_hours,
        pain_areas=pain_areas,
        available_window_minutes=available_window_minutes,
        day_type=day_type,
    )

    goal_family_match = goal_family in adaptive_workout.get("goal_tags", [])
    continuity_score, continuity_explanation = _compute_goal_continuity(tier, goal_family_match)

    # Build preserved_goal and modified_method — truthful per tier
    if tier == AdaptationTier.FULL_RECOVERY:
        preserved_goal = "Vollständige Erholung und Regeneration"
        modified_method = "Aktive Erholung — kein Kraftstimulus"
    else:
        goal_info = ADAPTIVE_GOAL_MAP.get(scheduled_workout.workout_type)
        if goal_info:
            preserved_goal, modified_method = goal_info
        else:
            preserved_goal = scheduled_workout.weekly_goal
            modified_method = "Angepasste Trainingsmethode für heutigen Zustand"

    bridge_explanation = _generate_bridge_explanation(
        scheduled=scheduled_workout,
        adaptive_workout_name=adaptive_workout.get("name", "Adaptive Workout"),
        scheduled_score=scheduled_score,
        adaptive_score=adaptive_score,
        adaptation_reasons=adaptation_reasons,
        preserved_goal=preserved_goal,
        modified_method=modified_method,
        adaptation_triggered=True,
        tier=tier,
    )

    bridge = AdaptiveWorkoutBridgeResult(
        scheduled_workout=scheduled_workout,
        daily_workout_type=adaptive_workout.get("workout_type", "mobility"),
        daily_workout_name=adaptive_workout.get("name", "Adaptive Workout"),
        daily_workout_intensity=adaptive_workout.get("intensity", "low"),
        daily_workout_duration=adaptive_workout.get(
            "total_duration_minutes", adaptive_workout.get("duration_min", 20)
        ),
        scheduled_match_score=scheduled_score,
        adaptive_match_score=adaptive_score,
        adaptation_delta=adaptive_score - scheduled_score,
        adaptation_triggered=True,
        adaptation_reasons=adaptation_reasons,
        preserved_goal=preserved_goal,
        modified_method=modified_method,
        bridge_explanation=bridge_explanation,
        weekly_slot_status=WeeklySlotStatus.ADAPTED_AND_COMPLETED,
        computed_at=datetime.now(timezone.utc).isoformat(),
        adaptation_tier=tier.value,
        goal_continuity_score=continuity_score,
        continuity_explanation=continuity_explanation,
    )

    return bridge, adaptive_workout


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
    Legacy bridge computation (kept for backward compatibility with existing tests).

    Compares the scheduled weekly workout against an already-selected daily workout.
    For new code, prefer compute_bridge_and_select() which couples selection with bridging.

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

    adaptation_triggered = scheduled_score <= 60

    # Determine tier for explanation + new fields
    tier = _determine_adaptation_tier(
        scheduled_score=scheduled_score,
        pain_areas=pain_areas,
        target_muscle_groups=scheduled_workout.target_muscle_groups,
        day_type=day_type,
    )

    # Lookup preserved goal and modified method
    if tier == AdaptationTier.FULL_RECOVERY and adaptation_triggered:
        preserved_goal = "Vollständige Erholung und Regeneration"
        modified_method = "Aktive Erholung — kein Kraftstimulus"
    elif adaptation_triggered:
        goal_info = ADAPTIVE_GOAL_MAP.get(scheduled_workout.workout_type)
        if goal_info:
            preserved_goal, modified_method = goal_info
        else:
            preserved_goal = scheduled_workout.weekly_goal
            modified_method = "Angepasste Trainingsmethode für heutigen Zustand"
    else:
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
        tier=tier,
    )

    slot_status = (
        WeeklySlotStatus.ADAPTED_AND_COMPLETED
        if adaptation_triggered
        else WeeklySlotStatus.SCHEDULED
    )

    # Continuity for backward-compat result
    continuity_score, continuity_explanation = _compute_goal_continuity(tier, True)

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
        adaptation_tier=tier.value,
        goal_continuity_score=continuity_score,
        continuity_explanation=continuity_explanation,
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
