// ============================================================
// WORKOUT APP — DATA LAYER
// ============================================================

const APP_VERSION = 'workout-v37';
const ACCENT = '#126960';

const DAY_COLORS = { A: '#cf4518', B: '#2164c7', C: '#087569', D: '#784bbb' };
// Darker companions for gradient fills (CTA cards, primary buttons)
const DAY_COLORS_DARK = { A: '#b93712', B: '#1c54aa', C: '#065a51', D: '#653e9e' };
// Gradient helper — falls back to a flat color for unknown ids
const dayGradient = (id) => {
  const c = DAY_COLORS[id], d = DAY_COLORS_DARK[id];
  return c && d ? `linear-gradient(150deg, ${c} 0%, ${d} 100%)` : (c || ACCENT);
};

const PROGRAM_DAYS = [
  {
    id: 'A', name: 'Lower — Quad', day: 'Monday', shortDay: 'Mon',
    exercises: [
      { id: 'leg-press',            name: 'Leg Press',              sets: 4, repRange: '8–10', rpe: 8 },
      { id: 'bulgarian-split',      name: 'Bulgarian Split Squat',  sets: 3, repRange: '10–12', rpe: 8 },
      { id: 'lunges',               name: 'DB Lunges',              sets: 3, repRange: '12', rpe: 7 },
      { id: 'leg-extension',        name: 'Leg Extension',          sets: 3, repRange: '12–15', rpe: 7 },
      { id: 'calf-raise',           name: 'Standing Calf Raise',    sets: 4, repRange: '12–15', rpe: 7 },
    ]
  },
  {
    id: 'B', name: 'Upper — Push', day: 'Tuesday', shortDay: 'Tue',
    exercises: [
      { id: 'machine-chest',        name: 'Machine Chest Press',    sets: 4, repRange: '8–10',  rpe: 8, note: '★ Favourite — focus on stretch' },
      { id: 'incline-db',           name: 'Incline DB Press',       sets: 3, repRange: '10–12', rpe: 8 },
      { id: 'cable-fly',            name: 'Cable Fly',              sets: 3, repRange: '12–15', rpe: 7 },
      { id: 'barbell-ohp',          name: 'Barbell OHP',            sets: 3, repRange: '8–10',  rpe: 8 },
      { id: 'cable-lateral',        name: 'Cable Lateral Raise',    sets: 3, repRange: '15',    rpe: 7 },
      { id: 'tricep-pushdown',      name: 'Tricep Pushdown',        sets: 3, repRange: '12–15', rpe: 7 },
      { id: 'oh-tricep',            name: 'OH Tricep Extension',    sets: 3, repRange: '12–15', rpe: 7 },
    ]
  },
  {
    id: 'C', name: 'Upper — Pull', day: 'Thursday', shortDay: 'Thu',
    exercises: [
      { id: 'pullup',               name: 'Pull Ups',               sets: 4, repRange: '6–8',   rpe: 8, note: '★ Priority pull' },
      { id: 'barbell-row',          name: 'Barbell Bent Over Row',  sets: 4, repRange: '8–10',  rpe: 8 },
      { id: 'lat-pulldown',         name: 'Lat Pulldown (neutral)', sets: 3, repRange: '10–12', rpe: 7 },
      { id: 'cable-row',            name: 'Seated Cable Row',       sets: 3, repRange: '10–12', rpe: 7 },
      { id: 'face-pull',            name: 'Face Pull',              sets: 3, repRange: '15–20', rpe: 7 },
      { id: 'barbell-curl',         name: 'Barbell Curl',           sets: 3, repRange: '10–12', rpe: 7 },
      { id: 'incline-db-curl',      name: 'Incline DB Curl',        sets: 3, repRange: '12–15', rpe: 7 },
    ]
  },
  {
    id: 'D', name: 'Lower — Posterior', day: 'Friday', shortDay: 'Fri',
    exercises: [
      { id: 'deadlift',             name: 'Conventional Deadlift',  sets: 4, repRange: '5–6',   rpe: 8, note: 'Main strength lift — brace hard' },
      { id: 'rdl',                  name: 'Romanian Deadlift',      sets: 3, repRange: '8–10',  rpe: 8 },
      { id: 'hip-thrust',           name: 'Machine Hip Thrust',     sets: 3, repRange: '10–12', rpe: 7 },
      { id: 'leg-curl',             name: 'Seated Leg Curl',        sets: 3, repRange: '12–15', rpe: 7 },
      { id: 'nordic',               name: 'Nordic Curl',            sets: 3, repRange: '6–8',   rpe: 8 },
    ]
  },
];

