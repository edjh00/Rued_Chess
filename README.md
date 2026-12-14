# ♞ Rued Games — Juegos para pensar y jugar

**Think clearly. Play your way.**

STRATEGY · LOGIC · PLAY

**[Jugar la demo de Rued Games](https://rued-games.pages.dev/)**

**Índice**

- [¿De qué trata el proyecto?](#de-qué-trata-el-proyecto)
- [Capturas de pantalla](#capturas-de-pantalla)
  - [Inicio](#inicio)
  - [Partida local](#partida-local)
  - [Contra la máquina](#contra-la-máquina)
  - [Consejero Real](#consejero-real)
- [Modos y funcionalidades](#modos-y-funcionalidades)
- [Stack tecnológico](#stack-tecnológico)
- [Desarrollo local](#desarrollo-local)
- [Despliegue en Cloudflare Pages](#despliegue-en-cloudflare-pages)
- [Partidas online y clasificación](#partidas-online-y-clasificación)
- [Configuración de anuncios](#configuración-de-anuncios)
- [Estado del proyecto](#estado-del-proyecto)
- [Autor](#autor)

## ¿De qué trata el proyecto?

Rued Games es un espacio de juegos para el navegador. Reúne experiencias de estrategia y lógica con una identidad visual común en español y la paleta **Obsidiana y Rubí**. Ajedrez conserva el tablero lavanda y sus piezas con relieve 2.5D; Damas se puede jugar frente a frente o contra un motor propio con cuatro niveles. Sudoku y sopa de letras llegarán en siguientes etapas.

En **Juegos**, elige Ajedrez o Damas. En Ajedrez puedes jugar una partida local, retar a Stockfish o aprender con el **Consejero Real**.

## Capturas de pantalla

Capturas de la versión publicada de Rued Games.

### Inicio

![Portada de Rued Games con el lema «Un juego. Un nuevo desafío.» y accesos a Ajedrez, Damas y Sudoku.](docs/images/rued-chess-inicio.jpg)

### Partida local

![Partida local nueva con el tablero en su posición inicial y el panel de movimientos vacío.](docs/images/rued-chess-pantalla-partida.jpg)

### Contra la máquina

![Selector para jugar contra Stockfish con dificultad Media, blancas seleccionadas y sin reloj.](docs/images/rued-chess-niveles-stockfish.jpg)

### Consejero Real

![Lección del caballo del Consejero Real, con el caballo de d4 seleccionado y sus destinos legales resaltados, incluido f5.](docs/images/rued-chess-consejero-real.jpg)

## Modos y funcionalidades

| Función | Qué puedes hacer |
| --- | --- |
| Ajedrez | Jugar entre dos personas en el mismo dispositivo o ante Stockfish 19 Lite en Fácil, Medio, Difícil o Experto. Fácil y Medio dejan más oportunidades; Difícil y Experto usan perfiles de búsqueda más fuertes. Incluye el Consejero Real, historial y análisis. |
| Damas | Juega frente a frente o reta a un motor propio en Fácil, Medio, Difícil o Experto. Incluye reloj opcional, color configurable, capturas encadenadas, coronación, deshacer, rendición, revancha, tablero ajustable e historial exportable. |
| Sudoku | Resuelve tableros con cuatro dificultades y modo práctica. Incluye notas, pistas, revisión de errores, deshacer, reloj opcional y tamaño ajustable. |
| Sopa de letras | Próximamente: búsqueda de palabras con selección táctil. |
| Online | En pausa temporalmente. Las partidas locales y contra la máquina siguen disponibles. |
| Consejero Real | Completar 13 lecciones de ajedrez, jugar una partida guiada sin reloj y pedir pistas en tres pasos. El consejero también puede advertirte si dejas expuesta una pieza. |
| Historial y análisis | Revisar hasta 50 partidas, recorrer jugada a jugada, exportar en formato PGN y pedir a Stockfish una evaluación de las posiciones. |
| Práctica personalizada | Volver a jugar posiciones de tus partidas analizadas y practicar temas como protección de piezas, capturas, jaques y mejora de posición. |
| Controles de partida | Deshacer, girar y cambiar el tamaño del tablero, rendirse con confirmación o pedir revancha. Los finales tienen mensajes propios y la victoria se celebra con una corona animada. |
| Reloj y ajustes | Jugar sin reloj o con 3, 5 o 10 minutos, con incremento opcional. Puedes ajustar coordenadas, ayudas visuales y volumen. |

El juego admite enroque, captura al paso y promoción. Detecta el jaque mate y aplica automáticamente las tablas que identifica Chess.js.

### Controles del tablero

- **Ratón o pantalla táctil.** Selecciona la pieza y su casilla de destino, o arrástrala. Si las ayudas están activadas, el tablero indica las jugadas legales.
- **Teclado.** Usa Tab para acceder al tablero, las flechas para recorrer las casillas y Enter o Espacio para seleccionar.
- **Movimiento reducido.** Las animaciones respetan la preferencia del sistema.

Las partidas locales y contra la máquina, los ajustes y el progreso de las lecciones se guardan en el navegador. Exporta el PGN para conservar una partida o abrirla en un visor compatible.

## Stack tecnológico

| Tecnología | Uso |
| --- | --- |
| React y TypeScript | Interfaz, estado de la aplicación y lógica tipada. |
| Vite y Tailwind CSS | Servidor de desarrollo, compilación y estilos. |
| Chess.js | Validación de jugadas, reglas y gestión del PGN. |
| Stockfish.js 19 Lite | Rival y análisis. El motor usa WebAssembly en un Web Worker del navegador. |
| Node.js y Socket.IO | Salas, emparejamiento y partidas en tiempo real. |
| Supabase | Perfiles, resultados y Elo del modo online, actualmente en pausa. |
| Lucide React | Iconos de la interfaz. |
| Vitest | Pruebas automatizadas de reglas, sesiones, tablero y motor. |
| GitHub | Control de versiones y revisión de cambios. |
| Cloudflare Pages | Hosting y despliegue automático de la demo. |
| Cloudflare Web Analytics | Métricas de visitas y rendimiento. |

Consulta [los créditos, la licencia y el código fuente de Stockfish](docs/STOCKFISH.md). Las versiones exactas de las dependencias están en [`package-lock.json`](package-lock.json).

## Desarrollo local

Necesitas **Node.js 22.12 o superior**, npm y un navegador moderno con WebAssembly.

```sh
git clone https://github.com/edjh00/Rued_Chess.git
cd Rued_Chess
npm ci
npm run dev
```

Abre la dirección que muestra Vite, normalmente <http://127.0.0.1:5173/>.

| Comando | Uso |
| --- | --- |
| `npm test` | Ejecutar las pruebas. |
| `npm run typecheck` | Verificar los tipos de TypeScript. |
| `npm run build` | Generar la compilación de producción en `dist/`. |
| `npm run preview` | Probar localmente la compilación generada. |

Los scripts `predev` y `prebuild` preparan Stockfish Lite desde la dependencia instalada. El motor se copia a `public/engine/` junto con su licencia y se incluye en la compilación.

## Despliegue en Cloudflare Pages

La demo está publicada en **Cloudflare Pages**. Cada actualización de la rama `main` en GitHub inicia un despliegue automático. [Integración de Pages con Git](https://developers.cloudflare.com/pages/get-started/git-integration/)

Para desplegar una copia, importa el repositorio en Cloudflare Pages y configura `npm run build` como comando de compilación y `dist` como directorio de salida. Usa Node.js 22.12 o superior. [Configuración de compilación](https://developers.cloudflare.com/pages/configuration/build-configuration/)

Cloudflare Web Analytics está activo para medir visitas y rendimiento de la demo. [Documentación de Web Analytics](https://developers.cloudflare.com/web-analytics/about/)

## Partidas online y clasificación

El modo online y la clasificación están pausados temporalmente. La interfaz no solicita iniciar sesión mientras el modo está desactivado. Para conocer la configuración técnica cuando se retome, consulta la [guía del multijugador](docs/ONLINE.md).

## Configuración de anuncios

Rued Games se puede jugar sin anuncios ni cuenta. Las partidas locales, Stockfish y las lecciones están disponibles en el navegador.

## Estado del proyecto

La demo incluye juego local, partidas contra la máquina, lecciones y análisis. El multijugador y la clasificación están en pausa por ahora. El [plan de desarrollo](docs/ROADMAP.md) recoge las siguientes fases.

## Autor

Desarrollado por [edjh00](https://github.com/edjh00). Puedes reportar errores o proponer mejoras en [GitHub Issues](https://github.com/edjh00/Rued_Chess/issues).

La licencia del código propio está por definirse. El motor Stockfish se distribuye bajo GPLv3. [Créditos y licencia del motor](docs/STOCKFISH.md)
