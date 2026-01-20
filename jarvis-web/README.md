# Jarvis Mesh Studio

Jarvis Mesh Studio is a React + Three.js web app with a lightweight Node/Express
planner that turns prompts into a mesh plan and a live 3D preview.

## Getting Started

1. Install dependencies:
   - `npm install`

2. Create a local environment file for the planner:
   - `server/.env`
   - Add `OPENAI_API_KEY=your_openai_key`

3. Run the app (Vite + API together):
   - `npm run dev`

## Scripts

- `npm run dev` - Runs Vite + the planner API together.
- `npm run dev:web` - Runs only the Vite frontend.
- `npm run dev:server` - Runs only the planner API.
- `npm run build` - Builds the frontend for production.
- `npm run preview` - Previews the production build.

## Notes

- The frontend proxies `/api` to `http://localhost:8787`.
- If `OPENAI_API_KEY` is missing, the API returns a default plan.
