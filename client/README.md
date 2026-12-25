# TradeLog client

The React app of TradeLog. How to start the whole project, the settings and the known gaps are in the
[main README](../README.md).

| Command | What it does |
|---|---|
| `npm run dev` | development server on <http://localhost:2112> |
| `npm run build` | production build in `dist` |
| `npm run preview` | serves the build from `dist`, by default on port 4173. Add that address to `CLIENT_ORIGIN` of the API. |
| `npm run lint` | ESLint |

- `src/config.js` holds the address of the API (`VITE_API_URL`, default `http://localhost:3030`).
- `src/api` has the requests, `src/hooks` the data hooks, `src/components` the pages and parts.
