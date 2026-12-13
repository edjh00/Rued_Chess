import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Crown, Handshake, Shield, Swords } from 'lucide-react'
import { Modal } from '../../components/Modal'
import type { GameResult } from './result'

export function GameResultCelebration({ result, moves, onNewGame, blocked = false, signature = 'EVERY MOVE DEFINES YOUR REIGN.' }: { result: GameResult; moves: number; onNewGame: () => void; blocked?: boolean; signature?: string }) {
  const [visible, setVisible] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => {
    // Let the final piece finish its 420 ms journey before presenting the result.
    timer.current = window.setTimeout(() => setVisible(true), 550)
    return () => window.clearTimeout(timer.current)
  }, [])
  useEffect(() => {
    if (blocked) { window.clearTimeout(timer.current); setVisible(false) }
  }, [blocked])
  if (!visible || blocked) return null
  const victory = result.outcome === 'victory'
  const Icon = victory ? Crown : result.outcome === 'draw' ? Handshake : Shield
  return <Modal title="Partida finalizada" onClose={() => setVisible(false)} className={`result-modal result-${result.outcome}`}>
    {victory && <div className="victory-particles" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <span key={i} style={{ '--x': `${(i * 37 + 7) % 100}%`, '--delay': `${(i % 7) * .11}s`, '--drift': `${((i * 29) % 140) - 70}px`, '--spin': `${i % 2 ? 320 : -260}deg` } as CSSProperties}/>)}</div>}
    <div className="result-content">
      <div className="result-emblem" aria-hidden="true"><span className="result-halo"/><span className="result-orbit"/><Icon size={64} strokeWidth={1.25}/></div>
      <p className="result-eyebrow">{victory ? 'LA CORONA ES TUYA' : result.outcome === 'draw' ? 'HONOR A AMBOS RIVALES' : 'EL CAMINO CONTINÚA'}</p>
      <h3>{result.title}</h3>
      <p className="result-message">{result.message}</p>
      <div className="result-score" aria-label={`Resultado: ${result.score}`}><span>BLANCAS</span><strong>{result.score}</strong><span>NEGRAS</span></div>
      <p className="result-reason">{result.reason}<span>{moves} movimientos</span></p>
      <div className="result-actions"><button className="primary-button" onClick={() => { setVisible(false); onNewGame() }}><Swords size={18}/> Otra partida</button><button className="secondary-button" onClick={() => setVisible(false)}>Ver tablero</button></div>
      <p className="result-signature">{signature}</p>
    </div>
  </Modal>
}
