# Neon Pong

Neon Pong is a one-player paddle-and-ball game that runs in a browser. Keep the ball in play by moving the paddle beneath it. Each paddle return adds one point and increases the ball's speed. A miss costs one of three lives; the run ends when all lives are gone.

## Play

Open `index.html` in a modern browser, or serve this folder with a static file server:

```powershell
python -m http.server 4173
```

Then visit <http://127.0.0.1:4173>.

| Input | Action |
| --- | --- |
| Left and Right Arrow | Move the paddle |
| Space | Pause or resume an active run |
| Enter | Start a run or restart after game over |
| Start Run / Try Again buttons | Start or restart a run |

The **MUSIC** and **SOUND** buttons independently toggle the synthesized background music and sound effects. Both are on when the page loads.

## Score and saved data

The current score counts successful paddle returns. The best score is stored in the browser's `localStorage` when a run ends, and is shown again on later visits in the same browser storage context. A run that is closed before game over does not save its current score.

Every five returns advances a level, cycles the ball, trail, paddle and sparks through four colours, and shows a fading level notice.

## Project files and requirements

- `index.html` contains the game canvas, score display, overlays, and controls.
- `game.js` implements the game loop, paddle and ball physics, scoring, effects, and Web Audio synthesis.
- `styles.css` contains the layout and visual styling.

There is no build step, package installation, backend, AI service, or API key. The game uses browser JavaScript, the Canvas 2D API, Web Audio, and local storage. The page requests its DM Mono and Inter fonts from Google Fonts; if those fonts are unavailable, system fonts are used instead.

## The demo project of Builder

Every change after the first commit comes from a card on the project board. [Builder](https://github.com/Sartoriano/Builder) takes a card, lets an AI model write the code, runs the test, takes pictures and lets a second AI model review the result. Look at the closed issues and pull requests to see how that went.

- `node test.mjs` plays the game without a browser.
- `node pictures.mjs` takes pictures of the page with Chrome.

This project does not take issues or pull requests from others. Copy it and do what you like: [MIT](LICENSE).
