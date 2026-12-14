import { useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Check, Crown, Eye, EyeOff, RotateCcw } from 'lucide-react'
import { readStorage, writeStorage } from '../../lib/storage'
import { applyCheckersMove, legalCheckersMoves, positionName, type CheckersBoard, type CheckersPiece, type CheckersPosition, type CheckersSide } from './engine'

type GuideMove = { from: string; to: string }
type GuideLesson = {
  title: string
  description: string
  task: string
  pieces: Array<[string, CheckersSide, boolean?]>
  moves: GuideMove[]
  success: string
}

const lessons: GuideLesson[] = [
  {
    title: 'Avanza en diagonal',
    description: 'Las fichas normales avanzan una casilla en diagonal por las casillas oscuras. Las blancas avanzan hacia el lado negro del tablero.',
    task: 'Mueve la ficha blanca de a3 a b4.',
    pieces: [['a3', 'white'], ['h6', 'black']],
    moves: [{ from: 'a3', to: 'b4' }],
    success: '¡Bien! Las fichas normales avanzan en diagonal hacia adelante.',
  },
  {
    title: 'Captura saltando',
    description: 'Para capturar, salta por encima de una ficha rival y aterriza en la casilla vacía justo detrás. Una ficha normal también puede capturar hacia atrás.',
    task: 'Captura hacia atrás con el salto de a5 a c3.',
    pieces: [['a5', 'white'], ['b4', 'black']],
    moves: [{ from: 'a5', to: 'c3' }],
    success: '¡Captura completada! La ficha rival sale del tablero.',
  },
  {
    title: 'La captura es obligatoria',
    description: 'Si alguna de tus fichas puede capturar, debes elegir una captura. En esta posición tienes otra ficha que podría avanzar, pero la regla te obliga a saltar.',
    task: 'Selecciona la ficha de a3 y captura de a3 a c5.',
    pieces: [['a3', 'white'], ['e3', 'white'], ['b4', 'black']],
    moves: [{ from: 'a3', to: 'c5' }],
    success: 'Exacto. Si hay una captura disponible, no puedes hacer un movimiento sencillo.',
  },
  {
    title: 'Completa la cadena',
    description: 'Si después de capturar la misma ficha puede volver a saltar, la cadena continúa en el mismo turno. Debes completar todas las capturas posibles.',
    task: 'Salta de a3 a c5 y continúa de c5 a e7.',
    pieces: [['a3', 'white'], ['b4', 'black'], ['d6', 'black']],
    moves: [{ from: 'a3', to: 'c5' }, { from: 'c5', to: 'e7' }],
    success: '¡Cadena completa! Todas las capturas posibles se hacen en el mismo turno.',
  },
  {
    title: 'Corona una ficha',
    description: 'Cuando una ficha llega al borde opuesto, se convierte en dama. La dama puede avanzar y capturar en diagonal hacia ambos lados.',
    task: 'Lleva la ficha blanca de a7 a b8 para coronarla.',
    pieces: [['a7', 'white']],
    moves: [{ from: 'a7', to: 'b8' }],
    success: '¡Coronada! Ganas si capturas todas las fichas rivales o las dejas sin movimientos legales.',
  },
]

function at(square: string): CheckersPosition {
  return { row: 8 - Number(square[1]), col: square.charCodeAt(0) - 97 }
}

function same(a: CheckersPosition | null, b: CheckersPosition) {
  return !!a && a.row === b.row && a.col === b.col
}

function lessonBoard(index: number): CheckersBoard {
  const board: CheckersBoard = Array.from({ length: 8 }, () => Array.from({ length: 8 }, (): CheckersPiece | null => null))
  lessons[index].pieces.forEach(([square, side, king], pieceIndex) => {
    const { row, col } = at(square)
    board[row][col] = { id: `guide-${index}-${pieceIndex}`, side, king: !!king }
  })
  return board
}