const DEFAULT_WEIGHTS = {
  'leg-press':       { w: 200 }, 'bulgarian-split': { w: 50 },
  'lunges':          { w: 40 },  'leg-extension':   { w: 80 },
  'calf-raise':      { w: 135 }, 'machine-chest':   { w: 120 },
  'incline-db':      { w: 50 },  'cable-fly':       { w: 30 },
  'barbell-ohp':     { w: 115 }, 'cable-lateral':   { w: 20 },
  'tricep-pushdown': { w: 70 },  'oh-tricep':       { w: 50 },
  'pullup':          { w: 0 },   'barbell-row':     { w: 135 },
  'lat-pulldown':    { w: 110 }, 'cable-row':       { w: 90 },
  'face-pull':       { w: 40 },  'barbell-curl':    { w: 60 },
  'incline-db-curl': { w: 25 },  'deadlift':        { w: 270 },
  'rdl':             { w: 215 }, 'hip-thrust':      { w: 180 },
  'leg-curl':        { w: 100 }, 'nordic':          { w: 0 },
};

function makeSeedHistory() {
  const now = Date.now();
  const day = 86400000;
  return [
    { id: 'h1', dayId: 'A', date: now - 25*day, name: 'Lower — Quad',      duration: 58, sets: 17, topLifts: [{ name: 'Leg Press', w: 185 }] },
    { id: 'h2', dayId: 'B', date: now - 24*day, name: 'Upper — Push',      duration: 62, sets: 20, topLifts: [{ name: 'Machine Chest', w: 115 }] },
    { id: 'h3', dayId: 'C', date: now - 22*day, name: 'Upper — Pull',      duration: 64, sets: 21, topLifts: [{ name: 'Barbell Row', w: 135 }] },
    { id: 'h4', dayId: 'D', date: now - 21*day, name: 'Lower — Posterior', duration: 55, sets: 16, topLifts: [{ name: 'Deadlift', w: 265 }] },
    { id: 'h5', dayId: 'A', date: now - 14*day, name: 'Lower — Quad',      duration: 60, sets: 17, topLifts: [{ name: 'Leg Press', w: 195 }] },
    { id: 'h6', dayId: 'B', date: now - 13*day, name: 'Upper — Push',      duration: 65, sets: 20, topLifts: [{ name: 'Machine Chest', w: 120 }] },
    { id: 'h7', dayId: 'C', date: now -  7*day, name: 'Upper — Pull',      duration: 63, sets: 21, topLifts: [{ name: 'Barbell Row', w: 135 }] },
    { id: 'h8', dayId: 'D', date: now -  6*day, name: 'Lower — Posterior', duration: 57, sets: 16, topLifts: [{ name: 'Deadlift', w: 270 }] },
  ];
}

const LIFT_HISTORY = {
  'Deadlift':      [245, 250, 255, 255, 260, 265, 265, 270],
  'Machine Chest': [100, 105, 110, 110, 115, 115, 120, 120],
  'Barbell Row':   [115, 120, 120, 125, 130, 130, 135, 135],
  'Barbell OHP':   [100, 100, 105, 105, 110, 110, 115, 115],
};

