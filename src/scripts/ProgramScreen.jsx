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
    if (!editing) return;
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
    e.preventDefault();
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
        <button onClick={() => { setOffset(0); onDelete(); }}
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
        style={{ transform: `translateX(-${offset}px)`, transition: settled ? (offset === 0 ? snap : spring) : 'none', background: '#fff' }}>
        {children}
      </div>
    </div>
  );
}

function ProgramScreen({ onStartWorkout, history, programDays = PROGRAM_DAYS, onEditSwap, onRenameDay, onDeleteExercise, onAddExercise, onEditExerciseMeta, onReorderExercises, currentWeek = 1, weekDone = [], onNextWeek, onPrevWeek }) {
  const [expanded, setExpanded]       = useState(null);
  const [editingDay, setEditingDay]   = useState(null);
  const [renamingDay, setRenamingDay] = useState(null);
  const [renameVal, setRenameVal]     = useState('');
  const [swappingEx, setSwappingEx]   = useState(null);
  const [addingDay, setAddingDay]     = useState(null);
  const [dragState, setDragState]     = useState(null); // { dayId, from, over }
  const cardRefs = useRef({});
  const rowRefs  = useRef({});
  const dragRef  = useRef({ timer: null, day: null, from: null });

  useEffect(() => {
    if (!expanded) return;
    const timer = setTimeout(() => {
      cardRefs.current[expanded]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
    return () => clearTimeout(timer);
  }, [expanded]);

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

  function handleRepRangeChange(dayId, slot, value) {
    onEditExerciseMeta && onEditExerciseMeta(dayId, slot, { repRange: value });
  }

  function toggleMainLift(dayId, slot, ex) {
    onEditExerciseMeta && onEditExerciseMeta(dayId, slot, { isMain: !ex.isMain });
  }

  return (
    <div style={{ padding: '28px 20px 0', position: 'relative' }}>

      {/* Header + week navigation */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em', marginBottom: 4, color: '#111827' }}>4-Day Split</h1>
          <p style={{ fontSize: 13, color: '#9ca3af' }}>Upper / Lower · Hypertrophy focus · Block {Math.ceil(currentWeek / 6)} of 3</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#fff', border: '1px solid #eceef2', borderRadius: 12, padding: '6px 10px', boxShadow: '0 1px 2px rgba(16,24,40,0.03), 0 10px 24px rgba(16,24,40,0.05)', flexShrink: 0, marginTop: 2 }}>
          <button onClick={onPrevWeek} disabled={currentWeek <= 1}
            style={{ width: 26, height: 26, borderRadius: 8, background: currentWeek <= 1 ? '#f9fafb' : '#f3f4f6', border: 'none', color: currentWeek <= 1 ? '#d1d5db' : '#374151', fontSize: 16, fontWeight: 700, cursor: currentWeek <= 1 ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>
            ‹
          </button>
          <div style={{ textAlign: 'center', minWidth: 54 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#111827', lineHeight: 1 }}>Week {currentWeek}</div>
            <div style={{ fontSize: 10, color: '#9ca3af', fontWeight: 600, marginTop: 2 }}>{weekDone.length}/4 done</div>
          </div>
          <button onClick={onNextWeek}
            style={{ width: 26, height: 26, borderRadius: 8, background: '#f3f4f6', border: 'none', color: '#374151', fontSize: 16, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>
            ›
          </button>
        </div>
      </div>

      {programDays.map(day => {
        const color     = DAY_COLORS[day.id];
        const done      = weekDone.includes(day.id);
        const open      = expanded === day.id;
        const editing   = editingDay === day.id;
        const totalSets = day.exercises.reduce((a,b) => a+b.sets, 0);
        const mainCount = day.exercises.filter(ex => ex.isMain).length;

        return (
          <div key={day.id} ref={el => cardRefs.current[day.id] = el} style={{ background: '#fff', borderRadius: 18, marginBottom: 12, overflow: 'hidden', border: '1px solid #eceef2', boxShadow: '0 1px 2px rgba(16,24,40,0.03), 0 10px 24px rgba(16,24,40,0.05)' }}>
            <button onClick={() => {
                const opening = !open;
                setExpanded(opening ? day.id : null);
                if (!opening) setEditingDay(null);
              }}
              style={{ width: '100%', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 14, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
              <div style={{ width: 46, height: 46, borderRadius: 14, background: done ? color : color + '15', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {done
                  ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  : <span style={{ fontSize: 16, fontWeight: 800, color }}>{day.id}</span>
                }
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#111827', marginBottom: 2 }}>{day.name}</div>
                <div style={{ fontSize: 12, color: '#9ca3af' }}>{day.shortDay} · {day.exercises.length} exercises · {totalSets} sets · {mainCount} main</div>
              </div>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }}>
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>

            {open && (
              <div style={{ padding: '0 20px 18px' }}>

                <div style={{ borderTop: '1px solid #f3f4f6', paddingTop: 14, marginBottom: 14 }}>
                  {renamingDay === day.id ? (
                    <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                      <input autoFocus value={renameVal} onChange={e => setRenameVal(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter' && renameVal.trim()) { onRenameDay && onRenameDay(day.id, renameVal.trim()); setRenamingDay(null); }
                          if (e.key === 'Escape') setRenamingDay(null);
                        }}
                        style={{ flex: 1, padding: '8px 12px', borderRadius: 10, border: `1.5px solid ${color}`, background: '#fafafa', color: '#111827', fontSize: 15, fontWeight: 700, fontFamily: 'inherit', outline: 'none' }} />
                      <button onClick={() => { if (renameVal.trim()) { onRenameDay && onRenameDay(day.id, renameVal.trim()); } setRenamingDay(null); }}
                        style={{ padding: '8px 14px', borderRadius: 10, background: color, border: 'none', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>Save</button>
                      <button onClick={() => setRenamingDay(null)}
                        style={{ padding: '8px 12px', borderRadius: 10, background: '#f3f4f6', border: 'none', color: '#6b7280', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>✕</button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                      <span style={{ fontSize: 15, fontWeight: 700, color: '#111827', flex: 1 }}>{day.name}</span>
                      <button onClick={() => { setRenamingDay(day.id); setRenameVal(day.name); }} title="Rename day"
                        style={{ width: 28, height: 28, borderRadius: 8, background: color + '15', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                          <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                      </button>
                    </div>
                  )}
                </div>

                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                    <div>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', letterSpacing: '0.06em', textTransform: 'uppercase' }}>Exercises</span>
                      {editing && <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 2 }}>Hold the grip to reorder · star main lifts</div>}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {editing && (
                        <button onClick={e => { e.stopPropagation(); setAddingDay(day); }}
                          style={{ padding: '4px 10px', borderRadius: 8, border: `1.5px solid ${color}`, background: 'transparent', color, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>Add</button>
                      )}
                      <button onClick={e => { e.stopPropagation(); setEditingDay(editing ? null : day.id); }}
                        style={{ padding: '4px 12px', borderRadius: 8, border: editing ? 'none' : `1.5px solid ${color}`, background: editing ? color : 'transparent', color: editing ? '#fff' : color, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s' }}>
                        {editing ? 'Done' : 'Edit'}
                      </button>
                    </div>
                  </div>

                  {day.exercises.map((ex, i) => {
                    const slot = slotOf(ex, i);
                    const isDragged = dragState?.dayId === day.id && dragState.from === i;
                    const isTarget  = dragState?.dayId === day.id && dragState.over === i && dragState.from !== i;
                    return (
                      <SwipeableExRow key={slot} editing={editing} isLast={i === day.exercises.length - 1} onDelete={() => onDeleteExercise && onDeleteExercise(day.id, slot)}>
                        <div ref={el => registerRow(day.id, slot, el)}
                          style={{ display: 'flex', alignItems: 'stretch', gap: 10, padding: editing ? '10px 0' : '11px 0', marginBottom: 0, background: isTarget ? color + '08' : '#fff', opacity: isDragged ? 0.52 : 1, transition: 'background 0.18s, opacity 0.18s' }}>
                          {editing && (
                            <button title="Hold and drag to reorder" onPointerDown={e => beginDrag(e, day, i)} onPointerMove={e => updateDrag(e, day)} onPointerUp={() => endDrag(day)} onPointerCancel={() => endDrag(day)}
                              style={{ width: 30, borderRadius: 10, background: '#f8fafc', border: '1px solid #eef1f4', color: '#9ca3af', cursor: 'grab', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, touchAction: 'none' }}>
                              <svg width="14" height="18" viewBox="0 0 14 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 3h.01M10 3h.01M4 9h.01M10 9h.01M4 15h.01M10 15h.01"/></svg>
                            </button>
                          )}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: ex.note ? 2 : 0 }}>
                              <span style={{ fontSize: 14, fontWeight: 700, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ex.name}</span>
                              {ex.isMain && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '2px 6px', borderRadius: 999, background: '#fff7ed', color: '#f97316', fontSize: 10, fontWeight: 800, flexShrink: 0 }}>★ Main</span>}
                            </div>
                            {ex.note && <div style={{ fontSize: 11, color, fontWeight: 600 }}>{ex.note}</div>}
                            {editing && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                                <button onClick={() => toggleMainLift(day.id, slot, ex)}
                                  style={{ padding: '6px 9px', borderRadius: 9, background: ex.isMain ? '#fff7ed' : '#f3f4f6', border: ex.isMain ? '1.5px solid #fed7aa' : '1.5px solid #e8eaed', color: ex.isMain ? '#f97316' : '#6b7280', fontSize: 11, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>
                                  {ex.isMain ? '★ Main lift' : '☆ Mark main'}
                                </button>
                                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, color: '#9ca3af' }}>
                                  Reps
                                  <input value={ex.repRange} onChange={e => handleRepRangeChange(day.id, slot, e.target.value)}
                                    style={{ width: 74, padding: '6px 8px', borderRadius: 9, border: `1.5px solid ${color}33`, background: '#fff', color: '#111827', fontSize: 12, fontWeight: 700, fontFamily: 'inherit', outline: 'none' }} />
                                </label>
                              </div>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, marginLeft: 4 }}>
                            <div style={{ textAlign: 'right' }}>
                              <span style={{ fontSize: 13, fontWeight: 700, color: '#374151' }}>{ex.sets}×{ex.repRange}</span>
                              <span style={{ display: 'block', fontSize: 11, color: '#9ca3af' }}>RPE {ex.rpe}</span>
                            </div>
                            {editing && (
                              <button onClick={() => setSwappingEx({ dayId: day.id, slotIdx: slot, ex })} title="Swap exercise"
                                style={{ width: 32, height: 32, borderRadius: 10, background: color + '15', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/>
                                  <polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/>
                                </svg>
                              </button>
                            )}
                          </div>
                        </div>
                      </SwipeableExRow>
                    );
                  })}
                </div>

                <button onClick={() => onStartWorkout(day)}
                  style={{ width: '100%', padding: '13px', borderRadius: 12, background: dayGradient(day.id), color: '#fff', border: 'none', fontWeight: 700, fontSize: 14, fontFamily: 'inherit', cursor: 'pointer', boxShadow: `0 6px 18px ${color}40` }}>
                  Start {day.name}
                </button>
              </div>
            )}
          </div>
        );
      })}

      <div style={{ background: '#fff', borderRadius: 18, padding: '18px 20px', marginBottom: 8, border: '1px solid #eceef2', boxShadow: '0 1px 2px rgba(16,24,40,0.03), 0 10px 24px rgba(16,24,40,0.05)' }}>
        <p style={{ fontSize: 12, fontWeight: 700, color: '#9ca3af', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 12 }}>Progression rules</p>
        {[
          { label: 'Upper compounds', rule: '+2.5 lb when top of rep range hit 2× at target RPE' },
          { label: 'Lower compounds', rule: '+5 lb same condition' },
          { label: 'Accessories',     rule: 'Add reps before adding weight' },
          { label: 'Deload',          rule: 'Every 4-6 weeks or when stalling' },
        ].map(r => (
          <div key={r.label} style={{ marginBottom: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: ACCENT }}>{r.label} </span>
            <span style={{ fontSize: 12, color: '#6b7280' }}>{r.rule}</span>
          </div>
        ))}
      </div>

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
