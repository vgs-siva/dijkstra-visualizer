import { useRef, useState } from "react";
import Chart from "chart.js/auto";
import { runBenchmark } from "../api.js";

export default function BenchmarkPanel() {
  const [minNodes, setMinNodes] = useState(10);
  const [maxNodes, setMaxNodes] = useState(200);
  const [steps, setSteps] = useState(6);
  const [trials, setTrials] = useState(3);
  const [edgeProbability, setEdgeProbability] = useState(0.25);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [hasResults, setHasResults] = useState(false);

  const timeCanvasRef = useRef(null);
  const opsCanvasRef = useRef(null);
  const timeChartRef = useRef(null);
  const opsChartRef = useRef(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await runBenchmark({ minNodes, maxNodes, steps, trials, edgeProbability });
      renderCharts(data);
      setHasResults(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function renderCharts(data) {
    if (timeChartRef.current) timeChartRef.current.destroy();
    if (opsChartRef.current) opsChartRef.current.destroy();

    timeChartRef.current = new Chart(timeCanvasRef.current, {
      type: "line",
      data: {
        labels: data.sizes,
        datasets: [{
          label: "Avg. time (ms)", data: data.timeSeries,
          borderColor: "#6c8cff", backgroundColor: "#6c8cff", tension: 0.25
        }]
      },
      options: lineOptions("Number of nodes", "Avg. time (ms)")
    });

    opsChartRef.current = new Chart(opsCanvasRef.current, {
      type: "line",
      data: {
        labels: data.sizes,
        datasets: [{
          label: "Avg. heap pops + edge relaxations", data: data.opsSeries,
          borderColor: "#47d18c", backgroundColor: "#47d18c", tension: 0.25
        }]
      },
      options: lineOptions("Number of nodes", "Avg. operations")
    });
  }

  function lineOptions(xLabel, yLabel) {
    return {
      responsive: true,
      plugins: { legend: { labels: { color: "#e7ecf7" } } },
      scales: {
        x: { title: { display: true, text: xLabel, color: "#9aa5c0" }, ticks: { color: "#9aa5c0" }, grid: { color: "#2a3350" } },
        y: { title: { display: true, text: yLabel, color: "#9aa5c0" }, beginAtZero: true, ticks: { color: "#9aa5c0" }, grid: { color: "#2a3350" } }
      }
    };
  }

  return (
    <div>
      <form className="input-form" onSubmit={handleSubmit}>
        <div className="field-row">
          <div className="field">
            <label>Min nodes</label>
            <input type="number" value={minNodes} min="2" onChange={(e) => setMinNodes(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Max nodes</label>
            <input type="number" value={maxNodes} min="2" onChange={(e) => setMaxNodes(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Data points</label>
            <input type="number" value={steps} min="2" max="12" onChange={(e) => setSteps(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Trials per size</label>
            <input type="number" value={trials} min="1" max="5" onChange={(e) => setTrials(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Edge density (0-1)</label>
            <input type="number" value={edgeProbability} min="0.05" max="1" step="0.05" onChange={(e) => setEdgeProbability(Number(e.target.value))} />
          </div>
        </div>
        <button type="submit" className="primary-btn">Run Benchmark</button>
      </form>

      {error && <div className="error-box">{error}</div>}
      {loading && <p className="hint">Running trials across graph sizes, this may take a moment…</p>}

      <div className={`chart-grid ${hasResults ? "" : "hidden"}`}>
        <div className="chart-box"><canvas ref={timeCanvasRef}></canvas></div>
        <div className="chart-box"><canvas ref={opsCanvasRef}></canvas></div>
      </div>
    </div>
  );
}