export function CheckersGuide({ onBack, returnLabel = 'Volver a Damas' }: { onBack: () => void; returnLabel?: string }) {
  const [index, setIndex] = useState(0)
  const [board, setBoard] = useState(() => lessonBoard(0))
  const [selected, setSelected] = useState<CheckersPosition | null>(null)
  const [forcedFrom, setForcedFrom] = useState<CheckersPosition | null>(null)
  const [step, setStep] = useState(0)
  const [solved, setSolved] = useState(false)
  const [completed, setCompleted] = useState<number[]>(() => {
    try {
      const saved = JSON.parse(readStorage('rued-games.checkers-guide.v1') ?? '[]')
      return Array.isArray(saved) ? [...new Set<number>(saved.filter((value): value is number => Number.isInteger(value) && value >= 0 && value < lessons.length))] : []
    } catch {
      return []
    }
  })
  const [showHints, setShowHints] = useState(true)
  const [message, setMessage] = useState('Selecciona la ficha blanca para ver sus destinos legales.')
  const lesson = lessons[index]
  const legalMoves = legalCheckersMoves(board, 'white', forcedFrom)
  const selectedMoves = legalMoves.filter(move => same(selected, move.from))
  const destinations = new Map(selectedMoves.map(move => [`${move.to.row},${move.to.col}`, !!move.capture]))

  function chooseLesson(next: number) {
    setIndex(next)
    setBoard(lessonBoard(next))
    setSelected(null)
    setForcedFrom(null)
    setStep(0)
    setSolved(false)
    setMessage('Selecciona la ficha blanca para ver sus destinos legales.')
  }

  function resetLesson() {
    setBoard(lessonBoard(index))
    setSelected(null)
    setForcedFrom(null)
    setStep(0)
    setSolved(false)
    setMessage('Selecciona la ficha blanca para ver sus destinos legales.')
  }

  function chooseSquare(position: CheckersPosition) {
    if (solved) return
    const destination = legalMoves.find(move => same(selected, move.from) && same(move.to, position))
    if (destination) {
      const expected = lesson.moves[step]
      if (positionName(destination.from) !== expected.from || positionName(destination.to) !== expected.to) {
        setMessage(`Para este ejercicio, intenta ${expected.from} → ${expected.to}.`)
        return
      }
      const applied = applyCheckersMove(board, destination)
      setBoard(applied.board)
      if (lesson.moves.length > 1 && step === 0) {
        setStep(1)
        setForcedFrom(destination.to)
        setSelected(destination.to)
        setMessage('¡Bien! La misma ficha puede seguir capturando. Completa la cadena.')
        return
      }
      setSelected(null)
      setForcedFrom(null)
      setSolved(true)
      const next = completed.includes(index) ? completed : [...completed, index]
      setCompleted(next)
      setMessage(writeStorage('rued-games.checkers-guide.v1', JSON.stringify(next)) ? lesson.success : `${lesson.success} No se pudo guardar el progreso en este navegador.`)
      return
    }

    const piece = board[position.row][position.col]
    if (piece?.side === 'white') {
      const canMove = legalMoves.some(move => same(move.from, position))
      if (!canMove && legalMoves.some(move => move.capture)) {
        setMessage('La captura es obligatoria. Elige la ficha blanca que puede saltar una rival.')
        return
      }
      if (!canMove && forcedFrom) {
        setMessage('Continúa la cadena con la misma ficha que acaba de capturar.')
        return
      }
      setSelected(canMove ? position : null)
      setMessage(canMove ? 'Ahora pulsa el destino que indica la lección.' : 'Esa ficha no tiene un movimiento disponible en esta posición.')
      return
    }

    if (selected) setMessage('Elige uno de los destinos resaltados.')
  }

  return <section className="checkers-guide">
    <div className="page-heading"><div><p className="eyebrow">APRENDE A TU RITMO</p><h1>Guía de Damas<span>.</span></h1></div><BookOpen size={36} strokeWidth={1}/></div>
    <p className="page-intro">Aprende las reglas con cinco ejercicios cortos. Las fichas y los destinos resaltados siguen las reglas de Damas de Rued Games.</p>
    <div className="checkers-guide-progress"><span>{completed.length} de {lessons.length} lecciones completadas</span><progress max={lessons.length} value={completed.length}/></div>
    <nav className="checkers-guide-steps" aria-label="Lecciones de la Guía de Damas">{lessons.map((item, lessonIndex) => <button className={`secondary-button ${lessonIndex === index ? 'lesson-active' : ''}`} aria-current={lessonIndex === index ? 'step' : undefined} key={item.title} onClick={() => chooseLesson(lessonIndex)}>{completed.includes(lessonIndex) && <Check size={14}/>} {lessonIndex + 1}. {item.title}</button>)}</nav>
    <div className="learning-layout checkers-guide-layout">
      <div className="lesson-board"><div className="draught-board checkers-guide-board" role="group" aria-label="Tablero del ejercicio de damas">
        {board.flatMap((row, rowIndex) => row.map((piece, colIndex) => {
          const position = { row: rowIndex, col: colIndex }
          const playable = (rowIndex + colIndex) % 2 === 1
          const capture = destinations.get(`${rowIndex},${colIndex}`)
          const square = positionName(position)
          return <button key={square} type="button" className={`draught-square ${playable ? 'dark-square' : 'light-square'}${same(selected, position) ? ' selected-square' : ''}`} aria-label={`${square}, ${piece ? `${piece.king ? 'dama' : 'ficha'} ${piece.side === 'white' ? 'blanca' : 'negra'}` : 'casilla vacía'}${capture !== undefined ? capture ? ', captura disponible' : ', destino legal' : ''}`} aria-pressed={same(selected, position)} disabled={!playable || solved} onClick={() => chooseSquare(position)}>
            {colIndex === 0 && <span className="draught-rank" aria-hidden="true">{8 - rowIndex}</span>}
            {rowIndex === 7 && <span className="draught-file" aria-hidden="true">{String.fromCharCode(97 + colIndex)}</span>}
            {showHints && capture !== undefined && <span className={capture ? 'draught-capture-hint' : 'draught-move-hint'} aria-hidden="true"/>}
            {piece && <span className={`draught-piece draught-${piece.side}${piece.king ? ' draught-king' : ''}`} aria-hidden="true">{piece.king && <Crown size={23} strokeWidth={1.8}/>}</span>}
          </button>
        }))}
      </div></div>
      <article className="lesson-copy checkers-guide-copy">
        <p className="eyebrow">LECCIÓN {index + 1} DE {lessons.length}</p>
        <h2>{lesson.title}</h2>
        <p>{lesson.description}</p>
        <div className="lesson-task"><strong>Tu turno</strong><p>{lesson.task}</p></div>
        <p className={solved ? 'lesson-success' : 'muted'} role="status" aria-live="polite">{message}</p>
        <div className="review-actions">
          <button className="secondary-button" onClick={() => setShowHints(value => !value)}>{showHints ? <EyeOff size={16}/> : <Eye size={16}/>} {showHints ? 'Ocultar destinos' : 'Mostrar destinos'}</button>
          <button className="secondary-button" onClick={resetLesson}><RotateCcw size={16}/> Repetir</button>
        </div>
        {solved && index < lessons.length - 1 && <button className="primary-button" onClick={() => chooseLesson(index + 1)}>Siguiente lección <ArrowRight size={16}/></button>}
        {solved && index === lessons.length - 1 && <button className="primary-button" onClick={onBack}><ArrowLeft size={16}/> {returnLabel}</button>}
      </article>
    </div>
    <div className="learning-next checkers-guide-finish"><div><p className="eyebrow">REGLAS EN POCAS PALABRAS</p><h2>Captura, encadena y corona.</h2><p>Gana quien captura todas las fichas rivales o las deja sin movimientos legales. Puedes volver a practicar cualquiera de las lecciones.</p></div><button className="secondary-button" onClick={onBack}>{returnLabel}</button></div>
  </section>
}
