import React, { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";
import {
  FaSearch,
  FaDatabase,
  FaCloud,
  FaBrain,
  FaCogs,
  FaShieldAlt,
  FaPlay,
  FaPause,
  FaStore,
  FaBolt,
  FaProjectDiagram,
  FaLayerGroup,
  FaChartLine,
  FaSyncAlt,
  FaSitemap,
  FaSortAmountDown,
  FaFilter,
} from "react-icons/fa";
import useReducedMotion from "../../hooks/useReducedMotion";
import "./DataFlow.css";

/* ------------------------------------------------------------------ */
/*  Diagram 1: online search request flow                              */
/* ------------------------------------------------------------------ */

const ENTRY_STEPS = [
  { t: "Shopper query", d: "Any spelling, plus store" },
  { t: "API Gateway", d: "Auth and throttling" },
  { t: "Search Lambda", d: "Warm copies, inside a VPC" },
];

const SEARCH_STAGES = [
  {
    id: "s1",
    n: 1,
    icon: <FaCogs />,
    title: "Query processing",
    kicker: "Rules and dictionaries, no model call",
    accent: "#c770f0",
    uses: ["s3"],
    rows: [
      {
        kind: "chain",
        nodes: [
          { t: "Normalise", d: "Lowercase, unify units (500 gm to 500g)" },
          { t: "Script check", d: "Hindi and other scripts to English" },
          { t: "Regional synonyms", d: "Local phrases to standard terms" },
          { t: "Token rules", d: "Brand aliases, Hinglish match, typo fix, synonyms" },
        ],
      },
    ],
    out: "Clean query, plus detected brand and pack size",
  },
  {
    id: "s2",
    n: 2,
    icon: <FaBrain />,
    title: "Query understanding",
    kicker: "What does the shopper mean?",
    accent: "#4fd1e8",
    uses: ["os"],
    rows: [
      {
        kind: "parallel",
        nodes: [
          { t: "Head-query cache", tag: "hit", d: "Instant answer for popular queries" },
          { t: "Live resolve", tag: "miss", d: "Nearest products and categories, LLM picks the match" },
          { t: "Category router", d: "Brand, vector match and LLM tie-break find the aisle" },
          { t: "Intent extractor", d: "Brand, pack size and product words" },
        ],
      },
    ],
    out: "Target categories, plus brand and pack-size boosts",
  },
  {
    id: "s3",
    n: 3,
    icon: <FaProjectDiagram />,
    title: "Query vector",
    kicker: "Runs alongside understanding",
    accent: "#ff7ac6",
    uses: [],
    rows: [
      {
        kind: "parallel",
        nodes: [
          { t: "Embed query", tag: "MiniLM, ONNX", d: "Text to a 384-d vector. Replaces Qwen3 on SageMaker" },
          { t: "Short-query skip", tag: "under 3 chars", d: "Too short to embed, keyword search only" },
        ],
      },
    ],
    out: "Vector for semantic search",
  },
  {
    id: "s4",
    n: 4,
    icon: <FaFilter />,
    title: "Retrieval",
    kicker: "One hybrid query to OpenSearch",
    accent: "#ffb86b",
    uses: ["os"],
    rows: [
      {
        kind: "chain",
        nodes: [{ t: "Pre-filter", d: "Store, stock, price, facets and category" }],
      },
      {
        kind: "parallel",
        nodes: [
          {
            t: "Keyword search",
            tag: "BM25",
            d: "Exact, phrase and typo-tolerant. Boosts for category, brand and pack size",
          },
          { t: "Semantic search", tag: "kNN, HNSW", d: "Nearest vectors within the routed categories" },
        ],
      },
      {
        kind: "chain",
        nodes: [
          { t: "Score fusion", d: "Normalise both scores, then merge" },
          { t: "Category filter", d: "Keep routed categories, build facets" },
        ],
      },
    ],
    out: "Up to 150 candidates",
  },
  {
    id: "s5",
    n: 5,
    icon: <FaSortAmountDown />,
    title: "Relevance and ranking",
    kicker: "Learned reranking of the candidates",
    accent: "#6ee7a8",
    uses: [],
    rows: [
      {
        kind: "chain",
        nodes: [
          { t: "Relevance model", tag: "TinyBERT", d: "Scores the top 70 on query vs product text, 0 to 1" },
          { t: "Learning to rank", tag: "LightGBM", d: "12 signals: text match, add-to-cart, relevance" },
          { t: "Final ordering", d: "Relevance, stock, brand, then popularity" },
        ],
      },
    ],
    out: null,
  },
];

const FLOW_LABELS = ["Clean query", "Scope and boosts", "Vector and scope", "150 candidates"];

const STORES = [
  {
    id: "s3",
    icon: <FaCloud />,
    t: "S3 artifacts",
    d: "Dictionaries and lookups, loaded at cold start",
  },
  {
    id: "os",
    icon: <FaDatabase />,
    t: "OpenSearch",
    d: "Products, category profiles, head-query cache",
  },
];
// 0 = entry, 1..5 = stages, 6 = response
const TOTAL_STEPS = SEARCH_STAGES.length + 2;

function Connector({ label, lit }) {
  return (
    <div className={`df-connector${lit ? " is-lit" : ""}`} aria-hidden="true">
      <span className="df-connector-line">
        <i className="df-dot" />
        <i className="df-dot df-dot-2" />
      </span>
      {label && <span className="df-connector-label">{label}</span>}
    </div>
  );
}

function FlowNode({ node, accent }) {
  return (
    <div className="df-node" style={{ "--accent": accent }}>
      <div className="df-node-head">
        <span className="df-node-title">{node.t}</span>
        {node.tag && <span className="df-node-tag">{node.tag}</span>}
      </div>
      <p className="df-node-desc">{node.d}</p>
    </div>
  );
}

function StageRow({ row, accent }) {
  if (row.kind === "parallel") {
    return (
      <div className="df-row df-row-parallel">
        {row.nodes.map((node) => (
          <FlowNode key={node.t} node={node} accent={accent} />
        ))}
      </div>
    );
  }
  return (
    <div className="df-row df-row-chain">
      {row.nodes.map((node, i) => (
        <React.Fragment key={node.t}>
          {i > 0 && <span className="df-chain-arrow" aria-hidden="true" />}
          <FlowNode node={node} accent={accent} />
        </React.Fragment>
      ))}
    </div>
  );
}

function SearchFlow({ reduced }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.15 });
  const [step, setStep] = useState(reduced ? -1 : 0);
  const [playing, setPlaying] = useState(!reduced);

  useEffect(() => {
    if (!playing || !inView) return undefined;
    const id = setInterval(() => setStep((s) => (s + 1) % (TOTAL_STEPS + 1)), 2000);
    return () => clearInterval(id);
  }, [playing, inView]);

  const stateOf = (i) => (step === i ? "is-active" : step > i ? "is-done" : "");
  const activeStage = step >= 1 && step <= SEARCH_STAGES.length ? SEARCH_STAGES[step - 1] : null;

  const select = (i) => {
    setPlaying(false);
    setStep(i);
  };

  const togglePlay = () => {
    if (!playing && step < 0) setStep(0);
    setPlaying((p) => !p);
  };

  return (
    <div className="df-panel" ref={ref}>
      <div className="df-toolbar">
        <p className="df-lede">
          One search request from keystroke to ranked list. Click a stage to pin it, or let the
          request play through.
        </p>
        <button type="button" className="df-play" onClick={togglePlay} aria-pressed={playing}>
          {playing ? <FaPause /> : <FaPlay />}
          <span>{playing ? "Pause" : "Play request"}</span>
        </button>
      </div>

      <div className="df-stores">
        {STORES.map((s) => (
          <div
            key={s.id}
            className={`df-store${activeStage && activeStage.uses.includes(s.id) ? " is-lit" : ""}`}
          >
            <span className="df-store-icon">{s.icon}</span>
            <div>
              <strong>{s.t}</strong>
              <small>{s.d}</small>
            </div>
          </div>
        ))}
      </div>

      <div className={`df-entry ${stateOf(0)}`} onClick={() => select(0)} role="presentation">
        {ENTRY_STEPS.map((e, i) => (
          <React.Fragment key={e.t}>
            {i > 0 && <span className="df-entry-arrow" aria-hidden="true" />}
            <div className="df-entry-node">
              <strong>{e.t}</strong>
              <small>{e.d}</small>
            </div>
          </React.Fragment>
        ))}
      </div>

      {SEARCH_STAGES.map((stage, idx) => (
        <React.Fragment key={stage.id}>
          <Connector
            label={idx === 0 ? "Request" : FLOW_LABELS[idx - 1]}
            lit={step > idx}
          />
          <section
            className={`df-stage ${stateOf(idx + 1)}`}
            style={{ "--accent": stage.accent }}
          >
            <button
              type="button"
              className="df-stage-head"
              onClick={() => select(idx + 1)}
              aria-label={`Stage ${stage.n}: ${stage.title}`}
            >
              <span className="df-stage-badge">{stage.n}</span>
              <span className="df-stage-icon">{stage.icon}</span>
              <span className="df-stage-titles">
                <strong>{stage.title}</strong>
                <small>{stage.kicker}</small>
              </span>
            </button>
            <div className="df-stage-body">
              {stage.rows.map((row, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span className="df-row-arrow" aria-hidden="true" />}
                  <StageRow row={row} accent={stage.accent} />
                </React.Fragment>
              ))}
              {stage.out && (
                <div className="df-out">
                  <FaBolt aria-hidden="true" />
                  <span>{stage.out}</span>
                </div>
              )}
            </div>
          </section>
        </React.Fragment>
      ))}

      <Connector label="Response" lit={step > SEARCH_STAGES.length} />
      <div
        className={`df-response ${stateOf(TOTAL_STEPS - 1)}`}
        onClick={() => select(TOTAL_STEPS - 1)}
        role="presentation"
      >
        <div>
          <strong>Ranked results and facets to the app</strong>
          <small>Measured on UAT</small>
        </div>
        <div className="df-metrics">
          <span>
            <b>~131 ms</b>
            <i>p50</i>
          </span>
          <span>
            <b>~371 ms</b>
            <i>p95</i>
          </span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Diagram 2: platform architecture                                   */
