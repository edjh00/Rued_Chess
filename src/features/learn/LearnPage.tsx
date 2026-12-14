import { useMemo, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { BookOpen, Crown, Check, ArrowRight } from 'lucide-react'
import { Board } from '../chess/Board'
import { CheckersGuide } from '../checkers/CheckersGuide'
import { lessons } from './lessons'
import { GuidedChallenges } from './GuidedChallenges'
import { readStorage, writeStorage } from '../../lib/storage'
import { personalTraining } from './training'
import type { SavedGame } from '../chess/archive'

export function LearnPage({ onGuided, onHistory, onPractice }: { onGuided: () => void; onHistory: () => void; onPractice: (game: SavedGame, ply: number) => void }) {
  const [training] = useState(personalTraining)
  const [guide, setGuide] = useState<'chess' | 'checkers'>('chess')
  const [mode, setMode] = useState<'lessons' | 'challenges'>('lessons')
  const [index, setIndex] = useState(0)
  const [completed, setCompleted] = useState<string[]>(() => { try { const value = JSON.parse(readStorage('royal-chess.lessons.v1') ?? '[]'); return Array.isArray(value) ? [...new Set<string>(value.filter(id => lessons.some(lesson => lesson.id === id)))] : [] } catch { return [] } })
  const [selected, setSelected] = useState<Square | null>(null)
  const [solved, setSolved] = useState(false)
  const [message, setMessage] = useState('')
  const lesson = lessons[index]
  const game = useMemo(() => { const position = new Chess(lesson.fen); if (solved) position.move({ from: lesson.answer.slice(0, 2), to: lesson.answer.slice(2, 4), promotion: lesson.answer[4] }); return position }, [lesson, solved])
  function choose(next: number) { setIndex(next); setSelected(null); setSolved(false); setMessage('') }
  function attempt(from: Square, to: Square) {
    if (solved) return
    const candidate = game.moves({ square: from, verbose: true }).find(move => move.to === to && (!move.promotion || move.promotion === 'q'))
    if (!candidate) { setMessage('Esa jugada no es legal. Selecciona la pieza y mira los puntos del tablero.'); return }
    if (from + to + (candidate.promotion ?? '') !== lesson.answer) { setMessage('Ese movimiento es legal. Para este ejercicio, intenta el destino indicado en la consigna.'); return }
    const next = [...new Set([...completed, lesson.id])]
    setCompleted(next); setSolved(true); setSelected(null)
    setMessage(writeStorage('royal-chess.lessons.v1', JSON.stringify(next)) ? lesson.success : `${lesson.success} Tu navegador no pudo guardar el progreso.`)
  }
  return <section className="learn-page page-enter"><div className="page-heading"><div><p className="eyebrow">APRENDE A TU RITMO</p><h1>{guide === 'chess' ? 'Guía de Ajedrez' : 'Aprender'}<span>.</span></h1></div>{guide === 'chess' ? <Crown size={36}/> : <BookOpen size={36}/>}</div><p className="page-intro">{guide === 'chess' ? 'Desde tu primera pieza hasta tu primera partida. Aquí puedes probar, equivocarte y volver a intentarlo.' : 'Elige una guía y aprende las reglas con ejercicios interactivos.'}</p>
    <div className="lesson-tabs learn-guide-tabs" role="group" aria-label="Guías para aprender">
      <button className={guide === 'chess' ? 'secondary-button lesson-active' : 'secondary-button'} aria-pressed={guide === 'chess'} onClick={() => setGuide('chess')}><Crown size={16}/> Guía de Ajedrez</button>
      <button className={guide === 'checkers' ? 'secondary-button lesson-active' : 'secondary-button'} aria-pressed={guide === 'checkers'} onClick={() => setGuide('checkers')}><BookOpen size={16}/> Guía de Damas</button>
    </div>
    {guide === 'checkers' ? <CheckersGuide onBack={() => setGuide('chess')} returnLabel="Volver a las guías"/> : <>
    <div className="lesson-tabs" role="group" aria-label="Modos de la Guía de Ajedrez">
      <button className={mode === 'lessons' ? 'secondary-button lesson-active' : 'secondary-button'} aria-pressed={mode === 'lessons'} onClick={() => setMode('lessons')}>Lecciones</button>
      <button className={mode === 'challenges' ? 'secondary-button lesson-active' : 'secondary-button'} aria-pressed={mode === 'challenges'} onClick={() => setMode('challenges')}>Retos guiados</button>
    </div>
    {mode === 'challenges' ? <GuidedChallenges/> : <>
    <div className="learning-progress"><span>{completed.length} de {lessons.length} lecciones completadas</span><progress max={lessons.length} value={completed.length}/></div>
    <div className="lesson-tabs" aria-label="Lecciones">{lessons.map((item, i) => <button className={`secondary-button ${i === index ? 'lesson-active' : ''}`} aria-current={i === index ? 'step' : undefined} key={item.id} onClick={() => choose(i)}>{completed.includes(item.id) && <Check size={14}/>} {i + 1}. {item.title}</button>)}</div>
    <div className="learning-layout"><div className="lesson-board"><Board game={game} selected={selected} disabled={solved} onMove={attempt} onSquare={square => { if (selected && square !== selected && game.get(square)?.color !== game.turn()) { attempt(selected, square); return } setSelected(game.get(square)?.color === game.turn() ? square : null) }}/></div><article className="lesson-copy"><p className="eyebrow">LECCIÓN {index + 1}</p><h2>{lesson.title}</h2><p>{lesson.text}</p><div className="lesson-task"><strong>Tu turno</strong><p>{lesson.task}</p></div><p className={solved ? 'lesson-success' : 'muted'} role="status">{message || 'Selecciona la pieza y su destino, o arrástrala. Las blancas juegan en estos ejercicios.'}</p><div className="review-actions"><button className="secondary-button" onClick={() => choose(index)}>Repetir ejercicio</button>{solved && index < lessons.length - 1 && <button className="primary-button" onClick={() => choose(index + 1)}>Siguiente <ArrowRight size={16}/></button>}</div></article></div>
    <div className="learning-next"><div><h2>Tu primera partida, acompañado.</h2><p>Juega con blancas contra el nivel Fácil, sin reloj. Pide pistas cuando las necesites y desactívalas cuando te sientas preparado. Tu partida anterior se conservará en el historial.</p></div><button className="primary-button" onClick={onGuided}>Iniciar partida guiada</button></div>
    <div className="learning-next"><div><h2>Aprende de tus propias partidas.</h2><p>Abre una partida guardada, analiza sus momentos clave y vuelve a intentar una jugada antes de revelar la sugerencia.</p></div><button className="secondary-button" onClick={onHistory}>Ir a mis partidas</button></div>
    {training.length > 0 && <section className="personal-training"><p className="eyebrow">TU PRÓXIMO PASO</p><h2>Práctica para ti.</h2><p className="muted">Estos temas aparecen en los momentos guardados de tus análisis. Empieza por el más frecuente; son pistas para practicar, no una calificación.</p><div className="training-grid">{training.map(group => <article className="lesson-copy" key={group.theme}><h3>{group.title}</h3><p>{group.advice}</p><small>{group.exercises.length} {group.exercises.length === 1 ? 'posición' : 'posiciones'} · {new Set(group.exercises.map(item => item.game.id)).size} {new Set(group.exercises.map(item => item.game.id)).size === 1 ? 'partida analizada' : 'partidas analizadas'}</small>{group.exercises.slice(0, 2).map(item => <button className="practice-card" key={`${item.game.id}:${item.ply}`} onClick={() => onPractice(item.game, item.ply)}><strong>Practicar jugada {Math.floor(item.ply / 2) + 1}</strong><span>{item.game.mode === 'computer' ? 'Contra la máquina' : 'Partida local'} · {new Date(item.game.date).toLocaleDateString('es')}</span></button>)}</article>)}</div></section>}
    </>}
    </>}
  </section>
}
