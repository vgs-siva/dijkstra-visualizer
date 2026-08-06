# Implementation of Single-Source Shortest Path (Dijkstra's Algorithm)

A dynamic, interactive web app built on a proper two-tier JavaScript stack —
**not** Flask, **not** Streamlit:

- **Backend**: Node.js + Express (REST API, ES modules, plain modern JS)
- **Frontend**: React + Vite (component-based SPA, JSX, hooks, `fetch`)

The two talk over HTTP; in development, Vite proxies `/api/*` requests to
the Express server so the browser only ever sees one origin.

## Features

1. **Graph Editor & Run** — click empty canvas space to add a node, click
   two nodes in sequence to connect them (you'll be prompted for a
   non-negative weight — Dijkstra requires that), drag nodes to reposition,
   right-click a node/edge to delete it, and toggle **Directed** for a
   directed graph. "Random Graph" generates a guaranteed-connected graph of
   any size. Pick a source node and run — the app renders the resulting
   shortest-path tree, lets you pick any destination to highlight its exact
   path, and shows a full distance table plus run statistics (nodes
   settled, heap pops, edges relaxed, time).
2. **Step-Through Visualizer** — replays Dijkstra's algorithm one operation
   at a time: node settlement, edge relaxation (accepted/rejected), and
   stale heap-entry skips, with Prev/Next/Auto-play controls and the
   accepted shortest-path-tree edges highlighted live on the graph.
3. **Benchmark** — runs Dijkstra across a range of random graph sizes you
   choose and plots average execution time and total operations
   (heap pops + edge relaxations) vs. graph size — real empirical growth
   data for a performance write-up.

## Project Structure

```
dijkstra-visualizer/
├── package.json                    # root: runs both apps together
├── server/                          # Express API (Node.js, ES modules)
│   ├── package.json
│   └── src/
│       ├── index.js                  # routes: run / random-graph / benchmark
│       └── algorithms/
│           ├── dijkstra.js            # binary-heap Dijkstra, O((V+E) log V)
│           └── graphUtils.js         # random connected graph generator
└── client/                          # React + Vite SPA
    ├── package.json
    ├── vite.config.js                # dev-server proxy: /api -> :4000
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx                   # tab navigation + orchestration
        ├── api.js                    # fetch wrapper for the REST API
        ├── styles.css
        └── components/
            ├── GraphEditor.jsx        # canvas graph editor (ref-based API)
            ├── ResultsPanel.jsx       # stats + shortest-path tree + table
            ├── StepVisualizer.jsx     # step-by-step algorithm replay
            └── BenchmarkPanel.jsx     # Chart.js performance charts
```

## Setup in VS Code

**Requires Node.js 18+** (this was built and tested on Node 22).

1. Open the `dijkstra-visualizer` folder in VS Code (`File > Open Folder...`).
2. Open a terminal (`` Ctrl+` ``) at the project root and install everything:
   ```bash
   npm run install:all
   ```
   (This installs the root's `concurrently` plus both `server/` and `client/` dependencies — three separate `npm install` runs, one per `package.json`.)
3. Start both the API and the frontend together:
   ```bash
   npm run dev
   ```
4. Open your browser at **http://localhost:5173**

The Express API runs on port 4000 and the React dev server on 5173; Vite
proxies API calls automatically, so you only ever need to open the 5173 URL.

To run them separately (e.g. in two VS Code terminal tabs):
```bash
npm run server   # Express API on :4000
npm run client   # Vite dev server on :5173
```

### Production build

```bash
npm run build
```
builds the optimized React bundle into `client/dist/`. Serve it with any
static host, pointed at a running instance of the `server/` API (set the
`VITE`-side API base URL accordingly if you deploy them on different hosts).

## Using the Graph Editor

- **Add a node**: click any empty spot on the canvas.
- **Add an edge**: click one node, then click another — you'll be asked
  for a weight (must be ≥ 0).
- **Move a node**: click and drag it.
- **Delete a node or edge**: right-click it.
- **Directed graphs**: toggle the checkbox before drawing edges — arrowheads
  show edge direction.
- **Random graph**: set the node count and click "Random Graph" — it's
  always connected, so every node is reachable.

## API Endpoints (for reference / extension)

- `POST /api/dijkstra/run` — `{nodes, edges, source}` → distances, reconstructed paths to every node, full operation trace, and run stats
- `POST /api/random-graph` — `{numNodes, edgeProbability, directed}` → a random connected graph with non-negative weights
- `POST /api/benchmark` — `{minNodes, maxNodes, steps, trials, edgeProbability}` → averaged time/operations series across graph sizes

## Algorithm Notes for Your Report

| Aspect | Detail |
|---|---|
| Time Complexity | O((V + E) log V) with a binary heap priority queue |
| Space Complexity | O(V + E) |
| Requirement | All edge weights must be non-negative (the API rejects negative weights with a clear error) |
| Core idea | Greedily "settle" the closest unvisited node each iteration, relaxing (updating) the tentative distance of every neighbor it can improve |
| Implementation detail | This implementation uses **lazy deletion**: instead of decreasing a key in the heap, it just pushes a new, better entry and skips stale ones when popped — simpler to implement correctly than a heap with decrease-key support, at the cost of a few extra (harmless) heap entries |

The Step-Through tab is the most useful view for explaining *why* the
algorithm is correct: watch how a node is only ever settled once it's
certain no cheaper path to it can still be found, because every unsettled
node's tentative distance is still ≥ the settled node's distance (this is
exactly why negative weights break the algorithm).