// Keep movement patterns for swaps; use one primary muscle per set for totals.
const SWAP_CATEGORY_META = {
  'h-push': { muscle: 'Chest', shortLabel: 'Horizontal push', label: 'Chest / Horizontal push' },
  'v-push': { muscle: 'Shoulders', shortLabel: 'Vertical push', label: 'Shoulders / Vertical push' },
  'lateral': { muscle: 'Shoulders', shortLabel: 'Lateral raise', label: 'Shoulders / Lateral raise' },
  'rear-delt': { muscle: 'Shoulders', shortLabel: 'Rear delts', label: 'Shoulders / Rear delts' },
  'h-pull': { muscle: 'Back', shortLabel: 'Row', label: 'Back / Row' },
  'v-pull': { muscle: 'Back', shortLabel: 'Vertical pull', label: 'Back / Vertical pull' },
  'biceps': { muscle: 'Biceps', shortLabel: 'Curl', label: 'Biceps / Curl' },
  'triceps': { muscle: 'Triceps', shortLabel: 'Extension', label: 'Triceps / Extension' },
  'quad': { muscle: 'Quads', shortLabel: 'Knee dominant', label: 'Quads / Knee dominant' },
  'hamstrings': { muscle: 'Hamstrings', shortLabel: 'Leg curl', label: 'Hamstrings / Leg curl' },
  'hinge': { muscle: 'Hamstrings', shortLabel: 'Hip hinge', label: 'Hamstrings / Hip hinge' },
  'glutes': { muscle: 'Glutes', shortLabel: 'Hip extension', label: 'Glutes / Hip extension' },
  'calves': { muscle: 'Calves', shortLabel: 'Calf raise', label: 'Calves / Calf raise' },
  'core': { muscle: 'Core', shortLabel: 'Trunk', label: 'Core / Trunk' },
};

