import React, { useState, useEffect } from 'react';
import DOMPurify from 'dompurify';
import './index.css';
import { useLanguage, resolveInitialLanguage, persistLanguage, languagePayload } from './i18n/index.jsx';

const API = 'http://127.0.0.1:8000';

// Static code maps — day type codes drive CSS; labels come from t()
const DAY_COLORS = { recovery: 'recovery', performance: 'performance', normal: 'normal' };

const GENDER_TO_GESCHLECHT = { male: 'Mann', female: 'Frau', other: 'Divers' };

const SCHEDULE_ICON = {
  meal:     '🌅',
  delivery: '🚚',
  workout:  '🏋️',
  recovery: '💤',
};

// Calendar preset events are locale-neutral (times/ids); labels come from t()
const CALENDAR_PRESET_EVENTS = {
  entspannt:     [{ title: 'Check-in',          start_time: '09:00', end_time: '09:30' }],
  meetings:      [
    { title: 'Standup',         start_time: '09:00', end_time: '09:30' },
    { title: 'Sprint Planning', start_time: '10:00', end_time: '11:30' },
    { title: 'Business Lunch',  start_time: '12:00', end_time: '13:30' },
    { title: 'Client Call',     start_time: '14:00', end_time: '15:30' },
    { title: 'Retrospective',   start_time: '16:00', end_time: '17:00' },
  ],
  vollerKalender:[
    { title: 'Strategy Workshop', start_time: '08:00', end_time: '12:00' },
    { title: 'Lunch',             start_time: '12:00', end_time: '13:00' },
    { title: 'Presentation',      start_time: '13:00', end_time: '17:00' },
    { title: 'Debrief',           start_time: '17:00', end_time: '18:30' },
  ],
  reisetag:      [
    { title: 'Travel / Flight', start_time: '06:00', end_time: '12:00' },
    { title: 'Client Meeting',  start_time: '14:00', end_time: '18:00' },
  ],
};

// ── Helper ────────────────────────────────────────────────────────

/**
 * Detect timed exercises (planks, holds, etc.) from reps_or_duration strings.
 * Returns duration in seconds, or null for rep-based exercises.
 */
function parseTimerSecs(repsOrDuration) {
  if (!repsOrDuration) return null;
  const s = repsOrDuration.toLowerCase();
  const secMatch = s.match(/(\d+)\s*sec/);
  if (secMatch) return parseInt(secMatch[1], 10);
  const minMatch = s.match(/(\d+)\s*min/);
  if (minMatch) return parseInt(minMatch[1], 10) * 60;
  return null;
}

