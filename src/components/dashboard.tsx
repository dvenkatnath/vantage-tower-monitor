import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  BENEFITS,
  CHAPTERS,
  FUNCTIONS,
  LINES,
  MAST_RULES,
  PERMITS,
  SITES,
  fillSpeech,
  findingsSeries,
  siteSeed,
  type CameraMode,
  type FocusId,
  type Site,
} from "@/data/intel";
import { TowerScene, type Telemetry } from "@/components/tower-scene";
import { Narrator, listVoices, pickVoice } from "@/lib/narrator";

/* ---------- icons ---------- */
function Icon({ d, size = 20 }: { d: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d}
    </svg>
  );
}
const JOB_ICONS: Record<FocusId, ReactNode> = {
  orbit: (<><circle cx="12" cy="12" r="3" /><ellipse cx="12" cy="12" rx="10" ry="4.5" /></>),
  visual: (<><path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3" /><circle cx="12" cy="12" r="3.5" /></>),
  thermal: <path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0Z" />,
  twin: (<><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z" /><path d="m4 7.5 8 4.5 8-4.5M12 12v9" /></>),
  hazard: (<><path d="M12 3 2 20h20Z" /><path d="M12 10v4M12 17h.01" /></>),
  antenna: (<><path d="M12 12v9M8 21h8" /><path d="M8.5 8.5a5 5 0 0 1 7 0M5.6 5.6a9 9 0 0 1 12.8 0" /><circle cx="12" cy="11" r="1.2" /></>),
  storm: (<><path d="M7 15a4 4 0 1 1 1-7.9A5.5 5.5 0 0 1 18.5 9 3.5 3.5 0 0 1 18 16" /><path d="m11 13-2 4h4l-2 4" /></>),
  ai: (<><rect x="5" y="5" width="14" height="14" rx="2" /><path d="M9 9h6v6H9zM9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" /></>),
  rules: (<><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6Z" /><path d="m8.5 12 2.5 2.5 4.5-5" /></>),
};
const PLAY = <path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none" />;
const PAUSE = <path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z" fill="currentColor" stroke="none" />;

/* ---------- small hooks ---------- */
function useReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduce(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  return reduce;
}
function useStored<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(initial);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("vantage." + key);
      if (raw != null) setV(JSON.parse(raw));
    } catch {}
  }, [key]);
  const set = useCallback(
    (next: T) => {
      setV(next);
      try {
        localStorage.setItem("vantage." + key, JSON.stringify(next));
      } catch {}
    },
    [key],
  );
  return [v, set] as const;
}
function useSize<T extends Element>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}
const stamp = () =>
  new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "Asia/Colombo" });

/* ---------- charts ---------- */
function TraceChart({ data, top }: { data: number[]; top: number }) {
  const [ref, { w: W, h: H }] = useSize<SVGSVGElement>();
  const max = Math.max(10, Math.ceil(top / 10) * 10 + 10);
  const L = 34, B = 18;
  const x = (i: number) => L + (i / 39) * (W - L - 4);
  const y = (v: number) => H - B - (v / max) * (H - B - 6);
  const pts = data.map((v, i) => [x(i + 40 - data.length), y(v)] as const);
  return (
    <svg ref={ref} role="img" aria-label="Live altitude trace">
      {W > 0 && (
        <>
          {[0, max / 2, max].map((v) => (
            <g key={v}>
              <line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="var(--line)" />
              <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--faint)">{v}</text>
            </g>
          ))}
          <line x1={L} x2={W} y1={y(top)} y2={y(top)} stroke="var(--alarm)" strokeDasharray="4 4" />
          <text x={W - 4} y={y(top) - 6} textAnchor="end" fontSize="12" fill="var(--alarm)">Mast top {top} m</text>
          {pts.length > 1 && (
            <>
              <path d={`M${pts[0][0]},${H - B} L${pts.map((p) => p.join(",")).join(" L")} L${pts[pts.length - 1][0]},${H - B}Z`} fill="var(--signal)" opacity={0.16} />
              <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--signal)" strokeWidth={2.2} strokeLinejoin="round" />
              <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={4.5} fill="var(--signal)" />
            </>
          )}
        </>
      )}
    </svg>
  );
}

