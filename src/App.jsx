import { useState, useEffect, useRef, useCallback, useMemo } from "react";

// ═══════════════════════════════════════════════════════════════════
// DATOS MAESTROS
// ═══════════════════════════════════════════════════════════════════
const PROGRAMS = {
  ingles: {
    label: "Inglés",
    flag: "🇬🇧",
    color: "#1d4ed8",
    bg: "#eff6ff",
    border: "#bfdbfe",
    modalities: {
      regular:       { label: "Regular",       weeks: 16, hours: 48, color: "#1d4ed8" },
      express:       { label: "Express",       weeks: 8,  hours: 24, color: "#d97706" },
      super_express: { label: "Super Express", weeks: 4,  hours: 16, color: "#dc2626" },
    },
  },
  portugues: {
    label: "Portugués",
    flag: "🇧🇷",
    color: "#065f46",
    bg: "#ecfdf5",
    border: "#a7f3d0",
    modalities: {
      basico:     { label: "Básico",     weeks: 8, hours: 24, color: "#065f46" },
      intermedio: { label: "Intermedio", weeks: 8, hours: 24, color: "#047857" },
      avanzado:   { label: "Avanzado",   weeks: 8, hours: 24, color: "#059669" },
    },
  },
  italiano: {
    label: "Italiano",
    flag: "🇮🇹",
    color: "#9a3412",
    bg: "#fff7ed",
    border: "#fed7aa",
    modalities: {
      basico: { label: "Básico", weeks: 8, hours: 24, color: "#9a3412" },
    },
  },
};

const ALL_MODALITIES = Object.values(PROGRAMS).flatMap(p => Object.values(p.modalities));

const TURNS = [
  { id: "manana",  label: "Mañana",  range: "07:00 – 12:00", icon: "🌅" },
  { id: "tarde",   label: "Tarde",   range: "12:00 – 18:00", icon: "☀️" },
  { id: "noche",   label: "Noche",   range: "18:00 – 21:00", icon: "🌙" },
];

// TIME_SLOTS usados solo en disponibilidad de docentes
const TIME_SLOTS = ["07:00","07:30","08:00","08:30","09:00","09:30","10:00","10:30","11:00","11:30","12:00","12:30","13:00","13:30","14:00","14:30","15:00","15:30","16:00","16:30","17:00","17:30","18:00","18:30","19:00","19:30","20:00","20:30","21:00","21:30","22:00","22:30","23:00"];

const DAYS_FULL  = ["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
const DAYS_SHORT = ["Lu","Ma","Mi","Ju","Vi","Sá","Do"];

const UNAVAIL_REASONS = [
  "Viaje / Salida del país",
  "Capacitación / Estudio",
  "Compromiso personal",
  "Salud / Descanso médico",
  "Otro",
];

// ═══════════════════════════════════════════════════════════════════
// UTILIDADES
// ═══════════════════════════════════════════════════════════════════
const TODAY      = new Date();
const fmtDate    = d => d instanceof Date ? d.toISOString().split("T")[0] : d;
const parseDate  = s => new Date(s + "T00:00:00");
const daysLeft   = s => Math.ceil((parseDate(s) - TODAY) / 86400000);
const uid        = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const fmtDisplay = s => s ? parseDate(s).toLocaleDateString("es-PE", { day:"2-digit", month:"short", year:"numeric" }) : "—";
const countBy    = (arr, fn) => arr.reduce((a, r) => { const k = fn(r); a[k] = (a[k]||0)+1; return a; }, {});

const getProgram = (pid, mid) => {
  const p = PROGRAMS[pid];
  if (!p) return null;
  return { ...p, modality: p.modalities[mid] };
};

const getStatus = (c) => {
  const s = parseDate(c.startDate), e = parseDate(c.endDate);
  if (TODAY < s) return { label: "Próximo",    color: "#7c3aed", bg: "#f5f3ff", dot: "#a78bfa" };
  if (TODAY > e) return { label: "Finalizado", color: "#64748b", bg: "#f1f5f9", dot: "#94a3b8" };
  if (daysLeft(c.endDate) <= 7) return { label: "⚠ Por cerrar", color: "#dc2626", bg: "#fef2f2", dot: "#f87171" };
  return { label: "Activo",     color: "#059669", bg: "#f0fdf4", dot: "#34d399" };
};

const toMin = (t) => { if(!t) return 0; const [h,m] = t.split(":").map(Number); return h*60+(m||0); };
const getTurn = (time) => {
  const h = toMin(time) / 60;
  if (h < 12) return "manana";
  if (h < 18) return "tarde";
  return "noche";
};

// Persistencia
const load = (key, def) => { try { return JSON.parse(localStorage.getItem(key)) || def; } catch { return def; } };
const save = (key, val) => { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} };

// ═══════════════════════════════════════════════════════════════════
// COMPONENTES BASE
// ═══════════════════════════════════════════════════════════════════
const css = {
  card:    { background:"#fff", borderRadius:16, border:"1px solid #e8edf5", boxShadow:"0 1px 4px rgba(0,0,0,0.05)" },
  input:   { padding:"10px 14px", borderRadius:10, border:"1.5px solid #e2e8f0", fontSize:13, outline:"none", background:"#fff", width:"100%", boxSizing:"border-box", fontFamily:"inherit", transition:"border-color 0.15s" },
  label:   { fontSize:10, fontWeight:800, color:"#64748b", letterSpacing:"0.8px", display:"block", marginBottom:5 },
};

const Card = ({ children, style={}, onClick }) => (
  <div style={{ ...css.card, padding:20, ...style }} onClick={onClick}>{children}</div>
);

const BTNS = {
  primary: { background:"#1e3a5f", color:"#fff" },
  accent:  { background:"#f59e0b", color:"#fff" },
  danger:  { background:"#fef2f2", color:"#dc2626", border:"1px solid #fecaca" },
  ghost:   { background:"#f8fafc", color:"#475569", border:"1px solid #e2e8f0" },
  success: { background:"#f0fdf4", color:"#059669", border:"1px solid #bbf7d0" },
  teal:    { background:"#0f766e", color:"#fff" },
  purple:  { background:"#7c3aed", color:"#fff" },
};

const Btn = ({ children, onClick, variant="primary", style={}, disabled=false, sm=false }) => (
  <button onClick={onClick} disabled={disabled} style={{
    padding: sm ? "6px 12px" : "9px 18px",
    borderRadius: sm ? 7 : 10, border:"none",
    cursor: disabled ? "not-allowed" : "pointer",
    fontWeight:700, fontSize: sm ? 11 : 12,
    display:"inline-flex", alignItems:"center", gap:6,
    opacity: disabled ? 0.5 : 1, transition:"all 0.15s",
    letterSpacing:"0.3px", fontFamily:"inherit",
    ...BTNS[variant], ...style,
  }}>{children}</button>
);

const Badge = ({ label, color, bg, border, dot }) => (
  <span style={{ fontSize:10, fontWeight:700, padding:"3px 9px", borderRadius:99, color, background:bg||"#f1f5f9", border:`1px solid ${border||bg||"#e2e8f0"}`, letterSpacing:"0.3px", display:"inline-flex", alignItems:"center", gap:5 }}>
    {dot && <span style={{ width:6, height:6, borderRadius:"50%", background:dot, display:"inline-block" }} />}
    {label}
  </span>
);

const Field = ({ label, children, error, hint }) => (
  <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
    <label style={css.label}>{label}</label>
    {children}
    {error && <span style={{ fontSize:10, color:"#dc2626", fontWeight:600 }}>{error}</span>}
    {hint  && <span style={{ fontSize:10, color:"#94a3b8" }}>{hint}</span>}
  </div>
);

const Inp = ({ value, onChange, ...p }) => (
  <input value={value} onChange={onChange} style={css.input} {...p}
    onFocus={e => e.target.style.borderColor="#3b82f6"}
    onBlur={e => e.target.style.borderColor="#e2e8f0"}
  />
);

const Sel = ({ value, onChange, children, ...p }) => (
  <select value={value} onChange={onChange} style={{ ...css.input, appearance:"none", cursor:"pointer", backgroundImage:"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%2394a3b8' d='M6 8L1 3h10z'/%3E%3C/svg%3E\")", backgroundRepeat:"no-repeat", backgroundPosition:"right 12px center", paddingRight:32 }} {...p}
    onFocus={e => e.target.style.borderColor="#3b82f6"}
    onBlur={e => e.target.style.borderColor="#e2e8f0"}
  >{children}</select>
);

const StatCard = ({ label, value, sub, color, icon }) => (
  <Card style={{ borderLeft:`4px solid ${color}`, padding:"18px 20px" }}>
    <div style={{ display:"flex", justifyContent:"space-between" }}>
      <div>
        <div style={{ fontSize:9, fontWeight:800, color:"#94a3b8", letterSpacing:"1px", marginBottom:6 }}>{label}</div>
        <div style={{ fontSize:34, fontWeight:900, color:"#0f172a", lineHeight:1 }}>{value}</div>
        {sub && <div style={{ fontSize:10, color:"#94a3b8", marginTop:5 }}>{sub}</div>}
      </div>
      <div style={{ fontSize:28, opacity:0.15 }}>{icon}</div>
    </div>
  </Card>
);

const Divider = ({ label }) => (
  <div style={{ display:"flex", alignItems:"center", gap:10, margin:"4px 0" }}>
    <div style={{ flex:1, height:1, background:"#f1f5f9" }} />
    {label && <span style={{ fontSize:9, fontWeight:800, color:"#cbd5e1", letterSpacing:"1px" }}>{label}</span>}
    <div style={{ flex:1, height:1, background:"#f1f5f9" }} />
  </div>
);

// ═══════════════════════════════════════════════════════════════════
// DAYS SELECTOR
// ═══════════════════════════════════════════════════════════════════
const DayPicker = ({ value, onChange }) => (
  <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
    {DAYS_FULL.map((d, i) => {
      const v = i + 1, on = value.includes(v);
      return (
        <button key={d} type="button" onClick={() => onChange(on ? value.filter(x=>x!==v) : [...value, v].sort())}
          style={{ padding:"6px 11px", borderRadius:8, border:`1.5px solid ${on?"#2563eb":"#e2e8f0"}`,
            background:on?"#eff6ff":"#fff", color:on?"#1d4ed8":"#94a3b8",
            fontWeight:700, fontSize:11, cursor:"pointer", transition:"all 0.15s" }}>
          {DAYS_SHORT[i]}
        </button>
      );
    })}
  </div>
);