/* ------------------------------------------------------------------ */

const GROUPS = {
  sources: {
    icon: <FaStore />,
    title: "Data sources",
    accent: "#ffb86b",
    nodes: [
      { t: "Catalogue feeds", d: "Products, prices, stock, categories. Full and delta" },
      { t: "Clickstream", d: "Searches and add-to-carts" },
    ],
  },
  ingestion: {
    icon: <FaLayerGroup />,
    title: "Catalogue ingestion",
    kicker: "Batch, event-driven",
    accent: "#ffb86b",
    chain: true,
    nodes: [
      { t: "S3 landing", d: "Feeds arrive and are archived" },
      { t: "Step Functions", d: "Locks, full vs delta handling" },
      { t: "Athena + Iceberg", d: "Merge, detect changes. Bedrock describes new SKUs" },
      { t: "Distributed Map", d: "Batches of 48 products" },
      { t: "Index Lambda", d: "Build document, embed, bulk write" },
    ],
  },
  store: {
    icon: <FaDatabase />,
    title: "Amazon OpenSearch",
    kicker: "Search store, VPC-only",
    accent: "#c770f0",
    nodes: [
      { t: "Product index", d: "Keyword and vector search" },
      { t: "Category profiles", d: "One vector per category" },
      { t: "Query cache", d: "Head queries mapped to categories" },
    ],
  },
  online: {
    icon: <FaSearch />,
    title: "Online search",
    kicker: "Per request",
    accent: "#4fd1e8",
    nodes: [
      { t: "App", d: "Mobile and web" },
      { t: "API Gateway", d: "Single entry point" },
      { t: "Search Lambda", d: "Understand, retrieve, rerank" },
      { t: "Suggest Lambda", d: "Typeahead" },
      { t: "Home-feed Lambda", d: "Home screen feed" },
    ],
  },
  ml: {
    icon: <FaBrain />,
    title: "Models and learning",
    accent: "#ff7ac6",
    nodes: [
      { t: "Embedding model", d: "MiniLM 384-d, replaces Qwen3" },
      { t: "TinyBERT", d: "Relevance scoring" },
      { t: "LightGBM", d: "Learning to rank" },
      { t: "Offline training", d: "Click pairs, hard negatives, evaluation" },
    ],
  },
  supporting: {
    icon: <FaSyncAlt />,
    title: "Supporting jobs",
    accent: "#6ee7a8",
    nodes: [
      { t: "Term refresh", d: "Every 6 h: frequencies, co-occurrence" },
      { t: "Category indexer", d: "Builds category vectors" },
      { t: "Query precompute", d: "Head queries to categories" },
    ],
  },
  ops: {
    icon: <FaShieldAlt />,
    title: "Operations",
    accent: "#8aa4ff",
    nodes: [
      { t: "Observability", d: "CloudWatch, alarms, budgets" },
      { t: "Security", d: "Least-privilege IAM, KMS, Secrets Manager" },
    ],
  },
};

