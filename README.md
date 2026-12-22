# Tapp

A fast-paced, real-time battle between two players. Each player taps their side of the screen to push the color boundary in their favor — the first to cover the entire screen wins.

## How to play

1. Enter your name and a 4-digit room number, then hit **Join**.
2. Share the room number with your opponent so they can join the same room. **Share code** sends a link that fills it in for them.
3. Once both players are in, the game starts — tap as fast as you can to claim the screen.
4. The screen is divided by color. Every tap pushes the boundary toward your opponent. Cover the full screen to win.
5. After the match, either player can hit **Play again** — both players go back to the join screen and can rejoin the room for a rematch.

## How it works

Tapp is a frontend-only app (React + Vite). There is no game server: the two browsers talk to each other through [Supabase Realtime](https://supabase.com/docs/guides/realtime), and nothing about a game is stored in a database.

- **Rooms.** Joining a room subscribes the browser to a Realtime channel named `room-v2:<room number>`. Supabase **Presence** tracks who is in that channel. A room holds two players, and a name can only be used once per room — a third player or a duplicate name is rejected with an error under the Join button.
- **Starting.** When Presence shows two players in the room, the browsers measure the difference between their clocks, agree on one start time and count down to it. The game only starts if both confirm they are ready just before; if either one has left the page or lost connection, the countdown is cancelled for both. This lives in [`src/startSync.ts`](src/startSync.ts).
- **Playing.** Each browser keeps its own score. A tap moves your boundary locally and sends a `scoreUpdated` **Broadcast** message, which moves the boundary the other way on your opponent's screen. The first player to fill the screen sends `announceWinner`.
- **Rematch.** **Play again** sends `resetGame` and leaves the room, which frees the name and the slot.

All of this lives in [`src/realtime.ts`](src/realtime.ts); the components only call `joinRoom`, `send`, `on`/`off` and `leaveRoom`.

### Keep-alive

Supabase pauses free projects after 7 days without database activity, and Realtime traffic alone may not count. To prevent that, a [Vercel Cron Job](vercel.json) calls [`api/keepalive.ts`](api/keepalive.ts) every 5 days, which reads one row from a `keepalive` table.

## Running locally

1. Create a [Supabase](https://supabase.com) project. In its Realtime settings, make sure public channels are allowed.
2. Create `.env.local` in the repo root with your project URL and publishable (anon) key:
   ```
   VITE_SUPABASE_URL=https://<project-id>.supabase.co
   VITE_SUPABASE_ANON_KEY=<publishable key>
   ```
3. Install dependencies and start the dev server:
   ```
   yarn
   yarn dev
   ```
4. Open the app in two browser windows and join the same room.

Other scripts: `yarn test`, `yarn lint`, `yarn build`.

## Deploying to Vercel

1. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables. Both are public by design, so they are not secrets.
2. Add `CRON_SECRET` (a random string of at least 16 letters and numbers) as a secret environment variable. The keep-alive function rejects any request that doesn't carry it.
3. Run [`supabase/keepalive.sql`](supabase/keepalive.sql) once in the Supabase SQL editor to create the table the keep-alive reads.
4. Deploy. Environment variables are read at build time, so redeploy after changing them.

## License

Licensed under the [MIT license](https://opensource.org/licenses/MIT).
