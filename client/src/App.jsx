import { useEffect, useRef, useState } from "react";
import GraphEditor from "./components/GraphEditor.jsx";
import ResultsPanel from "./components/ResultsPanel.jsx";
import StepVisualizer from "./components/StepVisualizer.jsx";
import BenchmarkPanel from "./components/BenchmarkPanel.jsx";
import { runDijkstra, randomGraph } from "./api.js";

const TABS = [
  { id: "editor", label: "Graph Editor & Run" },
  { id: "step", label: "Step-Through Visualizer" },
  { id: "benchmark", label: "Benchmark" }
];

export default function App() {
  const [activeTab, setActiveTab] = useState("editor");

  const editorRef = useRef(null);
  const resultCanvasRef = useRef(null);

  const [graphVersion, setGraphVersion] = useState(0);
  const [randomCount, setRandomCount] = useState(8);
  const [directed, setDirected] = useState(false);
  const [sourceNode, setSourceNode] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [destination, setDestination] = useState("");

  const graphNodes = editorRef.current ? editorRef.current.getGraphData().nodes : [];

  async function handleRandomGraph() {
    setError("");
    try {
      const data = await randomGraph(randomCount, 0.25, directed);
      editorRef.current.loadGraph(data.nodes, data.edges);
      setResult(null);
      setSourceNode("");
      setDestination("");
      setGraphVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  function handleClear() {
    editorRef.current.clear();
    setResult(null);
    setSourceNode("");
    setDestination("");
    setError("");
    setGraphVersion((v) => v + 1);
  }

  async function handleRun(e) {
    e.preventDefault();
    setError("");
    const graph = editorRef.current.getGraphData();

    if (graph.nodes.length === 0) {
      setError("Add at least one node first.");
      return;
    }
    if (!sourceNode) {
      setError("Choose a source node.");
      return;
    }

    try {
      const data = await runDijkstra(graph.nodes, graph.edges, sourceNode);
      setResult(data);
      setDestination("");

      editorRef.current.setSource(sourceNode);
      const acceptedPairs = data.trace
        .filter((t) => t.type === "relax" && t.accepted)
        .map((t) => [t.from, t.to]);
      editorRef.current.setHighlight(acceptedPairs, []);
    } catch (err) {
      setError(err.message);
    }
  }

  // ResultsPanel (and the GraphEditor inside it) only mounts once `result`
  // is set, and setResult() is async — so resultCanvasRef.current is still
  // null immediately after calling setResult in handleRun. Do the
  // ref-dependent work here instead, after the panel has actually mounted.
  useEffect(() => {
    if (!result || !resultCanvasRef.current) return;
    resultCanvasRef.current.loadFromEditor(editorRef);
    resultCanvasRef.current.setSource(result.source);
    const acceptedPairs = result.trace
      .filter((t) => t.type === "relax" && t.accepted)
      .map((t) => [t.from, t.to]);
    resultCanvasRef.current.setHighlight(acceptedPairs, []);
  }, [result]);

  function handleSelectDestination(dest) {
    setDestination(dest);
    if (!result) return;

    const acceptedPairs = result.trace
      .filter((t) => t.type === "relax" && t.accepted)
      .map((t) => [t.from, t.to]);

    const path = result.paths[dest];
    const pathPairs = [];
    if (path) {
      for (let i = 0; i < path.length - 1; i++) pathPairs.push([path[i], path[i + 1]]);
    }

    resultCanvasRef.current.setHighlight(acceptedPairs, pathPairs);
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>Dijkstra's Single-Source Shortest Path</h1>
        <p className="subtitle">
          Click empty space to add a node, click two nodes to connect them — then run Dijkstra from any source.
        </p>
      </header>

      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tab-btn ${activeTab === t.id ? "active" : ""}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main>
        <section className={`tab-panel ${activeTab === "editor" ? "active" : ""}`}>
          <div className="editor-toolbar">
            <button type="button" className="secondary-btn" onClick={handleRandomGraph}>🎲 Random Graph</button>
            <input
              type="number" min="2" max="60" value={randomCount}
              onChange={(e) => setRandomCount(Number(e.target.value))}
            />
            <label className="checkbox-label">
              <input type="checkbox" checked={directed} onChange={(e) => setDirected(e.target.checked)} />
              Directed
            </label>
            <button type="button" className="secondary-btn" onClick={handleClear}>🗑 Clear</button>
            <span className="hint">Right-click a node/edge to delete. Drag nodes to reposition.</span>
          </div>

          <GraphEditor
            ref={editorRef} width={760} height={400} editable directed={directed}
            onChange={() => setGraphVersion((v) => v + 1)}
          />

          <form className="run-form" onSubmit={handleRun}>
            <div className="field">
              <label htmlFor="source-select">Source node</label>
              <select id="source-select" value={sourceNode} onChange={(e) => setSourceNode(e.target.value)}>
                <option value="">-- choose --</option>
                {graphNodes.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="primary-btn">Run Dijkstra</button>
          </form>

          {error && <div className="error-box">{error}</div>}

          {result && (
            <ResultsPanel
              result={result}
              resultCanvasRef={resultCanvasRef}
              destination={destination}
              onSelectDestination={handleSelectDestination}
            />
          )}
        </section>

        <section className={`tab-panel ${activeTab === "step" ? "active" : ""}`}>
          <StepVisualizer editorRef={editorRef} graphVersion={graphVersion} />
        </section>

        <section className={`tab-panel ${activeTab === "benchmark" ? "active" : ""}`}>
          <BenchmarkPanel />
        </section>
      </main>

      <footer>
        <p>Dijkstra's Algorithm — O((V + E) log V) with a binary heap priority queue &nbsp;|&nbsp; requires non-negative weights</p>
      </footer>
    </div>
  );
}
