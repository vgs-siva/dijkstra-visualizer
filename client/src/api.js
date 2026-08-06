const BASE = "/api";

async function postJson(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export const runDijkstra = (nodes, edges, source) =>
  postJson("/dijkstra/run", { nodes, edges, source });

export const randomGraph = (numNodes, edgeProbability, directed) =>
  postJson("/random-graph", { numNodes, edgeProbability, directed });

export const runBenchmark = (params) => postJson("/benchmark", params);
