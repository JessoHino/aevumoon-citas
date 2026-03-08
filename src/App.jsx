import { useState, useEffect } from "react";

// =====================
// EMAILJS CONFIG — Edita estos 3 valores después de crear tu cuenta en emailjs.com
// =====================
const EMAILJS = {
  SERVICE_ID: "service_t47u79z",      // ej: "service_gmail"
  TEMPLATE_ID: "template_c3ubgy5",    // ej: "template_cita"
  PUBLIC_KEY: "xLXvWXYzPCDizGMc_",       // ej: "aBcDeFgHiJkLm"
};

// =====================
// SERVICIOS
// =====================
const SERVICES = [
  { id: "primera", name: "Primera Consulta", price: 1500, icon: "◈", type: "consultorio", desc: "Valoración geriátrica integral con plan de tratamiento personalizado" },
  { id: "subsecuente", name: "Consulta Subsecuente", price: 1100, icon: "◇", type: "consultorio", desc: "Seguimiento y ajuste de tratamiento" },
  { id: "domicilio", name: "Visita a Domicilio", price: null, icon: "⌂", type: "domicilio", desc: "Valoración geriátrica en casa — precio según zona" },
];

// =====================
// ZONAS CON PRECIOS FIJOS
// =====================
const ZONE_GROUPS = [
  {
    label: "Zona Metropolitana",
    zones: [
      { id: "1", name: "San Pedro Garza García", price: 1900 },
      { id: "2", name: "Santa Catarina", price: 1900 },
      { id: "3", name: "Monterrey (Centro / Sur / Obispado)", price: 2000 },
      { id: "4", name: "Monterrey Poniente (Cumbres / Puerta de Hierro)", price: 2300 },
      { id: "5", name: "Guadalupe", price: 2300 },
      { id: "6", name: "San Nicolás de los Garza", price: 2300 },
      { id: "7", name: "Apodaca / Escobedo", price: 2500 },
      { id: "8", name: "Juárez", price: 3000 },
    ],
  },
  {
    label: "Zonas Periféricas y Carretera Nacional",
    zones: [
      { id: "9", name: "Santiago", price: 3000 },
      { id: "10", name: "Allende / Cadereyta", price: 3300 },
      { id: "11", name: "Montemorelos", price: 3800 },
    ],
  },
];

const ALL_ZONES = ZONE_GROUPS.flatMap(g => g.zones);

const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const SPECIALTIES = [
  "Geriatría",
  "Psicogeriatría",
  "Gerontología",
  "Cuidados Paliativos",
  "Prevención de Demencias",
];

// =====================
// FUNCIONES DE HORARIOS
// =====================
function generateSlots(date) {
  if (!date) return [];
  const day = new Date(date).getDay();
  if (day === 0) return [];
  const startH = day === 6 ? 11 : 10;
  const endH = day === 6 ? 14 : 12;
  const slots = [];
  for (let h = startH; h < endH; h++) {
    const s = `${String(h).padStart(2, "0")}:00`;
    const e = `${String(h + 1).padStart(2, "0")}:00`;
    slots.push({ start: s, end: e, available: Math.random() > 0.15 });
  }
  return slots;
}

function getNext14() {
  const days = [];
  const t = new Date();
  for (let i = 1; i <= 18 && days.length < 12; i++) {
    const d = new Date(t); d.setDate(t.getDate() + i);
    if (d.getDay() !== 0) days.push(d.toISOString().split("T")[0]);
  }
  return days;
}

function fmtDate(ds) {
  const d = new Date(ds + "T12:00:00");
  return { wd: WEEKDAYS[d.getDay()], day: d.getDate(), mo: MONTHS[d.getMonth()], yr: d.getFullYear() };
}