const PATHS = [
  {
    id: "index",
    label: "Catalogue to index",
    icon: <FaLayerGroup />,
    steps: [
      { g: "sources", text: "Retailer feeds land in S3." },
      { g: "ingestion", text: "Changes are detected. New SKUs get a generated description." },
      { g: "ml", text: "Each product is embedded." },
      { g: "store", text: "Documents are bulk-written to OpenSearch." },
    ],
  },
  {
    id: "search",
    label: "Shopper search",
    icon: <FaSearch />,
    steps: [
      { g: "online", text: "The app calls API Gateway, which runs the Search Lambda." },
      { g: "ml", text: "The query is embedded." },
      { g: "store", text: "One hybrid query runs on OpenSearch." },
      { g: "ml", text: "TinyBERT and LightGBM rerank the candidates." },
      { g: "online", text: "Ranked results go back to the app." },
    ],
  },
  {
    id: "learn",
    label: "Learning loop",
    icon: <FaChartLine />,
    steps: [
      { g: "sources", text: "Clickstream records searches and add-to-carts." },
      { g: "ml", text: "Training builds click pairs and hard negatives." },
      { g: "ml", text: "New models are evaluated and promoted." },
      { g: "online", text: "The Search Lambda serves them." },
    ],
  },
  {
    id: "fresh",
    label: "Keeping it fresh",
    icon: <FaSyncAlt />,
    steps: [
      { g: "supporting", text: "Dictionaries refresh every 6 h. Category and head-query data is precomputed." },
      { g: "store", text: "Results are written to OpenSearch." },
      { g: "online", text: "The Search Lambda uses them on the next request." },
    ],
  },
  {
    id: "guard",
    label: "Guardrails",
    icon: <FaShieldAlt />,
    steps: [
      { g: "ops", text: "CloudWatch alarms and budgets watch the stack." },
      { g: "store", text: "OpenSearch is VPC-only and KMS-encrypted." },
      { g: "online", text: "Lambdas run least-privilege, with secrets in Secrets Manager." },
    ],
  },
];
// Arrows between grid cells: lit when both ends are on the active path.
const LINKS = [
  { id: "l1", area: "l1", pair: ["sources", "ingestion"], label: "feeds" },
  { id: "l2", area: "l2", pair: ["ingestion", "store"], label: "bulk write" },
  { id: "l3", area: "l3", pair: ["online", "store"], label: "hybrid query", both: true },
  { id: "l4", area: "l4", pair: ["ml", "online"], label: "embed + rerank", both: true },
];

