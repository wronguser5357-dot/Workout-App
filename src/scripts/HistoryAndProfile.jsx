// ============================================================
// HISTORY + PROFILE SCREENS
// ============================================================

// ---- SWIPEABLE SESSION ROW ----
function SwipeableSessionRow({ children, onDelete, isLast }) {
  const [offset, setOffset]   = useState(0);
  const [settled, setSettled] = useState(true);
  const startX    = useRef(null);
  const startY    = useRef(null);
  const startOff  = useRef(0);
  const dragging  = useRef(false);
  const direction = useRef(null);
  const DELETE_W  = 80;
  const THRESHOLD = 40;

  function onTouchStart(e) {
    startX.current    = e.touches[0].clientX;
    startY.current    = e.touches[0].clientY;
    startOff.current  = offset;
    dragging.current  = true;
    direction.current = null;
    setSettled(false);
  }

  function onTouchMove(e) {
    if (!dragging.current) return;
    const dx = e.touches[0].clientX - startX.current;
    const dy = Math.abs(e.touches[0].clientY - startY.current);
    if (direction.current === null) {
      if (Math.abs(dx) > 4 || dy > 4) direction.current = Math.abs(dx) > dy ? 'h' : 'v';
      return;
    }
    if (direction.current === 'v') return;
    setOffset(Math.max(0, Math.min(DELETE_W, startOff.current - dx)));
  }

  function onTouchEnd() {
    dragging.current = false;
    setSettled(true);
    setOffset(prev => prev > THRESHOLD ? DELETE_W : 0);
  }

  if (!onDelete) return <div className="example-row">{children}</div>;

  const spring = 'transform 0.65s cubic-bezier(0.34, 2.4, 0.64, 1)';
  const snap   = 'transform 0.5s cubic-bezier(0.34, 1.5, 0.64, 1)';

  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 14, marginBottom: 10, transform: 'translateZ(0)', WebkitTransform: 'translateZ(0)' }}>
      {/* Delete button behind */}
      <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: DELETE_W, background: offset ? '#ef4444' : 'transparent', borderRadius: '0 14px 14px 0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <button tabIndex={offset ? 0 : -1} onClick={() => { setOffset(0); onDelete(); }}
          style={{ width: '100%', height: '100%', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
            <path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
          </svg>
          <span style={{ fontSize: 10, color: '#fff', fontWeight: 700 }}>Delete</span>
        </button>
      </div>
      {/* Swipeable content */}
      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        style={{ touchAction: 'pan-y', transform: `translateX(-${offset}px)`, transition: settled ? (offset === 0 ? snap : spring) : 'none' }}>
        {children}
      </div>
    </div>
  );
}

const shortDate = ts => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const fullDate = ts => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const loadLabel = lb => lb === 0 ? 'BW' : lb + ' lb';