// ═══════════════════════════════════════════════════════════════════
// MODAL BASE
// ═══════════════════════════════════════════════════════════════════
const Modal = ({ title, onClose, children, width=480 }) => (
  <div onClick={onClose} style={{ position:"fixed", inset:0, background:"rgba(15,23,42,0.72)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:2000, padding:20 }}>
    <div onClick={e=>e.stopPropagation()} style={{ ...css.card, width, maxHeight:"92vh", overflowY:"auto", padding:28, display:"grid", gap:20 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <h3 style={{ margin:0, fontWeight:900, fontSize:20, color:"#0f172a", fontFamily:"'Syne', sans-serif" }}>{title}</h3>
        <button onClick={onClose} style={{ background:"none", border:"none", cursor:"pointer", fontSize:20, color:"#94a3b8", lineHeight:1 }}>✕</button>
      </div>
      {children}
    </div>
  </div>
);

// ═══════════════════════════════════════════════════════════════════
// SECTION HEADER
// ═══════════════════════════════════════════════════════════════════
const SectionHeader = ({ title, sub, children }) => (
  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end", flexWrap:"wrap", gap:12, marginBottom:24 }}>
    <div>
      <h2 style={{ margin:0, fontFamily:"'Syne', sans-serif", fontWeight:800, fontSize:24, color:"#0f172a" }}>{title}</h2>
      {sub && <p style={{ margin:"4px 0 0", fontSize:12, color:"#94a3b8" }}>{sub}</p>}
    </div>
    <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>{children}</div>
  </div>
);

// ═══════════════════════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════════════════════
function Dashboard({ courses, teachers }) {
  const active   = useMemo(() => courses.filter(c => { const s=parseDate(c.startDate),e=parseDate(c.endDate); return TODAY>=s&&TODAY<=e; }), [courses]);
  const upcoming = courses.filter(c => parseDate(c.startDate) > TODAY);
  const finished = courses.filter(c => parseDate(c.endDate) < TODAY);
  const alerts   = active.filter(c => { const dl=daysLeft(c.endDate); return dl>=0&&dl<=7; });
  const freeT    = teachers.filter(t => !active.some(c=>c.teacherId===t.id));

  const byProg = countBy(active, c => c.programId);
  const byTurn = countBy(active, c => getTurn(c.time));

  return (
    <div style={{ display:"grid", gap:24 }}>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(170px,1fr))", gap:16 }}>
        <StatCard label="PROGRAMACIONES ACTIVAS" value={active.length}    color="#3b82f6" icon="📋" sub={`${upcoming.length} próximas`} />
        <StatCard label="DOCENTES DISPONIBLES"   value={freeT.length}    color="#10b981" icon="👨‍🏫" sub={`de ${teachers.length} registrados`} />
        <StatCard label="ALERTAS ≤7 DÍAS"         value={alerts.length}   color="#ef4444" icon="⚠️" sub="requieren atención" />
        <StatCard label="FINALIZADAS"            value={finished.length} color="#94a3b8" icon="✓"  sub="programaciones" />
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1.6fr 1fr", gap:20 }}>
        {/* Alertas */}
        <Card>
          <h4 style={{ margin:"0 0 16px", fontWeight:800, fontSize:14, color:"#0f172a" }}>⚠️ Programaciones por Cerrar (≤7 días)</h4>
          {alerts.length===0
            ? <p style={{ fontSize:12, color:"#94a3b8", margin:0 }}>✅ Sin alertas esta semana.</p>
            : alerts.map(c => {
              const t = teachers.find(x=>x.id===c.teacherId);
              const p = getProgram(c.programId, c.modalityId);
              const dl = daysLeft(c.endDate);
              return (
                <div key={c.id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"11px 14px", background:"#fef2f2", borderRadius:10, marginBottom:8, border:"1px solid #fecaca" }}>
                  <div>
                    <div style={{ fontWeight:800, fontSize:12 }}>{c.ciclo} — {p?.label} {p?.modality?.label}</div>
                    <div style={{ fontSize:10, color:"#94a3b8", marginTop:2 }}>{t?.name} · {c.time}{c.timeEnd?`–${c.timeEnd}`:""} · {DAYS_SHORT.filter((_,i)=>(c.schedule||[]).includes(i+1)).join(" ")}</div>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontWeight:900, color:"#dc2626", fontSize:18 }}>{dl}d</div>
                    <div style={{ fontSize:9, color:"#ef4444" }}>restantes</div>
                  </div>
                </div>
              );
            })
          }
        </Card>

        {/* Distribución */}
        <div style={{ display:"grid", gap:16 }}>
          <Card>
            <h4 style={{ margin:"0 0 12px", fontSize:13, fontWeight:800 }}>📚 Por Programa</h4>
            {Object.entries(PROGRAMS).map(([pid, prog]) => {
              const cnt = byProg[pid]||0;
              const pct = active.length ? Math.round((cnt/active.length)*100) : 0;
              return (
                <div key={pid} style={{ marginBottom:10 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, fontWeight:700, marginBottom:3 }}>
                    <span>{prog.flag} {prog.label}</span>
                    <span style={{ color:prog.color }}>{cnt}</span>
                  </div>
                  <div style={{ height:6, background:"#f1f5f9", borderRadius:99 }}>
                    <div style={{ height:"100%", width:`${pct}%`, background:prog.color, borderRadius:99, transition:"width 0.5s" }} />
                  </div>
                </div>
              );
            })}
          </Card>
          <Card>
            <h4 style={{ margin:"0 0 12px", fontSize:13, fontWeight:800 }}>🕐 Por Turno</h4>
            {TURNS.map(t => {
              const cnt = byTurn[t.id]||0;
              const pct = active.length ? Math.round((cnt/active.length)*100) : 0;
              return (
                <div key={t.id} style={{ marginBottom:10 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, fontWeight:700, marginBottom:3 }}>
                    <span>{t.icon} {t.label}</span><span>{cnt}</span>
                  </div>
                  <div style={{ height:6, background:"#f1f5f9", borderRadius:99 }}>
                    <div style={{ height:"100%", width:`${pct}%`, background:"#6366f1", borderRadius:99, transition:"width 0.5s" }} />
                  </div>
                </div>
              );
            })}
          </Card>
        </div>
      </div>

      {/* Docentes libres para programar */}
      <Card>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
          <h4 style={{ margin:0, fontSize:14, fontWeight:800 }}>👨‍🏫 Docentes Disponibles para Programar</h4>
          <Badge label={`${freeT.length} libres`} color="#059669" bg="#f0fdf4" dot="#34d399" />
        </div>
        {freeT.length === 0
          ? <p style={{ fontSize:12, color:"#94a3b8", margin:0 }}>Todos los docentes tienen clases activas en este momento.</p>
          : <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(220px,1fr))", gap:10 }}>
              {freeT.map(t => {
                const avBlocks = t.available?.length || 0;
                const unBlocks = t.unavailable?.filter(u => u.permanent || (u.to && parseDate(u.to) >= TODAY)).length || 0;
                const upcoming_t = courses.filter(c => c.teacherId===t.id && parseDate(c.startDate) > TODAY);
                return (
                  <div key={t.id} style={{ padding:"12px 14px", background:"#f0fdf4", border:"1.5px solid #86efac", borderRadius:12, display:"flex", gap:12, alignItems:"flex-start" }}>
                    <div style={{ width:38, height:38, borderRadius:10, background:"#059669", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontWeight:900, fontSize:16, flexShrink:0 }}>
                      {t.name.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontWeight:800, fontSize:13, color:"#0f172a", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{t.name}</div>
                      {t.specialty && <div style={{ fontSize:10, color:"#64748b", marginTop:1 }}>{t.specialty}</div>}
                      <div style={{ display:"flex", gap:5, marginTop:6, flexWrap:"wrap" }}>
                        {avBlocks > 0 && <Badge label={`🟢 ${avBlocks} disp.`} color="#059669" bg="#dcfce7" />}
                        {unBlocks > 0 && <Badge label={`🔒 ${unBlocks} bloq.`} color="#dc2626" bg="#fef2f2" />}
                        {upcoming_t.length > 0 && <Badge label={`📋 ${upcoming_t.length} próx.`} color="#7c3aed" bg="#f5f3ff" />}
                        {avBlocks === 0 && unBlocks === 0 && upcoming_t.length === 0 && <Badge label="Sin restricciones" color="#64748b" bg="#f8fafc" />}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
        }
      </Card>

      {/* Proximas programaciones */}
      {upcoming.length > 0 && (
        <Card>
          <h4 style={{ margin:"0 0 16px", fontSize:14, fontWeight:800 }}>📅 Próximas a Iniciar</h4>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(260px,1fr))", gap:12 }}>
            {upcoming.slice(0,6).map(c => {
              const t = teachers.find(x=>x.id===c.teacherId);
              const p = getProgram(c.programId, c.modalityId);
              if (!p) return null;
              return (
                <div key={c.id} style={{ padding:14, border:`1px solid ${p.border}`, borderRadius:12, background:p.bg }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                    <span style={{ fontSize:18 }}>{p.flag}</span>
                    <Badge label={p.modality.label} color={p.color} bg="#fff" border={p.border} />
                  </div>
                  <div style={{ fontWeight:800, fontSize:13, color:"#0f172a" }}>{c.ciclo} — {p.label}</div>
                  <div style={{ fontSize:11, color:"#64748b", marginTop:3 }}>{t?.name} · {c.time}</div>
                  <div style={{ fontSize:10, color:"#94a3b8", marginTop:6 }}>Inicia {fmtDisplay(c.startDate)}</div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// MODAL NUEVA / EDITAR PROGRAMACIÓN
// ═══════════════════════════════════════════════════════════════════
const EMPTY_COURSE = { programId:"ingles", modalityId:"regular", ciclo:"", curso:"1", teacherId:"", time:"08:00", timeEnd:"10:00", schedule:[1,2,3,4,5], startDate:fmtDate(TODAY), horasSemanales:2, note:"" };

function CourseModal({ initial=EMPTY_COURSE, teachers, courses, onSave, onDelete, onClose }) {
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState({});
  const isEdit = !!initial.id;

  const set = (k,v) => setF(p=>({...p,[k]:v}));

  const modalities = useMemo(() => {
    const prog = PROGRAMS[f.programId];
    return prog ? Object.entries(prog.modalities) : [];
  }, [f.programId]);

  // Si cambia el programa, resetear modalidad
  useEffect(() => {
    if (!PROGRAMS[f.programId]?.modalities[f.modalityId]) {
      set("modalityId", Object.keys(PROGRAMS[f.programId]?.modalities||{})[0]||"");
    }
  }, [f.programId]);

  // Auto-calculate suggested end date whenever program/modality/startDate change
  useEffect(() => {
    if (!f.startDate || !f.programId || !f.modalityId) return;
    const mod = PROGRAMS[f.programId]?.modalities[f.modalityId];
    if (!mod) return;
    const d = parseDate(f.startDate);
    d.setDate(d.getDate() + mod.weeks * 7);
    set("endDate", fmtDate(d));
  }, [f.startDate, f.programId, f.modalityId]);
  const endDate = f.endDate || "";

  const validate = () => {
    const e = {};
    if (!f.ciclo.trim()) e.ciclo = "Ingrese el ciclo (ej. 2025)";
    if (!/^\d{4}$/.test(f.ciclo.trim())) e.ciclo = "El ciclo debe ser 4 dígitos numéricos";
    if (!f.teacherId) e.teacherId = "Seleccione un docente";
    if (!f.time) e.time = "Seleccione hora de inicio";
    if (!f.timeEnd || toMin(f.timeEnd) <= toMin(f.time)) e.timeEnd = "La hora de fin debe ser posterior al inicio";
    if (f.schedule.length === 0) e.schedule = "Seleccione al menos un día";
    if (!f.startDate) e.startDate = "Ingrese la fecha de inicio";
    if (!f.endDate) e.endDate = "Ingrese la fecha de fin";
    if (f.endDate && f.startDate && f.endDate <= f.startDate) e.endDate = "La fecha de fin debe ser posterior al inicio";

    // Choque horario — solapamiento de rango de hora
    const clash = courses.find(c =>
      c.id !== f.id &&
      c.teacherId === f.teacherId &&
      (c.schedule||[]).some(d => f.schedule.includes(d)) &&
      parseDate(c.endDate) >= parseDate(f.startDate) &&
      parseDate(c.startDate) <= parseDate(f.endDate||endDate) &&
      toMin(f.time) < toMin(c.timeEnd||c.time) &&
      toMin(f.timeEnd||f.time) > toMin(c.time)
    );
    if (clash) e.time = `Choque: docente ya tiene clase ${clash.time}–${clash.timeEnd||""} (ciclo ${clash.ciclo})`;

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    onSave({ ...f, id: f.id || uid(), ciclo: f.ciclo.trim() });
    onClose();
  };

  const prog = PROGRAMS[f.programId];
  const mod  = prog?.modalities[f.modalityId];
  const sessionHours = Math.max(0, (toMin(f.timeEnd||"0:0") - toMin(f.time||"0:0")) / 60);
  const totalHours = mod ? sessionHours * f.schedule.length * mod.weeks : 0;

  return (
    <Modal title={isEdit ? "Editar Programación" : "Nueva Programación"} onClose={onClose} width={560}>
      {/* CICLO */}
      <Field label="CICLO LECTIVO *" error={errors.ciclo} hint="4 dígitos numéricos que identifican la programación (ej. 2025)">
        <Inp value={f.ciclo} onChange={e=>set("ciclo",e.target.value)} placeholder="2025" maxLength={4} />
      </Field>

      <Field label="NIVEL / CURSO *" hint="Curso al que corresponde esta programación">
        <Sel value={f.curso||"1"} onChange={e=>set("curso",e.target.value)}>
          {["1","2","3","4","5","6"].map(c=><option key={c} value={c}>Curso {c}</option>)}
        </Sel>
      </Field>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
        <Field label="PROGRAMA / IDIOMA *">
          <Sel value={f.programId} onChange={e=>set("programId",e.target.value)}>
            {Object.entries(PROGRAMS).map(([k,p])=><option key={k} value={k}>{p.flag} {p.label}</option>)}
          </Sel>
        </Field>
        <Field label="MODALIDAD *">
          <Sel value={f.modalityId} onChange={e=>set("modalityId",e.target.value)}>
            {modalities.map(([k,m])=><option key={k} value={k}>{m.label} ({m.weeks} sem.)</option>)}
          </Sel>
        </Field>
      </div>

      <Field label="DOCENTE *" error={errors.teacherId}>
        <Sel value={f.teacherId} onChange={e=>set("teacherId",e.target.value)}>
          <option value="">Seleccionar docente...</option>
          {teachers.map(t=><option key={t.id} value={t.id}>{t.name}{t.specialty?` — ${t.specialty}`:""}</option>)}
        </Sel>
      </Field>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:14 }}>
        <Field label="HORA INICIO *" error={errors.time}>
          <Inp type="time" value={f.time} min="07:00" max="22:59" onChange={e=>{ const v=e.target.value; set("time",v); if(toMin(f.timeEnd)<=toMin(v)){ const h=toMin(v); const newEnd=`${String(Math.floor((h+60)/60)).padStart(2,"0")}:${String((h+60)%60).padStart(2,"0")}`; set("timeEnd",newEnd); } }} />
        </Field>
        <Field label="HORA FIN *" error={errors.timeEnd} hint={(() => { const diff=(toMin(f.timeEnd)-toMin(f.time))/60; return diff>0?`${diff%1===0?diff:diff.toFixed(1)}h por sesión`:null; })()}>
          <Inp type="time" value={f.timeEnd} min={f.time} max="23:59" onChange={e=>set("timeEnd",e.target.value)} />
        </Field>
        <Field label="TURNO">
          <div style={{ ...css.input, background:"#f8fafc", color:"#64748b", display:"flex", alignItems:"center", gap:6 }}>
            {(() => { const tr=TURNS.find(t=>t.id===getTurn(f.time)); return <>{tr?.icon} {tr?.label}</>; })()}
          </div>
        </Field>
      </div>

      <Field label="DÍAS DE CLASE *" error={errors.schedule}>
        <DayPicker value={f.schedule} onChange={v=>set("schedule",v)} />
      </Field>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
        <Field label="FECHA DE INICIO *" error={errors.startDate}>
          <Inp type="date" value={f.startDate} onChange={e=>set("startDate",e.target.value)} />
        </Field>
        <Field label="FECHA DE FIN *" error={errors.endDate} hint={mod && f.startDate ? `Sugerida: ${mod.weeks} sem. desde el inicio` : "Editable manualmente"}>
          <Inp type="date" value={f.endDate||""} onChange={e=>set("endDate",e.target.value)} min={f.startDate||""} />
        </Field>
      </div>

      {/* Info resumen */}
      {mod && (
        <div style={{ padding:"12px 16px", background:"#f8fafc", borderRadius:10, border:"1px solid #e2e8f0", fontSize:11 }}>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8 }}>
            {[
              ["Duración",      `${mod.weeks} semanas`],
              ["Horas/sesión",  `${sessionHours}h`],
              ["Horas total",   `${totalHours}h`],
              ["Días/sem.",     f.schedule.length],
            ].map(([k,v])=>(
              <div key={k} style={{ textAlign:"center" }}>
                <div style={{ fontWeight:900, fontSize:15, color:"#1e3a5f" }}>{v}</div>
                <div style={{ color:"#94a3b8", marginTop:2 }}>{k}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Field label="OBSERVACIONES">
        <textarea value={f.note} onChange={e=>set("note",e.target.value)}
          style={{ ...css.input, height:60, resize:"vertical" }}
          placeholder="Notas adicionales, observaciones..." />
      </Field>

      <Divider />

      <div style={{ display:"flex", gap:10 }}>
        <Btn variant="ghost" onClick={onClose} style={{ flex:1 }}>Cancelar</Btn>
        {isEdit && onDelete && (
          <Btn variant="danger" onClick={()=>{if(window.confirm("¿Eliminar esta programación?"))onDelete(f.id);onClose();}} style={{ flex:1 }}>
            🗑 Eliminar
          </Btn>
        )}
        <Btn variant="primary" onClick={handleSave} style={{ flex:1 }}>
          {isEdit ? "💾 Guardar Cambios" : "✓ Crear Programación"}
        </Btn>
      </div>
    </Modal>
  );
}

// ═══════════════════════════════════════════════════════════════════
// PROGRAMACIONES — LISTADO
// ═══════════════════════════════════════════════════════════════════
function Schedules({ courses, setCourses, teachers }) {
  const [search, setSearch]       = useState("");
  const [fProg, setFProg]         = useState("all");
  const [fMod, setFMod]           = useState("all");
  const [fTurn, setFTurn]         = useState("all");
  const [fStatus, setFStatus]     = useState("all");
  const [sortBy, setSortBy]       = useState("start_desc");
  const [editing, setEditing]     = useState(null);
  const [showModal, setShowModal] = useState(false);

  const filtered = useMemo(() => {
    return courses
      .filter(c => {
        const t = teachers.find(x=>x.id===c.teacherId);
        const q = search.toLowerCase();
        const ok = !q || c.ciclo?.includes(q) || teachers.find(x=>x.id===c.teacherId)?.name?.toLowerCase().includes(q) || PROGRAMS[c.programId]?.label.toLowerCase().includes(q);
        const okP = fProg==="all"||c.programId===fProg;
        const okM = fMod==="all"||c.modalityId===fMod;
        const okT = fTurn==="all"||getTurn(c.time)===fTurn;
        const okS = fStatus==="all"||getStatus(c).label.includes(fStatus);
        return ok&&okP&&okM&&okT&&okS;
      })
      .sort((a,b) => {
        if (sortBy==="start_desc") return parseDate(b.startDate)-parseDate(a.startDate);
        if (sortBy==="end_asc")   return parseDate(a.endDate)-parseDate(b.endDate);
        if (sortBy==="ciclo")     return a.ciclo?.localeCompare(b.ciclo||"");
        return 0;
      });
  }, [courses, teachers, search, fProg, fMod, fTurn, fStatus, sortBy]);

  const exportCSV = () => {
    const hdrs = ["Ciclo","Programa","Modalidad","Docente","Horario","Turno","Días","Inicio","Fin","Horas Sem.","Total Horas","Estado","Observaciones"];
    const rows = filtered.map(c => {
      const t = teachers.find(x=>x.id===c.teacherId);
      const p = PROGRAMS[c.programId]; const m = p?.modalities[c.modalityId];
      const days = (c.schedule||[]).map(d=>DAYS_FULL[d-1]).join(" - ");
      const total = m ? (c.horasSemanales||3)*m.weeks : "";
      return [c.ciclo,p?.label,m?.label,t?.name,c.time,TURNS.find(x=>x.id===getTurn(c.time))?.label,days,c.startDate,c.endDate,c.horasSemanales||3,total,getStatus(c).label,c.note||""].join(",");
    });
    const blob = new Blob(["\uFEFF"+[hdrs.join(","),...rows].join("\n")],{type:"text/csv;charset=utf-8;"});
    const a = Object.assign(document.createElement("a"),{href:URL.createObjectURL(blob),download:`programaciones_${fmtDate(TODAY)}.csv`});
    a.click(); URL.revokeObjectURL(a.href);
  };

  const exportPrint = () => {
    const rows = filtered.map(c => {
      const t=teachers.find(x=>x.id===c.teacherId); const p=PROGRAMS[c.programId]; const m=p?.modalities[c.modalityId];
      const st=getStatus(c);
      return `<tr><td>${c.ciclo}</td><td>${p?.flag} ${p?.label}</td><td>${m?.label}</td><td>${t?.name||""}</td><td>${c.time}</td><td>${c.startDate}</td><td>${c.endDate}</td><td><span style="background:${st.bg};color:${st.color};padding:2px 8px;border-radius:99px;font-size:10px;font-weight:700">${st.label}</span></td></tr>`;
    }).join("");
    const w=window.open("","_blank");
    w.document.write(`<html><head><title>Programaciones</title><style>body{font-family:Arial,sans-serif;font-size:11px;margin:24px}h1{color:#1e3a5f;font-size:18px}table{width:100%;border-collapse:collapse}th{background:#1e3a5f;color:#fff;padding:8px 12px;text-align:left;font-size:10px}td{padding:8px 12px;border-bottom:1px solid #f1f5f9}tr:nth-child(even)td{background:#f8fafc}</style></head><body><h1>Programaciones — CIDIO</h1><p style="color:#64748b;font-size:11px">Generado: ${new Date().toLocaleDateString("es-PE",{day:"2-digit",month:"long",year:"numeric"})} · ${filtered.length} registros</p><table><thead><tr><th>CICLO</th><th>PROGRAMA</th><th>MODALIDAD</th><th>DOCENTE</th><th>HORARIO</th><th>INICIO</th><th>FIN</th><th>ESTADO</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    w.document.close(); setTimeout(()=>w.print(),400);
  };

  return (
    <div style={{ display:"grid", gap:20 }}>
      <SectionHeader title="Programaciones" sub={`${filtered.length} de ${courses.length} registros`}>
        <Btn variant="success" onClick={exportCSV}>⬇ CSV</Btn>
        <Btn variant="teal" onClick={exportPrint}>🖨 Imprimir</Btn>
        <Btn variant="accent" onClick={()=>setShowModal(true)}>+ Nueva</Btn>
      </SectionHeader>

      {/* Filtros */}
      <Card style={{ padding:"14px 18px" }}>
        <div style={{ display:"flex", gap:10, flexWrap:"wrap", alignItems:"center" }}>
          <Inp value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar ciclo, programa, docente..." style={{ width:260 }} />
          <Sel value={fProg}   onChange={e=>setFProg(e.target.value)}   style={{ width:140 }}>
            <option value="all">Todos los programas</option>
            {Object.entries(PROGRAMS).map(([k,p])=><option key={k} value={k}>{p.flag} {p.label}</option>)}
          </Sel>
          <Sel value={fMod}    onChange={e=>setFMod(e.target.value)}    style={{ width:150 }}>
            <option value="all">Todas las modalidades</option>
            {Object.values(PROGRAMS).flatMap(p=>Object.entries(p.modalities)).filter((v,i,a)=>a.findIndex(x=>x[0]===v[0])===i).map(([k,m])=><option key={k} value={k}>{m.label}</option>)}
          </Sel>
          <Sel value={fTurn}   onChange={e=>setFTurn(e.target.value)}   style={{ width:120 }}>
            <option value="all">Todos los turnos</option>
            {TURNS.map(t=><option key={t.id} value={t.id}>{t.icon} {t.label}</option>)}
          </Sel>
          <Sel value={fStatus} onChange={e=>setFStatus(e.target.value)} style={{ width:140 }}>
            <option value="all">Todos los estados</option>
            {["Activo","Próximo","Por cerrar","Finalizado"].map(s=><option key={s} value={s}>{s}</option>)}
          </Sel>
          <Sel value={sortBy}  onChange={e=>setSortBy(e.target.value)}  style={{ width:160 }}>
            <option value="start_desc">↓ Más recientes</option>
            <option value="end_asc">Próx. a vencer</option>
            <option value="ciclo">Por ciclo</option>
          </Sel>
        </div>
      </Card>

      {/* Tabla */}
      <Card style={{ padding:0, overflow:"hidden" }}>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
            <thead>
              <tr style={{ background:"#f8fafc", borderBottom:"2px solid #e2e8f0" }}>
                {["CICLO","PROGRAMA","MODALIDAD","DOCENTE","HORARIO","DÍAS","INICIO","FIN","ESTADO",""].map(h=>(
                  <th key={h} style={{ padding:"12px 14px", textAlign:"left", fontSize:9, fontWeight:800, color:"#64748b", letterSpacing:"0.8px", whiteSpace:"nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length===0
                ? <tr><td colSpan={10} style={{ padding:48, textAlign:"center", color:"#94a3b8", fontSize:13 }}>No se encontraron programaciones.</td></tr>
                : filtered.map(c => {
                  const t  = teachers.find(x=>x.id===c.teacherId);
                  const p  = PROGRAMS[c.programId];
                  const m  = p?.modalities[c.modalityId];
                  const st = getStatus(c);
                  const days = (c.schedule||[]).map(d=>DAYS_SHORT[d-1]).join(" ");
                  const turn = TURNS.find(x=>x.id===getTurn(c.time));
                  return (
                    <tr key={c.id} style={{ borderBottom:"1px solid #f1f5f9", cursor:"pointer" }}
                      onMouseEnter={e=>e.currentTarget.style.background="#f8fafc"}
                      onMouseLeave={e=>e.currentTarget.style.background="#fff"}
                      onClick={()=>setEditing(c)}>
                      <td style={{ padding:"12px 14px" }}>
                        <span style={{ fontWeight:900, fontSize:13, background:"#eff6ff", color:"#1d4ed8", padding:"2px 8px", borderRadius:6 }}>{c.ciclo}</span>
                        {c.curso && <span style={{ marginLeft:5, fontSize:10, fontWeight:800, background:"#f5f3ff", color:"#7c3aed", padding:"2px 7px", borderRadius:6 }}>C{c.curso}</span>}
                      </td>
                      <td style={{ padding:"12px 14px" }}>
                        <span style={{ fontSize:15, marginRight:6 }}>{p?.flag}</span>
                        <span style={{ fontWeight:700 }}>{p?.label}</span>
                      </td>
                      <td style={{ padding:"12px 14px" }}>
                        {m && <Badge label={m.label} color={p?.color} bg={p?.bg} border={p?.border} />}
                      </td>
                      <td style={{ padding:"12px 14px", color:"#475569" }}>{t?.name||<span style={{color:"#ef4444"}}>Sin asignar</span>}</td>
                      <td style={{ padding:"12px 14px", fontWeight:800, color:"#0f172a" }}>{c.time}{c.timeEnd?`–${c.timeEnd}`:""} {turn?.icon}</td>
                      <td style={{ padding:"12px 14px", fontSize:10, color:"#64748b", letterSpacing:"1px" }}>{days}</td>
                      <td style={{ padding:"12px 14px", color:"#64748b", fontSize:11 }}>{fmtDisplay(c.startDate)}</td>
                      <td style={{ padding:"12px 14px", color:"#64748b", fontSize:11 }}>{fmtDisplay(c.endDate)}</td>
                      <td style={{ padding:"12px 14px" }}><Badge {...st} /></td>
                      <td style={{ padding:"12px 14px" }} onClick={e=>e.stopPropagation()}>
                        <Btn sm variant="ghost" onClick={()=>setEditing(c)}>✏️</Btn>
                      </td>
                    </tr>
                  );
                })
              }
            </tbody>
          </table>
        </div>
      </Card>

      {(showModal || editing) && (
        <CourseModal
          initial={editing || EMPTY_COURSE}
          teachers={teachers}
          courses={courses}
          onSave={c => {
            setCourses(prev => editing ? prev.map(x=>x.id===c.id?c:x) : [c,...prev]);
            setEditing(null); setShowModal(false);
          }}
          onDelete={id => { setCourses(prev=>prev.filter(x=>x.id!==id)); setEditing(null); }}
          onClose={()=>{ setEditing(null); setShowModal(false); }}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// DOCENTES
// ═══════════════════════════════════════════════════════════════════
const EMPTY_TEACHER = { name:"", specialty:"", email:"", phone:"", available:[], unavailable:[] };

function TeacherModal({ initial=EMPTY_TEACHER, courses, onSave, onDelete, onClose }) {
  const [f, setF]   = useState(initial);
  const [errors, setErrors] = useState({});
  const [avTab, setAvTab] = useState("available"); // available | unavailable
  const isEdit = !!initial.id;

  const set = (k,v) => setF(p=>({...p,[k]:v}));

  // Horas disponibles
  const addAvail = () => setF(p=>({...p, available:[...p.available, {id:uid(), days:[1,2,3,4,5], startTime:"08:00", endTime:"12:00", note:""}]}));
  const updAvail = (id,k,v) => setF(p=>({...p, available:p.available.map(a=>a.id===id?{...a,[k]:v}:a)}));
  const delAvail = (id) => setF(p=>({...p, available:p.available.filter(a=>a.id!==id)}));

  // Horas no disponibles (improgramables)
  const addUnavail = () => setF(p=>({...p, unavailable:[...p.unavailable, {id:uid(), days:[1,2,3,4,5], startTime:"08:00", endTime:"12:00", reason:"Compromiso personal", from:"", to:"", permanent:false}]}));
  const updUnavail = (id,k,v) => setF(p=>({...p, unavailable:p.unavailable.map(a=>a.id===id?{...a,[k]:v}:a)}));
  const delUnavail = (id) => setF(p=>({...p, unavailable:p.unavailable.filter(a=>a.id!==id)}));

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = "El nombre es requerido";
    setErrors(e);
    return Object.keys(e).length===0;
  };

  const handleSave = () => {
    if (!validate()) return;
    onSave({ ...f, id:f.id||uid() });
    onClose();
  };

  const activeCourses = courses.filter(c=>{
    const s=parseDate(c.startDate),e=parseDate(c.endDate);
    return c.teacherId===f.id && TODAY>=s && TODAY<=e;
  });

  return (
    <Modal title={isEdit?"Editar Docente":"Nuevo Docente"} onClose={onClose} width={580}>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
        <Field label="NOMBRE COMPLETO *" error={errors.name} style={{ gridColumn:"span 2" }}>
          <Inp value={f.name} onChange={e=>set("name",e.target.value)} placeholder="Ej. María Fernández" />
        </Field>
        <Field label="ESPECIALIDAD / IDIOMA">
          <Inp value={f.specialty} onChange={e=>set("specialty",e.target.value)} placeholder="Inglés, Portugués..." />
        </Field>
        <Field label="CORREO ELECTRÓNICO">
          <Inp type="email" value={f.email} onChange={e=>set("email",e.target.value)} placeholder="docente@centro.edu" />
        </Field>
        <Field label="TELÉFONO">
          <Inp value={f.phone} onChange={e=>set("phone",e.target.value)} placeholder="+51 999 000 000" />
        </Field>
        {isEdit && (
          <div style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 12px", background:activeCourses.length>0?"#eff6ff":"#f0fdf4", borderRadius:8, fontSize:11, fontWeight:700 }}>
            <span>{activeCourses.length>0?"📋":"✅"}</span>
            <span style={{ color:activeCourses.length>0?"#1d4ed8":"#059669" }}>
              {activeCourses.length>0?`${activeCourses.length} clase(s) activa(s)`:"Disponible"}
            </span>
          </div>
        )}
      </div>

      <Divider label="DISPONIBILIDAD" />

      {/* Tabs disponibilidad */}
      <div style={{ display:"flex", gap:0, borderRadius:10, overflow:"hidden", border:"1.5px solid #e2e8f0", width:"fit-content" }}>
        {[{id:"available",label:"🟢 Horas Libres"},{id:"unavailable",label:"🔴 No Disponible"}].map(t=>(
          <button key={t.id} onClick={()=>setAvTab(t.id)} style={{ padding:"8px 18px", border:"none", background:avTab===t.id?"#1e3a5f":"transparent", color:avTab===t.id?"#fff":"#64748b", fontWeight:700, fontSize:11, cursor:"pointer", transition:"all 0.2s" }}>
            {t.label}
          </button>
        ))}
      </div>

      {avTab==="available" && (
        <div style={{ display:"grid", gap:12 }}>
          {f.available.length===0
            ? <p style={{ fontSize:11, color:"#94a3b8", margin:0 }}>Sin bloques de disponibilidad registrados.</p>
            : f.available.map(a=>(
              <div key={a.id} style={{ padding:14, border:"1.5px solid #bbf7d0", borderRadius:10, background:"#f0fdf4" }}>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr auto", gap:10, alignItems:"end" }}>
                  <Field label="DESDE">
                    <Sel value={a.startTime} onChange={e=>updAvail(a.id,"startTime",e.target.value)}>
                      {TIME_SLOTS.map(t=><option key={t} value={t}>{t}</option>)}
                    </Sel>
                  </Field>
                  <Field label="HASTA">
                    <Sel value={a.endTime} onChange={e=>updAvail(a.id,"endTime",e.target.value)}>
                      {TIME_SLOTS.map(t=><option key={t} value={t}>{t}</option>)}
                    </Sel>
                  </Field>
                  <Btn sm variant="danger" onClick={()=>delAvail(a.id)}>✕</Btn>
                </div>
                <div style={{ marginTop:10 }}>
                  <label style={css.label}>DÍAS</label>
                  <DayPicker value={a.days} onChange={v=>updAvail(a.id,"days",v)} />
                </div>
                <div style={{ marginTop:10 }}>
                  <Field label="NOTA">
                    <Inp value={a.note} onChange={e=>updAvail(a.id,"note",e.target.value)} placeholder="Nota adicional..." />
                  </Field>
                </div>
              </div>
            ))
          }
          <Btn sm variant="success" onClick={addAvail}>+ Agregar bloque de disponibilidad</Btn>
        </div>
      )}

      {avTab==="unavailable" && (
        <div style={{ display:"grid", gap:12 }}>
          <p style={{ fontSize:11, color:"#94a3b8", margin:0 }}>⚠️ Las horas registradas aquí serán consideradas <strong>improgramables</strong> en futuros inicios.</p>
          {f.unavailable.map(u=>(
            <div key={u.id} style={{ padding:14, border:"1.5px solid #fecaca", borderRadius:10, background:"#fef2f2" }}>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr auto", gap:10, alignItems:"end" }}>
                <Field label="DESDE">
                  <Sel value={u.startTime} onChange={e=>updUnavail(u.id,"startTime",e.target.value)}>
                    {TIME_SLOTS.map(t=><option key={t} value={t}>{t}</option>)}
                  </Sel>
                </Field>
                <Field label="HASTA">
                  <Sel value={u.endTime} onChange={e=>updUnavail(u.id,"endTime",e.target.value)}>
                    {TIME_SLOTS.map(t=><option key={t} value={t}>{t}</option>)}
                  </Sel>
                </Field>
                <Btn sm variant="danger" onClick={()=>delUnavail(u.id)}>✕</Btn>
              </div>
              <div style={{ marginTop:10 }}>
                <label style={css.label}>DÍAS</label>
                <DayPicker value={u.days} onChange={v=>updUnavail(u.id,"days",v)} />
              </div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10, marginTop:10 }}>
                <Field label="MOTIVO">
                  <Sel value={u.reason} onChange={e=>updUnavail(u.id,"reason",e.target.value)}>
                    {UNAVAIL_REASONS.map(r=><option key={r} value={r}>{r}</option>)}
                  </Sel>
                </Field>
                <Field label="DESDE (fecha)">
                  <Inp type="date" value={u.from} onChange={e=>updUnavail(u.id,"from",e.target.value)} />
                </Field>
                <Field label="HASTA (fecha)">
                  <Inp type="date" value={u.to} onChange={e=>updUnavail(u.id,"to",e.target.value)} />
                </Field>
              </div>
              <div style={{ marginTop:10, display:"flex", alignItems:"center", gap:8 }}>
                <input type="checkbox" id={`perm-${u.id}`} checked={u.permanent} onChange={e=>updUnavail(u.id,"permanent",e.target.checked)} />
                <label htmlFor={`perm-${u.id}`} style={{ fontSize:11, fontWeight:700, color:"#dc2626", cursor:"pointer" }}>🔒 Permanente (improgramable indefinidamente)</label>
              </div>
            </div>
          ))}
          <Btn sm variant="danger" onClick={addUnavail} style={{ background:"#fef2f2", color:"#dc2626", border:"1px solid #fecaca" }}>+ Agregar bloque no disponible</Btn>
        </div>
      )}

      <Divider />

      <div style={{ display:"flex", gap:10 }}>
        <Btn variant="ghost" onClick={onClose} style={{ flex:1 }}>Cancelar</Btn>
        {isEdit && onDelete && (
          <Btn variant="danger" onClick={()=>{ if(window.confirm("¿Eliminar docente? Solo si no tiene clases activas.")) onDelete(f.id); onClose(); }} style={{ flex:1 }}>
            🗑 Eliminar
          </Btn>
        )}
        <Btn variant="primary" onClick={handleSave} style={{ flex:1 }}>
          {isEdit ? "💾 Guardar Cambios" : "✓ Crear Docente"}
        </Btn>
      </div>
    </Modal>
  );
}

function Teachers({ teachers, setTeachers, courses }) {
  const [search, setSearch]   = useState("");
  const [editing, setEditing] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [viewTab, setViewTab] = useState("all"); // all | free | busy

  const getActiveCount = id => courses.filter(c=>{const s=parseDate(c.startDate),e=parseDate(c.endDate);return c.teacherId===id&&TODAY>=s&&TODAY<=e;}).length;
  const getActiveCourses = id => courses.filter(c=>{const s=parseDate(c.startDate),e=parseDate(c.endDate);return c.teacherId===id&&TODAY>=s&&TODAY<=e;});

  const handleSave = t => setTeachers(prev => prev.find(x=>x.id===t.id) ? prev.map(x=>x.id===t.id?t:x) : [t,...prev]);
  const handleDelete = id => {
    if (getActiveCount(id)>0) { alert("Este docente tiene clases activas. Finalícelas primero."); return; }
    setTeachers(prev=>prev.filter(x=>x.id!==id));
  };

  const byStatus = { free: teachers.filter(t=>getActiveCount(t.id)===0), busy: teachers.filter(t=>getActiveCount(t.id)>0) };

  const base = teachers.filter(t => t.name.toLowerCase().includes(search.toLowerCase()) || t.specialty?.toLowerCase().includes(search.toLowerCase()));
  const filtered = viewTab==="free" ? base.filter(t=>getActiveCount(t.id)===0) : viewTab==="busy" ? base.filter(t=>getActiveCount(t.id)>0) : base;

  const tabBtn = (id, label, count, color) => (
    <button onClick={()=>setViewTab(id)} style={{
      padding:"8px 16px", border:"none", cursor:"pointer", fontWeight:700, fontSize:12,
      background: viewTab===id ? "#1e3a5f" : "#f8fafc",
      color: viewTab===id ? "#fff" : "#64748b",
      borderRadius:9, transition:"all 0.2s", fontFamily:"inherit",
      display:"flex", alignItems:"center", gap:7,
    }}>
      {label}
      <span style={{ padding:"1px 7px", borderRadius:99, fontSize:10, fontWeight:900,
        background: viewTab===id ? "rgba(255,255,255,0.2)" : color==="green"?"#f0fdf4":"#fef2f2",
        color: viewTab===id ? "#fff" : color==="green"?"#059669":"#dc2626",
      }}>{count}</span>
    </button>
  );

  return (
    <div style={{ display:"grid", gap:20 }}>
      <SectionHeader title="Gestión de Docentes" sub={`${teachers.length} registrados · ${byStatus.free.length} libres · ${byStatus.busy.length} con clases`}>
        <Inp value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar docente..." style={{ width:200 }} />
        <Btn variant="accent" onClick={()=>setShowNew(true)}>+ Nuevo Docente</Btn>
      </SectionHeader>

      {/* Resumen disponibilidad */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14 }}>
        <Card style={{ borderLeft:"4px solid #10b981", padding:"16px 20px", background:"linear-gradient(135deg,#f0fdf4,#fff)" }}>
          <div style={{ fontSize:9, fontWeight:800, color:"#94a3b8", letterSpacing:"1px", marginBottom:6 }}>DISPONIBLES AHORA</div>
          <div style={{ fontSize:36, fontWeight:900, color:"#059669", lineHeight:1 }}>{byStatus.free.length}</div>
          <div style={{ fontSize:10, color:"#94a3b8", marginTop:4 }}>listos para programar</div>
          <div style={{ marginTop:10, display:"flex", flexWrap:"wrap", gap:4 }}>
            {byStatus.free.slice(0,4).map(t=>(
              <span key={t.id} style={{ fontSize:9, fontWeight:700, padding:"2px 7px", borderRadius:99, background:"#dcfce7", color:"#059669" }}>{t.name.split(" ")[0]}</span>
            ))}
            {byStatus.free.length>4 && <span style={{ fontSize:9, color:"#94a3b8" }}>+{byStatus.free.length-4} más</span>}
          </div>
        </Card>
        <Card style={{ borderLeft:"4px solid #3b82f6", padding:"16px 20px" }}>
          <div style={{ fontSize:9, fontWeight:800, color:"#94a3b8", letterSpacing:"1px", marginBottom:6 }}>CON CLASES ACTIVAS</div>
          <div style={{ fontSize:36, fontWeight:900, color:"#1d4ed8", lineHeight:1 }}>{byStatus.busy.length}</div>
          <div style={{ fontSize:10, color:"#94a3b8", marginTop:4 }}>en programación actual</div>
          <div style={{ marginTop:10, display:"flex", flexWrap:"wrap", gap:4 }}>
            {byStatus.busy.slice(0,4).map(t=>(
              <span key={t.id} style={{ fontSize:9, fontWeight:700, padding:"2px 7px", borderRadius:99, background:"#eff6ff", color:"#1d4ed8" }}>{t.name.split(" ")[0]} ({getActiveCount(t.id)})</span>
            ))}
            {byStatus.busy.length>4 && <span style={{ fontSize:9, color:"#94a3b8" }}>+{byStatus.busy.length-4} más</span>}
          </div>
        </Card>
        <Card style={{ borderLeft:"4px solid #f59e0b", padding:"16px 20px" }}>
          <div style={{ fontSize:9, fontWeight:800, color:"#94a3b8", letterSpacing:"1px", marginBottom:6 }}>CARGA PROMEDIO</div>
          <div style={{ fontSize:36, fontWeight:900, color:"#d97706", lineHeight:1 }}>
            {byStatus.busy.length ? (courses.filter(c=>{const s=parseDate(c.startDate),e=parseDate(c.endDate);return TODAY>=s&&TODAY<=e;}).length / Math.max(byStatus.busy.length,1)).toFixed(1) : "0"}
          </div>
          <div style={{ fontSize:10, color:"#94a3b8", marginTop:4 }}>clases por docente activo</div>
        </Card>
      </div>

      {/* Tabs filtro */}
      <div style={{ display:"flex", gap:8 }}>
        {tabBtn("all",  "👥 Todos",          teachers.length,  "blue")}
        {tabBtn("free", "🟢 Libres / Disponibles", byStatus.free.length, "green")}
        {tabBtn("busy", "📋 Con clases activas",  byStatus.busy.length, "red")}
      </div>

      {/* Cards docentes */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(300px,1fr))", gap:16 }}>
        {filtered.length===0
          ? <div style={{ gridColumn:"1/-1", textAlign:"center", padding:48, color:"#94a3b8", fontSize:13 }}>
              {viewTab==="free" ? "✅ Todos los docentes tienen clases activas." : "Sin resultados."}
            </div>
          : filtered.map(t => {
            const active = getActiveCount(t.id);
            const activeCourses = getActiveCourses(t.id);
            const avBlocks = t.available?.length||0;
            const unBlocks = t.unavailable?.filter(u=>u.permanent||(u.to&&parseDate(u.to)>=TODAY)).length||0;
            const isFree = active === 0;
            return (
              <Card key={t.id} style={{ cursor:"pointer", transition:"all 0.15s", borderTop:`3px solid ${isFree?"#10b981":"#3b82f6"}` }} onClick={()=>setEditing(t)}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:12 }}>
                  <div style={{ display:"flex", gap:12, alignItems:"center" }}>
                    <div style={{ width:44, height:44, borderRadius:12, background:isFree?"#059669":"#1e3a5f", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontWeight:900, fontSize:17, flexShrink:0 }}>
                      {t.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight:800, fontSize:14, color:"#0f172a" }}>{t.name}</div>
                      {t.specialty && <div style={{ fontSize:10, color:"#64748b", marginTop:1 }}>{t.specialty}</div>}
                    </div>
                  </div>
                  <Badge
                    label={isFree?"🟢 Libre":`📋 ${active} clase${active>1?"s":""}`}
                    color={isFree?"#059669":"#1d4ed8"}
                    bg={isFree?"#f0fdf4":"#eff6ff"}
                    dot={isFree?"#34d399":"#3b82f6"}
                  />
                </div>

                {/* Clases activas del docente */}
                {activeCourses.length > 0 && (
                  <div style={{ marginBottom:10 }}>
                    {activeCourses.map(c => {
                      const p = PROGRAMS[c.programId];
                      return (
                        <div key={c.id} style={{ fontSize:10, padding:"4px 8px", background:p?.bg, border:`1px solid ${p?.border}`, borderRadius:6, marginBottom:4, display:"flex", justifyContent:"space-between" }}>
                          <span style={{ fontWeight:700, color:p?.color }}>{p?.flag} {c.ciclo} — {p?.modalities[c.modalityId]?.label}</span>
                          <span style={{ color:"#64748b" }}>{c.time}–{c.timeEnd}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {(t.email||t.phone) && (
                  <div style={{ display:"flex", gap:10, marginBottom:8, flexWrap:"wrap" }}>
                    {t.email && <span style={{ fontSize:10, color:"#64748b" }}>✉️ {t.email}</span>}
                    {t.phone && <span style={{ fontSize:10, color:"#64748b" }}>📞 {t.phone}</span>}
                  </div>
                )}

                <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:10 }}>
                  {avBlocks>0 && <Badge label={`🟢 ${avBlocks} disponible${avBlocks>1?"s":""}`} color="#059669" bg="#f0fdf4" />}
                  {unBlocks>0 && <Badge label={`🔒 ${unBlocks} bloqueado${unBlocks>1?"s":""}`} color="#dc2626" bg="#fef2f2" />}
                </div>

                <div style={{ display:"flex", gap:8 }}>
                  <Btn sm variant="ghost" onClick={e=>{e.stopPropagation();setEditing(t);}}>✏️ Editar</Btn>
                  <Btn sm variant="danger" onClick={e=>{e.stopPropagation();if(active>0){alert("Tiene clases activas.");return;}if(window.confirm("¿Eliminar?"))handleDelete(t.id);}}>🗑 Eliminar</Btn>
                </div>
              </Card>
            );
          })
        }
      </div>

      {(showNew||editing) && (
        <TeacherModal
          initial={editing||EMPTY_TEACHER}
          courses={courses}
          onSave={handleSave}
          onDelete={handleDelete}
          onClose={()=>{setEditing(null);setShowNew(false);}}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// ANÁLISIS DE TENDENCIAS
// ═══════════════════════════════════════════════════════════════════
function Analytics({ courses, teachers }) {
  const [filterProg, setFilterProg] = useState("all");
  const [filterYear, setFilterYear] = useState("all");
  const [chartView,  setChartView]  = useState("month"); // month | modality | curso

  const allYears = [...new Set(courses.map(c=>c.startDate?.slice(0,4)))].filter(Boolean).sort().reverse();

  const filtered = courses.filter(c =>
    (filterProg==="all"||c.programId===filterProg) &&
    (filterYear==="all"||c.startDate?.startsWith(filterYear))
  );

  const MONTHS_NAMES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  const MONTHS_SHORT = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

  // Por horario de inicio
  const byTime    = countBy(filtered, c=>c.time);
  const sortedTime = Object.entries(byTime).sort((a,b)=>b[1]-a[1]);
  const maxTime   = sortedTime[0]?.[1]||1;

  // Por turno
  const byTurn    = countBy(filtered, c=>getTurn(c.time));
  const sortedTurn = TURNS.map(t=>([t.label, byTurn[t.id]||0, t.icon]));
  const maxTurn   = Math.max(...sortedTurn.map(x=>x[1]),1);

  // Proyección próximo mes
  const nextMonth = filtered.filter(c => { const d=daysLeft(c.endDate); return d>=0&&d<=30; });

  // ── Por mes con desglose por programa y modalidad ──
  const byMonth = useMemo(() => {
    const result = {};
    filtered.forEach(c => {
      if (!c.startDate) return;
      const d   = parseDate(c.startDate);
      const key = `${d.getFullYear()}-${String(d.getMonth()).padStart(2,"0")}`;
      const lbl = `${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
      if (!result[key]) result[key] = { key, label:lbl, month:d.getMonth(), year:d.getFullYear(), total:0, byProg:{}, byMod:{}, byCurso:{} };
      result[key].total++;
      const pid = c.programId;
      const mid = `${PROGRAMS[pid]?.label||pid} — ${PROGRAMS[pid]?.modalities[c.modalityId]?.label||c.modalityId}`;
      const cid = `Curso ${c.curso||"?"}`;
      result[key].byProg[pid] = (result[key].byProg[pid]||0)+1;
      result[key].byMod[mid]  = (result[key].byMod[mid]||0)+1;
      result[key].byCurso[cid]= (result[key].byCurso[cid]||0)+1;
    });
    return Object.entries(result).sort((a,b)=>a[0].localeCompare(b[0])).map(([,v])=>v);
  }, [filtered]);

  const maxMonthTotal = Math.max(...byMonth.map(m=>m.total), 1);

  // Top programa global
  const globalByProg = countBy(filtered, c=>c.programId);
  const topProg = Object.entries(globalByProg).sort((a,b)=>b[1]-a[1])[0];

  // Top modalidad global
  const globalByMod = countBy(filtered, c=>`${PROGRAMS[c.programId]?.label} — ${PROGRAMS[c.programId]?.modalities[c.modalityId]?.label}`);
  const sortedGlobalMod = Object.entries(globalByMod).sort((a,b)=>b[1]-a[1]);

  // Top curso global
  const globalByCurso = countBy(filtered, c=>`Curso ${c.curso||"?"}`);
  const sortedGlobalCurso = Object.entries(globalByCurso).sort((a,b)=>b[1]-a[1]);
  const maxCurso = sortedGlobalCurso[0]?.[1]||1;

  const CURSO_COLORS = ["#3b82f6","#8b5cf6","#f59e0b","#10b981","#ef4444","#6366f1"];

  const BarChart = ({ data, color="#3b82f6", max=1, labelKey=0, valKey=1, iconKey }) => (
    <div style={{ display:"grid", gap:8 }}>
      {data.map((row,i)=>(
        <div key={i}>
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, fontWeight:700, marginBottom:3 }}>
            <span>{iconKey!==undefined?`${row[iconKey]} `:""}{row[labelKey]}</span>
            <span style={{ color }}>{row[valKey]}</span>
          </div>
          <div style={{ height:8, background:"#f1f5f9", borderRadius:99 }}>
            <div style={{ height:"100%", width:`${(row[valKey]/max)*100}%`, background:color, borderRadius:99, transition:"width 0.5s" }} />
          </div>
        </div>
      ))}
    </div>
  );

  // Mes con mayor acogida
  const peakMonth = byMonth.reduce((best,m) => m.total > (best?.total||0) ? m : best, null);
  const peakProgByMonth = byMonth.map(m => ({ ...m, top: Object.entries(m.byProg).sort((a,b)=>b[1]-a[1])[0] }));

  return (
    <div style={{ display:"grid", gap:24 }}>
      <SectionHeader title="Análisis de Tendencias" sub="Demanda por programa, curso, horario y turno para planificación">
        <Sel value={filterProg} onChange={e=>setFilterProg(e.target.value)} style={{ width:160 }}>
          <option value="all">Todos los programas</option>
          {Object.entries(PROGRAMS).map(([k,p])=><option key={k} value={k}>{p.flag} {p.label}</option>)}
        </Sel>
        <Sel value={filterYear} onChange={e=>setFilterYear(e.target.value)} style={{ width:120 }}>
          <option value="all">Todos los años</option>
          {allYears.map(y=><option key={y} value={y}>{y}</option>)}
        </Sel>
      </SectionHeader>

      {/* KPIs */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(160px,1fr))", gap:14 }}>
        <StatCard label="TOTAL ANALIZADAS"  value={filtered.length}  color="#6366f1" icon="📊" />
        <StatCard label="MES PICO"          value={peakMonth?.label||"—"} color="#f59e0b" icon="📅" sub={`${peakMonth?.total||0} programaciones`} />
        <StatCard label="PROGRAMA TOP"      value={PROGRAMS[topProg?.[0]]?.flag||"—"} color="#10b981" icon="🏆" sub={`${PROGRAMS[topProg?.[0]]?.label||"—"} (${topProg?.[1]||0})`} />
        <StatCard label="POR CERRAR (30d)"  value={nextMonth.length} color="#ef4444" icon="⚠️" sub="requieren reposición" />
      </div>

      {/* ══ GRÁFICO ACOGIDA MENSUAL ══ */}
      <Card>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20, flexWrap:"wrap", gap:10 }}>
          <h4 style={{ margin:0, fontWeight:800, fontSize:15 }}>📅 Acogida Mensual por Programa</h4>
          <div style={{ display:"flex", gap:6 }}>
            {[["month","Por mes"],["modality","Por modalidad"],["curso","Por curso"]].map(([id,lbl])=>(
              <button key={id} onClick={()=>setChartView(id)} style={{
                padding:"5px 12px", borderRadius:7, border:"none", cursor:"pointer",
                background:chartView===id?"#1e3a5f":"#f1f5f9",
                color:chartView===id?"#fff":"#64748b",
                fontWeight:700, fontSize:11, fontFamily:"inherit",
              }}>{lbl}</button>
            ))}
          </div>
        </div>

        {byMonth.length === 0
          ? <p style={{ color:"#94a3b8", fontSize:12, textAlign:"center", padding:"32px 0" }}>Sin datos. Registra programaciones para ver tendencias.</p>
          : <>
            {/* ── Vista por MES ── */}
            {chartView==="month" && (
              <>
                {/* Barras apiladas */}
                <div style={{ display:"flex", gap:8, alignItems:"flex-end", overflowX:"auto", paddingBottom:12, minHeight:160 }}>
                  {byMonth.map((m,i) => {
                    const isMax = m.total === maxMonthTotal;
                    return (
                      <div key={i} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:4, flex:"0 0 auto", minWidth:58 }}>
                        <div style={{ fontSize:10, fontWeight:900, color:isMax?"#f59e0b":"#64748b" }}>{m.total}</div>
                        <div style={{ display:"flex", flexDirection:"column-reverse", width:44, gap:1, position:"relative" }}>
                          {isMax && <div style={{ position:"absolute", top:-16, left:"50%", transform:"translateX(-50%)", fontSize:12 }}>⭐</div>}
                          {Object.entries(PROGRAMS).map(([pid, prog]) => {
                            const cnt = m.byProg[pid]||0;
                            if (!cnt) return null;
                            const h = Math.max((cnt/maxMonthTotal)*120, 8);
                            return (
                              <div key={pid} title={`${prog.label}: ${cnt}`} style={{
                                width:"100%", height:h, background:prog.color, borderRadius:4,
                                display:"flex", alignItems:"center", justifyContent:"center",
                                transition:"height 0.4s",
                              }}>
                                {h>14 && <span style={{ fontSize:8, color:"#fff", fontWeight:900 }}>{cnt}</span>}
                              </div>
                            );
                          })}
                        </div>
                        <div style={{ fontSize:8, fontWeight:700, color:"#94a3b8", textAlign:"center", lineHeight:1.3 }}>
                          {m.label.split(" ").map((w,wi)=><div key={wi}>{w}</div>)}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {/* Leyenda */}
                <div style={{ display:"flex", gap:14, flexWrap:"wrap", paddingTop:12, borderTop:"1px solid #f1f5f9" }}>
                  {Object.entries(PROGRAMS).map(([pid,prog])=>(
                    <div key={pid} style={{ display:"flex", alignItems:"center", gap:5, fontSize:11 }}>
                      <div style={{ width:10, height:10, borderRadius:2, background:prog.color }} />
                      <span style={{ fontWeight:600, color:"#64748b" }}>{prog.flag} {prog.label}</span>
                    </div>
                  ))}
                </div>
                {/* Tabla detalle mensual */}
                <div style={{ marginTop:16, overflowX:"auto" }}>
                  <table style={{ width:"100%", borderCollapse:"collapse", fontSize:11 }}>
                    <thead>
                      <tr style={{ background:"#f8fafc" }}>
                        <th style={{ padding:"8px 12px", textAlign:"left", fontSize:9, fontWeight:800, color:"#64748b", letterSpacing:"0.8px" }}>MES</th>
                        <th style={{ padding:"8px 12px", textAlign:"center", fontSize:9, fontWeight:800, color:"#64748b" }}>TOTAL</th>
                        {Object.entries(PROGRAMS).map(([pid,prog])=>(
                          <th key={pid} style={{ padding:"8px 12px", textAlign:"center", fontSize:9, fontWeight:800, color:prog.color }}>{prog.flag} {prog.label}</th>
                        ))}
                        <th style={{ padding:"8px 12px", textAlign:"left", fontSize:9, fontWeight:800, color:"#64748b" }}>MAYOR ACOGIDA</th>
                      </tr>
                    </thead>
                    <tbody>
                      {peakProgByMonth.map((m,i)=>{
                        const topP = PROGRAMS[m.top?.[0]];
                        const isMax = m.total===maxMonthTotal;
                        return (
                          <tr key={i} style={{ borderBottom:"1px solid #f1f5f9", background:isMax?"#fffbeb":"transparent" }}>
                            <td style={{ padding:"9px 12px", fontWeight:700 }}>{m.label}{isMax&&<span style={{marginLeft:6,fontSize:10}}>⭐</span>}</td>
                            <td style={{ padding:"9px 12px", textAlign:"center", fontWeight:900, fontSize:15, color:isMax?"#f59e0b":"#0f172a" }}>{m.total}</td>
                            {Object.keys(PROGRAMS).map(pid=>(
                              <td key={pid} style={{ padding:"9px 12px", textAlign:"center", color:m.byProg[pid]?PROGRAMS[pid].color:"#e2e8f0", fontWeight:m.byProg[pid]?800:400 }}>
                                {m.byProg[pid]||"—"}
                              </td>
                            ))}
                            <td style={{ padding:"9px 12px" }}>
                              {topP ? <span style={{ fontSize:10, fontWeight:800, padding:"2px 8px", borderRadius:99, background:topP.bg, color:topP.color, border:`1px solid ${topP.border}` }}>{topP.flag} {topP.label} ({m.top[1]})</span>
                                     : <span style={{ color:"#e2e8f0" }}>—</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* ── Vista por MODALIDAD ── */}
            {chartView==="modality" && (
              <div style={{ display:"grid", gap:12 }}>
                <BarChart data={sortedGlobalMod} color="#8b5cf6" max={sortedGlobalMod[0]?.[1]||1} />
                {/* Por mes y modalidad */}
                <div style={{ marginTop:8, overflowX:"auto" }}>
                  <table style={{ width:"100%", borderCollapse:"collapse", fontSize:11 }}>
                    <thead>
                      <tr style={{ background:"#f8fafc" }}>
                        <th style={{ padding:"8px 12px", textAlign:"left", fontSize:9, fontWeight:800, color:"#64748b" }}>MES</th>
                        {sortedGlobalMod.slice(0,5).map(([mod])=>(
                          <th key={mod} style={{ padding:"8px 12px", textAlign:"center", fontSize:9, fontWeight:800, color:"#7c3aed" }}>{mod}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {byMonth.map((m,i)=>(
                        <tr key={i} style={{ borderBottom:"1px solid #f1f5f9" }}>
                          <td style={{ padding:"9px 12px", fontWeight:700 }}>{m.label}</td>
                          {sortedGlobalMod.slice(0,5).map(([mod])=>(
                            <td key={mod} style={{ padding:"9px 12px", textAlign:"center", fontWeight:m.byMod[mod]?800:400, color:m.byMod[mod]?"#7c3aed":"#e2e8f0" }}>
                              {m.byMod[mod]||"—"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ── Vista por CURSO ── */}
            {chartView==="curso" && (
              <div style={{ display:"grid", gap:16 }}>
                {/* Barras por curso global */}
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
                  <div>
                    <div style={{ fontSize:12, fontWeight:800, marginBottom:12, color:"#0f172a" }}>Global — Programaciones por Curso</div>
                    <div style={{ display:"grid", gap:10 }}>
                      {sortedGlobalCurso.map(([curso,cnt],i)=>(
                        <div key={curso}>
                          <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, fontWeight:800, marginBottom:4 }}>
                            <span style={{ color:CURSO_COLORS[i%6] }}>{curso}</span>
                            <span style={{ color:"#0f172a" }}>{cnt} prog.</span>
                          </div>
                          <div style={{ height:10, background:"#f1f5f9", borderRadius:99 }}>
                            <div style={{ height:"100%", width:`${(cnt/maxCurso)*100}%`, background:CURSO_COLORS[i%6], borderRadius:99, transition:"width 0.5s" }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  {/* Torta visual */}
                  <div>
                    <div style={{ fontSize:12, fontWeight:800, marginBottom:12, color:"#0f172a" }}>Distribución % por Curso</div>
                    <div style={{ display:"grid", gap:8 }}>
                      {sortedGlobalCurso.map(([curso,cnt],i)=>{
                        const pct = filtered.length ? Math.round((cnt/filtered.length)*100) : 0;
                        return (
                          <div key={curso} style={{ display:"flex", alignItems:"center", gap:10 }}>
                            <div style={{ width:32, height:32, borderRadius:"50%", background:CURSO_COLORS[i%6], display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:10, fontWeight:900, flexShrink:0 }}>
                              {pct}%
                            </div>
                            <div style={{ flex:1 }}>
                              <div style={{ fontWeight:700, fontSize:11 }}>{curso}</div>
                              <div style={{ fontSize:10, color:"#94a3b8" }}>{cnt} programaciones</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Tabla mensual por curso */}
                <div style={{ overflowX:"auto" }}>
                  <div style={{ fontSize:12, fontWeight:800, marginBottom:10, color:"#0f172a" }}>Detalle por Mes y Curso</div>
                  <table style={{ width:"100%", borderCollapse:"collapse", fontSize:11 }}>
                    <thead>
                      <tr style={{ background:"#f8fafc" }}>
                        <th style={{ padding:"8px 12px", textAlign:"left", fontSize:9, fontWeight:800, color:"#64748b" }}>MES</th>
                        <th style={{ padding:"8px 12px", textAlign:"center", fontSize:9, fontWeight:800, color:"#64748b" }}>TOTAL</th>
                        {["1","2","3","4","5","6"].map((c,i)=>(
                          <th key={c} style={{ padding:"8px 12px", textAlign:"center", fontSize:9, fontWeight:800, color:CURSO_COLORS[i] }}>C{c}</th>
                        ))}
                        <th style={{ padding:"8px 12px", textAlign:"left", fontSize:9, fontWeight:800, color:"#64748b" }}>CURSO TOP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {byMonth.map((m,i)=>{
                        const topCurso = Object.entries(m.byCurso).sort((a,b)=>b[1]-a[1])[0];
                        const topIdx = topCurso ? parseInt(topCurso[0].replace("Curso ",""))-1 : -1;
                        return (
                          <tr key={i} style={{ borderBottom:"1px solid #f1f5f9" }}>
                            <td style={{ padding:"9px 12px", fontWeight:700 }}>{m.label}</td>
                            <td style={{ padding:"9px 12px", textAlign:"center", fontWeight:900, color:"#0f172a" }}>{m.total}</td>
                            {["1","2","3","4","5","6"].map((c,ci)=>{
                              const cnt = m.byCurso[`Curso ${c}`]||0;
                              return (
                                <td key={c} style={{ padding:"9px 12px", textAlign:"center", fontWeight:cnt?800:400, color:cnt?CURSO_COLORS[ci]:"#e2e8f0" }}>
                                  {cnt||"—"}
                                </td>
                              );
                            })}
                            <td style={{ padding:"9px 12px" }}>
                              {topCurso
                                ? <span style={{ fontSize:10, fontWeight:800, padding:"2px 8px", borderRadius:99, background:CURSO_COLORS[topIdx%6]+"20", color:CURSO_COLORS[topIdx%6] }}>
                                    {topCurso[0]} ({topCurso[1]})
                                  </span>
                                : <span style={{ color:"#e2e8f0" }}>—</span>
                              }
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        }
      </Card>

      {/* Fila inferior: horario + turno */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
        <Card>
          <h4 style={{ margin:"0 0 16px", fontWeight:800, fontSize:14 }}>⏰ Horarios más Frecuentes</h4>
          {sortedTime.length===0
            ? <p style={{ color:"#94a3b8", fontSize:11 }}>Sin datos.</p>
            : <BarChart data={sortedTime} color="#3b82f6" max={maxTime} />
          }
        </Card>
        <Card>
          <h4 style={{ margin:"0 0 14px", fontWeight:800, fontSize:14 }}>🌗 Demanda por Turno</h4>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:10, marginBottom:14 }}>
            {sortedTurn.map(([label,cnt,icon])=>(
              <div key={label} style={{ textAlign:"center", padding:14, background:"#f8fafc", borderRadius:12, border:"1.5px solid #e2e8f0" }}>
                <div style={{ fontSize:24, marginBottom:4 }}>{icon}</div>
                <div style={{ fontWeight:900, fontSize:22, color:"#0f172a" }}>{cnt}</div>
                <div style={{ fontSize:10, color:"#64748b", fontWeight:700 }}>{label}</div>
              </div>
            ))}
          </div>
          <BarChart data={sortedTurn} color="#f59e0b" max={maxTurn} labelKey={0} valKey={1} iconKey={2} />
        </Card>
      </div>

      {/* Recomendaciones */}
      <Card style={{ background:"linear-gradient(135deg,#f0fdf4,#ecfdf5)", border:"1.5px solid #bbf7d0" }}>
        <h4 style={{ margin:"0 0 16px", fontSize:14, fontWeight:800, color:"#065f46" }}>💡 Recomendaciones para Próximos Ciclos</h4>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14 }}>
          <div style={{ padding:"14px 16px", background:"#fff", borderRadius:10, border:"1px solid #bbf7d0" }}>
            <div style={{ fontSize:10, fontWeight:800, color:"#059669", letterSpacing:"0.8px", marginBottom:8 }}>🔼 APERTURAR</div>
            <div style={{ fontSize:11, color:"#0f172a" }}>Horario más demandado: <strong>{sortedTime[0]?.[0]||"—"}</strong></div>
            <div style={{ fontSize:11, color:"#0f172a", marginTop:4 }}>Programa top: <strong>{PROGRAMS[topProg?.[0]]?.label||"—"}</strong></div>
            <div style={{ fontSize:11, color:"#0f172a", marginTop:4 }}>Curso top: <strong>{sortedGlobalCurso[0]?.[0]||"—"}</strong></div>
          </div>
          <div style={{ padding:"14px 16px", background:"#fff", borderRadius:10, border:"1px solid #fed7aa" }}>
            <div style={{ fontSize:10, fontWeight:800, color:"#d97706", letterSpacing:"0.8px", marginBottom:8 }}>🔁 REPOSICIÓN</div>
            <div style={{ fontSize:11, color:"#0f172a" }}>{nextMonth.length} programación{nextMonth.length!==1?"es":""} por cerrar en 30 días.</div>
            <div style={{ fontSize:11, color:"#64748b", marginTop:4 }}>Planificar apertura de nuevas secciones.</div>
            {peakMonth && <div style={{ fontSize:11, color:"#0f172a", marginTop:4 }}>Mes de mayor demanda: <strong>{peakMonth.label}</strong></div>}
          </div>
          <div style={{ padding:"14px 16px", background:"#fff", borderRadius:10, border:"1px solid #e9d5ff" }}>
            <div style={{ fontSize:10, fontWeight:800, color:"#7c3aed", letterSpacing:"0.8px", marginBottom:8 }}>🔽 REVISAR</div>
            <div style={{ fontSize:11, color:"#0f172a" }}>Horario menor demanda: <strong>{sortedTime[sortedTime.length-1]?.[0]||"—"}</strong></div>
            <div style={{ fontSize:11, color:"#64748b", marginTop:4 }}>Evaluar reducción o fusión de secciones.</div>
          </div>
        </div>
      </Card>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// CALENDARIO SEMANAL POR HORAS
// ═══════════════════════════════════════════════════════════════════
function WeeklyCalendar({ courses, teachers }) {
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date(TODAY);
    const day = d.getDay() === 0 ? 6 : d.getDay() - 1;
    d.setDate(d.getDate() - day);
    d.setHours(0,0,0,0);
    return d;
  });
  const [filterTeacher, setFilterTeacher] = useState("all");
  const [hoveredCourse, setHoveredCourse] = useState(null);

  const HOUR_START = 7;   // 07:00
  const HOUR_END   = 22;  // 22:00
  const TOTAL_HOURS = HOUR_END - HOUR_START;
  const HOUR_PX = 56; // px per hour

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return d;
  });

  const prevWeek = () => { const d = new Date(weekStart); d.setDate(d.getDate()-7); setWeekStart(d); };
  const nextWeek = () => { const d = new Date(weekStart); d.setDate(d.getDate()+7); setWeekStart(d); };
  const goToday  = () => {
    const d = new Date(TODAY);
    const day = d.getDay()===0?6:d.getDay()-1;
    d.setDate(d.getDate()-day); d.setHours(0,0,0,0); setWeekStart(d);
  };

  const MONTHS = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
  const weekLabel = `${weekDays[0].getDate()} ${MONTHS[weekDays[0].getMonth()]} – ${weekDays[6].getDate()} ${MONTHS[weekDays[6].getMonth()]} ${weekDays[6].getFullYear()}`;

  // Clases que caen en un día específico
  const coursesForDay = (date) => {
    return courses.filter(c => {
      if (filterTeacher !== "all" && c.teacherId !== filterTeacher) return false;
      const s = parseDate(c.startDate), e = parseDate(c.endDate);
      const dow = date.getDay() === 0 ? 7 : date.getDay();
      return date >= s && date <= e && (c.schedule||[]).includes(dow);
    });
  };

  // Horas disponibles del docente filtrado para un día
  const availForDay = (date) => {
    if (filterTeacher === "all") return [];
    const teacher = teachers.find(t => t.id === filterTeacher);
    if (!teacher) return [];
    const dow = date.getDay() === 0 ? 7 : date.getDay();
    return (teacher.available||[]).filter(a => (a.days||[]).includes(dow));
  };

  // Horas NO disponibles del docente filtrado para un día
  const unavailForDay = (date) => {
    if (filterTeacher === "all") return [];
    const teacher = teachers.find(t => t.id === filterTeacher);
    if (!teacher) return [];
    const dow = date.getDay() === 0 ? 7 : date.getDay();
    return (teacher.unavailable||[]).filter(u => {
      const dayMatch = (u.days||[]).includes(dow);
      if (!dayMatch) return false;
      if (u.permanent) return true;
      const from = u.from ? parseDate(u.from) : null;
      const to   = u.to   ? parseDate(u.to)   : null;
      if (from && date < from) return false;
      if (to   && date > to)   return false;
      return true;
    });
  };

  const timeToY = (timeStr) => (toMin(timeStr) - HOUR_START * 60) / 60 * HOUR_PX;
  const durationToH = (start, end) => Math.max((toMin(end) - toMin(start)) / 60 * HOUR_PX, 20);

  const isToday = (date) => fmtDate(date) === fmtDate(TODAY);

  return (
    <div style={{ display:"grid", gap:16 }}>
      {/* Header controles */}
      <Card style={{ padding:"12px 18px" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:12 }}>
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            <Btn variant="ghost" onClick={prevWeek} sm>← Sem. anterior</Btn>
            <Btn variant="ghost" onClick={goToday} sm>Hoy</Btn>
            <Btn variant="ghost" onClick={nextWeek} sm>Sem. siguiente →</Btn>
            <span style={{ fontSize:13, fontWeight:800, color:"#0f172a", marginLeft:8 }}>{weekLabel}</span>
          </div>
          <div style={{ display:"flex", gap:10, alignItems:"center" }}>
            <label style={{ fontSize:10, fontWeight:800, color:"#64748b", letterSpacing:"0.8px" }}>FILTRAR DOCENTE:</label>
            <Sel value={filterTeacher} onChange={e=>setFilterTeacher(e.target.value)} style={{ width:220 }}>
              <option value="all">Todos los docentes</option>
              {teachers.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
            </Sel>
          </div>
        </div>
      </Card>

      {/* Leyenda */}
      <div style={{ display:"flex", gap:16, flexWrap:"wrap", padding:"0 4px" }}>
        {Object.entries(PROGRAMS).map(([k,p])=>(
          <div key={k} style={{ display:"flex", alignItems:"center", gap:5, fontSize:11 }}>
            <div style={{ width:12, height:12, borderRadius:3, background:p.color }} />
            <span style={{ fontWeight:600, color:"#64748b" }}>{p.flag} {p.label}</span>
          </div>
        ))}
        {filterTeacher !== "all" && <>
          <div style={{ display:"flex", alignItems:"center", gap:5, fontSize:11 }}>
            <div style={{ width:12, height:12, borderRadius:3, background:"#bbf7d0", border:"1px solid #059669" }} />
            <span style={{ fontWeight:600, color:"#059669" }}>Horas libres</span>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:5, fontSize:11 }}>
            <div style={{ width:12, height:12, borderRadius:3, background:"#fecaca", border:"1px solid #dc2626" }} />
            <span style={{ fontWeight:600, color:"#dc2626" }}>No disponible</span>
          </div>
        </>}
      </div>

      {/* Grilla semanal */}
      <div style={{ ...css.card, overflow:"hidden" }}>
        {/* Cabecera días */}
        <div style={{ display:"grid", gridTemplateColumns:`56px repeat(7, 1fr)`, borderBottom:"2px solid #e2e8f0", background:"#f8fafc" }}>
          <div style={{ padding:"10px 0", borderRight:"1px solid #f1f5f9" }} />
          {weekDays.map((date, i) => (
            <div key={i} style={{ padding:"10px 8px", textAlign:"center", borderRight:"1px solid #f1f5f9", background:isToday(date)?"#eff6ff":"transparent" }}>
              <div style={{ fontSize:9, fontWeight:800, color:"#94a3b8", letterSpacing:"1px" }}>{DAYS_SHORT[i]}</div>
              <div style={{ fontSize:18, fontWeight:900, color:isToday(date)?"#1d4ed8":"#0f172a", lineHeight:1.2, marginTop:2 }}>{date.getDate()}</div>
              <div style={{ fontSize:9, color:"#94a3b8" }}>{MONTHS[date.getMonth()]}</div>
            </div>
          ))}
        </div>

        {/* Cuerpo scroll */}
        <div style={{ overflowY:"auto", maxHeight:"70vh", position:"relative" }}>
          <div style={{ display:"grid", gridTemplateColumns:`56px repeat(7, 1fr)`, height: TOTAL_HOURS * HOUR_PX }}>

            {/* Columna horas */}
            <div style={{ borderRight:"1px solid #f1f5f9", position:"relative" }}>
              {Array.from({ length: TOTAL_HOURS }, (_, i) => (
                <div key={i} style={{ position:"absolute", top: i * HOUR_PX - 7, left:0, right:0, textAlign:"right", paddingRight:8, fontSize:9, fontWeight:700, color:"#cbd5e1" }}>
                  {String(HOUR_START + i).padStart(2,"0")}:00
                </div>
              ))}
            </div>

            {/* Columnas por día */}
            {weekDays.map((date, di) => {
              const dayClasses   = coursesForDay(date);
              const dayAvail     = availForDay(date);
              const dayUnavail   = unavailForDay(date);
              const today        = isToday(date);

              return (
                <div key={di} style={{ borderRight:"1px solid #f1f5f9", position:"relative", background:today?"#fafeff":"#fff" }}>
                  {/* Líneas horizontales de hora */}
                  {Array.from({ length: TOTAL_HOURS }, (_, i) => (
                    <div key={i} style={{ position:"absolute", top: i * HOUR_PX, left:0, right:0, borderTop:`1px solid ${i===0?"#e2e8f0":"#f1f5f9"}`, pointerEvents:"none" }} />
                  ))}

                  {/* Línea media hora */}
                  {Array.from({ length: TOTAL_HOURS }, (_, i) => (
                    <div key={`h${i}`} style={{ position:"absolute", top: i * HOUR_PX + HOUR_PX/2, left:0, right:0, borderTop:"1px dashed #f8fafc", pointerEvents:"none" }} />
                  ))}

                  {/* Indicador hora actual */}
                  {today && (() => {
                    const now = new Date();
                    const y = (now.getHours() - HOUR_START + now.getMinutes()/60) * HOUR_PX;
                    if (y < 0 || y > TOTAL_HOURS * HOUR_PX) return null;
                    return (
                      <div style={{ position:"absolute", top:y, left:0, right:0, zIndex:10, display:"flex", alignItems:"center" }}>
                        <div style={{ width:8, height:8, borderRadius:"50%", background:"#ef4444", flexShrink:0 }} />
                        <div style={{ flex:1, height:1.5, background:"#ef4444" }} />
                      </div>
                    );
                  })()}

                  {/* Bloques NO disponible */}
                  {dayUnavail.map((u, ui) => {
                    const top = timeToY(u.startTime);
                    const h   = durationToH(u.startTime, u.endTime);
                    return (
                      <div key={`u${ui}`} style={{
                        position:"absolute", top, left:2, right:2, height:h, zIndex:1,
                        background:"repeating-linear-gradient(45deg,#fecaca,#fecaca 4px,#fff5f5 4px,#fff5f5 10px)",
                        borderRadius:6, border:"1px solid #fca5a5", opacity:0.7,
                        display:"flex", alignItems:"flex-start", padding:"3px 5px",
                      }}>
                        <span style={{ fontSize:8, color:"#dc2626", fontWeight:700, lineHeight:1.2 }}>🔒 {u.reason?.slice(0,18)}</span>
                      </div>
                    );
                  })}

                  {/* Bloques disponibles */}
                  {dayAvail.map((a, ai) => {
                    const top = timeToY(a.startTime);
                    const h   = durationToH(a.startTime, a.endTime);
                    return (
                      <div key={`a${ai}`} style={{
                        position:"absolute", top, left:2, right:2, height:h, zIndex:2,
                        background:"#f0fdf4", borderRadius:6, border:"1.5px solid #86efac",
                        display:"flex", alignItems:"flex-start", padding:"3px 5px",
                      }}>
                        <span style={{ fontSize:8, color:"#059669", fontWeight:700 }}>🟢 {a.startTime}–{a.endTime}</span>
                      </div>
                    );
                  })}

                  {/* Bloques de clase */}
                  {dayClasses.map((c, ci) => {
                    const p   = PROGRAMS[c.programId];
                    const m   = p?.modalities[c.modalityId];
                    const top = timeToY(c.time);
                    const h   = durationToH(c.time, c.timeEnd || c.time);
                    const st  = getStatus(c);
                    const isHovered = hoveredCourse === c.id;
                    const teacher = teachers.find(t=>t.id===c.teacherId);
                    // offset si hay múltiples clases
                    const samePeriod = dayClasses.filter((x,xi) => xi < ci &&
                      toMin(x.time) < toMin(c.timeEnd||c.time) &&
                      toMin(x.timeEnd||x.time) > toMin(c.time)
                    );
                    const offsetX = samePeriod.length * 4;

                    return (
                      <div
                        key={c.id}
                        onMouseEnter={() => setHoveredCourse(c.id)}
                        onMouseLeave={() => setHoveredCourse(null)}
                        style={{
                          position:"absolute", top, left: 3 + offsetX, right: 3,
                          height: Math.max(h - 2, 20), zIndex: 3 + ci,
                          background: p?.bg, border:`1.5px solid ${p?.border}`,
                          borderLeft:`4px solid ${p?.color}`,
                          borderRadius:7, padding:"4px 6px",
                          cursor:"pointer", overflow:"hidden",
                          boxShadow: isHovered ? `0 4px 12px rgba(0,0,0,0.15)` : "0 1px 3px rgba(0,0,0,0.06)",
                          transform: isHovered ? "scale(1.01)" : "scale(1)",
                          transition:"all 0.15s", zIndex: isHovered ? 20 : 3+ci,
                        }}
                      >
                        <div style={{ fontSize:9, fontWeight:900, color:p?.color, lineHeight:1.2, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                          {c.ciclo}{c.curso?` C${c.curso}`:""} {p?.flag}
                        </div>
                        {h > 30 && (
                          <div style={{ fontSize:8, color:"#64748b", lineHeight:1.3, marginTop:1, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                            {m?.label}
                          </div>
                        )}
                        {h > 44 && (
                          <div style={{ fontSize:8, color:"#94a3b8", lineHeight:1.3, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                            {teacher?.name}
                          </div>
                        )}
                        {h > 58 && (
                          <div style={{ fontSize:8, color:p?.color, fontWeight:700, marginTop:2 }}>
                            {c.time} – {c.timeEnd}
                          </div>
                        )}
                        {st.label.includes("cerrar") && (
                          <div style={{ position:"absolute", top:3, right:4, fontSize:8 }}>⚠️</div>
                        )}

                        {/* Tooltip hover */}
                        {isHovered && (
                          <div style={{
                            position:"absolute", bottom:"calc(100% + 6px)", left:0, zIndex:100,
                            background:"#0f172a", color:"#fff", borderRadius:10, padding:"10px 12px",
                            minWidth:180, maxWidth:240, boxShadow:"0 8px 24px rgba(0,0,0,0.25)",
                            pointerEvents:"none",
                          }}>
                            <div style={{ fontWeight:900, fontSize:12, marginBottom:4 }}>{p?.flag} {p?.label} — {m?.label}</div>
                            <div style={{ fontSize:10, color:"#94a3b8", marginBottom:2 }}>Ciclo: <span style={{color:"#fff",fontWeight:700}}>{c.ciclo}</span>{c.curso && <span style={{color:"#a78bfa",marginLeft:6}}>Curso {c.curso}</span>}</div>
                            <div style={{ fontSize:10, color:"#94a3b8", marginBottom:2 }}>Docente: <span style={{color:"#fff"}}>{teacher?.name||"—"}</span></div>
                            <div style={{ fontSize:10, color:"#94a3b8", marginBottom:2 }}>Horario: <span style={{color:"#fff"}}>{c.time} – {c.timeEnd}</span></div>
                            <div style={{ fontSize:10, color:"#94a3b8", marginBottom:2 }}>Turno: <span style={{color:"#fff"}}>{TURNS.find(t=>t.id===getTurn(c.time))?.label}</span></div>
                            <div style={{ fontSize:10, color:"#94a3b8" }}>Hasta: <span style={{color:st.dot,fontWeight:700}}>{fmtDisplay(c.endDate)}</span></div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// SINCRONIZACIÓN DE DATOS (JSON local + JSONBin nube)
// ═══════════════════════════════════════════════════════════════════
const JSONBIN_BASE = "https://api.jsonbin.io/v3";

function SyncPanel({ teachers, courses, setTeachers, setCourses, onClose }) {
  const fileRef = useRef();
  const [binId,   setBinId]   = useState(()=>localStorage.getItem("cidio_binid")||"");
  const [apiKey,  setApiKey]  = useState(()=>localStorage.getItem("cidio_apikey")||"");
  const [status,  setStatus]  = useState(null); // {type:"ok"|"err"|"loading", msg}
  const [tab,     setTab]     = useState("local"); // local | cloud

  const setMsg = (type, msg) => { setStatus({type,msg}); if(type!=="loading") setTimeout(()=>setStatus(null),4000); };

  // ── OPCIÓN 2: Exportar JSON ──
  const exportJSON = () => {
    const data = { version:1, exported: new Date().toISOString(), teachers, courses };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type:"application/json" });
    const a = Object.assign(document.createElement("a"), { href:URL.createObjectURL(blob), download:`cidio_backup_${fmtDate(TODAY)}.json` });
    a.click(); URL.revokeObjectURL(a.href);
    setMsg("ok", "✅ Archivo descargado. Guárdalo en OneDrive para compartirlo.");
  };

  // ── OPCIÓN 2: Importar JSON ──
  const importJSON = (e) => {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (!data.teachers || !data.courses) throw new Error("Formato inválido");
        if (!window.confirm(`¿Importar ${data.courses.length} programaciones y ${data.teachers.length} docentes?\n\nEsto REEMPLAZARÁ los datos actuales.`)) return;
        setTeachers(data.teachers);
        setCourses(data.courses);
        setMsg("ok", `✅ Importado: ${data.courses.length} programaciones, ${data.teachers.length} docentes.`);
      } catch(err) {
        setMsg("err", "❌ Archivo inválido. Asegúrate de usar un backup exportado desde CIDIO.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // ── OPCIÓN 3: Subir a JSONBin ──
  const pushCloud = async () => {
    if (!apiKey) { setMsg("err","❌ Ingresa tu API Key de JSONBin.io"); return; }
    setMsg("loading","⏳ Subiendo datos a la nube...");
    try {
      const payload = { teachers, courses, updated: new Date().toISOString() };
      let res, json;
      if (binId) {
        // Actualizar bin existente
        res = await fetch(`${JSONBIN_BASE}/b/${binId}`, {
          method:"PUT", headers:{ "Content-Type":"application/json", "X-Master-Key":apiKey },
          body: JSON.stringify(payload)
        });
      } else {
        // Crear bin nuevo
        res = await fetch(`${JSONBIN_BASE}/b`, {
          method:"POST", headers:{ "Content-Type":"application/json", "X-Master-Key":apiKey, "X-Bin-Name":"CIDIO-Planificacion", "X-Bin-Private":"false" },
          body: JSON.stringify(payload)
        });
      }
      json = await res.json();
      if (!res.ok) throw new Error(json.message||"Error del servidor");
      const newId = json.metadata?.id || binId;
      setBinId(newId);
      localStorage.setItem("cidio_binid", newId);
      localStorage.setItem("cidio_apikey", apiKey);
      setMsg("ok", `✅ Datos guardados en la nube. Bin ID: ${newId}`);
    } catch(err) {
      setMsg("err", `❌ Error: ${err.message}`);
    }
  };

  // ── OPCIÓN 3: Descargar de JSONBin ──
  const pullCloud = async () => {
    if (!apiKey) { setMsg("err","❌ Ingresa tu API Key de JSONBin.io"); return; }
    if (!binId)  { setMsg("err","❌ Ingresa el Bin ID o sube primero los datos."); return; }
    setMsg("loading","⏳ Descargando datos de la nube...");
    try {
      const res  = await fetch(`${JSONBIN_BASE}/b/${binId}/latest`, {
        headers:{ "X-Master-Key":apiKey }
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message||"Error al leer");
      const data = json.record;
      if (!data.teachers || !data.courses) throw new Error("Datos incompletos en la nube");
      if (!window.confirm(`¿Cargar datos de la nube?\n${data.courses.length} programaciones, ${data.teachers.length} docentes.\nÚltima actualización: ${data.updated||"desconocida"}\n\nEsto REEMPLAZARÁ los datos actuales.`)) return;
      setTeachers(data.teachers);
      setCourses(data.courses);
      localStorage.setItem("cidio_binid", binId);
      localStorage.setItem("cidio_apikey", apiKey);
      setMsg("ok", `✅ Datos cargados desde la nube. ${data.courses.length} programaciones importadas.`);
    } catch(err) {
      setMsg("err", `❌ Error: ${err.message}`);
    }
  };

  const tabSx = (t) => ({
    padding:"9px 20px", border:"none", cursor:"pointer", fontWeight:700, fontSize:12,
    background: tab===t ? "#1e3a5f" : "transparent",
    color: tab===t ? "#fff" : "#64748b",
    borderRadius: tab===t ? 8 : 0, transition:"all 0.2s", fontFamily:"inherit",
  });

  return (
    <Modal title="🔄 Sincronización de Datos" onClose={onClose} width={520}>
      {/* Tabs */}
      <div style={{ display:"flex", background:"#f8fafc", borderRadius:10, padding:4, gap:4 }}>
        <button style={tabSx("local")}  onClick={()=>setTab("local")}>📁 Local / OneDrive</button>
        <button style={tabSx("cloud")}  onClick={()=>setTab("cloud")}>☁️ Nube (JSONBin)</button>
        <button style={tabSx("info")}   onClick={()=>setTab("info")}>ℹ️ Cómo funciona</button>
      </div>

      {/* Status */}
      {status && (
        <div style={{ padding:"10px 14px", borderRadius:10, fontSize:12, fontWeight:600,
          background: status.type==="ok"?"#f0fdf4":status.type==="err"?"#fef2f2":"#eff6ff",
          color:       status.type==="ok"?"#059669":status.type==="err"?"#dc2626":"#2563eb",
          border:`1px solid ${status.type==="ok"?"#bbf7d0":status.type==="err"?"#fecaca":"#bfdbfe"}`,
        }}>{status.msg}</div>
      )}

      {/* ── TAB LOCAL ── */}
      {tab==="local" && (
        <div style={{ display:"grid", gap:16 }}>
          <div style={{ padding:16, background:"#f8fafc", borderRadius:12, border:"1px solid #e2e8f0" }}>
            <div style={{ fontWeight:800, fontSize:13, marginBottom:6 }}>📥 Exportar datos</div>
            <p style={{ fontSize:11, color:"#64748b", margin:"0 0 12px" }}>
              Descarga un archivo <strong>.json</strong> con todas las programaciones y docentes. 
              Guárdalo en tu <strong>OneDrive</strong> para compartirlo con otros usuarios del equipo.
            </p>
            <Btn variant="success" onClick={exportJSON} style={{ width:"100%", justifyContent:"center" }}>
              ⬇ Exportar backup JSON ({courses.length} prog. · {teachers.length} doc.)
            </Btn>
          </div>

          <div style={{ padding:16, background:"#f8fafc", borderRadius:12, border:"1px solid #e2e8f0" }}>
            <div style={{ fontWeight:800, fontSize:13, marginBottom:6 }}>📤 Importar datos</div>
            <p style={{ fontSize:11, color:"#64748b", margin:"0 0 12px" }}>
              Carga un archivo <strong>.json</strong> exportado desde CIDIO (descargado de OneDrive u otro equipo).
              <strong style={{ color:"#dc2626" }}> Reemplazará todos los datos actuales.</strong>
            </p>
            <input ref={fileRef} type="file" accept=".json" style={{ display:"none" }} onChange={importJSON} />
            <Btn variant="primary" onClick={()=>fileRef.current.click()} style={{ width:"100%", justifyContent:"center" }}>
              📂 Seleccionar archivo JSON para importar
            </Btn>
          </div>

          <div style={{ padding:12, background:"#fffbeb", borderRadius:10, border:"1px solid #fde68a", fontSize:11, color:"#92400e" }}>
            💡 <strong>Flujo recomendado con OneDrive:</strong> Exporta el JSON → guárdalo en una carpeta compartida de OneDrive → otros usuarios del equipo lo descargan e importan en su navegador.
          </div>
        </div>
      )}

      {/* ── TAB CLOUD ── */}
      {tab==="cloud" && (
        <div style={{ display:"grid", gap:14 }}>
          <div style={{ padding:12, background:"#eff6ff", borderRadius:10, border:"1px solid #bfdbfe", fontSize:11, color:"#1e40af" }}>
            ☁️ <strong>JSONBin.io</strong> es un servicio gratuito de almacenamiento JSON en la nube. 
            Crea una cuenta gratis en <strong>jsonbin.io</strong> para obtener tu API Key.
          </div>

          <Field label="API KEY (de jsonbin.io)" hint="Encuéntrala en tu perfil → API Keys">
            <Inp
              type="password"
              value={apiKey}
              onChange={e=>{ setApiKey(e.target.value); localStorage.setItem("cidio_apikey",e.target.value); }}
              placeholder="$2a$10$..."
            />
          </Field>

          <Field label="BIN ID" hint="Se genera automáticamente al subir por primera vez. Compártelo con tu equipo.">
            <div style={{ display:"flex", gap:8 }}>
              <Inp
                value={binId}
                onChange={e=>{ setBinId(e.target.value); localStorage.setItem("cidio_binid",e.target.value); }}
                placeholder="67a1b2c3d4e5f6..."
              />
              {binId && (
                <button onClick={()=>{navigator.clipboard.writeText(binId);setMsg("ok","✅ Bin ID copiado");}}
                  style={{ padding:"0 12px", borderRadius:9, border:"1px solid #e2e8f0", background:"#f8fafc", cursor:"pointer", fontSize:12, flexShrink:0 }}>
                  📋
                </button>
              )}
            </div>
          </Field>

          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
            <div style={{ padding:14, background:"#f0fdf4", borderRadius:12, border:"1px solid #bbf7d0" }}>
              <div style={{ fontWeight:800, fontSize:12, color:"#059669", marginBottom:6 }}>⬆ Subir a la nube</div>
              <p style={{ fontSize:10, color:"#64748b", margin:"0 0 10px" }}>
                Guarda los datos actuales en JSONBin. Todos los que tengan el Bin ID y API Key verán estos datos.
              </p>
              <Btn variant="success" onClick={pushCloud} style={{ width:"100%", justifyContent:"center" }}
                disabled={status?.type==="loading"}>
                {status?.type==="loading" ? "⏳ Subiendo..." : "⬆ Subir datos"}
              </Btn>
            </div>
            <div style={{ padding:14, background:"#eff6ff", borderRadius:12, border:"1px solid #bfdbfe" }}>
              <div style={{ fontWeight:800, fontSize:12, color:"#2563eb", marginBottom:6 }}>⬇ Descargar de nube</div>
              <p style={{ fontSize:10, color:"#64748b", margin:"0 0 10px" }}>
                Carga los datos guardados por otro miembro del equipo. Necesitas el Bin ID y API Key.
              </p>
              <Btn variant="primary" onClick={pullCloud} style={{ width:"100%", justifyContent:"center" }}
                disabled={status?.type==="loading"}>
                {status?.type==="loading" ? "⏳ Cargando..." : "⬇ Cargar datos"}
              </Btn>
            </div>
          </div>

          {binId && (
            <div style={{ padding:10, background:"#1e293b", borderRadius:10, fontFamily:"monospace", fontSize:11, color:"#94a3b8", wordBreak:"break-all" }}>
              <span style={{ color:"#64748b" }}>Bin ID: </span><span style={{ color:"#7dd3fc" }}>{binId}</span>
            </div>
          )}
        </div>
      )}

      {/* ── TAB INFO ── */}
      {tab==="info" && (
        <div style={{ display:"grid", gap:12 }}>
          {[
            { icon:"📁", title:"Opción 1 — Local / OneDrive (recomendado)", color:"#059669", bg:"#f0fdf4", border:"#bbf7d0",
              steps:["Exporta el JSON desde la pestaña 'Local / OneDrive'","Sube el archivo a una carpeta compartida en OneDrive","Cada miembro del equipo descarga el archivo de OneDrive","Importa el archivo en su navegador desde la misma pestaña","Para actualizar: exporta de nuevo → reemplaza el archivo en OneDrive"] },
            { icon:"☁️", title:"Opción 2 — JSONBin (sincronización en tiempo real)", color:"#2563eb", bg:"#eff6ff", border:"#bfdbfe",
              steps:["Crea cuenta gratis en jsonbin.io","Copia tu API Key desde tu perfil","Pégala en la pestaña 'Nube' y haz clic en 'Subir datos'","Copia el Bin ID generado y compártelo con tu equipo","Cada usuario ingresa el mismo API Key y Bin ID para sincronizar"] },
          ].map(opt=>(
            <div key={opt.title} style={{ padding:16, background:opt.bg, borderRadius:12, border:`1px solid ${opt.border}` }}>
              <div style={{ fontWeight:800, fontSize:12, color:opt.color, marginBottom:10 }}>{opt.icon} {opt.title}</div>
              <ol style={{ margin:0, paddingLeft:18 }}>
                {opt.steps.map((s,i)=><li key={i} style={{ fontSize:11, color:"#374151", marginBottom:4 }}>{s}</li>)}
              </ol>
            </div>
          ))}
        </div>
      )}

      <Btn variant="ghost" onClick={onClose} style={{ width:"100%", justifyContent:"center" }}>Cerrar</Btn>
    </Modal>
  );
}

// ═══════════════════════════════════════════════════════════════════
// APP ROOT
// ═══════════════════════════════════════════════════════════════════
const NAV = [
  { id:"dashboard",   label:"Dashboard",      icon:"⊞" },
  { id:"schedules",   label:"Programaciones", icon:"📋" },
  { id:"calendar",    label:"Calendario",     icon:"📅" },
  { id:"teachers",    label:"Docentes",       icon:"👥" },
  { id:"analytics",   label:"Análisis",       icon:"📊" },
];

export default function App() {
  const [tab,      setTab]      = useState("dashboard");
  const [showAdd,  setShowAdd]  = useState(false);
  const [showSync, setShowSync] = useState(false);
  const [teachers, setTeachers] = useState(()=>load("ci2_teachers",[]));
  const [courses,  setCourses]  = useState(()=>load("ci2_courses",[]));

  useEffect(()=>save("ci2_teachers",teachers),[teachers]);
  useEffect(()=>save("ci2_courses",courses),[courses]);

  const alerts = useMemo(()=>courses.filter(c=>{
    const s=parseDate(c.startDate),e=parseDate(c.endDate);
    const dl=daysLeft(c.endDate);
    return TODAY>=s&&TODAY<=e&&dl>=0&&dl<=7;
  }),[courses]);

  const addCourse = useCallback(c=>setCourses(prev=>prev.find(x=>x.id===c.id)?prev.map(x=>x.id===c.id?c:x):[c,...prev]),[]);

  // Cloud auto-pull on load if binId stored
  useEffect(()=>{
    const binId = localStorage.getItem("cidio_binid");
    const apiKey = localStorage.getItem("cidio_apikey");
    if (!binId || !apiKey) return;
    // silently check for newer data
    fetch(`${JSONBIN_BASE}/b/${binId}/latest`, { headers:{ "X-Master-Key":apiKey } })
      .then(r=>r.json())
      .then(json=>{
        if (!json.record?.courses) return;
        const remote = json.record;
        // only auto-pull if remote has more data
        if (remote.courses.length > (load("ci2_courses",[]).length)) {
          if (window.confirm(`☁️ Se encontraron datos más recientes en la nube (${remote.courses.length} programaciones).\n¿Cargar datos de la nube?`)) {
            setTeachers(remote.teachers||[]);
            setCourses(remote.courses||[]);
          }
        }
      }).catch(()=>{});
  // eslint-disable-next-line
  },[]);

  return (
    <div style={{ display:"flex", minHeight:"100vh", background:"#f1f5f9", width:"100vw", fontFamily:"'DM Sans',sans-serif", fontSize:13 }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800;900&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,700;9..40,800&display=swap');
        *{box-sizing:border-box;}
        body{margin:0;overflow-x:hidden;}
        ::-webkit-scrollbar{width:5px;}
        ::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:10px;}
        button:hover{opacity:0.9;}
        select option{font-family:'DM Sans',sans-serif;}
        tr:hover td{background:#f8fafc;}
      `}</style>

      {/* SIDEBAR */}
      <div style={{ width:252, background:"#0f172a", padding:"24px 16px", display:"flex", flexDirection:"column", gap:0, position:"sticky", top:0, height:"100vh", flexShrink:0 }}>
        <div style={{ padding:"0 8px 20px" }}>
          <div style={{ fontFamily:"'Syne',sans-serif", fontSize:26, fontWeight:900, color:"#fff", lineHeight:1.1, letterSpacing:"-1px" }}>
            CI<span style={{ color:"#3b82f6" }}>DIO</span>
          </div>
          <div style={{ fontSize:9, color:"#334155", letterSpacing:"2px", marginTop:4, fontWeight:800 }}>PLANIFICACIÓN ACADÉMICA</div>
        </div>

        <nav style={{ display:"flex", flexDirection:"column", gap:3, flex:1 }}>
          {NAV.map(n=>(
            <button key={n.id} onClick={()=>setTab(n.id)} style={{
              width:"100%", padding:"11px 14px", borderRadius:10, border:"none", textAlign:"left",
              cursor:"pointer", background:tab===n.id?"#1e3a5f":"transparent",
              color:tab===n.id?"#fff":"#64748b", fontWeight:700, fontSize:13,
              display:"flex", alignItems:"center", gap:10, transition:"all 0.15s",
              borderLeft:tab===n.id?"3px solid #3b82f6":"3px solid transparent",
              fontFamily:"inherit",
            }}>
              <span style={{ fontSize:16 }}>{n.icon}</span>
              <span>{n.label}</span>
              {n.id==="schedules" && alerts.length>0 && (
                <span style={{ marginLeft:"auto", background:"#ef4444", color:"#fff", borderRadius:99, fontSize:9, fontWeight:900, padding:"2px 7px", minWidth:18, textAlign:"center" }}>{alerts.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div style={{ marginTop:16, display:"grid", gap:8 }}>
          <Btn variant="accent" onClick={()=>setShowAdd(true)} style={{ justifyContent:"center", padding:"11px 16px", width:"100%" }}>
            + Nueva Programación
          </Btn>
          <Btn variant="ghost" onClick={()=>setTab("teachers")} style={{ justifyContent:"center", padding:"9px 16px", width:"100%", background:"#1e293b", color:"#94a3b8", border:"none" }}>
            + Nuevo Docente
          </Btn>

          {/* SYNC BUTTON */}
          <button onClick={()=>setShowSync(true)} style={{
            width:"100%", padding:"9px 14px", borderRadius:10, border:"1px solid #1e3a5f",
            background:"transparent", color:"#64748b", cursor:"pointer", fontWeight:700,
            fontSize:11, display:"flex", alignItems:"center", justifyContent:"center", gap:7,
            fontFamily:"inherit", transition:"all 0.15s",
          }}>
            🔄 Sincronizar datos
          </button>

          <div style={{ fontSize:9, color:"#1e293b", textAlign:"center", letterSpacing:"0.5px" }}>
            {courses.filter(c=>{const s=parseDate(c.startDate),e=parseDate(c.endDate);return TODAY>=s&&TODAY<=e;}).length} activas · {teachers.length} docentes
            {localStorage.getItem("cidio_binid") && <div style={{ color:"#10b981", marginTop:2 }}>☁️ Nube configurada</div>}
          </div>
        </div>
      </div>

      {/* MAIN */}
      <main style={{ flex:1, padding:"32px 36px", overflowY:"auto", minWidth:0 }}>
        {alerts.length>0 && (
          <div style={{ marginBottom:20, padding:"12px 16px", background:"#fef2f2", border:"1.5px solid #fecaca", borderRadius:10, display:"flex", alignItems:"center", gap:12, fontSize:12 }}>
            <span style={{ fontSize:18 }}>⚠️</span>
            <span style={{ fontWeight:700, color:"#dc2626" }}>
              {alerts.length} programación{alerts.length>1?"es":""} por cerrar en ≤7 días:
            </span>
            <span style={{ color:"#7f1d1d" }}>
              {alerts.slice(0,3).map(c=>`${c.ciclo} (${PROGRAMS[c.programId]?.label})`).join(" · ")}
              {alerts.length>3?` +${alerts.length-3} más`:""}
            </span>
            <button onClick={()=>setTab("schedules")} style={{ marginLeft:"auto", background:"#dc2626", color:"#fff", border:"none", borderRadius:7, padding:"5px 12px", fontSize:11, fontWeight:700, cursor:"pointer" }}>Ver todas</button>
          </div>
        )}

        {tab==="dashboard"  && <Dashboard  courses={courses} teachers={teachers} />}
        {tab==="schedules"  && <Schedules  courses={courses} setCourses={setCourses} teachers={teachers} />}
        {tab==="calendar"   && <WeeklyCalendar courses={courses} teachers={teachers} />}
        {tab==="teachers"   && <Teachers   teachers={teachers} setTeachers={setTeachers} courses={courses} />}
        {tab==="analytics"  && <Analytics  courses={courses} teachers={teachers} />}
      </main>

      {showAdd && (
        <CourseModal
          initial={EMPTY_COURSE}
          teachers={teachers}
          courses={courses}
          onSave={addCourse}
          onClose={()=>setShowAdd(false)}
        />
      )}

      {showSync && (
        <SyncPanel
          teachers={teachers}
          courses={courses}
          setTeachers={setTeachers}
          setCourses={setCourses}
          onClose={()=>setShowSync(false)}
        />
      )}
    </div>
  );
}