const SWAP_CANDIDATES = {
  'h-push': [
    { id: 'machine-chest', name: 'Machine Chest Press' },
    { id: 'barbell-bench', name: 'Barbell Bench Press' },
    { id: 'db-bench', name: 'DB Bench Press' },
    { id: 'incline-db', name: 'Incline DB Press' },
    { id: 'push-up', name: 'Push Up' },
    { id: 'cable-fly', name: 'Cable Fly' },
    { id: 'pec-dec', name: 'Pec Dec' },
    { id: 'incline-barbell-bench-press', name: 'Incline Barbell Bench Press' },
    { id: 'smith-machine-bench-press', name: 'Smith Machine Bench Press' },
    { id: 'incline-chest-press-machine', name: 'Incline Chest Press Machine' },
    { id: 'decline-db-press', name: 'Decline DB Press' },
    { id: 'db-chest-fly', name: 'DB Chest Fly' },
    { id: 'low-to-high-cable-fly', name: 'Low to High Cable Fly' },
    { id: 'weighted-push-up', name: 'Weighted Push Up' },
    { id: 'chest-dip', name: 'Chest Dip' },
    { id: 'single-arm-cable-press', name: 'Single Arm Cable Press' },
  ],
  'v-push': [
    { id: 'barbell-ohp', name: 'Barbell OHP' },
    { id: 'seated-press', name: 'Seated Machine Press' },
    { id: 'db-shoulder-press', name: 'DB Shoulder Press' },
    { id: 'arnold-press', name: 'Arnold Press' },
    { id: 'standing-db-press', name: 'Standing DB Press' },
    { id: 'landmine-press', name: 'Landmine Press' },
    { id: 'smith-machine-shoulder-press', name: 'Smith Machine Shoulder Press' },
    { id: 'seated-barbell-ohp', name: 'Seated Barbell OHP' },
    { id: 'push-press', name: 'Push Press' },
    { id: 'half-kneeling-db-press', name: 'Half Kneeling DB Press' },
  ],
  'lateral': [
    { id: 'cable-lateral', name: 'Cable Lateral Raise' },
    { id: 'db-lateral', name: 'DB Lateral Raise' },
    { id: 'machine-lateral-raise', name: 'Machine Lateral Raise' },
    { id: 'lean-away-cable-raise', name: 'Lean Away Cable Raise' },
    { id: 'incline-lateral-raise', name: 'Incline Lateral Raise' },
    { id: 'single-arm-lateral-raise', name: 'Single Arm Lateral Raise' },
  ],
  'rear-delt': [
    { id: 'face-pull', name: 'Face Pull' },
    { id: 'rear-delt-fly', name: 'Rear Delt Fly' },
    { id: 'reverse-pec-dec', name: 'Reverse Pec Dec' },
    { id: 'cable-reverse-fly', name: 'Cable Reverse Fly' },
    { id: 'bent-over-db-reverse-fly', name: 'Bent Over DB Reverse Fly' },
    { id: 'chest-supported-rear-delt-row', name: 'Chest Supported Rear Delt Row' },
    { id: 'band-pull-apart', name: 'Band Pull Apart' },
  ],
  'h-pull': [
    { id: 'barbell-row', name: 'Barbell Row' },
    { id: 'db-row', name: 'DB Row' },
    { id: 'cable-row', name: 'Seated Cable Row' },
    { id: 'machine-row', name: 'Machine Row' },
    { id: 'chest-row', name: 'Chest Supported Row' },
    { id: 't-bar-row', name: 'T-Bar Row' },
    { id: 'pendlay-row', name: 'Pendlay Row' },
    { id: 'single-arm-cable-row', name: 'Single Arm Cable Row' },
    { id: 'meadows-row', name: 'Meadows Row' },
    { id: 'inverted-row', name: 'Inverted Row' },
    { id: 'wide-grip-cable-row', name: 'Wide Grip Cable Row' },
    { id: 'incline-db-row', name: 'Incline DB Row' },
    { id: 'seal-row', name: 'Seal Row' },
  ],
  'v-pull': [
    { id: 'pullup', name: 'Pull Ups' },
    { id: 'chinup', name: 'Chin Ups' },
    { id: 'lat-pulldown', name: 'Lat Pulldown (bar)' },
    { id: 'neutral-pull', name: 'Lat Pulldown (neutral)' },
    { id: 'str-pulldown', name: 'Straight Arm Pulldown' },
    { id: 'assisted-pull-up', name: 'Assisted Pull Up' },
    { id: 'weighted-pull-up', name: 'Weighted Pull Up' },
    { id: 'single-arm-lat-pulldown', name: 'Single Arm Lat Pulldown' },
    { id: 'underhand-lat-pulldown', name: 'Underhand Lat Pulldown' },
    { id: 'wide-grip-lat-pulldown', name: 'Wide Grip Lat Pulldown' },
    { id: 'kneeling-cable-pulldown', name: 'Kneeling Cable Pulldown' },
    { id: 'machine-pullover', name: 'Machine Pullover' },
  ],
  'biceps': [
    { id: 'barbell-curl', name: 'Barbell Curl' },
    { id: 'hammer-curl', name: 'Hammer Curl' },
    { id: 'incline-db-curl', name: 'Incline DB Curl' },
    { id: 'ez-bar-curl', name: 'EZ Bar Curl' },
    { id: 'preacher-curl', name: 'Preacher Curl' },
    { id: 'cable-curl', name: 'Cable Curl' },
    { id: 'db-curl', name: 'DB Curl' },
    { id: 'concentration-curl', name: 'Concentration Curl' },
    { id: 'bayesian-cable-curl', name: 'Bayesian Cable Curl' },
    { id: 'spider-curl', name: 'Spider Curl' },
    { id: 'reverse-curl', name: 'Reverse Curl' },
    { id: 'machine-curl', name: 'Machine Curl' },
  ],
  'triceps': [
    { id: 'tricep-pushdown', name: 'Tricep Pushdown' },
    { id: 'oh-tricep', name: 'OH Tricep Extension' },
    { id: 'dips', name: 'Dips' },
    { id: 'rope-pushdown', name: 'Rope Pushdown' },
    { id: 'skull-crusher', name: 'Skull Crusher' },
    { id: 'close-grip-bench-press', name: 'Close Grip Bench Press' },
    { id: 'single-arm-pushdown', name: 'Single Arm Pushdown' },
    { id: 'db-overhead-extension', name: 'DB Overhead Extension' },
    { id: 'cable-kickback', name: 'Cable Kickback' },
    { id: 'machine-triceps-extension', name: 'Machine Triceps Extension' },
  ],
  'quad': [
    { id: 'leg-press', name: 'Leg Press' },
    { id: 'back-squat', name: 'Barbell Back Squat' },
    { id: 'bulgarian-split', name: 'Bulgarian Split Squat' },
    { id: 'lunges', name: 'DB Lunges' },
    { id: 'goblet-squat', name: 'Goblet Squat' },
    { id: 'hack-squat', name: 'Hack Squat' },
    { id: 'step-ups', name: 'Step Ups' },
    { id: 'leg-extension', name: 'Leg Extension' },
    { id: 'front-squat', name: 'Front Squat' },
    { id: 'smith-machine-squat', name: 'Smith Machine Squat' },
    { id: 'belt-squat', name: 'Belt Squat' },
    { id: 'pendulum-squat', name: 'Pendulum Squat' },
    { id: 'reverse-lunge', name: 'Reverse Lunge' },
    { id: 'walking-lunge', name: 'Walking Lunge' },
    { id: 'single-leg-press', name: 'Single Leg Press' },
    { id: 'heel-elevated-squat', name: 'Heel Elevated Squat' },
    { id: 'split-squat', name: 'Split Squat' },
  ],
  'hamstrings': [
    { id: 'leg-curl', name: 'Seated Leg Curl' },
    { id: 'nordic', name: 'Nordic Curl' },
    { id: 'lying-leg-curl', name: 'Lying Leg Curl' },
    { id: 'standing-leg-curl', name: 'Standing Leg Curl' },
    { id: 'single-leg-seated-curl', name: 'Single Leg Seated Curl' },
    { id: 'glute-ham-raise', name: 'Glute Ham Raise' },
    { id: 'slider-leg-curl', name: 'Slider Leg Curl' },
  ],
  'hinge': [
    { id: 'rdl', name: 'Romanian Deadlift' },
    { id: 'good-morning', name: 'Good Morning' },
    { id: 'db-romanian-deadlift', name: 'DB Romanian Deadlift' },
    { id: 'single-leg-rdl', name: 'Single Leg RDL' },
    { id: 'stiff-leg-deadlift', name: 'Stiff Leg Deadlift' },
    { id: 'smith-machine-rdl', name: 'Smith Machine RDL' },
    { id: 'b-stance-rdl', name: 'B Stance RDL' },
  ],
  'glutes': [
    { id: 'deadlift', name: 'Conventional Deadlift' },
    { id: 'trap-bar-deadlift', name: 'Trap Bar Deadlift' },
    { id: 'hip-thrust', name: 'Machine Hip Thrust' },
    { id: 'barbell-hip-thrust', name: 'Barbell Hip Thrust' },
    { id: 'db-hip-thrust', name: 'DB Hip Thrust' },
    { id: 'glute-bridge', name: 'Glute Bridge' },
    { id: 'cable-pull-through', name: 'Cable Pull Through' },
    { id: 'cable-glute-kickback', name: 'Cable Glute Kickback' },
    { id: 'sumo-deadlift', name: 'Sumo Deadlift' },
    { id: 'hip-abduction-machine', name: 'Hip Abduction Machine' },
    { id: 'single-leg-hip-thrust', name: 'Single Leg Hip Thrust' },
    { id: 'glute-bias-back-extension', name: 'Glute Bias Back Extension' },
  ],
  'calves': [
    { id: 'calf-raise', name: 'Standing Calf Raise' },
    { id: 'seated-calf-raise', name: 'Seated Calf Raise' },
    { id: 'leg-press-calf-raise', name: 'Leg Press Calf Raise' },
    { id: 'single-leg-calf-raise', name: 'Single Leg Calf Raise' },
    { id: 'smith-machine-calf-raise', name: 'Smith Machine Calf Raise' },
    { id: 'donkey-calf-raise', name: 'Donkey Calf Raise' },
  ],
  'core': [
    { id: 'cable-crunch', name: 'Cable Crunch' },
    { id: 'hanging-knee-raise', name: 'Hanging Knee Raise' },
    { id: 'hanging-leg-raise', name: 'Hanging Leg Raise' },
    { id: 'ab-wheel-rollout', name: 'Ab Wheel Rollout' },
    { id: 'machine-crunch', name: 'Machine Crunch' },
    { id: 'reverse-crunch', name: 'Reverse Crunch' },
    { id: 'pallof-press', name: 'Pallof Press' },
    { id: 'dead-bug', name: 'Dead Bug' },
    { id: 'cable-woodchop', name: 'Cable Woodchop' },
  ],
};

