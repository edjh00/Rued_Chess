# Rued Games — Development

El estado describe entregables reales; no se asigna un porcentaje global a fases de tamaños diferentes.

## Phase 00 — Project Setup

- [x] React + TypeScript + Vite.
- [x] Tailwind CSS y tokens visuales.
- [x] Estructura inicial y dependencias bloqueadas.
- [x] Scripts de desarrollo, producción y pruebas.
- [x] README y exclusiones de archivos generados y secretos.
- [x] Repositorio Git local inicializado en la rama `main`.
- [x] Configurar el repositorio público de GitHub `edjh00/Rued_Chess` y la rama `main`.
- [ ] Definir la licencia del código propio.

## Phase 01 — Ajedrez

- [x] Tablero y piezas SVG propias.
- [x] Movimientos legales, capturas y turnos.
- [x] Jaque, jaque mate y tablas.
- [x] Enroque, captura al paso y selección de promoción.
- [x] Deshacer y exportar PGN.
- [x] Guardar y recuperar la partida actual en el navegador.
- [x] Pruebas del ciclo de juego, reglas especiales y recuperación de PGN.

## Phase 02 — User Interface

- [x] Inicio, selección de modo y partida local.
- [x] Identidad Obsidiana y Rubí, adaptada al catálogo Rued Games.
- [x] Historial de movimientos durante la partida.
- [x] Ajustes de ayudas, coordenadas y giro automático.
- [x] Controles de teclado, diálogos nativos y movimiento reducido.
- [x] Relojes de práctica con selección de tiempo, incremento, pausa y resultado por tiempo.
- [x] Animaciones de movimientos, enroque y deshacer.
- [x] Tamaño de tablero configurable y persistente.
- [x] Rendición con confirmación y resultado exportable.
- [x] Celebración de victoria y presentación de derrota o tablas.
- [x] Sonidos de movimientos, capturas, jaque y final con control de volumen.
- [x] Arrastrar y soltar piezas con ratón o entrada táctil.
- [x] Revancha rápida y archivo local de las últimas 50 partidas.
- [ ] Rutas de navegación y verificación amplia de accesibilidad.

## Phase 03 — Computer Engine

- [x] Integrar Stockfish mediante Web Worker.
- [x] Preparar la edición Lite, licencia y referencias a su código fuente.
- [x] Selección de color y niveles Fácil, Medio, Difícil y Experto.
- [x] Cancelación de búsquedas, recuperación de errores y guardado separado por modo.
- [x] Pruebas del motor real en las cuatro dificultades.
- [x] Fácil y Medio con selección ponderada de alternativas y pausas de respuesta.
- [x] Análisis básico de partidas guardadas, con progreso, cancelación y sugerencias por posición.

## Guía de Ajedrez — Aprendizaje

- [x] 13 lecciones interactivas, desde el tablero hasta promoción y enroque.
- [x] Progreso local y ejercicios repetibles.
- [x] Partida guiada contra Fácil sin reloj.
- [x] Pistas opcionales en tres pasos y explicaciones basadas en la posición.
- [x] Avisos antes de dejar piezas atacadas sin defensa directa.
- [x] Repetir hasta tres momentos de una partida analizada.
- [x] Práctica personal agrupada por temas frecuentes en los momentos analizados de hasta 20 partidas.
- [ ] Afinar la clasificación de errores y adaptar la dificultad de los ejercicios al progreso.
- [ ] Ampliar lecciones de táctica, finales y captura al paso.
- [ ] Validar la claridad de las lecciones con personas que empiezan desde cero.

## Phase 04 — Multiplayer

- [x] Servidor Node.js e integración de acceso por correo con Supabase.
- [x] Salas privadas y búsqueda clasificatoria mediante Socket.IO.
- [x] Validación de jugadas, reloj 5+3 y reconexión en el servidor.
- [x] Elo, registro de resultados y tabla pública.
- [ ] Conectar los servicios de producción y probar el acceso con dos cuentas (en pausa).
- [ ] Mostrar el historial online en el perfil del jugador.

## Phase 05 — Nuevos juegos

- [x] Crear un catálogo común de juegos.
- [x] Añadir Damas local y un motor propio con cuatro niveles.
- [x] Añadir una Guía de Damas con cinco ejercicios interactivos y progreso local.
- [x] Compartir reloj configurable, orientación, ayudas, sonido, deshacer, rendición y revancha.
- [ ] Añadir Sudoku con niveles y guardado de progreso.
- [ ] Añadir sopa de letras con selección táctil.

## Phase 06 — Production

- [ ] Ampliar pruebas de integración y de interfaz.
- [ ] Integración continua en GitHub.
- [ ] Revisión de rendimiento, seguridad y accesibilidad.
- [ ] Documentación final y publicación de la demo en Cloudflare Pages.
- [ ] Elegir hosting compatible para el servidor de partidas persistente.

## Decisiones de esta entrega

- El reloj es opcional en local y contra la máquina. Online usa 5+3 y una cuenta confirmada por correo.
- Chess.js concentra la validación. La UI no reimplementa reglas.
- PGN completo conserva tanto posiciones como historia al recargar; FEN por sí solo no preserva la triple repetición.
- El almacenamiento local conserva una sesión por modo, un historial de hasta 50 partidas y el progreso de aprendizaje. Reemplazar una partida la archiva primero y se cancela si falla el guardado.
- Los juegos futuros aparecen identificados, sin simular contenido o progreso inexistente.
- GitHub aloja el código público y Cloudflare Pages sirve la demo. La activación de los servicios online está pendiente.
