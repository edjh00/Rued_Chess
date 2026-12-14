import { Globe2 } from 'lucide-react'

export function OnlinePausedPage({ leaderboard = false }: { leaderboard?: boolean }) {
  return <section className="play-page online-page page-enter">
    <div className="page-heading">
      <div><p className="eyebrow">RUED GAMES</p><h1>{leaderboard ? 'Clasificación' : 'Partidas online'}<span>.</span></h1></div>
      <Globe2 size={38} strokeWidth={1}/>
    </div>
    <div className="online-card online-paused-card">
      <p className="eyebrow">EN PAUSA</p>
      <h2>El tablero sigue abierto.</h2>
      <p className="muted">El modo online y la clasificación están pausados temporalmente. Puedes seguir jugando partidas locales, enfrentarte a la máquina o aprender con la Guía de Ajedrez.</p>
    </div>
  </section>
}
