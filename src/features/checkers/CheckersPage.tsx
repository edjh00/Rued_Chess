import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { BookOpen, Cpu, Crown, Download, Flag, Globe2, Infinity as InfinityIcon, RotateCcw, RefreshCw, Settings2, Shield, Swords, Users } from 'lucide-react'
import { Modal } from '../../components/Modal'
import { GameResultCelebration } from '../chess/GameResultCelebration'
import type { Preferences } from '../chess/GamePage'
import { formatClock, timeControls, type TimeControl } from '../chess/clock'
import { TimeControlSelect } from '../chess/TimeControlSelect'
import { playSound, unlockAudio } from '../../lib/sound'
import { readStorage, writeStorage } from '../../lib/storage'
import { applyCheckersMove, chooseCheckersMove, createCheckersBoard, legalCheckersMoves, positionName, type CheckersBoard, type CheckersDifficulty, type CheckersMove, type CheckersPosition, type CheckersSide } from './engine'
import { CheckersGuide } from './CheckersGuide'

type Setup = { opponent: 'local' | 'computer'; humanSide: CheckersSide; difficulty: CheckersDifficulty; control: TimeControl }
type PlayedMove = { side: CheckersSide; from: string; to: string; capture: boolean }
type Match = {
  board: CheckersBoard
  turn: CheckersSide
  selected: CheckersPosition | null
  forcedFrom: CheckersPosition | null
  winner: CheckersSide | null
  resultReason: string
  lastMove: CheckersMove | null
  moves: PlayedMove[]
  clocks: Record<CheckersSide, number>
  clockAnchor: number | null
}

const other = (side: CheckersSide): CheckersSide => side === 'white' ? 'black' : 'white'
const same = (a: CheckersPosition | null, b: CheckersPosition) => !!a && a.row === b.row && a.col === b.col
const newMatch = (control: TimeControl): Match => {
  const time = timeControls[control].minutes * 60_000
  return { board: createCheckersBoard(), turn: 'white', selected: null, forcedFrom: null, winner: null, resultReason: '', lastMove: null, moves: [], clocks: { white: time, black: time }, clockAnchor: time > 0 ? performance.now() : null }
}
const aiDelay: Record<CheckersDifficulty, number> = { easy: 120, medium: 160, hard: 200, expert: 240 }
const difficultyLabels: Record<CheckersDifficulty, string> = { easy: 'Fácil', medium: 'Medio', hard: 'Difícil', expert: 'Experto' }

function advance(match: Match, move: CheckersMove, setup: Setup): Match {
  if (match.winner) return match
  const now = performance.now()
  const elapsed = match.clockAnchor === null ? 0 : now - match.clockAnchor
  const remaining = Math.max(0, match.clocks[match.turn] - elapsed)
  if (setup.control !== 'none' && remaining <= 0) {
    return { ...match, clocks: { ...match.clocks, [match.turn]: 0 }, winner: other(match.turn), resultReason: 'Tiempo agotado', clockAnchor: null, selected: null, forcedFrom: null }
  }

  const mover = match.turn
  const applied = applyCheckersMove(match.board, move)
  const continuation = move.capture && !applied.promoted ? legalCheckersMoves(applied.board, mover, move.to) : []
  const clocks = { ...match.clocks, [mover]: remaining }
  const history = [...match.moves, { side: mover, from: positionName(move.from), to: positionName(move.to), capture: !!move.capture }]
  if (continuation.length) {
    return { ...match, board: applied.board, selected: move.to, forcedFrom: move.to, lastMove: move, moves: history, clocks, clockAnchor: setup.control === 'none' ? null : now }
  }

  const nextTurn = other(mover)
  const hasPieces = applied.board.some(row => row.some(piece => piece?.side === nextTurn))
  const canMove = hasPieces && legalCheckersMoves(applied.board, nextTurn).length > 0
  const finished = !canMove
  if (setup.control !== 'none') clocks[mover] += timeControls[setup.control].increment * 1000
  return {
    ...match,
    board: applied.board,
    turn: nextTurn,
    selected: null,
    forcedFrom: null,
    winner: finished ? mover : null,
    resultReason: finished ? 'Sin movimientos legales' : '',
    lastMove: move,
    moves: history,
    clocks,
    clockAnchor: finished || setup.control === 'none' ? null : now,
  }
}