function ArchGroup({ id, group, steps, current, dim }) {
  const cls = ["df-group"];
  if (steps.length) cls.push("is-on");
  if (current) cls.push("is-current");
  if (dim) cls.push("is-dim");
  return (
    <section className={cls.join(" ")} style={{ "--accent": group.accent, gridArea: id }}>
      <header className="df-group-head">
        <span className="df-group-icon">{group.icon}</span>
        <span className="df-stage-titles">
          <strong>{group.title}</strong>
          {group.kicker && <small>{group.kicker}</small>}
        </span>
        {steps.length > 0 && (
          <span className="df-group-steps" aria-label={`Path step ${steps.join(", ")}`}>
            {steps.map((s) => (
              <b key={s} className={s === current ? "is-current" : ""}>
                {s}
              </b>
            ))}
          </span>
        )}
      </header>
      <ul className={`df-group-list${group.chain ? " is-chain" : ""}`}>
        {group.nodes.map((n) => (
          <li key={n.t}>
            <span className="df-group-node-title">{n.t}</span>
            <span className="df-group-node-desc">{n.d}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ArchitectureFlow({ reduced }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.15 });
  const [pathId, setPathId] = useState("search");
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(!reduced);

  const path = PATHS.find((p) => p.id === pathId);

  useEffect(() => {
    if (!playing || !inView) return undefined;
    const id = setInterval(() => setStep((s) => (s + 1) % path.steps.length), 2200);
    return () => clearInterval(id);
  }, [playing, inView, path]);

  const choose = (id) => {
    setPathId(id);
    setStep(0);
  };

  const stepsByGroup = {};
  path.steps.forEach((s, i) => {
    (stepsByGroup[s.g] = stepsByGroup[s.g] || []).push(i + 1);
  });
  const current = path.steps[step];

  return (
    <div className="df-panel" ref={ref}>
      <div className="df-toolbar">
        <p className="df-lede">
          The whole platform on one canvas. Pick a path to light up the parts it touches, in order.
        </p>
        <button
          type="button"
          className="df-play"
          onClick={() => setPlaying((p) => !p)}
          aria-pressed={playing}
        >
          {playing ? <FaPause /> : <FaPlay />}
          <span>{playing ? "Pause" : "Play path"}</span>
        </button>
      </div>

      <div className="df-paths" role="group" aria-label="Flow paths">
        {PATHS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`df-path${p.id === pathId ? " is-selected" : ""}`}
            onClick={() => choose(p.id)}
            aria-pressed={p.id === pathId}
          >
            {p.icon}
            <span>{p.label}</span>
          </button>
        ))}
      </div>

      <div className="df-caption" aria-live="polite">
        <span className="df-caption-step">
          {step + 1}/{path.steps.length}
        </span>
        <span>{current.text}</span>
        <span className="df-caption-bar">
          <i
            style={{ width: `${((step + 1) / path.steps.length) * 100}%` }}
          />
        </span>
      </div>

      <div className="df-arch">
        {Object.entries(GROUPS).map(([id, g]) => (
          <ArchGroup
            key={id}
            id={id}
            group={g}
            steps={stepsByGroup[id] || []}
            current={current.g === id ? step + 1 : null}
            dim={!stepsByGroup[id]}
          />
        ))}
        {LINKS.map((l) => {
          const lit = l.pair.every((g) => stepsByGroup[g]);
          return (
            <div
              key={l.id}
              className={`df-link df-link-${l.id}${lit ? " is-lit" : ""}${l.both ? " is-both" : ""}`}
              style={{ gridArea: l.area }}
              aria-hidden="true"
            >
              <span className="df-link-label">{l.label}</span>
              <span className="df-link-line">
                <i className="df-dot" />
                <i className="df-dot df-dot-2" />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Wrapper                                                            */
/* ------------------------------------------------------------------ */

const TABS = [
  { id: "search", label: "Search request flow", icon: <FaSearch /> },
  { id: "arch", label: "Platform data flow", icon: <FaSitemap /> },
];

function DataFlowDiagrams() {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("search");

  return (
    <div className="df-wrap">
      <button
        type="button"
        className={`df-toggle${open ? " is-open" : ""}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <FaProjectDiagram />
        <span>{open ? "Hide data flow diagrams" : "View data flow diagrams"}</span>
        <i className="df-caret" aria-hidden="true" />
      </button>

      {open && (
        <div className="df-shell">
          <div className="df-tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`df-tab${tab === t.id ? " is-selected" : ""}`}
                onClick={() => setTab(t.id)}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
          {tab === "search" ? <SearchFlow reduced={reduced} /> : <ArchitectureFlow reduced={reduced} />}
        </div>
      )}
    </div>
  );
}

export default DataFlowDiagrams;
