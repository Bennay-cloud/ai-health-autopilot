// German (Deutsch) translations
const de = {
  // ── Steps ──────────────────────────────────────────────────────
  steps: ['Profil', 'Ziele', 'Training & Heute'],

  // ── Day types ──────────────────────────────────────────────────
  day_labels: {
    recovery:    'Erholung',
    performance: 'Performance',
    normal:      'Normal',
  },

  // ── Cycle phase ────────────────────────────────────────────────
  cycle_phase_labels: {
    menstruation: 'Menstruation',
    follicular:   'Follikelphase',
    ovulation:    'Eisprung',
    luteal:       'Lutealphase',
  },
  cycle_phase_explanations: {
    menstruation: 'Niedrigere Intensität empfohlen. Fokus auf Mobilität, Spazierengehen, Yoga oder leichtes Krafttraining.',
    follicular:   'Energie steigt. Krafttraining und höhere Intensität sind gut geeignet.',
    ovulation:    'Performance-Fenster. Höhere Intensität kann optimal genutzt werden.',
    luteal:       'Erholungsunterstützung wichtig. Vermeide sehr hohe Intensität bei hohem Stress oder wenig Schlaf.',
  },
  cycle_influence: 'Zyklus-Einfluss auf dein Training',

  // ── Gender ─────────────────────────────────────────────────────
  gender_labels: { male: 'Männlich', female: 'Weiblich', other: 'Divers' },

  // ── Motivational messages ───────────────────────────────────────
  motivational_messages: [
    'Exzellent! Du hast heute alles gegeben.',
    'Stark. Jede Einheit bringt dich näher an dein Ziel.',
    'Gut gemacht! Konsistenz ist der Schlüssel.',
    'Das war stark! Dein Körper dankt es dir.',
    'Klasse! Dein Durchhaltevermögen ist beeindruckend.',
  ],

  // ── Calendar presets ───────────────────────────────────────────
  calendar_presets: {
    clear:    'Leeren',
    relaxed:  '🟢 Entspannter Tag',
    meetings: '🟡 Viele Meetings',
    full:     '🔴 Voller Kalender',
    travel:   '✈️ Reisetag',
  },

  // ── Calendar section ───────────────────────────────────────────
  cal: {
    section_title:    '📅 Wie sieht dein Tag heute aus?',
    section_sub:      'Die AI passt Training, Mahlzeiten und Regeneration automatisch an deinen Tagesablauf an.',
    load_low:         '🟢 Wenig Belastung',
    load_medium:      '🟡 Moderate Belastung',
    load_high:        '🔴 Hohe Belastung',
    ai_adjustments:   'AI Anpassungen',
    ai_changes:       'Änderungen:',
    without:          'Ohne Anpassung',
    with_ai:          'Mit AI Anpassung',
    workout:          'Workout',
    lunch:            'Lunch',
    add_event:        '➕ Termin hinzufügen',
    add_btn:          '+ Hinzufügen',
    event_placeholder:'z. B. Kundentermin, Team Meeting, Reise …',
    remove_event:     'Entfernen',
    gcal_title:       'Google Calendar verbinden',
    gcal_sub:         'Die AI erkennt automatisch Meetings, Reisen und freie Trainingsfenster – kein manuelles Eintragen nötig.',
    gcal_btn:         'Bald verfügbar',
  },

  // ── AI calendar scenario adjustments ───────────────────────────
  cal_scenarios: {
    travel: {
      scenario: 'Reisetag erkannt',
      adjustments: [
        'Workout auf 20 Min Bodyweight-Training angepasst',
        'Mahlzeiten auf unterwegs-freundliche Optionen umgestellt',
        'Fokus auf leichte Energie und Hydration',
      ],
    },
    high: {
      scenario: 'Voller Kalender erkannt',
      adjustments_lunch_blocked:    'Lunch-Lieferung auf 11:30 vorgezogen',
      adjustments_lunch_free:       'Mahlzeiten auf schnelle Optionen optimiert',
      adjustment_workout:           'Workout auf Regeneration reduziert (20 Min)',
      adjustment_focus:             'Fokus auf mentale Erholung und Schlafqualität',
    },
    medium: {
      scenario: 'Mehrere Meetings erkannt',
      adjustment_workout:           'Workout von 55 auf 30 Minuten verkürzt',
      adjustments_lunch_blocked:    'Lunch-Lieferung auf 11:30 vorgezogen',
      adjustments_lunch_free:       'Lunch-Lieferung auf 12:00 angepasst',
      adjustment_focus:             'Fokus auf Energie und Konzentration',
    },
    low: {
      scenario: 'Entspannter Tag – keine Einschränkungen',
      adjustments: [
        'Volles Workout möglich (55 Min)',
        'Standard-Lieferzeiten beibehalten',
        'Fokus auf Performance und Kraft',
      ],
    },
  },

  // ── Auth ───────────────────────────────────────────────────────
  auth: {
    login:              'Anmelden',
    register:           'Registrieren',
    welcome_back:       'Willkommen zurück',
    create_account:     'Konto erstellen',
    login_sub:          'Melde dich an, um deinen Tagesplan zu starten.',
    register_sub:       'Erstelle dein NurtureAI-Konto – kostenlos.',
    first_name:         'Vorname',
    email:              'E-Mail',
    email_placeholder:  'deine@email.de',
    password:           'Passwort',
    password_hint:      'Mindestens 8 Zeichen',
    no_account:         'Noch kein Konto?',
    has_account:        'Bereits registriert?',
    error_generic:      'Fehler aufgetreten.',
    error_connection:   'Verbindung zum Server fehlgeschlagen.',
    logout:             'Abmelden',
  },

  // ── Header ─────────────────────────────────────────────────────
  header: {
    tagline: 'Dein persönlicher AI Health Autopilot',
  },

  // ── Form – Step 1 ──────────────────────────────────────────────
  step1: {
    title:          'Erzähl uns von dir',
    sub:            'Deine Basisdaten personalisieren Tagesplan und Wochenplan.',
    name:           'Vorname',
    name_placeholder: 'z. B. Max',
    gender:         'Geschlecht',
    gender_default: 'Bitte wählen',
    gender_male:    'Männlich',
    gender_female:  'Weiblich',
    gender_other:   'Divers',
    age:            'Alter',
    age_placeholder:'z. B. 32',
    weight:         'Gewicht (kg)',
    weight_placeholder: 'z. B. 80',
    profession:     'Beruf',
    profession_optional: '(optional — verbessert die Gesundheitsanalyse)',
    profession_default: 'Beruf auswählen …',
    pain_areas:     'Körperbeschwerden',
    pain_optional:  '(optional — Schmerzstellen auswählen)',
    next:           'Weiter →',
  },

  // ── Form – Step 2 ──────────────────────────────────────────────
  step2: {
    title:          'Deine Ziele & Ernährung',
    sub:            'Damit wir deinen Ernährungsplan und deine Mahlzeiten optimal abstimmen.',
    goal:           'Mein Ziel',
    goal_default:   'Bitte wählen',
    goal_muscle:    'Muskelaufbau',
    goal_fat:       'Fettabbau',
    goal_health:    'Gesund bleiben',
    diet:           'Ernährungsstil',
    diet_default:   'Bitte wählen',
    diet_mixed:     'Mischkost',
    diet_vegan:     'Vegan',
    diet_vegetarian:'Vegetarisch',
    diet_halal:     'Halal',
    level:          'Trainingslevel',
    level_default:  'Bitte wählen',
    level_beginner: 'Einsteiger',
    level_intermediate: 'Fortgeschrittene',
    level_advanced: 'Advanced',
    supplements:    'Supplement-Empfehlungen gewünscht',
    back:           '← Zurück',
    next:           'Weiter →',
  },

  // ── Form – Step 3 ──────────────────────────────────────────────
  step3: {
    title:          'Training & Tageskontext',
    sub:            'Trainingsdetails für den Wochenplan und der heutige Kontext für die Tagesanalyse.',
    section_training:'Training',
    training_days:  'Trainingstage pro Woche',
    training_default:'Bitte wählen',
    training_unit:  'x pro Woche',
    equipment:      'Verfügbares Equipment (optional)',
    equipment_placeholder: 'z. B. Kurzhanteln, kein Equipment',
    section_today:  'Heute',
    sleep_hours:    'Schlafstunden letzte Nacht',
    sleep_placeholder: 'z. B. 6.5',
    meetings:       'Meetings heute',
    meetings_placeholder: 'z. B. 4',
    window:         'Verfügbares Zeitfenster Training (min, optional)',
    window_placeholder: 'z. B. 45',
    stress:         'Stresslevel',
    stress_low:     'Entspannt',
    stress_high:    'Extrem',
    section_calendar: 'Kalender heute',
    cycle_title:    'Zyklustracking',
    cycle_include:  'Zyklusphase in Trainingsempfehlung einbeziehen',
    period_start:   'Letzter Periodenstart',
    cycle_length:   'Zykluslänge (Tage)',
    period_length:  'Periodendauer (Tage)',
    back:           '← Zurück',
    generate:       'Plan & Tagesanalyse erstellen',
  },

  // ── Generating spinner ─────────────────────────────────────────
  generating: {
    title: 'Dein Tages- und Wochenplan wird erstellt …',
    sub:   'Das dauert ca. 15 Sekunden',
  },

  // ── Results bar ────────────────────────────────────────────────
  results_bar: {
    restart:  'Neu starten',
    sleep:    'Schlaf',
    stress:   'Stress',
  },

  // ── Today's Mission Hero ───────────────────────────────────────
  mission: {
    eyebrow:          '🤖 Heutige Mission',
    default_recovery: 'Aktive Erholung & Regeneration',
    default_performance: 'Maximaler Performance-Tag',
    default_normal:   'Konstanter Fortschritt & Gesundheit',
    day_chip:         'Tag',
    recovery_chip:    'Erholung',
    streak_chip:      'Tage-Serie',
    impact_label:     'Erwartete Wirkung',
    defaults: {
      performance: ['Mehr Energie', 'Kraft aufbauen', 'Fokus verbessern'],
      recovery:    ['Spannung lösen', 'Schlaf verbessern', 'Mental erholen'],
      normal:      ['Konsistenz aufbauen', 'Fitness verbessern', 'Besser fühlen'],
    },
  },

  // ── Goal Progress KPI ──────────────────────────────────────────
  goal_kpi: {
    day_one:       'Tag 1',
    day_one_label: 'Starte deine Reise — logge dein erstes Ergebnis heute',
    on_track:      'Im Plan',
    slightly_behind: 'Leicht zurück',
    needs_focus:   'Braucht Fokus',
    days:          'Tage',
    no_streak:     'Keine Serie',
  },

  // ── Autopilot Score ────────────────────────────────────────────
  autopilot: {
    title:       'Autopilot Score',
    empty:       'Schließe deinen ersten Tag ab, um deinen Score freizuschalten.',
    great:       'Deine Gesundheitsgewohnheiten werden automatisch.',
    good:        'Gutes Momentum — bleib konsistent.',
    building:    'Du legst das Fundament.',
    starting:    'Du baust gesunde Gewohnheiten auf.',
    workout:     'Workout',
    meals:       'Mahlzeiten',
    sleep:       'Schlaf',
    streak_bonus:'Serien-Bonus angewendet',
  },

  // ── Today's actions section ────────────────────────────────────
  actions: {
    eyebrow:      'Heutige Aktionen',
    meals_label:  'Deine Mahlzeiten heute',
    lunch:        'Mittagessen',
    dinner:       'Abendessen',
  },

  // ── AI Decision Header ─────────────────────────────────────────
  ai_header: {
    eyebrow:      '🧠 Heutige AI-Entscheidung',
    day_plan:     'Dein {day} Tagesplan',
    confidence:   'AI Konfidenz',
    analyzed:     'AI analysiert:',
    sleep:        'Schlaf',
    stress:       'Stress',
    meetings:     'Meetings',
    recovery:     'Erholung',
    workout_time: 'Training',
    lunch_time:   'Mittagessen',
    dinner_time:  'Abendessen',
  },

  // ── AI Reasoning Card ──────────────────────────────────────────
  reasoning: {
    toggle:       'Warum hat die AI das entschieden?',
    sleep_good:   '✓ Gut',
    sleep_low:    '⚠ Unter Ziel',
    stress_low:   '✓ Niedrig',
    stress_mid:   '⚠ Moderat',
    stress_high:  '✕ Hoch',
    meetings_light:'✓ Wenig',
    meetings_busy: '⚠ Viel',
    recovery_high: '✓ Hoch',
    recovery_mid:  '⚠ Mittel',
    recovery_low:  '✕ Niedrig',
  },

  // ── Score Drivers ──────────────────────────────────────────────
  score_drivers: {
    title:    'Warum diese Entscheidung?',
    positive: 'Positive Faktoren',
    negative: 'Negative Faktoren',
  },

  // ── Schedule timeline ──────────────────────────────────────────
  schedule: {
    title: 'Heutiger Tagesplan',
  },

  // ── AI sections (collapsible) ──────────────────────────────────
  sections: {
    why_ai:        'Warum die AI das gewählt hat',
    explanation:   'Erklärung',
    ai_learning:   'AI Lernen & Präferenzen',
    personalization:'Personalisierung',
    progress:      'Fortschritt & Konsistenz',
    tracking:      'Tracking',
    weekly_plan:   'Wochenplan',
    your_plan:     'Dein Plan',
    health_details:'Erweiterte Gesundheitsdetails',
    health_intel:  'Gesundheits-Intelligenz',
  },

  // ── Causal Chain Card ──────────────────────────────────────────
  causal: {
    title:        'Warum dieses Training',
    sub:          'Die Begründungskette hinter dem heutigen Plan',
    benefits_btn: 'Erwartete Vorteile',
    today:        'Heute',
    days_30:      '30 Tage',
    months_12:    '12 Monate',
    ignored:      'Was passiert, wenn das ignoriert wird?',
  },

  // ── AI Personalization Journey ─────────────────────────────────
  journey: {
    title:         'AI Personalisierungsreise',
    current_level: 'Level {level}: {label}',
    day_progress:  'Tag {day} · {remaining} Tag(e) bis Level {next}',
    level4_reached:'Level 4 erreicht — volle Personalisierung aktiv',
    current_badge: 'Aktuell',
    levels: [
      { label: 'Lernen',        desc: 'Sammelt deine Verhaltensdaten' },
      { label: 'Verstehen',     desc: 'Erkennt deine persönlichen Muster' },
      { label: 'Personalisieren',desc: 'Passt Empfehlungen an dich an' },
      { label: 'Autopilot',     desc: 'Vollständig auf dein Profil optimiert' },
    ],
  },

  // ── AI Memory Panel ────────────────────────────────────────────
  ai_memory: {
    title:       'Was die AI gelernt hat',
    empty:       'Schließe deinen ersten Tag ab, damit die AI sich an deine Muster anpassen kann.',
    streak:      'Serie',
    workout:     'Workout',
    meals:       'Mahlzeiten',
    sleep:       'Schlaf',
    risk_adapted:'⚠ Plan angepasst, um heute Reibung zu reduzieren.',
  },

  // ── AI Evolution Timeline ──────────────────────────────────────
  ai_evolution: {
    title: 'AI Evolution',
    steps: [
      { label: 'Woche 1', desc: 'Lernt deine Muster' },
      { label: 'Woche 2', desc: 'Erkennt Präferenzen' },
      { label: 'Woche 3', desc: 'Personalisiert Intensität' },
      { label: 'Woche 4', desc: 'Voller Optimierungsmodus' },
    ],
  },

  // ── Personal Learning Panel ────────────────────────────────────
  learning: {
    title:          'Was die AI über dich gelernt hat',
    sub:            'Persönliche Verhaltensanalyse',
    empty:          'Die AI braucht mehr Daten, bevor sie deine persönlichen Muster erlernen kann. Schließe noch {days} weitere Tage ab, um deine ersten Einblicke freizuschalten.',
    no_variance:    'Noch nicht genug Verhaltensvarianz erkannt. Logge weiter deine Tage.',
    evidence:       'Evidenz',
    action:         'Empfohlene Maßnahme',
    confidence_high:   'Hohe Konfidenz',
    confidence_medium: 'Mittlere Konfidenz',
    confidence_low:    'Daten werden aufgebaut',
  },

  // ── Preference Insights Panel ──────────────────────────────────
  preferences: {
    title:           'Was die AI über dich weiß',
    sub:             'Präferenz-Lernen',
    empty:           'Schließe noch {days} weitere Tage ab, um Präferenz-Einblicke freizuschalten.',
    workout_prefs:   'Workout-Präferenzen',
    schedule_prefs:  'Zeitplan-Präferenzen',
    meal_prefs:      'Mahlzeiten-Präferenzen',
    coaching_prefs:  'Coaching-Präferenzen',
    key_insights:    'Wichtigste Erkenntnisse',
    delivery:        'Lieferung',
    coaching:        'Coaching',
  },

  // ── AI Health Summary Card ─────────────────────────────────────
  health_summary: {
    title:        'AI Gesundheitszusammenfassung',
    risks:        'Erkannte Risiken',
    focus:        "Heutiger Fokus",
    read_more:    'Vollanalyse lesen ▼',
    hide:         'Vollanalyse ausblenden ▲',
  },

  // ── Health Priority Visual ─────────────────────────────────────
  health_priority: {
    title:    "Heutige Gesundheitsmission",
    priority: 'Priorität {rank}',
  },

  // ── Urgency labels ─────────────────────────────────────────────
  urgency: {
    high:       'Hohe Priorität',
    medium:     'Mittlere Priorität',
    supporting: 'Unterstützend',
  },

  // ── Occupational Risk Card ─────────────────────────────────────
  occ_risk: {
    work_profile:    'Dein Arbeitsprofil',
    work_demands:    'Arbeitsanforderungen',
    risks_detected:  'Erkannte Gesundheitsrisiken',
    pain_areas:      'Gemeldete Schmerzstellen',
  },

  // ── Health Priority Stack ──────────────────────────────────────
  health_stack: {
    title: 'Deine Gesundheitsprioritäten',
  },

  // ── Why This Matters Card ──────────────────────────────────────
  why_matters: {
    title:     'Warum dieses Training wichtig ist',
    sub:       'Deine personalisierte Gesundheitsintervention erklärt',
    sections: {
      work_profile:  'Dein Arbeitsprofil',
      risks:         'Erkannte Gesundheitsrisiken',
      priority:      "Heutige Priorität",
      body:          'Was in deinem Körper passiert',
      work:          'Wie das dir bei der Arbeit hilft',
      longterm:      'Langfristige Gesundheitsauswirkung',
      ignored:       'Was passiert, wenn das ignoriert wird?',
    },
    short_term:  'Kurzfristig',
    long_term:   'Langfristig',
  },

  // ── AI Health Advisor ──────────────────────────────────────────
  health_advisor: {
    title: 'AI Gesundheitsberater',
  },

  // ── Adherence Dashboard ────────────────────────────────────────
  adherence: {
    eyebrow:      'Konsistenz & Fortschritt',
    risk_banner:  '⚠ Plan angepasst, um Reibung zu reduzieren — halte die Gewohnheit klein und konsistent.',
    streak_current: 'Aktuelle Serie',
    streak_best:    'Beste Serie',
    workout:   'Workout',
    meals:     'Mahlzeiten',
    sleep:     'Schlaf',
    overall:   'Gesamt',
    empty:     'Schließe deinen ersten Tag ab, um Konsistenz zu tracken.',
    strengths: 'Stärken',
    recommendations: 'Empfehlungen',
    badge_excellent: 'Ausgezeichnet',
    badge_good:      'Gut',
    badge_attention: 'Aufmerksamkeit nötig',
    badge_risk:      'Risiko',
  },

  // ── Outcome Tracker ────────────────────────────────────────────
  outcome: {
    title:        'Heutige Ergebnisse loggen',
    sub:          'Sammle Konsistenzpunkte und baue deine Serie auf',
    done_title:   'Tag geloggt',
    overall:      'Gesamt',
    workout_lbl:  'Workout',
    meals_lbl:    'Mahlzeiten',
    sleep_lbl:    'Schlaf',
    workout_section: '💪 Workout',
    meals_section:   '🍽 Mahlzeiten',
    sleep_section:   '😴 Schlafziel',
    completed:    '✓ Abgeschlossen',
    skipped:      '✗ Übersprungen',
    ordered:      '✓ Bestellt',
    not_ordered:  '✗ Übersprungen',
    received:     '✓ Erhalten',
    not_yet:      'Noch nicht',
    delivered:    'Wurde es geliefert?',
    hit_it:       '✓ Geschafft',
    missed:       '✗ Verpasst',
    minutes_done: 'Minuten absolviert',
    of_recommended: 'von {n} empfohlen',
    saving:       'Wird gespeichert…',
    submit:       'Ergebnisse einreichen',
    error:        'Ergebnisse konnten nicht gespeichert werden. Bitte nochmal versuchen.',
    pts_consistency: '💪 +{n} Konsistenzpunkte',
    pts_nutrition:   '🍽 +{n} Ernährungspunkte',
    pts_recovery:    '😴 +{n} Erholungspunkte',
  },

  // ── Daily Check-in ─────────────────────────────────────────────
  checkin: {
    mood:           'Stimmung',
    energy:         'Energie',
    stress:         'Stress',
    sleep:          'Schlaf',
    notes:          'Notizen',
    notes_optional: '(optional)',
    notes_placeholder: 'Wie hast du dich heute gefühlt?',
    saved_title:    'Heutiges Check-in gespeichert',
    update:         'Aktualisieren',
    saving:         'Wird gespeichert…',
    save:           'Tägliches Check-in speichern',
    error_failed:   'Speichern fehlgeschlagen.',
    error_connection: 'Verbindungsfehler.',
  },

  // ── Weekly Check-in ────────────────────────────────────────────
  weekly_checkin: {
    weight:        '⚖️ Gewicht (kg)',
    weight_placeholder: 'z. B. 82.5',
    waist:         '📏 Taille (cm)',
    waist_placeholder: 'z. B. 90',
    body_fat:      '📊 Körperfett %',
    body_fat_optional: '(optional)',
    body_fat_placeholder: 'z. B. 18.5',
    waist_label:   'Taille',
    body_fat_label:'Körperfett',
    saved_title:   'Messungen gespeichert',
    update:        'Aktualisieren',
    saving:        'Wird gespeichert…',
    save:          'Messungen speichern',
    error_required:'Gib mindestens eine Messung ein.',
    error_failed:  'Speichern fehlgeschlagen.',
    error_connection: 'Verbindungsfehler.',
  },

  // ── Progress Dashboard ─────────────────────────────────────────
  progress: {
    eyebrow:         'Mein Fortschritt',
    tab_checkin:     'Check-In',
    tab_progress:    'Trends & Erkenntnisse',
    daily_title:     'Tägliches Check-In',
    daily_sub:       'Wie fühlst du dich heute?',
    weekly_title:    'Wöchentliche Messungen',
    weekly_sub:      'Tracke deinen körperlichen Fortschritt einmal pro Woche.',
    trends_title:    'Gesundheitstrends',
    trends_sub:      '7-Tage-Durchschnitt vs. vorherige 7 Tage',
    wins_title:      'Erfolge',
    warnings_title:  'Achtung',
    effectiveness_title: 'Entscheidungseffektivität',
    effectiveness_sub:   'Funktionieren die Empfehlungen?',
    eff_recovery:    'Erholungstage → Weniger Stress am nächsten Tag',
    eff_meals:       'Bestätigte Mahlzeiten → Mehr Energie am nächsten Tag',
    eff_workout:     'Abgeschlossene Workouts → Bessere Stimmung am nächsten Tag',
    eff_effective:   'Effektiv',
    eff_moderate:    'Moderat',
    eff_needs_work:  'Braucht Arbeit',
    no_data_title:   'Noch keine Trenddaten',
    no_data_sub:     'Führe tägliche Check-ins für mindestens zwei Wochen durch, um deine Gesundheitstrends zu sehen.',
    go_checkin:      'Zum Check-In →',
    stable:          'Stabil',
    improving:       'Verbesserung',
    declining:       'Rückgang',
    no_data_yet:     'Noch keine Daten',
    mood:            'Stimmung',
    energy:          'Energie',
    stress:          'Stress',
    sleep:           'Schlaf',
    weight:          'Gewicht',
    waist:           'Taille',
  },

  // ── AI Feedback ────────────────────────────────────────────────
  feedback: {
    prompt:   'War das hilfreich?',
    thanks:   '👍 Danke! AI hat es vermerkt.',
    noted:    '👎 Feedback vermerkt: "{reason}". AI wird sich anpassen.',
    send:     'Senden',
    reasons: {
      workout: {
        too_hard:   'Zu schwer',
        too_easy:   'Zu leicht',
        no_time:    'Keine Zeit',
        boring:     'Langweilig',
        enjoyed_it: 'Hat Spaß gemacht',
      },
      meal: {
        tasty:           'Lecker',
        expensive:       'Zu teuer',
        wrong_cuisine:   'Falsche Küche',
        too_much_food:   'Zu viel',
        too_little_food: 'Zu wenig',
      },
    },
  },

  // ── Workout Card ───────────────────────────────────────────────
  workout: {
    label:           'Heutiges Training',
    ai_eyebrow:      '🤖 Heutiges AI Workout',
    match:           'Match',
    goal_label:      'Ziel:',
    start_btn:       'Training starten',
    show_exercises:  'Übungen anzeigen',
    hide_exercises:  'Übungen schließen',
    why_btn:         '💡 Warum dieses Workout?',
    warmup:          'Aufwärmen',
    main:            'Training',
    cooldown:        'Cooldown',
    total:           'Gesamt',
    min:             'min',
    mistake_label:   'Häufiger Fehler:',
    video_btn:       'Video ansehen',
    day_goals: {
      performance: { goal: 'Maximale Performance', benefits: ['Kraftleistung', 'Stärke', 'Spitzenintensität'] },
      recovery:    { goal: 'Aktive Erholung',      benefits: ['Mobilität', 'Durchblutung', 'Mentale Entspannung'] },
      normal:      { goal: 'Konstanter Fortschritt', benefits: ['Stärke', 'Fettverbrennung', 'Konsistenz'] },
    },
  },

  // ── Workout Session ────────────────────────────────────────────
  session: {
    label:           'Workout Session',
    elapsed:         'Verstrichene Zeit',
    finish_btn:      'Beenden',
    progress_text:   'Übung {current}/{total} · {sets_done}/{sets_total} Sätze',
    exercise_of:     'Übung {current} von {total}',
    set_done:        '✓ Alle Sätze erledigt',
    set_progress:    'Satz {current} von {total}',
    instructions:    'Ausführung',
    mistakes:        'Häufiger Fehler',
    timer_start:     'Timer starten',
    timer_again:     'Nochmal',
    timer_stop:      'Stopp',
    video_link:      'Video ansehen →',
    prev:            '← Zurück',
    next:            'Weiter →',
    complete_set:    'Satz abschließen',
    completion_title:'Workout abgeschlossen!',
    duration:        'Dauer',
    exercises:       'Übungen',
    sets:            'Sätze',
    done_btn:        'Fertig',
  },

  // ── Meal Delivery Card ─────────────────────────────────────────
  meal: {
    location_office: 'Büro',
    location_home:   'Zuhause',
    location_travel: 'Unterwegs',
    confirm_btn:     'Lieferung bestätigen',
    confirming:      'Wird bestätigt …',
    confirmed:       'Bestätigt',
    error_confirm:   'Fehler bei der Bestätigung.',
    error_connection:'Verbindung zum Server fehlgeschlagen.',
    delivery_label:  'Lieferung',
    ai_performance:  '🍗 Hilft heute beim Muskelaufbau',
    ai_recovery:     '😴 Unterstützt die Erholung',
    ai_fat_loss:     '🔥 Unterstützt Fettabbau',
    ai_refuel:       '💪 Tankt nach dem Training auf',
  },

  // ── Weekly Snapshot ────────────────────────────────────────────
  weekly_snapshot: {
    eyebrow:      'Dein Wochenplan',
    title:        'Wöchentlicher Training & Ernährungsplan',
    pdf:          'PDF',
    show_plan:    'Vollplan anzeigen',
    hide_plan:    'Schließen',
    preview:      'KI-generierter {days}-Tage Trainingsplan mit personalisierten Ernährungsempfehlungen',
    view_full:    'Vollplan anzeigen →',
  },

  // ── Meal ordering section ──────────────────────────────────────
  ordering: {
    eyebrow:          'Mahlzeiten bestellen',
    sub:              'Passend zu deinem Ziel – wähle aus, was du diese Woche bestellen möchtest.',
    selected:         '{n} Mahlzeit{suffix} ausgewählt',
    selected_suffix_one: '',
    selected_suffix_many:'en',
    total:            'Gesamtbetrag:',
    order_btn:        'Bestellung aufgeben',
    ordering:         'Wird bestellt …',
    order_error:      'Bestellfehler: ',
    order_error_connection: 'Verbindung zum Server fehlgeschlagen.',
    confirm_title:    'Bestellung bestätigt',
    confirm_id:       'Bestellnummer:',
    total_label:      'Gesamt:',
  },

  // ── Pain severity labels ───────────────────────────────────────
  pain: {
    mild:     'Mild',
    moderate: 'Moderat',
    severe:   'Schwerwiegend',
  },

  // ── Error states ───────────────────────────────────────────────
  errors: {
    week_plan:   'Fehler beim Wochenplan: ',
    daily_plan:  'Fehler beim Tagesautopilot: ',
    unknown:     'Unbekannter Fehler.',
    connection:  'Verbindung zum Server fehlgeschlagen. Bitte erneut versuchen.',
  },

  // ── Language selection screen ──────────────────────────────────
  lang_select: {
    title:   'Sprache wählen',
    sub:     'Du kannst dies jederzeit in den Einstellungen ändern.',
    de:      'Deutsch',
    en:      'English',
    auto:    'Automatisch',
    auto_sub:'Basierend auf deinen Browser-Einstellungen',
    confirm: 'Weiter',
  },

  // ── Settings / Language switcher ───────────────────────────────
  settings: {
    language: 'Sprache',
  },

  // ── Adaptive Workout Bridge Card ───────────────────────────────
  bridge: {
    header:             'Wochenplan vs. heutiger Zustand',
    adapted_banner:     'Die KI hat dein geplantes Training angepasst \u2014 nicht gestrichen.',
    on_track_banner:    'Passt zu deinem heutigen Zustand',
    adapted_because:    'Angepasst wegen',
    scheduled_lbl:      'Geplantes Training',
    adaptive_lbl:       'Autopilot-Vorschlag',
    preserved_goal:     'Beibehaltenes Ziel',
    modified_method:    'Angepasste Methode',
    continuity_lbl:     'Zielkontinuit\u00e4t',
    show_why:           'Begr\u00fcndung anzeigen \u25be',
    hide_why:           'Begr\u00fcndung ausblenden \u25b4',
    slot_tooltip:       'Die Einheit wurde an deinen Tageszustand angepasst und z\u00e4hlt weiterhin f\u00fcr deinen Wochenfortschritt.',
    tier_labels: {
      AS_PLANNED:           'Wie geplant',
      DELOAD_SAME_GOAL:     'Deload \u2014 gleiches Ziel',
      ACTIVATION_TECHNIQUE: 'Aktivierung \u2014 Technikfokus',
      RECOVERY_CROSSOVER:   'Mobilit\u00e4t \u2014 sanfte Aktivierung',
      FULL_RECOVERY:        'Vollst\u00e4ndige Erholung',
    },
    slot_status: {
      SCHEDULED:             { label: 'Geplant',                   cls: 'bridge-slot--scheduled'  },
      COMPLETED_AS_PLANNED:  { label: 'Abgeschlossen',             cls: 'bridge-slot--completed'  },
      ADAPTED_AND_COMPLETED: { label: '\u2713 Angepasst erledigt', cls: 'bridge-slot--adapted'    },
      SKIPPED:               { label: '\u00dcbersprungen',         cls: 'bridge-slot--skipped'    },
      RESCHEDULED:           { label: 'Verschoben',                cls: 'bridge-slot--rescheduled'},
    },
  },
};

export default de;