export function CheckersPage({ preferences, onOnline }: { preferences: Preferences; onOnline: () => void }) {
  const [setup, setSetup] = useState<Setup>({ opponent: 'computer', humanSide: 'white', difficulty: 'easy', control: 'none' })
  const [draft, setDraft] = useState<Setup>(setup)
  const [match, setMatch] = useState(() => newMatch('none'))
  const matchRef = useRef(match)
  const [undoStack, setUndoStack] = useState<Match[]>([])
  const [message, setMessage] = useState('')
  const [stage, setStage] = useState<'select' | 'game' | 'guide'>('select')
  const [showSetup, setShowSetup] = useState(false)
  const [confirmResign, setConfirmResign] = useState(false)
  const [flipped, setFlipped] = useState(setup.opponent === 'computer' && setup.humanSide === 'black')
  const [boardVersion, setBoardVersion] = useState(0)
  const movesList = useRef<HTMLDivElement>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const pointerDrag = useRef<{ id: number; from: CheckersPosition; x: number; y: number } | null>(null)
  const suppressClick = useRef(false)
  const [dragPreview, setDragPreview] = useState<{ from: CheckersPosition; x: number; y: number } | null>(null)
  const [boardSize, setBoardSize] = useState(() => {
    const saved = Number(readStorage('rued-games.checkers-board-size.v1'))
    return Number.isFinite(saved) && saved >= 280 && saved <= 800 ? saved : 560
  })
  const [now, setNow] = useState(() => performance.now())
  const sounds = useRef({ moveCount: 0, winner: null as CheckersSide | null })
  const computerTurn = setup.opponent === 'computer' && match.turn !== setup.humanSide && !match.winner
  const moves = useMemo(() => legalCheckersMoves(match.board, match.turn, match.forcedFrom), [match.board, match.turn, match.forcedFrom])
  const moveTurns = useMemo(() => {
    const turns: Array<{ white?: PlayedMove[]; black?: PlayedMove[] }> = []
    let lastSide: CheckersSide | null = null
    for (const move of match.moves) {
      let turn = turns.at(-1)
      if (!turn || (move.side === 'white' && lastSide === 'black')) {
        turn = {}
        turns.push(turn)
      }
      turn[move.side] ??= []
      turn[move.side]!.push(move)
      lastSide = move.side
    }
    return turns
  }, [match.moves])
  const legalFromSelection = moves.filter(move => same(match.selected, move.from))
  const destinations = new Map(legalFromSelection.map(move => [`${move.to.row},${move.to.col}`, !!move.capture]))
  const counts = { white: 0, black: 0 }
  match.board.flat().forEach(piece => { if (piece) counts[piece.side]++ })
  const oriented = setup.opponent === 'local' && preferences.autoFlip ? match.turn === 'black' : flipped
  const displayClocks = { ...match.clocks }
  if (!match.winner && match.clockAnchor !== null && setup.control !== 'none') {
    displayClocks[match.turn] = Math.max(0, displayClocks[match.turn] - (now - match.clockAnchor))
  }

  function writeMatch(next: Match) {
    matchRef.current = next
    setMatch(next)
  }

  function play(move: CheckersMove) {
    const current = matchRef.current
    if (current.winner || computerTurn || showSetup) return
    const next = advance(current, move, setup)
    if (next === current) return
    setUndoStack(stack => [...stack, current])
    writeMatch(next)
    setMessage(next.forcedFrom ? `Continúa la captura desde ${positionName(move.to)}.` : '')
  }

  function choose(position: CheckersPosition) {
    const current = matchRef.current
    if (current.winner || computerTurn || showSetup || confirmResign) return
    const available = legalCheckersMoves(current.board, current.turn, current.forcedFrom)
    const destination = available.find(move => same(current.selected, move.from) && same(position, move.to))
    if (destination) { play(destination); return }
    const piece = current.board[position.row][position.col]
    if (piece?.side === current.turn) {
      if (current.forcedFrom && !same(current.forcedFrom, position)) {
        setMessage('Debes continuar la captura con la ficha seleccionada.')
        return
      }
      const canMove = available.some(move => same(move.from, position))
      writeMatch({ ...current, selected: canMove ? position : null })
      setMessage(canMove ? '' : available.some(move => move.capture) ? 'Hay una captura obligatoria. Selecciona una ficha que pueda capturar.' : 'Esa ficha no tiene movimientos legales.')
      return
    }
    if (current.selected) setMessage('Elige uno de los destinos marcados.')
    writeMatch({ ...current, selected: current.forcedFrom })
  }

  function pauseClock() {
    const current = matchRef.current
    if (current.clockAnchor === null || current.winner || setup.control === 'none') return
    const remaining = Math.max(0, current.clocks[current.turn] - (performance.now() - current.clockAnchor))
    writeMatch(remaining === 0
      ? { ...current, clocks: { ...current.clocks, [current.turn]: 0 }, winner: other(current.turn), resultReason: 'Tiempo agotado', clockAnchor: null, selected: null, forcedFrom: null }
      : { ...current, clocks: { ...current.clocks, [current.turn]: remaining }, clockAnchor: null })
  }

  function resumeClock() {
    const current = matchRef.current
    if (current.winner || current.clockAnchor !== null || setup.control === 'none') return
    writeMatch({ ...current, clockAnchor: performance.now() })
  }

  function openSetup() {
    setDraft(setup)
    pauseClock()
    setShowSetup(true)
  }

  function closeSetup() {
    setShowSetup(false)
    resumeClock()
  }

  function startGame(nextSetup = draft) {
    setSetup(nextSetup)
    setDraft(nextSetup)
    writeMatch(newMatch(nextSetup.control))
    setUndoStack([])
    setMessage('')
    setConfirmResign(false)
    setBoardVersion(version => version + 1)
    setFlipped(nextSetup.opponent === 'computer' && nextSetup.humanSide === 'black')
    setStage('game')
    setShowSetup(false)
  }

  function chooseOpponent(opponent: Setup['opponent']) {
    setDraft(current => ({ ...current, opponent }))
    setShowSetup(true)
  }

  function undo() {
    if (!undoStack.length) return
    let remaining = [...undoStack]
    let previous: Match | undefined
    const lastMover = matchRef.current.moves.at(-1)?.side ?? setup.humanSide
    while (remaining.length) {
      previous = remaining.pop()
      if (!previous) break
      if (previous.turn === lastMover && previous.forcedFrom === null) break
    }
    if (!previous) return
    setUndoStack(remaining)
    writeMatch({ ...previous, clockAnchor: setup.control === 'none' || previous.winner ? null : performance.now() })
    setMessage('Última jugada deshecha.')
  }

  function resign() {
    const current = matchRef.current
    if (current.winner) return
    const elapsed = current.clockAnchor === null ? 0 : performance.now() - current.clockAnchor
    const clocks = { ...current.clocks, [current.turn]: Math.max(0, current.clocks[current.turn] - elapsed) }
    const result = { ...current, clocks, winner: other(current.turn), resultReason: 'Rendición', clockAnchor: null, selected: null, forcedFrom: null }
    setUndoStack(stack => [...stack, current])
    writeMatch(result)
    setConfirmResign(false)
  }

  function openResign() {
    pauseClock()
    setConfirmResign(true)
  }

  function closeResign() {
    setConfirmResign(false)
    resumeClock()
  }

  function exportMoves() {
    const result = match.winner ? match.winner === 'white' ? 'Ganan las blancas' : 'Ganan las negras' : 'Partida en curso'
    const lines = [`Rued Games · Damas`, `Rival: ${setup.opponent === 'computer' ? `Rued Games (${difficultyLabels[setup.difficulty]})` : 'Jugador local'}`, `Resultado: ${result}${match.resultReason ? ` · ${match.resultReason}` : ''}`, '', ...match.moves.map((move, index) => `${Math.floor(index / 2) + 1}${index % 2 ? '…' : '.'} ${move.side === 'white' ? 'Blancas' : 'Negras'} ${move.from} ${move.capture ? 'x' : '-'} ${move.to}`)]
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'rued-games-damas.txt'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  useEffect(() => {
    if (match.winner || match.clockAnchor === null || setup.control === 'none') return
    const anchor = match.clockAnchor
    const turn = match.turn
    const timer = window.setInterval(() => {
      const current = matchRef.current
      if (current.winner || current.clockAnchor !== anchor || current.turn !== turn) return
      const remaining = current.clocks[turn] - (performance.now() - anchor)
      if (remaining <= 0) {
        writeMatch({ ...current, clocks: { ...current.clocks, [turn]: 0 }, winner: other(turn), resultReason: 'Tiempo agotado', clockAnchor: null, selected: null, forcedFrom: null })
      } else setNow(performance.now())
    }, 100)
    return () => window.clearInterval(timer)
  }, [match.clockAnchor, match.turn, match.winner, setup.control])

  useEffect(() => {
    if (!computerTurn || stage !== 'game' || showSetup || confirmResign) return
    const timer = window.setTimeout(() => {
      const current = matchRef.current
      if (current.winner || current.turn === setup.humanSide) return
      const move = chooseCheckersMove(current.board, current.turn, setup.difficulty, current.forcedFrom)
      if (!move) {
        writeMatch({ ...current, winner: other(current.turn), resultReason: 'Sin movimientos legales', clockAnchor: null })
        return
      }
      const next = advance(current, move, setup)
      if (next !== current) {
        setUndoStack(stack => [...stack, current])
        writeMatch(next)
      }
    }, aiDelay[setup.difficulty])
    return () => window.clearTimeout(timer)
  }, [computerTurn, match.board, match.forcedFrom, stage, showSetup, confirmResign, setup])

  useEffect(() => {
    const previous = sounds.current
    if (preferences.sound) {
      if (match.moves.length > previous.moveCount) playSound(match.moves.at(-1)?.capture ? 'capture' : 'move', preferences.volume)
      if (!previous.winner && match.winner) playSound('end', preferences.volume)
    }
    sounds.current = { moveCount: match.moves.length, winner: match.winner }
  }, [match.moves.length, match.winner, preferences.sound, preferences.volume])

  useEffect(() => { if (movesList.current) movesList.current.scrollTop = movesList.current.scrollHeight }, [match.moves.length])

  const undoAvailable = undoStack.length > 0

  const status = match.winner
    ? match.winner === setup.humanSide && setup.opponent === 'computer' ? '¡Has ganado la partida!' : setup.opponent === 'computer' ? 'La máquina gana la partida.' : `Ganan las ${match.winner === 'white' ? 'blancas' : 'negras'}.`
    : computerTurn
      ? `Rued Games · ${difficultyLabels[setup.difficulty]} está pensando…`
      : match.forcedFrom
        ? `${match.turn === 'white' ? 'Blancas' : 'Negras'}: continúa la captura.`
        : `Turno de ${match.turn === 'white' ? 'las blancas' : 'las negras'}.`
  const gameResult = match.winner ? {
    outcome: setup.opponent === 'computer' ? match.winner === setup.humanSide ? 'victory' as const : 'defeat' as const : 'victory' as const,
    winner: match.winner === 'white' ? 'w' as const : 'b' as const,
    title: setup.opponent === 'computer' ? match.winner === setup.humanSide ? '¡Victoria!' : 'La máquina gana' : `Ganan las ${match.winner === 'white' ? 'blancas' : 'negras'}`,
    message: setup.opponent === 'computer' && match.winner !== setup.humanSide ? 'Una partida no define tu juego. Siempre hay una nueva oportunidad.' : 'La estrategia dio resultado. ¿Jugamos otra?',
    reason: match.resultReason,
    score: match.winner === 'white' ? '1 — 0' : '0 — 1',
  } : null
  const files = oriented ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]
  const rows = oriented ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7]

  if (stage === 'guide') return <section className="play-page checkers-guide-page page-enter"><CheckersGuide onBack={() => setStage('select')}/></section>

  function player(side: CheckersSide) {
    const active = match.turn === side && !match.winner
    const isHuman = setup.opponent === 'local' || side === setup.humanSide
    const name = setup.opponent === 'computer' ? isHuman ? 'Tú' : 'Rued Games' : side === 'white' ? 'Blancas' : 'Negras'
    const captured = 12 - counts[other(side)]
    return <div className={`player-bar ${active ? 'active-player' : ''}`}>
      <div className={`player-avatar avatar-${side === 'white' ? 'w' : 'b'}`}><span className={`draught-piece draught-${side}`}/></div>
      <div className="player-label"><strong>{name}</strong><span>{setup.opponent === 'computer' ? `${side === 'white' ? 'Blancas' : 'Negras'}${!isHuman ? ` · ${difficultyLabels[setup.difficulty]}` : ''}` : 'Jugador local'} · {counts[side]} fichas <span className="captured-pieces" aria-label={`${captured} fichas capturadas`}>{Array.from({ length: captured }, (_, index) => <span key={index} className={`draught-piece draught-${other(side)}`}/>)}</span></span></div>
      <span className={`player-clock ${setup.control !== 'none' && displayClocks[side] < 30_000 ? 'clock-low' : ''}`}>
        <span className="sr-only">Reloj de {side === 'white' ? 'blancas' : 'negras'}: </span>
        {setup.control === 'none' ? <><InfinityIcon size={20} aria-hidden="true"/><span>Sin reloj</span></> : <strong>{formatClock(displayClocks[side])}</strong>}
      </span>
    </div>
  }

  return <section className={stage === 'select' ? 'play-page checkers-mode-page' : 'game-page checkers-page page-enter'} style={{ '--board-size': `${boardSize}px` } as CSSProperties} onPointerDown={unlockAudio} onKeyDown={unlockAudio}>
    {stage === 'select' ? <div className="page-enter">
      <div className="page-heading"><div><p className="eyebrow">RUED GAMES · DAMAS</p><h1>Elige cómo jugar<span>.</span></h1></div><Shield size={38} strokeWidth={1}/></div>
      <p className="page-intro">Juega frente a frente o pon a prueba tu estrategia contra la máquina.</p>
      <div className="mode-grid">
        <button className="mode-card available-mode" onClick={() => chooseOpponent('local')}><div className="mode-card-top"><div className="mode-icon"><Users size={25}/></div><span className="available-tag">DISPONIBLE</span></div><h3>Frente a frente</h3><p>Un tablero. Dos mentes.<br/>El desafío de siempre, a tu lado.</p><div className="mode-card-bottom"><span>Jugar en local</span><Swords size={18}/></div></button>
        <button className="mode-card available-mode" onClick={() => chooseOpponent('computer')}><div className="mode-card-top"><div className="mode-icon"><Cpu size={25}/></div><span className="available-tag">DISPONIBLE</span></div><h3>Contra la máquina</h3><p>Pon a prueba tu estrategia.<br/>Cuatro niveles. Un nuevo desafío.</p><div className="mode-card-bottom"><span>Elegir dificultad</span><Shield size={17}/></div></button>
        <button className="mode-card" onClick={onOnline}><div className="mode-card-top"><div className="mode-icon"><Globe2 size={25}/></div><span className="available-tag">EN PAUSA</span></div><h3>Online</h3><p>Las salas y la clasificación volverán en una próxima actualización.</p><div className="mode-card-bottom"><span>Ver detalles</span><Globe2 size={17}/></div></button>
      </div>
      <div className="learning-next checkers-guide-promo"><div><p className="eyebrow">¿PRIMERA PARTIDA?</p><h2>Guía de Damas.</h2><p>Aprende a mover, capturar, encadenar y coronar con cinco ejercicios interactivos.</p></div><button className="secondary-button" onClick={() => setStage('guide')}><BookOpen size={17}/> Aprender a jugar</button></div>
      <div className="play-note"><Shield size={22}/><div><h3>Lo esencial, desde el primer movimiento.</h3><p>Elige el tiempo y juega a tu ritmo. Enfrenta a alguien en el mismo dispositivo o practica contra cuatro niveles de dificultad.</p></div></div>
    </div> : <>
    <header className="match-heading"><div><p className="eyebrow">RUED GAMES · DAMAS</p><h1>Damas</h1></div><span className="match-level">{setup.opponent === 'computer' ? `Rued Games · ${difficultyLabels[setup.difficulty]}` : 'Frente a frente'} · {timeControls[setup.control].label}</span></header>
    <div className="game-layout adjustable-board checkers-layout">
      <div className="board-column">
        <p className={`match-status ${match.winner ? 'match-check' : ''}`} role="status">{status}</p>
        {player(oriented ? 'black' : 'white')}
        <div className={`draught-board ${match.winner ? 'draught-finished' : ''}`} ref={boardRef} role="group" aria-label="Tablero de damas">
          {rows.flatMap((rowIndex, row) => files.map((colIndex, col) => {
            const position = { row: rowIndex, col: colIndex }
            const key = `${rowIndex},${colIndex}`
            const capture = destinations.get(key)
            const highlighted = match.lastMove && (same(match.lastMove.from, position) || same(match.lastMove.to, position))
            const piece = match.board[rowIndex][colIndex]
            const label = `${positionName(position)}${piece ? `, ficha ${piece.side === 'white' ? 'blanca' : 'negra'}${piece.king ? ', dama' : ''}` : ', casilla vacía'}${capture ? ', captura obligatoria disponible' : capture === false ? ', destino legal' : ''}`
            const playable = (rowIndex + colIndex) % 2 === 1
            const disabled = !playable || !!match.winner || computerTurn || showSetup || confirmResign
            return <button key={key} type="button" className={`draught-square ${playable ? 'dark-square' : 'light-square'}${same(match.selected, position) ? ' selected-square' : ''}${highlighted ? ' draught-last-move' : ''}`} aria-label={label} aria-pressed={same(match.selected, position)} disabled={disabled} onPointerDown={event => {
              if (!piece || piece.side !== match.turn || disabled || event.button !== 0) return
              suppressClick.current = false
              pointerDrag.current = { id: event.pointerId, from: position, x: event.clientX, y: event.clientY }
              event.currentTarget.setPointerCapture(event.pointerId)
            }} onPointerMove={event => {
              const drag = pointerDrag.current
              const rect = boardRef.current?.getBoundingClientRect()
              if (!drag || drag.id !== event.pointerId || !rect) return
              if (!dragPreview && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return
              setDragPreview({ from: drag.from, x: (event.clientX - rect.left - 5) / (rect.width - 10) * 100, y: (event.clientY - rect.top - 5) / (rect.height - 10) * 100 })
            }} onPointerUp={event => {
              const drag = pointerDrag.current
              if (!drag || drag.id !== event.pointerId) return
              pointerDrag.current = null
              setDragPreview(null)
              if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return
              suppressClick.current = true
              const rect = boardRef.current?.getBoundingClientRect()
              if (!rect || !rect.width || !rect.height) return
              const col = Math.floor((event.clientX - rect.left - 5) / (rect.width - 10) * 8)
              const row = Math.floor((event.clientY - rect.top - 5) / (rect.height - 10) * 8)
              if (row < 0 || row > 7 || col < 0 || col > 7) return
              choose(drag.from)
              choose({ row: rows[row], col: files[col] })
            }} onPointerCancel={event => {
              if (pointerDrag.current?.id !== event.pointerId) return
              pointerDrag.current = null
              setDragPreview(null)
            }} onClick={event => {
              if (suppressClick.current && event.detail > 0) { suppressClick.current = false; return }
              choose(position)
            }}>
              {preferences.coordinates && col === 0 && <span className="draught-rank" aria-hidden="true">{8 - rowIndex}</span>}
              {preferences.coordinates && row === 7 && <span className="draught-file" aria-hidden="true">{String.fromCharCode(97 + colIndex)}</span>}
              {preferences.hints && capture !== undefined && <span className={capture ? 'draught-capture-hint' : 'draught-move-hint'} aria-hidden="true"/>}
            </button>
          }))}
          <div key={boardVersion} className="draught-piece-layer" aria-hidden="true">
            {match.board.flatMap((line, rowIndex) => line.map((piece, colIndex) => piece && <div key={piece.id} className={`draught-board-piece${same(dragPreview?.from ?? null, { row: rowIndex, col: colIndex }) ? ' draught-piece-hidden' : ''}`} style={{ left: `${(files.indexOf(colIndex) + 0.5) * 12.5}%`, top: `${(rows.indexOf(rowIndex) + 0.5) * 12.5}%` }}>
              <span className={`draught-piece draught-${piece.side}${piece.king ? ' draught-king' : ''}`}>{piece.king && <Crown size={24} strokeWidth={1.8}/>}</span>
            </div>))}
            {dragPreview && match.board[dragPreview.from.row][dragPreview.from.col] && <div className="draught-drag-piece" style={{ left: `${dragPreview.x}%`, top: `${dragPreview.y}%` }}><span className={`draught-piece draught-${match.board[dragPreview.from.row][dragPreview.from.col]!.side}${match.board[dragPreview.from.row][dragPreview.from.col]!.king ? ' draught-king' : ''}`}/></div>}
          </div>
        </div>
        {player(oriented ? 'white' : 'black')}
        <div className="game-quick-actions checkers-actions">
          <button className="secondary-button" disabled={!undoAvailable} onClick={undo}><RotateCcw size={17}/> Deshacer</button>
          <button className="secondary-button" onClick={openSetup}><Swords size={17}/> Nueva partida</button>
          <button className="secondary-button resign-button" disabled={!!match.winner || computerTurn} onClick={openResign}><Flag size={17}/> Rendirse</button>
        </div>
        {match.winner && <div className="game-quick-actions checkers-rematch"><button className="primary-button" onClick={() => startGame(setup.opponent === 'computer' ? { ...setup, humanSide: other(setup.humanSide) } : setup)}><RefreshCw size={17}/> {setup.opponent === 'computer' ? 'Revancha · cambiar color' : 'Revancha'}</button><button className="secondary-button" onClick={openSetup}><Settings2 size={17}/> Cambiar opciones</button></div>}
        {message && <p className="board-notice" role="status">{message}</p>}
        <details className="game-options">
          <summary><Settings2 size={17} aria-hidden="true"/> Opciones <span className="options-chevron">⌄</span></summary>
          <div className="game-options-content">
            <div className="board-size-control"><label htmlFor="checkers-board-size">Tamaño del tablero</label><div><input id="checkers-board-size" type="range" min="280" max="800" step="40" value={boardSize} aria-valuetext={`${boardSize} píxeles como máximo`} onChange={event => { const size = Number(event.target.value); setBoardSize(size); writeStorage('rued-games.checkers-board-size.v1', String(size)) }}/><output htmlFor="checkers-board-size">{boardSize} px máx.</output></div></div>
            <div className="game-tools"><button className="secondary-button" disabled={preferences.autoFlip && setup.opponent === 'local'} title={preferences.autoFlip ? 'Desactiva el giro automático en Ajustes para girar manualmente.' : 'Cambiar orientación'} onClick={() => setFlipped(value => !value)}><RefreshCw size={17}/> Girar tablero</button><button className="secondary-button" onClick={openSetup}><Settings2 size={17}/> Cambiar nivel y reloj</button></div>
          </div>
        </details>
      </div>
      <aside className="game-panel checkers-panel">
        <div className="moves-heading"><h2>Movimientos</h2><span>{match.moves.length} jugadas</span></div>
        <div className="checkers-score"><p><span className="draught-piece draught-white" aria-hidden="true"/><strong>Blancas</strong><span>{counts.white} fichas</span></p><p><span className="draught-piece draught-black" aria-hidden="true"/><strong>Negras</strong><span>{counts.black} fichas</span></p></div>
        <div className="move-list" ref={movesList} aria-label="Historial de movimientos">
          {moveTurns.length === 0 ? <p className="moves-empty">Aún no hay movimientos.</p> : <table><thead><tr><th scope="col">N.º</th><th scope="col">Blancas</th><th scope="col">Negras</th></tr></thead><tbody>{moveTurns.map((turn, index) => <tr key={index}><th scope="row">{index + 1}.</th><td className={index === moveTurns.length - 1 && !!turn.white ? 'latest-move' : undefined}>{turn.white?.map(move => `${move.from} ${move.capture ? '×' : '–'} ${move.to}`).join(' ') || '—'}</td><td className={index === moveTurns.length - 1 && !!turn.black ? 'latest-move' : undefined}>{turn.black?.map(move => `${move.from} ${move.capture ? '×' : '–'} ${move.to}`).join(' ') || '—'}</td></tr>)}</tbody></table>}
        </div>
        <div className="checkers-rules"><h3>Reglas de damas 8×8</h3><ul><li>Si puedes capturar, la captura es obligatoria y debes completar la cadena.</li><li>Las fichas avanzan y capturan en diagonal; las coronadas se mueven una casilla hacia ambos lados.</li><li>Ganas al capturar todas las fichas rivales o dejarlas sin movimientos.</li></ul></div>
        <div className="game-tools checkers-export"><button className="secondary-button" disabled={!match.moves.length} onClick={exportMoves}><Download size={17}/> Exportar movimientos</button></div>
      </aside>
    </div>
    </>}
    {showSetup && <Modal title={draft.opponent === 'computer' ? 'Juega contra la máquina' : 'Partida frente a frente'} onClose={closeSetup}>
      <div className="computer-setup checkers-setup">
        {draft.opponent === 'computer' ? <>
          <p className="muted">Un rival para cada etapa de tu juego. Elige tu desafío.</p>
          <fieldset><legend>Dificultad</legend><div className="difficulty-grid">{([{ key: 'easy', description: 'Aprende con un rival que deja oportunidades.' }, { key: 'medium', description: 'Un reto equilibrado para seguir aprendiendo.' }, { key: 'hard', description: 'Un rival preciso que aprovecha tus descuidos.' }, { key: 'expert', description: 'El desafío más exigente de Rued Games.' }] as const).map(level => <label className={`difficulty-option ${draft.difficulty === level.key ? 'option-selected' : ''}`} key={level.key}><input type="radio" name="checkers-difficulty" checked={draft.difficulty === level.key} onChange={() => setDraft(current => ({ ...current, difficulty: level.key }))}/><span><strong>{difficultyLabels[level.key]}</strong><span>{level.description}</span></span></label>)}</div></fieldset>
          <fieldset><legend>Juegas con</legend><div className="color-options">{(['white', 'black'] as const).map(side => <label className={draft.humanSide === side ? 'option-selected' : ''} key={side}><input type="radio" name="checkers-side" checked={draft.humanSide === side} onChange={() => setDraft(current => ({ ...current, humanSide: side }))}/><span>{side === 'white' ? 'Blancas · Empiezas tú' : 'Negras · Empieza Rued Games'}</span></label>)}</div></fieldset>
          <p className="engine-credit">Rued Games usa un motor propio para Damas. Stockfish se reserva para Ajedrez.</p>
        </> : <p className="muted">Dos personas, un dispositivo. Las blancas empiezan.</p>}
        <TimeControlSelect value={draft.control} onChange={control => setDraft(current => ({ ...current, control }))}/>
        <div className="setup-actions"><button className="secondary-button" onClick={closeSetup}>{stage === 'game' ? 'Volver a la partida' : 'Volver'}</button><button className="primary-button" onClick={() => startGame(draft)}>{draft.opponent === 'computer' ? <Cpu size={18}/> : <Users size={18}/>} {draft.opponent === 'computer' ? 'Jugar contra la máquina' : 'Comenzar partida local'}</button></div>
      </div>
    </Modal>}
    {confirmResign && <Modal title="¿Quieres rendirte?" onClose={closeResign}><p className="muted mb-6">La partida contará como victoria para {match.turn === 'white' ? 'las negras' : 'las blancas'}.</p><div className="setup-actions"><button className="secondary-button" onClick={closeResign}>Seguir jugando</button><button className="primary-button" onClick={resign}>Confirmar rendición</button></div></Modal>}
    {stage === 'game' && gameResult && <GameResultCelebration key={`${match.moves.length}:${match.winner}`} result={gameResult} moves={match.moves.length} blocked={showSetup || confirmResign} onNewGame={openSetup} signature="THINK CLEARLY. PLAY YOUR WAY."/>}
  </section>
}
