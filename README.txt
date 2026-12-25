S.C.R.W.D on Cloudflare: the game and its online server on one site
=====================================================================

One-time setup (about 10 minutes)
1. Install Node.js (the "LTS" version) from https://nodejs.org
2. Unzip this folder somewhere easy, like your Desktop.
3. Open a terminal IN this folder:
     Windows: open the folder, click the address bar, type  cmd  and press Enter.
     Mac: right-click the folder > New Terminal at Folder.
4. Type these two commands:
     npx wrangler login          (a browser opens: log in to Cloudflare and click Allow)
     npx wrangler deploy         (uploads everything; takes a minute or two)
   If it asks "Ok to proceed? (y)", type y and press Enter.
   If it warns that a Worker named "scrwd" already exists, say yes: that replaces your
   old upload, so the game stays at  https://scrwd.lygplaysbattlefront.workers.dev

Updating the game later
- Replace the files in the  public  folder with the new ones, then run  npx wrangler deploy  again.

What's inside
- public/        the game (same files as the Netlify zip)
- src/worker.js  the online server: Play online > Host a game now talks to this same site
- wrangler.jsonc the settings Cloudflare reads

Automatic updates (GitHub)
- This repository is connected to the Cloudflare Worker "scrwd". Every push to main runs
  "npx wrangler deploy" on Cloudflare, so updates go live without the laptop.
- Connected to Cloudflare Workers Builds (test push 2026-12-25T09:24:34Z).
