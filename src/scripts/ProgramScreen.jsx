// ============================================================
// PROGRAM SCREEN
// ============================================================

// ---- SWIPEABLE EXERCISE ROW (edit mode only) ----
function SwipeableExRow({ children, onDelete, editing, isLast }) {
  const [offset, setOffset]   = useState(0);
  const [settled, setSettled] = useState(true);
  const startX    = useRef(null);
  const startY    = useRef(null);
  const startOff  = useRef(0);
  const dragging  = useRef(false);
  const direction = useRef(null);
  const DELETE_W  = 72;
  const THRESHOLD = 36;

  useEffect(() => { if (!editing) { setSettled(true); setOffset(0); } }, [editing]);

  function onTouchStart(e) {
    if (!editing || e.target.closest('button, input, select')) return;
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

  const spring = 'transform 0.65s cubic-bezier(0.34, 2.4, 0.64, 1)';
  const snap   = 'transform 0.5s cubic-bezier(0.34, 1.5, 0.64, 1)';

  if (!editing) return <>{children}</>;

  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderBottom: isLast ? 'none' : '1px solid #f9fafb', transform: 'translateZ(0)', WebkitTransform: 'translateZ(0)' }}>
      <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: DELETE_W, background: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <button aria-label="Delete exercise" tabIndex={offset ? 0 : -1} onClick={() => { setOffset(0); onDelete(); }}
          style={{ width: '100%', height: '100%', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
            <path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
          </svg>
        </button>
      </div>
      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        style={{ touchAction: 'pan-y', transform: `translateX(-${offset}px)`, transition: settled ? (offset === 0 ? snap : spring) : 'none', background: '#fff' }}>
        {children}
      </div>
    </div>
  );
}