const YCOL = [
  ["corrosion", "Corrosion", "var(--alarm)"],
  ["hardware", "Hardware", "var(--signal)"],
  ["thermal", "Thermal", "var(--amber)"],
  ["alignment", "Alignment", "var(--cyan)"],
] as const;

function YearChart({ seed }: { seed: number }) {
  const [ref, { w: W, h: H }] = useSize<SVGSVGElement>();
  const data = useMemo(() => findingsSeries(seed), [seed]);
  const max = Math.ceil(Math.max(...data.map((d) => d.corrosion + d.hardware + d.thermal + d.alignment)) / 5) * 5;
  const L = 28, B = 22, bw = (W - L) / 12;
  const y = (v: number) => H - B - (v / max) * (H - B - 6);
  return (
    <svg ref={ref} role="img" aria-label="Findings per month">
      {W > 0 &&
        [0, max / 2, max].map((v) => (
          <g key={v}>
            <line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--faint)">{v}</text>
          </g>
        ))}
      {W > 0 &&
        data.map((d, i) => {
          let acc = 0;
          const x = L + i * bw + bw * 0.18, w = bw * 0.64;
          return (
            <g key={d.month}>
              {YCOL.map(([k, n, c]) => {
                const v = d[k];
                if (!v) return null;
                const r = <rect key={k} x={x} y={y(acc + v)} width={w} height={y(acc) - y(acc + v) - 1} fill={c} rx={2}><title>{`${d.month} · ${n}: ${v}`}</title></rect>;
                acc += v;
                return r;
              })}
              {(W > 520 || i % 2 === 0) && (
                <text x={x + w / 2} y={H - 5} textAnchor="middle" fontSize="12" fill="var(--faint)">{W > 520 ? d.month : d.month[0]}</text>
              )}
            </g>
          );
        })}
    </svg>
  );
}

function Bar({ label, v, max, unit, color }: { label: string; v: number; max: number; unit: string; color: string }) {
  return (
    <div className="bar-row">
      <span>{label}</span>
      <div className="track"><div className="fill" style={{ width: `${(v / max) * 100}%`, background: color }} /></div>
      <span className="v">{v}{unit}</span>
    </div>
  );
}

/* ---------- main ---------- */
type Own = Partial<Pick<Site, "climbMin" | "droneMin" | "climbCost" | "droneCost">>;
const TEL: [keyof Telemetry, string, (v: number) => string][] = [
  ["altM", "Altitude", (v) => v.toFixed(1) + " m"],
  ["rangeM", "Standoff", (v) => Math.max(0, v).toFixed(1) + " m"],
  ["heading", "Heading", (v) => v.toFixed(0).padStart(3, "0") + "°"],
  ["gimbal", "Gimbal", (v) => v.toFixed(0) + "°"],
  ["wind", "Wind", (v) => v.toFixed(1) + " m/s"],
  ["battery", "Battery", (v) => v.toFixed(0) + "%"],
  ["photos", "Frames", (v) => String(v)],
];

