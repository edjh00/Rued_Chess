import { lazy, Suspense, useEffect, useState } from 'react'
import { Chess } from 'chess.js'
import { BookOpen, ChevronRight, CircleHelp, Crown, Cpu, Globe2, History, Home, Layers3, Play, Settings2, Shield, Sparkles, Swords, Users } from 'lucide-react'
import { Board } from '../features/chess/Board'
import { GamePage, type Preferences } from '../features/chess/GamePage'
import { useChessGame } from '../features/chess/useChessGame'
import { Modal } from '../components/Modal'
import { readStorage, writeStorage } from '../lib/storage'
import { ComputerSetup } from '../features/computer/ComputerSetup'
import { TimeControlSelect } from '../features/chess/TimeControlSelect'
import type { TimeControl } from '../features/chess/clock'
import type { SavedGame } from '../features/chess/archive'
import { HistoryPage } from '../features/analysis/HistoryPage'
import { LearnPage } from '../features/learn/LearnPage'
import { CheckersPage } from '../features/checkers/CheckersPage'
import { SudokuPage } from '../features/sudoku/SudokuPage'
import { playSound, unlockAudio } from '../lib/sound'

import { roomCode } from '../features/online/protocol'

const OnlinePage = lazy(() => import('../features/online/OnlinePage').then(module => ({ default: module.OnlinePage })))
const LeaderboardPage = lazy(() => import('../features/online/LeaderboardPage').then(module => ({ default: module.LeaderboardPage })))
const OnlinePausedPage = lazy(() => import('../features/online/OnlinePausedPage').then(module => ({ default: module.OnlinePausedPage })))
const onlineEnabled = import.meta.env.VITE_ONLINE_ENABLED === 'true'