const SWAP_GROUPS = Object.fromEntries(Object.entries(SWAP_CANDIDATES).flatMap(
  ([key, items]) => items.map(ex => [ex.id, key])
));
const MUSCLES = [...new Set(Object.values(SWAP_CATEGORY_META).map(g => g.muscle))];

function exerciseGroup(ex) {
  // Known IDs also resolve older logs tagged with the broad "posterior" category.
  return SWAP_GROUPS[ex.id] || ex.category;
}

function primaryMuscle(ex) {
  return SWAP_CATEGORY_META[exerciseGroup(ex)]?.muscle || 'Other';
}

const WORKOUT_LIMIT = 120 * 60 * 1000;

function localDateKey(ts) {
  const date = new Date(ts);
  const pad = n => String(n).padStart(2, '0');
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

// Which program slots feed the "Key Lifts" card on the Home screen.
// histKey = the matching key in LIFT_HISTORY for the progression data.
const KEY_LIFT_SLOTS = [
  { histKey: 'Deadlift',      dayId: 'D', slotIdx: 0 },
  { histKey: 'Machine Chest', dayId: 'B', slotIdx: 0 },
  { histKey: 'Barbell Row',   dayId: 'C', slotIdx: 1 },
  { histKey: 'Barbell OHP',   dayId: 'B', slotIdx: 3 },
];

const WAPP_STORAGE_KEYS = [
  'wapp_profile',
  'wapp_history',
  'wapp_weights',
  'wapp_tab',
  'wapp_tweaks',
  'wapp_program_swaps',
  'wapp_day_names',
  'wapp_deletions',
  'wapp_additions',
  'wapp_exercise_meta',
  'wapp_day_order',
  'wapp_custom_exercises',
  'wapp_week',
  'wapp_active_workout',
];

// Applies saved exercise overrides to PROGRAM_DAYS.
// overrides format: { "C:2": { id: "lat-pulldown", name: "Lat Pulldown (neutral)" }, ... }
// where the key is dayId:slotIndex (position in the exercises array).
function applyProgramSwaps(days, overrides) {
  if (!overrides || Object.keys(overrides).length === 0) return days;
  return days.map(day => ({
    ...day,
    exercises: day.exercises.map((ex, i) => {
      const override = overrides[`${day.id}:${i}`];
      return override ? { ...ex, id: override.id, name: override.name, category: override.category } : ex;
    })
  }));
}

const PROGRESSION_DEFAULTS = {
  main: { method: 'linear', step: 5 },
  accessory: { method: 'double', step: 2.5 },
};

function progressionRule(settings, isMain) {
  const key = isMain ? 'main' : 'accessory';
  const rule = settings?.[key];
  return rule && ['linear', 'double', 'manual'].includes(rule.method) && [1, 2.5, 5, 10].includes(rule.step)
    ? rule : PROGRESSION_DEFAULTS[key];
}

function targetReps(ex, rule) {
  const range = String(ex.repRange).match(/^\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*$/);
  if (!range || !Number(range[1]) || Number(range[2]) < Number(range[1])) return null;
  return Number(rule.method === 'linear' ? range[1] : range[2] || range[1]);
}

// Only a full prescription at one load establishes a new working weight.
// Extra sets still count toward records and volume.
function nextLoad(ex, sets, settings) {
  const logged = sets.filter(s => s.logged);
  if (!logged.length) return null;
  const topWeight = Math.max(...logged.map(s => s.weight));
  const rule = progressionRule(settings, ex.isMain);
  const result = { topWeight, method: rule.method, nextWeight: null, increase: 0 };
  if (rule.method === 'manual') return result;
  const prescribed = sets.slice(0, ex.sets);
  const threshold = targetReps(ex, rule);
  if (!threshold || !ex.sets || prescribed.length < ex.sets || prescribed.some(s => !s.logged)) return result;
  const weight = prescribed[0].weight;
  if (prescribed.some(s => s.weight !== weight)) return result;
  const increase = weight > 0 && prescribed.every(s => s.reps >= threshold) ? rule.step : 0;
  return { ...result, weight, threshold, increase, nextWeight: weight + increase };
}

function setVolume(set) {
  return set.weight * set.reps;
}

function sessionVolume(session) {
  const sets = (session.exerciseLog || []).flatMap(ex => ex.sets);
  if (sets.length !== session.sets || sets.some(s => !Number.isFinite(s.weight) || !Number.isFinite(s.reps))) return null;
  return sets.reduce((sum, set) => sum + setVolume(set), 0);
}

function formatVolume(lb) {
  return lb == null ? 'Unavailable' : lb.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' lb';
}

function trainingWeek(days, history, week) {
  const sessions = history.filter(s => s.week === week);
  const groups = [...MUSCLES, 'Other'].map(name => ({ name, target: 0, done: 0 }));
  const byName = new Map(groups.map(g => [g.name, g]));
  const groupFor = ex => byName.get(primaryMuscle(ex));
  days.forEach(day => day.exercises.forEach(ex => { groupFor(ex).target += ex.sets; }));
  let volume = 0;
  let sets = 0;
  let cardioMinutes = 0;
  sessions.forEach(session => {
    if (session.type === 'cardio') {
      cardioMinutes += session.duration;
      return;
    }
    sets += session.sets;
    const lb = sessionVolume(session);
    if (lb == null) volume = null;
    else if (volume != null) volume += lb;
    let counted = 0;
    (session.exerciseLog || []).forEach(ex => {
      groupFor(ex).done += ex.sets.length;
      counted += ex.sets.length;
    });
    groups[groups.length - 1].done += Math.max(0, session.sets - counted);
  });
  return { sets, volume, cardioMinutes, sessions: sessions.length,
    groups: groups.filter(g => g.name !== 'Other' || g.target || g.done) };
}

function parseHistory(raw) {
  const list = JSON.parse(raw ?? '[]');
  if (!Array.isArray(list) || list.some(s => !s?.id || !Number.isFinite(s.date) ||
      !Number.isInteger(s.sets) || s.sets < 0 || typeof s.name !== 'string' ||
      (s.type === 'cardio' && (!['zone2','sprints'].includes(s.activity) || !Number.isInteger(s.duration) || s.duration < 1)) ||
      (s.topLifts != null && !Array.isArray(s.topLifts)) ||
      (s.exerciseLog != null && (!Array.isArray(s.exerciseLog) || s.exerciseLog.some(ex =>
        !ex?.id || typeof ex.name !== 'string' || !Array.isArray(ex.sets) ||
        ex.sets.some(set => !Number.isFinite(set?.weight) || !Number.isFinite(set.reps))))))) {
    throw new Error('Invalid session history');
  }
  return list;
}

Object.assign(window, { localDateKey, WORKOUT_LIMIT, exerciseGroup, primaryMuscle, MUSCLES, progressionRule, targetReps, nextLoad, trainingWeek, sessionVolume, formatVolume, setVolume, parseHistory, APP_VERSION, PROGRAM_DAYS, DEFAULT_WEIGHTS, DAY_COLORS, DAY_COLORS_DARK, dayGradient, ACCENT, makeSeedHistory, LIFT_HISTORY, KEY_LIFT_SLOTS, WAPP_STORAGE_KEYS, SWAP_GROUPS, SWAP_CATEGORY_META, SWAP_CANDIDATES, applyProgramSwaps });
