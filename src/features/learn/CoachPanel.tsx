import { useEffect, useState } from 'react'
import type { Chess, Square } from 'chess.js'
import { Crown } from 'lucide-react'
import { searchPosition, type EngineMove } from '../computer/stockfish'
import { explainMove, positionAdvice } from './advice'
import { pieceNames } from '../chess/game'

export function CoachPanel({ game, enabled, canHelp, onToggle, onHighlight }: { game: Chess; enabled: boolean; canHelp: boolean; onToggle: () => void; onHighlight: (squares: Square[]) => void }) {
  const [level, setLevel] = useState(0)
  const [request, setRequest] = useState(0)
  const [move, setMove] = useState<EngineMove | null>(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    if (!request || !canHelp) return
    setLoading(true); setMessage('')
    const cancel = searchPosition({ game, difficulty: 'expert', analysis: true, onThinking: () => {}, onMove: result => { setMove(result); setLoading(false) }, onError: () => { setMessage('No pudimos calcular la pista. Puedes reintentar.'); setLoading(false) } })
    return cancel
  }, [request, game, canHelp])

  useEffect(() => {
    onHighlight(canHelp && move && level >= 2 ? level === 3 ? [move.from, move.to] : [move.from] : [])
  }, [move, level, canHelp, onHighlight])

  function nextHint() {
    if (message) { setRequest(value => value + 1); return }
    const next = level + 1
    setLevel(next)
    if (next === 2) setRequest(value => value + 1)
  }

  function clearHint() {
    setLevel(0)
    setRequest(0)
    setMove(null)
    setMessage('')
    setLoading(false)
  }

  const showCoach = canHelp && (enabled || level > 0)
  const hintLabel = ['Pedir pista', 'Qué pieza revisar', 'Mostrar jugada', 'Ocultar pista'][level]
  return <>
    <button className="secondary-button quick-hint" disabled={!canHelp || loading} onClick={level === 3 ? clearHint : nextHint}>
      <Crown size={17} aria-hidden="true"/>{loading && canHelp ? 'Buscando pista…' : message && canHelp ? 'Reintentar pista' : canHelp ? hintLabel : 'Pedir pista'}
    </button>
    {showCoach && <section className="coach-panel" aria-label="Guía de Ajedrez">
      <div className="coach-heading">
        <h3><Crown size={20} aria-hidden="true"/> Guía de Ajedrez</h3>
        <button className="text-button" aria-pressed={enabled} onClick={() => { if (enabled) clearHint(); onToggle() }}>Avisos de riesgo</button>
      </div>
      <p aria-live="polite">{level === 0 && 'Pide una pista cuando necesites ayuda con una jugada.'}
        {level === 1 && positionAdvice(game)}
        {level === 2 && move && `Fíjate en la pieza de ${move.from} (${pieceNames[game.get(move.from)!.type]}). ¿A qué casilla podría ir?`}
        {level === 3 && move && `Prueba ${move.from} → ${move.to}${move.promotion ? `, con promoción a ${pieceNames[move.promotion]}` : ''}. ${explainMove(game, move)}`}
      </p>
      {message && <p role="alert">{message}</p>}
    </section>}
  </>
}