function ProgramScreen({ onStartWorkout, history, programDays = PROGRAM_DAYS, onEditSwap, onRenameDay, onDeleteExercise, onAddExercise, onEditExerciseMeta, onReorderExercises, currentWeek = 1, weekDone = [], onNextWeek, onPrevWeek }) {
  const [selected, setSelected] = useState(() => programDays.find(d => !weekDone.includes(d.id))?.id || programDays[0].id);
  const [editingDay, setEditingDay]   = useState(null);
  const [renamingDay, setRenamingDay] = useState(null);
  const [renameVal, setRenameVal]     = useState('');
  const [swappingEx, setSwappingEx]   = useState(null);
  const [addingDay, setAddingDay]     = useState(null);
  const [dragState, setDragState]     = useState(null); // { dayId, from, over }
  const rowRefs  = useRef({});
  const dragRef  = useRef({ timer: null, day: null, from: null });

  useEffect(() => () => clearTimeout(dragRef.current.timer), []);

  function slotOf(ex, i) { return String(ex._originalSlot ?? i); }

  function rowKey(dayId, slot) { return `${dayId}:${slot}`; }

  function registerRow(dayId, slot, el) {
    if (el) rowRefs.current[rowKey(dayId, slot)] = el;
  }

  function moveItem(list, from, to) {
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
  }

  function beginDrag(e, day, from) {
    if (editingDay !== day.id) return;
    e.preventDefault();
    e.stopPropagation();
    clearTimeout(dragRef.current.timer);
    dragRef.current = { timer: null, day, from };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
    dragRef.current.timer = setTimeout(() => {
      setDragState({ dayId: day.id, from, over: from });
    }, 180);
  }

  function updateDrag(e, day) {
    if (!dragState || dragState.dayId !== day.id) return;
    e.preventDefault();
    const y = e.clientY;
    let over = dragState.over;
    day.exercises.forEach((ex, i) => {
      const rect = rowRefs.current[rowKey(day.id, slotOf(ex, i))]?.getBoundingClientRect();
      if (!rect) return;
      if (y >= rect.top && y <= rect.bottom) over = i;
    });
    if (over !== dragState.over) setDragState(s => ({ ...s, over }));
  }

  function endDrag(day) {
    clearTimeout(dragRef.current.timer);
    if (dragState && dragState.dayId === day.id && dragState.from !== dragState.over) {
      const reordered = moveItem(day.exercises, dragState.from, dragState.over);
      onReorderExercises && onReorderExercises(day.id, reordered.map((ex, i) => slotOf(ex, i)));
    }
    dragRef.current = { timer: null, day: null, from: null };
    setDragState(null);
  }

  function handleProgramSwap(newEx) {
    if (!swappingEx) return;
    onEditSwap && onEditSwap(swappingEx.dayId, swappingEx.slotIdx, newEx);
    setSwappingEx(null);
  }

  function handleProgramAdd(newEx) {
    if (!addingDay) return;
    onAddExercise && onAddExercise(addingDay.id, newEx);
    setAddingDay(null);
  }

  function toggleMainLift(dayId, slot, ex) {
    onEditExerciseMeta && onEditExerciseMeta(dayId, slot, { isMain: !ex.isMain });
  }

  const day = programDays.find(d => d.id === selected) || programDays[0];
  const editing = editingDay === day.id;
  const stats = trainingWeek(programDays, history, currentWeek);
  const scale = Math.max(1, ...stats.groups.flatMap(g => [g.target, g.done]));

  return (
    <div className="training-page program-page">
      <header className="page-heading">
        <h1>Program</h1>
        <div className="week-control">
          <button aria-label="Previous week" disabled={currentWeek <= 1} onClick={onPrevWeek}>&#8249;</button>
          <b>Week {currentWeek}</b>
          <button aria-label="Next week" onClick={onNextWeek}>&#8250;</button>
        </div>
      </header>
      <div className="program-days">
        {programDays.map(d => (
          <button key={d.id} aria-pressed={day.id === d.id} aria-label={'Day ' + d.id + ': ' + d.name}
            onClick={() => {
              setSelected(d.id);
              setEditingDay(null);
              setRenamingDay(null);
            }}>
            <b>{d.id}{weekDone.includes(d.id) && <span aria-label="Completed">&#10003;</span>}</b>
            <small>{d.shortDay}</small>
          </button>
        ))}
      </div>
      <section className="plan-day">
        {renamingDay === day.id ? (
          <form onSubmit={e => {
            e.preventDefault();
            if (renameVal.trim()) onRenameDay(day.id, renameVal.trim());
            setRenamingDay(null);
          }}>
            <input autoFocus value={renameVal} aria-label="Day name" onChange={e => setRenameVal(e.target.value)}
              onKeyDown={e => { if (e.key === 'Escape') setRenamingDay(null); }} />
            <button className="link-action">Save</button>
            <button type="button" onClick={() => setRenamingDay(null)}>Cancel</button>
          </form>
        ) : (
          <header>
            <h2>{day.name}</h2>
            <button className="icon-control" title="Rename day" aria-label="Rename day"
              onClick={() => { setRenameVal(day.name); setRenamingDay(day.id); }}>
              <svg viewBox="0 0 24 24"><path d="M14 5l5 5M4 20l5-1L21 7a2 2 0 0 0-4-4L5 15z"/></svg>
            </button>
            <button className="link-action" onClick={() => setEditingDay(editing ? null : day.id)}>{editing ? 'Done' : 'Edit'}</button>
          </header>
        )}
        <p>{day.exercises.length} exercises &middot; {day.exercises.reduce((n, ex) => n + ex.sets, 0)} sets &middot; {day.exercises.filter(ex => ex.isMain).length} starred</p>
        {day.exercises.map((ex, i) => {
          const slot = slotOf(ex, i);
          const swap = () => setSwappingEx({ dayId: day.id, slotIdx: slot, ex });
          const remove = () => onDeleteExercise(day.id, slot);
          return (
            <SwipeableExRow key={rowKey(day.id,slot)} editing={editing} onDelete={remove} isLast={i === day.exercises.length - 1}>
              <div ref={el => registerRow(day.id, slot, el)}
                className={'planned-lift' + (dragState?.over === i ? ' drag-over' : '')}>
                <div className="plan-row">
                  {editing && <button className="grip" title="Hold and drag to reorder" aria-label={'Reorder ' + ex.name}
                    onPointerDown={e => beginDrag(e, day, i)} onPointerMove={e => updateDrag(e, day)}
                    onPointerUp={() => endDrag(day)} onPointerCancel={() => { clearTimeout(dragRef.current.timer); setDragState(null); }}>
                    <svg viewBox="0 0 24 24">{[5,12,19].flatMap(y => [8,16].map(x => <circle key={x + ':' + y} cx={x} cy={y} r="1.8"/>))}</svg>
                  </button>}
                  <button className="star-control" title={ex.isMain ? 'Main lift' : 'Accessory'} aria-label={'Star ' + ex.name}
                    aria-pressed={ex.isMain} onClick={() => toggleMainLift(day.id, slot, ex)}>
                    <svg viewBox="0 0 24 24"><path d="M12 2.8 15 9l6.8.9-4.9 4.8 1.2 6.5-6.1-3.1-6.1 3.1 1.2-6.5-4.9-4.8L9 9Z"/></svg>
                  </button>
                  <button className="lift-label" onClick={swap}>
                    <b>{ex.name}</b>
                    {!editing && <small>{ex.sets} &times; {ex.repRange} reps &middot; {primaryMuscle(ex)} &middot; RPE {ex.rpe}</small>}
                  </button>
                  <button className="swap-control" title="Swap exercise" aria-label={'Swap ' + ex.name} onClick={swap}>
                    <svg viewBox="0 0 24 24"><path d="M3 7h18l-4-4M21 17H3l4 4"/></svg>
                  </button>
                </div>
                {editing && <div className="prescription">
                  <label>Sets
                    <select aria-label={'Sets for ' + ex.name} value={ex.sets}
                      onChange={e => onEditExerciseMeta(day.id, slot, { sets: Number(e.target.value) })}>
                      {Array.from({ length: Math.max(12, ex.sets) }, (_, k) => <option key={k}>{k + 1}</option>)}
                    </select>
                  </label>
                  <label>Reps
                    <input defaultValue={ex.repRange} aria-label={'Reps for ' + ex.name}
                      onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); }}
                      onBlur={e => {
                        const range = e.target.value.trim().match(/^([1-9]\d{0,2})(?:\s*[-–]\s*([1-9]\d{0,2}))?$/);
                        if (!range || Number(range[2]) < Number(range[1])) e.target.value = ex.repRange;
                        else {
                          const repRange = range.slice(1).filter(Boolean).join('–');
                          e.target.value = repRange;
                          onEditExerciseMeta(day.id, slot, { repRange });
                        }
                      }} />
                  </label>
                  <button aria-label={'Remove ' + ex.name} title="Remove exercise" onClick={remove}>
                    <svg viewBox="0 0 24 24"><path d="M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7"/></svg>
                  </button>
                </div>}
              </div>
            </SwipeableExRow>
          );
        })}
        <div className="plan-actions">
          <button className="link-action" onClick={() => setAddingDay(day)}>+ Add exercise</button>
          <button className="ink-action" disabled={!day.exercises.length} onClick={() => onStartWorkout(day)}>Start workout <span aria-hidden="true">&rarr;</span></button>
        </div>
      </section>
        <section className="balance">
          <header><h2>Set balance</h2><small>Logged / planned</small></header>
          <p className="balance-method">Each set counts once, toward its primary muscle.</p>
          {stats.groups.map(g => (
            <div key={g.name} className="balance-row">
              <b>{g.name}</b>
              <div className="bar">
                <span style={{ width: (100 * g.target / scale) + '%' }} />
                <i style={{ width: (100 * g.done / scale) + '%' }} />
              </div>
              <span><strong>{g.done}</strong> / {g.target}</span>
            </div>
          ))}
          {!stats.groups.length && <small>No planned sets.</small>}
        </section>

      {swappingEx && (
        <SwapSheet exercise={swappingEx.ex} onSwap={handleProgramSwap} onClose={() => setSwappingEx(null)} color={DAY_COLORS[swappingEx.dayId]} />
      )}

      {addingDay && (
        <SwapSheet exercise={{ id: 'all-exercises', name: addingDay.name }} onSwap={handleProgramAdd} onClose={() => setAddingDay(null)} color={DAY_COLORS[addingDay.id]} title="Add exercise" contextLabel={null} excludeCurrent={false} />
      )}
    </div>
  );
}

Object.assign(window, { ProgramScreen });
