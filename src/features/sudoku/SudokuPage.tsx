import { useEffect, useMemo, useState, type KeyboardEvent, type CSSProperties } from 'react'
import { BookOpen, Check, ChevronDown, Clock3, Eraser, Grid3X3, Lightbulb, RotateCcw, Settings2, Sparkles, X } from 'lucide-react'
import { Modal } from '../../components/Modal'
import { GameResultCelebration } from '../chess/GameResultCelebration'
import type { Preferences } from '../chess/GamePage'
import { playSound, unlockAudio } from '../../lib/sound'
import { readStorage, writeStorage } from '../../lib/storage'
import { findConflicts, generateSudoku, isSudokuComplete, sudokuDifficulties, type SudokuDifficulty, type SudokuGrid, type SudokuPuzzle } from './engine'

type SudokuMode = 'classic' | 'practice'
type Config = { mode: SudokuMode; difficulty: SudokuDifficulty; limit: number | null }
type Snapshot = { grid: SudokuGrid; notes: Set<number>[][] }
const initialConfig: Config = { mode: 'classic', difficulty: 'easy', limit: null }
const blankNotes = () => Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set<number>()))
const copyGrid = (grid: SudokuGrid) => grid.map(row => [...row])
const copyNotes = (notes: Set<number>[][]) => notes.map(row => row.map(cell => new Set(cell)))
const formatTime = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`

export function SudokuPage({ preferences }: { preferences: Preferences }) {
  const [stage, setStage] = useState<'select' | 'game'>('select')
  const [config, setConfig] = useState<Config>(initialConfig)
  const [draft, setDraft] = useState<Config>(initialConfig)
  const [puzzle, setPuzzle] = useState<SudokuPuzzle | null>(null)
  const [grid, setGrid] = useState<SudokuGrid>(() => Array.from({ length: 9 }, () => Array(9).fill(0)))
  const [notes, setNotes] = useState<Set<number>[][]>(blankNotes)
  const [history, setHistory] = useState<Snapshot[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [notesMode, setNotesMode] = useState(false)
  const [checked, setChecked] = useState(false)
  const [mistakes, setMistakes] = useState(0)
  const [hints, setHints] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [finished, setFinished] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [showSetup, setShowSetup] = useState(false)
  const [confirmReveal, setConfirmReveal] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [boardSize, setBoardSize] = useState(() => {
    const saved = Number(readStorage('rued-games.sudoku-board-size.v1'))
    return Number.isFinite(saved) && saved >= 320 && saved <= 800 ? saved : 560
  })
  const conflicts = useMemo(() => findConflicts(grid), [grid])
  const filled = grid.flat().filter(Boolean).length
  const errors = useMemo(() => {
    const result = new Set(conflicts)
    if ((checked || config.mode === 'practice') && puzzle) grid.forEach((row, r) => row.forEach((value, c) => {
      if (value && value !== puzzle.solution[r][c]) result.add(r * 9 + c)
    }))
    return result
  }, [checked, config.mode, conflicts, grid, puzzle])
  const solved = !!puzzle && isSudokuComplete(grid, puzzle.solution)
  const isTimedOut = config.limit !== null && seconds >= config.limit * 60 && !solved
  const givenCount = puzzle?.puzzle.flat().filter(Boolean).length ?? 0
  const playerFilled = filled - givenCount
  const playerCells = 81 - givenCount

  useEffect(() => {
    if (stage !== 'game' || finished || showSetup || confirmReveal) return
    const timer = window.setTimeout(() => setSeconds(value => value + 1), 1000)
    return () => window.clearTimeout(timer)
  }, [stage, finished, showSetup, confirmReveal, seconds])

  useEffect(() => {
    if (solved) {
      setFinished(true)
      if (preferences.sound) playSound('end', preferences.volume)
    }
  }, [solved, preferences.sound, preferences.volume])

  useEffect(() => { if (isTimedOut) setFinished(true) }, [isTimedOut])

  function openSetup(mode: SudokuMode = config.mode) {
    setDraft({ ...config, mode })
    setShowSetup(true)
  }

  function startGame(nextConfig = draft) {
    const next = generateSudoku(nextConfig.difficulty)
    setConfig(nextConfig)
    setPuzzle(next)
    setGrid(copyGrid(next.puzzle))
    setNotes(blankNotes())
    setHistory([])
    setSelected(null)
    setNotesMode(false)
    setChecked(false)
    setMistakes(0)
    setHints(0)
    setSeconds(0)
    setFinished(false)
    setRevealed(false)
    setFeedback('')
    setShowSetup(false)
    setStage('game')
  }

  function saveSnapshot() {
    setHistory(stack => [...stack, { grid: copyGrid(grid), notes: copyNotes(notes) }])
  }

  function enterNumber(value: number, target = selected) {
    if (target === null || !puzzle || finished) return
    const row = Math.floor(target / 9)
    const col = target % 9
    if (puzzle.puzzle[row][col]) return
    saveSnapshot()
    if (notesMode && value !== 0) {
      const nextNotes = copyNotes(notes)
      if (nextNotes[row][col].has(value)) nextNotes[row][col].delete(value)
      else nextNotes[row][col].add(value)
      setNotes(nextNotes)
    } else {
      const next = copyGrid(grid)
      next[row][col] = value
      setGrid(next)
      const nextNotes = copyNotes(notes)
      nextNotes[row][col].clear()
      setNotes(nextNotes)
      setChecked(false)
      setFeedback('')
      if (preferences.sound && value) playSound('move', preferences.volume)
    }
  }

  function hint() {
    if (selected === null || !puzzle || finished) { setFeedback('Selecciona una casilla vacía para recibir una pista.'); return }
    const row = Math.floor(selected / 9)
    const col = selected % 9
    if (puzzle.puzzle[row][col]) { setFeedback('Esa casilla ya venía resuelta. Elige una vacía.'); return }
    saveSnapshot()
    const next = copyGrid(grid)
    next[row][col] = puzzle.solution[row][col]
    setGrid(next)
    const nextNotes = copyNotes(notes)
    nextNotes[row][col].clear()
    setNotes(nextNotes)
    setHints(value => value + 1)
    setChecked(false)
    setFeedback('Pista aplicada.')
  }

  function checkBoard() {
    setChecked(true)
    if (!puzzle) return
    const wrong = grid.reduce((total, row, r) => total + row.filter((value, c) => value !== 0 && value !== puzzle.solution[r][c]).length, 0)
    if (wrong) {
      setMistakes(value => value + 1)
      setFeedback(`Hay ${wrong} número${wrong === 1 ? '' : 's'} por corregir.`)
    } else if (filled < 81) setFeedback('Todo va bien. Sigue con las casillas vacías.')
    else setFeedback('¡Sudoku completado!')
  }

  function undo() {
    if (!history.length || finished) return
    const previous = history.at(-1)!
    setHistory(stack => stack.slice(0, -1))
    setGrid(previous.grid)
    setNotes(previous.notes)
    setChecked(false)
    setFeedback('Último cambio deshecho.')
  }

  function reveal() {
    if (!puzzle) return
    setGrid(copyGrid(puzzle.solution))
    setFinished(true)
    setRevealed(true)
    setConfirmReveal(false)
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key >= '1' && event.key <= '9') { event.preventDefault(); setSelected(index); enterNumber(Number(event.key), index); return }
    if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') { event.preventDefault(); setSelected(index); enterNumber(0, index); return }
    const delta: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
    if (delta[event.key]) {
      event.preventDefault()
      const [dr, dc] = delta[event.key]
      const row = Math.max(0, Math.min(8, Math.floor(index / 9) + dr))
      const col = Math.max(0, Math.min(8, index % 9 + dc))
      setSelected(row * 9 + col)
    }
  }

  const result = finished ? {
    outcome: solved && !revealed ? 'victory' as const : 'defeat' as const,
    winner: solved && !revealed ? 'w' as const : null,
    title: revealed ? 'Solución revelada' : solved ? '¡Sudoku completado!' : 'Tiempo agotado',
    message: solved && !revealed ? 'Cada número encontró su lugar. ¿Vamos con otro reto?' : revealed ? 'Ya puedes revisar la solución y aprender de este tablero.' : 'El reloj llegó a cero. Puedes probar otra dificultad.',
    reason: revealed ? 'Solución del tablero' : solved ? `Completado en ${formatTime(seconds)}` : 'Se acabó el tiempo',
    score: `${filled} / 81`,
  } : null

  const remaining = 81 - filled
  const clockText = config.limit === null ? formatTime(seconds) : formatTime(Math.max(0, config.limit * 60 - seconds))
  const rows = Array.from({ length: 9 }, (_, row) => row)
  const columns = Array.from({ length: 9 }, (_, col) => col)

  return <section className={stage === 'select' ? 'play-page sudoku-mode-page' : 'game-page sudoku-page page-enter'} style={{ '--board-size': `${boardSize}px` } as CSSProperties} onPointerDown={unlockAudio} onKeyDown={unlockAudio}>
    {stage === 'select' ? <div className="page-enter">
      <div className="page-heading"><div><p className="eyebrow">RUED GAMES · LÓGICA</p><h1>Elige cómo jugar<span>.</span></h1></div><Grid3X3 size={38} strokeWidth={1}/></div>
      <p className="page-intro">Un tablero, nueve números y un espacio para pensar con claridad.</p>
      <div className="mode-grid">
        <button className="mode-card available-mode" onClick={() => openSetup('classic')}><div className="mode-card-top"><div className="mode-icon"><Grid3X3 size={25}/></div><span className="available-tag">DISPONIBLE</span></div><h3>Sudoku clásico</h3><p>Resuelve cada fila, columna y bloque.<br/>Elige entre cuatro dificultades.</p><div className="mode-card-bottom"><span>Elegir dificultad</span><Sparkles size={18}/></div></button>
        <button className="mode-card available-mode" onClick={() => openSetup('practice')}><div className="mode-card-top"><div className="mode-icon"><Lightbulb size={25}/></div><span className="available-tag">DISPONIBLE</span></div><h3>Modo práctica</h3><p>Usa notas y pistas mientras aprendes.<br/>Los errores se señalan al instante.</p><div className="mode-card-bottom"><span>Practicar a mi ritmo</span><BookOpen size={18}/></div></button>
        <button className="mode-card upcoming-mode" disabled><div className="mode-card-top"><div className="mode-icon"><Clock3 size={25}/></div><span className="coming-tag">PRÓXIMAMENTE</span></div><h3>Reto diario</h3><p>Un nuevo desafío cada día para comparar tu progreso.</p><div className="mode-card-bottom"><span>En preparación</span><Clock3 size={17}/></div></button>
      </div>
      <div className="play-note"><Grid3X3 size={22}/><div><h3>Lo esencial, desde el primer número.</h3><p>Las pistas y las notas te ayudan a explorar posibilidades sin perder el hilo de tu solución.</p></div></div>
    </div> : <>
      <header className="match-heading"><div><p className="eyebrow">RUED GAMES · SUDOKU</p><h1>Sudoku</h1></div><span className="match-level">{config.mode === 'practice' ? 'Modo práctica' : 'Clásico'} · {sudokuDifficulties[config.difficulty].label}</span></header>
      <div className="game-layout adjustable-board sudoku-layout">
        <div className="board-column">
          <p className={`match-status ${errors.size ? 'match-check' : ''}`} role="status">{finished ? (solved ? '¡Completaste el tablero!' : 'Tiempo agotado.') : feedback || (config.mode === 'practice' ? 'Modo práctica · Los errores se marcan al instante.' : 'Cada fila, columna y bloque debe contener del 1 al 9.')}</p>
          <div className="sudoku-board" role="grid" aria-label="Tablero Sudoku">
            {rows.flatMap(row => columns.map(col => {
              const index = row * 9 + col
              const value = grid[row][col]
              const fixed = !!puzzle?.puzzle[row][col]
              const current = selected === index
              const related = selected !== null && (Math.floor(selected / 9) === row || selected % 9 === col || (Math.floor(Math.floor(selected / 9) / 3) === Math.floor(row / 3) && Math.floor((selected % 9) / 3) === Math.floor(col / 3)))
              const sameNumber = !!value && selected !== null && grid[Math.floor(selected / 9)][selected % 9] === value
              const className = `sudoku-cell${fixed ? ' sudoku-fixed' : ''}${current ? ' sudoku-selected' : ''}${related ? ' sudoku-related' : ''}${sameNumber ? ' sudoku-same-number' : ''}${errors.has(index) ? ' sudoku-error' : ''}${row % 3 === 2 && row !== 8 ? ' sudoku-box-bottom' : ''}${col % 3 === 2 && col !== 8 ? ' sudoku-box-right' : ''}`
              return <button key={index} type="button" role="gridcell" className={className} aria-label={`Fila ${row + 1}, columna ${col + 1}${value ? `, número ${value}${fixed ? ', inicial' : ''}` : ', vacía'}`} aria-selected={current} onClick={() => setSelected(index)} onKeyDown={event => handleKey(event, index)} disabled={finished}>
                {value || (notes[row][col].size > 0 && <span className="sudoku-notes">{Array.from({ length: 9 }, (_, n) => <span key={n}>{notes[row][col].has(n + 1) ? n + 1 : ''}</span>)}</span>)}
              </button>
            }))}
          </div>
          <div className="sudoku-number-pad" aria-label="Elige un número">{columns.map(number => <button key={number} className="secondary-button" disabled={finished} aria-label={`Introducir ${number + 1}`} onClick={() => enterNumber(number + 1)}>{number + 1}</button>)}</div>
          <div className="game-quick-actions sudoku-actions">
            <button className="secondary-button" disabled={!history.length || finished} onClick={undo}><RotateCcw size={17}/> Deshacer</button>
            <button className={`secondary-button${notesMode ? ' sudoku-active-tool' : ''}`} disabled={finished} aria-pressed={notesMode} onClick={() => setNotesMode(value => !value)}><BookOpen size={17}/> Notas {notesMode ? 'activadas' : ''}</button>
            <button className="secondary-button" disabled={finished} onClick={() => enterNumber(0)}><Eraser size={17}/> Borrar</button>
            <button className="secondary-button" disabled={finished} onClick={hint}><Lightbulb size={17}/> Pista</button>
            <button className="secondary-button" disabled={finished} onClick={checkBoard}><Check size={17}/> Revisar</button>
            <button className="secondary-button" disabled={finished} onClick={() => openSetup()}><Sparkles size={17}/> Nuevo Sudoku</button>
          </div>
          <details className="game-options"><summary><Settings2 size={17} aria-hidden="true"/> Opciones <ChevronDown className="options-chevron" size={16} aria-hidden="true"/></summary><div className="game-options-content"><div className="board-size-control"><label htmlFor="sudoku-board-size">Tamaño del tablero</label><div><input id="sudoku-board-size" type="range" min="320" max="800" step="40" value={boardSize} onChange={event => { const size = Number(event.target.value); setBoardSize(size); writeStorage('rued-games.sudoku-board-size.v1', String(size)) }}/><output htmlFor="sudoku-board-size">{boardSize} px máx.</output></div></div><div className="game-tools"><button className="secondary-button" onClick={() => openSetup()}><Settings2 size={17}/> Cambiar dificultad</button></div></div></details>
        </div>
        <aside className="game-panel sudoku-panel">
          <div className="moves-heading"><h2>Tu partida</h2><span>{sudokuDifficulties[config.difficulty].label}</span></div>
          <div className="sudoku-progress"><div><span>Progreso</span><strong>{playerFilled} / {playerCells}</strong></div><progress value={playerFilled} max={playerCells || 1} aria-label={`${playerFilled} de ${playerCells} casillas resueltas por ti`}/><p>{remaining} casillas vacías</p></div>
          <div className="sudoku-stats"><div><Clock3 size={18}/><span>Tiempo</span><strong>{clockText}</strong></div><div><X size={18}/><span>Errores</span><strong>{mistakes}</strong></div><div><Lightbulb size={18}/><span>Pistas</span><strong>{hints}</strong></div></div>
          <div className="sudoku-rules"><h3>Reglas</h3><ul><li>Completa cada fila y columna con los números del 1 al 9.</li><li>Cada bloque de 3×3 también necesita los nueve números sin repetir.</li><li>Usa notas para guardar candidatos y una pista si te atascas.</li></ul></div>
          <div className="game-tools sudoku-panel-tools"><button className="secondary-button" disabled={finished} onClick={checkBoard}><Check size={17}/> Revisar tablero</button><button className="secondary-button" disabled={finished} onClick={() => setConfirmReveal(true)}><BookOpen size={17}/> Ver solución</button></div>
        </aside>
      </div>
    </>}
    {showSetup && <Modal title={draft.mode === 'practice' ? 'Prepara tu práctica' : 'Prepara tu Sudoku'} onClose={() => setShowSetup(false)}>
      <div className="computer-setup sudoku-setup">
        <p className="muted">Elige un nivel y decide si quieres jugar con límite de tiempo.</p>
        <fieldset><legend>Dificultad</legend><div className="difficulty-grid">{(Object.entries(sudokuDifficulties) as [SudokuDifficulty, typeof sudokuDifficulties[SudokuDifficulty]][]).map(([key, level]) => <label className={`difficulty-option ${draft.difficulty === key ? 'option-selected' : ''}`} key={key}><input type="radio" name="sudoku-difficulty" checked={draft.difficulty === key} onChange={() => setDraft(current => ({ ...current, difficulty: key }))}/><span><strong>{level.label}</strong><span>{level.description}</span></span></label>)}</div></fieldset>
        <label className="control-label">Tiempo límite<select value={draft.limit ?? ''} onChange={event => setDraft(current => ({ ...current, limit: event.target.value ? Number(event.target.value) : null }))}><option value="">Sin límite</option><option value="10">10 minutos</option><option value="20">20 minutos</option><option value="30">30 minutos</option></select></label>
        <div className="setup-actions"><button className="secondary-button" onClick={() => setShowSetup(false)}>Volver</button><button className="primary-button" onClick={() => startGame(draft)}><Grid3X3 size={18}/> Comenzar Sudoku</button></div>
      </div>
    </Modal>}
    {confirmReveal && <Modal title="¿Quieres ver la solución?" onClose={() => setConfirmReveal(false)}><p className="muted mb-6">Se completará el tablero y la partida terminará.</p><div className="setup-actions"><button className="secondary-button" onClick={() => setConfirmReveal(false)}>Seguir jugando</button><button className="primary-button" onClick={reveal}>Mostrar solución</button></div></Modal>}
    {stage === 'game' && result && <GameResultCelebration key={`${config.difficulty}:${seconds}:${result.title}`} result={result} moves={filled} blocked={showSetup || confirmReveal} onNewGame={() => openSetup()} signature="THINK CLEARLY. SOLVE YOUR WAY."/>}
  </section>
}