function fmtTime(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// Motivational messages now come from translation dictionaries via t('motivational_messages')

function scoreColor(score) {
  if (score >= 70) return 'score-high';
  if (score >= 40) return 'score-mid';
  return 'score-low';
}

function calcDayLoad(events) {
  if (events.length === 0) return 'low';
  const totalMins = events.reduce((sum, ev) => {
    const [sh, sm] = ev.start_time.split(':').map(Number);
    const [eh, em] = ev.end_time.split(':').map(Number);
    return sum + Math.max(0, eh * 60 + em - (sh * 60 + sm));
  }, 0);
  if (totalMins >= 360) return 'high';
  if (totalMins >= 120) return 'medium';
  return 'low';
}

function calcAIAdjustments(events, t) {
  if (events.length === 0) return null;
  const load = calcDayLoad(events);
  const hasTravel = events.some(ev =>
    ev.title.toLowerCase().includes('travel') ||
    ev.title.toLowerCase().includes('flight') ||
    ev.title.toLowerCase().includes('reis') ||
    ev.title.toLowerCase().includes('flug')
  );
  const lunchBlocked = events.some(ev => {
    const [sh] = ev.start_time.split(':').map(Number);
    const [eh] = ev.end_time.split(':').map(Number);
    return sh <= 12 && eh >= 13;
  });
  if (hasTravel) return {
    scenario: t('cal_scenarios.travel.scenario'),
    adjustments: t('cal_scenarios.travel.adjustments'),
    workoutAfter: '20 min', lunchAfter: '13:00',
  };
  if (load === 'high') return {
    scenario: t('cal_scenarios.high.scenario'),
    adjustments: [
      t('cal_scenarios.high.adjustment_workout'),
      lunchBlocked ? t('cal_scenarios.high.adjustments_lunch_blocked') : t('cal_scenarios.high.adjustments_lunch_free'),
      t('cal_scenarios.high.adjustment_focus'),
    ],
    workoutAfter: '20 min', lunchAfter: lunchBlocked ? '11:30' : '12:30',
  };
  if (load === 'medium') return {
    scenario: t('cal_scenarios.medium.scenario'),
    adjustments: [
      t('cal_scenarios.medium.adjustment_workout'),
      lunchBlocked ? t('cal_scenarios.medium.adjustments_lunch_blocked') : t('cal_scenarios.medium.adjustments_lunch_free'),
      t('cal_scenarios.medium.adjustment_focus'),
    ],
    workoutAfter: '30 min', lunchAfter: lunchBlocked ? '11:30' : '12:00',
  };
  return {
    scenario: t('cal_scenarios.low.scenario'),
    adjustments: t('cal_scenarios.low.adjustments'),
    workoutAfter: '55 min', lunchAfter: '12:30',
  };
}


// ── Occupational Health Constants ─────────────────────────────────

const PROFESSION_OPTIONS = [
  { id: 'chef',                 label: 'Chef' },
  { id: 'construction_worker',  label: 'Construction Worker' },
  { id: 'driver',               label: 'Driver' },
  { id: 'freelancer',           label: 'Freelancer' },
  { id: 'manager',              label: 'Manager' },
  { id: 'nurse',                label: 'Nurse' },
  { id: 'office_worker',        label: 'Office Worker' },
  { id: 'physiotherapist',      label: 'Physiotherapist' },
  { id: 'sales_representative', label: 'Sales Representative' },
  { id: 'software_engineer',    label: 'Software Engineer' },
  { id: 'student',              label: 'Student' },
  { id: 'teacher',              label: 'Teacher' },
];

const PAIN_AREA_OPTIONS = [
  { id: 'neck',       label: 'Neck' },
  { id: 'shoulder',   label: 'Shoulder' },
  { id: 'upper_back', label: 'Upper Back' },
  { id: 'lower_back', label: 'Lower Back' },
  { id: 'wrist',      label: 'Wrist' },
  { id: 'hip',        label: 'Hip' },
  { id: 'knee',       label: 'Knee' },
  { id: 'ankle',      label: 'Ankle' },
];

// Urgency labels now come from t('urgency.*') — only CSS classes kept static
const URGENCY_CLS = {
  high:       'urgency-high',
  medium:     'urgency-medium',
  supporting: 'urgency-supporting',
};

// ── PainAreaSelector ──────────────────────────────────────────────

function PainAreaSelector({ selectedAreas, onChange }) {
  const { t } = useLanguage();
  const isSelected = (id) => selectedAreas.some(a => a.area === id);
  const getSeverity = (id) => selectedAreas.find(a => a.area === id)?.severity || 5;

  const toggle = (id) => {
    if (isSelected(id)) {
      onChange(selectedAreas.filter(a => a.area !== id));
    } else {
      onChange([...selectedAreas, { area: id, severity: 5 }]);
    }
  };

  const setSeverity = (id, severity) => {
    onChange(selectedAreas.map(a => a.area === id ? { ...a, severity: parseInt(severity) } : a));
  };

  function severityLabel(v) {
    if (v <= 3) return t('pain.mild');
    if (v <= 6) return t('pain.moderate');
    return t('pain.severe');
  }

  return (
    <div className="pain-selector">
      <div className="pain-chips">
        {PAIN_AREA_OPTIONS.map(opt => (
          <button
            key={opt.id}
            type="button"
            className={`pain-chip ${isSelected(opt.id) ? 'pain-chip-active' : ''}`}
            onClick={() => toggle(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {selectedAreas.length > 0 && (
        <div className="pain-severity-list">
          {selectedAreas.map(a => {
            const opt = PAIN_AREA_OPTIONS.find(o => o.id === a.area);
            return (
              <div key={a.area} className="pain-severity-row">
                <span className="pain-severity-label">{opt?.label}</span>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={a.severity}
                  onChange={e => setSeverity(a.area, e.target.value)}
                  className="pain-severity-slider"
                />
                <span className={`pain-severity-value sev-${a.severity >= 7 ? 'high' : a.severity >= 4 ? 'mid' : 'low'}`}>
                  {a.severity}/10 · {severityLabel(a.severity)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── PersonalLearningPanel ─────────────────────────────────────────

// Confidence colors/icons are static; labels come from t('learning.confidence_*')
const CONFIDENCE_STYLE = {
  high:   { color: '#10b981', bg: '#ecfdf5', icon: '●●●' },
  medium: { color: '#f59e0b', bg: '#fffbeb', icon: '●●○' },
  low:    { color: '#94a3b8', bg: '#f8fafc', icon: '●○○' },
};

const PATTERN_ICONS = {
  duration:               '⏱',
  time_of_day:            '🕐',
  stress_response:        '⚡',
  travel_response:        '✈️',
  meal_adherence:         '🍽',
  sleep_response:         '💤',
  recovery_effectiveness: '🔄',
};

function PersonalLearningPanel({ learningData }) {
  const [expanded, setExpanded] = React.useState(null);
  const { t } = useLanguage();

  if (!learningData) return null;

  const { confidence_level, total_days_analyzed, learned_patterns, has_sufficient_data } = learningData;
  const conf = CONFIDENCE_STYLE[confidence_level] || CONFIDENCE_STYLE.low;
  const confLabel = t(`learning.confidence_${confidence_level}`) || t('learning.confidence_low');

  if (!has_sufficient_data) {
    return (
      <div className="plp-card plp-empty">
        <div className="plp-header">
          <span className="plp-brain-icon">🧠</span>
          <div>
            <div className="plp-title">{t('learning.title')}</div>
            <div className="plp-subtitle">{t('learning.sub')}</div>
          </div>
          <div className="plp-conf-badge" style={{ background: conf.bg, color: conf.color }}>
            {conf.icon} {confLabel}
          </div>
        </div>
        <div className="plp-empty-state">
          {t('learning.empty', { days: Math.max(0, 7 - total_days_analyzed) })}
        </div>
      </div>
    );
  }

  return (
    <div className="plp-card">
      <div className="plp-header">
        <span className="plp-brain-icon">🧠</span>
        <div>
          <div className="plp-title">{t('learning.title')}</div>
          <div className="plp-subtitle">{total_days_analyzed} {t('progress.trends_sub').split(' ')[0]}</div>
        </div>
        <div className="plp-conf-badge" style={{ background: conf.bg, color: conf.color }}>
          {conf.icon} {confLabel}
        </div>
      </div>

      {learned_patterns.length === 0 ? (
        <div className="plp-empty-state">{t('learning.no_variance')}</div>
      ) : (
        <div className="plp-patterns">
          {learned_patterns.map((p, i) => (
            <div
              key={i}
              className={`plp-pattern ${expanded === i ? 'plp-pattern-open' : ''}`}
              onClick={() => setExpanded(expanded === i ? null : i)}
            >
              <div className="plp-pattern-header">
                <span className="plp-pattern-icon">{PATTERN_ICONS[p.pattern_type] || '📊'}</span>
                <span className="plp-pattern-insight">{p.insight}</span>
                <div className="plp-pattern-right">
                  <div className="plp-conf-bar">
                    <div
                      className="plp-conf-fill"
                      style={{ width: `${p.confidence_score * 100}%`, background: conf.color }}
                    />
                  </div>
                  <span className="plp-chevron">{expanded === i ? '▲' : '▼'}</span>
                </div>
              </div>
              {expanded === i && (
                <div className="plp-pattern-body">
                  <div className="plp-evidence">
                    <span className="plp-evidence-label">{t('learning.evidence')}</span>
                    <span>{p.evidence}</span>
                  </div>
                  <div className="plp-action">
                    <span className="plp-action-label">{t('learning.action')}</span>
                    <span>{p.recommended_action}</span>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── PreferenceInsightsPanel ───────────────────────────────────────

function PreferenceInsightsPanel({ preferenceData }) {
  const { t } = useLanguage();
  if (!preferenceData) return null;

  const {
    confidence_level,
    total_decisions_analyzed,
    preferred_workout_types = [],
    disliked_workout_types  = [],
    preferred_workout_time,
    preferred_duration_bucket,
    preferred_delivery_location,
    preferred_meal_categories = [],
    preferred_coaching_style,
    preference_insights = [],
    recommendation_boosts = [],
  } = preferenceData;

  const conf = CONFIDENCE_STYLE[confidence_level] || CONFIDENCE_STYLE.low;
  const confLabel = t(`learning.confidence_${confidence_level}`) || t('learning.confidence_low');
  const hasData = total_decisions_analyzed >= 7;

  if (!hasData) {
    return (
      <div className="pip-card pip-empty">
        <div className="pip-header">
          <span className="pip-icon">❤️</span>
          <div>
            <div className="pip-title">{t('preferences.title')}</div>
            <div className="pip-subtitle">{t('preferences.sub')}</div>
          </div>
          <div className="plp-conf-badge" style={{ background: conf.bg, color: conf.color }}>
            {conf.icon} {confLabel}
          </div>
        </div>
        <div className="plp-empty-state">
          {t('preferences.empty', { days: Math.max(0, 7 - total_decisions_analyzed) })}
        </div>
      </div>
    );
  }

  return (
    <div className="pip-card">
      <div className="pip-header">
        <span className="pip-icon">❤️</span>
        <div>
          <div className="pip-title">{t('preferences.title')}</div>
          <div className="pip-subtitle">{total_decisions_analyzed} decisions analyzed</div>
        </div>
        <div className="plp-conf-badge" style={{ background: conf.bg, color: conf.color }}>
          {conf.icon} {confLabel}
        </div>
      </div>

      <div className="pip-sections">
        {(preferred_workout_types.length > 0 || disliked_workout_types.length > 0) && (
          <div className="pip-section">
            <div className="pip-section-label">{t('preferences.workout_prefs')}</div>
            <div className="pip-tags-row">
              {preferred_workout_types.map(type => (
                <span key={type} className="pip-tag pip-tag-liked">{type.replace(/_/g,' ')}</span>
              ))}
              {disliked_workout_types.map(type => (
                <span key={type} className="pip-tag pip-tag-disliked">{type.replace(/_/g,' ')}</span>
              ))}
            </div>
          </div>
        )}

        {(preferred_workout_time || preferred_duration_bucket) && (
          <div className="pip-section">
            <div className="pip-section-label">{t('preferences.schedule_prefs')}</div>
            <div className="pip-chips-row">
              {preferred_workout_time && (
                <span className="pip-chip">🕐 {preferred_workout_time}</span>
              )}
              {preferred_duration_bucket && (
                <span className="pip-chip">⏱ {preferred_duration_bucket}</span>
              )}
            </div>
          </div>
        )}

        {(preferred_delivery_location || preferred_meal_categories.length > 0) && (
          <div className="pip-section">
            <div className="pip-section-label">{t('preferences.meal_prefs')}</div>
            <div className="pip-chips-row">
              {preferred_delivery_location && (
                <span className="pip-chip">📦 {preferred_delivery_location} {t('preferences.delivery')}</span>
              )}
              {preferred_meal_categories.slice(0, 3).map(c => (
                <span key={c} className="pip-chip">🍽 {c}</span>
              ))}
            </div>
          </div>
        )}

        {preferred_coaching_style && (
          <div className="pip-section">
            <div className="pip-section-label">{t('preferences.coaching_prefs')}</div>
            <div className="pip-chips-row">
              <span className="pip-chip">💬 {preferred_coaching_style} {t('preferences.coaching')}</span>
            </div>
          </div>
        )}

        {preference_insights.length > 0 && (
          <div className="pip-section">
            <div className="pip-section-label">{t('preferences.key_insights')}</div>
            <ul className="pip-insights-list">
              {preference_insights.slice(0, 4).map((ins, i) => (
                <li key={i} className="pip-insight-item">{ins}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

// ── CollapsibleSection ────────────────────────────────────────────

function CollapsibleSection({ title, icon, eyebrow, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`cs-section ${open ? 'cs-open' : ''}`}>
      <button className="cs-toggle" onClick={() => setOpen(o => !o)}>
        <div className="cs-toggle-left">
          {eyebrow && <span className="cs-eyebrow">{eyebrow}</span>}
          <div className="cs-toggle-title-row">
            <span className="cs-icon">{icon}</span>
            <span className="cs-title">{title}</span>
          </div>
        </div>
        <span className="cs-chevron">{open ? '▲' : '▼'}</span>
      </button>
      {open && <div className="cs-body">{children}</div>}
    </div>
  );
}

// ── TodayMissionHero ──────────────────────────────────────────────

function TodayMissionHero({ dr, profile, adherenceData }) {
  const { t } = useLanguage();

  const missionTitle =
    dr.why_this_matters?.todays_priority ||
    (dr.day_type === 'recovery'    ? t('mission.default_recovery')
   : dr.day_type === 'performance' ? t('mission.default_performance')
   :                                 t('mission.default_normal'));

  const explanation = dr.coaching_message || dr.explanation ||
    t('mission.eyebrow');

  const impactChips = (dr.health_priorities || []).slice(0, 3).map(p => p.human_label);
  if (impactChips.length === 0) {
    const defaults = t('mission.defaults');
    impactChips.push(...(defaults[dr.day_type] || defaults.normal));
  }

  const streak = adherenceData?.streaks?.current_streak ?? 0;
  const cyclePhase = dr.cycle_phase?.phase;

  return (
    <div className={`tmh-hero tmh-${dr.day_type}`}>
      <div className="tmh-eyebrow">{t('mission.eyebrow')}</div>
      <div className="tmh-title">{missionTitle}</div>
      <div className="tmh-explanation">{explanation}</div>

      <div className="tmh-meta-row">
        <div className="tmh-meta-chip">
          <span>{t(`day_labels.${dr.day_type}`)} {t('mission.day_chip')}</span>
        </div>
        <div className="tmh-meta-chip">
          <span>⚡ {t('mission.recovery_chip')} {dr.recovery_score}</span>
        </div>
        <div className="tmh-meta-chip">
          <span>🎯 {profile.ziel}</span>
        </div>
        {streak > 0 && (
          <div className="tmh-meta-chip tmh-streak-chip">
            <span>🔥 {streak} {t('mission.streak_chip')}</span>
          </div>
        )}
        {cyclePhase && cyclePhase !== 'unknown' && (
          <span className={`cycle-phase-badge ${cyclePhase} tmh-cycle-badge`}>
            {t(`cycle_phase_labels.${cyclePhase}`)}
          </span>
        )}
      </div>

      {(dr.personalization_note || dr.preference_note) && (
        <div className="tmh-ai-notes">
          {dr.personalization_note && (
            <div className="tmh-ai-note tmh-note-learn">
              <span>🧠</span><span>{dr.personalization_note}</span>
            </div>
          )}
          {dr.preference_note && (
            <div className="tmh-ai-note tmh-note-pref">
              <span>❤️</span><span>{dr.preference_note}</span>
            </div>
          )}
        </div>
      )}

      <div className="tmh-impact-section">
        <div className="tmh-impact-label">{t('mission.impact_label')}</div>
        <div className="tmh-impact-chips">
          {impactChips.map((chip, i) => (
            <span key={i} className="tmh-impact-chip">✓ {chip}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── GoalProgressKPI ───────────────────────────────────────────────

function GoalProgressKPI({ adherenceData }) {
  const { t } = useLanguage();
  const a = adherenceData?.adherence;
  const s = adherenceData?.streaks;
  const days    = a?.total_days_tracked ?? 0;
  const overall = a?.overall_adherence  ?? 0;
  const streak  = s?.current_streak     ?? 0;

  if (days === 0) {
    return (
      <div className="gp-kpi gp-start">
        <span className="gp-kpi-icon">🎯</span>
        <div className="gp-kpi-text">
          <div className="gp-kpi-value">{t('goal_kpi.day_one')}</div>
          <div className="gp-kpi-label">{t('goal_kpi.day_one_label')}</div>
        </div>
      </div>
    );
  }

  const isGood = overall >= 80;
  const isWarn = overall >= 60 && overall < 80;
  const status    = isGood ? t('goal_kpi.on_track') : isWarn ? t('goal_kpi.slightly_behind') : t('goal_kpi.needs_focus');
  const statusCls = isGood ? 'gp-good'  : isWarn ? 'gp-warn' : 'gp-risk';
  const badge     = isGood ? '✓'        : isWarn ? '⚠'       : '↓';

  return (
    <div className={`gp-kpi ${statusCls}`}>
      <span className="gp-kpi-icon">🎯</span>
      <div className="gp-kpi-text">
        <div className="gp-kpi-value">
          {Math.round(overall)}%
          <span className="gp-kpi-status"> {status}</span>
        </div>
        <div className="gp-kpi-label">Goal Progress · {days} {t('goal_kpi.days')} · {streak > 0 ? `🔥 ${streak} streak` : t('goal_kpi.no_streak')}</div>
      </div>
      <span className="gp-kpi-badge">{badge}</span>
    </div>
  );
}

// ── AutopilotScore ────────────────────────────────────────────────

function AutopilotScore({ adherenceData }) {
  const { t } = useLanguage();
  const a = adherenceData?.adherence;
  const s = adherenceData?.streaks;

  if (!a || a.total_days_tracked === 0) {
    return (
      <div className="aps-card">
        <div className="aps-header">
          <div>
            <div className="aps-title">{t('autopilot.title')}</div>
            <div className="aps-interpretation">{t('autopilot.empty')}</div>
          </div>
          <div className="aps-score-circle aps-empty"><span className="aps-num">—</span></div>
        </div>
      </div>
    );
  }

  const streak      = s?.current_streak ?? 0;
  const streakBonus = Math.min(10, streak);
  const base        = Math.round(
    a.workout_adherence * 0.4 +
    a.meal_adherence    * 0.3 +
    a.sleep_adherence   * 0.3
  );
  const score = Math.min(100, base + streakBonus);
  const cls   = score >= 75 ? 'aps-high' : score >= 50 ? 'aps-mid' : 'aps-low';
  const interpretation =
    score >= 80 ? t('autopilot.great') :
    score >= 60 ? t('autopilot.good')  :
    score >= 40 ? t('autopilot.building') :
                  t('autopilot.starting');

  return (
    <div className="aps-card">
      <div className="aps-header">
        <div>
          <div className="aps-title">{t('autopilot.title')}</div>
          <div className="aps-interpretation">{interpretation}</div>
        </div>
        <div className={`aps-score-circle ${cls}`}>
          <span className="aps-num">{score}</span>
          <span className="aps-denom">/100</span>
        </div>
      </div>
      <div className="aps-bar-wrap">
        <div className="aps-bar-fill" style={{ width: `${score}%` }} />
      </div>
      <div className="aps-breakdown">
        {[
          { key: 'workout', val: a.workout_adherence },
          { key: 'meals',   val: a.meal_adherence    },
          { key: 'sleep',   val: a.sleep_adherence   },
        ].map(item => (
          <div key={item.key} className="aps-bd-item">
            <span className="aps-bd-label">{t(`autopilot.${item.key}`)}</span>
            <div className="aps-bd-bar">
              <div className="aps-bd-fill" style={{ width: `${item.val}%` }} />
            </div>
            <span className="aps-bd-val">{Math.round(item.val)}%</span>
          </div>
        ))}
        {streak > 0 && <div className="aps-streak-bonus">🔥 +{streakBonus} {t('autopilot.streak_bonus')}</div>}
      </div>
    </div>
  );
}

// ── AIHealthSummaryCard ───────────────────────────────────────────

function AIHealthSummaryCard({ message, profession, occProfile, priorities, painAreas }) {
  const [expanded, setExpanded] = useState(false);
  const { t } = useLanguage();
  if (!message && !occProfile) return null;

  const risks         = occProfile?.health_risks?.slice(0, 3) || [];
  const topPriorities = (priorities || []).slice(0, 3).map(p => p.human_label);

  return (
    <div className="ahs-card">
      <div className="ahs-header">
        <span className="ahs-icon">⚕</span>
        <div>
          <div className="ahs-title">{t('health_summary.title')}</div>
          {profession && <div className="ahs-profession">{profession}</div>}
        </div>
      </div>

      <div className="ahs-body">
        {risks.length > 0 && (
          <div className="ahs-col">
            <div className="ahs-col-label">{t('health_summary.risks')}</div>
            {risks.map((r, i) => (
              <div key={i} className="ahs-risk-item">
                <span className="ahs-risk-dot" />
                <span>{r}</span>
              </div>
            ))}
          </div>
        )}
        {topPriorities.length > 0 && (
          <div className="ahs-col">
            <div className="ahs-col-label">{t('health_summary.focus')}</div>
            {topPriorities.map((p, i) => (
              <div key={i} className="ahs-priority-item">
                <span className="ahs-check">✓</span>
                <span>{p}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <button className="ahs-expand-btn" onClick={() => setExpanded(e => !e)}>
        {expanded ? t('health_summary.hide') : t('health_summary.read_more')}
      </button>

      {expanded && (
        <div className="ahs-full-analysis">
          {message && <p className="ahs-full-text">{message}</p>}
          {occProfile?.work_demands?.length > 0 && (
            <div className="ahs-work-demands">
              {occProfile.work_demands.slice(0, 4).map((d, i) => (
                <span key={i} className="orc-demand-chip">{d}</span>
              ))}
            </div>
          )}
          {painAreas?.length > 0 && (
            <div className="orc-pain-chips" style={{ marginTop: '0.5rem' }}>
              {painAreas.map((p, i) => (
                <span key={i} className={`orc-pain-chip sev-chip-${p.severity >= 7 ? 'high' : p.severity >= 4 ? 'mid' : 'low'}`}>
                  {p.area.replace('_', ' ')} · {p.severity}/10
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── HealthPriorityVisual ──────────────────────────────────────────

function HealthPriorityVisual({ priorities }) {
  const { t } = useLanguage();
  if (!priorities || priorities.length === 0) return null;
  const top     = priorities.slice(0, 4);
  const maxRank = top.length;

  return (
    <div className="hpv-card">
      <div className="hpv-header">
        <span>🎯</span>
        <div className="hpv-title">{t('health_priority.title')}</div>
      </div>
      <div className="hpv-list">
        {top.map((p, i) => {
          const barWidth = Math.round(((maxRank - i) / maxRank) * 100);
          const cls = URGENCY_CLS[p.urgency] || URGENCY_CLS.supporting;
          return (
            <div key={i} className={`hpv-item ${cls}`}>
              <div className="hpv-item-header">
                <span className="hpv-rank">{t('health_priority.priority', { rank: p.rank })}</span>
                <span className={`hpv-urgency-badge ${cls}`}>{t(`urgency.${p.urgency}`)}</span>
              </div>
              <div className="hpv-label">{p.human_label}</div>
              <div className="hpv-bar-wrap">
                <div className="hpv-bar-fill" style={{ width: `${barWidth}%` }} />
              </div>
              {p.reason && <div className="hpv-reason">{p.reason}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── CausalChainCard ───────────────────────────────────────────────

function CausalChainCard({ data, profession, dr }) {
  const [showBenefits, setShowBenefits] = useState(false);
  const { t } = useLanguage();
  if (!data) return null;

  const chain = [
    profession || 'Professional',
    ...(data.risks_detected?.slice(0, 2) || []),
    data.todays_priority || `${t(`day_labels.${dr?.day_type}`) || 'Optimal'} workout selected`,
  ];

  return (
    <div className="causal-card">
      <div className="causal-header">
        <span className="causal-icon">🔗</span>
        <div>
          <div className="causal-title">{t('causal.title')}</div>
          <div className="causal-sub">{t('causal.sub')}</div>
        </div>
      </div>

      <div className="causal-chain">
        {chain.map((step, i) => (
          <React.Fragment key={i}>
            <div className={`causal-step ${i === 0 ? 'causal-step-root' : ''} ${i === chain.length - 1 ? 'causal-step-final' : ''}`}>
              {step}
            </div>
            {i < chain.length - 1 && <div className="causal-arrow">↓</div>}
          </React.Fragment>
        ))}
      </div>

      <button className="causal-benefits-btn" onClick={() => setShowBenefits(b => !b)}>
        {t('causal.benefits_btn')} {showBenefits ? '▲' : '▼'}
      </button>

      {showBenefits && (
        <div className="causal-benefits">
          {[
            { key: 'today',    period: t('causal.today'),     items: (data.physiological_adaptations || []).slice(0, 2) },
            { key: '30d',      period: t('causal.days_30'),   items: (data.work_performance_benefits?.benefits || []).slice(0, 2) },
            { key: '12m',      period: t('causal.months_12'), items: (data.long_term_benefits || []).slice(0, 2) },
          ].map(({ key, period, items }) => (
            items.length > 0 && (
              <div key={key} className="causal-benefit-col">
                <div className="causal-benefit-period">{period}</div>
                {items.map((item, i) => (
                  <div key={i} className="causal-benefit-item">✓ {item}</div>
                ))}
              </div>
            )
          ))}
        </div>
      )}

      {data.what_if_ignored?.educational_note && (
        <details className="causal-full-details">
          <summary>{t('causal.ignored')}</summary>
          <p className="causal-ignored-note">{data.what_if_ignored.educational_note}</p>
        </details>
      )}
    </div>
  );
}

// ── AIPersonalizationJourney ──────────────────────────────────────

function AIPersonalizationJourney({ adherenceData }) {
  const { t } = useLanguage();
  const days = adherenceData?.adherence?.total_days_tracked ?? 0;
  const levelDefs = t('journey.levels');

  const levels = [
    { minDays: 0,  level: 1, label: levelDefs[0]?.label, desc: levelDefs[0]?.desc, icon: '📡' },
    { minDays: 7,  level: 2, label: levelDefs[1]?.label, desc: levelDefs[1]?.desc, icon: '🔍' },
    { minDays: 14, level: 3, label: levelDefs[2]?.label, desc: levelDefs[2]?.desc, icon: '🎯' },
    { minDays: 30, level: 4, label: levelDefs[3]?.label, desc: levelDefs[3]?.desc, icon: '🚀' },
  ];

  const currentLevel = levels.reduce((curr, l) => days >= l.minDays ? l : curr, levels[0]);
  const nextLevel    = levels.find(l => l.minDays > days);
  const progressPct  = nextLevel
    ? Math.round(((days - currentLevel.minDays) / (nextLevel.minDays - currentLevel.minDays)) * 100)
    : 100;
  const remaining = nextLevel ? nextLevel.minDays - days : 0;

  return (
    <div className="apj-card">
      <div className="apj-header">
        <span>🤖</span>
        <div>
          <span className="apj-title">{t('journey.title')}</span>
          <span className="apj-current"> · Level {currentLevel.level}: {currentLevel.label}</span>
        </div>
      </div>

      {nextLevel ? (
        <div className="apj-progress-row">
          <span className="apj-progress-label">
            {t('journey.day_progress', { day: days, remaining, next: nextLevel.level, plural: remaining !== 1 ? 's' : '' })}
          </span>
          <div className="apj-progress-bar">
            <div className="apj-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      ) : (
        <div className="apj-progress-row">
          <span className="apj-progress-label">{t('journey.level4_reached')}</span>
          <div className="apj-progress-bar"><div className="apj-progress-fill" style={{ width: '100%' }} /></div>
        </div>
      )}

      <div className="apj-levels">
        {levels.map((l) => {
          const reached   = days >= l.minDays;
          const isCurrent = l.level === currentLevel.level;
          return (
            <div key={l.level} className={`apj-level ${reached ? 'apj-reached' : 'apj-future'} ${isCurrent ? 'apj-current' : ''}`}>
              <div className="apj-level-icon">{l.icon}</div>
              <div className="apj-level-content">
                <div className="apj-level-label">Level {l.level}: {l.label}</div>
                <div className="apj-level-desc">{l.desc}</div>
              </div>
              {reached && !isCurrent && <span className="apj-done">✓</span>}
              {isCurrent && <span className="apj-badge">{t('journey.current_badge')}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── HealthAdvisorPanel ────────────────────────────────────────────

function HealthAdvisorPanel({ message, profession }) {
  const { t } = useLanguage();
  if (!message) return null;
  return (
    <div className="health-advisor-panel">
      <div className="hap-header">
        <span className="hap-icon">⚕</span>
        <div>
          <div className="hap-title">{t('health_advisor.title')}</div>
          {profession && <div className="hap-sub">{profession}</div>}
        </div>
      </div>
      <p className="hap-message">{message}</p>
    </div>
  );
}

// ── OccupationalRiskCard ──────────────────────────────────────────

function OccupationalRiskCard({ occProfile, painAreas }) {
  const { t } = useLanguage();
  if (!occProfile) return null;
  return (
    <div className="occ-risk-card">
      <div className="orc-header">
        <span className="orc-icon">🏢</span>
        <div>
          <div className="orc-title">{t('occ_risk.work_profile')}</div>
          <div className="orc-profession">{occProfile.profession_display}</div>
        </div>
      </div>

      <div className="orc-demands">
        <div className="orc-section-label">{t('occ_risk.work_demands')}</div>
        <div className="orc-demands-list">
          {occProfile.work_demands.slice(0, 3).map((d, i) => (
            <span key={i} className="orc-demand-chip">{d}</span>
          ))}
        </div>
      </div>

      <div className="orc-risks">
        <div className="orc-section-label">{t('occ_risk.risks_detected')}</div>
        {occProfile.health_risks.slice(0, 4).map((r, i) => (
          <div key={i} className="orc-risk-item">
            <span className="orc-risk-dot" />
            <span>{r}</span>
          </div>
        ))}
      </div>

      {painAreas && painAreas.length > 0 && (
        <div className="orc-pain-areas">
          <div className="orc-section-label">{t('occ_risk.pain_areas')}</div>
          <div className="orc-pain-chips">
            {painAreas.map((p, i) => (
              <span
                key={i}
                className={`orc-pain-chip sev-chip-${p.severity >= 7 ? 'high' : p.severity >= 4 ? 'mid' : 'low'}`}
              >
                {p.area.replace('_', ' ')} · {p.severity}/10
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── HealthPriorityStack ───────────────────────────────────────────

function HealthPriorityStack({ priorities }) {
  const { t } = useLanguage();
  if (!priorities || priorities.length === 0) return null;
  return (
    <div className="health-priority-stack">
      <div className="hps-header">
        <span className="hps-icon">🎯</span>
        <div className="hps-title">{t('health_stack.title')}</div>
      </div>
      <div className="hps-list">
        {priorities.map((p, i) => {
          const cls = URGENCY_CLS[p.urgency] || URGENCY_CLS.supporting;
          return (
            <div key={i} className={`hps-item ${cls}`}>
              <div className="hps-rank">#{p.rank}</div>
              <div className="hps-content">
                <div className="hps-label">{p.human_label}</div>
                <div className="hps-reason">{p.reason}</div>
              </div>
              <span className={`hps-urgency-badge ${cls}`}>{t(`urgency.${p.urgency}`)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── WhyThisMattersCard ────────────────────────────────────────────

function WhyThisMattersCard({ data }) {
  const [openSection, setOpenSection] = useState(null);
  const { t } = useLanguage();
  if (!data) return null;

  const toggle = (key) => setOpenSection(s => s === key ? null : key);
  const sec = t('why_matters.sections');

  const sections = [
    {
      key: 'work_profile',
      icon: '🏢',
      title: sec.work_profile,
      content: <p className="wtm-text">{data.work_profile_summary}</p>,
    },
    {
      key: 'risks',
      icon: '⚠',
      title: sec.risks,
      content: (
        <ul className="wtm-list">
          {data.risks_detected.map((r, i) => <li key={i}>{r}</li>)}
        </ul>
      ),
    },
    {
      key: 'priority',
      icon: '🎯',
      title: sec.priority,
      content: (
        <>
          <div className="wtm-priority-label">{data.todays_priority}</div>
          <p className="wtm-text">{data.todays_priority_reason}</p>
        </>
      ),
    },
    {
      key: 'body',
      icon: '🔬',
      title: sec.body,
      content: (
        <ul className="wtm-list">
          {data.physiological_adaptations.map((a, i) => <li key={i}>{a}</li>)}
        </ul>
      ),
    },
    {
      key: 'work',
      icon: '💼',
      title: sec.work,
      content: (
        <>
          <div className="wtm-work-profession">{data.work_performance_benefits.profession_display}</div>
          <ul className="wtm-list wtm-work-list">
            {data.work_performance_benefits.benefits.map((b, i) => (
              <li key={i} className="wtm-work-benefit">
                <span className="wtm-check">✓</span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </>
      ),
    },
    {
      key: 'longterm',
      icon: '📈',
      title: sec.longterm,
      content: (
        <ul className="wtm-list">
          {data.long_term_benefits.map((b, i) => <li key={i}>{b}</li>)}
        </ul>
      ),
    },
    {
      key: 'ignored',
      icon: '❗',
      title: sec.ignored,
      content: (
        <>
          {data.what_if_ignored.short_term.length > 0 && (
            <>
              <div className="wtm-ignored-sub">{t('why_matters.short_term')}</div>
              <ul className="wtm-list wtm-ignored-list">
                {data.what_if_ignored.short_term.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </>
          )}
          {data.what_if_ignored.long_term.length > 0 && (
            <>
              <div className="wtm-ignored-sub">{t('why_matters.long_term')}</div>
              <ul className="wtm-list wtm-ignored-list">
                {data.what_if_ignored.long_term.map((l, i) => <li key={i}>{l}</li>)}
              </ul>
            </>
          )}
          <p className="wtm-educational-note">{data.what_if_ignored.educational_note}</p>
        </>
      ),
    },
  ];

  return (
    <div className="why-this-matters-card">
      <div className="wtm-header">
        <span className="wtm-header-icon">💡</span>
        <div className="wtm-header-title">{t('why_matters.title')}</div>
        <div className="wtm-header-sub">{t('why_matters.sub')}</div>
      </div>
      <div className="wtm-sections">
        {sections.map(sec => (
          <div key={sec.key} className={`wtm-section ${openSection === sec.key ? 'wtm-open' : ''}`}>
            <button className="wtm-section-toggle" onClick={() => toggle(sec.key)}>
              <span className="wtm-sec-icon">{sec.icon}</span>
              <span className="wtm-sec-title">{sec.title}</span>
              <span className="wtm-chevron">{openSection === sec.key ? '▲' : '▼'}</span>
            </button>
            {openSection === sec.key && (
              <div className="wtm-section-body">{sec.content}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────

function ScoreDriversCard({ drivers }) {
  const { t } = useLanguage();
  if (!drivers) return null;
  return (
    <div className="drivers-card">
      <div className="drivers-title">{t('score_drivers.title')}</div>
      <div className="drivers-grid">
        <div className="drivers-col">
          <div className="drivers-col-head positive-head">{t('score_drivers.positive')}</div>
          {drivers.positive.length === 0
            ? <div className="driver-empty">–</div>
            : drivers.positive.map((f, i) => (
                <div key={i} className="driver-item driver-positive">
                  <span className="driver-icon">✓</span>
                  <span>{f}</span>
                </div>
              ))}
        </div>
        <div className="drivers-col">
          <div className="drivers-col-head negative-head">{t('score_drivers.negative')}</div>
          {drivers.negative.length === 0
            ? <div className="driver-empty">–</div>
            : drivers.negative.map((f, i) => (
                <div key={i} className="driver-item driver-negative">
                  <span className="driver-icon">✕</span>
                  <span>{f}</span>
                </div>
              ))}
        </div>
      </div>
    </div>
  );
}

function CyclePhasePanel({ phase }) {
  const { t } = useLanguage();
  const explanation = t(`cycle_phase_explanations.${phase}`);
  if (!explanation || explanation === `cycle_phase_explanations.${phase}`) return null;
  return (
    <div className={`cycle-info-panel cycle-panel-${phase}`}>
      <div className="cycle-info-header">
        <span className={`cycle-phase-badge ${phase}`}>{t(`cycle_phase_labels.${phase}`)}</span>
        <span className="cycle-info-sub">{t('cycle_influence')}</span>
      </div>
      <p className="cycle-info-text">{explanation}</p>
    </div>
  );
}

function ScheduleTimeline({ schedule }) {
  const { t } = useLanguage();
  if (!schedule || schedule.length === 0) return null;
  return (
    <div className="timeline-card">
      <div className="timeline-card-title">{t('schedule.title')}</div>
      <div className="timeline">
        {schedule.map((item, i) => (
          <div key={i} className={`timeline-item tl-${item.type}`}>
            <div className="timeline-left">
              <div className={`timeline-dot dot-${item.type}`} />
              {i < schedule.length - 1 && <div className="timeline-line" />}
            </div>
            <div className="timeline-content">
              <span className="timeline-time">{item.time}</span>
              <span className="timeline-icon">{SCHEDULE_ICON[item.type]}</span>
              <span className="timeline-label">{item.title}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── AdherenceDashboard ────────────────────────────────────────────

function AdherenceDashboard({ data }) {
  const { t } = useLanguage();
  if (!data) return null;
  const { adherence, streaks, trends, insights, at_risk, ai_insight } = data;

  function badge(pct) {
    if (pct >= 85) return { label: t('adherence.badge_excellent'), cls: 'adh-badge-excellent' };
    if (pct >= 70) return { label: t('adherence.badge_good'),      cls: 'adh-badge-good' };
    if (pct >= 50) return { label: t('adherence.badge_attention'), cls: 'adh-badge-attention' };
    return           { label: t('adherence.badge_risk'), cls: 'adh-badge-risk' };
  }

  function TrendArrow({ val }) {
    if (val > 5)  return <span className="trend-up">↑ +{val}%</span>;
    if (val < -5) return <span className="trend-down">↓ {val}%</span>;
    return               <span className="trend-stable">→ {val}%</span>;
  }

  function AdherenceRow({ label, pct, trend }) {
    const b  = badge(pct);
    const fill = pct >= 70 ? 'var(--success)' : pct >= 50 ? '#f59e0b' : 'var(--danger)';
    return (
      <div className="adh-row">
        <div className="adh-row-header">
          <span className="adh-label">{label}</span>
          <div className="adh-row-right">
            <span className={`adh-badge ${b.cls}`}>{b.label}</span>
            <TrendArrow val={trend} />
            <span className="adh-pct">{pct}%</span>
          </div>
        </div>
        <div className="adh-bar">
          <div className="adh-fill" style={{ width: `${Math.min(pct, 100)}%`, background: fill }} />
        </div>
      </div>
    );
  }

  const hasNonDefaultStrengths       = insights.strengths[0]        !== 'Keep going — every tracked day builds the habit';
  const hasNonDefaultRecommendations = insights.recommendations[0]  !== 'Maintain your current habits';

  return (
    <div className="weekly-plan-section">
      <div className="weekly-plan-eyebrow">{t('adherence.eyebrow')}</div>
      <div className="card adh-dashboard">

        {ai_insight && (
          <div className="adh-insight-banner">
            <span className="adh-insight-icon">✦</span>
            <span>{ai_insight}</span>
          </div>
        )}

        {at_risk?.at_risk && (
          <div className="adh-risk-banner">{t('adherence.risk_banner')}</div>
        )}

        <div className="adh-streak-row">
          <div className="adh-streak-card">
            <div className="adh-streak-icon">🔥</div>
            <div className="adh-streak-value">{streaks.current_streak}</div>
            <div className="adh-streak-label">{t('adherence.streak_current')}</div>
          </div>
          <div className="adh-streak-card">
            <div className="adh-streak-icon">🏆</div>
            <div className="adh-streak-value">{streaks.best_streak}</div>
            <div className="adh-streak-label">{t('adherence.streak_best')}</div>
          </div>
        </div>

        {adherence.total_days_tracked > 0 ? (
          <div className="adh-metrics">
            <AdherenceRow label={t('adherence.workout')} pct={adherence.workout_adherence} trend={trends.workout_trend} />
            <AdherenceRow label={t('adherence.meals')}   pct={adherence.meal_adherence}    trend={trends.meal_trend} />
            <AdherenceRow label={t('adherence.sleep')}   pct={adherence.sleep_adherence}   trend={trends.sleep_trend} />
            <AdherenceRow label={t('adherence.overall')} pct={adherence.overall_adherence} trend={trends.overall_trend} />
          </div>
        ) : (
          <div className="adh-empty">{t('adherence.empty')}</div>
        )}

        {(hasNonDefaultStrengths || hasNonDefaultRecommendations) && (
          <div className="adh-insights">
            {hasNonDefaultStrengths && (
              <div className="adh-insights-col">
                <div className="adh-insights-head adh-strengths-head">{t('adherence.strengths')}</div>
                {insights.strengths.map((s, i) => (
                  <div key={i} className="adh-insight-item adh-strength">✓ {s}</div>
                ))}
              </div>
            )}
            {hasNonDefaultRecommendations && (
              <div className="adh-insights-col">
                <div className="adh-insights-head adh-recs-head">{t('adherence.recommendations')}</div>
                {insights.recommendations.map((r, i) => (
                  <div key={i} className="adh-insight-item adh-rec">→ {r}</div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

// ── Outcome Tracking ──────────────────────────────────────────────

function OTToggle({ value, onChange, yesLabel = 'Yes', noLabel = 'No' }) {
  return (
    <div className="ot-toggle-group">
      <button
        className={`ot-toggle ${value === true ? 'ot-yes' : 'ot-off'}`}
        onClick={() => onChange(true)}
      >{yesLabel}</button>
      <button
        className={`ot-toggle ${value === false ? 'ot-no' : 'ot-off'}`}
        onClick={() => onChange(false)}
      >{noLabel}</button>
    </div>
  );
}

function OutcomeTracker({ recordId, recommendedDuration, onSubmitted }) {
  const { t } = useLanguage();
  const [workout,       setWorkout]       = useState(null);
  const [duration,      setDuration]      = useState(recommendedDuration);
  const [mealOrdered,   setMealOrdered]   = useState(null);
  const [mealConfirmed, setMealConfirmed] = useState(null);
  const [sleep,         setSleep]         = useState(null);
  const [submitting,    setSubmitting]    = useState(false);
  const [result,        setResult]        = useState(null);
  const [error,         setError]         = useState('');

  const canSubmit = workout !== null && mealOrdered !== null && sleep !== null;

  async function handleSubmit() {
    setSubmitting(true); setError('');
    try {
      const res = await fetch(`${API}/api/decision-records/${recordId}/outcome`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          completed_workout:           workout,
          workout_duration_completed:  workout ? Math.max(0, parseInt(duration) || 0) : 0,
          meal_ordered:                mealOrdered,
          meal_confirmed:              mealOrdered ? (mealConfirmed ?? false) : false,
          sleep_target_achieved:       sleep,
        }),
      });
      if (!res.ok) throw new Error('server');
      const data = await res.json();
      setResult(data);
      onSubmitted?.();
    } catch {
      setError(t('outcome.error'));
    } finally {
      setSubmitting(false);
    }
  }

  if (result?.outcome) {
    const o         = result.outcome;
    const score     = o.overall_completion_percentage;
    const cls       = score >= 70 ? 'ot-score-high' : score >= 50 ? 'ot-score-mid' : 'ot-score-low';
    const mealLabel = o.meal_ordered && o.meal_confirmed ? '✓' : o.meal_ordered ? '½' : '✗';
    const workoutPts = o.completed_workout ? Math.max(5, Math.round(o.workout_completion_percentage * 0.12)) : 0;
    const mealPts    = (o.meal_ordered && o.meal_confirmed) ? 8 : o.meal_ordered ? 4 : 0;
    const sleepPts   = o.sleep_target_achieved ? 10 : 0;
    const msgs = t('motivational_messages');
    return (
      <div className="ot-container ot-done">
        <div className="ot-done-header">
          <span className="ot-done-check">✓</span>
          <span className="ot-done-title">{t('outcome.done_title')}</span>
        </div>
        <div className="ot-score-row">
          <div className={`ot-score-circle ${cls}`}>
            <span className="ot-score-num">{score}%</span>
            <span className="ot-score-sub">{t('outcome.overall')}</span>
          </div>
          <div className="ot-mini-stats">
            <div className="ot-mini">
              <div className="ot-mini-val">{o.workout_completion_percentage}%</div>
              <div className="ot-mini-label">{t('outcome.workout_lbl')}</div>
            </div>
            <div className="ot-mini">
              <div className="ot-mini-val">{mealLabel}</div>
              <div className="ot-mini-label">{t('outcome.meals_lbl')}</div>
            </div>
            <div className="ot-mini">
              <div className="ot-mini-val">{o.sleep_target_achieved ? '✓' : '✗'}</div>
              <div className="ot-mini-label">{t('outcome.sleep_lbl')}</div>
            </div>
          </div>
        </div>
        <div className="ot-points-row">
          {workoutPts > 0 && (
            <div className="ot-points-chip ot-pts-workout">{t('outcome.pts_consistency', { n: workoutPts })}</div>
          )}
          {mealPts > 0 && (
            <div className="ot-points-chip ot-pts-meal">{t('outcome.pts_nutrition', { n: mealPts })}</div>
          )}
          {sleepPts > 0 && (
            <div className="ot-points-chip ot-pts-sleep">{t('outcome.pts_recovery', { n: sleepPts })}</div>
          )}
        </div>
        {score >= 70 && Array.isArray(msgs) && (
          <div className="ot-motivation">
            {msgs[Math.floor(Math.random() * msgs.length)]}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="ot-container">
      <div className="ot-title">{t('outcome.title')}</div>
      <div className="ot-subtitle">{t('outcome.sub')}</div>

      <div className="ot-section">
        <div className="ot-section-label">{t('outcome.workout_section')}</div>
        <OTToggle
          value={workout}
          onChange={v => { setWorkout(v); setDuration(v ? recommendedDuration : 0); }}
          yesLabel={t('outcome.completed')}
          noLabel={t('outcome.skipped')}
        />
        {workout === true && (
          <div className="ot-duration-row">
            <label className="ot-duration-label">{t('outcome.minutes_done')}</label>
            <input
              className="ot-duration-input"
              type="number" min="1" max="300"
              value={duration}
              onChange={e => setDuration(e.target.value)}
            />
            <span className="ot-duration-hint">{t('outcome.of_recommended', { n: recommendedDuration })}</span>
          </div>
        )}
      </div>

      <div className="ot-section">
        <div className="ot-section-label">{t('outcome.meals_section')}</div>
        <OTToggle
          value={mealOrdered}
          onChange={v => { setMealOrdered(v); if (!v) setMealConfirmed(false); }}
          yesLabel={t('outcome.ordered')}
          noLabel={t('outcome.not_ordered')}
        />
        {mealOrdered === true && (
          <div className="ot-subsection">
            <div className="ot-sub-label">{t('outcome.delivered')}</div>
            <OTToggle
              value={mealConfirmed}
              onChange={setMealConfirmed}
              yesLabel={t('outcome.received')}
              noLabel={t('outcome.not_yet')}
            />
          </div>
        )}
      </div>

      <div className="ot-section">
        <div className="ot-section-label">{t('outcome.sleep_section')}</div>
        <OTToggle
          value={sleep}
          onChange={setSleep}
          yesLabel={t('outcome.hit_it')}
          noLabel={t('outcome.missed')}
        />
      </div>

      {error && <div className="ot-error">{error}</div>}

      <button
        className="btn btn-primary ot-submit"
        onClick={handleSubmit}
        disabled={!canSubmit || submitting}
      >
        {submitting ? t('outcome.saving') : t('outcome.submit')}
      </button>
    </div>
  );
}

// ── Outcome Tracking shared helpers ──────────────────────────────

function _badgeClass(value, lowerIsBetter = false) {
  const effective = lowerIsBetter ? (11 - value) : value;
  if (effective >= 7.5) return 'slider-badge-good';
  if (effective >= 4.5) return 'slider-badge-ok';
  return 'slider-badge-bad';
}

function SliderRow({ label, icon, value, onChange, min = 1, max = 10, step = 0.5, lowerIsBetter = false }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="checkin-slider-row">
      <div className="checkin-slider-header">
        <span className="checkin-slider-label">
          {icon && <span className="slider-icon">{icon}</span>}
          {label}
        </span>
        <span className={`slider-badge ${_badgeClass(value, lowerIsBetter)}`}>{value}</span>
      </div>
      <div className="slider-track-wrap">
        <div className="slider-track-fill" style={{ width: `${pct}%` }} />
        <input
          type="range" min={min} max={max} step={step} value={value}
          onChange={e => onChange(parseFloat(e.target.value))}
          className="checkin-slider"
        />
      </div>
      <div className="checkin-slider-scale">
        <span>{min === 0 ? '0 hrs' : min}</span>
        <span>{max}{min === 0 ? ' hrs' : ''}</span>
      </div>
    </div>
  );
}

// ── DailyCheckin ──────────────────────────────────────────────────

function DailyCheckin({ userId, onSubmitted }) {
  const { t } = useLanguage();
  const [mood,       setMood]       = useState(7);
  const [energy,     setEnergy]     = useState(7);
  const [stress,     setStress]     = useState(4);
  const [sleep,      setSleep]      = useState(7.5);
  const [notes,      setNotes]      = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [saved,      setSaved]      = useState(null);
  const [error,      setError]      = useState('');

  const handleSubmit = async () => {
    setSubmitting(true); setError('');
    try {
      const res = await fetch(`${API}/api/outcomes/daily`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, mood, energy, stress, sleep_hours: sleep, notes: notes || null }),
      });
      if (res.ok) {
        setSaved({ mood, energy, stress, sleep });
        if (onSubmitted) onSubmitted();
      } else {
        const d = await res.json();
        setError(d.detail || t('checkin.error_failed'));
      }
    } catch { setError(t('checkin.error_connection')); }
    finally { setSubmitting(false); }
  };

  if (saved) {
    return (
      <div className="checkin-saved">
        <div className="checkin-saved-header">
          <span className="checkin-saved-icon">✓</span>
          <span className="checkin-saved-title">{t('checkin.saved_title')}</span>
        </div>
        <div className="checkin-saved-values">
          <span>{t('checkin.mood')} <strong>{saved.mood}</strong></span>
          <span>{t('checkin.energy')} <strong>{saved.energy}</strong></span>
          <span>{t('checkin.stress')} <strong>{saved.stress}</strong></span>
          <span>{t('checkin.sleep')} <strong>{saved.sleep}h</strong></span>
        </div>
        <button className="btn-link" onClick={() => setSaved(null)}>{t('checkin.update')}</button>
      </div>
    );
  }

  return (
    <div className="checkin-form">
      <SliderRow label={t('checkin.mood')}   icon="😊" value={mood}   onChange={setMood}   lowerIsBetter={false} />
      <SliderRow label={t('checkin.energy')} icon="⚡" value={energy} onChange={setEnergy} lowerIsBetter={false} />
      <SliderRow label={t('checkin.stress')} icon="😤" value={stress} onChange={setStress} lowerIsBetter={true}  />
      <SliderRow label={t('checkin.sleep')}  icon="😴" value={sleep}  onChange={setSleep}  lowerIsBetter={false} min={0} max={12} />
      <div className="checkin-notes-row">
        <label className="checkin-slider-label">{t('checkin.notes')} <span className="checkin-optional">{t('checkin.notes_optional')}</span></label>
        <textarea
          className="checkin-notes"
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder={t('checkin.notes_placeholder')}
          rows={2}
        />
      </div>
      {error && <div className="checkin-error">{error}</div>}
      <button className="btn btn-primary checkin-submit" onClick={handleSubmit} disabled={submitting}>
        {submitting ? t('checkin.saving') : t('checkin.save')}
      </button>
    </div>
  );
}

// ── WeeklyCheckin ─────────────────────────────────────────────────

function WeeklyCheckin({ userId, onSubmitted }) {
  const { t } = useLanguage();
  const [weight,     setWeight]     = useState('');
  const [waist,      setWaist]      = useState('');
  const [bf,         setBf]         = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [saved,      setSaved]      = useState(null);
  const [error,      setError]      = useState('');

  const handleSubmit = async () => {
    if (!weight && !waist && !bf) { setError(t('weekly_checkin.error_required')); return; }
    setSubmitting(true); setError('');
    try {
      const res = await fetch(`${API}/api/outcomes/weekly`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          weight_kg:           weight ? parseFloat(weight) : null,
          waist_cm:            waist  ? parseFloat(waist)  : null,
          body_fat_percentage: bf     ? parseFloat(bf)     : null,
        }),
      });
      if (res.ok) {
        setSaved({ weight, waist, bf });
        if (onSubmitted) onSubmitted();
      } else {
        const d = await res.json();
        setError(d.detail || t('weekly_checkin.error_failed'));
      }
    } catch { setError(t('weekly_checkin.error_connection')); }
    finally { setSubmitting(false); }
  };

  if (saved) {
    const parts = [
      saved.weight && `${saved.weight} kg`,
      saved.waist  && `${t('weekly_checkin.waist_label')} ${saved.waist} cm`,
      saved.bf     && `${t('weekly_checkin.body_fat_label')} ${saved.bf}%`,
    ].filter(Boolean);
    return (
      <div className="checkin-saved">
        <div className="checkin-saved-header">
          <span className="checkin-saved-icon">✓</span>
          <span className="checkin-saved-title">{t('weekly_checkin.saved_title')}</span>
        </div>
        <div className="checkin-saved-values">
          {parts.map((p, i) => <span key={i}>{p}</span>)}
        </div>
        <button className="btn-link" onClick={() => setSaved(null)}>{t('weekly_checkin.update')}</button>
      </div>
    );
  }

  return (
    <div className="checkin-form">
      <div className="checkin-input-row">
        <label className="checkin-input-label">{t('weekly_checkin.weight')}</label>
        <input type="number" step="0.1" className="checkin-number-input" value={weight}
          onChange={e => setWeight(e.target.value)} placeholder={t('weekly_checkin.weight_placeholder')} />
      </div>
      <div className="checkin-input-row">
        <label className="checkin-input-label">{t('weekly_checkin.waist')}</label>
        <input type="number" step="0.5" className="checkin-number-input" value={waist}
          onChange={e => setWaist(e.target.value)} placeholder={t('weekly_checkin.waist_placeholder')} />
      </div>
      <div className="checkin-input-row">
        <label className="checkin-input-label">{t('weekly_checkin.body_fat')} <span className="checkin-optional">{t('weekly_checkin.body_fat_optional')}</span></label>
        <input type="number" step="0.1" className="checkin-number-input" value={bf}
          onChange={e => setBf(e.target.value)} placeholder={t('weekly_checkin.body_fat_placeholder')} />
      </div>
      {error && <div className="checkin-error">{error}</div>}
      <button className="btn btn-primary checkin-submit" onClick={handleSubmit} disabled={submitting}>
        {submitting ? t('weekly_checkin.saving') : t('weekly_checkin.save')}
      </button>
    </div>
  );
}

// ── ProgressDashboard ─────────────────────────────────────────────

function ProgressDashboard({ userId, data, onCheckinSubmit }) {
  const { t } = useLanguage();
  const [tab, setTab] = useState('checkin');

  function TrendCard({ label, icon, value, higherIsBetter = true, unit = '' }) {
    if (value == null) return (
      <div className="progress-card progress-card-empty">
        <div className="progress-card-icon">{icon}</div>
        <div className="progress-card-label">{label}</div>
        <div className="progress-card-value">—</div>
        <div className="progress-card-direction">{t('progress.no_data_yet')}</div>
      </div>
    );
    const positive = higherIsBetter ? value > 0 : value < 0;
    const neutral  = Math.abs(value) < 0.05;
    const cls      = neutral ? 'progress-card-stable' : positive ? 'progress-card-up' : 'progress-card-down';
    const arrow    = neutral ? '→' : positive ? '↑' : '↓';
    const sign     = value > 0 ? '+' : '';
    return (
      <div className={`progress-card ${cls}`}>
        <div className="progress-card-icon">{icon}</div>
        <div className="progress-card-label">{label}</div>
        <div className="progress-card-value">{sign}{value.toFixed(1)}{unit}</div>
        <div className="progress-card-direction">{arrow} {neutral ? t('progress.stable') : positive ? t('progress.improving') : t('progress.declining')}</div>
      </div>
    );
  }

  function EffBar({ label, score }) {
    const isNoData = score === 50;
    const color    = isNoData ? 'var(--text-muted)' : score >= 70 ? 'var(--success)' : score >= 50 ? '#f59e0b' : 'var(--danger)';
    const note     = isNoData ? t('progress.no_data_yet') : score >= 70 ? t('progress.eff_effective') : score >= 50 ? t('progress.eff_moderate') : t('progress.eff_needs_work');
    return (
      <div className="eff-item">
        <div className="eff-item-header">
          <span className="eff-label">{label}</span>
          <div className="eff-right">
            <span className="eff-note" style={{ color }}>{note}</span>
            <span className="eff-score" style={{ color }}>{isNoData ? '—' : `${score}%`}</span>
          </div>
        </div>
        <div className="adh-bar">
          <div className="adh-fill" style={{ width: `${isNoData ? 0 : score}%`, background: color }} />
        </div>
      </div>
    );
  }

  const trends        = data?.trends;
  const insights      = data?.insights;
  const effectiveness = data?.effectiveness;
  const hasTrendData  = trends && Object.values(trends).some(v => v != null);

  return (
    <div className="weekly-plan-section">
      <div className="weekly-plan-eyebrow">{t('progress.eyebrow')}</div>
      <div className="card progress-dashboard">

        <div className="pd-tabs">
          <button className={`pd-tab ${tab === 'checkin'  ? 'pd-tab-active' : ''}`} onClick={() => setTab('checkin')}>
            {t('progress.tab_checkin')}
          </button>
          <button className={`pd-tab ${tab === 'progress' ? 'pd-tab-active' : ''}`} onClick={() => setTab('progress')}>
            {t('progress.tab_progress')}
          </button>
        </div>

        {tab === 'checkin' && (
          <div className="pd-checkin-panels">
            <div className="pd-panel">
              <div className="pd-panel-title">{t('progress.daily_title')}</div>
              <p className="pd-panel-sub">{t('progress.daily_sub')}</p>
              <DailyCheckin userId={userId} onSubmitted={onCheckinSubmit} />
            </div>
            <div className="pd-panel">
              <div className="pd-panel-title">{t('progress.weekly_title')}</div>
              <p className="pd-panel-sub">{t('progress.weekly_sub')}</p>
              <WeeklyCheckin userId={userId} onSubmitted={onCheckinSubmit} />
            </div>
          </div>
        )}

        {tab === 'progress' && (
          <div className="pd-progress-tab">

            {insights?.summary && (
              <div className="pd-summary-banner">
                <span className="pd-summary-icon">✦</span>
                <span>{insights.summary}</span>
              </div>
            )}

            <div className="progress-section-title">{t('progress.trends_title')} <span className="progress-section-sub">{t('progress.trends_sub')}</span></div>
            <div className="progress-grid">
              <TrendCard label={t('progress.mood')}   icon="😊" value={trends?.mood_change}   higherIsBetter={true}  />
              <TrendCard label={t('progress.energy')} icon="⚡" value={trends?.energy_change} higherIsBetter={true}  />
              <TrendCard label={t('progress.stress')} icon="😤" value={trends?.stress_change} higherIsBetter={false} />
              <TrendCard label={t('progress.sleep')}  icon="😴" value={trends?.sleep_change}  higherIsBetter={true}  unit=" h" />
              <TrendCard label={t('progress.weight')} icon="⚖️" value={trends?.weight_change} higherIsBetter={false} unit=" kg" />
              <TrendCard label={t('progress.waist')}  icon="📏" value={trends?.waist_change}  higherIsBetter={false} unit=" cm" />
            </div>

            {insights && (insights.wins.length > 0 || insights.warnings.length > 0) && (
              <div className="progress-insights">
                {insights.wins.length > 0 && (
                  <div className="progress-wins">
                    <div className="progress-wins-title">{t('progress.wins_title')}</div>
                    {insights.wins.map((w, i) => <div key={i} className="progress-win-item">✓ {w}</div>)}
                  </div>
                )}
                {insights.warnings.length > 0 && (
                  <div className="progress-warnings">
                    <div className="progress-warnings-title">{t('progress.warnings_title')}</div>
                    {insights.warnings.map((w, i) => <div key={i} className="progress-warning-item">⚠ {w}</div>)}
                  </div>
                )}
              </div>
            )}

            {effectiveness && (
              <>
                <div className="progress-section-title" style={{ marginTop: '0.25rem' }}>
                  {t('progress.effectiveness_title')} <span className="progress-section-sub">{t('progress.effectiveness_sub')}</span>
                </div>
                <div className="eff-grid">
                  <EffBar label={t('progress.eff_recovery')} score={effectiveness.recovery_day_effectiveness} />
                  <EffBar label={t('progress.eff_meals')}    score={effectiveness.meal_effectiveness} />
                  <EffBar label={t('progress.eff_workout')}  score={effectiveness.workout_effectiveness} />
                </div>
              </>
            )}

            {!hasTrendData && !insights?.wins?.length && !insights?.warnings?.length && (
              <div className="pd-empty-state">
                <div className="pd-empty-icon">📈</div>
                <div className="pd-empty-title">{t('progress.no_data_title')}</div>
                <div className="pd-empty-sub">{t('progress.no_data_sub')}</div>
                <button className="btn-link" onClick={() => setTab('checkin')}>
                  {t('progress.go_checkin')}
                </button>
              </div>
            )}

          </div>
        )}

      </div>
    </div>
  );
}

// ── AI Visibility Components ─────────────────────────────────────

function AIDecisionHeader({ dr, profile, workoutTime, lunchTime, dinnerTime }) {
  const { t } = useLanguage();
  const cyclePhase = dr.cycle_phase?.phase;
  const dayLabel = t(`day_labels.${dr.day_type}`);
  return (
    <div className="ai-dh-wrap">
      <div className="ai-dh-eyebrow">{t('ai_header.eyebrow')}</div>
      <div className="ai-dh-top-row">
        <div className="ai-dh-left">
          <div className="ai-dh-title">{t('ai_header.day_plan', { day: dayLabel })}</div>
          <div className="ai-dh-sub">{profile.name} · {profile.ziel} · {profile.ernaehrung}</div>
          <div className="ai-dh-badges">
            <span className={`day-badge ${DAY_COLORS[dr.day_type]}`}>{dayLabel} Day</span>
            {cyclePhase && cyclePhase !== 'unknown' && (
              <span className={`cycle-phase-badge ${cyclePhase}`}>{t(`cycle_phase_labels.${cyclePhase}`)}</span>
            )}
          </div>
        </div>
        <div className="ai-dh-confidence">
          <div className="ai-dh-conf-value">{dr.recovery_score}</div>
          <div className="ai-dh-conf-label">{t('ai_header.confidence')}</div>
        </div>
      </div>
      <div className="ai-dh-analyzed">
        <span className="ai-dh-analyzed-label">{t('ai_header.analyzed')}</span>
        <div className="ai-dh-chips">
          {[
            { icon: '😴', key: 'sleep',    value: `${profile.sleep_hours}h`    },
            { icon: '😤', key: 'stress',   value: `${profile.stress_level}/10` },
            { icon: '📅', key: 'meetings', value: `${profile.meetings_count}`  },
            { icon: '⚡', key: 'recovery', value: `${dr.recovery_score}/100`   },
          ].map(a => (
            <div key={a.key} className="ai-dh-chip">
              <span className="ai-dh-chip-icon">{a.icon}</span>
              <span className="ai-dh-chip-label">{t(`ai_header.${a.key}`)}</span>
              <span className="ai-dh-chip-val">{a.value}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="ai-dh-schedule">
        {[
          { icon: '🏋️', key: 'workout_time', time: workoutTime },
          { icon: '🌅', key: 'lunch_time',   time: lunchTime   },
          { icon: '🍽',  key: 'dinner_time',  time: dinnerTime  },
        ].map(m => (
          <div key={m.key} className="ai-dh-sched-item">
            <span className="ai-dh-sched-icon">{m.icon}</span>
            <div>
              <div className="ai-dh-sched-label">{t(`ai_header.${m.key}`)}</div>
              <div className="ai-dh-sched-time">{m.time}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AIReasoningCard({ dr, profile }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const inputs = [
    { icon: '😴', key: 'sleep',    value: `${profile.sleep_hours}h`,    note: parseFloat(profile.sleep_hours) >= 7 ? t('reasoning.sleep_good') : t('reasoning.sleep_low') },
    { icon: '😤', key: 'stress',   value: `${profile.stress_level}/10`, note: parseInt(profile.stress_level) <= 4 ? t('reasoning.stress_low') : parseInt(profile.stress_level) <= 7 ? t('reasoning.stress_mid') : t('reasoning.stress_high') },
    { icon: '📅', key: 'meetings', value: `${profile.meetings_count}`,   note: parseInt(profile.meetings_count) <= 2 ? t('reasoning.meetings_light') : t('reasoning.meetings_busy') },
    { icon: '⚡', key: 'recovery', value: `${dr.recovery_score}/100`,    note: dr.recovery_score >= 70 ? t('reasoning.recovery_high') : dr.recovery_score >= 40 ? t('reasoning.recovery_mid') : t('reasoning.recovery_low') },
  ];
  return (
    <div className="ai-reasoning-card">
      <button className="ai-rc-toggle" onClick={() => setOpen(o => !o)}>
        <span>🤔</span>
        <span className="ai-rc-toggle-text">{t('reasoning.toggle')}</span>
        <span className="ai-rc-chevron">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="ai-rc-body">
          <div className="ai-rc-input-grid">
            {inputs.map(inp => (
              <div key={inp.key} className="ai-rc-input-item">
                <span className="ai-rc-inp-icon">{inp.icon}</span>
                <div className="ai-rc-inp-mid">
                  <div className="ai-rc-inp-label">{t(`ai_header.${inp.key}`)}</div>
                  <div className="ai-rc-inp-value">{inp.value}</div>
                </div>
                <div className="ai-rc-inp-note">{inp.note}</div>
              </div>
            ))}
          </div>
          {dr.explanation && <p className="ai-rc-explanation">{dr.explanation}</p>}
          {dr.coaching_message && <div className="ai-rc-coaching">{dr.coaching_message}</div>}
          <ScoreDriversCard drivers={dr.score_drivers} />
        </div>
      )}
    </div>
  );
}

function AIMemoryPanel({ adherenceData }) {
  const { t } = useLanguage();
  const hasData = adherenceData?.adherence?.total_days_tracked > 0;
  if (!hasData) {
    return (
      <div className="ai-memory-panel ai-memory-empty">
        <div className="ai-mp-header">
          <span>🧠</span>
          <span className="ai-mp-title">{t('ai_memory.title')}</span>
        </div>
        <div className="ai-mp-placeholder">{t('ai_memory.empty')}</div>
      </div>
    );
  }
  const { adherence, streaks, ai_insight, at_risk } = adherenceData;
  return (
    <div className="ai-memory-panel">
      <div className="ai-mp-header">
        <span>🧠</span>
        <span className="ai-mp-title">{t('ai_memory.title')}</span>
        <span className="ai-mp-days">{adherence.total_days_tracked}d</span>
      </div>
      <div className="ai-mp-stats">
        {[
          { icon: '🔥', val: streaks.current_streak,            key: 'streak'  },
          { icon: '💪', val: `${adherence.workout_adherence}%`, key: 'workout' },
          { icon: '🍽', val: `${adherence.meal_adherence}%`,    key: 'meals'   },
          { icon: '😴', val: `${adherence.sleep_adherence}%`,   key: 'sleep'   },
        ].map(s => (
          <div key={s.key} className="ai-mp-stat">
            <div className="ai-mp-stat-icon">{s.icon}</div>
            <div className="ai-mp-stat-val">{s.val}</div>
            <div className="ai-mp-stat-lbl">{t(`ai_memory.${s.key}`)}</div>
          </div>
        ))}
      </div>
      {ai_insight && (
        <div className="ai-mp-insight"><span>✦</span><span>{ai_insight}</span></div>
      )}
      {at_risk?.at_risk && (
        <div className="ai-mp-risk">{t('ai_memory.risk_adapted')}</div>
      )}
    </div>
  );
}

function AIEvolutionTimeline({ adherenceData }) {
  const { t } = useLanguage();
  const days = adherenceData?.adherence?.total_days_tracked ?? 0;
  const stepDefs = t('ai_evolution.steps');
  const steps = stepDefs.map((s, i) => ({ minDays: i * 7, ...s }));
  return (
    <div className="ai-evolution-card">
      <div className="ai-ev-header">
        <span>📈</span>
        <span className="ai-ev-title">{t('ai_evolution.title')}</span>
      </div>
      <div className="ai-ev-list">
        {steps.map((s, i) => {
          const reached  = days >= s.minDays;
          const isCurrent = reached && (i === steps.length - 1 || days < steps[i + 1].minDays);
          return (
            <div key={i} className={`ai-ev-item ${reached ? 'ai-ev-done' : 'ai-ev-future'} ${isCurrent ? 'ai-ev-current' : ''}`}>
              <div className="ai-ev-dot" />
              {i < steps.length - 1 && <div className="ai-ev-connector" />}
              <div className="ai-ev-content">
                <div className="ai-ev-week">{s.label}</div>
                <div className="ai-ev-desc">{s.desc}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Feedback reason codes — labels now come from t('feedback.reasons.*')
const FEEDBACK_REASON_CODES = {
  workout: ['too_hard', 'too_easy', 'no_time', 'boring', 'enjoyed_it'],
  meal:    ['tasty', 'expensive', 'wrong_cuisine', 'too_much_food', 'too_little_food'],
};

function AIFeedback({ type, userId, workoutType, mealId, mealName, mealProvider, mealCategory, date }) {
  const { t } = useLanguage();
  const [rating,    setRating]    = useState(null);
  const [reason,    setReason]    = useState('');
  const [submitted, setSubmitted] = useState(false);

  const sendFeedback = (score, reasonCode) => {
    if (!userId) return;
    const today = date || new Date().toISOString().slice(0, 10);
    if (type === 'workout' && workoutType) {
      fetch(`${API}/api/users/${encodeURIComponent(userId)}/feedback/workout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workout_type: workoutType, score, reason: reasonCode || null, date: today }),
      }).catch(() => {});
    } else if (type === 'meal' && mealId) {
      fetch(`${API}/api/users/${encodeURIComponent(userId)}/feedback/meal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meal_id: mealId, meal_name: mealName || null,
          provider: mealProvider || null, category: mealCategory || null,
          score, reason: reasonCode || null, date: today,
        }),
      }).catch(() => {});
    }
  };

  if (submitted) return (
    <div className="ai-feedback ai-fb-done">
      {rating === 'up' ? t('feedback.thanks') : t('feedback.noted', { reason })}
    </div>
  );

  return (
    <div className="ai-feedback">
      <span className="ai-fb-prompt">{t('feedback.prompt')}</span>
      <button
        className={`ai-fb-btn ${rating === 'up' ? 'ai-fb-up' : ''}`}
        onClick={() => { setRating('up'); sendFeedback(1, null); setSubmitted(true); }}
      >👍</button>
      <button
        className={`ai-fb-btn ${rating === 'down' ? 'ai-fb-down' : ''}`}
        onClick={() => setRating(r => r === 'down' ? null : 'down')}
      >👎</button>
      {rating === 'down' && (
        <div className="ai-fb-reasons">
          {(FEEDBACK_REASON_CODES[type] || []).map(code => (
            <button
              key={code}
              className={`ai-fb-reason ${reason === code ? 'ai-fb-reason-sel' : ''}`}
              onClick={() => setReason(code)}
            >{t(`feedback.reasons.${type}.${code}`)}</button>
          ))}
          {reason && (
            <button
              className="btn btn-primary ai-fb-submit"
              onClick={() => { sendFeedback(-1, reason); setSubmitted(true); }}
            >{t('feedback.send')}</button>
          )}
        </div>
      )}
    </div>
  );
}

function WeeklySnapshot({ planText, pdfLink, profile }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <div className="weekly-plan-section">
      <div className="weekly-plan-eyebrow">{t('weekly_snapshot.eyebrow')}</div>
      <div className="card weekly-snapshot-card">
        <div className="ws-snap-header">
          <div>
            <div className="ws-snap-title">{t('weekly_snapshot.title')}</div>
            <div className="ws-snap-sub">{profile.name} · {profile.training_days}×/week · {profile.ziel} · {profile.ernaehrung}</div>
          </div>
          <div className="ws-snap-actions">
            {pdfLink && (
              <a href={pdfLink} className="pdf-link" target="_blank" rel="noopener noreferrer" download>{t('weekly_snapshot.pdf')}</a>
            )}
            <button className="btn btn-ghost" onClick={() => setOpen(o => !o)}>
              {open ? t('weekly_snapshot.hide_plan') : t('weekly_snapshot.show_plan')}
            </button>
          </div>
        </div>
        {!open && (
          <div className="ws-snap-preview">
            <span className="ws-snap-preview-icon">📋</span>
            <span className="ws-snap-preview-text">{t('weekly_snapshot.preview', { days: profile.training_days })}</span>
            <button className="btn-link" onClick={() => setOpen(true)}>{t('weekly_snapshot.view_full')}</button>
          </div>
        )}
        {open && (
          <div className="plan-content" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(planText) }} />
        )}
      </div>
    </div>
  );
}

// ── German Localization — Adaptive Workout Bridge ─────────────────────────────

// BRIDGE_COPY removed — labels now come from t('bridge.*')

function _bridgeBarCls(score) {
  if (score >= 70) return 'bridge-bar--high';
  if (score >= 40) return 'bridge-bar--mid';
  return 'bridge-bar--low';
}

function AdaptiveWorkoutBridgeCard({ bridge }) {
  const [explOpen, setExplOpen] = useState(false);
  const { t } = useLanguage();

  if (!bridge) return null;

  const {
    scheduled_workout,
    daily_workout_name,
    scheduled_match_score,
    adaptive_match_score,
    adaptation_triggered,
    adaptation_reasons,
    preserved_goal,
    modified_method,
    bridge_explanation,
    weekly_slot_status,
    adaptation_tier = 'AS_PLANNED',
    goal_continuity_score = 100,
    continuity_explanation = '',
  } = bridge;

  const bridgeTierLabels = t('bridge.tier_labels');
  const tierLabel = bridgeTierLabels[adaptation_tier] || adaptation_tier;

  const bridgeSlotStatus = t('bridge.slot_status');
  const slotInfo = bridgeSlotStatus[weekly_slot_status] || bridgeSlotStatus.SCHEDULED;

  return (
    <div className={`bridge-card ${adaptation_triggered ? 'bridge-card--adapted' : 'bridge-card--ok'}`}>

      {/* Header row */}
      <div className="bridge-header">
        <span className="bridge-eyebrow">{t('bridge.header')}</span>
        <span
          className={`bridge-slot-badge ${slotInfo.cls}`}
          title={weekly_slot_status === 'ADAPTED_AND_COMPLETED' ? t('bridge.slot_tooltip') : undefined}
        >
          {slotInfo.label}
        </span>
      </div>

      {/* Context banner */}
      <div className={`bridge-banner ${adaptation_triggered ? 'bridge-banner--adapted' : 'bridge-banner--ok'}`}>
        <span className="bridge-banner-icon">{adaptation_triggered ? '\uD83D\uDD04' : '\u2713'}</span>
        <span>{adaptation_triggered ? t('bridge.adapted_banner') : t('bridge.on_track_banner')}</span>
      </div>

      {/* Adaptation tier label */}
      {adaptation_triggered && (
        <div className="bridge-tier-row">
          <span className="bridge-tier-pill">{tierLabel}</span>
        </div>
      )}

      {/* Adaptation reasons chips */}
      {adaptation_triggered && adaptation_reasons.length > 0 && (
        <div className="bridge-reasons">
          <span className="bridge-reasons-prefix">{t('bridge.adapted_because')}:</span>
          {adaptation_reasons.map((r, i) => (
            <span key={i} className="bridge-reason-chip">{r}</span>
          ))}
        </div>
      )}

      {/* Match score visual comparison */}
      <div className="bridge-scores">
        {/* Scheduled workout row */}
        <div className="bridge-score-row">
          <div className="bridge-score-meta">
            <span className="bridge-score-type">{t('bridge.scheduled_lbl')}</span>
            <span className="bridge-score-name">{scheduled_workout?.title}</span>
          </div>
          <div className="bridge-bar-track">
            <div
              className={`bridge-bar ${_bridgeBarCls(scheduled_match_score)}`}
              style={{ width: `${scheduled_match_score}%` }}
            />
          </div>
          <span className={`bridge-score-pct ${_bridgeBarCls(scheduled_match_score)}`}>
            {scheduled_match_score}%
          </span>
        </div>

        <div className="bridge-vs-divider">vs.</div>

        {/* Adaptive workout row */}
        <div className="bridge-score-row bridge-score-row--adaptive">
          <div className="bridge-score-meta">
            <span className="bridge-score-type">{t('bridge.adaptive_lbl')}</span>
            <span className="bridge-score-name">{daily_workout_name}</span>
          </div>
          <div className="bridge-bar-track">
            <div
              className={`bridge-bar ${_bridgeBarCls(adaptive_match_score)}`}
              style={{ width: `${adaptive_match_score}%` }}
            />
          </div>
          <span className={`bridge-score-pct ${_bridgeBarCls(adaptive_match_score)}`}>
            {adaptive_match_score}%
          </span>
        </div>
      </div>

      {/* Preserved goal + modified method */}
      {adaptation_triggered && (
        <div className="bridge-goal-grid">
          <div className="bridge-goal-cell">
            <div className="bridge-goal-label">{t('bridge.preserved_goal')}</div>
            <div className="bridge-goal-value">{preserved_goal}</div>
          </div>
          <div className="bridge-goal-cell">
            <div className="bridge-goal-label">{t('bridge.modified_method')}</div>
            <div className="bridge-goal-value">{modified_method}</div>
          </div>
        </div>
      )}

      {/* Goal continuity score */}
      {adaptation_triggered && (
        <div className="bridge-continuity">
          <div className="bridge-continuity-header">
            <span className="bridge-continuity-label">{t('bridge.continuity_lbl')}</span>
            <span className={`bridge-continuity-score ${_bridgeBarCls(goal_continuity_score)}`}>
              {goal_continuity_score}%
            </span>
          </div>
          <div className="bridge-bar-track bridge-continuity-track">
            <div
              className={`bridge-bar ${_bridgeBarCls(goal_continuity_score)}`}
              style={{ width: `${goal_continuity_score}%` }}
            />
          </div>
          {continuity_explanation && (
            <p className="bridge-continuity-expl">{continuity_explanation}</p>
          )}
        </div>
      )}

      {/* Expandable explanation */}
      {adaptation_triggered && bridge_explanation && (
        <div className="bridge-expl-section">
          <button className="bridge-expl-btn" onClick={() => setExplOpen(o => !o)}>
            {explOpen ? t('bridge.hide_why') : t('bridge.show_why')}
          </button>
          {explOpen && (
            <div className="bridge-expl-body">
              {bridge_explanation.split('\n\n').map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AIWorkoutCard({ workout, breakdown, scheduleTime, token, dr }) {
  const { t } = useLanguage();
  const [sessionActive, setSessionActive] = useState(false);
  const [expanded,      setExpanded]      = useState(false);
  const [reasonOpen,    setReasonOpen]    = useState(false);

  if (sessionActive) {
    return <WorkoutSession workout={workout} token={token} onClose={() => setSessionActive(false)} />;
  }

  const dayGoals = t('workout.day_goals');
  const { goal, benefits } = dayGoals[dr.day_type] || dayGoals.normal;
  const confidence = Math.min(100, Math.round((dr.recovery_score + (dr.energy_score ?? dr.recovery_score)) / 2));

  return (
    <div className="ai-workout-card">
      <div className="ai-wc-top">
        <div className="ai-wc-eyebrow">{t('workout.ai_eyebrow')}</div>
        <div className="ai-wc-conf-badge">
          <span className="ai-wc-conf-val">{confidence}%</span>
          <span className="ai-wc-conf-lbl">{t('workout.match')}</span>
        </div>
      </div>
      <div className="ai-wc-name">{workout.name}</div>
      <div className="ai-wc-goal-row">
        <span className="ai-wc-goal-label">{t('workout.goal_label')}</span>
        <span className="ai-wc-goal-value">{goal}</span>
      </div>
      <div className="ai-wc-benefits">
        {benefits.map(b => <span key={b} className="ai-wc-benefit">{b}</span>)}
      </div>
      <div className="workout-action-meta" style={{ marginTop: '0.75rem' }}>
        <span className="wa-meta-chip">{scheduleTime}</span>
        <span className="wa-meta-chip">{breakdown.total_minutes} {t('workout.min')}</span>
        <span className="wa-meta-chip">{workout.intensity}</span>
        <span className="wa-meta-chip">{workout.level}</span>
      </div>
      <div className="duration-chips" style={{ marginTop: '0.75rem' }}>
        <span className="duration-chip warmup">{t('workout.warmup')} {breakdown.warmup_minutes} {t('workout.min')}</span>
        <span className="duration-chip main">{t('workout.main')} {breakdown.main_training_minutes} {t('workout.min')}</span>
        <span className="duration-chip cooldown">{t('workout.cooldown')} {breakdown.cooldown_minutes} {t('workout.min')}</span>
      </div>
      <div className="ai-wc-why-section">
        <button className="ai-wc-why-btn" onClick={() => setReasonOpen(o => !o)}>
          {t('workout.why_btn')} {reasonOpen ? '▲' : '▼'}
        </button>
        {reasonOpen && (
          <div className="ai-wc-why-body">
            {workout.description
              ? <p>{workout.description}</p>
              : dr.coaching_message && <p>{dr.coaching_message}</p>
            }
          </div>
        )}
      </div>
      <div className="ai-wc-actions">
        <button className="btn-start-workout" onClick={() => setSessionActive(true)}>{t('workout.start_btn')}</button>
        <button className="btn-show-exercises" onClick={() => setExpanded(e => !e)}>
          {expanded ? t('workout.hide_exercises') : t('workout.show_exercises')}
        </button>
      </div>
      {expanded && (
        <div className="exercise-list" style={{ marginTop: '1rem' }}>
          {workout.exercises.map((ex, i) => (
            <div key={i} className="exercise-item exercise-item-rich">
              <div className="exercise-header">
                <span className="exercise-num">{i + 1}</span>
                <span className="exercise-name-text">{ex.exercise_name}</span>
                <span className="exercise-sets-badge">{ex.sets}× {ex.reps_or_duration}</span>
              </div>
              <div className="exercise-detail-row">
                <span className="exercise-instruction">{ex.instructions}</span>
              </div>
              {ex.common_mistakes && (
                <div className="exercise-mistake-row">
                  <span className="mistake-label">{t('workout.mistake_label')}</span> {ex.common_mistakes}
                </div>
              )}
              <div className="exercise-video-row">
                <a className="exercise-video-btn" href={ex.video_url} target="_blank" rel="noopener noreferrer">{t('workout.video_btn')}</a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AIMealDeliveryCard({ label, meal, deliveryTime, mealType, token, dr, goal }) {
  const { t } = useLanguage();
  function getAIReason() {
    if (dr.day_type === 'performance' && meal.protein_g >= 30) return t('meal.ai_performance');
    if (dr.day_type === 'recovery')   return t('meal.ai_recovery');
    if (goal === 'Fettabbau')         return t('meal.ai_fat_loss');
    if (meal.protein_g >= 25)         return t('meal.ai_refuel');
    return `⚡ ${goal}`;
  }
  return (
    <div className="ai-meal-wrap">
      <div className="ai-meal-reason">
        <span className="ai-meal-reason-icon">🤖</span>
        <span>{getAIReason()}</span>
      </div>
      <MealDeliveryCard label={label} meal={meal} deliveryTime={deliveryTime} mealType={mealType} token={token} />
    </div>
  );
}

// ── WorkoutSession ────────────────────────────────────────────────

function WorkoutSession({ workout, token, onClose }) {
  const { t } = useLanguage();
  const exercises  = workout.exercises || [];
  const totalSets  = exercises.reduce((s, ex) => s + ex.sets, 0);

  // ── Session state ──────────────────────────────────────────────
  const [sessionId,        setSessionId]        = useState(null);
  const [exIdx,            setExIdx]            = useState(0);
  const [setsDoneInEx,     setSetsDoneInEx]     = useState({}); // { exIdx → sets completed }
  const [totalSetsDone,    setTotalSetsDone]    = useState(0);
  const [completedExNames, setCompletedExNames] = useState([]);

  // ── Timers ─────────────────────────────────────────────────────
  const [elapsed,         setElapsed]         = useState(0);    // counts up (seconds)
  const [countdown,       setCountdown]       = useState(null); // null | number
  const [countdownActive, setCountdownActive] = useState(false);

  // ── Status ─────────────────────────────────────────────────────
  const [done,      setDone]      = useState(false);
  const [result,    setResult]    = useState(null);
  const [finishing, setFinishing] = useState(false);

  // ── Derived ────────────────────────────────────────────────────
  const currentEx         = exercises[exIdx] || {};
  const setsDoneInCurrent = setsDoneInEx[exIdx] || 0;
  const allSetsInExDone   = setsDoneInCurrent >= (currentEx.sets || 1);
  const timerSecs         = parseTimerSecs(currentEx.reps_or_duration || '');
  const progressPct       = totalSets > 0 ? Math.round((totalSetsDone / totalSets) * 100) : 0;

  // ── Start session on mount ─────────────────────────────────────
  useEffect(() => {
    let mounted = true;
    fetch(`${API}/api/workouts/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workout_id: workout.id, workout_name: workout.name, total_sets: totalSets }),
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (mounted && data) setSessionId(data.session_id); })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  // ── Elapsed timer ──────────────────────────────────────────────
  useEffect(() => {
    if (done) return;
    const id = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(id);
  }, [done]);

  // ── Countdown timer ────────────────────────────────────────────
  useEffect(() => {
    if (!countdownActive) return;
    const id = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) { setCountdownActive(false); return 0; }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [countdownActive]);

  // ── Helpers ────────────────────────────────────────────────────
  const resetCountdownFor = (idx) => {
    const secs = parseTimerSecs(exercises[idx]?.reps_or_duration || '');
    setCountdown(secs);
    setCountdownActive(false);
  };

  const goToEx = (idx) => {
    setExIdx(idx);
    resetCountdownFor(idx);
  };

  // ── Mark set complete ──────────────────────────────────────────
  const markSetComplete = () => {
    const newDone    = setsDoneInCurrent + 1;
    const exName     = currentEx.exercise_name;
    const exFinished = newDone >= currentEx.sets;

    setSetsDoneInEx(prev => ({ ...prev, [exIdx]: newDone }));
    setTotalSetsDone(prev => prev + 1);
    if (exFinished) {
      setCompletedExNames(prev => prev.includes(exName) ? prev : [...prev, exName]);
    }
    if (timerSecs) { setCountdown(timerSecs); setCountdownActive(false); }

    // Sync to backend (fire-and-forget)
    if (sessionId) {
      fetch(`${API}/api/workouts/progress`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId, exercise_name: exName, sets_completed: 1 }),
      }).catch(() => {});
    }
  };

  // ── Finish workout ─────────────────────────────────────────────
  const finishWorkout = async () => {
    setFinishing(true);
    const sid         = sessionId || 'local';
    const finalExNames = [...completedExNames];
    try {
      const res = await fetch(`${API}/api/workouts/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: sid,
          duration_seconds: elapsed,
          intensity: workout.intensity || 'moderate',
          completed_exercises: finalExNames,
          completed_sets: totalSetsDone,
        }),
      });
      setResult(res.ok ? await res.json() : null);
    } catch { setResult(null); }
    finally { setDone(true); setFinishing(false); }
  };

  // ── Completion screen ──────────────────────────────────────────
  if (done) {
    const kcal     = result?.calories_estimate ?? Math.round(elapsed / 60 * 6);
    const exCount  = result?.completed_exercises?.length ?? completedExNames.length;
    const setsCount = result?.completed_sets ?? totalSetsDone;
    const msgs = t('motivational_messages');
    const msg  = Array.isArray(msgs) ? msgs[setsCount % msgs.length] : '';
    return (
      <div className="workout-session ws-completion-screen">
        <div className="ws-completion-icon">✓</div>
        <div className="ws-completion-title">{t('session.completion_title')}</div>
        <p className="ws-completion-msg">{msg}</p>
        <div className="ws-completion-stats">
          <div className="ws-stat">
            <div className="ws-stat-value">{fmtTime(result?.duration_seconds ?? elapsed)}</div>
            <div className="ws-stat-label">{t('session.duration')}</div>
          </div>
          <div className="ws-stat">
            <div className="ws-stat-value">{exCount}</div>
            <div className="ws-stat-label">{t('session.exercises')}</div>
          </div>
          <div className="ws-stat">
            <div className="ws-stat-value">{setsCount}</div>
            <div className="ws-stat-label">{t('session.sets')}</div>
          </div>
          <div className="ws-stat">
            <div className="ws-stat-value">{kcal}</div>
            <div className="ws-stat-label">kcal (est.)</div>
          </div>
        </div>
        <button className="btn btn-primary ws-done-btn" onClick={onClose}>{t('session.done_btn')}</button>
      </div>
    );
  }

  // ── Active session ─────────────────────────────────────────────
  return (
    <div className="workout-session">

      {/* Header */}
      <div className="ws-header">
        <div>
          <div className="ws-label">{t('session.label')}</div>
          <div className="ws-title">{workout.name}</div>
        </div>
        <div className="ws-header-right">
          <span className="ws-elapsed">{fmtTime(elapsed)}</span>
          <button className="ws-exit-btn" onClick={finishWorkout} disabled={finishing}>
            {finishing ? '…' : t('session.finish_btn')}
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="ws-progress-wrap">
        <div className="ws-progress-bar">
          <div className="ws-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <span className="ws-progress-text">
          {t('session.progress_text', { current: exIdx + 1, total: exercises.length, sets_done: totalSetsDone, sets_total: totalSets })}
        </span>
      </div>

      {/* Exercise card */}
      <div className="ws-exercise-card">
        <div className="ws-ex-index">{t('session.exercise_of', { current: exIdx + 1, total: exercises.length })}</div>
        <div className="ws-ex-name">{currentEx.exercise_name}</div>

        <div className="ws-set-row">
          {allSetsInExDone ? (
            <span className="ws-set-badge ws-set-done">{t('session.set_done')}</span>
          ) : (
            <span className="ws-set-badge">
              {t('session.set_progress', { current: setsDoneInCurrent + 1, total: currentEx.sets })}
            </span>
          )}
          <span className="ws-reps-badge">{currentEx.reps_or_duration}</span>
        </div>

        {/* Instructions */}
        <div className="ws-instructions">
          <div className="ws-section-label">{t('session.instructions')}</div>
          <p>{currentEx.instructions}</p>
        </div>

        {/* Common mistakes */}
        {currentEx.common_mistakes && (
          <div className="ws-mistakes">
            <div className="ws-section-label">{t('session.mistakes')}</div>
            <p>{currentEx.common_mistakes}</p>
          </div>
        )}

        {/* Countdown timer (timed exercises only) */}
        {timerSecs != null && (
          <div className="ws-timer-section">
            <div className="ws-countdown">{fmtTime(countdown ?? timerSecs)}</div>
            {!countdownActive ? (
              <button className="ws-timer-btn" onClick={() => { setCountdown(timerSecs); setCountdownActive(true); }}>
                {countdown === 0 ? t('session.timer_again') : t('session.timer_start')}
              </button>
            ) : (
              <button className="ws-timer-btn ws-timer-stop" onClick={() => { setCountdownActive(false); }}>
                {t('session.timer_stop')}
              </button>
            )}
          </div>
        )}

        {/* Video link */}
        {currentEx.video_url && (
          <a className="ws-video-link" href={currentEx.video_url} target="_blank" rel="noopener noreferrer">
            {t('session.video_link')}
          </a>
        )}
      </div>

      {/* Controls */}
      <div className="ws-controls">
        <div className="ws-nav">
          <button className="ws-nav-btn" onClick={() => goToEx(exIdx - 1)} disabled={exIdx === 0}>
            {t('session.prev')}
          </button>
          <button className="ws-nav-btn" onClick={() => goToEx(exIdx + 1)} disabled={exIdx === exercises.length - 1}>
            {t('session.next')}
          </button>
        </div>
        <button
          className={`ws-set-btn${allSetsInExDone ? ' ws-set-btn-done' : ''}`}
          onClick={markSetComplete}
          disabled={allSetsInExDone}
        >
          {allSetsInExDone ? t('session.set_done') : t('session.complete_set')}
        </button>
      </div>

      {/* Exercise nav dots */}
      <div className="ws-ex-dots">
        {exercises.map((ex, i) => {
          const exDone    = (setsDoneInEx[i] || 0) >= ex.sets;
          const isCurrent = i === exIdx;
          return (
            <button
              key={i}
              className={`ws-ex-dot${isCurrent ? ' ws-dot-current' : ''}${exDone ? ' ws-dot-done' : ''}`}
              onClick={() => goToEx(i)}
              title={ex.exercise_name}
            />
          );
        })}
      </div>
    </div>
  );
}

// ── WorkoutCard ───────────────────────────────────────────────────

function WorkoutCard({ workout, breakdown, scheduleTime, token }) {
  const { t } = useLanguage();
  const [sessionActive, setSessionActive] = useState(false);
  const [expanded,      setExpanded]      = useState(false);

  if (sessionActive) {
    return (
      <WorkoutSession
        workout={workout}
        token={token}
        onClose={() => setSessionActive(false)}
      />
    );
  }

  return (
    <div className="workout-action-card">
      <div className="workout-action-header">
        <div>
          <div className="workout-action-label">{t('workout.label')}</div>
          <div className="workout-action-name">{workout.name}</div>
          <div className="workout-action-meta">
            <span className="wa-meta-chip">{scheduleTime}</span>
            <span className="wa-meta-chip">{breakdown.total_minutes} {t('workout.min')}</span>
            <span className="wa-meta-chip">{workout.intensity}</span>
            <span className="wa-meta-chip">{workout.level}</span>
          </div>
        </div>
        <button className="btn-start-workout" onClick={() => setSessionActive(true)}>
          {t('workout.start_btn')}
        </button>
      </div>

      <div className="duration-chips" style={{ marginTop: '0.75rem' }}>
        <span className="duration-chip warmup">{t('workout.warmup')} {breakdown.warmup_minutes} {t('workout.min')}</span>
        <span className="duration-chip main">{t('workout.main')} {breakdown.main_training_minutes} {t('workout.min')}</span>
        <span className="duration-chip cooldown">{t('workout.cooldown')} {breakdown.cooldown_minutes} {t('workout.min')}</span>
        <span className="duration-chip total">{t('workout.total')} {breakdown.total_minutes} {t('workout.min')}</span>
      </div>

      {workout.description && (
        <p className="workout-description">{workout.description}</p>
      )}

      <button className="btn-show-exercises" onClick={() => setExpanded(e => !e)}>
        {expanded ? t('workout.hide_exercises') : t('workout.show_exercises')}
      </button>

      {expanded && (
        <div className="exercise-list" style={{ marginTop: '1rem' }}>
          {workout.exercises.map((ex, i) => (
            <div key={i} className="exercise-item exercise-item-rich">
              <div className="exercise-header">
                <span className="exercise-num">{i + 1}</span>
                <span className="exercise-name-text">{ex.exercise_name}</span>
                <span className="exercise-sets-badge">{ex.sets}× {ex.reps_or_duration}</span>
              </div>
              <div className="exercise-detail-row">
                <span className="exercise-instruction">{ex.instructions}</span>
              </div>
              {ex.common_mistakes && (
                <div className="exercise-mistake-row">
                  <span className="mistake-label">{t('workout.mistake_label')}</span> {ex.common_mistakes}
                </div>
              )}
              <div className="exercise-video-row">
                <a className="exercise-video-btn" href={ex.video_url} target="_blank" rel="noopener noreferrer">
                  {t('workout.video_btn')}
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Location labels come from t('meal.location_*') inside MealDeliveryCard
const LOCATION_OPTIONS = [
  { value: 'buero',     api: 'office'  },
  { value: 'zuhause',   api: 'home'    },
  { value: 'unterwegs', api: 'travel'  },
];

function MealDeliveryCard({ label, meal, deliveryTime, mealType, token }) {
  const { t } = useLanguage();
  const [location, setLocation]   = useState('buero');
  const [loading, setLoading]     = useState(false);
  const [orderId, setOrderId]     = useState(null);
  const [error, setError]         = useState('');

  const handleConfirm = async () => {
    setLoading(true); setError('');
    const apiLocation = LOCATION_OPTIONS.find(o => o.value === location)?.api || 'office';
    try {
      const res = await fetch(`${API}/api/orders/daily-delivery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          meal_id: meal.id,
          meal_slot: mealType,
          delivery_location: apiLocation,
          scheduled_time: deliveryTime,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setError(err.detail || t('meal.error_confirm'));
      } else {
        const data = await res.json();
        setOrderId(data.order_id);
      }
    } catch {
      setError(t('meal.error_connection'));
    } finally {
      setLoading(false);
    }
  };

  const confirmed = !!orderId;

  return (
    <div className={`delivery-card ${confirmed ? 'delivery-confirmed' : ''}`}>
      <div className="delivery-card-top">
        <span className="delivery-meal-type">{label}</span>
        <span className="delivery-time-badge">{deliveryTime}</span>
      </div>

      <div className="meal-partner">{meal.provider}</div>
      <div className="meal-name" style={{ paddingRight: 0 }}>{meal.name}</div>

      <div className="meal-macros" style={{ margin: '0.625rem 0' }}>
        <span className="macro-badge">{meal.calories} kcal</span>
        <span className="macro-badge">P {meal.protein_g}g</span>
        <span className="macro-badge">C {meal.carbs_g}g</span>
        <span className="macro-badge">F {meal.fat_g}g</span>
      </div>

      <div className="delivery-price">{meal.price_eur.toFixed(2)} EUR</div>

      {!confirmed ? (
        <>
          <div className="location-picker">
            {LOCATION_OPTIONS.map(opt => {
              const locLabel = { buero: t('meal.location_office'), zuhause: t('meal.location_home'), unterwegs: t('meal.location_travel') }[opt.value];
              return (
                <button
                  key={opt.value}
                  className={`location-btn ${location === opt.value ? 'active' : ''}`}
                  onClick={() => setLocation(opt.value)}
                  disabled={loading}
                >
                  {locLabel}
                </button>
              );
            })}
          </div>
          {error && <div style={{ fontSize: '0.8rem', color: 'var(--danger)', marginBottom: '0.5rem' }}>{error}</div>}
          <button className="btn-confirm-delivery" onClick={handleConfirm} disabled={loading}>
            {loading ? t('meal.confirming') : t('meal.confirm_btn')}
          </button>
        </>
      ) : (
        <div className="delivery-confirmed-state">
          <span className="delivery-check">✓</span>
          <span>{t('meal.confirmed')} · {{ buero: t('meal.location_office'), zuhause: t('meal.location_home'), unterwegs: t('meal.location_travel') }[location]} · {deliveryTime} · #{orderId}</span>
        </div>
      )}
    </div>
  );
}

// ── CalendarEventsSection ─────────────────────────────────────────

function CalendarEventsSection({ events, onChange }) {
  const { t } = useLanguage();
  const [newTitle,        setNewTitle]        = useState('');
  const [newStart,        setNewStart]        = useState('');
  const [newEnd,          setNewEnd]          = useState('');
  const [selectedPreset,  setSelectedPreset]  = useState(null);

  const canAdd = newTitle.trim() && newStart && newEnd && newStart < newEnd;

  const addEvent = () => {
    if (!canAdd) return;
    onChange([...events, { title: newTitle.trim(), start_time: newStart, end_time: newEnd }]);
    setNewTitle(''); setNewStart(''); setNewEnd('');
    setSelectedPreset(null);
  };

  const removeEvent = (idx) => onChange(events.filter((_, i) => i !== idx));

  const selectPreset = (id, evs) => { setSelectedPreset(id); onChange(evs); };
  const clearAll     = ()        => { setSelectedPreset(null); onChange([]); };

  const dayLoad = calcDayLoad(events);
  const aiAdj   = calcAIAdjustments(events, t);

  const LOAD_CLS = { low: 'cal-load-low', medium: 'cal-load-medium', high: 'cal-load-high' };
  const LOAD_LABEL = { low: t('cal.load_low'), medium: t('cal.load_medium'), high: t('cal.load_high') };

  // Preset definitions: id → { labelKey, events }
  const PRESETS = [
    { id: 'entspannt',      labelKey: 'relaxed',  events: CALENDAR_PRESET_EVENTS.entspannt      },
    { id: 'meetings',       labelKey: 'meetings', events: CALENDAR_PRESET_EVENTS.meetings       },
    { id: 'vollerKalender', labelKey: 'full',     events: CALENDAR_PRESET_EVENTS.vollerKalender },
    { id: 'reisetag',       labelKey: 'travel',   events: CALENDAR_PRESET_EVENTS.reisetag       },
  ];

  return (
    <div className="cal-section">

      {/* ── Header ── */}
      <div className="cal-section-header">
        <div className="cal-section-title">{t('cal.section_title')}</div>
        <div className="cal-section-sub">{t('cal.section_sub')}</div>
        {events.length > 0 && (
          <span className={`cal-day-load ${LOAD_CLS[dayLoad]}`}>
            {LOAD_LABEL[dayLoad]}
          </span>
        )}
      </div>

      {/* ── Presets ── */}
      <div className="cal-presets">
        <button className="cal-preset-btn cal-preset-clear" onClick={clearAll}>
          {t('calendar_presets.clear')}
        </button>
        {PRESETS.map(p => (
          <button
            key={p.id}
            className={`cal-preset-btn ${selectedPreset === p.id ? 'cal-preset-active' : ''}`}
            onClick={() => selectPreset(p.id, p.events)}
          >
            {t(`calendar_presets.${p.labelKey}`)}
          </button>
        ))}
      </div>

      {/* ── Event list ── */}
      {events.length > 0 && (
        <div className="cal-events-list">
          {events.map((ev, i) => (
            <div key={i} className="cal-event-item">
              <span className="cal-event-title">{ev.title}</span>
              <span className="cal-event-time">{ev.start_time} – {ev.end_time}</span>
              <button className="cal-event-remove" onClick={() => removeEvent(i)} title={t('cal.remove_event')}>×</button>
            </div>
          ))}
        </div>
      )}

      {/* ── AI Adjustment Card ── */}
      {aiAdj && (
        <div className="cal-ai-card">
          <div className="cal-ai-card-header">
            <span>🤖</span>
            <span className="cal-ai-card-title">{t('cal.ai_adjustments')}</span>
          </div>
          <div className="cal-ai-scenario">{aiAdj.scenario}</div>
          <div className="cal-ai-adj-label">{t('cal.ai_changes')}</div>
          <div className="cal-ai-adjustments">
            {aiAdj.adjustments.map((adj, i) => (
              <div key={i} className="cal-ai-adj-item">
                <span className="cal-ai-adj-check">✓</span>
                <span>{adj}</span>
              </div>
            ))}
          </div>

          {/* Before / After */}
          <div className="cal-ba-compare">
            <div className="cal-ba-col">
              <div className="cal-ba-col-label">{t('cal.without')}</div>
              <div className="cal-ba-item">
                <span className="cal-ba-icon">🏋️</span>
                <div>
                  <div className="cal-ba-name">{t('cal.workout')}</div>
                  <div className="cal-ba-val">55 min</div>
                </div>
              </div>
              <div className="cal-ba-item">
                <span className="cal-ba-icon">🌅</span>
                <div>
                  <div className="cal-ba-name">{t('cal.lunch')}</div>
                  <div className="cal-ba-val">12:30</div>
                </div>
              </div>
            </div>
            <div className="cal-ba-arrow">→</div>
            <div className="cal-ba-col cal-ba-after">
              <div className="cal-ba-col-label">{t('cal.with_ai')}</div>
              <div className="cal-ba-item">
                <span className="cal-ba-icon">🏋️</span>
                <div>
                  <div className="cal-ba-name">{t('cal.workout')}</div>
                  <div className={`cal-ba-val ${aiAdj.workoutAfter !== '55 min' ? 'cal-ba-changed' : ''}`}>{aiAdj.workoutAfter}</div>
                </div>
              </div>
              <div className="cal-ba-item">
                <span className="cal-ba-icon">🌅</span>
                <div>
                  <div className="cal-ba-name">{t('cal.lunch')}</div>
                  <div className={`cal-ba-val ${aiAdj.lunchAfter !== '12:30' ? 'cal-ba-changed' : ''}`}>{aiAdj.lunchAfter}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Add event form ── */}
      <div className="cal-add-form-wrap">
        <div className="cal-add-form-label">{t('cal.add_event')}</div>
        <div className="cal-add-form">
          <input
            type="text"
            placeholder={t('cal.event_placeholder')}
            value={newTitle}
            onChange={e => setNewTitle(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && addEvent()}
          />
          <input type="time" value={newStart} onChange={e => setNewStart(e.target.value)} />
          <input type="time" value={newEnd}   onChange={e => setNewEnd(e.target.value)}   />
          <button className="cal-add-btn" onClick={addEvent} disabled={!canAdd}>
            {t('cal.add_btn')}
          </button>
        </div>
      </div>

      {/* ── Google Calendar CTA (Phase 2 placeholder) ── */}
      <div className="cal-gcal-cta">
        <div className="cal-gcal-icon">🔗</div>
        <div className="cal-gcal-text">
          <div className="cal-gcal-title">{t('cal.gcal_title')}</div>
          <div className="cal-gcal-sub">{t('cal.gcal_sub')}</div>
        </div>
        <button className="cal-gcal-btn" disabled>{t('cal.gcal_btn')}</button>
      </div>

    </div>
  );
}

// ── StepIndicator ─────────────────────────────────────────────────

function StepIndicator({ step }) {
  const { t } = useLanguage();
  const steps = t('steps');
  return (
    <div className="steps">
      {steps.map((label, i) => {
        const num    = i + 1;
        const active = num === step;
        const done   = num < step;
        return (
          <div key={label} className={`step-item ${active ? 'active' : ''} ${done ? 'done' : ''}`}>
            <div className="step-dot">{done ? '✓' : num}</div>
            <div className="step-label">{label}</div>
          </div>
        );
      })}
    </div>
  );
}

// ── LanguageSelectionScreen ───────────────────────────────────────

function LanguageSelectionScreen({ onSelect }) {
  const { t } = useLanguage();
  return (
    <div className="lang-select-screen">
      <div className="lang-select-card">
        <div className="lang-select-title">{t('lang_select.title')}</div>
        <div className="lang-select-sub">{t('lang_select.sub')}</div>
        <div className="lang-select-options">
          <button className="lang-select-btn" onClick={() => onSelect('de')}>
            <span className="lang-select-flag">🇩🇪</span>
            <span className="lang-select-label">{t('lang_select.de')}</span>
          </button>
          <button className="lang-select-btn" onClick={() => onSelect('en')}>
            <span className="lang-select-flag">🇬🇧</span>
            <span className="lang-select-label">{t('lang_select.en')}</span>
          </button>
          <button className="lang-select-btn lang-select-btn-auto" onClick={() => onSelect('auto')}>
            <span className="lang-select-flag">🌐</span>
            <span className="lang-select-label">{t('lang_select.auto')}</span>
            <span className="lang-select-auto-sub">{t('lang_select.auto_sub')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ── AuthScreen ────────────────────────────────────────────────────

function AuthScreen({ onAuth }) {
  const { t } = useLanguage();
  const [mode, setMode]     = useState('login');
  const [form, setForm]     = useState({ name: '', email: '', password: '' });
  const [error, setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async () => {
    setLoading(true); setError('');
    const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
    const body = mode === 'login'
      ? { email: form.email, password: form.password }
      : { name: form.name, email: form.email, password: form.password };
    try {
      const res    = await fetch(`${API}${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const result = await res.json();
      if (res.ok) { onAuth(result.access_token, result.user); }
      else        { setError(result.detail || t('auth.error_generic')); }
    } catch { setError(t('auth.error_connection')); }
    finally { setLoading(false); }
  };

  const switchMode = (next) => { setMode(next); setError(''); };
  const isDisabled = loading || !form.email || !form.password || (mode === 'register' && !form.name);

  return (
    <main className="main">
      <div className="card" style={{ maxWidth: 420, margin: '0 auto' }}>
        <div className="step-heading">
          <h2>{mode === 'login' ? t('auth.welcome_back') : t('auth.create_account')}</h2>
          <p>{mode === 'login' ? t('auth.login_sub') : t('auth.register_sub')}</p>
        </div>
        {mode === 'register' && (
          <div className="form-group">
            <label>{t('auth.first_name')}</label>
            <input name="name" value={form.name} onChange={handleChange} placeholder="e.g. Max" />
          </div>
        )}
        <div className="form-group">
          <label>{t('auth.email')}</label>
          <input name="email" type="email" value={form.email} onChange={handleChange} placeholder={t('auth.email_placeholder')} />
        </div>
        <div className="form-group">
          <label>{t('auth.password')}</label>
          <input name="password" type="password" value={form.password} onChange={handleChange} placeholder={t('auth.password_hint')} />
        </div>
        {error && <div className="auth-error">{error}</div>}
        <button className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} onClick={handleSubmit} disabled={isDisabled}>
          {loading ? '...' : mode === 'login' ? t('auth.login') : t('auth.register')}
        </button>
        <div className="auth-toggle">
          {mode === 'login'
            ? (<>{t('auth.no_account')}{' '}<button onClick={() => switchMode('register')}>{t('auth.register')}</button></>)
            : (<>{t('auth.has_account')}{' '}<button onClick={() => switchMode('login')}>{t('auth.login')}</button></>)}
        </div>
      </div>
    </main>
  );
}

// ── App ───────────────────────────────────────────────────────────

export default function App() {
  const { t, language, setLanguage } = useLanguage();

  // Part 3: First-launch language detection
  const [showLangSelect, setShowLangSelect] = useState(() => resolveInitialLanguage() === null);

  const handleLangSelect = (lang) => {
    persistLanguage(lang);
    setLanguage(lang);
    setShowLangSelect(false);
  };

  const [token, setToken]       = useState(() => localStorage.getItem('nurture_token'));
  const [authUser, setAuthUser] = useState(() => {
    const saved = localStorage.getItem('nurture_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [step, setStep] = useState(1);

  const [profile, setProfile] = useState({
    name:    authUser?.name || '',
    gender:  '',
    alter:   '',
    gewicht: '',
    ziel:        '',
    ernaehrung:  '',
    supplements: false,
    level:       '',
    training_days: '',
    equipment:     '',
    sleep_hours:                       '',
    stress_level:                      5,
    meetings_count:                    '',
    available_training_window_minutes: '',
    cycle_tracking_enabled:  false,
    last_period_start_date:  '',
    average_cycle_length:    28,
    average_period_length:   5,
    profession: '',
  });

  const [painAreas, setPainAreas] = useState([]);   // [{area, severity}]
  const [calendarEvents, setCalendarEvents] = useState([]);

  const [results,    setResults]    = useState(null);
  const [generating, setGenerating] = useState(false);
  const [genError,   setGenError]   = useState('');

  const [selectedSkus,      setSelectedSkus]      = useState(new Set());
  const [orderConfirmation,  setOrderConfirmation] = useState(null);
  const [orderLoading,       setOrderLoading]      = useState(false);
  const [adherenceData,      setAdherenceData]     = useState(null);
  const [learningData,       setLearningData]      = useState(null);
  const [preferenceData,     setPreferenceData]    = useState(null);
  const [progressData,       setProgressData]      = useState(null);

  // ── Auth ───────────────────────────────────────────────────────

  const handleAuth = (newToken, user) => {
    localStorage.setItem('nurture_token', newToken);
    localStorage.setItem('nurture_user', JSON.stringify(user));
    setToken(newToken);
    setAuthUser(user);
  };

  const handleLogout = () => {
    localStorage.removeItem('nurture_token');
    localStorage.removeItem('nurture_user');
    setToken(null); setAuthUser(null);
    setStep(1); setResults(null);
    setSelectedSkus(new Set()); setOrderConfirmation(null);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setProfile(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  // ── Dashboard refresh ──────────────────────────────────────────

  const refreshDashboard = (userId) => {
    fetch(`${API}/api/users/${encodeURIComponent(userId)}/dashboard`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setAdherenceData(d); })
      .catch(() => {});
    fetch(`${API}/api/users/${encodeURIComponent(userId)}/learning-insights`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setLearningData(d); })
      .catch(() => {});
    fetch(`${API}/api/users/${encodeURIComponent(userId)}/preference-insights`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setPreferenceData(d); })
      .catch(() => {});
  };

  const refreshProgressDashboard = (userId) => {
    const enc = encodeURIComponent(userId);
    Promise.all([
      fetch(`${API}/api/users/${enc}/outcome-trends`),
      fetch(`${API}/api/users/${enc}/outcome-insights`),
      fetch(`${API}/api/users/${enc}/decision-effectiveness`),
    ])
      .then(([r1, r2, r3]) => Promise.all([
        r1.ok ? r1.json() : null,
        r2.ok ? r2.json() : null,
        r3.ok ? r3.json() : null,
      ]))
      .then(([trends, insights, effectiveness]) => {
        setProgressData({ trends, insights, effectiveness });
      })
      .catch(() => {});
  };

  // ── Generate ───────────────────────────────────────────────────

  const handleGenerate = async () => {
    setGenerating(true); setGenError('');
    setResults(null); setSelectedSkus(new Set()); setOrderConfirmation(null);

    const authHeaders = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };

    const cycleProfile = profile.gender === 'female' ? {
      gender:                 'female',
      cycle_tracking_enabled: profile.cycle_tracking_enabled,
      last_period_start_date: profile.cycle_tracking_enabled && profile.last_period_start_date ? profile.last_period_start_date : null,
      average_cycle_length:   parseInt(profile.average_cycle_length) || 28,
      average_period_length:  parseInt(profile.average_period_length) || 5,
    } : null;

    const windowMinutes = profile.available_training_window_minutes !== ''
      ? parseInt(profile.available_training_window_minutes) : null;

    try {
      const langPayload = languagePayload(language);

      const [planRes, dailyRes] = await Promise.all([
        fetch(`${API}/formdata`, {
          method: 'POST', headers: authHeaders,
          body: JSON.stringify({
            name: profile.name, geschlecht: GENDER_TO_GESCHLECHT[profile.gender],
            alter: parseInt(profile.alter), gewicht: parseInt(profile.gewicht),
            ziel: profile.ziel, ernaehrung: profile.ernaehrung,
            supplements: profile.supplements, level: profile.level,
            training_days: parseInt(profile.training_days), equipment: profile.equipment,
            ...langPayload,
          }),
        }),
        fetch(`${API}/api/health-autopilot/daily-decision`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_profile: {
              name: profile.name,
              ziel: profile.ziel,
              ernaehrung: profile.ernaehrung,
              level: profile.level,
              cycle_profile: cycleProfile,
              profession: profile.profession || null,
              pain_areas: painAreas.length > 0 ? painAreas : [],
            },
            daily_context: {
              sleep_hours: parseFloat(profile.sleep_hours),
              stress_level: parseInt(profile.stress_level),
              meetings_count: parseInt(profile.meetings_count),
              available_training_window_minutes: windowMinutes,
              calendar_events: calendarEvents,
            },
            ...langPayload,
          }),
        }),
      ]);

      if (planRes.status === 401) { handleLogout(); return; }

      const planData  = await planRes.json();
      const dailyData = await dailyRes.json();

      if (planData.status === 'ok' && dailyRes.ok) {
        setResults({ planText: planData.plan, pdfLink: `${API}${planData.pdf_url}`, matchedMeals: planData.matched_meals || [], dailyResult: dailyData });
        setStep('results');
        refreshDashboard(profile.name);
        refreshProgressDashboard(profile.name);
      } else {
        setGenError(planData.status !== 'ok'
          ? t('errors.week_plan') + (planData.message || t('errors.unknown'))
          : t('errors.daily_plan') + (dailyData.detail || t('errors.unknown')));
      }
    } catch { setGenError(t('errors.connection')); }
    finally { setGenerating(false); }
  };

  // ── Order ──────────────────────────────────────────────────────

  const toggleMeal = (id) => {
    setSelectedSkus(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };

  const handleOrder = async () => {
    if (selectedSkus.size === 0) return;
    setOrderLoading(true); setOrderConfirmation(null);
    const authHeaders = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };
    try {
      const res    = await fetch(`${API}/order`, { method: 'POST', headers: authHeaders, body: JSON.stringify({ user_name: profile.name, meal_ids: Array.from(selectedSkus) }) });
      if (res.status === 401) { handleLogout(); return; }
      const result = await res.json();
      if (result.status === 'ok') { setOrderConfirmation(result); setSelectedSkus(new Set()); }
      else { alert(t('ordering.order_error') + result.detail); }
    } catch { alert(t('ordering.order_error_connection')); }
    finally { setOrderLoading(false); }
  };

  const handleRestart = () => {
    setStep(1); setResults(null); setSelectedSkus(new Set());
    setAdherenceData(null); setProgressData(null); setLearningData(null); setPreferenceData(null);
    setOrderConfirmation(null); setCalendarEvents([]); setPainAreas([]);
  };

  const step1Valid = profile.name && profile.gender && profile.alter && profile.gewicht;
  const step2Valid = profile.ziel && profile.ernaehrung && profile.level;
  const step3Valid = profile.training_days && profile.sleep_hours !== '' && profile.meetings_count !== '';

  const selectedMeals = results ? results.matchedMeals.filter(m => selectedSkus.has(m.id)) : [];
  const cartTotal     = selectedMeals.reduce((sum, m) => sum + m.price_eur, 0);

  // ── Render ─────────────────────────────────────────────────────

  // Part 2: First-launch language selection
  if (showLangSelect) {
    return <LanguageSelectionScreen onSelect={handleLangSelect} />;
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div className="logo">Nurture<span>AI</span></div>
          <div className="tagline">{t('header.tagline')}</div>
          <div className="header-right">
            {/* Part 9: Language switcher */}
            <div className="lang-switcher">
              <button
                className={`lang-btn ${language === 'de' ? 'lang-btn-active' : ''}`}
                onClick={() => setLanguage('de')}
              >🇩🇪</button>
              <button
                className={`lang-btn ${language === 'en' ? 'lang-btn-active' : ''}`}
                onClick={() => setLanguage('en')}
              >🇬🇧</button>
            </div>
            {token && authUser && (
              <div className="header-user">
                <span>{authUser.name}</span>
                <button className="btn btn-ghost" style={{ padding: '0.4rem 0.875rem', fontSize: '0.825rem' }} onClick={handleLogout}>
                  {t('auth.logout')}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {!token ? (
        <AuthScreen onAuth={handleAuth} />
      ) : (
        <main className="main">

          {/* Generating spinner */}
          {generating && (
            <div className="card">
              <div className="spinner-wrapper" style={{ padding: '4rem 1rem' }}>
                <div className="spinner" />
                <div style={{ textAlign: 'center' }}>
                  <strong>{t('generating.title')}</strong>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                    {t('generating.sub')}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── Form steps 1–3 ── */}
          {!generating && step !== 'results' && (
            <div className="card">
              <StepIndicator step={step} />

              {step === 1 && (
                <>
                  <div className="step-heading">
                    <h2>{t('step1.title')}</h2>
                    <p>{t('step1.sub')}</p>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>{t('step1.name')}</label>
                      <input name="name" value={profile.name} onChange={handleChange} placeholder={t('step1.name_placeholder')} />
                    </div>
                    <div className="form-group">
                      <label>{t('step1.gender')}</label>
                      <select name="gender" value={profile.gender} onChange={handleChange}>
                        <option value="">{t('step1.gender_default')}</option>
                        <option value="male">{t('step1.gender_male')}</option>
                        <option value="female">{t('step1.gender_female')}</option>
                        <option value="other">{t('step1.gender_other')}</option>
                      </select>
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>{t('step1.age')}</label>
                      <input name="alter" type="number" value={profile.alter} onChange={handleChange} placeholder={t('step1.age_placeholder')} />
                    </div>
                    <div className="form-group">
                      <label>{t('step1.weight')}</label>
                      <input name="gewicht" type="number" value={profile.gewicht} onChange={handleChange} placeholder={t('step1.weight_placeholder')} />
                    </div>
                  </div>
                  <div className="form-group" style={{ marginTop: '1.25rem' }}>
                    <label>{t('step1.profession')} <span className="form-optional">{t('step1.profession_optional')}</span></label>
                    <select name="profession" value={profile.profession} onChange={handleChange}>
                      <option value="">{t('step1.profession_default')}</option>
                      {PROFESSION_OPTIONS.map(p => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group" style={{ marginTop: '1rem' }}>
                    <label>{t('step1.pain_areas')} <span className="form-optional">{t('step1.pain_optional')}</span></label>
                    <PainAreaSelector selectedAreas={painAreas} onChange={setPainAreas} />
                  </div>

                  <div className="form-actions">
                    <span />
                    <button className="btn btn-primary" onClick={() => setStep(2)} disabled={!step1Valid}>{t('step1.next')}</button>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="step-heading">
                    <h2>{t('step2.title')}</h2>
                    <p>{t('step2.sub')}</p>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>{t('step2.goal')}</label>
                      <select name="ziel" value={profile.ziel} onChange={handleChange}>
                        <option value="">{t('step2.goal_default')}</option>
                        <option value="Muskelaufbau">{t('step2.goal_muscle')}</option>
                        <option value="Fettabbau">{t('step2.goal_fat')}</option>
                        <option value="Gesund bleiben">{t('step2.goal_health')}</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>{t('step2.diet')}</label>
                      <select name="ernaehrung" value={profile.ernaehrung} onChange={handleChange}>
                        <option value="">{t('step2.diet_default')}</option>
                        <option value="Mischkost">{t('step2.diet_mixed')}</option>
                        <option value="Vegan">{t('step2.diet_vegan')}</option>
                        <option value="Vegetarisch">{t('step2.diet_vegetarian')}</option>
                        <option value="Halal">{t('step2.diet_halal')}</option>
                      </select>
                    </div>
                  </div>
                  <div className="form-group">
                    <label>{t('step2.level')}</label>
                    <select name="level" value={profile.level} onChange={handleChange}>
                      <option value="">{t('step2.level_default')}</option>
                      <option value="Einsteiger">{t('step2.level_beginner')}</option>
                      <option value="Fortgeschrittene">{t('step2.level_intermediate')}</option>
                      <option value="Advanced">{t('step2.level_advanced')}</option>
                    </select>
                  </div>
                  <label className="checkbox-group">
                    <input type="checkbox" name="supplements" checked={profile.supplements} onChange={handleChange} />
                    <span>{t('step2.supplements')}</span>
                  </label>
                  <div className="form-actions">
                    <button className="btn btn-ghost" onClick={() => setStep(1)}>{t('step2.back')}</button>
                    <button className="btn btn-primary" onClick={() => setStep(3)} disabled={!step2Valid}>{t('step2.next')}</button>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div className="step-heading">
                    <h2>{t('step3.title')}</h2>
                    <p>{t('step3.sub')}</p>
                  </div>

                  <div className="form-section-label">{t('step3.section_training')}</div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>{t('step3.training_days')}</label>
                      <select name="training_days" value={profile.training_days} onChange={handleChange}>
                        <option value="">{t('step3.training_default')}</option>
                        {[1, 2, 3, 4, 5, 6].map(n => (<option key={n} value={n}>{n}{t('step3.training_unit')}</option>))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>{t('step3.equipment')}</label>
                      <input name="equipment" value={profile.equipment} onChange={handleChange} placeholder={t('step3.equipment_placeholder')} />
                    </div>
                  </div>

                  <div className="form-section-label" style={{ marginTop: '1.25rem' }}>{t('step3.section_today')}</div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>{t('step3.sleep_hours')}</label>
                      <input name="sleep_hours" type="number" min="0" max="24" step="0.5" value={profile.sleep_hours} onChange={handleChange} placeholder={t('step3.sleep_placeholder')} />
                    </div>
                    <div className="form-group">
                      <label>{t('step3.meetings')}</label>
                      <input name="meetings_count" type="number" min="0" value={profile.meetings_count} onChange={handleChange} placeholder={t('step3.meetings_placeholder')} />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>{t('step3.window')}</label>
                      <input name="available_training_window_minutes" type="number" min="5" max="240" value={profile.available_training_window_minutes} onChange={handleChange} placeholder={t('step3.window_placeholder')} />
                    </div>
                    <div className="form-group" />
                  </div>
                  <div className="form-group">
                    <label>{t('step3.stress')} &mdash; <strong style={{ color: 'var(--primary)' }}>{profile.stress_level}/10</strong></label>
                    <input type="range" name="stress_level" min="1" max="10" value={profile.stress_level} onChange={handleChange} className="stress-slider" />
                    <div className="stress-labels"><span>{t('step3.stress_low')}</span><span>{t('step3.stress_high')}</span></div>
                  </div>

                  <div className="form-section-label" style={{ marginTop: '1.25rem' }}>{t('step3.section_calendar')}</div>
                  <CalendarEventsSection events={calendarEvents} onChange={setCalendarEvents} />

                  {profile.gender === 'female' && (
                    <div className="cycle-section">
                      <div className="cycle-section-title">{t('step3.cycle_title')}</div>
                      <label className="checkbox-group" style={{ marginBottom: '0.75rem' }}>
                        <input type="checkbox" name="cycle_tracking_enabled" checked={profile.cycle_tracking_enabled} onChange={handleChange} />
                        <span>{t('step3.cycle_include')}</span>
                      </label>
                      {profile.cycle_tracking_enabled && (
                        <>
                          <div className="form-row">
                            <div className="form-group">
                              <label>{t('step3.period_start')}</label>
                              <input type="date" name="last_period_start_date" value={profile.last_period_start_date} onChange={handleChange} />
                            </div>
                            <div className="form-group">
                              <label>{t('step3.cycle_length')}</label>
                              <input type="number" name="average_cycle_length" min="21" max="45" value={profile.average_cycle_length} onChange={handleChange} />
                            </div>
                          </div>
                          <div className="form-row">
                            <div className="form-group">
                              <label>{t('step3.period_length')}</label>
                              <input type="number" name="average_period_length" min="1" max="10" value={profile.average_period_length} onChange={handleChange} />
                            </div>
                            <div className="form-group" />
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {genError && <div className="auth-error" style={{ marginTop: '1rem' }}>{genError}</div>}

                  <div className="form-actions">
                    <button className="btn btn-ghost" onClick={() => setStep(2)}>{t('step3.back')}</button>
                    <button className="btn btn-primary" onClick={handleGenerate} disabled={!step3Valid}>
                      {t('step3.generate')}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── Results ── */}
          {!generating && step === 'results' && results && (() => {
            const dr = results.dailyResult;
            const cyclePhase    = dr?.cycle_phase?.phase;
            const scheduleItems = dr?.schedule || [];
            const workoutTime   = dr?.workout_time          || '18:00';
            const lunchTime     = dr?.lunch_delivery_time   || '12:30';
            const dinnerTime    = dr?.dinner_delivery_time  || '19:30';

            return (
              <>
                {/* Results bar */}
                <div className="results-bar">
                  <div className="results-bar-info">
                    <span className="results-bar-name">{profile.name}</span>
                    <span className="results-bar-meta">
                      {t(`gender_labels.${profile.gender}`)} · {profile.ziel} · {profile.ernaehrung} · {profile.level}
                      &nbsp;·&nbsp; {profile.sleep_hours}h {t('results_bar.sleep')} · {t('results_bar.stress')} {profile.stress_level}/10
                    </span>
                  </div>
                  <button className="btn btn-ghost" style={{ fontSize: '0.825rem', padding: '0.35rem 0.875rem', whiteSpace: 'nowrap' }} onClick={handleRestart}>
                    {t('results_bar.restart')}
                  </button>
                </div>

                {/* ══ 1. TODAY'S MISSION HERO ══ */}
                {dr && <TodayMissionHero dr={dr} profile={profile} adherenceData={adherenceData} />}

                {/* Goal Progress KPI */}
                <GoalProgressKPI adherenceData={adherenceData} />

                {/* ══ 2. TODAY'S ACTIONS ══ */}
                {dr && (
                  <div className="ai-command-center">
                    <div className="ai-actions-section">
                      <div className="ai-actions-eyebrow">Today's Actions</div>

                      <ScheduleTimeline schedule={scheduleItems} />

                      {/* Cycle phase — shown inline with actions */}
                      {cyclePhase && cyclePhase !== 'unknown' && (
                        <CyclePhasePanel phase={cyclePhase} />
                      )}

                      {/* Schedule warnings */}
                      {dr.schedule_warnings?.length > 0 && (
                        <div className="schedule-warnings">
                          {dr.schedule_warnings.map((w, i) => (
                            <div key={i} className="schedule-warning-item">{w}</div>
                          ))}
                        </div>
                      )}

                      {/* Workout */}
                      {dr.selected_workout && (
                        <>
                          <AdaptiveWorkoutBridgeCard bridge={dr.workout_bridge} />
                          <AIWorkoutCard
                            workout={dr.selected_workout}
                            breakdown={dr.workout_duration_breakdown}
                            scheduleTime={workoutTime}
                            token={token}
                            dr={dr}
                          />
                          <AIFeedback
                            type="workout"
                            userId={profile.name}
                            workoutType={dr.selected_workout?.workout_type}
                            date={dr.date}
                          />
                        </>
                      )}

                      {/* Meals */}
                      <div className="cmd-meals-section">
                        <div className="cmd-meals-label">{t('actions.meals_label')}</div>
                        <div className="cmd-meals-grid">
                          {dr.selected_lunch && (
                            <AIMealDeliveryCard
                              label={t('actions.lunch')}
                              meal={dr.selected_lunch}
                              deliveryTime={lunchTime}
                              mealType="lunch"
                              token={token}
                              dr={dr}
                              goal={profile.ziel}
                            />
                          )}
                          {dr.selected_dinner && (
                            <AIMealDeliveryCard
                              label={t('actions.dinner')}
                              meal={dr.selected_dinner}
                              deliveryTime={dinnerTime}
                              mealType="dinner"
                              token={token}
                              dr={dr}
                              goal={profile.ziel}
                            />
                          )}
                        </div>
                        <AIFeedback
                          type="meal"
                          userId={profile.name}
                          mealId={dr.selected_lunch?.id || dr.selected_dinner?.id || 'meal'}
                          mealName={dr.selected_lunch?.name || dr.selected_dinner?.name}
                          mealProvider={dr.selected_lunch?.provider || dr.selected_dinner?.provider}
                          mealCategory={dr.selected_lunch?.diet_tags?.[0] || dr.selected_dinner?.diet_tags?.[0]}
                          date={dr.date}
                        />
                      </div>

                      {/* Outcome Tracker (gamified) */}
                      {dr.record_id && (
                        <OutcomeTracker
                          recordId={dr.record_id}
                          recommendedDuration={dr.workout_duration_breakdown?.total_minutes ?? 45}
                          onSubmitted={() => refreshDashboard(profile.name)}
                        />
                      )}
                    </div>
                  </div>
                )}

                {/* ══ 3. WHY THE AI CHOSE THIS ══ */}
                {dr && (
                  <CollapsibleSection title="Why The AI Chose This" icon="💡" eyebrow="Explanation">
                    <AIReasoningCard dr={dr} profile={profile} />
                    {dr.why_this_matters && (
                      <CausalChainCard
                        data={dr.why_this_matters}
                        profession={dr.occupation_profile?.profession_display}
                        dr={dr}
                      />
                    )}
                  </CollapsibleSection>
                )}

                {/* ══ 4. AI LEARNING & PREFERENCES ══ */}
                <CollapsibleSection title="AI Learning &amp; Preferences" icon="🧠" eyebrow="Personalization">
                  <div className="ai-panels-row">
                    <AIMemoryPanel adherenceData={adherenceData} />
                    <AIPersonalizationJourney adherenceData={adherenceData} />
                  </div>
                  <PersonalLearningPanel learningData={learningData} />
                  <PreferenceInsightsPanel preferenceData={preferenceData} />
                </CollapsibleSection>

                {/* ══ 5. PROGRESS & CONSISTENCY ══ */}
                <CollapsibleSection title="Progress &amp; Consistency" icon="📈" eyebrow="Tracking">
                  <AutopilotScore adherenceData={adherenceData} />
                  <AdherenceDashboard data={adherenceData} />
                  <ProgressDashboard
                    userId={profile.name}
                    data={progressData}
                    onCheckinSubmit={() => refreshProgressDashboard(profile.name)}
                  />
                </CollapsibleSection>

                {/* ══ 6. WEEKLY PLAN ══ */}
                <CollapsibleSection title="Weekly Plan" icon="📋" eyebrow="Your Plan">
                  <WeeklySnapshot
                    planText={results.planText}
                    pdfLink={results.pdfLink}
                    profile={profile}
                  />
                </CollapsibleSection>

                {/* ══ 7. ADVANCED HEALTH DETAILS ══ */}
                {dr && (dr.health_advisor_message || dr.occupation_profile || dr.health_priorities?.length > 0) && (
                  <CollapsibleSection title="Advanced Health Details" icon="⚕" eyebrow="Health Intelligence">
                    {(dr.health_advisor_message || dr.occupation_profile) && (
                      <AIHealthSummaryCard
                        message={dr.health_advisor_message}
                        profession={dr.occupation_profile?.profession_display}
                        occProfile={dr.occupation_profile}
                        priorities={dr.health_priorities}
                        painAreas={painAreas}
                      />
                    )}
                    {dr.health_priorities?.length > 0 && (
                      <HealthPriorityVisual priorities={dr.health_priorities} />
                    )}
                  </CollapsibleSection>
                )}

                {/* ══ MEAL ORDERING ══ */}
                {results.matchedMeals.length > 0 && (
                  <div className="weekly-plan-section">
                    <div className="weekly-plan-eyebrow">{t('ordering.eyebrow')}</div>
                    <div className="section-subtitle" style={{ marginBottom: '1rem' }}>
                      {t('ordering.sub')}
                    </div>
                    <div className="meals-grid">
                      {results.matchedMeals.map((meal) => {
                        const selected = selectedSkus.has(meal.id);
                        return (
                          <div key={meal.id} className={`meal-card ${selected ? 'selected' : ''}`} onClick={() => toggleMeal(meal.id)}>
                            {selected && <div className="meal-check">✓</div>}
                            <div className="meal-partner">{meal.provider}</div>
                            <div className="meal-name">{meal.name}</div>
                            <div className="meal-macros">
                              <span className="macro-badge">{meal.calories} kcal</span>
                              <span className="macro-badge">P {meal.protein_g}g</span>
                              <span className="macro-badge">C {meal.carbs_g}g</span>
                              <span className="macro-badge">F {meal.fat_g}g</span>
                            </div>
                            <div className="meal-footer">
                              <span className="meal-price">{meal.price_eur.toFixed(2)} EUR</span>
                              <span className="meal-sku">{meal.id}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {selectedSkus.size > 0 && (
                      <div className="cart-bar">
                        <div className="cart-summary">
                          <div className="cart-count">{t('ordering.selected', { n: selectedSkus.size, suffix: selectedSkus.size > 1 ? t('ordering.selected_suffix_many') : t('ordering.selected_suffix_one') })}</div>
                          <div className="cart-total">{t('ordering.total')} <strong>{cartTotal.toFixed(2)} EUR</strong></div>
                        </div>
                        <button className="btn btn-order" onClick={handleOrder} disabled={orderLoading}>
                          {orderLoading ? t('ordering.ordering') : t('ordering.order_btn')}
                        </button>
                      </div>
                    )}

                    {orderConfirmation && (
                      <div className="order-confirm">
                        <div className="order-confirm-title">{t('ordering.confirm_title')}</div>
                        <div className="order-confirm-id">{t('ordering.confirm_id')} <strong>{orderConfirmation.order_id}</strong></div>
                        <ul className="order-items">
                          {orderConfirmation.ordered_meals.map(m => (
                            <li key={m.id}>
                              <span>{m.name}<span className="order-partner"> · {m.provider}</span></span>
                              <span>{m.price_eur.toFixed(2)} EUR</span>
                            </li>
                          ))}
                        </ul>
                        <div className="order-total">{t('ordering.total_label')} {orderConfirmation.total_price_eur.toFixed(2)} EUR</div>
                      </div>
                    )}
                  </div>
                )}
              </>
            );
          })()}

        </main>
      )}
    </div>
  );
}
