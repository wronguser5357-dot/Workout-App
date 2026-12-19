function PlateStack() {
  return (
    <div className="plate-stack" aria-hidden="true">
      {['iron', 'iron', 'orange'].map((color, i) => (
        <div key={i} className={'plate ' + color} style={{ '--offset': (i - 2) * 22 + 'px' }}>
          <div className="plate-face">
            <b>45</b><i>LB</i><div className="hub" />
            <b>45</b><i>LB</i>
          </div>
        </div>
      ))}
    </div>
  );
}

function MainLifts({ days, history, weights, onViewLift }) {
  const [expanded, setExpanded] = useState(null);
  const lifts = days.flatMap(day => day.exercises.filter(ex => ex.isMain)
    .map(ex => ({ ...ex, dayId: day.id })));

  return (
    <section className="main-lifts">
      <header><h2>Main lifts</h2><small>Working weight</small></header>
      {!lifts.length && <small>No starred exercises in this plan.</small>}
      {lifts.map(ex => {
        const key = ex.dayId + ':' + ex._originalSlot;
        const open = expanded === key;
        const weight = weights[ex.id]?.w ?? DEFAULT_WEIGHTS[ex.id]?.w ?? 0;
        const recent = open ? [...history].reverse().flatMap(session => {
          const best = (session.exerciseLog || []).filter(log => log.id === ex.id)
            .flatMap(log => log.sets)
            .sort((a,b) => b.weight - a.weight || b.reps - a.reps)[0];
          return best ? [{ ...best, date: session.date, id: session.id }] : [];
        }).slice(0, 6) : [];
        return (
          <div key={key} className="lift">
            <button aria-expanded={open} onClick={() => setExpanded(open ? null : key)}>
              <span className="day-letter" style={{ color: DAY_COLORS[ex.dayId] }}>{ex.dayId}</span>
              <b>{ex.name}</b>
              <strong>{weight ? weight + ' lb' : 'BW'}</strong>
              <span className="chevron" aria-hidden="true">&#8250;</span>
            </button>
            {open && <div className="lift-records">
              {!recent.length && <small>No recorded sets yet.</small>}
              {recent.map(set => (
                <div key={set.id}>
                  <small>{new Date(set.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</small>
                  <b>{set.weight ? set.weight + ' lb' : 'BW'} &times; {set.reps}</b>
                </div>
              ))}
              {recent.length > 0 && <button className="link-action" onClick={() => onViewLift(ex.id)}>View progress &rarr;</button>}
            </div>}
          </div>
        );
      })}
    </section>
  );
}

function CardioLog({ minutes, week, onSave }) {
  const [open, setOpen] = useState(false);
  const [activity, setActivity] = useState('zone2');
  const [duration, setDuration] = useState('30');
  const [date, setDate] = useState(() => localDateKey(Date.now()));
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState(false);
  function submit(e) {
    e.preventDefault();
    const now = Date.now();
    const timestamp = date === localDateKey(now) ? now : new Date(date + 'T12:00:00').getTime();
    if (!Number.isFinite(timestamp) || timestamp > now || +duration < 1 || +duration > 1440 || !Number.isInteger(+duration)) return;
    if (onSave({ activity, duration: +duration, date: timestamp, notes: notes.trim() })) {
      setOpen(false);
      setNotes('');
      setSaved(true);
    }
  }
  return (
    <section className="cardio-log">
      <header>
        <h2>Cardio</h2>
        <small role="status">{saved && 'Saved · '}{minutes} min</small>
        <button className="link-action" aria-expanded={open} onClick={() => {
          if (!open) setDate(localDateKey(Date.now()));
          setSaved(false);
          setOpen(!open);
        }}>{open ? 'Cancel' : '+ Log cardio'}</button>
      </header>
      {open && <form onSubmit={submit}>
        <div className="view-switch">
          {['zone2','sprints'].map(key => <button key={key} type="button" aria-pressed={key === activity}
            onClick={() => setActivity(key)}>{key === 'zone2' ? 'Zone 2' : 'Sprints'}</button>)}
        </div>
        <div className="cardio-fields">
          <label>Date<input type="date" required max={localDateKey(Date.now())} value={date} onChange={e => setDate(e.target.value)}/></label>
          <label>Minutes<input type="number" required inputMode="numeric" min="1" max="1440" value={duration}
            onFocus={e => e.target.select()} onChange={e => setDuration(e.target.value)}/></label>
        </div>
        <label>Notes<input value={notes} placeholder="Distance, intervals, pace" onChange={e => setNotes(e.target.value)}/></label>
        <button type="submit" className="save-cardio">Save cardio to week {week}</button>
      </form>}
    </section>
  );
}

function HomeScreen({ onCardio, onViewLift, history, onStartWorkout, weights, programDays, currentWeek, weekDone, onNextWeek, onPrevWeek, activeWorkout, onResume }) {
  const [selection, select] = useState(null);
  const next = programDays.find(day => !weekDone.includes(day.id) && day.exercises.length);
  const selected = selection?.week === currentWeek && selection.count === history.length
    ? programDays.find(day => day.id === selection.id) : null;
  const day = selected || next || programDays[0];
  const resume = activeWorkout?.id === day.id && activeWorkout.week === currentWeek;
  const preview = resume ? activeWorkout : day;
  const count = preview.exercises.reduce((total, ex) => total + ex.sets, 0);
  const stats = trainingWeek(programDays, history, currentWeek);
  const target = stats.groups.reduce((sum, g) => sum + g.target, 0);

  return (
    <main className="dashboard">
      <header className="masthead">
        <div className="log-mark" aria-hidden="true"><i/><i/><i/></div>
        <h1>Connor's log</h1>
        <time>{new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</time>
      </header>

      <div className="training">
        <section className="schedule">
          <div className="week">
            <button aria-label="Previous week" disabled={currentWeek <= 1} onClick={onPrevWeek}>&#8249;</button>
            <h2>Week {currentWeek}</h2>
            <button aria-label="Next week" onClick={onNextWeek}>&#8250;</button>
            <small>{weekDone.length} of {programDays.length} days done</small>
          </div>
          <div className="day-strip">
            {programDays.map(d => (
              <button key={d.id} aria-pressed={day.id === d.id} aria-label={'Day ' + d.id + ': ' + d.name + (weekDone.includes(d.id) ? ', done' : '')}
                onClick={() => select({ week: currentWeek, count: history.length, id: d.id })}>
                <b>{d.id}</b>{d.shortDay}{weekDone.includes(d.id) && <span>&#10003;</span>}
              </button>
            ))}
          </div>
          <div className="next-workout">
            <PlateStack />
            <div className="workout-title">
              <small>{resume ? 'In progress' : weekDone.includes(day.id) ? 'Completed' : day === next ? 'Up next' : 'Planned'} &nbsp;/&nbsp; Day {day.id}</small>
              <h2>{preview.name}</h2>
              <p>{preview.exercises.length} exercises &middot; {count} sets</p>
            </div>
          </div>
          <button className="start" disabled={!count} onClick={() => resume ? onResume() : onStartWorkout(day)}>
            {resume ? 'Resume workout' : weekDone.includes(day.id) ? 'Repeat workout' : count ? 'Start workout' : 'No exercises'}
            <span aria-hidden="true">&#8594;</span>
          </button>
        </section>

        <CardioLog key={currentWeek} minutes={stats.cardioMinutes} week={currentWeek} onSave={onCardio} />
        <section className="week-stats">
          <header><h2>Week {currentWeek} totals</h2></header>
          <dl>
            <div><dt>Sessions</dt><dd>{stats.sessions}</dd></div>
            <div><dt>Sets</dt><dd>{stats.sets}<small> / {target}</small></dd></div>
            <div><dt>Volume</dt><dd>{stats.volume == null ? <small>Unavailable</small> : <>{stats.volume.toLocaleString('en-US')} <small>lb</small></>}</dd></div>
          </dl>
        </section>
      </div>

      <div className="insights">
        <MainLifts onViewLift={onViewLift} days={programDays} history={history} weights={weights} />
      </div>
    </main>
  );
}

Object.assign(window, { HomeScreen });
