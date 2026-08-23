// English translations
const en = {
  // ── Steps ──────────────────────────────────────────────────────
  steps: ['Profile', 'Goals', 'Training & Today'],

  // ── Day types ──────────────────────────────────────────────────
  day_labels: {
    recovery:    'Recovery',
    performance: 'Performance',
    normal:      'Normal',
  },

  // ── Cycle phase ────────────────────────────────────────────────
  cycle_phase_labels: {
    menstruation: 'Menstruation',
    follicular:   'Follicular Phase',
    ovulation:    'Ovulation',
    luteal:       'Luteal Phase',
  },
  cycle_phase_explanations: {
    menstruation: 'Lower intensity recommended. Focus on mobility, walking, yoga or light strength training.',
    follicular:   'Energy is rising. Strength training and higher intensity are well suited.',
    ovulation:    'Performance window. Higher intensity can be optimally utilized.',
    luteal:       'Recovery support is important. Avoid very high intensity when stress or sleep is poor.',
  },
  cycle_influence: 'Cycle influence on your training',

  // ── Gender ─────────────────────────────────────────────────────
  gender_labels: { male: 'Male', female: 'Female', other: 'Other' },

  // ── Motivational messages ───────────────────────────────────────
  motivational_messages: [
    'Excellent! You gave it everything today.',
    'Strong. Every session brings you closer to your goal.',
    'Well done! Consistency is the key.',
    'That was strong! Your body thanks you.',
    'Great! Your perseverance is impressive.',
  ],

  // ── Calendar presets ───────────────────────────────────────────
  calendar_presets: {
    clear:    'Clear',
    relaxed:  '🟢 Relaxed Day',
    meetings: '🟡 Many Meetings',
    full:     '🔴 Full Calendar',
    travel:   '✈️ Travel Day',
  },

  // ── Calendar section ───────────────────────────────────────────
  cal: {
    section_title:    '📅 What does your day look like today?',
    section_sub:      'The AI automatically adapts your training, meals and recovery to your daily schedule.',
    load_low:         '🟢 Low Load',
    load_medium:      '🟡 Moderate Load',
    load_high:        '🔴 High Load',
    ai_adjustments:   'AI Adjustments',
    ai_changes:       'Changes:',
    without:          'Without Adjustment',
    with_ai:          'With AI Adjustment',
    workout:          'Workout',
    lunch:            'Lunch',
    add_event:        '➕ Add Event',
    add_btn:          '+ Add',
    event_placeholder:'e.g. Client Meeting, Team Meeting, Travel …',
    remove_event:     'Remove',
    gcal_title:       'Connect Google Calendar',
    gcal_sub:         'The AI automatically detects meetings, travel and free training windows — no manual entry needed.',
    gcal_btn:         'Coming Soon',
  },

  // ── AI calendar scenario adjustments ───────────────────────────
  cal_scenarios: {
    travel: {
      scenario: 'Travel day detected',
      adjustments: [
        'Workout adjusted to 20 min bodyweight training',
        'Meals switched to travel-friendly options',
        'Focus on light energy and hydration',
      ],
    },
    high: {
      scenario: 'Full calendar detected',
      adjustments_lunch_blocked:    'Lunch delivery moved earlier to 11:30',
      adjustments_lunch_free:       'Meals optimized for quick options',
      adjustment_workout:           'Workout reduced to recovery (20 min)',
      adjustment_focus:             'Focus on mental recovery and sleep quality',
    },
    medium: {
      scenario: 'Multiple meetings detected',
      adjustment_workout:           'Workout shortened from 55 to 30 minutes',
      adjustments_lunch_blocked:    'Lunch delivery moved earlier to 11:30',
      adjustments_lunch_free:       'Lunch delivery adjusted to 12:00',
      adjustment_focus:             'Focus on energy and concentration',
    },
    low: {
      scenario: 'Relaxed day — no restrictions',
      adjustments: [
        'Full workout possible (55 min)',
        'Standard delivery times maintained',
        'Focus on performance and strength',
      ],
    },
  },

  // ── Auth ───────────────────────────────────────────────────────
  auth: {
    login:              'Sign In',
    register:           'Sign Up',
    welcome_back:       'Welcome Back',
    create_account:     'Create Account',
    login_sub:          'Sign in to start your daily plan.',
    register_sub:       'Create your NurtureAI account — free.',
    first_name:         'First Name',
    email:              'Email',
    email_placeholder:  'your@email.com',
    password:           'Password',
    password_hint:      'At least 8 characters',
    no_account:         'No account yet?',
    has_account:        'Already registered?',
    error_generic:      'An error occurred.',
    error_connection:   'Could not connect to server.',
    logout:             'Sign Out',
  },

  // ── Header ─────────────────────────────────────────────────────
  header: {
    tagline: 'Your Personal AI Health Autopilot',
  },

  // ── Form – Step 1 ──────────────────────────────────────────────
  step1: {
    title:          'Tell us about yourself',
    sub:            'Your basic data personalizes your daily and weekly plan.',
    name:           'First Name',
    name_placeholder: 'e.g. Max',
    gender:         'Gender',
    gender_default: 'Please select',
    gender_male:    'Male',
    gender_female:  'Female',
    gender_other:   'Other',
    age:            'Age',
    age_placeholder:'e.g. 32',
    weight:         'Weight (kg)',
    weight_placeholder: 'e.g. 80',
    profession:     'Occupation',
    profession_optional: '(optional — improves health analysis)',
    profession_default: 'Select occupation …',
    pain_areas:     'Pain Areas',
    pain_optional:  '(optional — select pain spots)',
    next:           'Next →',
  },

  // ── Form – Step 2 ──────────────────────────────────────────────
  step2: {
    title:          'Your Goals & Nutrition',
    sub:            'So we can optimally tailor your nutrition plan and meals.',
    goal:           'My Goal',
    goal_default:   'Please select',
    goal_muscle:    'Muscle Gain',
    goal_fat:       'Fat Loss',
    goal_health:    'Stay Healthy',
    diet:           'Diet Style',
    diet_default:   'Please select',
    diet_mixed:     'Mixed Diet',
    diet_vegan:     'Vegan',
    diet_vegetarian:'Vegetarian',
    diet_halal:     'Halal',
    level:          'Training Level',
    level_default:  'Please select',
    level_beginner: 'Beginner',
    level_intermediate: 'Intermediate',
    level_advanced: 'Advanced',
    supplements:    'Supplement recommendations desired',
    back:           '← Back',
    next:           'Next →',
  },

  // ── Form – Step 3 ──────────────────────────────────────────────
  step3: {
    title:          'Training & Daily Context',
    sub:            'Training details for the weekly plan and today\'s context for the daily analysis.',
    section_training:'Training',
    training_days:  'Training days per week',
    training_default:'Please select',
    training_unit:  'x per week',
    equipment:      'Available Equipment (optional)',
    equipment_placeholder: 'e.g. Dumbbells, no equipment',
    section_today:  'Today',
    sleep_hours:    'Sleep hours last night',
    sleep_placeholder: 'e.g. 6.5',
    meetings:       'Meetings today',
    meetings_placeholder: 'e.g. 4',
    window:         'Available training window (min, optional)',
    window_placeholder: 'e.g. 45',
    stress:         'Stress Level',
    stress_low:     'Relaxed',
    stress_high:    'Extreme',
    section_calendar: 'Calendar today',
    cycle_title:    'Cycle Tracking',
    cycle_include:  'Include cycle phase in training recommendation',
    period_start:   'Last period start',
    cycle_length:   'Cycle length (days)',
    period_length:  'Period duration (days)',
    back:           '← Back',
    generate:       'Create Plan & Daily Analysis',
  },

  // ── Generating spinner ─────────────────────────────────────────
  generating: {
    title: 'Creating your daily and weekly plan …',
    sub:   'This takes about 15 seconds',
  },

  // ── Results bar ────────────────────────────────────────────────
  results_bar: {
    restart:  'Restart',
    sleep:    'Sleep',
    stress:   'Stress',
  },

  // ── Today's Mission Hero ───────────────────────────────────────
  mission: {
    eyebrow:          '🤖 Today\'s Mission',
    default_recovery: 'Active Recovery & Restoration',
    default_performance: 'Maximum Performance Day',
    default_normal:   'Consistent Progress & Health',
    day_chip:         'Day',
    recovery_chip:    'Recovery',
    streak_chip:      'day streak',
    impact_label:     'Expected Impact',
    defaults: {
      performance: ['More energy', 'Build strength', 'Improve focus'],
      recovery:    ['Reduce tension', 'Improve sleep', 'Mental reset'],
      normal:      ['Build consistency', 'Improve fitness', 'Feel better'],
    },
  },

  // ── Goal Progress KPI ──────────────────────────────────────────
  goal_kpi: {
    day_one:       'Day 1',
    day_one_label: 'Start your journey — log your first outcome today',
    on_track:      'On Track',
    slightly_behind: 'Slightly Behind',
    needs_focus:   'Needs Focus',
    days:          'days',
    no_streak:     'No streak yet',
  },

  // ── Autopilot Score ────────────────────────────────────────────
  autopilot: {
    title:       'Autopilot Score',
    empty:       'Complete your first day to unlock your score.',
    great:       'Your health habits are becoming automatic.',
    good:        'Good momentum — keep building consistency.',
    building:    'You\'re establishing the foundation.',
    starting:    'Starting to build healthy habits.',
    workout:     'Workout',
    meals:       'Meals',
    sleep:       'Sleep',
    streak_bonus:'streak bonus applied',
  },

  // ── Today's actions section ────────────────────────────────────
  actions: {
    eyebrow:      'Today\'s Actions',
    meals_label:  'Your meals today',
    lunch:        'Lunch',
    dinner:       'Dinner',
  },

  // ── AI Decision Header ─────────────────────────────────────────
  ai_header: {
    eyebrow:      '🧠 Today\'s AI Decision',
    day_plan:     'Your {day} Day Plan',
    confidence:   'AI Confidence',
    analyzed:     'AI analyzed:',
    sleep:        'Sleep',
    stress:       'Stress',
    meetings:     'Meetings',
    recovery:     'Recovery',
    workout_time: 'Workout',
    lunch_time:   'Lunch',
    dinner_time:  'Dinner',
  },

  // ── AI Reasoning Card ──────────────────────────────────────────
  reasoning: {
    toggle:       'Why did the AI decide this?',
    sleep_good:   '✓ Good',
    sleep_low:    '⚠ Below target',
    stress_low:   '✓ Low',
    stress_mid:   '⚠ Moderate',
    stress_high:  '✕ High',
    meetings_light:'✓ Light',
    meetings_busy: '⚠ Busy',
    recovery_high: '✓ High',
    recovery_mid:  '⚠ Medium',
    recovery_low:  '✕ Low',
  },

  // ── Score Drivers ──────────────────────────────────────────────
  score_drivers: {
    title:    'Why this decision?',
    positive: 'Positive Factors',
    negative: 'Negative Factors',
  },

  // ── Schedule timeline ──────────────────────────────────────────
  schedule: {
    title: 'Today\'s Schedule',
  },

  // ── AI sections (collapsible) ──────────────────────────────────
  sections: {
    why_ai:        'Why The AI Chose This',
    explanation:   'Explanation',
    ai_learning:   'AI Learning & Preferences',
    personalization:'Personalization',
    progress:      'Progress & Consistency',
    tracking:      'Tracking',
    weekly_plan:   'Weekly Plan',
    your_plan:     'Your Plan',
    health_details:'Advanced Health Details',
    health_intel:  'Health Intelligence',
  },

  // ── Causal Chain Card ──────────────────────────────────────────
  causal: {
    title:        'Why This Training',
    sub:          'The reasoning chain behind today\'s plan',
    benefits_btn: 'Expected Benefits',
    today:        'Today',
    days_30:      '30 Days',
    months_12:    '12 Months',
    ignored:      'What if this is ignored?',
  },

  // ── AI Personalization Journey ─────────────────────────────────
  journey: {
    title:         'AI Personalization Journey',
    current_level: 'Level {level}: {label}',
    day_progress:  'Day {day} · {remaining} day{plural} to Level {next}',
    level4_reached:'Level 4 reached — full personalization active',
    current_badge: 'Current',
    levels: [
      { label: 'Learning',       desc: 'Collecting your behavioral data' },
      { label: 'Understanding',  desc: 'Detecting your personal patterns' },
      { label: 'Personalizing',  desc: 'Adapting recommendations to you' },
      { label: 'Autopilot',      desc: 'Fully optimized for your profile' },
    ],
  },

  // ── AI Memory Panel ────────────────────────────────────────────
  ai_memory: {
    title:       'What the AI Learned',
    empty:       'Complete your first day to help the AI adapt to your patterns.',
    streak:      'Streak',
    workout:     'Workout',
    meals:       'Meals',
    sleep:       'Sleep',
    risk_adapted:'⚠ Plan adapted to reduce friction today.',
  },

  // ── AI Evolution Timeline ──────────────────────────────────────
  ai_evolution: {
    title: 'AI Evolution',
    steps: [
      { label: 'Week 1', desc: 'Learning your patterns' },
      { label: 'Week 2', desc: 'Detected preferences' },
      { label: 'Week 3', desc: 'Personalizing intensity' },
      { label: 'Week 4', desc: 'Full optimization mode' },
    ],
  },

  // ── Personal Learning Panel ────────────────────────────────────
  learning: {
    title:          'What the AI Learned About You',
    sub:            'Personal behavior analysis',
    empty:          'The AI needs more data before it can learn your personal patterns. Complete {days} more days to unlock your first insights.',
    no_variance:    'Not enough behavioral variance detected yet. Keep logging your days.',
    evidence:       'Evidence',
    action:         'Recommended action',
    confidence_high:   'High Confidence',
    confidence_medium: 'Medium Confidence',
    confidence_low:    'Building Data',
  },

  // ── Preference Insights Panel ──────────────────────────────────
  preferences: {
    title:           'What the AI Knows You Like',
    sub:             'Preference learning',
    empty:           'Complete {days} more days to unlock preference insights.',
    workout_prefs:   'Workout Preferences',
    schedule_prefs:  'Schedule Preferences',
    meal_prefs:      'Meal Preferences',
    coaching_prefs:  'Coaching Preferences',
    key_insights:    'Key Insights',
    delivery:        'delivery',
    coaching:        'coaching',
  },

  // ── AI Health Summary Card ─────────────────────────────────────
  health_summary: {
    title:        'AI Health Summary',
    risks:        'Risks Detected',
    focus:        "Today's Focus",
    read_more:    'Read Full Analysis ▼',
    hide:         'Hide Full Analysis ▲',
  },

  // ── Health Priority Visual ─────────────────────────────────────
  health_priority: {
    title:    "Today's Health Mission",
    priority: 'Priority {rank}',
  },

  // ── Urgency labels ─────────────────────────────────────────────
  urgency: {
    high:       'High Priority',
    medium:     'Medium Priority',
    supporting: 'Supporting',
  },

  // ── Occupational Risk Card ─────────────────────────────────────
  occ_risk: {
    work_profile:    'Your Work Profile',
    work_demands:    'Work Demands',
    risks_detected:  'Health Risks Detected',
    pain_areas:      'Reported Pain Areas',
  },

  // ── Health Priority Stack ──────────────────────────────────────
  health_stack: {
    title: 'Your Health Priorities',
  },

  // ── Why This Matters Card ──────────────────────────────────────
  why_matters: {
    title:     'Why This Training Matters',
    sub:       'Your personalised health intervention explained',
    sections: {
      work_profile:  'Your Work Profile',
      risks:         'Health Risks Detected',
      priority:      "Today's Priority",
      body:          'What Happens Inside Your Body',
      work:          'How This Helps You At Work',
      longterm:      'Long-Term Health Impact',
      ignored:       'What Happens If This Is Ignored?',
    },
    short_term:  'In the Short Term',
    long_term:   'Over the Long Term',
  },

  // ── AI Health Advisor ──────────────────────────────────────────
  health_advisor: {
    title: 'AI Health Advisor',
  },

  // ── Adherence Dashboard ────────────────────────────────────────
  adherence: {
    eyebrow:      'Consistency & Progress',
    risk_banner:  '⚠ Plan adapted to reduce friction — keep the habit small and consistent.',
    streak_current: 'Current Streak',
    streak_best:    'Best Streak',
    workout:   'Workout',
    meals:     'Meals',
    sleep:     'Sleep',
    overall:   'Overall',
    empty:     'Complete your first day to start tracking consistency.',
    strengths: 'Strengths',
    recommendations: 'Recommendations',
    badge_excellent: 'Excellent',
    badge_good:      'Good',
    badge_attention: 'Needs Attention',
    badge_risk:      'At Risk',
  },

  // ── Outcome Tracker ────────────────────────────────────────────
  outcome: {
    title:        'Log Today\'s Outcomes',
    sub:          'Earn consistency points and build your streak',
    done_title:   'Day Logged',
    overall:      'Overall',
    workout_lbl:  'Workout',
    meals_lbl:    'Meals',
    sleep_lbl:    'Sleep',
    workout_section: '💪 Workout',
    meals_section:   '🍽 Meals',
    sleep_section:   '😴 Sleep target',
    completed:    '✓ Completed',
    skipped:      '✗ Skipped',
    ordered:      '✓ Ordered',
    not_ordered:  '✗ Skipped',
    received:     '✓ Received',
    not_yet:      'Not yet',
    delivered:    'Was it delivered?',
    hit_it:       '✓ Hit it',
    missed:       '✗ Missed',
    minutes_done: 'Minutes done',
    of_recommended: 'of {n} recommended',
    saving:       'Saving…',
    submit:       'Submit Outcomes',
    error:        'Could not save outcomes. Please try again.',
    pts_consistency: '💪 +{n} Consistency Points',
    pts_nutrition:   '🍽 +{n} Nutrition Points',
    pts_recovery:    '😴 +{n} Recovery Points',
  },

  // ── Daily Check-in ─────────────────────────────────────────────
  checkin: {
    mood:           'Mood',
    energy:         'Energy',
    stress:         'Stress',
    sleep:          'Sleep',
    notes:          'Notes',
    notes_optional: '(optional)',
    notes_placeholder: 'How did you feel today?',
    saved_title:    'Today\'s check-in saved',
    update:         'Update',
    saving:         'Saving…',
    save:           'Save Daily Check-In',
    error_failed:   'Failed to save.',
    error_connection: 'Connection error.',
  },

  // ── Weekly Check-in ────────────────────────────────────────────
  weekly_checkin: {
    weight:        '⚖️ Weight (kg)',
    weight_placeholder: 'e.g. 82.5',
    waist:         '📏 Waist (cm)',
    waist_placeholder: 'e.g. 90',
    body_fat:      '📊 Body Fat %',
    body_fat_optional: '(optional)',
    body_fat_placeholder: 'e.g. 18.5',
    waist_label:   'Waist',
    body_fat_label:'Body fat',
    saved_title:   'Measurements saved',
    update:        'Update',
    saving:        'Saving…',
    save:          'Save Measurements',
    error_required:'Enter at least one measurement.',
    error_failed:  'Failed to save.',
    error_connection: 'Connection error.',
  },

  // ── Progress Dashboard ─────────────────────────────────────────
  progress: {
    eyebrow:         'My Progress',
    tab_checkin:     'Check-In',
    tab_progress:    'Trends & Insights',
    daily_title:     'Daily Check-In',
    daily_sub:       'How are you feeling today?',
    weekly_title:    'Weekly Measurements',
    weekly_sub:      'Track physical progress once a week.',
    trends_title:    'Health Trends',
    trends_sub:      '7-day avg vs previous 7 days',
    wins_title:      'Wins',
    warnings_title:  'Watch Out',
    effectiveness_title: 'Decision Effectiveness',
    effectiveness_sub:   'are recommendations working?',
    eff_recovery:    'Recovery Days → Lower Stress next day',
    eff_meals:       'Confirmed Meals → More Energy next day',
    eff_workout:     'Completed Workouts → Better Mood next day',
    eff_effective:   'Effective',
    eff_moderate:    'Moderate',
    eff_needs_work:  'Needs work',
    no_data_title:   'No trend data yet',
    no_data_sub:     'Complete daily check-ins for at least two weeks to see your health trends here.',
    go_checkin:      'Go to Check-In →',
    stable:          'Stable',
    improving:       'Improving',
    declining:       'Declining',
    no_data_yet:     'No data yet',
    mood:            'Mood',
    energy:          'Energy',
    stress:          'Stress',
    sleep:           'Sleep',
    weight:          'Weight',
    waist:           'Waist',
  },

  // ── AI Feedback ────────────────────────────────────────────────
  feedback: {
    prompt:   'Was this helpful?',
    thanks:   '👍 Thanks! AI noted.',
    noted:    '👎 Feedback noted: "{reason}". AI will adapt.',
    send:     'Send',
    reasons: {
      workout: {
        too_hard:   'Too difficult',
        too_easy:   'Too easy',
        no_time:    'No time',
        boring:     'Boring',
        enjoyed_it: 'Enjoyed it',
      },
      meal: {
        tasty:           'Tasty',
        expensive:       'Too expensive',
        wrong_cuisine:   'Wrong cuisine',
        too_much_food:   'Too much',
        too_little_food: 'Too little',
      },
    },
  },

  // ── Workout Card ───────────────────────────────────────────────
  workout: {
    label:           'Today\'s Workout',
    ai_eyebrow:      '🤖 Today\'s AI Workout',
    match:           'Match',
    goal_label:      'Goal:',
    start_btn:       'Start Workout',
    show_exercises:  'Show Exercises',
    hide_exercises:  'Hide Exercises',
    why_btn:         '💡 Why this workout?',
    warmup:          'Warm-up',
    main:            'Training',
    cooldown:        'Cooldown',
    total:           'Total',
    min:             'min',
    mistake_label:   'Common mistake:',
    video_btn:       'Watch Video',
    day_goals: {
      performance: { goal: 'Maximum Performance', benefits: ['Power Output', 'Strength', 'Peak Intensity'] },
      recovery:    { goal: 'Active Recovery',      benefits: ['Mobility', 'Circulation', 'Mental Reset'] },
      normal:      { goal: 'Consistent Progress',  benefits: ['Strength', 'Fat Burn', 'Consistency'] },
    },
  },

  // ── Workout Session ────────────────────────────────────────────
  session: {
    label:           'Workout Session',
    elapsed:         'Elapsed Time',
    finish_btn:      'Finish',
    progress_text:   'Exercise {current}/{total} · {sets_done}/{sets_total} Sets',
    exercise_of:     'Exercise {current} of {total}',
    set_done:        '✓ All sets completed',
    set_progress:    'Set {current} of {total}',
    instructions:    'Instructions',
    mistakes:        'Common Mistake',
    timer_start:     'Start Timer',
    timer_again:     'Again',
    timer_stop:      'Stop',
    video_link:      'Watch Video →',
    prev:            '← Back',
    next:            'Next →',
    complete_set:    'Complete Set',
    completion_title:'Workout Complete!',
    duration:        'Duration',
    exercises:       'Exercises',
    sets:            'Sets',
    done_btn:        'Done',
  },

  // ── Meal Delivery Card ─────────────────────────────────────────
  meal: {
    location_office: 'Office',
    location_home:   'Home',
    location_travel: 'On the Go',
    confirm_btn:     'Confirm Delivery',
    confirming:      'Confirming …',
    confirmed:       'Confirmed',
    error_confirm:   'Error confirming order.',
    error_connection:'Could not connect to server.',
    delivery_label:  'delivery',
    ai_performance:  '🍗 Helps build muscle today',
    ai_recovery:     '😴 Supports recovery',
    ai_fat_loss:     '🔥 Supports fat loss',
    ai_refuel:       '💪 Refuels after training',
  },

  // ── Weekly Snapshot ────────────────────────────────────────────
  weekly_snapshot: {
    eyebrow:      'Your Weekly Plan',
    title:        'Weekly Training & Nutrition Plan',
    pdf:          'PDF',
    show_plan:    'View Full Plan',
    hide_plan:    'Close',
    preview:      'AI-generated {days}-day training plan with personalized nutrition recommendations',
    view_full:    'View Full Plan →',
  },

  // ── Meal ordering section ──────────────────────────────────────
  ordering: {
    eyebrow:          'Order Meals',
    sub:              'Matched to your goal — choose what you want to order this week.',
    selected:         '{n} meal{suffix} selected',
    selected_suffix_one: '',
    selected_suffix_many:'s',
    total:            'Total:',
    order_btn:        'Place Order',
    ordering:         'Ordering …',
    order_error:      'Order error: ',
    order_error_connection: 'Could not connect to server.',
    confirm_title:    'Order Confirmed',
    confirm_id:       'Order ID:',
    total_label:      'Total:',
  },

  // ── Pain severity labels ───────────────────────────────────────
  pain: {
    mild:     'Mild',
    moderate: 'Moderate',
    severe:   'Severe',
  },

  // ── Error states ───────────────────────────────────────────────
  errors: {
    week_plan:   'Error in weekly plan: ',
    daily_plan:  'Error in daily autopilot: ',
    unknown:     'Unknown error.',
    connection:  'Could not connect to server. Please try again.',
  },

  // ── Language selection screen ──────────────────────────────────
  lang_select: {
    title:   'Choose Language',
    sub:     'You can change this anytime in settings.',
    de:      'Deutsch',
    en:      'English',
    auto:    'Auto',
    auto_sub:'Based on your browser settings',
    confirm: 'Continue',
  },

  // ── Settings / Language switcher ───────────────────────────────
  settings: {
    language: 'Language',
  },

  // ── Adaptive Workout Bridge Card ───────────────────────────────
  bridge: {
    header:             'Weekly Plan vs. Today\'s State',
    adapted_banner:     'The AI adapted your planned workout — not cancelled.',
    on_track_banner:    'Matches your current state today',
    adapted_because:    'Adapted due to',
    scheduled_lbl:      'Planned Workout',
    adaptive_lbl:       'Autopilot Suggestion',
    preserved_goal:     'Preserved Goal',
    modified_method:    'Modified Method',
    continuity_lbl:     'Goal Continuity',
    show_why:           'Show Reasoning ▾',
    hide_why:           'Hide Reasoning ▴',
    slot_tooltip:       'The session was adapted to your daily state and still counts for your weekly progress.',
    tier_labels: {
      AS_PLANNED:           'As Planned',
      DELOAD_SAME_GOAL:     'Deload — Same Goal',
      ACTIVATION_TECHNIQUE: 'Activation — Technique Focus',
      RECOVERY_CROSSOVER:   'Mobility — Gentle Activation',
      FULL_RECOVERY:        'Full Recovery',
    },
    slot_status: {
      SCHEDULED:             { label: 'Scheduled',         cls: 'bridge-slot--scheduled'  },
      COMPLETED_AS_PLANNED:  { label: 'Completed',         cls: 'bridge-slot--completed'  },
      ADAPTED_AND_COMPLETED: { label: '✓ Adapted & Done',  cls: 'bridge-slot--adapted'    },
      SKIPPED:               { label: 'Skipped',           cls: 'bridge-slot--skipped'    },
      RESCHEDULED:           { label: 'Rescheduled',       cls: 'bridge-slot--rescheduled'},
    },
  },
};

export default en;
