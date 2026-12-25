# Rules

- Plain JavaScript, HTML and CSS. No packages, no build step, no other files from the internet.
- The page must work when `index.html` is opened from the disk.
- `node test.mjs` plays the game without a browser. It must pass. It reads the ball from the last
  `arc` and the paddle from the last `roundRect` of each frame, so draw the ball and the player's
  paddle after everything else that uses `arc` or `roundRect`.
- Sizes and speeds are in pixels of the canvas (900 x 560) and seconds, never per frame.
- Keep the look: dark, thin lines, cyan `#43f3ff`, little text.
- When keys or rules change, change `README.md` too.
