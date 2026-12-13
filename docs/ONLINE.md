# Partidas online y clasificación

> **Estado: en pausa.** La demo no muestra el inicio de sesión, las salas ni la clasificación. Las partidas locales y contra la máquina siguen disponibles. Para reactivar este modo más adelante, define `VITE_ONLINE_ENABLED=true` en la compilación de Cloudflare Pages y completa la configuración de esta guía.

Cloudflare Pages sirve el frontend. Un proceso Node.js con Socket.IO controla las partidas y los relojes. Supabase autentica a los jugadores, guarda los resultados clasificatorios y actualiza el Elo.

## Preparar Supabase

1. Crea un proyecto de Supabase y aplica la [migración SQL de clasificación](../supabase/migrations/20261209000000_online_classification.sql) en su editor SQL.
2. Activa el registro de usuarios en **Authentication** y configura un método de inicio de sesión.
3. En **Authentication → URL Configuration**, configura la URL del sitio y autoriza las redirecciones de inicio de sesión. Para desarrollo puedes añadir `http://127.0.0.1:5173/**` y para la demo `https://rued-chess.pages.dev/**`. Al iniciar sesión, la app vuelve al vestíbulo o a la invitación.

### Métodos de inicio de sesión

- **GitHub.** Registra una OAuth App con la URL del juego como página principal y `https://<proyecto>.supabase.co/auth/v1/callback` como URL de retorno. Activa GitHub en **Authentication → Sign In / Providers** y configura el Client ID y el Client Secret allí. Define `VITE_ONLINE_SIGN_IN=github` en el frontend. [Guía de integración con GitHub](https://supabase.com/docs/guides/auth/social-sign-in/auth-github)
- **Correo.** Usa `VITE_ONLINE_SIGN_IN=email` o deja la variable sin configurar. Activa el proveedor Email y un [servidor SMTP](https://supabase.com/docs/guides/auth/auth-smtp) para enviar enlaces a jugadores fuera del equipo de Supabase.

## Probar en local

Copia [`.env.example`](../.env.example) como `.env` en la raíz. Usa la misma URL de proyecto de Supabase para `VITE_SUPABASE_URL` y `SUPABASE_URL`. Completa `VITE_SUPABASE_PUBLISHABLE_KEY` con la clave publicable y `SUPABASE_SECRET_KEY` con la clave secreta.

```sh
npm ci
npm run online
```

En otra terminal, inicia el frontend con `npm run dev`. Abre `http://127.0.0.1:5173`, entra en **Jugar → Online** y usa dos navegadores o perfiles separados con cuentas distintas. Puedes revisar el estado del servidor en <http://127.0.0.1:3001/health>.

## Habilitar la demo pública

| Entorno | Variables |
| --- | --- |
| Cloudflare Pages | `VITE_ONLINE_SERVER_URL` con la URL HTTPS del servidor, `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Vuelve a compilar el frontend al cambiarlas. |
| Servidor Node.js 22.12 o superior | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` y `ONLINE_ORIGINS`, por ejemplo `https://rued-chess.pages.dev`. El puerto se toma de `PORT` o vale 3001. |

Aloja el servidor como un proceso Node persistente que admita WebSockets y arráncalo con `npm run online`. Mantén una instancia en ejecución. Las colas, salas y partidas activas se mantienen en su memoria. Una caída de conexión del jugador permite retomar la partida con la misma cuenta y el reloj sigue corriendo. Un reinicio del proceso elimina las partidas en curso. Los resultados registrados y el Elo permanecen en Supabase. Mantén la clave secreta solo en el servidor.

## Reglas online

- **Jugar con un amigo.** Comparte el enlace o el código de seis caracteres. La invitación dura 15 minutos y la partida es amistosa.
- **Buscar rival.** La búsqueda empieza con una diferencia máxima de 100 Elo. Se amplía 100 puntos cada 15 segundos y, tras 90 segundos, admite cualquier diferencia. Se puede cancelar mientras espera.
- **Ritmo.** Cinco minutos por persona con tres segundos adicionales por jugada. El servidor valida turnos, movimientos y finales.
- **Clasificación.** El Elo inicial es 1200 con factor K de 32. La tabla muestra hasta 100 jugadores con partidas clasificatorias terminadas, ordenados por Elo.
