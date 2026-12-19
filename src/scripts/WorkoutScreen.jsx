// ============================================================
// ACTIVE WORKOUT SCREEN
// ============================================================

function WorkoutScreen({ day, weights, onComplete, onClose, onMinimize, onSaveSwap, workoutStartTime, workoutInstanceId, prevLog = {}, prBaselines = {}, progression, history = [] }) {
  const color = DAY_COLORS[day.id];

  // Restore from localStorage if there's a saved workout for this day
  // (handles both minimize/resume unmount cycles AND app crash recovery)
  const [savedWorkout] = useState(() => {
    try {
      const s = JSON.parse(localStorage.getItem('wapp_active_workout') || 'null');
      return s?.instanceId && s.instanceId === workoutInstanceId ? s : null;
    } catch { return null; }
  });

  const initSets = () => day.exercises.map(ex => {
    const w = weights[ex.id]?.w ?? DEFAULT_WEIGHTS[ex.id]?.w ?? 0;
    return Array.from({ length: ex.sets }, () => ({
      weight: w, reps: parseInt(ex.repRange) || 10,
      rpe: ex.rpe, logged: false
    }));
  });

  const [sessionExercises, setSessionExercises] = useState(() => savedWorkout?.sessionExercises || day.exercises);
  const [swappedIds, setSwappedIds]             = useState(() => savedWorkout?.swappedIds || {});
  const [savedToPlans, setSavedToPlans]         = useState(() => savedWorkout?.savedToPlans || {});
  const [sets, setSets]                         = useState(() => savedWorkout?.sets || initSets());
  const [swappingExIdx, setSwappingExIdx]       = useState(null);
  const [finishedAt, setFinishedAt] = useState(savedWorkout?.finishedAt || null);
  const [draftError, setDraftError] = useState(false);
  const phase = finishedAt ? 'complete' : 'working';
  const [editingCell, setEditingCell]           = useState(null);
  const [cancelConfirm, setCancelConfirm]       = useState(false);
  const [undoToast, setUndoToast]               = useState(null);
  const [sessionNotes, setSessionNotes]         = useState(() => savedWorkout?.sessionNotes || '');

  // Last few sessions for an exercise, newest first — for the mid-workout history peek
  function pastSessionsFor(ex) {
    return [...history].sort((a,b) => b.date - a.date)
      .map(session => {
        const log = (session.exerciseLog || []).find(e => e.id === ex.id);
        return log?.sets?.length ? { date: session.date, sets: log.sets } : null;
      })
      .filter(Boolean)
      .slice(0, 3);
  }
  // startRef: prefer saved time (crash recovery), then prop from App (minimize/resume), then now
  const startRef = useRef(savedWorkout?.startTime || workoutStartTime || Date.now());
  const [elapsed, setElapsed] = useState(Math.floor((Date.now() - startRef.current) / 1000));

  // Persist workout state continuously so crashes don't lose progress
  React.useLayoutEffect(() => {
    try {
      localStorage.setItem('wapp_active_workout', JSON.stringify({
        day, sets, sessionExercises, swappedIds, savedToPlans, sessionNotes,
        finishedAt, startTime: startRef.current,
        instanceId: workoutInstanceId,
      }));
      setDraftError(false);
    } catch { setDraftError(true); }
  }, [sets, sessionExercises, swappedIds, savedToPlans, sessionNotes, finishedAt]);

  const deadline = startRef.current + WORKOUT_LIMIT;
  const autoAttempted = useRef(false);
  // Recheck wall time after iOS suspends timers, including while minimized or in review.
  useEffect(() => {
    function tick() {
      if (autoAttempted.current) return;
      const now = Date.now();
      if (now >= deadline) {
        autoAttempted.current = true;
        if (!loggedCount) {
          localStorage.removeItem('wapp_active_workout');
          onClose();
          return;
        }
        const end = Math.min(finishedAt || deadline, deadline);
        if (!finishWorkout(end, true)) setFinishedAt(end); // Keep review available for retry.
      } else if (!finishedAt) {
        setElapsed(Math.floor((now - startRef.current) / 1000));
      }
    }
    const id = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    tick();
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, [sets, sessionExercises, finishedAt, sessionNotes, progression, onComplete]);

  // Keep the screen awake during the workout (Screen Wake Lock, iOS 16.4+)
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let lock = null, active = true;
    const acquire = () => {
      navigator.wakeLock.request('screen')
        .then(l => { if (active) lock = l; else l.release(); })
        .catch(() => {});
    };
    acquire();
    // Re-acquire after the tab loses/regains visibility (lock auto-releases)
    const onVis = () => { if (document.visibilityState === 'visible' && active) acquire(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVis);
      if (lock) lock.release().catch(() => {});
    };
  }, []);

  function formatElapsed(secs) {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  const loggedCount = sets.flat().filter(s => s.logged).length;
  const totalSets   = sets.flat().length;

  const volume = sets.flat().reduce((sum, set) => sum + (set.logged ? setVolume(set) : 0), 0);
  const draftWarning = draftError && <div className="storage-warning" role="alert">Draft not saved. Keep this page open and check device storage.</div>;

  function updateSet(ei, si, field, value) {
    setSets(prev => {
      const next = prev.map(e => e.map(s => ({ ...s })));
      next[ei][si][field] = value;
      return next;
    });
  }

  function logSet(ei, si) {
    const wasLogged = sets[ei][si].logged;
    setSets(prev => {
      const next = prev.map(e => e.map(s => ({ ...s })));
      next[ei][si].logged = !wasLogged;
      return next;
    });
    setEditingCell(null);
  }

  function addSet(ei) {
    const ex = sessionExercises[ei];
    const lastSet = sets[ei][sets[ei].length - 1] || {
      weight: weights[ex.id]?.w ?? DEFAULT_WEIGHTS[ex.id]?.w ?? 0, reps: parseInt(ex.repRange) || 10, rpe: ex.rpe,
    };
    setSets(prev => {
      const next = prev.map(e => e.map(s => ({ ...s })));
      next[ei] = [...next[ei], { weight: lastSet.weight, reps: lastSet.reps, rpe: lastSet.rpe, logged: false }];
      return next;
    });
    setSessionExercises(prev => prev.map((ex, i) => i === ei ? { ...ex, sets: ex.sets + 1 } : ex));
  }

  function deleteSet(ei, si) {
    setEditingCell(null);
    const deletedSet = sets[ei][si];
    setSets(prev => {
      const next = prev.map(e => e.map(s => ({ ...s })));
      next[ei] = next[ei].filter((_, i) => i !== si);
      return next;
    });
    setSessionExercises(prev => prev.map((ex, i) => i === ei ? { ...ex, sets: ex.sets - 1 } : ex));
    const id = Date.now();
    setUndoToast({ id, message: 'Set deleted', onUndo: () => {
      setSets(prev => {
        const next = prev.map(e => e.map(s => ({ ...s })));
        next[ei] = [...next[ei].slice(0, si), deletedSet, ...next[ei].slice(si)];
        return next;
      });
      setSessionExercises(prev => prev.map((ex, i) => i === ei ? { ...ex, sets: ex.sets + 1 } : ex));
    }});
    setTimeout(() => setUndoToast(cur => cur?.id === id ? null : cur), 4500);
  }

  function handleSwap(newEx) {
    const origEx = sessionExercises[swappingExIdx];
    if (sets[swappingExIdx].some(s => s.logged) &&
        !window.confirm('Swapping will clear the sets logged for ' + origEx.name + '. Continue?')) return;
    setUndoToast(null);
    setSavedToPlans(prev => ({ ...prev, [swappingExIdx]: false }));
    const newWeight = weights[newEx.id]?.w ?? DEFAULT_WEIGHTS[newEx.id]?.w ?? 0;
    // parseInt handles both '8–12' (en-dash) and '8-12' (hyphen) correctly — stops at first non-digit
    const startReps  = parseInt(origEx.repRange) || 10;

    setSessionExercises(prev => prev.map((ex, i) =>
      i === swappingExIdx ? { ...newEx, sets: ex.sets, repRange: ex.repRange, rpe: ex.rpe, isMain: ex.isMain } : ex
    ));
    setSwappedIds(prev => ({ ...prev, [swappingExIdx]: origEx }));
    setSets(prev => {
      const next = prev.map(e => e.map(s => ({ ...s })));
      next[swappingExIdx] = Array.from({ length: origEx.sets }, () => ({
        weight: newWeight, reps: startReps, rpe: origEx.rpe, logged: false,
      }));
      return next;
    });
    setSwappingExIdx(null);
  }

  function calcProgression(ex, ei) {
    return nextLoad({ ...ex, sets: day.exercises[ei].sets }, sets[ei], progression);
  }

  function finishWorkout(end, automatic) {
    if (!loggedCount) return;
    const updates     = {};
    const topLifts    = [];
    const exerciseLog = [];
    sessionExercises.forEach((ex, ei) => {
      const prog   = calcProgression(ex, ei);
      const logged = sets[ei].filter(s => s.logged);
      if (prog) {
        if (prog.nextWeight != null) updates[ex.id] = { w: prog.nextWeight };
        if (ex.isMain) topLifts.push({ name: ex.name, w: prog.topWeight });
      }
      if (logged.length) {
        exerciseLog.push({
          id: ex.id, name: ex.name, repRange: ex.repRange, isMain: !!ex.isMain,
          progression: prog,
          category: exerciseGroup(ex) || 'custom',
          sets: sets[ei].flatMap((s, i) => s.logged
            ? [{ setNumber: i + 1, weight: s.weight, reps: s.reps, rpe: s.rpe }] : []),
        });
      }
    });
    return onComplete({
      dayId: day.id, name: day.name, date: end, autoFinished: automatic,
      sets: loggedCount, topLifts, weightUpdates: updates, exerciseLog,
      notes: sessionNotes.trim(),
      duration: Math.max(1, Math.round((end - startRef.current) / 60000))
    });
  }

  // ---- COMPLETE SCREEN ----
  if (phase === 'complete') {
    const duration = Math.max(1, Math.round((finishedAt - startRef.current) / 60000));
    const suggestions = sessionExercises.flatMap((ex, ei) => {
      const prog = calcProgression(ex, ei);
      if (!prog) return [];
      const current = weights[ex.id]?.w ?? DEFAULT_WEIGHTS[ex.id]?.w ?? 0;
      const next = prog.nextWeight ?? current;
      const reason = prog.method === 'manual' ? 'Manual' : prog.nextWeight == null ? 'Unchanged'
        : prog.increase ? '+' + prog.increase + ' lb' : 'Repeat';
      return [{ name: ex.name, next, reason }];
    });
    const prs = sessionExercises.map((ex, ei) => {
      const prog = calcProgression(ex, ei);
      if (!prog) return null;
      const priorBest = prBaselines[ex.id] ?? prBaselines[ex.name] ?? 0;
      return prog.topWeight > priorBest ? { name: ex.name, weight: prog.topWeight, priorBest } : null;
    }).filter(Boolean);

    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#f0f2f5', overflowY: 'auto', padding: '32px 20px calc(32px + env(safe-area-inset-bottom))' }}>
        {draftWarning}
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ width: 68, height: 68, borderRadius: '50%', background: dayGradient(day.id), display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', boxShadow: `0 12px 28px ${color}50` }}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
          <h2 style={{ fontSize: 26, fontWeight: 800, color: '#111827', marginBottom: 4, letterSpacing: '-0.02em' }}>Review session</h2>
          <p style={{ color: '#6b7280', fontSize: 14 }}>{day.name} · {duration} min · {loggedCount} sets · {formatVolume(volume)}</p>
        </div>

        {suggestions.length > 0 && (
          <section className="next-loads">
            <h3>Next working weights</h3>
            {suggestions.map((s, i) => (
              <div key={i}><b>{s.name}</b><small>{s.reason}</small><strong>{s.next ? s.next + ' lb' : 'BW'}</strong></div>
            ))}
          </section>
        )}

        {prs.length > 0 && (
          <div style={{ background: '#fff', borderRadius: 16, padding: '18px 20px', marginBottom: 14, border: '1px solid #eceef2' }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: '#f97316', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 12 }}>Personal records</p>
            {prs.map(pr => (
              <div key={pr.name} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 14, color: '#374151' }}>{pr.name}</span>
                <span style={{ fontSize: 14, fontWeight: 800, color: '#f97316' }}>{pr.weight > 0 ? `${pr.weight} lb` : 'BW'}</span>
              </div>
            ))}
          </div>
        )}

        <div style={{ background: '#fff', borderRadius: 16, padding: '18px 20px', marginBottom: 24, border: '1px solid #eceef2' }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 12 }}>Session log</p>
          {sessionExercises.map((ex, ei) => {
            const logged = sets[ei].filter(s => s.logged);
            if (!logged.length) return null;
            return (
              <div key={ex.id + ei} style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#374151' }}>{ex.name}</span>
                  {swappedIds[ei] && <span style={{ fontSize: 10, color: '#f97316', fontWeight: 700, background: '#fff7ed', padding: '1px 6px', borderRadius: 4 }}>SUB</span>}
                </div>
                {logged.map((s, si) => (
                  <div key={si} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#9ca3af', paddingLeft: 10, marginBottom: 2 }}>
                    <span>Set {sets[ei].indexOf(s) + 1}</span>
                    <span style={{ color: '#374151' }}>{s.weight > 0 ? `${s.weight} lb × ` : ''}{s.reps} reps <span style={{ color: '#9ca3af' }}>@ {s.rpe}</span></span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        {/* Session notes */}
        <div style={{ background: '#fff', borderRadius: 16, padding: '18px 20px', marginBottom: 24, border: '1px solid #eceef2' }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 10 }}>Notes</p>
          <textarea
            value={sessionNotes}
            onChange={e => setSessionNotes(e.target.value)}
            rows={3}
            placeholder="How did it go? Tweaks for next time, equipment subs, anything worth remembering…"
            style={{ width: '100%', padding: '12px 14px', borderRadius: 12, border: '1.5px solid #ececf0', background: '#fafafa', color: '#111827', fontSize: 14, fontFamily: 'inherit', resize: 'none', lineHeight: 1.5, outline: 'none', boxSizing: 'border-box' }}
          />
        </div>

        <button disabled={autoAttempted.current} className="review-edit" onClick={() => setFinishedAt(null)}>Back to workout</button>
        <button onClick={() => finishWorkout(Math.min(finishedAt, deadline), autoAttempted.current)} style={{ width: '100%', padding: '16px', borderRadius: 14, background: color, color: '#fff', border: 'none', fontWeight: 700, fontSize: 16, fontFamily: 'inherit', cursor: 'pointer', boxShadow: `0 8px 24px ${color}55` }}>Save session</button>
      </div>
    );
  }

  // ---- WORKING SCREEN ----

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#f0f2f5', position: 'relative', overflow: 'hidden' }}>

      {draftWarning}
      {/* Top bar */}
      <div style={{ padding: '14px 12px', display: 'flex', alignItems: 'center', gap: 8, background: '#fff', borderBottom: '1px solid #eceef2', flexShrink: 0, zIndex: 10 }}>
        <button onClick={onMinimize || onClose} title="Minimise workout"
          style={{ width: 32, height: 32, borderRadius: '50%', background: '#f3f4f6', border: 'none', color: '#6b7280', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{day.name}</div>
          <div style={{ height: 3, background: '#f3f4f6', borderRadius: 2, overflow: 'hidden', marginTop: 4 }}>
            <div style={{ height: '100%', width: `${(loggedCount / (totalSets || 1)) * 100}%`, background: color, borderRadius: 2, transition: 'width 0.3s' }} />
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: '#111827', letterSpacing: '0.02em', fontVariantNumeric: 'tabular-nums', fontFamily: "'Sora', sans-serif" }}>{formatElapsed(elapsed)}</span>
          <span style={{ fontSize: 10, color: '#9ca3af', fontWeight: 600 }}>{loggedCount}/{totalSets} sets · {formatVolume(volume)}</span>
        </div>
        <button disabled={!loggedCount} onClick={() => { setFinishedAt(Math.min(Date.now(), deadline)); }}
          style={{ padding: '6px 14px', borderRadius: 8, background: color, border: 'none', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}>
          Finish
        </button>
      </div>

      {/* Exercise list */}
      <div className="screen-scroll" style={{ paddingTop: 16, paddingBottom: 40, transition: 'padding-top 0.3s' }}>
        {sessionExercises.map((ex, ei) => {
          const exSets   = sets[ei] || [];
          const allLogged = exSets.length > 0 && exSets.every(s => s.logged);
          return (
            <ExerciseCard
              key={ex.id + ei}
              ex={ex} ei={ei} exSets={exSets} allLogged={allLogged}
              swapped={swappedIds[ei]} color={color}
              editingCell={editingCell} setEditingCell={setEditingCell}
              onUpdateSet={updateSet} onLogSet={logSet} onAddSet={addSet}
              onSwap={() => setSwappingExIdx(ei)}
              onDeleteSet={(si) => deleteSet(ei, si)}
              savedToPlan={!!savedToPlans[ei]}
              prevSets={prevLog[ex.id]?.sets || []}
              previousDate={prevLog[ex.id]?.date}
              rule={progressionRule(progression, ex.isMain)} plannedSets={day.exercises[ei].sets}
              pastSessions={pastSessionsFor(ex)}
              onSaveToPlan={() => {
                setSavedToPlans(prev => ({ ...prev, [ei]: true }));
                onSaveSwap && onSaveSwap(day.id, day.exercises[ei]._originalSlot ?? ei, sessionExercises[ei]);
              }}
            />
          );
        })}

        {/* Cancel workout */}
        <div style={{ padding: '4px 16px 8px' }}>
          {cancelConfirm ? (
            <div style={{ background: '#fef2f2', border: '1.5px solid #fca5a5', borderRadius: 14, padding: '14px 16px' }}>
              <p style={{ fontSize: 13, fontWeight: 700, color: '#111827', marginBottom: 4 }}>Cancel this workout?</p>
              <p style={{ fontSize: 12, color: '#6b7280', marginBottom: 12 }}>Your progress won't be saved.</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => { localStorage.removeItem('wapp_active_workout'); onClose(); }}
                  style={{ flex: 1, padding: '10px', borderRadius: 10, background: '#ef4444', border: 'none', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
                  Yes, cancel workout
                </button>
                <button onClick={() => setCancelConfirm(false)}
                  style={{ padding: '10px 16px', borderRadius: 10, background: '#fff', border: '1.5px solid #e8eaed', color: '#6b7280', fontWeight: 600, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit' }}>
                  Keep going
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setCancelConfirm(true)}
              style={{ width: '100%', padding: '12px', borderRadius: 12, background: 'transparent', border: '1.5px solid #fca5a5', color: '#ef4444', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              Cancel workout
            </button>
          )}
        </div>
      </div>

      {/* Swap sheet */}
      {swappingExIdx !== null && (
        <SwapSheet
          exercise={sessionExercises[swappingExIdx]}
          onSwap={handleSwap}
          onClose={() => setSwappingExIdx(null)}
          color={color}
        />
      )}

      {undoToast && (
        <div style={{ position: 'absolute', left: 16, right: 16, bottom: 18, zIndex: 70 }}>
          <div style={{ background: '#111827', color: '#fff', borderRadius: 14, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, boxShadow: '0 12px 34px rgba(0,0,0,0.22)' }}>
            <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>{undoToast.message}</span>
            <button onClick={() => { const fn = undoToast.onUndo; setUndoToast(null); fn && fn(); }}
              style={{ background: 'rgba(255,255,255,0.12)', border: 'none', color: '#fff', borderRadius: 9, padding: '7px 12px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>
              Undo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---- SWIPEABLE SET ROW ----
function SwipeableSetRow({ children, onDelete, isLast, label }) {
  const [offset, setOffset]   = useState(0);
  const [settled, setSettled] = useState(true); // false while finger is down
  const startX    = useRef(null);
  const startY    = useRef(null);
  const startOff  = useRef(0);
  const dragging  = useRef(false);
  const direction = useRef(null);
  const DELETE_W  = 72;
  const THRESHOLD = 36;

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
      if (Math.max(Math.abs(dx), dy) <= 4) return;
      direction.current = Math.abs(dx) > dy ? 'h' : 'v';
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

  return (
    <div style={{ position: 'relative', overflow: 'hidden', borderBottom: isLast ? 'none' : '1px solid #f8f9fa', transform: 'translateZ(0)', WebkitTransform: 'translateZ(0)' }}>
      <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: DELETE_W, background: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <button aria-label={label} tabIndex={offset ? 0 : -1} onClick={() => { setOffset(0); onDelete(); }}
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
        onTouchCancel={() => { dragging.current = false; setSettled(true); setOffset(0); }}
        onClickCapture={e => {
          if (!offset) return;
          e.stopPropagation();
          setOffset(0);
        }}
        style={{ touchAction: 'pan-y', transform: `translateX(-${offset}px)`, transition: settled ? (offset === 0 ? snap : spring) : 'none', background: '#fff' }}>
        {children}
      </div>
    </div>
  );
}

// ---- EXERCISE CARD ----
function ExerciseCard({ ex, ei, exSets, allLogged, swapped, color, editingCell, setEditingCell, onUpdateSet, onLogSet, onAddSet, onSwap, onDeleteSet, savedToPlan, onSaveToPlan, prevSets = [], previousDate, rule, plannedSets, pastSessions = [] }) {
  const [showHistory, setShowHistory] = useState(false);
  const histDate = (ts) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <div style={{ background: '#fff', borderRadius: 18, margin: '0 16px 14px', border: '1px solid #eceef2', boxShadow: '0 1px 2px rgba(16,24,40,0.03), 0 10px 24px rgba(16,24,40,0.05)', overflow: 'hidden', opacity: allLogged ? 0.7 : 1, transition: 'opacity 0.2s' }}>
      {/* Header */}
      <div style={{ padding: '16px 18px 12px', borderBottom: '1px solid #f8f9fa' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {allLogged && (
                <div style={{ width: 20, height: 20, borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
              )}
              <h3 style={{ fontSize: 16, fontWeight: 700, color: allLogged ? '#9ca3af' : '#111827', lineHeight: 1.2 }}>{ex.name}</h3>
              {ex.isMain && <span style={{ fontSize: 10, color: '#f97316', fontWeight: 800, background: '#fff7ed', padding: '2px 6px', borderRadius: 999, flexShrink: 0 }}>★ Main</span>}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 3, alignItems: 'center' }}>
              {swapped && <span style={{ fontSize: 10, color: '#f97316', fontWeight: 700, background: '#fff7ed', padding: '2px 6px', borderRadius: 4 }}>SUB</span>}
              <span style={{ fontSize: 12, color: '#9ca3af' }}>{exSets.length} sets · {ex.repRange} reps · RPE {ex.rpe}</span>
            </div>
          </div>
          {pastSessions.length > 0 && (
            <button onClick={() => setShowHistory(v => !v)} title="Past sessions"
              style={{ width: 32, height: 32, borderRadius: 10, background: showHistory ? color : '#f3f4f6', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginLeft: 10, transition: 'background 0.15s' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={showHistory ? '#fff' : '#6b7280'} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
              </svg>
            </button>
          )}
        </div>

        {/* Past sessions peek */}
        {showHistory && (
          <div style={{ marginTop: 12, background: '#f8f9fb', borderRadius: 12, padding: '12px 14px' }}>
            {pastSessions.map((session, i) => (
              <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'baseline', marginBottom: i < pastSessions.length - 1 ? 8 : 0 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color, flexShrink: 0, minWidth: 48 }}>{histDate(session.date)}</span>
                <span style={{ fontSize: 12, color: '#374151', lineHeight: 1.5 }}>
                  {session.sets.map(s => `${s.weight > 0 ? s.weight + '×' : ''}${s.reps}`).join('  ·  ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="set-context">
        <span>{previousDate ? 'Last: ' + new Date(previousDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'First session'}</span>
        <span>{rule.method === 'manual' || !targetReps(ex, rule) ? 'Manual' : exSets.every(s => !s.weight) ? 'Bodyweight' :
          '+' + rule.step + ' lb at ' + plannedSets + ' × ' + targetReps(ex, rule)}</span>
      </div>
      {/* Column headers */}
      <div style={{ display: 'grid', gridTemplateColumns: '27px minmax(56px,1.25fr) minmax(42px,1fr) minmax(50px,1.1fr) minmax(45px,1fr) 34px', gap: 0, padding: '8px 10px', background: '#fafafa', borderBottom: '1px solid #f3f4f6' }}>
        {['Set','Last','Target','lb','Reps',''].map((h, i) => (
          <span key={i} style={{ fontSize: 10, fontWeight: 700, color: '#657173', textTransform: 'uppercase', textAlign: i >= 3 ? 'center' : 'left' }}>{h}</span>
        ))}
      </div>

      {/* Set rows */}
      {exSets.map((s, si) => {
        const isLogged   = s.logged;
        const isEditingW = editingCell?.ei === ei && editingCell?.si === si && editingCell?.field === 'weight';
        const isEditingR = editingCell?.ei === ei && editingCell?.si === si && editingCell?.field === 'reps';
        // Previous = same set number from the LAST workout (frozen, not live)
        const prevSetData = prevSets[si];
        const prevText    = prevSetData
          ? `${prevSetData.weight > 0 ? prevSetData.weight + ' × ' : 'BW × '}${prevSetData.reps}`
          : '—';

        return (
          <SwipeableSetRow key={si} label={'Delete set ' + (si+1) + ' of ' + ex.name} isLast={si === exSets.length - 1} onDelete={() => onDeleteSet(si)}>
          <div style={{ display: 'grid', gridTemplateColumns: '27px minmax(56px,1.25fr) minmax(42px,1fr) minmax(50px,1.1fr) minmax(45px,1fr) 34px', gap: 0, padding: '11px 10px', background: isLogged ? color + '08' : '#fff', alignItems: 'center', transition: 'background 0.2s' }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: isLogged ? color : '#9ca3af' }}>{si + 1}</span>
            <span style={{ fontSize: 12, color: '#657173' }}>{prevText}</span>
            <span style={{ fontSize: 13, color: '#374151', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ex.repRange}</span>

            {/* Weight */}
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              {isEditingW ? (
                <input autoFocus type="number" inputMode="decimal" min="0" step="any" defaultValue={s.weight}
                  aria-label={'weight for set ' + (si + 1)} onFocus={e => e.target.select()}
                  onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); }}
                  onChange={e => {
                    const field = e.target;
                    if (field.value !== '' && field.validity.valid) onUpdateSet(ei, si, 'weight', field.valueAsNumber);
                  }}
                  onBlur={() => setEditingCell(null)}
                  className="set-input" style={{ borderColor: color }} />
              ) : (
                <button aria-label={'Edit weight for set ' + (si + 1)} onClick={() => setEditingCell({ ei, si, field: 'weight' })}
                  style={{ width: '94%', minHeight: 38, padding: '6px 2px', borderRadius: 8, background: isLogged ? 'transparent' : '#f3f4f6', border: isLogged ? 'none' : '1px solid #e8eaed', color: isLogged ? color : '#111827', fontSize: 15, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', textAlign: 'center' }}>
                  {s.weight === 0 ? 'BW' : s.weight}
                </button>
              )}
            </div>

            {/* Reps */}
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              {isEditingR ? (
                <input autoFocus type="number" inputMode="numeric" min="1" step="1" defaultValue={s.reps}
                  aria-label={'reps for set ' + (si + 1)} onFocus={e => e.target.select()}
                  onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); }}
                  onChange={e => {
                    const field = e.target;
                    if (field.value !== '' && field.validity.valid) onUpdateSet(ei, si, 'reps', field.valueAsNumber);
                  }}
                  onBlur={() => setEditingCell(null)}
                  className="set-input" style={{ borderColor: color }} />
              ) : (
                <button aria-label={'Edit reps for set ' + (si + 1)} onClick={() => setEditingCell({ ei, si, field: 'reps' })}
                  style={{ width: '94%', minHeight: 38, padding: '6px 2px', borderRadius: 8, background: isLogged ? 'transparent' : '#f3f4f6', border: isLogged ? 'none' : '1px solid #e8eaed', color: isLogged ? color : '#111827', fontSize: 15, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', textAlign: 'center' }}>
                  {s.reps}
                </button>
              )}
            </div>

            {/* Check */}
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <button aria-label={'Set ' + (si + 1) + ' of ' + ex.name} aria-pressed={isLogged} onClick={() => onLogSet(ei, si)}
                style={{ width: 32, height: 32, borderRadius: '50%', background: isLogged ? color : '#f3f4f6', border: isLogged ? 'none' : '1.5px solid #e8eaed', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={isLogged ? '#fff' : '#9ca3af'} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              </button>
            </div>
          </div>
          </SwipeableSetRow>
        );
      })}

      {/* Footer */}
      <div style={{ padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 20, borderTop: '1px solid #f3f4f6' }}>
        <button onClick={() => onAddSet(ei)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Set
        </button>
        <button onClick={onSwap}
          style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color: '#6b7280', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/>
            <polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/>
          </svg>
          Swap
        </button>

        {/* Save to plan — only visible after a swap */}
        {swapped && (
          savedToPlan ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, fontWeight: 600, color: color }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              Saved to plan
            </span>
          ) : (
            <button onClick={onSaveToPlan}
              style={{ display: 'flex', alignItems: 'center', gap: 5, background: 'none', border: 'none', color: '#6b7280', fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>
              </svg>
              Save to plan
            </button>
          )
        )}
      </div>
    </div>
  );
}

Object.assign(window, { WorkoutScreen });