function LiftTrend({ series, workingWeight, sessionId }) {
  const [metric, setMetric] = useState(() => series.every(point => !point.weight) ? 'reps' : 'weight');
  const [cursor, setCursor] = useState(() => {
    const index = series.findIndex(point => point.id === sessionId);
    return index === -1 ? null : index;
  });
  const values = series.map(point => point[metric]);
  const last = values.length - 1;
  const selected = cursor == null ? last : Math.min(cursor, last);
  const point = series[selected];
  const value = values[selected];
  const change = selected > 0 ? value - values[selected - 1] : null;
  const unit = metric === 'reps' ? 'reps' : 'lb';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x = i => last ? 100 * i / last : 50;
  const y = v => min === max ? 50 : 90 - (v - min) * 80 / (max - min);
  const line = values.map((v,i) => x(i) + ',' + y(v)).join(' ');
  function scrub(e) {
    const bounds = e.currentTarget.getBoundingClientRect();
    const fraction = (e.clientX - bounds.left) / bounds.width;
    setCursor(Math.min(last, Math.max(0, Math.round(fraction * last))));
  }
  const reading = value.toLocaleString('en-US') + ' ' + unit;
  return (
    <section className="lift-trend">
      <div className="metrics">
        {Object.entries({ weight: 'Top weight', reps: 'Best reps', volume: 'Volume' }).map(([id,label]) =>
          <button key={id} aria-pressed={metric === id} onClick={() => setMetric(id)}>{label}</button>)}
      </div>
      <div className="trend-value" aria-live="polite">
        <strong>{reading}</strong>
        {change != null && <small>{change > 0 ? '+' : ''}{change.toLocaleString('en-US')} {unit} vs prior</small>}
      </div>
      <div className="plot" role="slider" tabIndex={0} aria-label="Workout date" aria-valuemin={1}
        aria-valuemax={series.length} aria-valuenow={selected + 1} aria-valuetext={fullDate(point.date) + ', ' + reading}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); scrub(e); }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e); }}
        onKeyDown={e => {
          const targets = { ArrowLeft: selected-1, ArrowDown: selected-1, ArrowRight: selected+1, ArrowUp: selected+1, Home: 0, End: last };
          if (!Object.hasOwn(targets, e.key)) return;
          e.preventDefault();
          setCursor(Math.min(last, Math.max(0, targets[e.key])));
        }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {[10, 50, 90].map(row => <path key={row} d={'M0 ' + row + 'h100'} stroke="#435050" strokeDasharray="4 4" vectorEffect="non-scaling-stroke"/>)}
          {last > 0 && <polyline points={line} stroke="#ff8056" strokeWidth="2.8" strokeLinejoin="round" fill="none" vectorEffect="non-scaling-stroke"/>}
        </svg>
        {values.length < 32 && values.map((v, i) => <i key={i} style={{ left: x(i) + '%', top: y(v) + '%' }}/>)}
        <div className="cursor" style={{ left: x(selected) + '%' }}><i style={{ top: y(value) + '%' }}/></div>
      </div>
      <div className="plot-dates">
        {last > 0 ? <><span>{shortDate(series[0].date)}</span><span>{shortDate(series[last].date)}</span></> : <span>First recorded session</span>}
      </div>
      <div className="point-detail">
        <header>
          <button aria-label="Previous session" disabled={!selected} onClick={() => setCursor(selected-1)}>&#8249;</button>
          <b>{fullDate(point.date)} &middot; {selected+1}/{last+1}</b>
          <button aria-label="Next session" disabled={selected === last} onClick={() => setCursor(selected+1)}>&#8250;</button>
        </header>
        <div className="point-sets">
          {point.sets.map((set,i) => <div key={i}><small>Set {set.setNumber || i+1}</small><b>{loadLabel(set.weight)} &times; {set.reps}</b></div>)}
        </div>
        {workingWeight != null && <p>Current working weight <b>{loadLabel(workingWeight)}</b></p>}
      </div>
    </section>
  );
}

// A read-only example in the previous full calendar month. Never persisted.
function exampleMonth() {
  const now = new Date();
  return [180, 180, 185, 190, 190, 195, 200, 205].map((weight, i) => {
    const date = new Date(now.getFullYear(), now.getMonth()-1, 2 + i * 3 + Math.floor(i/2), 8, 30).getTime();
    const reps = [10, 10, 9, 8 + i % 3];
    return {
      id: 'example-' + i, date, name: 'Leg Press', dayId: 'A', duration: 16 + i % 4,
      sets: 4, exerciseLog: [{ id: 'leg-press', name: 'Leg Press', sets: reps.map(r => ({ weight, reps: r })) }],
    };
  });
}

