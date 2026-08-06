import { useEffect, useRef, useState } from "react";
import GraphEditor from "./GraphEditor.jsx";
import { runDijkstra } from "../api.js";

export default function StepVisualizer({ editorRef, graphVersion }) {
  const stepCanvasRef = useRef(null);
  const timerRef = useRef(null);

  const [sourceNode, setSourceNode] = useState("");
  const [trace, setTrace] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);

  // eslint-disable-next-line no-unused-vars
  const _ = graphVersion; // triggers re-render when the editor graph changes
  const graphNodes = editorRef.current ? editorRef.current.getGraphData().nodes : [];

  function stopPlay() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  }

  function applyStep(fullTrace, idx) {
    const accepted = [];
    for (let i = 0; i <= idx; i++) {
      const s = fullTrace[i];
      if (s.type === "relax" && s.accepted) accepted.push([s.from, s.to]);
    }
    stepCanvasRef.current.setHighlight(accepted, []);
  }

  async function handleLoad(e) {
    e.preventDefault();
    setError("");
    stopPlay();

    const graph = editorRef.current.getGraphData();
    if (graph.nodes.length === 0) {
      setError("Build a graph on the Editor tab first.");
      return;
    }
    if (!sourceNode) {
      setError("Choose a source node.");
      return;
    }

    try {
      const data = await runDijkstra(graph.nodes, graph.edges, sourceNode);
      setTrace(data.trace);
      setStepIndex(0);
    } catch (err) {
      setError(err.message);
    }
  }

  // The step canvas is only rendered once `trace` is set (see {trace && ...}
  // below), and setTrace() is async — so stepCanvasRef.current is still null
  // immediately after calling it in handleLoad. Do the ref-dependent setup
  // here instead, after the canvas has actually mounted.
  useEffect(() => {
    if (!trace || !stepCanvasRef.current) return;
    stepCanvasRef.current.loadFromEditor(editorRef);
    stepCanvasRef.current.setSource(sourceNode);
    applyStep(trace, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trace]);

  function goTo(idx) {
    if (!trace) return;
    const clamped = Math.max(0, Math.min(trace.length - 1, idx));
    setStepIndex(clamped);
    applyStep(trace, clamped);
  }

  function togglePlay() {
    if (playing) {
      stopPlay();
      return;
    }
    setPlaying(true);
    timerRef.current = setInterval(() => {
      setStepIndex((prev) => {
        if (!trace || prev >= trace.length - 1) {
          stopPlay();
          return prev;
        }
        const next = prev + 1;
        applyStep(trace, next);
        return next;
      });
    }, 550);
  }

  const step = trace ? trace[stepIndex] : null;

  return (
    <div>
      <p className="hint">Uses the graph currently on the Editor tab.</p>
      <form className="input-form" onSubmit={handleLoad}>
        <div className="field">
          <label htmlFor="step-source">Source node</label>
          <select id="step-source" value={sourceNode} onChange={(e) => setSourceNode(e.target.value)}>
            <option value="">-- choose --</option>
            {graphNodes.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="primary-btn">Load Trace</button>
      </form>

      {error && <div className="error-box">{error}</div>}

      {trace && (
        <div className="step-viz">
          <GraphEditor ref={stepCanvasRef} width={760} height={380} editable={false} />

          <div className="step-controls">
            <button className="secondary-btn" onClick={() => goTo(stepIndex - 1)}>&larr; Prev</button>
            <span className="step-counter">Step {stepIndex + 1} / {trace.length}</span>
            <button className="secondary-btn" onClick={() => goTo(stepIndex + 1)}>Next &rarr;</button>
            <button className="secondary-btn" onClick={togglePlay}>{playing ? "⏸ Pause" : "▶ Auto-play"}</button>
          </div>

          <div className="step-info">{describeStep(step)}</div>
        </div>
      )}
    </div>
  );
}

function describeStep(step) {
  if (!step) return "";
  if (step.type === "settle") return `Settle node ${step.node} — final shortest distance = ${step.distance}`;
  if (step.type === "skip") return `Popped a stale heap entry for ${step.node} — ${step.reason}`;
  if (step.type === "relax") {
    const label = `${step.from} → ${step.to}`;
    if (step.accepted) {
      return `Relax edge ${label}: ${step.oldDist === null ? "∞" : step.oldDist} → ${step.newDist} (improved — ACCEPTED)`;
    }
    return `Relax edge ${label}: candidate ${step.newDist} is not better than current ${step.oldDist === null ? "∞" : step.oldDist} — REJECTED`;
  }
  return "";
}