type Page = 'home' | 'games' | 'play' | 'game' | 'computer' | 'checkers' | 'sudoku' | 'settings' | 'learn' | 'history' | 'analysis' | 'online' | 'leaderboard'
const pages: Page[] = ['home', 'games', 'play', 'game', 'computer', 'checkers', 'sudoku', 'settings', 'learn', 'history', 'analysis', 'online', 'leaderboard']
const preview = new Chess()
for (const move of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']) preview.move(move)
const preferenceKey = 'royal-chess.preferences.v1'
const palette = [
  ['Obsidiana', '--color-obsidian'],
  ['Morado', '--color-royal'],
  ['Rubí', '--color-ruby'],
  ['Lavanda', '--color-board-light'],
  ['Marfil', '--color-ivory'],
] as const

function loadPreferences(): Preferences {
  try {
    const value = JSON.parse(readStorage(preferenceKey) ?? '{}')
    return { hints: typeof value.hints === 'boolean' ? value.hints : true, coordinates: typeof value.coordinates === 'boolean' ? value.coordinates : true, autoFlip: value.autoFlip === true, sound: value.sound !== false, volume: typeof value.volume === 'number' && Number.isFinite(value.volume) ? Math.max(0, Math.min(1, value.volume)) : .5 }
  } catch { return { hints: true, coordinates: true, autoFlip: false, sound: true, volume: .5 } }
}

const phases = [
  ['00', 'Project Setup', 'React, TypeScript, Vite, Tailwind y estructura del proyecto.', 'Base local lista'],
  ['01', 'Chess Core', 'Reglas, partidas locales, Stockfish y aprendizaje.', 'Primera versión lista'],
  ['02', 'Rued Games', 'Catálogo común para juegos de estrategia y lógica.', 'En desarrollo'],
  ['03', 'Damas', 'Rival de máquina, cuatro niveles, relojes y controles de partida.', 'Primera versión lista'],
  ['04', 'Multiplayer', 'Salas online, Elo y clasificación.', 'En pausa'],
  ['05', 'More Games', 'Sudoku, sopa de letras y nuevos retos.', 'Sudoku disponible'],
  ['06', 'Production', 'Pruebas, documentación y publicación.', 'Próximamente'],
]

export default function App() {
  const [page, setPage] = useState<Page>(() => {
    const savedPage = window.history.state?.ruedGamesPage
    if (pages.includes(savedPage)) return savedPage
    const params = new URLSearchParams(window.location.search)
    return params.get('online') === '1' || roomCode(params.get('sala')) ? 'online' : 'home'
  })
  const [modal, setModal] = useState<'roadmap' | 'help' | 'computer' | 'local' | null>(null)
  const [preferences, setPreferences] = useState(loadPreferences)
  const [localControl, setLocalControl] = useState<TimeControl>('none')
  const [review, setReview] = useState<(SavedGame & { practicePly?: number }) | null>(null)
  const [settingsNotice, setSettingsNotice] = useState('')
  const session = useChessGame()
  const computerSession = useChessGame('computer')
  const hasComputerGame = (computerSession.game.history().length > 0 || computerSession.isFinished)
  const hasGame = (session.game.history().length > 0 || session.isFinished)
  const navigation = [{ id: 'home' as const, label: 'Inicio', icon: Home }, { id: 'games' as const, label: 'Juegos', icon: Layers3 }, { id: 'learn' as const, label: 'Aprender', icon: Crown }, { id: 'history' as const, label: 'Historial', icon: History }, { id: 'analysis' as const, label: 'Análisis', icon: BookOpen }]

  useEffect(() => {
    window.history.replaceState({ ...window.history.state, ruedGamesPage: page }, '', window.location.href)
    function restorePage(event: PopStateEvent) {
      const savedPage = event.state?.ruedGamesPage
      const params = new URLSearchParams(window.location.search)
      const next = pages.includes(savedPage) ? savedPage : params.get('online') === '1' || roomCode(params.get('sala')) ? 'online' : 'home'
      setPage(next)
      window.scrollTo({ top: 0 })
      window.setTimeout(() => document.getElementById('main')?.focus(), 0)
    }
    window.addEventListener('popstate', restorePage)
    return () => window.removeEventListener('popstate', restorePage)
  }, [])

  function navigate(next: Page) {
    if (next === page) return
    const url = new URL(window.location.href)
    if (next === 'online' && !url.searchParams.has('sala')) url.searchParams.set('online', '1')
    if (next !== 'online') {
      url.searchParams.delete('sala')
      url.searchParams.delete('online')
    }
    window.history.pushState({ ...window.history.state, ruedGamesPage: next }, '', url)
    setPage(next)
    window.scrollTo({ top: 0 })
    window.setTimeout(() => document.getElementById('main')?.focus(), 0)
  }
  function toggle(key: Exclude<keyof Preferences, 'volume'>) {
    const next = { ...preferences, [key]: !preferences[key] }
    setPreferences(next)
    setSettingsNotice(writeStorage(preferenceKey, JSON.stringify(next)) ? 'Preferencias guardadas.' : 'Preferencias aplicadas. El navegador no permite guardarlas para la próxima visita.')
  }

  function modeCards() {
    return <div className="mode-grid">
      <button className="mode-card available-mode" onClick={() => setModal('local')}><div className="mode-card-top"><div className="mode-icon"><Users size={25}/></div><span className="available-tag">DISPONIBLE</span></div><h3>Frente a frente</h3><p>Un tablero. Dos mentes.<br/>El desafío de siempre, a tu lado.</p><div className="mode-card-bottom"><span>Jugar en local</span><Swords size={18}/></div></button>
      <button className="mode-card available-mode" onClick={() => setModal('computer')}><div className="mode-card-top"><div className="mode-icon"><Cpu size={25}/></div><span className="available-tag">DISPONIBLE</span></div><h3>Contra la máquina</h3><p>Pon a prueba tu estrategia.<br/>Cuatro niveles. Un nuevo desafío.</p><div className="mode-card-bottom"><span>Elegir dificultad</span><Shield size={17}/></div></button>
      <button className="mode-card" onClick={() => navigate('online')}><div className="mode-card-top"><div className="mode-icon"><Globe2 size={25}/></div><span className="available-tag">EN PAUSA</span></div><h3>Online</h3><p>Las salas y la clasificación volverán en una próxima actualización.</p><div className="mode-card-bottom"><span>Ver detalles</span><Globe2 size={17}/></div></button>
    </div>
  }

  function gameCards() {
    return <div className="mode-grid game-catalog">
      <button className="mode-card available-mode" onClick={() => navigate('play')}><div className="mode-card-top"><div className="mode-icon"><Crown size={25}/></div><span className="available-tag">DISPONIBLE</span></div><h3>Ajedrez</h3><p>Juega frente a frente, contra Stockfish o aprende con la Guía de Ajedrez.</p><div className="mode-card-bottom"><span>Explorar ajedrez</span><Swords size={18}/></div></button>
      <button className="mode-card available-mode" onClick={() => navigate('checkers')}><div className="mode-card-top"><div className="mode-icon"><Shield size={25}/></div><span className="available-tag">DISPONIBLE</span></div><h3>Damas</h3><p>Aprende las reglas con la Guía de Damas o juega frente a frente y contra la máquina.</p><div className="mode-card-bottom"><span>Jugar damas</span><Swords size={18}/></div></button>
      <button className="mode-card available-mode" onClick={() => navigate('sudoku')}><div className="mode-card-top"><div className="mode-icon"><Sparkles size={25}/></div><span className="available-tag">DISPONIBLE</span></div><h3>Sudoku</h3><p>Retos de lógica con cuatro niveles, notas, pistas y reloj opcional.</p><div className="mode-card-bottom"><span>Jugar Sudoku</span><Sparkles size={17}/></div></button>
      <button className="mode-card upcoming-mode" disabled><div className="mode-card-top"><div className="mode-icon"><BookOpen size={25}/></div><span className="coming-tag">PRÓXIMAMENTE</span></div><h3>Sopa de letras</h3><p>Encuentra palabras y entrena la concentración.</p><div className="mode-card-bottom"><span>En preparación</span><BookOpen size={17}/></div></button>
    </div>
  }

  return <div className="app-shell">
    <a className="skip-link" href="#main">Saltar al contenido</a>
    <aside className="sidebar">
      <button className="brand" onClick={() => navigate('home')} aria-label="Rued Games, inicio"><div className="brand-mark"><Crown size={30} strokeWidth={1.4}/></div><span>RUED<span>GAMES</span></span></button>
      <p className="nav-label">TU ESPACIO</p>
      <nav aria-label="Navegación principal" className="main-nav">
        {navigation.map(({ id, label, icon: Icon }) => {
          const active = page === id || (id === 'games' && ['play', 'game', 'computer', 'checkers', 'sudoku', 'online'].includes(page))
          return <button key={id} aria-label={label} className={'nav-item nav-' + id + (active ? ' nav-active' : '')} aria-current={active ? 'page' : undefined} onClick={() => navigate(id)}><Icon size={19}/><span>{label}</span></button>
        })}
      </nav>
      <div className="sidebar-bottom"><div className="sidebar-manifesto"><Crown size={23} strokeWidth={1.2}/><p>No solo juegues.<br/><em>Deja tu huella.</em></p><span>ESTRATEGIA · LÓGICA · JUEGO</span></div><button aria-label="Ajustes" className={`nav-item ${page === 'settings' ? 'nav-active' : ''}`} onClick={() => navigate('settings')} aria-current={page === 'settings' ? 'page' : undefined}><Settings2 size={19}/><span>Ajustes</span></button><button aria-label="Cómo jugar" className="nav-item" onClick={() => setModal('help')}><CircleHelp size={19}/><span>Cómo jugar</span></button><div className="sidebar-signature"><span className="signature-dot"/> MUCHOS JUEGOS. TU PRÓXIMO MOVIMIENTO.<span>v0.2</span></div></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="breadcrumb"><span>Rued Games</span><ChevronRight size={14}/><span>{({ home: 'Inicio', games: 'Juegos', play: 'Ajedrez', game: 'Partida de ajedrez', computer: 'Contra Stockfish', checkers: 'Damas', sudoku: 'Sudoku', settings: 'Ajustes', learn: 'Guía de Ajedrez', history: 'Historial', analysis: 'Análisis', online: 'Online', leaderboard: 'Clasificación' })[page]}</span></div><div className="topbar-right">{page !== 'online' && page !== 'leaderboard' && <span className="local-session"><span/> Sesión local</span>}<div className="guest-avatar" title="Jugador invitado">RG</div></div></header>
      <main id="main" tabIndex={-1}>
        {page === 'home' && <div className="home-page page-enter">
          <section className="hero">
            <div className="hero-copy"><div className="hero-eyebrow"><span/> UN ESPACIO PARA PENSAR Y JUGAR</div><h1>Un juego.<br/>Un nuevo <em>desafío.</em></h1><p>Estrategia, lógica y momentos para concentrarte. Elige tu juego y haz cada partida a tu manera.</p><div className="hero-actions"><button className="primary-button" onClick={() => navigate('games')}><Swords size={19}/>Explorar juegos</button><button className="text-button" onClick={() => navigate('learn')}>Aprender ajedrez</button></div><div className="hero-values"><span>STRATEGY</span><span>LOGIC</span><span>PLAY</span></div></div>
            <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><span className="art-plus plus-one">+</span><span className="art-plus plus-two">+</span><div className="hero-board-frame"><Board game={preview} coordinates={false}/></div><div className="art-caption"><span>64 CASILLAS.</span> INFINITAS POSIBILIDADES.</div></div>
          </section>
          <section className="mode-section"><div className="section-heading"><div><p className="eyebrow">TU PRÓXIMA PARTIDA EMPIEZA AQUÍ</p><h2>Explora los juegos</h2></div><span className="section-aside">Un espacio. Distintas formas de jugar.</span></div>{gameCards()}</section>
          <section className="journey-banner"><div className="journey-icon"><Layers3 size={25}/></div><div><h3>Rued Games está creciendo.</h3><p>Más juegos de estrategia y lógica están en camino.</p></div><button className="text-button" onClick={() => setModal('roadmap')}>Ver el camino <span className="roadmap-count">7 fases</span></button></section>
          <footer className="page-footer"><span>RUED GAMES</span><span>Un espacio para jugar y pensar.</span><span>EST. 2026</span></footer>
        </div>}
        {page === 'games' && <section className="play-page page-enter"><div className="page-heading"><div><p className="eyebrow">RUED GAMES</p><h1>Elige tu juego<span>.</span></h1></div><Layers3 size={38} strokeWidth={1}/></div><p className="page-intro">Juegos para compartir, competir y entrenar la mente a tu ritmo.</p>{gameCards()}</section>}
        {page === 'play' && <section className="play-page page-enter"><div className="page-heading"><div><p className="eyebrow">RUED GAMES · AJEDREZ</p><h1>Elige cómo jugar<span>.</span></h1></div><Swords size={38} strokeWidth={1}/></div><p className="page-intro">Juega frente a frente, reta a Stockfish o aprende desde cero.</p>{hasGame && <div className="resume-banner"><div><strong>{session.isFinished ? 'Tu última partida está aquí.' : 'Tienes una partida en curso.'}</strong><p>{session.game.history().length} movimientos guardados en este navegador.</p></div><button className="primary-button" onClick={() => navigate('game')}>{session.isFinished ? 'Ver partida' : 'Continuar'}</button></div>}{modeCards()}<div className="play-note"><Shield size={22}/><div><h3>Lo esencial, desde el primer movimiento.</h3><p>Las partidas locales y contra la máquina ofrecen reloj opcional y ayudas para aprender a tu ritmo.</p></div></div></section>}
        {(page === 'online' || page === 'leaderboard') && <Suspense fallback={<p className="notice" role="status">Cargando…</p>}>
          {!onlineEnabled ? <OnlinePausedPage leaderboard={page === 'leaderboard'}/> : page === 'online' ? <OnlinePage preferences={preferences} onLeaderboard={() => navigate('leaderboard')}/> : <LeaderboardPage onPlay={() => navigate('online')}/>}
        </Suspense>}
        {page === 'game' && <GamePage key={session.id} session={session} preferences={preferences} onReview={saved => { setReview(saved); navigate('analysis') }}/>}
        {page === 'computer' && <GamePage key={computerSession.id} session={computerSession} preferences={preferences} onReview={saved => { setReview(saved); navigate('analysis') }}/>}
        {page === 'checkers' && <CheckersPage preferences={preferences} onOnline={() => navigate('online')}/>}
        {page === 'sudoku' && <SudokuPage preferences={preferences}/>}
        {page === 'learn' && <><LearnPage onPractice={(saved, ply) => { setReview({ ...saved, practicePly: ply }); navigate('analysis') }} onHistory={() => navigate('history')} onGuided={() => { if (computerSession.reset({ difficulty: 'easy', humanColor: 'w' }, 'none', true)) { writeStorage('royal-chess.coach.v1', 'true'); navigate('computer') } }}/>{computerSession.warning && <p className="notice" role="alert">{computerSession.warning}</p>}</>}
        {(page === 'history' || page === 'analysis') && <HistoryPage key={page} initial={page === 'analysis' ? review : null} initialPly={page === 'analysis' ? review?.practicePly : undefined} analysis={page === 'analysis'}/>}
        {page === 'settings' && <section className="settings-page page-enter"><div className="page-heading"><div><p className="eyebrow">HAZLO TUYO</p><h1>Tu forma de jugar<span>.</span></h1></div><Settings2 size={34} strokeWidth={1}/></div><p className="page-intro">Pequeños detalles para encontrar tu ritmo. Se guardan en este navegador.</p><div className="settings-panel">{([{ key: 'hints', title: 'Movimientos posibles', description: 'Muestra los destinos legales al seleccionar una pieza.' }, { key: 'coordinates', title: 'Coordenadas del tablero', description: 'Mantén visibles las letras y los números de las casillas.' }, { key: 'sound', title: 'Sonidos de la partida', description: 'Tonos suaves para movimientos, capturas, jaques y finales.' }, { key: 'autoFlip', title: 'Giro automático', description: 'En partidas locales, orienta el tablero hacia quien tiene el turno.' }] as const).map(item => <div className="setting-row" key={item.key}><div><h3 id={`${item.key}-label`}>{item.title}</h3><p id={`${item.key}-description`}>{item.description}</p></div><button className={`toggle ${preferences[item.key] ? 'toggle-on' : ''}`} role="switch" aria-checked={preferences[item.key]} aria-labelledby={`${item.key}-label`} aria-describedby={`${item.key}-description`} onClick={() => toggle(item.key)}><span/></button></div>)}</div><div className="volume-setting"><label className="control-label">Volumen<input type="range" min="0" max="100" value={Math.round(preferences.volume * 100)} onChange={event => { const next = { ...preferences, volume: Number(event.target.value) / 100 }; setPreferences(next); setSettingsNotice(writeStorage(preferenceKey, JSON.stringify(next)) ? 'Volumen guardado.' : 'Volumen aplicado; no pudo guardarse.') }}/></label><output>{Math.round(preferences.volume * 100)}%</output><button className="secondary-button" onClick={() => { unlockAudio(); window.setTimeout(() => playSound('move', preferences.volume), 100) }}>Probar sonido</button></div><p className="settings-notice" role="status">{settingsNotice}</p><div className="palette-panel"><Sparkles size={22}/><div><h3>Obsidiana y Rubí</h3><p>Piezas con relieve sobre casillas lavanda.</p></div><div className="palette-swatches" role="img" aria-label={palette.map(([name]) => name).join(', ')}>{palette.map(([name, token]) => <span key={token} style={{ backgroundColor: 'var(' + token + ')' }} title={name}/>)}</div></div></section>}
      </main>
    </div>
    {modal === 'local' && <Modal title="Partida frente a frente" onClose={() => setModal(null)}><p className="muted">Dos personas, un dispositivo. Si comienzas otra partida, la actual se conserva en el historial.</p><TimeControlSelect value={localControl} onChange={setLocalControl}/><div className="setup-actions">{hasGame && <button className="secondary-button" onClick={() => { setModal(null); navigate('game') }}>Continuar partida</button>}<button className="primary-button" onClick={() => { if (session.reset(session.options, localControl)) { setModal(null); navigate('game') } }}>Comenzar partida local</button></div>{session.warning && <p role="alert">{session.warning}</p>}</Modal>}
    {modal === 'computer' && <Modal title="Juega contra la máquina" onClose={() => setModal(null)}><ComputerSetup initial={computerSession.options} initialControl={computerSession.clock.control} hasGame={hasComputerGame} onContinue={() => { setModal(null); navigate('computer') }} onStart={(options, control) => { if (!computerSession.reset(options, control)) return; setModal(null); navigate('computer') }}/>{computerSession.warning && <p className="notice" role="alert">{computerSession.warning}</p>}</Modal>}
    {modal === 'roadmap' && <Modal title="El camino de Rued Games" onClose={() => setModal(null)}><p className="muted mb-6">Paso a paso. Cada fase construye sobre la anterior.</p><div className="roadmap-list">{phases.map(([number, title, description, status]) => <div className="roadmap-row" key={number}><span>{number}</span><div><h3>{title}</h3><p>{description}</p><small>{status}</small></div></div>)}</div></Modal>}
    {modal === 'help' && <Modal title="Tu primer movimiento" onClose={() => setModal(null)}><div className="help-content"><p>Juega con otra persona en el mismo dispositivo o elige Contra la máquina para enfrentarte a Stockfish. Las blancas empiezan.</p><ul><li>Selecciona una pieza de tu color y después su destino. Los puntos indican movimientos legales.</li><li>Para enrocar, mueve el rey dos casillas. Si un peón llega al final, podrás elegir su promoción.</li><li>Usa <strong>Deshacer</strong> para explorar otra línea o <strong>Girar</strong> para cambiar de perspectiva.</li><li>La partida se guarda en este navegador. Puedes descargarla con <strong>Exportar PGN</strong>.</li></ul><p>Con teclado: Tab para entrar al tablero, flechas para moverte y Enter o Espacio para seleccionar.</p><button className="primary-button" onClick={() => { setModal(null); navigate('game') }}><Play size={17}/> Ir al tablero</button></div></Modal>}
  </div>
}
