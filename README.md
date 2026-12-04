# 🎈 POP CULTURE: *Slash the Stress. Collect the Good Vibes.*

A Fruit-Ninja-inspired game for corporate teams. Emotion balloons fly up in an office, and you **swipe to blast the stress away** while popping "good vibe" balloons for power-ups.
You get 10 levels across one office week, and each level lasts 60 seconds. It's single-player, with a leaderboard.

> **Why "Pop Culture"?** You *pop* the balloons, and you improve your *workplace culture*. It also works as a name for a team event: "Join the Pop Culture challenge!"

---

## 🚀 Put it on GitHub (no coding needed)

1. Create a new **public** repository on GitHub (for example `pop-culture`).
2. Click **Add file → Upload files**, then drag **everything inside this folder** in (`index.html`, `css/`, `js/`, `backend/`, `README.md`, `.nojekyll`). Commit.
3. Go to **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, pick `main` / `(root)`, and click **Save**.
4. After about a minute your game is live at `https://<your-username>.github.io/pop-culture/`. Share the link or a QR code.

To test locally, just double-click `index.html`. There's no build step and nothing to install.

---

## 📊 Player dashboard: who played, with scores

Open **`/dashboard`** on your site (for example `https://popculture-five.vercel.app/dashboard`).
It shows the number of players, games played, players active today and this week, games per day, how far players got on each level, every player with their scores (searchable and sortable), team stats and recent games, plus **Copy as CSV**.
It's protected by a password you choose (`DASHBOARD_KEY` in the Apps Script) and refreshes every minute.
It needs the Google Sheet below. Every game is also logged in the sheet's **Plays** tab.

## 🏆 Live leaderboard + dashboard data (free, about 3 minutes)

Out of the box, scores are saved **on each device**. That works for a single event laptop or kiosk.
For a **company-wide live leaderboard** that every player can see:

1. Create a Google Sheet, then open **Extensions → Apps Script**.
2. Paste in the contents of `backend/leaderboard-apps-script.gs`, change **`DASHBOARD_KEY`** at the top to your own secret password, and click Save.
3. Click **Deploy → New deployment → Web app**. Set *Execute as*: **Me** and *Who has access*: **Anyone** (or anyone in your Google Workspace domain).
4. Copy the Web-App URL into `js/config.js`:
   ```js
   LEADERBOARD_URL: 'https://script.google.com/macros/s/XXXX/exec'
   ```
5. Commit the change. The leaderboard now shows **● LIVE**, and every score is also visible in your Google Sheet, which is handy for announcing winners.

You can also set `EVENT_NAME` in `config.js` (for example `"Wellness Week 2026"`) to show a badge on the home screen.

---

## ✨ What's new

- **🎶 Funky sound design:** every pop is a "pew" laser note on a musical scale, so combos climb into a melody. A synthesised funk groove plays during levels and speeds up in the last 10 seconds. There's a 🎵 music toggle and a 🔊 mute button, both remembered.
- **📣 Brag & challenge:** after each level, players get a shareable **score card image** and one-tap sharing to **LinkedIn, X, WhatsApp, Microsoft Teams and Facebook**, plus a "Challenge a colleague" message and a "Share my rank" button on the leaderboard.
- **🏅 Badges:** Perfect Shift, Combo King, Sharpshooter, Zen Master, Stress Buster and Good Vibes Only.
- **📊 Owner dashboard** at `/dashboard` (password-protected): who played, their scores, games per day, how far players got, teams and recent games.

## ▲ Deploy on Vercel

1. Go to **vercel.com → Add New → Project** and import `priyal-ai1/popculture`.
2. Leave every setting as it is (Framework preset: **Other**, no build command, output directory: root) and click **Deploy**.
3. Every merge to `main` then goes live automatically. Brag messages use your Vercel address automatically (or set `SHARE_URL` in `js/config.js`).

## 🎮 How it plays

| Balloon type | Examples | What happens |
|---|---|---|
| 💥 **Blast** (negative emotions) | Stress, Anxiety, Anger, Sadness, Frustration, Overwhelm, Self-Doubt, Procrastination | Points (+10 to +15). A new one appears in each of levels 2–5 |
| ✨ **Good vibes** (have a ★ badge and a glow) | Happy (+3 s), Achievement (2× points), Inspiration (slow-mo), Gratitude (+50), Calm (Zen blast pops every stress balloon on screen), Teamwork (frenzy) | Power-ups |
| ⚠️ **Hazards** (dark bombs with a lit fuse) | ⏰ Deadline (−5 s), 🔥 Burnout (−100 pts) | Also cancel active boosts and your combo |