function MonthView({ month, setMonth, selectedDay, chooseDay, sessions }) {
  const year = month.getFullYear();
  const index = month.getMonth();
  const today = localDateKey(Date.now());
  const last = new Date(year, index + 1, 0).getDate();
  const dates = Array.from({ length: last }, (_, i) => new Date(year, index, i+1));
  const days = new Map();
  let cardio = 0, sets = 0, lifting = 0;
  for (const session of sessions) {
    const key = localDateKey(session.date);
    if (!days.has(key)) days.set(key, new Set());
    const isCardio = session.type === 'cardio';
    days.get(key).add(isCardio ? 'cardio' : 'strength');
    if (isCardio) cardio += session.duration;
    else {
      sets += session.sets;
      lifting++;
    }
  }
  function move(delta) {
    setMonth(new Date(year, index + delta, 1));
    chooseDay(null);
  }
  return (
    <section className="month-view">
      <header>
        <button onClick={() => move(-1)} aria-label="Previous month">&#8249;</button>
        <h2>{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
        <button disabled={localDateKey(month).slice(0,7) >= today.slice(0,7)} onClick={() => move(1)} aria-label="Next month">&#8250;</button>
      </header>
      <dl>
        <div><dt>Active days</dt><dd>{days.size}</dd></div>
        <div><dt>Lifting</dt><dd>{lifting}</dd></div>
        <div><dt>Sets</dt><dd>{sets}</dd></div>
        <div><dt>Cardio</dt><dd>{cardio} <small>min</small></dd></div>
      </dl>
      <div className="month-grid">
        {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(label => <small key={label}>{label}</small>)}
        {dates.map(date => {
          const key = localDateKey(date);
          const kinds = days.get(key);
          return (
            <button key={key} style={date.getDate() === 1 ? { gridColumnStart: date.getDay()+1 } : undefined}
              aria-label={fullDate(date) + (kinds ? ', ' + [...kinds].join(' and ') : '')}
              aria-current={key === today ? 'date' : undefined} aria-pressed={key === selectedDay}
              disabled={key > today} onClick={() => chooseDay(selectedDay === key ? null : key)}>
              {date.getDate()}
              <span>{kinds?.has('strength') && <i/>}{kinds?.has('cardio') && <i className="aerobic"/>}</span>
            </button>
          );
        })}
      </div>
      <footer><i/> Strength <i className="aerobic"/> Cardio</footer>
    </section>
  );
}

function HistoryScreen({ history, onDeleteSession, initialLift, onChooseLift, weights }) {
  const [view, setView] = useState(initialLift ? 'Progress' : 'Log');
  const [focusSession, setFocusSession] = useState(null);
  const [example, setExample] = useState(false);
  const [sample] = useState(exampleMonth);
  const [month, setMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(null);
  const [expandedSession, setExpandedSession] = useState(null);
  const sessions = React.useMemo(() => [...(example ? sample : history)].sort((a,b) => b.date - a.date), [history, example, sample]);
  const monthSessions = view === 'Calendar' ? sessions.filter(s => localDateKey(s.date).slice(0,7) === localDateKey(month).slice(0,7)) : [];
  const displayed = view === 'Log' ? sessions : selectedDay ? monthSessions.filter(s => localDateKey(s.date) === selectedDay) : monthSessions;
  const liftId = example ? 'leg-press' : initialLift;
  function chooseDay(key) {
    setSelectedDay(key);
    setExpandedSession(null);
  }
  function toggleExample() {
    setFocusSession(null);
    setExample(!example);
    setView(example ? 'Log' : 'Progress');
    setMonth(example ? new Date() : new Date(sample[0].date));
    chooseDay(null);
  }
  // Each point is one session for one exercise ID, even if it appears in two slots.
  const lifts = React.useMemo(() => {
    const byId = new Map();
    for (const session of sessions) {
      for (const ex of session.exerciseLog || []) {
        if (!ex.sets.length) continue;
        if (!byId.has(ex.id)) byId.set(ex.id, { name: ex.name, series: [] });
        const series = byId.get(ex.id).series;
        let point = series[series.length - 1];
        if (point?.id !== session.id) {
          point = { id: session.id, date: session.date, sets: [], weight: 0, reps: 0, volume: 0 };
          series.push(point);
        }
        for (const set of ex.sets) {
          point.sets.push(set);
          point.weight = Math.max(point.weight, set.weight);
          point.reps = Math.max(point.reps, set.reps);
          point.volume += setVolume(set);
        }
      }
    }
    for (const lift of byId.values()) lift.series.reverse();
    return byId;
  }, [sessions]);
  const active = lifts.has(liftId) ? liftId : lifts.keys().next().value;
  const lift = lifts.get(active);
  const top = useRef(null);
  return (
    <div className="training-page history-page" ref={top}>
      <header className="page-heading">
        <h1>History</h1>
        <button className="link-action" onClick={toggleExample}>{example ? 'Exit example' : 'Leg press example'}</button>
      </header>
      {example && <p className="example-label">Example month &middot; 8 leg press workouts</p>}
      <div className="view-switch">
        {['Log', 'Progress', 'Calendar'].map(label => (
          <button key={label} aria-pressed={view === label} onClick={() => { setFocusSession(null); setView(label); }}>{label}</button>
        ))}
      </div>
      {view === 'Calendar' && <MonthView month={month} setMonth={setMonth} selectedDay={selectedDay} chooseDay={chooseDay} sessions={monthSessions}/>}
      {view === 'Progress' && (
      lift ? (
        <>
          <select className="lift-select" aria-label="Exercise history" value={active} onChange={e => { setFocusSession(null); onChooseLift(e.target.value); }}>
            {[...lifts].map(([id, entry]) => <option key={id} value={id}>{entry.name}</option>)}
          </select>
          <LiftTrend key={String(example) + active} sessionId={focusSession} series={lift.series} workingWeight={example ? null : weights[active]?.w}/>
        </>
      ) : <div className="empty-trend"><div className="log-mark"><i/><i/><i/></div><h2>No lift history yet</h2></div>)}
      {view !== 'Progress' && <>
        <header className="log-heading">
          <h2>{view === 'Log' ? 'Recent workouts' : selectedDay ? fullDate(new Date(selectedDay + 'T12:00:00')) : 'This month'}</h2>
          {view === 'Calendar' && selectedDay
            ? <button className="link-action" onClick={() => chooseDay(null)}>Full month</button>
            : <small>{displayed.length} {displayed.length === 1 ? 'session' : 'sessions'}</small>}
        </header>
        {!displayed.length && <p className="no-entries">No workouts recorded.</p>}
      {displayed.map(session => {
        const open = expandedSession === session.id || (expandedSession === null && (!!selectedDay || session === displayed[0]));
        const cardio = session.type === 'cardio';
        const volume = sessionVolume(session);
        const names = session.exerciseLog?.map(ex => ex.name) || [];
        return (
          <SwipeableSessionRow key={session.id} onDelete={example ? null : () => onDeleteSession(session.id)}>
            <div className="session-entry">
              <button aria-expanded={!!open} onClick={() => setExpandedSession(open ? false : session.id)}>
                <span className="day-letter" style={{ color: cardio ? ACCENT : DAY_COLORS[session.dayId] }}>{cardio ? (session.activity === 'zone2' ? 'Z2' : 'SP') : session.dayId}</span>
                <div>
                  <b>{session.name}</b>
                  <small>{cardio ? 'Cardio' : session.sets + (session.sets === 1 ? ' set' : ' sets')} &middot; {session.duration} min{!cardio && volume != null && ' · ' + formatVolume(volume)}</small>
                </div>
                <time>{shortDate(session.date)}</time>
                <span className="chevron" aria-hidden="true">&#8250;</span>
              </button>
              {!open && names.length > 0 && <p>{names.join(' · ')}</p>}
              {open && <div className="session-detail">
                <div>{fullDate(session.date)}{session.week && ' · Week ' + session.week}
                  {!cardio && <span>{new Date(session.date).toLocaleTimeString('en-US', {hour:'numeric', minute:'2-digit'})}</span>}
                </div>
                {session.autoFinished && <small>Auto-finished</small>}
                {session.exerciseLog?.map((ex,i) => (
                  <section key={i}>
                    <button className="link-action" onClick={() => {
                      setFocusSession(session.id);
                      if (!example) onChooseLift(ex.id);
                      setView('Progress');
                      top.current.closest('.screen-scroll').scrollTo({ top: 0, behavior: 'smooth' });
                    }}>{ex.name} &#8599;</button>
                    {ex.sets.map((set,j) =>
                      <div key={j}><span>Set {set.setNumber || j+1}</span><b>{loadLabel(set.weight)} &times; {set.reps}</b></div>)}
                  </section>
                ))}
                {!names.length && session.topLifts?.map((ex,i) => <div key={i}>{ex.name}<b>{loadLabel(ex.w)}</b></div>)}
                {session.notes && <section><b>Notes</b><p>{session.notes}</p></section>}
              </div>}
            </div>
          </SwipeableSessionRow>
        );
      })}
      </>}
    </div>
  );
}

// ============================================================
// PROFILE SCREEN
// ============================================================

function ProgressionSettings({ settings, onChange }) {
  return (
    <section className="progression-settings">
      <h2>Progression</h2>
      {['main','accessory'].map(key => {
        const rule = progressionRule(settings, key === 'main');
        const label = key === 'main' ? 'Starred lifts' : 'Accessories';
        const update = patch => onChange({ ...settings, [key]: { ...rule, ...patch } });
        return (
          <div key={key}>
            <b>{label}</b>
            <div className="rule-select">
              <select aria-label={label + ' progression'} value={rule.method} onChange={e => update({ method: e.target.value })}>
                <option value="linear">Linear</option>
                <option value="double">Double progression</option>
                <option value="manual">Manual</option>
              </select>
              {rule.method !== 'manual' && <select aria-label={label + ' increment'} value={rule.step} onChange={e => update({ step: Number(e.target.value) })}>
                {[1, 2.5, 5, 10].map(step => <option key={step} value={step}>+{step} lb</option>)}
              </select>}
            </div>
            <p>{rule.method === 'manual' ? 'Working weight stays fixed until edited.' :
              'Increase after every planned set reaches the ' + (rule.method === 'linear' ? 'low' : 'high') + ' end of the rep range at the same weight.'}</p>
          </div>
        );
      })}
    </section>
  );
}

function ProfileScreen({ weights, onUpdateWeight, tweaks = {}, onUpdateTweak, programDays, onDeleteAll }) {
  const [editingWeight, setEditingWeight] = useState(null); // which weight row is open
  const [weightVal,     setWeightVal]     = useState(0);
  const [backupMsg,     setBackupMsg]     = useState('');
  const fileInputRef = useRef(null);

  async function handleExportBackup() {
    const data = {};
    WAPP_STORAGE_KEYS.forEach(key => {
      const value = localStorage.getItem(key);
      if (value !== null) data[key] = value;
    });

    if (data.wapp_history == null) data.wapp_history = '[]';
    const backup = {
      app: 'Workout',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      data,
    };
    const json = JSON.stringify(backup, null, 2);
    const filename = `workout-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([json], { type: 'application/json' });
    const file = new File([blob], filename, { type: 'application/json' });

    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Workout backup' });
        setBackupMsg('Backup exported.');
        return;
      }
    } catch (e) {
      if (e.name === 'AbortError') return;
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBackupMsg('Backup downloaded.');
  }

  function handleImportBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const data = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
        if (parsed.app && parsed.app !== 'Workout') throw new Error();
        if (typeof data.wapp_history !== 'string' || !data.wapp_weights) throw new Error();
        const sessions = parseHistory(data.wapp_history);
        const isRecord = v => !!v && typeof v === 'object' && !Array.isArray(v);
        const current = {};
        for (const key of WAPP_STORAGE_KEYS) {
          current[key] = localStorage.getItem(key);
          const raw = data[key];
          if (raw == null) continue;
          if (typeof raw !== 'string') throw new Error();
          if (key === 'wapp_tab') {
            if (!['program','history','profile','home'].includes(raw)) throw new Error();
            continue;
          }
          const value = JSON.parse(raw);
          if (key === 'wapp_week') {
            if (!Number.isSafeInteger(value) || value < 1) throw new Error();
          } else if (key === 'wapp_custom_exercises' || key === 'wapp_history') {
            if (!Array.isArray(value)) throw new Error();
          } else if (!isRecord(value)) throw new Error();
          if (key === 'wapp_weights' && Object.values(value).some(w => !Number.isFinite(w?.w))) throw new Error();
          if (['wapp_additions','wapp_day_order'].includes(key) && !Object.values(value).every(Array.isArray)) throw new Error();
          if (key === 'wapp_active_workout' && (!value.day?.id || !Array.isArray(value.sets) ||
              !Array.isArray(value.sessionExercises) || value.sets.length !== value.sessionExercises.length ||
              !value.sets.every(Array.isArray))) throw new Error();
        }
        if (!window.confirm('Replace all data on this device, including any active workout, with this backup (' + sessions.length + ' sessions)?')) return;
        function restore(snapshot) {
          WAPP_STORAGE_KEYS.forEach(key => localStorage.removeItem(key));
          for (const key of WAPP_STORAGE_KEYS) {
            if (snapshot[key] != null) localStorage.setItem(key, snapshot[key]);
          }
        }
        try { restore(data); }
        catch (error) { restore(current); throw error; }
        window.location.reload();
      } catch (e) {
        setBackupMsg('Could not import that backup file.');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.onerror = () => setBackupMsg('Could not read that backup file.');
    reader.readAsText(file);
  }

  return (
    <div className="training-page profile-page">
      <header className="page-heading"><h1>Profile</h1></header>
      <ProgressionSettings settings={tweaks.progression} onChange={value => onUpdateTweak('progression', value)} />
      {/* Working weights */}
      <div style={{ background: '#fff', borderRadius: 18, padding: '18px 20px', marginBottom: 14, border: '1px solid #eceef2', boxShadow: '0 1px 2px rgba(16,24,40,0.03), 0 10px 24px rgba(16,24,40,0.05)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: '#9ca3af', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Working weights</p>
          <span style={{ fontSize: 11, color: '#9ca3af' }}>Tap to edit</span>
        </div>
        {programDays.map(day => (
          <div key={day.id} style={{ marginBottom: 18 }}>
            <p style={{ fontSize: 11, color: DAY_COLORS[day.id], fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>{day.name}</p>
            {day.exercises.map((ex, i, arr) => {
              const w         = weights[ex.id]?.w ?? DEFAULT_WEIGHTS[ex.id]?.w ?? 0;
              const isEditing = editingWeight === ex.id;
              return (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10, marginBottom: 10, borderBottom: i < arr.length - 1 ? '1px solid #f9fafb' : 'none' }}>
                  <span style={{ fontSize: 13, color: '#374151' }}>{ex.name}</span>
                  {isEditing ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input aria-label={'Working weight for ' + ex.name} type="number" min="0" step="any" inputMode="decimal" value={weightVal} onFocus={e => e.target.select()} onChange={e => setWeightVal(e.target.value)}
                        style={{ width: 72, padding: '5px 8px', borderRadius: 8, background: '#f8f9fa', border: '1.5px solid #e8eaed', color: '#111827', fontSize: 14, fontFamily: 'inherit', textAlign: 'right' }} />
                      <button aria-label={'Save weight for ' + ex.name} disabled={weightVal === '' || !Number.isFinite(+weightVal) || +weightVal < 0} onClick={() => { onUpdateWeight(ex.id, +weightVal); setEditingWeight(null); }}
                        style={{ padding: '5px 10px', borderRadius: 8, background: ACCENT, border: 'none', color: '#fff', fontWeight: 700, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit' }}>✓</button>
                    </div>
                  ) : (
                    <button aria-label={'Edit working weight for ' + ex.name} onClick={() => { setEditingWeight(ex.id); setWeightVal(w); }}
                      style={{ background: 'none', border: 'none', color: w === 0 ? '#9ca3af' : '#111827', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                      {w === 0 ? 'BW' : `${w} lb`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Backup */}
      <div style={{ background: '#fff', borderRadius: 18, padding: '18px 20px', marginBottom: 18, border: '1px solid #eceef2', boxShadow: '0 1px 2px rgba(16,24,40,0.03), 0 10px 24px rgba(16,24,40,0.05)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
          <div>
            <p style={{ fontSize: 12, fontWeight: 700, color: '#9ca3af', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4 }}>Data backup</p>
            <p style={{ fontSize: 13, color: '#6b7280', lineHeight: 1.45 }}>On this device only. Back up your history, plan, weights and active workout.</p>
          </div>
          <span style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600, flexShrink: 0 }}>{APP_VERSION}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button onClick={handleExportBackup}
            style={{ padding: '12px 10px', borderRadius: 12, background: ACCENT, border: 'none', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            Export backup
          </button>
          <button onClick={() => fileInputRef.current?.click()}
            style={{ padding: '12px 10px', borderRadius: 12, background: '#f3f4f6', border: '1.5px solid #e8eaed', color: '#374151', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
            Import backup
          </button>
        </div>
        <input ref={fileInputRef} type="file" accept="application/json,.json" onChange={e => handleImportBackup(e.target.files?.[0])} style={{ display: 'none' }} />
        {backupMsg && <p style={{ fontSize: 12, color: '#6b7280', marginTop: 10 }}>{backupMsg}</p>}
      </div>

      {/* Danger zone */}
      <div style={{ borderTop: '1px solid #f3f4f6', paddingTop: 24, marginBottom: 40 }}>
        <p style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 12 }}>Danger zone</p>
        <DeleteAllButton onDeleteAll={onDeleteAll} />
      </div>
    </div>
  );
}

function DeleteAllButton({ onDeleteAll }) {
  const [confirming, setConfirming] = useState(false);

  function handleDelete() {
    onDeleteAll && onDeleteAll();
  }

  if (confirming) {
    return (
      <div style={{ background: '#fef2f2', border: '1.5px solid #fca5a5', borderRadius: 14, padding: '16px 18px' }}>
        <p style={{ fontSize: 14, fontWeight: 700, color: '#111827', marginBottom: 4 }}>Delete everything?</p>
        <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 16 }}>This removes all history, weights, and settings. It cannot be undone.</p>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={handleDelete}
            style={{ flex: 1, padding: '11px', borderRadius: 10, background: '#ef4444', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>
            Yes, delete all data
          </button>
          <button onClick={() => setConfirming(false)}
            style={{ padding: '11px 18px', borderRadius: 10, background: '#fff', border: '1.5px solid #e8eaed', color: '#6b7280', fontWeight: 600, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <button onClick={() => setConfirming(true)}
      style={{ width: '100%', padding: '12px 16px', borderRadius: 12, background: 'transparent', border: '1.5px solid #fca5a5', color: '#ef4444', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
      Delete all data &amp; start fresh
    </button>
  );
}

Object.assign(window, { HistoryScreen, ProfileScreen });
