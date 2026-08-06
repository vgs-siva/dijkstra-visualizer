import express from "express";
import cors from "cors";
import { performance } from "node:perf_hooks";
import { dijkstra } from "./algorithms/dijkstra.js";
import { generateRandomGraph } from "./algorithms/graphUtils.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

const MAX_NODES = 80;
const MAX_EDGES = 800;
const MAX_BENCHMARK_NODES = 400;
const MAX_BENCHMARK_POINTS = 12;

app.post("/api/dijkstra/run", (req, res) => {
  const { nodes, edges, source } = req.body || {};
  const validation = validateGraph(nodes, edges, source);
  if (validation.error) return res.status(400).json({ error: validation.error });

  const start = performance.now();
  const result = dijkstra(nodes, validation.edges, source);
  const timeMs = performance.now() - start;

  res.json({ ...result, timeMs: Number(timeMs.toFixed(4)) });
});

app.post("/api/random-graph", (req, res) => {
  const { numNodes = 8, edgeProbability = 0.25, directed = false } = req.body || {};

  if (!Number.isFinite(numNodes) || numNodes < 2 || numNodes > MAX_NODES) {
    return res.status(400).json({ error: `numNodes must be between 2 and ${MAX_NODES}` });
  }
  if (edgeProbability < 0 || edgeProbability > 1) {
    return res.status(400).json({ error: "edgeProbability must be between 0 and 1" });
  }

  const graph = generateRandomGraph(numNodes, edgeProbability, 1, 20, !!directed);
  res.json(graph);
});

app.post("/api/benchmark", (req, res) => {
  const {
    minNodes = 10, maxNodes = 200, steps = 6, trials = 3, edgeProbability = 0.25
  } = req.body || {};

  if (!Number.isFinite(minNodes) || !Number.isFinite(maxNodes) || minNodes < 2 ||
      maxNodes > MAX_BENCHMARK_NODES || minNodes > maxNodes) {
    return res.status(400).json({ error: `Sizes must satisfy 2 <= minNodes <= maxNodes <= ${MAX_BENCHMARK_NODES}` });
  }
  if (edgeProbability <= 0 || edgeProbability > 1) {
    return res.status(400).json({ error: "edgeProbability must be between 0 (exclusive) and 1" });
  }

  const clampedSteps = Math.max(2, Math.min(steps, MAX_BENCHMARK_POINTS));
  const clampedTrials = Math.max(1, Math.min(trials, 5));

  const stepSize = Math.max(1, Math.floor((maxNodes - minNodes) / (clampedSteps - 1)));
  const sizesSet = new Set();
  for (let i = 0; i < clampedSteps; i++) {
    sizesSet.add(Math.min(maxNodes, minNodes + stepSize * i));
  }
  const sizes = [...sizesSet].sort((a, b) => a - b);

  const timeSeries = [];
  const opsSeries = [];

  for (const size of sizes) {
    let totalTime = 0;
    let totalOps = 0;

    for (let t = 0; t < clampedTrials; t++) {
      const { nodes, edges } = generateRandomGraph(size, edgeProbability, 1, 20, false);
      const start = performance.now();
      const result = dijkstra(nodes, edges, nodes[0]);
      totalTime += performance.now() - start;
      totalOps += result.stats.heapPops + result.stats.edgesRelaxed;
    }

    timeSeries.push(Number((totalTime / clampedTrials).toFixed(4)));
    opsSeries.push(Number((totalOps / clampedTrials).toFixed(2)));
  }

  res.json({ sizes, timeSeries, opsSeries });
});

function validateGraph(nodes, edges, source) {
  if (!Array.isArray(nodes) || nodes.length === 0) return { error: "At least one node is required" };
  if (!Array.isArray(edges)) return { error: "Edges must be an array" };
  if (nodes.length > MAX_NODES) return { error: `Graph exceeds max of ${MAX_NODES} nodes` };
  if (edges.length > MAX_EDGES) return { error: `Graph exceeds max of ${MAX_EDGES} edges` };

  const nodeSet = new Set(nodes);
  if (nodeSet.size !== nodes.length) return { error: "Duplicate node ids are not allowed" };
  if (typeof source !== "string" || !nodeSet.has(source)) {
    return { error: `Unknown or missing source node '${source}'` };
  }

  const cleanEdges = [];
  for (const e of edges) {
    if (!e || !nodeSet.has(e.source) || !nodeSet.has(e.target)) {
      return { error: `Edge references an unknown node: ${JSON.stringify(e)}` };
    }
    if (e.source === e.target) return { error: "Self-loops are not allowed" };

    const weight = Number(e.weight);
    if (Number.isNaN(weight)) return { error: `Invalid weight in edge: ${JSON.stringify(e)}` };
    if (weight < 0) {
      return { error: `Dijkstra's algorithm requires non-negative weights (found ${weight} on edge ${e.source}-${e.target})` };
    }

    cleanEdges.push({ source: e.source, target: e.target, weight, directed: !!e.directed });
  }

  return { edges: cleanEdges };
}

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Dijkstra API listening on http://localhost:${PORT}`);
});
