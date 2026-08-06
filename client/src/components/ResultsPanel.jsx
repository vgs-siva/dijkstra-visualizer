import GraphEditor from "./GraphEditor.jsx";

export default function ResultsPanel({ result, resultCanvasRef, destination, onSelectDestination }) {
  const nodes = Object.keys(result.distances);

  return (
    <div className="results">
      <div className="result-cards">
        <div className="result-card">
          <h3>Run Stats</h3>
          <div className="stat"><span>Nodes settled</span><span>{result.stats.nodesSettled}</span></div>
          <div className="stat"><span>Heap pops</span><span>{result.stats.heapPops}</span></div>
          <div className="stat"><span>Edges relaxed</span><span>{result.stats.edgesRelaxed}</span></div>
          <div className="stat"><span>Time</span><span>{result.timeMs} ms</span></div>
        </div>
      </div>

      <div className="canvas-box">
        <div className="canvas-box-header">
          <h4>Shortest-Path Tree from {result.source}</h4>
          <select value={destination} onChange={(e) => onSelectDestination(e.target.value)}>
            <option value="">Highlight path to…</option>
            {nodes.filter((n) => n !== result.source).map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <GraphEditor ref={resultCanvasRef} width={760} height={380} editable={false} />
      </div>

      <div className="table-box">
        <h4>Distance Table</h4>
        <div className="table-scroll">
          <table className="distance-table">
            <thead>
              <tr><th>Node</th><th>Distance</th><th>Shortest path</th></tr>
            </thead>
            <tbody>
              {nodes.map((n) => (
                <tr key={n} className={n === destination ? "highlighted-row" : ""}>
                  <td>{n}</td>
                  <td>{result.distances[n] === null ? "∞ (unreachable)" : result.distances[n]}</td>
                  <td>{result.paths[n] ? result.paths[n].join(" → ") : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
