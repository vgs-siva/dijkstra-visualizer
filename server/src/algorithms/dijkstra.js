/**
 * Dijkstra's Single-Source Shortest Path Algorithm
 * Uses a binary min-heap as the priority queue, with "lazy deletion" —
 * stale entries are simply skipped when popped instead of being removed
 * from the heap eagerly.
 *
 * Time Complexity: O((V + E) log V) with a binary heap
 * Space Complexity: O(V + E)
 *
 * Requires non-negative edge weights (validated by the caller).
 */

class MinHeap {
  constructor() {
    this.data = [];
  }

  size() {
    return this.data.length;
  }

  push(item) {
    this.data.push(item);
    this.#bubbleUp(this.data.length - 1);
  }

  pop() {
    const top = this.data[0];
    const last = this.data.pop();
    if (this.data.length > 0) {
      this.data[0] = last;
      this.#bubbleDown(0);
    }
    return top;
  }

  #bubbleUp(i) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.data[parent][0] <= this.data[i][0]) break;
      [this.data[parent], this.data[i]] = [this.data[i], this.data[parent]];
      i = parent;
    }
  }

  #bubbleDown(i) {
    const n = this.data.length;
    while (true) {
      let smallest = i;
      const left = 2 * i + 1;
      const right = 2 * i + 2;
      if (left < n && this.data[left][0] < this.data[smallest][0]) smallest = left;
      if (right < n && this.data[right][0] < this.data[smallest][0]) smallest = right;
      if (smallest === i) break;
      [this.data[smallest], this.data[i]] = [this.data[i], this.data[smallest]];
      i = smallest;
    }
  }
}

/**
 * @param {string[]} nodes - list of node ids
 * @param {{source: string, target: string, weight: number, directed?: boolean}[]} edges
 * @param {string} source - id of the starting node
 */
export function dijkstra(nodes, edges, source) {
  const adjacency = new Map(nodes.map((n) => [n, []]));
  for (const e of edges) {
    adjacency.get(e.source).push({ to: e.target, weight: e.weight });
    if (!e.directed) {
      adjacency.get(e.target).push({ to: e.source, weight: e.weight });
    }
  }

  const dist = new Map(nodes.map((n) => [n, Infinity]));
  const prev = new Map(nodes.map((n) => [n, null]));
  const visited = new Set();
  dist.set(source, 0);

  const heap = new MinHeap();
  heap.push([0, source]);

  const trace = [];
  let heapPops = 0;
  let edgesRelaxed = 0;

  while (heap.size() > 0) {
    const [d, u] = heap.pop();
    heapPops += 1;

    if (visited.has(u)) {
      trace.push({ type: "skip", node: u, reason: "already settled (stale heap entry)" });
      continue;
    }

    visited.add(u);
    trace.push({ type: "settle", node: u, distance: d });

    for (const { to: v, weight } of adjacency.get(u)) {
      edgesRelaxed += 1;
      const newDist = d + weight;
      const oldDist = dist.get(v);

      if (newDist < oldDist) {
        dist.set(v, newDist);
        prev.set(v, u);
        heap.push([newDist, v]);
        trace.push({
          type: "relax", from: u, to: v,
          oldDist: oldDist === Infinity ? null : oldDist,
          newDist, accepted: true
        });
      } else {
        trace.push({
          type: "relax", from: u, to: v,
          oldDist: oldDist === Infinity ? null : oldDist,
          newDist, accepted: false
        });
      }
    }
  }

  const distances = {};
  const paths = {};
  for (const n of nodes) {
    distances[n] = dist.get(n) === Infinity ? null : dist.get(n);
    paths[n] = reconstructPath(prev, n, source);
  }

  return {
    source,
    distances,
    paths,
    trace,
    stats: { heapPops, edgesRelaxed, nodesSettled: visited.size }
  };
}

function reconstructPath(prev, target, source) {
  if (target === source) return [source];
  const path = [];
  let cur = target;
  while (cur !== null && cur !== undefined) {
    path.unshift(cur);
    if (cur === source) break;
    cur = prev.get(cur);
  }
  if (path[0] !== source) return null; // unreachable
  return path;
}