export function Dashboard() {
  const reduce = useReducedMotion();
  const [siteId, setSiteId] = useStored("site", SITES[0].id);
  const [voiceOn, setVoiceOn] = useStored("voice", true);
  const [rate, setRate] = useStored("rate", 1);
  const [voiceURI, setVoiceURI] = useStored("voiceURI", "");
  const [own, setOwn] = useStored<Record<string, Own>>("own", {});
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [word, setWord] = useState(-1);
  const [done, setDone] = useState(false);
  const [cam, setCam] = useState<CameraMode>("orbit");
  const [tel, setTel] = useState<Telemetry | null>(null);
  const [trace, setTrace] = useState<number[]>([]);
  const [log, setLog] = useState<{ id: number; t: string; text: string }[]>([]);
  const [clock, setClock] = useState("");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const narrator = useRef<Narrator | null>(null);
  const lastTrace = useRef(0);
  const logSeq = useRef(0);

  const base = SITES.find((s) => s.id === siteId) ?? SITES[0];
  const site: Site = useMemo(() => ({ ...base, ...(own[base.id] ?? {}) }), [base, own]);
  const chapter = CHAPTERS[index];
  const fn = FUNCTIONS.find((f) => f.id === chapter.focus) ?? FUNCTIONS[0];
  const speech = fillSpeech(chapter.speak, site);
  const words = speech.split(/\s+/);
  const ranges = useMemo(() => {
    const out: [number, number][] = [];
    let w = 0;
    (speech.match(/[^.!?]+[.!?]+|\S[^.!?]*$/g) ?? [speech]).forEach((t) => {
      const n = t.trim().split(/\s+/).length;
      out.push([w, w + n]);
      w += n;
    });
    return out;
  }, [speech]);
  const [s0, s1] = ranges.find(([a, b]) => word >= a && word < b) ?? ranges[ranges.length - 1] ?? [0, words.length];

  useEffect(() => {
    narrator.current = new Narrator();
    const tick = () => setClock(stamp());
    tick();
    const id = window.setInterval(tick, 1000);
    const fill = () => setVoices(listVoices());
    fill();
    window.speechSynthesis?.addEventListener?.("voiceschanged", fill);
    return () => {
      window.clearInterval(id);
      window.speechSynthesis?.removeEventListener?.("voiceschanged", fill);
      narrator.current?.stop();
    };
  }, []);

  // narration: restart whenever the chapter, site or voice settings change while playing
  useEffect(() => {
    const n = narrator.current;
    if (!n) return;
    if (!playing) {
      n.stop();
      return;
    }
    setDone(false);
    n.start(speech, {
      voiceOn,
      rate,
      voiceURI,
      onWord: setWord,
      onDone: () => {
        if (index >= CHAPTERS.length - 1) {
          setPlaying(false);
          setDone(true);
        } else window.setTimeout(() => setIndex((i) => Math.min(CHAPTERS.length - 1, i + 1)), 700);
      },
    });
    return () => n.stop();
  }, [playing, index, speech, voiceOn, rate, voiceURI]);

  // sortie log follows the job and the site
  useEffect(() => {
    const pool = LINES[chapter.focus];
    const text = pool[logSeq.current++ % pool.length];
    setLog((prev) => [{ id: logSeq.current, t: stamp(), text: `${site.name}: ${text}` }, ...prev].slice(0, 6));
  }, [chapter.focus, site.name]);

  useEffect(() => setTrace([]), [siteId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, select, textarea") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === " " && !t.closest("button")) {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === "ArrowRight") setIndex((i) => Math.min(CHAPTERS.length - 1, i + 1));
      else if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const onTelemetry = useCallback((t: Telemetry) => {
    setTel(t);
    const now = performance.now();
    if (now - lastTrace.current > 500) {
      lastTrace.current = now;
      setTrace((prev) => [...prev, t.altM].slice(-40));
    }
  }, []);

  const goTo = (i: number) => {
    setWord(-1);
    setIndex(Math.max(0, Math.min(CHAPTERS.length - 1, i)));
  };

  const savedMin = site.climbMin - site.droneMin;
  const savedPct = Math.round(100 - (site.droneCost / site.climbCost) * 100);
  const maxM = Math.max(site.climbMin, site.droneMin);
  const maxC = Math.max(site.climbCost, site.droneCost);
  const ownSite = own[base.id] ?? {};
  const currentVoice = voices.length ? pickVoice(voiceURI) : null;

  function applyOwn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const val = (k: string, d: number) => {
      const v = parseFloat(String(f.get(k) ?? ""));
      return v > 0 ? v : d;
    };
    setOwn({ ...own, [base.id]: { climbMin: val("cm", base.climbMin), droneMin: val("dm", base.droneMin), climbCost: val("cc", base.climbCost), droneCost: val("dc", base.droneCost) } });
  }

  return (
    <main className="shell">
      <header className="top">
        <div className="brand">
          <svg className="logo" viewBox="0 0 40 40" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#171b1f" />
            <path d="M20 7 13 33M20 7l7 26M15 25h10M16.5 19h7" stroke="#c4ccd3" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <circle cx="20" cy="7" r="2.6" fill="#ff2a1a" />
            <circle cx="30" cy="15" r="3" fill="#ff6a3d" />
          </svg>
          <div>
            <h1>Vantage</h1>
            <p>Drone inspection of telecom towers, narrated, across five Sri Lankan sites</p>
          </div>
        </div>
        <div className="clock">
          <span className="live" aria-hidden="true" />
          <span>{clock ? `${clock} SLST · Sri Lanka` : "SLST"}</span>
        </div>
      </header>

      <nav className="sites" aria-label="Sites">
        {SITES.map((s) => (
          <button key={s.id} type="button" className="site" aria-pressed={s.id === site.id} onClick={() => setSiteId(s.id)}>
            <b>{s.name}</b>
            <small>{s.kind} · {s.heightM} m</small>
          </button>
        ))}
      </nav>

      <section className="hero">
        <div className="stage-card">
          <div className="stage">
            <TowerScene focus={chapter.focus} cameraMode={cam} site={site} reduce={reduce} onTelemetry={onTelemetry} />
            <div className="chip"><i />{site.name} · {site.kind} · {site.heightM} m</div>
            <div className="mode-tag">{fn.label}</div>
            <div className="cams" role="group" aria-label="Camera">
              {(["orbit", "crown", "bay", "chase"] as const).map((c) => (
                <button key={c} type="button" aria-pressed={cam === c} onClick={() => setCam(c)}>
                  {c[0].toUpperCase() + c.slice(1)}
                </button>
              ))}
            </div>
            <p className="caption" aria-live="polite" hidden={!playing && !done}>
              {done
                ? "Briefing complete. Pick a site and play it again, or jump to any job."
                : words.slice(s0, s1).map((w, k) => {
                    const i = s0 + k;
                    return <span key={i} className={`w${i < word ? " on" : ""}${i === word ? " now" : ""}`}>{w} </span>;
                  })}
            </p>
          </div>
          <div className="telemetry">
            {TEL.map(([k, n, f]) => (
              <div key={k}>
                <span>{n}</span>
                <strong>{tel ? f(tel[k]) : "–"}</strong>
              </div>
            ))}
          </div>
          <div className="transport">
            <button type="button" className="play" aria-label={playing ? "Pause briefing" : "Play briefing"} onClick={() => setPlaying((p) => !p)}>
              <Icon d={playing ? PAUSE : PLAY} size={22} />
            </button>
            <button type="button" className="ibtn" aria-label="Previous chapter" disabled={index === 0} onClick={() => goTo(index - 1)}>
              <Icon d={<path d="M18 6 10 12l8 6V6ZM6 6v12" />} size={18} />
            </button>
            <button type="button" className="ibtn" aria-label="Next chapter" disabled={index === CHAPTERS.length - 1} onClick={() => goTo(index + 1)}>
              <Icon d={<path d="m6 6 8 6-8 6V6ZM18 6v12" />} size={18} />
            </button>
            <div className="scrub" role="group" aria-label="Chapters">
              {CHAPTERS.map((c, i) => (
                <button key={c.title} type="button" className={i < index ? "done" : ""} aria-current={i === index} aria-label={`Chapter ${i + 1}: ${c.title}`} onClick={() => goTo(i)}>
                  <i style={{ width: i < index ? "100%" : i === index && playing ? `${Math.min(100, ((word + 1) / words.length) * 100)}%` : "0" }} />
                </button>
              ))}
            </div>
            <button type="button" className="ibtn" aria-pressed={voiceOn} aria-label={voiceOn ? "Voice on" : "Voice off"} onClick={() => setVoiceOn(!voiceOn)}>
              <Icon
                size={18}
                d={voiceOn ? (<><path d="M4 9v6h4l5 4V5L8 9Z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></>) : (<><path d="M4 9v6h4l5 4V5L8 9Z" /><path d="m17 9 5 6M22 9l-5 6" /></>)}
              />
            </button>
            <select className="sel" aria-label="Speaking speed" value={String(rate)} onChange={(e) => setRate(+e.target.value)}>
              {[0.9, 1, 1.15, 1.3].map((r) => (
                <option key={r} value={String(r)}>{r}×</option>
              ))}
            </select>
            {voices.length > 0 && (
              <select className="sel voice" aria-label="Narrator voice" value={currentVoice?.voiceURI ?? ""} onChange={(e) => setVoiceURI(e.target.value)}>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>{v.name.replace(/^(Microsoft|Google)\s*/, "")} ({v.lang})</option>
                ))}
              </select>
            )}
          </div>
        </div>

        <aside className="brief">
          <article className="card">
            <p className="eyebrow">Chapter {index + 1} of {CHAPTERS.length} · {chapter.kicker}</p>
            <h2>{chapter.title}</h2>
            <p className="body">{chapter.body}</p>
            <ul className="finds">
              {fn.finds.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </article>
          <div className="card jobs" role="group" aria-label="Jump to a job">
            {FUNCTIONS.map((f) => (
              <button key={f.id} type="button" className="job" aria-pressed={f.id === chapter.focus} onClick={() => goTo(CHAPTERS.findIndex((c) => c.focus === f.id))}>
                <Icon d={JOB_ICONS[f.id]} />
                <span><b>{f.label}</b><small>{f.hint}</small></span>
              </button>
            ))}
          </div>
        </aside>
      </section>

      <section className="section" aria-labelledby="case-h">
        <h2 id="case-h">The case for flying {site.name}</h2>
        <p className="lede">
          A {site.heightM} metre {site.kind.toLowerCase()} {site.setting}. One flight replaces most of a climbing shift, and the record it leaves can be compared with the next one.
        </p>
        <div className="kpis">
          <article className="card kpi hl"><span>Time returned</span><strong>{savedMin} min</strong><em>Climb {site.climbMin} min, flight about {site.droneMin}</em></article>
          <article className="card kpi hl"><span>Cost below a climb</span><strong>{savedPct}%</strong><em>On a 100-point climb index</em></article>
          <article className="card kpi"><span>This mast</span><strong>{site.heightM} m</strong><em>{site.kind}</em></article>
          <article className="card kpi"><span>Frames this flight</span><strong>{tel?.photos ?? 0}</strong><em>Counting while the camera is on the steel</em></article>
        </div>
        <div className="grid2">
          <article className="card">
            <h3>Time on one mast</h3>
            <p className="sub">Minutes on site. A climb is most of a shift; the flight is not.</p>
            <div className="bars">
              <Bar label="Climb" v={site.climbMin} max={maxM} unit=" min" color="var(--faint)" />
              <Bar label="Drone" v={site.droneMin} max={maxM} unit=" min" color="var(--signal)" />
            </div>
            <h3 style={{ marginTop: 20 }}>Cost of one inspection</h3>
            <p className="sub">Index, climb = 100. Crew, gear, travel and return visits included.</p>
            <div className="bars">
              <Bar label="Climb" v={site.climbCost} max={maxC} unit="" color="var(--faint)" />
              <Bar label="Drone" v={site.droneCost} max={maxC} unit="" color="var(--signal)" />
            </div>
          </article>
          <article className="card">
            <h3>Where the gain sits</h3>
            <p className="sub">Relative gain over a climbed inspection, from published field ranges.</p>
            <div className="meters">
              {BENEFITS.map((b) => (
                <div className="meter" key={b.axis}>
                  <span>{b.axis}</span>
                  <div className="track"><div className="fill" style={{ width: `${b.score}%` }} /></div>
                  <span className="v">{b.score}</span>
                  <span className="meter-note">{b.note}</span>
                </div>
              ))}
            </div>
          </article>
          <article className="card">
            <h3>Live altitude</h3>
            <p className="sub">Metres above the tower foot, last 40 readings. Change the job and the height follows.</p>
            <div className="fig" style={{ minHeight: 200 }}><TraceChart data={trace} top={site.heightM} /></div>
          </article>
          <article className="card">
            <h3>A year of findings</h3>
            <p className="sub">Illustrative monthly counts for {site.name}. Switch sites to shift the pattern.</p>
            <div className="fig" style={{ minHeight: 200 }}><YearChart seed={siteSeed(site.id)} /></div>
            <div className="legend">
              {YCOL.map(([k, n, c]) => <span key={k}><i style={{ background: c }} />{n}</span>)}
            </div>
          </article>
        </div>
      </section>

      <section className="section" aria-labelledby="rules-h">
        <h2 id="rules-h">Cleared to fly, built to share</h2>
        <p className="lede">The mast answers to TRCSL. The aircraft answers to CAASL. This is a public-source summary, not legal advice.</p>
        <div className="grid2">
          <article className="card">
            <h3>Before the drone flies at {site.name}</h3>
            <p className="sub">CAASL Implementing Standard SLCAIS 053 and the Civil Aviation Act No. 14 of 2010.</p>
            <ol className="steps">
              {PERMITS.map((p, i) => (
                <li key={p.what} className={i === 3 && site.noObjection ? "flag" : ""}>
                  <span className="when">{p.when}</span>
                  <div><b>{p.what}</b><p>{p.detail}</p></div>
                </li>
              ))}
            </ol>
            <p className="airnote">{site.air}</p>
          </article>
          <article className="card">
            <h3>What TRCSL expects of this mast</h3>
            <p className="sub">2017 antenna structure guideline and Infrastructure Sharing Regulations No. 1 of 2024.</p>
            <ul className="checks">
              {MAST_RULES.filter((r) => r.test(site)).map((r) => (
                <li key={r.rule}>
                  <span className="tick"><Icon d={<path d="m5 12.5 4.5 4.5L19 7.5" />} size={16} /></span>
                  <div><b>{r.rule}</b><p>{r.detail}</p></div>
                </li>
              ))}
            </ul>
            <p className="sources">
              Sources: <a href="https://www.trc.gov.lk" target="_blank" rel="noopener noreferrer">TRCSL</a> ·{" "}
              <a href="https://portal.caa.lk/drone/" target="_blank" rel="noopener noreferrer">CAASL drone portal</a> · Gazette Extraordinary No. 2396/32 (7 August 2024)
            </p>
          </article>
        </div>
      </section>

      <section className="section" aria-labelledby="log-h">
        <h2 id="log-h">Sortie notes</h2>
        <article className="card">
          <ul className="log">
            {log.map((l) => (
              <li key={l.id}><time>{l.t}</time><p>{l.text}</p></li>
            ))}
          </ul>
          <details className="own">
            <summary>Use your own figures for this site</summary>
            <form key={base.id + JSON.stringify(ownSite)} onSubmit={applyOwn}>
              <label>Climb, minutes<input name="cm" type="number" min="1" inputMode="numeric" defaultValue={ownSite.climbMin ?? ""} placeholder={String(base.climbMin)} /></label>
              <label>Drone, minutes<input name="dm" type="number" min="1" inputMode="numeric" defaultValue={ownSite.droneMin ?? ""} placeholder={String(base.droneMin)} /></label>
              <label>Climb cost index<input name="cc" type="number" min="1" inputMode="numeric" defaultValue={ownSite.climbCost ?? ""} placeholder={String(base.climbCost)} /></label>
              <label>Drone cost index<input name="dc" type="number" min="1" inputMode="numeric" defaultValue={ownSite.droneCost ?? ""} placeholder={String(base.droneCost)} /></label>
              <div className="row">
                <button type="submit">Apply</button>
                <button type="button" onClick={() => { const next = { ...own }; delete next[base.id]; setOwn(next); }}>Reset to sample</button>
              </div>
            </form>
          </details>
        </article>
        <p className="foot">
          Sample figures follow published ranges for drone tower work: often about half the cost of a climb, sometimes less, and minutes on site instead of a shift. Findings, telemetry and the log are a demonstration, not a live network feed.
        </p>
      </section>
    </main>
  );
}
