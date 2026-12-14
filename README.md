# Lanternwood online

Run locally: `npm install && npm start`, then open http://localhost:3000

## Put it online (Render)
1. Upload this folder to a new GitHub repository (the files at the top level, not inside a subfolder).
2. On https://render.com choose New > Web Service and pick the repository.
3. Build command `npm install`, start command `npm start`, then deploy.
4. Share the `https://….onrender.com` link. One player creates a room, the others join with the code.

Rooms live in memory: restarting or redeploying the server ends running games. Run one instance only.

To keep the page on Netlify instead: set the server address in `public/config.js`, upload `public/`,
and set `ALLOWED_ORIGINS=https://your-site.netlify.app` on the server.

`client/` holds the game source; `public/app.js` is the built version, so no build step is needed to deploy.

## Intro narration
The narrator recording is `public/audio/intro.mp3`. If you replace it, update `CUES` in `client/intro.js` and rebuild.