- **Combo:** slash 3 or more stress balloons in one swipe for a bonus.
- **Goal:** each level has a target score. Reach it to unlock the next level. Score 1.5× the goal for ⭐⭐ or 2× for ⭐⭐⭐.
- **Leaderboard score** = the sum of your *best* score on each level, so replaying to improve always pays off.

**Levels:** Monday Morning → Inbox Overload → Daily Stand-up → Client Call → Lunch Rush → Performance Review → Deadline Day → Quarter-End Crunch → Product Launch → Friday 5 PM.

Tune anything (speeds, goals, balloon names and colours, tips) in `js/data.js`.

---

## 🔍 Flaws found in the original brief, and how they were fixed

| # | Flaw in the concept | Fix in this build |
|---|---|---|
| 1 | **Blasting "Happy", "Achievement" or "Inspiration" sends the wrong message** to employees: you'd be destroying the good emotions. | Positive balloons are **power-ups you collect**, not targets you destroy. Only negative emotions are "blasted", which frames popping them as *releasing pressure*. |
| 2 | **No way to lose, so there's no challenge.** Fruit Ninja has bombs; the brief had none. | Added **hazards** (Deadline, Burnout) and a **score goal for each level**. |
| 3 | **10 levels × 60 s = 10+ minutes in one go** is too long for a work break. | Progress **saves automatically** for each player. You can stop after any level and continue later from the Levels screen. |
| 4 | **"Live players can check their scores" needs a server**, and GitHub Pages can't run one. | A free **Google Sheets leaderboard** (the script is included), with an **offline queue** that re-sends scores if office Wi-Fi drops. Without it, the game falls back to a device leaderboard. |
| 5 | **Shared kiosk at an event:** one person's progress would overwrite the next person's. | Progress is stored **for each name + team**, so many people can play on one laptop. |
| 6 | **Colour-only balloons** are hard to tell apart for colour-blind players. | Every balloon has a **name label + emoji face**. Good vibes add a ★ badge and a glow; hazards are a different shape (bombs). |
| 7 | **Spam-swiping could beat every level** (found by playtesting with a bot). | Combo bonus capped, Happy's time bonus capped at +15 s, no frenzy chaining, and hazards now cancel boosts. Goals were re-tuned from full 60-second test runs. |
| 8 | **Unfair starts:** a bomb in the first second. | No hazards in the first 3 seconds, at most one per wave, and a 3-2-1 countdown that shows the level goal. |
| 9 | **Switching to Teams or Outlook mid-level** wastes the 60 seconds. | The game **auto-pauses** when the tab is hidden. Esc or P also pauses ("Coffee break ☕"). |
| 10 | **Mobile vs desktop:** corporate players use both. | Pointer events cover mouse, touch and pen. Tapping also pops (helpful for accessibility). The layout is responsive and supports notched phones. |
| 11 | **Sound in an open office** and browser autoplay blocking. | Sound starts only after the first tap, there's a mute button (remembered), and all effects are synthesised, so there are no audio files. |
| 12 | **Leaderboard name injection** (someone typing `<script>` as their name). | Names are cleaned on input and escaped on display, and the server re-validates. Scores above a sanity cap are rejected. |
| 13 | **Copyright risk:** copying Fruit Ninja's look or name. | The art is 100% original and code-drawn (office scene, balloons). The game borrows only the *mechanic* (swipe-to-slice), which isn't copyrightable. |
| 14 | **Wellbeing framing:** a "stress" game could feel preachy or clinical. | Light, playful copy, plus a short wellbeing micro-tip on each results screen (stretch, hydrate, box breathing). It makes no therapeutic claims. |
| 15 | **Performance on old office laptops.** | Balloons are pre-rendered as sprites, particles are capped, the screen resolution is capped at 2×, and "reduced motion" settings are respected (no screen shake). |

---

## 📁 Files

```
index.html                      – all screens (home, levels, how-to, leaderboard, results, pause)
css/style.css                   – UI styling
js/config.js                    – ✏️ your settings (event name, level time, leaderboard URL)
js/data.js                      – ✏️ balloons, levels, goals, wellbeing tips
js/game.js                      – game engine (canvas, physics, slicing, effects)
js/main.js                      – screens, HUD and results wiring
js/storage.js                   – saved progress for each player + live leaderboard client
js/audio.js                     – synthesised sound effects + funk music loop
js/social.js                    – score cards, share links, challenges
js/dashboard.js                 – owner dashboard logic
dashboard.html                  – the /dashboard page (password-protected)
vercel.json                     – Vercel static-site settings
backend/leaderboard-apps-script.gs – optional Google Sheets leaderboard
.nojekyll                       – tells GitHub Pages to serve files as-is
```

**Known limitation:** the score check runs in the browser, so a determined techie could fake a score. The server caps keep this sane for a fun internal event. A prize-money contest would need server-side validation.
