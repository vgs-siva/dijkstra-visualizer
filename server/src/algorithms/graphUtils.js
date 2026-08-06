function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function edgeKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/**
 * Builds a guaranteed-connected random graph: a random spanning tree first
 * (so every node is reachable from any other), then extra random edges up
 * to edgeProbability. All weights are non-negative, as Dijkstra requires.
 */
export function generateRandomGraph(numNodes, edgeProbability = 0.3, minWeight = 1, maxWeight = 20, directed = false) {
  const nodes = Array.from({ length: numNodes }, (_, i) => String(i));
  const edges = [];
  const edgeSet = new Set();

  if (numNodes <= 1) return { nodes, edges };

  const order = shuffle([...nodes]);
  for (let i = 1; i < order.length; i++) {
    const u = order[i];
    const v = order[randInt(0, i - 1)];
    edges.push({ source: u, target: v, weight: randInt(minWeight, maxWeight), directed });
    edgeSet.add(edgeKey(u, v));
  }

  for (const u of nodes) {
    for (const v of nodes) {
      if (u !== v && !edgeSet.has(edgeKey(u, v)) && Math.random() < edgeProbability) {
        edges.push({ source: u, target: v, weight: randInt(minWeight, maxWeight), directed });
        edgeSet.add(edgeKey(u, v));
      }
    }
  }

  return { nodes, edges };
}