// =====================
// ENVIAR EMAIL VIA EMAILJS
// =====================
async function sendEmail(data) {
  try {
    const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: EMAILJS.SERVICE_ID,
        template_id: EMAILJS.TEMPLATE_ID,
        user_id: EMAILJS.PUBLIC_KEY,
        template_params: {
          service_name: data.service,
          patient_name: data.name,
          patient_phone: data.phone,
          patient_email: data.email || "No proporcionado",
          patient_age: data.age || "No proporcionado",
          appointment_date: data.date,
          appointment_time: data.time,
          reason: data.reason || "No especificado",
          zone: data.zone || "Consultorio",
          address: data.address || "N/A",
          address_detail: data.addressDetail || "",
          total_price: data.price,
        },
      }),
    });
    return res.ok;
  } catch (err) {
    console.error("EmailJS error:", err);
    return false;
  }
}

// =====================
// COMPONENTE PRINCIPAL
// =====================
export default function App() {
  const [step, setStep] = useState(0);
  const [svc, setSvc] = useState(null);
  const [date, setDate] = useState(null);
  const [slot, setSlot] = useState(null);
  const [zone, setZone] = useState(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", age: "", reason: "", address: "", addrDetail: "" });
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [fade, setFade] = useState(true);

  const dates = getNext14();
  const isHome = svc?.type === "domicilio";
  const total = isHome ? zone?.price : svc?.price;
  const slots = generateSlots(date);

  useEffect(() => { setFade(false); const t = setTimeout(() => setFade(true), 40); return () => clearTimeout(t); }, [step]);

  const pickSvc = (s) => { setSvc(s); setDate(null); setSlot(null); setZone(null); setStep(1); };
  const pickDate = (d) => { setDate(d); setSlot(null); setStep(2); };
  const pickSlot = (s) => { setSlot(s); setStep(isHome ? 3 : 4); };
  const pickZone = (z) => { setZone(z); setStep(4); };

  const submit = async () => {
    if (!form.name || !form.phone) return;
    setSending(true);

    const f = fmtDate(date);
    const ok = await sendEmail({
      service: svc.name,
      name: form.name,
      phone: form.phone,
      email: form.email,
      age: form.age,
      date: `${f.wd} ${f.day}/${f.mo}/${f.yr}`,
      time: `${slot.start} — ${slot.end}`,
      reason: form.reason,
      zone: zone?.name,
      address: form.address,
      addressDetail: form.addrDetail,
      price: `$${total?.toLocaleString()} MXN`,
    });

    setEmailSent(ok);
    setSending(false);
    setDone(true);
    setStep(5);
  };

  const reset = () => {
    setStep(0); setSvc(null); setDate(null); setSlot(null); setZone(null);
    setForm({ name: "", phone: "", email: "", age: "", reason: "", address: "", addrDetail: "" });
    setDone(false); setEmailSent(false);
  };

  const inp = "w-full bg-transparent border-b-2 border-[#1a3a4a]/20 focus:border-[#2a9d8f] outline-none py-3 px-1 text-[#0a1628] placeholder-[#1a3a4a]/30 transition-colors duration-300";

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(170deg,#f8f6f1 0%,#ede9e0 40%,#e2dfd6 100%)", fontFamily: "'Cormorant Garamond','Georgia',serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500;600;700&family=DM+Sans:wght@300;400;500&display=swap');
        .anim{opacity:0;transform:translateY(14px);animation:fu .45s ease forwards}
        @keyframes fu{to{opacity:1;transform:translateY(0)}}
        .sbtn{transition:all .25s cubic-bezier(.4,0,.2,1)}
        .sbtn:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 4px 20px rgba(42,157,143,.22)}
        .scard{transition:all .3s cubic-bezier(.4,0,.2,1)}
        .scard:hover{transform:translateY(-3px);box-shadow:0 10px 36px rgba(10,22,40,.1)}
        .gl{background:linear-gradient(90deg,transparent,#c9a84c,transparent)}
        .pgold{animation:pg 2s ease-in-out infinite}
        @keyframes pg{0%,100%{box-shadow:0 0 0 0 rgba(201,168,76,.3)}50%{box-shadow:0 0 0 10px rgba(201,168,76,0)}}
        .shim{background:linear-gradient(90deg,transparent 0%,rgba(201,168,76,.06) 50%,transparent 100%);background-size:200% 100%;animation:sh 3s ease infinite}
        @keyframes sh{0%{background-position:-200% 0}100%{background-position:200% 0}}
        *{box-sizing:border-box}input,textarea,select{font-family:'DM Sans',sans-serif}
        .spin{animation:spin 1s linear infinite}
        @keyframes spin{to{transform:rotate(360deg)}}
      `}</style>

      {/* Header */}
      <div className="text-center pt-10 pb-2 px-4">
        <div style={{ letterSpacing: ".35em", color: "#0a1628", fontSize: "11px", fontFamily: "'DM Sans',sans-serif", fontWeight: 500, textTransform: "uppercase", marginBottom: "12px" }}>Longevity Center</div>
        <h1 style={{ fontSize: "clamp(28px,5vw,42px)", fontWeight: 300, color: "#0a1628", letterSpacing: ".04em", margin: 0, lineHeight: 1.2 }}>AEVUMOON</h1>
        <div className="gl mx-auto mt-4 mb-3" style={{ height: "1px", width: "120px" }} />
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-3 px-4">
          {SPECIALTIES.map(s => (
            <span key={s} style={{ fontFamily: "'DM Sans'", fontSize: "11px", color: "#2a9d8f", fontWeight: 400, letterSpacing: ".02em" }}>{s}</span>
          ))}
        </div>
        <p style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#1a3a4a60", marginTop: "8px" }}>
          Se recomienda agendar con al menos 24–48 horas de anticipación
        </p>
      </div>

      {/* Progress */}
      {step < 5 && (
        <div className="flex items-center justify-center gap-2 py-5 px-4">
          {(isHome ? [0, 1, 2, 3, 4] : [0, 1, 2, 4]).map((i, idx, arr) => {
            const cur = arr.indexOf(step);
            const pos = arr.indexOf(i);
            return (
              <div key={i} className="flex items-center gap-2">
                <div className={`rounded-full ${step === i ? "pgold" : ""}`} style={{ width: step === i ? "10px" : "7px", height: step === i ? "10px" : "7px", background: pos <= cur ? "#c9a84c" : "#1a3a4a20", border: step === i ? "2px solid #c9a84c" : "none", transition: "all .4s ease" }} />
                {idx < arr.length - 1 && <div style={{ width: "28px", height: "1px", background: pos < cur ? "#c9a84c" : "#1a3a4a15" }} />}
              </div>
            );
          })}
        </div>
      )}

      <div className="max-w-lg mx-auto px-4 pb-16">
        <div className={fade ? "anim" : "opacity-0"}>

          {/* SERVICES */}
          {step === 0 && (
            <div>
              <h2 style={{ fontSize: "22px", fontWeight: 400, color: "#0a1628", textAlign: "center", marginBottom: "6px" }}>Selecciona tu servicio</h2>
              <p style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#1a3a4a80", textAlign: "center", marginBottom: "24px" }}>Medicina de precisión para cada etapa de la vida</p>
              <div className="space-y-3">
                {SERVICES.map(s => (
                  <button key={s.id} onClick={() => pickSvc(s)} className="scard shim w-full text-left rounded-2xl p-5" style={{ background: "rgba(255,255,255,.65)", backdropFilter: "blur(10px)", border: "1px solid rgba(201,168,76,.12)" }}>
                    <div className="flex items-start gap-4">
                      <span style={{ fontSize: "24px", color: "#2a9d8f", lineHeight: 1, marginTop: "2px" }}>{s.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 style={{ fontSize: "16px", fontWeight: 600, color: "#0a1628", margin: 0 }}>{s.name}</h3>
                          <span style={{ fontFamily: "'DM Sans'", fontSize: "14px", fontWeight: 500, color: "#c9a84c", whiteSpace: "nowrap" }}>{s.price ? `$${s.price.toLocaleString()}` : "Ver zonas"}</span>
                        </div>
                        <p style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#1a3a4a99", margin: "4px 0 0", lineHeight: 1.4 }}>{s.desc}</p>
                        <span style={{ fontFamily: "'DM Sans'", fontSize: "11px", color: "#2a9d8f", fontWeight: 500 }}>60 min</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* DATE */}
          {step === 1 && (
            <div>
              <button onClick={() => setStep(0)} style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#2a9d8f", background: "none", border: "none", cursor: "pointer", marginBottom: "14px" }}>← Cambiar servicio</button>
              <h2 style={{ fontSize: "22px", fontWeight: 400, color: "#0a1628", textAlign: "center", marginBottom: "4px" }}>Elige una fecha</h2>
              <p style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#1a3a4a80", textAlign: "center", marginBottom: "20px" }}>L–V 10:00 am–12:00 pm · Sáb 11:00 am–2:00 pm</p>
              <div className="grid grid-cols-4 gap-2">
                {dates.map(d => {
                  const f = fmtDate(d); const sel = date === d; return (
                    <button key={d} onClick={() => pickDate(d)} className="sbtn rounded-xl py-3 px-2 text-center" style={{ background: sel ? "#0a1628" : "rgba(255,255,255,.6)", border: sel ? "1px solid #c9a84c" : "1px solid rgba(201,168,76,.1)", cursor: "pointer" }}>
                      <div style={{ fontFamily: "'DM Sans'", fontSize: "10px", color: sel ? "#c9a84c" : "#1a3a4a80", fontWeight: 500, textTransform: "uppercase", letterSpacing: ".05em" }}>{f.wd}</div>
                      <div style={{ fontSize: "22px", fontWeight: 300, color: sel ? "#f8f6f1" : "#0a1628", lineHeight: 1.3 }}>{f.day}</div>
                      <div style={{ fontFamily: "'DM Sans'", fontSize: "10px", color: sel ? "#c9a84c90" : "#1a3a4a50" }}>{f.mo}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TIME SLOTS */}
          {step === 2 && (
            <div>
              <button onClick={() => setStep(1)} style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#2a9d8f", background: "none", border: "none", cursor: "pointer", marginBottom: "14px" }}>← Cambiar fecha</button>
              <h2 style={{ fontSize: "22px", fontWeight: 400, color: "#0a1628", textAlign: "center", marginBottom: "4px" }}>Horarios disponibles</h2>
              <p style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#1a3a4a80", textAlign: "center", marginBottom: "20px" }}>{fmtDate(date).wd} {fmtDate(date).day} {fmtDate(date).mo} · 60 min</p>
              <div className="grid grid-cols-3 gap-2">
                {slots.map(s => {
                  const sel = slot?.start === s.start; return (
                    <button key={s.start} disabled={!s.available} onClick={() => pickSlot(s)} className="sbtn rounded-xl py-3 text-center" style={{ background: sel ? "#0a1628" : s.available ? "rgba(255,255,255,.6)" : "rgba(0,0,0,.03)", border: sel ? "1px solid #c9a84c" : "1px solid rgba(201,168,76,.08)", cursor: s.available ? "pointer" : "not-allowed", opacity: s.available ? 1 : .35 }}>
                      <div style={{ fontFamily: "'DM Sans'", fontSize: "14px", fontWeight: 500, color: sel ? "#f8f6f1" : "#0a1628" }}>{s.start}</div>
                      <div style={{ fontFamily: "'DM Sans'", fontSize: "10px", color: sel ? "#c9a84c" : "#1a3a4a50" }}>a {s.end}</div>
                    </button>
                  );
                })}
              </div>
              {slots.filter(s => s.available).length === 0 && <p style={{ fontFamily: "'DM Sans'", fontSize: "13px", color: "#c9a84c", textAlign: "center", marginTop: "20px" }}>Sin horarios este día. Elige otra fecha.</p>}
            </div>
          )}

          {/* ZONES (domicilio) */}
          {step === 3 && isHome && (
            <div>
              <button onClick={() => setStep(2)} style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#2a9d8f", background: "none", border: "none", cursor: "pointer", marginBottom: "14px" }}>← Cambiar horario</button>
              <h2 style={{ fontSize: "22px", fontWeight: 400, color: "#0a1628", textAlign: "center", marginBottom: "20px" }}>Zona de visita</h2>
              {ZONE_GROUPS.map(group => (
                <div key={group.label} className="mb-4">
                  <p style={{ fontFamily: "'DM Sans'", fontSize: "11px", color: "#1a3a4a60", textTransform: "uppercase", letterSpacing: ".1em", marginBottom: "8px", fontWeight: 500 }}>{group.label}</p>
                  <div className="space-y-2">
                    {group.zones.map(z => {
                      const sel = zone?.id === z.id; return (
                        <button key={z.id} onClick={() => pickZone(z)} className="scard w-full text-left rounded-xl p-4" style={{ background: sel ? "#0a1628" : "rgba(255,255,255,.6)", border: sel ? "1px solid #c9a84c" : "1px solid rgba(201,168,76,.1)", cursor: "pointer" }}>
                          <div className="flex items-center justify-between">
                            <span style={{ fontFamily: "'DM Sans'", fontSize: "13px", color: sel ? "#f8f6f1" : "#0a1628" }}>{z.name}</span>
                            <span style={{ fontFamily: "'DM Sans'", fontSize: "14px", fontWeight: 600, color: "#c9a84c" }}>${z.price.toLocaleString()}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* PATIENT FORM */}
          {step === 4 && !done && (
            <div>
              <button onClick={() => setStep(isHome ? 3 : 2)} style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#2a9d8f", background: "none", border: "none", cursor: "pointer", marginBottom: "14px" }}>← Atrás</button>
              <h2 style={{ fontSize: "22px", fontWeight: 400, color: "#0a1628", textAlign: "center", marginBottom: "20px" }}>Tus datos</h2>

              {/* Summary */}
              <div className="rounded-2xl p-4 mb-6" style={{ background: "rgba(10,22,40,.04)", border: "1px solid rgba(201,168,76,.15)" }}>
                <div className="flex justify-between items-start">
                  <div>
                    <div style={{ fontFamily: "'DM Sans'", fontSize: "13px", fontWeight: 500, color: "#0a1628" }}>{svc?.name}</div>
                    <div style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#1a3a4a80", marginTop: "2px" }}>{fmtDate(date).wd} {fmtDate(date).day} {fmtDate(date).mo} · {slot?.start}–{slot?.end}</div>
                    {isHome && zone && <div style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#2a9d8f", marginTop: "2px" }}>{zone.name}</div>}
                  </div>
                  <div style={{ fontFamily: "'DM Sans'", fontSize: "18px", fontWeight: 600, color: "#c9a84c" }}>${total?.toLocaleString()}</div>
                </div>
              </div>

              <div className="space-y-4">
                <input className={inp} placeholder="Nombre completo del paciente *" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                <input className={inp} placeholder="WhatsApp (10 dígitos) *" type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
                <input className={inp} placeholder="Correo electrónico" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
                <input className={inp} placeholder="Edad del paciente" type="number" value={form.age} onChange={e => setForm({ ...form, age: e.target.value })} />
                {isHome && <>
                  <input className={inp} placeholder="Dirección completa *" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
                  <input className={inp} placeholder="Colonia, referencias, entre calles" value={form.addrDetail} onChange={e => setForm({ ...form, addrDetail: e.target.value })} />
                </>}
                <textarea className={inp + " resize-none"} placeholder="Motivo de consulta / padecimiento principal" rows={3} value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} />

                <button
                  onClick={submit}
                  disabled={!form.name || !form.phone || sending}
                  className="w-full rounded-xl py-4 mt-4 sbtn flex items-center justify-center gap-2"
                  style={{ background: form.name && form.phone && !sending ? "linear-gradient(135deg,#0a1628,#1a3a4a)" : "#ccc", color: "#f8f6f1", fontFamily: "'DM Sans'", fontSize: "14px", fontWeight: 500, border: "1px solid #c9a84c40", cursor: form.name && form.phone && !sending ? "pointer" : "not-allowed", letterSpacing: ".05em" }}
                >
                  {sending ? <><span className="spin inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full"></span> Enviando...</> : "Confirmar Cita"}
                </button>
                <p style={{ fontFamily: "'DM Sans'", fontSize: "11px", color: "#1a3a4a50", textAlign: "center" }}>Recibirás confirmación por WhatsApp en menos de 2 horas</p>
              </div>
            </div>
          )}

          {/* CONFIRMATION */}
          {step === 5 && (
            <div className="text-center py-8">
              <div style={{ fontSize: "48px", marginBottom: "16px" }}>◈</div>
              <h2 style={{ fontSize: "26px", fontWeight: 400, color: "#0a1628", marginBottom: "8px" }}>Cita registrada</h2>
              <div className="gl mx-auto my-4" style={{ height: "1px", width: "80px" }} />

              <div className="rounded-2xl p-6 text-left mx-auto" style={{ maxWidth: "360px", background: "rgba(255,255,255,.7)", border: "1px solid rgba(201,168,76,.2)" }}>
                <div className="space-y-3">
                  <div><div style={{ fontFamily: "'DM Sans'", fontSize: "10px", color: "#1a3a4a60", textTransform: "uppercase", letterSpacing: ".1em" }}>Paciente</div><div style={{ fontFamily: "'DM Sans'", fontSize: "14px", color: "#0a1628", fontWeight: 500 }}>{form.name}</div></div>
                  <div><div style={{ fontFamily: "'DM Sans'", fontSize: "10px", color: "#1a3a4a60", textTransform: "uppercase", letterSpacing: ".1em" }}>Servicio</div><div style={{ fontFamily: "'DM Sans'", fontSize: "14px", color: "#0a1628" }}>{svc?.name}</div></div>
                  <div><div style={{ fontFamily: "'DM Sans'", fontSize: "10px", color: "#1a3a4a60", textTransform: "uppercase", letterSpacing: ".1em" }}>Fecha y hora</div><div style={{ fontFamily: "'DM Sans'", fontSize: "14px", color: "#0a1628" }}>{fmtDate(date).wd} {fmtDate(date).day} {fmtDate(date).mo} · {slot?.start}–{slot?.end}</div></div>
                  {isHome && zone && <div><div style={{ fontFamily: "'DM Sans'", fontSize: "10px", color: "#1a3a4a60", textTransform: "uppercase", letterSpacing: ".1em" }}>Ubicación</div><div style={{ fontFamily: "'DM Sans'", fontSize: "14px", color: "#0a1628" }}>{zone.name}</div>{form.address && <div style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#1a3a4a80" }}>{form.address}</div>}</div>}
                  <div className="pt-2" style={{ borderTop: "1px solid rgba(201,168,76,.15)" }}>
                    <div className="flex justify-between items-center">
                      <span style={{ fontFamily: "'DM Sans'", fontSize: "12px", color: "#1a3a4a80" }}>Total</span>
                      <span style={{ fontFamily: "'DM Sans'", fontSize: "20px", fontWeight: 600, color: "#c9a84c" }}>${total?.toLocaleString()} MXN</span>
                    </div>
                  </div>
                </div>
              </div>

              {emailSent ? (
                <p style={{ fontFamily: "'DM Sans'", fontSize: "13px", color: "#2a9d8f", marginTop: "24px", lineHeight: 1.5 }}>
                  ✅ Notificación enviada.<br />Te contactaremos por WhatsApp para confirmar.
                </p>
              ) : (
                <p style={{ fontFamily: "'DM Sans'", fontSize: "13px", color: "#c9a84c", marginTop: "24px", lineHeight: 1.5 }}>
                  Tu cita fue registrada.<br />Te contactaremos por WhatsApp para confirmar.
                </p>
              )}

              <button onClick={reset} className="mt-8 rounded-xl py-3 px-8 sbtn" style={{ background: "transparent", border: "1px solid #0a162830", color: "#0a1628", fontFamily: "'DM Sans'", fontSize: "13px", cursor: "pointer" }}>Agendar otra cita</button>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="text-center pb-8 px-4">
        <div className="gl mx-auto mb-4" style={{ height: "1px", width: "60px" }} />
        <p style={{ fontFamily: "'DM Sans'", fontSize: "11px", color: "#1a3a4a40", lineHeight: 1.6 }}>AEVUMOON Longevity Center · San Pedro Garza García, N.L.</p>
      </div>
    </div>
  );
}
