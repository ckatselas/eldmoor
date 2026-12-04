# Eldmoor Quest: The Three Relics

An original 1980s-style EGA graphic adventure for iPhone and desktop, built with React and Vite.

- 160x168 "fat pixel" 16-colour EGA graphics, with the hero walking in front of and behind objects
- Text parser (LOOK, GET, TALK, GIVE, USE, CLIMB, BLOW and more) plus tap-friendly verb buttons
- Single-voice square-wave "PC speaker" music and sound effects
- 14 rooms, 3 relics, 3 bonus coins, many ways to die. Score out of 100. Save and restore use localStorage.

## Run
    npm install
    npm run dev

## Deploy to GitHub Pages
    npm run build
Pushing to `main` builds and deploys automatically via `.github/workflows/deploy.yml` (Settings → Pages → Source: GitHub Actions).
