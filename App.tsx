import { useState, useEffect, useRef, useCallback } from 'react'

// ─── Types ───────────────────────────────────────────────────────────────────
type Screen = 'tutorial' | 'medicion' | 'paquete' | 'derivacion' | 'alertas'
type NetworkStatus = 'online' | 'offline' | 'syncing'
type ResultClass = 'negativo' | 'repetir' | 'positivo' | null

interface Screening {
  id: string
  paciente: string
  fecha: string
  spo2Pre: number
  spo2Post: number
  altitud: number
  resultado: ResultClass
  syncStatus: 'synced' | 'pending' | 'failed'
}

interface LastScreening {
  spo2Pre: number
  spo2Post: number
  altitud: number
  resultado: ResultClass
  establecimiento: string
}

const DEFAULT_SCREENING: LastScreening = {
  spo2Pre: 90,
  spo2Post: 88,
  altitud: 3400,
  resultado: 'repetir',
  establecimiento: 'C.S. Huancavelica',
}

// ─── Altitude Thresholds ──────────────────────────────────────────────────────
function getAltitudeTier(alt: number): { label: string; tier: 1 | 2 | 3 } {
  if (alt < 2500) return { label: '0–2,499 m', tier: 1 }
  if (alt < 3600) return { label: '2,500–3,599 m', tier: 2 }
  return { label: '3,600–4,500 m', tier: 3 }
}

function getThresholds(tier: 1 | 2 | 3) {
  if (tier === 1) return { negMin: 95, repMin: 90, positMax: 89 }
  if (tier === 2) return { negMin: 92, repMin: 87, positMax: 86 }
  return { negMin: 88, repMin: 83, positMax: 82 }
}

function classifyResult(pre: number, post: number, alt: number): ResultClass {
  const { tier } = getAltitudeTier(alt)
  const { negMin, repMin } = getThresholds(tier)
  const minVal = Math.min(pre, post)
  const diff = Math.abs(pre - post)
  if (minVal >= negMin && diff <= 3) return 'negativo'
  if (minVal >= repMin && diff <= 4) return 'repetir'
  return 'positivo'
}

// ─── Icons (inline SVG) ───────────────────────────────────────────────────────
const IconTutorial = ({ active }: { active?: boolean }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? '#1a6fa8' : '#64748b'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4M12 8h.01" />
  </svg>
)
const IconMedicion = ({ active }: { active?: boolean }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? '#1a6fa8' : '#64748b'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
  </svg>
)
const IconPaquete = ({ active }: { active?: boolean }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? '#1a6fa8' : '#64748b'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="16" y1="13" x2="8" y2="13" />
    <line x1="16" y1="17" x2="8" y2="17" />
    <polyline points="10 9 9 9 8 9" />
  </svg>
)
const IconDerivacion = ({ active }: { active?: boolean }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? '#1a6fa8' : '#64748b'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
)
const IconAlertas = ({ active }: { active?: boolean }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? '#1a6fa8' : '#64748b'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
)
const IconCheck = ({ size = 20, color = '#059669' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
)
const IconWifi = ({ off }: { off?: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={off ? '#ea580c' : '#059669'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {off ? (
      <>
        <line x1="1" y1="1" x2="23" y2="23" />
        <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55" />
        <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39" />
        <path d="M10.71 5.05A16 16 0 0 1 22.56 9" />
        <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88" />
        <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
        <circle cx="12" cy="20" r="1" fill={off ? '#ea580c' : '#059669'} />
      </>
    ) : (
      <>
        <path d="M5 12.55a11 11 0 0 1 14.08 0" />
        <path d="M1.42 9a16 16 0 0 1 21.16 0" />
        <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
        <circle cx="12" cy="20" r="1" fill={off ? '#ea580c' : '#059669'} />
      </>
    )}
  </svg>
)
const IconSync = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1a6fa8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="1 4 1 10 7 10" />
    <polyline points="23 20 23 14 17 14" />
    <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" />
  </svg>
)
const IconPhone = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 1.11h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.69a16 16 0 0 0 6.29 6.29l.95-1.89a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
)
const IconMessage = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
)
const IconAlert = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
)
const IconSend = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" />
  </svg>
)

// ─── Shared Components ────────────────────────────────────────────────────────
function TopBar({ networkStatus, screen }: { networkStatus: NetworkStatus; screen: Screen }) {
  const titles: Record<Screen, string> = {
    tutorial: 'Tutorial de Tamizaje',
    medicion: 'Medición SpO₂',
    paquete: 'Paquete CARDIO',
    derivacion: 'Red de Derivación',
    alertas: 'Alertas y Sincronización',
  }
  return (
    <div style={{ background: '#0f4a73', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 32, height: 32, background: '#1a6fa8', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </div>
        <div>
          <div style={{ color: 'white', fontWeight: 700, fontSize: 14, lineHeight: 1.1, fontFamily: 'Outfit, sans-serif' }}>CardioScreen</div>
          <div style={{ color: '#7bb8e8', fontSize: 11, lineHeight: 1.1, fontFamily: 'Outfit, sans-serif' }}>{titles[screen]}</div>
        </div>
      </div>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px',
        background: networkStatus === 'offline' ? '#7f2d0a' : networkStatus === 'syncing' ? '#1e3a5f' : '#0d3b24',
        borderRadius: 20, border: `1px solid ${networkStatus === 'offline' ? '#c2440a' : networkStatus === 'syncing' ? '#1a6fa8' : '#059669'}`,
      }}>
        {networkStatus === 'syncing' ? <IconSync /> : <IconWifi off={networkStatus === 'offline'} />}
        <span style={{
          fontSize: 11, fontWeight: 600, letterSpacing: '0.02em', fontFamily: 'Outfit, sans-serif',
          color: networkStatus === 'offline' ? '#fb923c' : networkStatus === 'syncing' ? '#60a5fa' : '#34d399',
        }}>
          {networkStatus === 'offline' ? 'Sin Conexión' : networkStatus === 'syncing' ? 'Sincronizando' : 'En Línea'}
        </span>
      </div>
    </div>
  )
}

function BottomNav({ screen, setScreen }: { screen: Screen; setScreen: (s: Screen) => void }) {
  const items: { key: Screen; label: string; Icon: React.ComponentType<{ active?: boolean }> }[] = [
    { key: 'tutorial', label: 'Tutorial', Icon: IconTutorial },
    { key: 'medicion', label: 'Medición', Icon: IconMedicion },
    { key: 'paquete', label: 'Paquete', Icon: IconPaquete },
    { key: 'derivacion', label: 'Red', Icon: IconDerivacion },
    { key: 'alertas', label: 'Alertas', Icon: IconAlertas },
  ]
  return (
    <div style={{ background: '#ffffff', borderTop: '1px solid #e2e8f0', display: 'flex', flexShrink: 0, boxShadow: '0 -2px 12px rgba(0,0,0,0.07)' }}>
      {items.map(({ key, label, Icon }) => {
        const active = screen === key
        return (
          <button
            key={key}
            onClick={() => setScreen(key)}
            style={{
              flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              gap: 3, padding: '10px 4px', background: 'none', border: 'none', cursor: 'pointer',
              borderTop: active ? '2px solid #1a6fa8' : '2px solid transparent',
              transition: 'all 0.15s ease',
            }}
          >
            <Icon active={active} />
            <span style={{ fontSize: 10, fontWeight: active ? 600 : 400, color: active ? '#1a6fa8' : '#64748b', fontFamily: 'Outfit, sans-serif' }}>{label}</span>
          </button>
        )
      })}
    </div>
  )
}

function SectionCard({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{
      background: '#ffffff', borderRadius: 16, border: '1px solid #e2e8f0',
      padding: '16px', boxShadow: '0 1px 4px rgba(0,0,0,0.05)', ...style,
    }}>
      {children}
    </div>
  )
}

function BigButton({ onClick, children, color = '#1a6fa8', disabled, style }: {
  onClick?: () => void; children: React.ReactNode; color?: string; disabled?: boolean; style?: React.CSSProperties
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        width: '100%', minHeight: 56, padding: '14px 20px', borderRadius: 14,
        background: disabled ? '#94a3b8' : color, color: '#fff',
        fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: 16,
        border: 'none', cursor: disabled ? 'not-allowed' : 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
        boxShadow: disabled ? 'none' : `0 4px 14px ${color}55`,
        transition: 'all 0.15s ease', ...style,
      }}
    >
      {children}
    </button>
  )
}

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <div style={{ fontSize: 12, fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6, fontFamily: 'Outfit, sans-serif' }}>
      {children}{required && <span style={{ color: '#dc2626', marginLeft: 4 }}>*</span>}
    </div>
  )
}

function NumInput({ value, onChange, placeholder, min, max }: {
  value: string; onChange: (v: string) => void; placeholder?: string; min?: number; max?: number
}) {
  return (
    <input
      type="number"
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      min={min}
      max={max}
      style={{
        width: '100%', minHeight: 56, padding: '14px 16px', borderRadius: 12,
        border: '2px solid #e2e8f0', background: '#f8fafd',
        fontFamily: 'JetBrains Mono, monospace', fontWeight: 600, fontSize: 22,
        color: '#0f4a73', textAlign: 'center', outline: 'none',
        transition: 'border-color 0.15s',
      }}
      onFocus={e => { e.currentTarget.style.borderColor = '#1a6fa8' }}
      onBlur={e => { e.currentTarget.style.borderColor = '#e2e8f0' }}
    />
  )
}

// ─── Screen 1: Tutorial ───────────────────────────────────────────────────────
function TutorialScreen() {
  const [step, setStep] = useState(0)
  const [checks, setChecks] = useState<Record<string, boolean>>({
    despierto: false, tranquilo: false, piel_caliente: false, sin_luz: false,
  })
  const [timerActive, setTimerActive] = useState(false)
  const [timerSeconds, setTimerSeconds] = useState(45)
  const [timerDone, setTimerDone] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const steps = [
    {
      title: 'Preparación del Recién Nacido',
      desc: 'Antes de colocar el sensor, verifique las condiciones del recién nacido y el entorno.',
      visual: 'checklist',
    },
    {
      title: 'Sensor Preductal — Mano Derecha',
      desc: 'Coloque el sensor en la palma o la base del pulgar de la mano derecha. Asegure que cubra bien el tejido.',
      visual: 'preductal',
    },
    {
      title: 'Sensor Postductal — Pie Derecho',
      desc: 'Retire el primer sensor y colóquelo en el arco plantar del pie derecho (o izquierdo). Evite el talón.',
      visual: 'postductal',
    },
    {
      title: 'Estabilización de la Señal',
      desc: 'Espere 30–60 segundos para la estabilización de la onda de pulso antes de registrar la lectura.',
      visual: 'timer',
    },
  ]

  const allChecked = Object.values(checks).every(Boolean)
  const progress = ((step + 1) / steps.length) * 100

  useEffect(() => {
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [])

  const startTimer = () => {
    if (timerActive || timerDone) return
    setTimerActive(true)
    intervalRef.current = setInterval(() => {
      setTimerSeconds(s => {
        if (s <= 1) {
          if (intervalRef.current) clearInterval(intervalRef.current)
          setTimerActive(false)
          setTimerDone(true)
          return 0
        }
        return s - 1
      })
    }, 1000)
  }

  const resetTimer = () => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    setTimerActive(false)
    setTimerDone(false)
    setTimerSeconds(45)
  }

  const checkItems = [
    { key: 'despierto', label: 'Recién nacido despierto' },
    { key: 'tranquilo', label: 'Recién nacido tranquilo (no llorando)' },
    { key: 'piel_caliente', label: 'Piel tibia y bien perfundida' },
    { key: 'sin_luz', label: 'Sin interferencia de luz directa' },
  ]

  const circum = 2 * Math.PI * 42
  const dashOffset = circum * (timerSeconds / 45)

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Progress */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ flex: 1, height: 6, background: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${progress}%`, background: '#1a6fa8', borderRadius: 3, transition: 'width 0.3s ease' }} />
        </div>
        <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', fontFamily: 'Outfit, sans-serif', whiteSpace: 'nowrap' }}>
          Paso {step + 1} de {steps.length}
        </span>
      </div>

      {/* Step Pills */}
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
        {steps.map((s, i) => (
          <button
            key={i}
            onClick={() => setStep(i)}
            style={{
              flexShrink: 0, padding: '6px 14px', borderRadius: 20,
              background: i === step ? '#1a6fa8' : i < step ? '#c8ddf5' : '#f1f5f9',
              color: i === step ? '#fff' : i < step ? '#155d8f' : '#64748b',
              border: 'none', cursor: 'pointer', fontFamily: 'Outfit, sans-serif',
              fontWeight: 600, fontSize: 12,
            }}
          >
            {i < step ? '✓ ' : ''}{i + 1}. {s.title.split(' ')[0]}
          </button>
        ))}
      </div>

      {/* Step Card */}
      <SectionCard>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#1a6fa8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
          Paso {step + 1}
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, color: '#0f4a73', marginBottom: 8, fontFamily: 'Outfit, sans-serif' }}>
          {steps[step].title}
        </div>
        <div style={{ fontSize: 14, color: '#475569', lineHeight: 1.6, marginBottom: 16, fontFamily: 'Outfit, sans-serif' }}>
          {steps[step].desc}
        </div>

        {/* Visuals */}
        {steps[step].visual === 'checklist' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {checkItems.map(({ key, label }) => (
              <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: checks[key] ? '#d1fae5' : '#f8fafd', borderRadius: 12, border: `2px solid ${checks[key] ? '#6ee7b7' : '#e2e8f0'}`, cursor: 'pointer', transition: 'all 0.15s' }}>
                <div style={{ width: 24, height: 24, borderRadius: 8, border: `2px solid ${checks[key] ? '#059669' : '#cbd5e1'}`, background: checks[key] ? '#059669' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'all 0.15s' }}>
                  {checks[key] && <IconCheck size={14} color="#fff" />}
                </div>
                <input type="checkbox" style={{ display: 'none' }} checked={checks[key]} onChange={e => setChecks(c => ({ ...c, [key]: e.target.checked }))} />
                <span style={{ fontSize: 14, fontWeight: 500, color: checks[key] ? '#065f46' : '#334155', fontFamily: 'Outfit, sans-serif' }}>{label}</span>
              </label>
            ))}
            {!allChecked && (
              <div style={{ padding: '10px 14px', background: '#fef9c3', borderRadius: 10, border: '1px solid #fde047', fontSize: 13, color: '#713f12', fontFamily: 'Outfit, sans-serif', fontWeight: 500 }}>
                ⚠ Complete todas las verificaciones antes de continuar.
              </div>
            )}
          </div>
        )}

        {steps[step].visual === 'preductal' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div style={{ width: '100%', background: '#eef2f7', borderRadius: 16, padding: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 8 }}>
              <svg width="160" height="120" viewBox="0 0 160 120">
                {/* Hand outline */}
                <rect x="55" y="40" width="50" height="60" rx="10" fill="#fde8d8" stroke="#c97a5b" strokeWidth="2" />
                {/* Fingers */}
                {[60, 74, 88, 102].map((x, i) => (
                  <rect key={i} x={x} y={16 + i * 2} width="14" height="32" rx="7" fill="#fde8d8" stroke="#c97a5b" strokeWidth="1.5" />
                ))}
                {/* Thumb */}
                <rect x="36" y="50" width="22" height="14" rx="7" fill="#fde8d8" stroke="#c97a5b" strokeWidth="1.5" />
                {/* Sensor on thumb area */}
                <rect x="34" y="48" width="26" height="18" rx="6" fill="#1a6fa8" opacity="0.85" />
                <rect x="38" y="52" width="18" height="10" rx="4" fill="#7bb8e8" opacity="0.7" />
                {/* Label */}
                <text x="80" y="115" textAnchor="middle" fontSize="11" fill="#155d8f" fontWeight="700" fontFamily="Outfit, sans-serif">MANO DERECHA</text>
                {/* Red dot preductal indicator */}
                <circle cx="80" cy="8" r="5" fill="#1d95a1" />
                <text x="80" y="5" textAnchor="middle" fontSize="8" fill="white" fontWeight="700">Pre</text>
              </svg>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <div style={{ width: 12, height: 12, borderRadius: 3, background: '#1a6fa8' }} />
                <span style={{ fontSize: 13, color: '#334155', fontFamily: 'Outfit, sans-serif', fontWeight: 500 }}>Sensor = azul = preductal</span>
              </div>
            </div>
            <div style={{ padding: '10px 14px', background: '#e8f1fb', borderRadius: 10, border: '1px solid #c8ddf5', fontSize: 13, color: '#155d8f', fontFamily: 'Outfit, sans-serif', fontWeight: 500, width: '100%' }}>
              💡 La mano derecha mide la saturación <strong>antes</strong> del conducto arterioso (preductal). Use siempre la mano <strong>derecha</strong>.
            </div>
          </div>
        )}

        {steps[step].visual === 'postductal' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div style={{ width: '100%', background: '#eef2f7', borderRadius: 16, padding: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 8 }}>
              <svg width="160" height="120" viewBox="0 0 160 120">
                {/* Foot outline */}
                <ellipse cx="80" cy="75" rx="38" ry="28" fill="#fde8d8" stroke="#c97a5b" strokeWidth="2" />
                {/* Toes */}
                {[-24, -12, 0, 12, 22].map((ox, i) => (
                  <ellipse key={i} cx={80 + ox} cy={48} rx={i === 0 ? 7 : 5} ry={i === 0 ? 9 : 7} fill="#fde8d8" stroke="#c97a5b" strokeWidth="1.5" />
                ))}
                {/* Sensor on arch */}
                <ellipse cx="80" cy="82" rx="22" ry="14" fill="#1d95a1" opacity="0.85" />
                <ellipse cx="80" cy="82" rx="14" ry="8" fill="#7dd3dc" opacity="0.7" />
                {/* Label */}
                <text x="80" y="115" textAnchor="middle" fontSize="11" fill="#155d8f" fontWeight="700" fontFamily="Outfit, sans-serif">PIE DERECHO</text>
                <circle cx="80" cy="8" r="5" fill="#2aabb8" />
                <text x="80" y="5" textAnchor="middle" fontSize="8" fill="white" fontWeight="700">Post</text>
              </svg>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <div style={{ width: 12, height: 12, borderRadius: 3, background: '#1d95a1' }} />
                <span style={{ fontSize: 13, color: '#334155', fontFamily: 'Outfit, sans-serif', fontWeight: 500 }}>Sensor = verde azulado = postductal</span>
              </div>
            </div>
            <div style={{ padding: '10px 14px', background: '#e0f7f9', borderRadius: 10, border: '1px solid #b2ebf2', fontSize: 13, color: '#0a6b75', fontFamily: 'Outfit, sans-serif', fontWeight: 500, width: '100%' }}>
              💡 El pie mide la saturación <strong>después</strong> del conducto arterioso (postductal). Evite el talón; use el arco plantar.
            </div>
          </div>
        )}

        {steps[step].visual === 'timer' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <div style={{ position: 'relative', width: 100, height: 100 }}>
              <svg width="100" height="100" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="50" cy="50" r="42" fill="none" stroke="#e2e8f0" strokeWidth="8" />
                <circle cx="50" cy="50" r="42" fill="none" stroke={timerDone ? '#059669' : '#1a6fa8'} strokeWidth="8"
                  strokeDasharray={circum} strokeDashoffset={timerDone ? 0 : dashOffset} strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 1s linear' }} />
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 24, fontWeight: 600, color: timerDone ? '#059669' : '#0f4a73' }}>
                  {timerDone ? '✓' : timerSeconds}
                </span>
                {!timerDone && <span style={{ fontSize: 10, color: '#64748b', fontFamily: 'Outfit, sans-serif' }}>seg</span>}
              </div>
            </div>
            {timerDone ? (
              <div style={{ padding: '10px 20px', background: '#d1fae5', borderRadius: 10, fontSize: 14, color: '#065f46', fontWeight: 600, fontFamily: 'Outfit, sans-serif' }}>
                ✓ Señal estabilizada. Listo para registrar.
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 10, width: '100%' }}>
                <BigButton onClick={startTimer} disabled={timerActive} color="#1a6fa8" style={{ flex: 1, minHeight: 48 }}>
                  {timerActive ? 'Esperando...' : 'Iniciar Temporizador'}
                </BigButton>
                <button onClick={resetTimer} style={{ padding: '10px 16px', borderRadius: 12, border: '2px solid #e2e8f0', background: '#f8fafd', cursor: 'pointer', fontSize: 20, minHeight: 48 }}>↺</button>
              </div>
            )}
            <div style={{ fontSize: 13, color: '#64748b', fontFamily: 'Outfit, sans-serif', textAlign: 'center' }}>
              Espere 30–60 segundos para que la onda de pulso se estabilice antes de leer el valor.
            </div>
          </div>
        )}
      </SectionCard>

      {/* Navigation */}
      <div style={{ display: 'flex', gap: 10 }}>
        {step > 0 && (
          <button onClick={() => setStep(s => s - 1)} style={{ flex: 1, minHeight: 52, borderRadius: 14, border: '2px solid #e2e8f0', background: '#f8fafd', cursor: 'pointer', fontFamily: 'Outfit, sans-serif', fontWeight: 600, fontSize: 15, color: '#475569' }}>
            ← Anterior
          </button>
        )}
        {step < steps.length - 1 ? (
          <BigButton
            onClick={() => step === 0 && !allChecked ? null : setStep(s => s + 1)}
            disabled={step === 0 && !allChecked}
            style={{ flex: 1, minHeight: 52 }}
          >
            Siguiente →
          </BigButton>
        ) : (
          <BigButton color={timerDone ? '#059669' : '#94a3b8'} disabled={!timerDone} style={{ flex: 1, minHeight: 52 }}>
            ✓ Tutorial Completado
          </BigButton>
        )}
      </div>
    </div>
  )
}

// ─── Facility list grouped by region ─────────────────────────────────────────
const FACILITIES_BY_REGION: Record<string, { name: string; altitud: number }[]> = {
  'Huancavelica': [
    { name: 'C.S. Huancavelica', altitud: 3400 },
    { name: 'C.S. Lircay', altitud: 3270 },
    { name: 'Hospital Departamental Huancavelica', altitud: 3408 },
    { name: 'C.S. Acobamba', altitud: 3423 },
  ],
  'Cusco': [
    { name: 'Hospital Regional Cusco', altitud: 3399 },
    { name: 'C.S. Espinar', altitud: 3989 },
    { name: 'C.S. Sicuani', altitud: 3574 },
    { name: 'Hospital Antonio Lorena', altitud: 3360 },
  ],
  'Puno': [
    { name: 'C.S. Puno', altitud: 3827 },
    { name: 'Hospital Regional Manuel Núñez Butrón', altitud: 3850 },
    { name: 'C.S. Juliaca', altitud: 3824 },
    { name: 'C.S. Ilave', altitud: 3870 },
  ],
  'Junín': [
    { name: 'Hospital El Carmen Huancayo', altitud: 3259 },
    { name: 'C.S. La Oroya', altitud: 3726 },
    { name: 'C.S. Tarma', altitud: 3050 },
    { name: 'C.S. Junín', altitud: 4105 },
  ],
  'Ayacucho': [
    { name: 'C.S. Ayacucho', altitud: 2746 },
    { name: 'Hospital Regional de Ayacucho', altitud: 2761 },
    { name: 'C.S. Huanta', altitud: 2656 },
    { name: 'C.S. Puquio', altitud: 3219 },
  ],
  'Arequipa': [
    { name: 'Hospital Regional Honorio Delgado', altitud: 2328 },
    { name: 'C.S. Camaná', altitud: 15 },
    { name: 'C.S. Chivay', altitud: 3635 },
    { name: 'C.S. Mollendo', altitud: 18 },
  ],
  'Lima': [
    { name: 'Hospital Loayza', altitud: 154 },
    { name: 'Hospital Rebagliati', altitud: 134 },
    { name: 'C.S. San Juan de Lurigancho', altitud: 232 },
    { name: 'C.S. Villa El Salvador', altitud: 43 },
  ],
}
const REGIONS = Object.keys(FACILITIES_BY_REGION)

// ─── Screen 2: Measurement ────────────────────────────────────────────────────
function MedicionScreen({ networkStatus, onSubmitScreening }: { networkStatus: NetworkStatus; onSubmitScreening: (data: LastScreening) => void }) {
  // Altitude source state: 'asking' | 'detecting' | 'gps' | 'manual-edit' | 'denied'
  type AltSource = 'asking' | 'detecting' | 'gps' | 'manual-edit' | 'denied'
  const [altSource, setAltSource] = useState<AltSource>('asking')
  const [altitud, setAltitud] = useState('')
  const [manualInput, setManualInput] = useState('')
  const [facilityIdx, setFacilityIdx] = useState(0)
  const [region, setRegion] = useState('')
  // Tab within 'denied' mode: 'list' | 'escribir'
  const [deniedTab, setDeniedTab] = useState<'list' | 'escribir'>('list')
  const [deniedManual, setDeniedManual] = useState('')

  const [spo2Pre, setSpo2Pre] = useState('')
  const [spo2Post, setSpo2Post] = useState('')
  const [intentos, setIntentos] = useState(1)
  const [submitted, setSubmitted] = useState(false)

  // Effective altitude based on source
  const deniedListAlt = region && FACILITIES_BY_REGION[region]?.[facilityIdx]
    ? FACILITIES_BY_REGION[region][facilityIdx].altitud : 0
  const effectiveAlt =
    altSource === 'gps' ? parseInt(altitud) || 0
    : altSource === 'manual-edit' ? parseInt(manualInput) || 0
    : altSource === 'denied' && deniedTab === 'list' ? deniedListAlt
    : altSource === 'denied' && deniedTab === 'escribir' ? parseInt(deniedManual) || 0
    : 0

  const alt = effectiveAlt
  const establecimiento =
    altSource === 'denied' && deniedTab === 'list' && region && FACILITIES_BY_REGION[region]?.[facilityIdx]
      ? FACILITIES_BY_REGION[region][facilityIdx].name
      : 'Establecimiento (altitud ingresada manualmente)'
  const pre = parseInt(spo2Pre)
  const post = parseInt(spo2Post)
  const diff = !isNaN(pre) && !isNaN(post) ? Math.abs(pre - post) : null
  const { tier } = getAltitudeTier(alt)
  const { negMin, repMin } = getThresholds(tier)
  const result: ResultClass = !isNaN(pre) && !isNaN(post) && pre > 0 && post > 0 && alt > 0 ? classifyResult(pre, post, alt) : null

  const handleAcceptLocation = () => {
    setAltSource('detecting')
    // Simulate GPS detection with 1.5s delay
    setTimeout(() => {
      const simulated = 3400
      setAltitud(String(simulated))
      setAltSource('gps')
    }, 1500)
  }

  const handleDenyLocation = () => {
    setRegion('')
    setFacilityIdx(0)
    setDeniedTab('list')
    setDeniedManual('')
    setAltSource('denied')
  }

  const handleEditManually = () => {
    setManualInput(altitud)
    setAltSource('manual-edit')
  }

  const handleManualConfirm = () => {
    setAltSource('gps') // treat confirmed manual as fixed value
    setAltitud(manualInput)
  }

  const resultConfig = {
    negativo: { label: 'NEGATIVO', sub: 'Resultado normal. No se requiere acción inmediata.', bg: '#d1fae5', border: '#6ee7b7', text: '#065f46', solid: '#059669', icon: '✓' },
    repetir: { label: 'REPETIR EN 1 HORA', sub: 'Resultado limítrofe. Repita la prueba en 1 hora.', bg: '#fef9c3', border: '#fde047', text: '#713f12', solid: '#ca8a04', icon: '⚠' },
    positivo: { label: 'POSITIVO', sub: 'Valores críticos. Derive al especialista de inmediato.', bg: '#fee2e2', border: '#fca5a5', text: '#7f1d1d', solid: '#dc2626', icon: '✕' },
  }

  const tierBanner = alt > 0 ? {
    1: { label: 'Nivel Mar (0–2,499 m)', desc: `SpO₂ ≥ ${negMin}% normal • ${repMin}–${negMin - 1}% repetir • < ${repMin}% derivar`, bg: '#e8f1fb', border: '#c8ddf5', text: '#155d8f' },
    2: { label: 'Altitud Media (2,500–3,599 m)', desc: `SpO₂ ≥ ${negMin}% normal • ${repMin}–${negMin - 1}% repetir • < ${repMin}% derivar`, bg: '#e0f7f9', border: '#b2ebf2', text: '#0a6b75' },
    3: { label: 'Gran Altitud (3,600–4,500 m)', desc: `SpO₂ ≥ ${negMin}% normal • ${repMin}–${negMin - 1}% repetir • < ${repMin}% derivar`, bg: '#fef9c3', border: '#fde047', text: '#713f12' },
  }[tier] : null

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>

      {/* ── Location Permission Modal ── */}
      {altSource === 'asking' && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(10,30,55,0.72)', zIndex: 100, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: '0 0 24px' }}>
          <div style={{ background: '#fff', borderRadius: 24, padding: '28px 24px 20px', maxWidth: 390, width: '100%', boxShadow: '0 24px 60px rgba(0,0,0,0.35)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
              <div style={{ width: 52, height: 52, borderRadius: 16, background: '#e8f1fb', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1a6fa8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <div>
                <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: 17, color: '#0f4a73', lineHeight: 1.2 }}>Permiso de Ubicación</div>
                <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: 12, color: '#64748b', marginTop: 3 }}>CardioScreen · una vez por sesión</div>
              </div>
            </div>
            <p style={{ fontFamily: 'Outfit, sans-serif', fontSize: 14, color: '#334155', lineHeight: 1.65, marginBottom: 22 }}>
              Usamos tu ubicación para <strong>ajustar automáticamente el cálculo de oxígeno</strong> según la altura de tu zona. La altitud afecta los valores normales de SpO₂ en recién nacidos.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button onClick={handleAcceptLocation} style={{ width: '100%', minHeight: 52, borderRadius: 14, background: '#1a6fa8', color: '#fff', fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: 15, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, boxShadow: '0 4px 14px #1a6fa855' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                Permitir ubicación
              </button>
              <button onClick={handleDenyLocation} style={{ width: '100%', minHeight: 48, borderRadius: 14, background: '#f1f5f9', color: '#64748b', fontFamily: 'Outfit, sans-serif', fontWeight: 600, fontSize: 14, border: '2px solid #e2e8f0', cursor: 'pointer' }}>
                No permitir — ingresar altitud manualmente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Altitude */}
      <SectionCard>
        <Label required>Altitud de la Instalación</Label>

        {/* Detecting state */}
        {altSource === 'detecting' && (
          <div style={{ minHeight: 56, borderRadius: 12, border: '2px solid #c8ddf5', background: '#e8f1fb', display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px' }}>
            <div style={{ width: 20, height: 20, borderRadius: 10, border: '3px solid #1a6fa8', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite', flexShrink: 0 }} />
            <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: 14, color: '#155d8f', fontWeight: 600 }}>Obteniendo altitud por GPS...</span>
          </div>
        )}

        {/* GPS detected */}
        {altSource === 'gps' && (
          <div style={{ minHeight: 56, borderRadius: 12, border: '2px solid #6ee7b7', background: '#f0fdf4', display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px' }}>
            <span style={{ fontSize: 20, flexShrink: 0 }}>📍</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, fontSize: 22, color: '#0f4a73', lineHeight: 1 }}>{altitud} <span style={{ fontSize: 14, fontWeight: 500, color: '#64748b' }}>m.s.n.m.</span></div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: 11, color: '#059669', fontWeight: 600, marginTop: 2 }}>Detectado automáticamente</div>
            </div>
            <button onClick={handleEditManually} style={{ flexShrink: 0, padding: '6px 12px', borderRadius: 8, border: '1.5px solid #c8ddf5', background: '#fff', color: '#1a6fa8', fontFamily: 'Outfit, sans-serif', fontWeight: 600, fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              Editar
            </button>
          </div>
        )}

        {/* Manual edit */}
        {altSource === 'manual-edit' && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
            <div style={{ flex: 1 }}>
              <NumInput value={manualInput} onChange={setManualInput} placeholder="m.s.n.m." min={0} max={5000} />
            </div>
            <button onClick={handleManualConfirm} style={{ flexShrink: 0, padding: '0 16px', borderRadius: 12, background: '#1a6fa8', color: '#fff', border: 'none', cursor: 'pointer', fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: 13, minHeight: 56 }}>
              Guardar
            </button>
          </div>
        )}

        {/* Denied — two-tab fallback */}
        {altSource === 'denied' && (
          <div>
            {/* Notice */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', background: '#fff7ed', borderRadius: 10, border: '1px solid #fed7aa', marginBottom: 12 }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: 12, color: '#9a3412', fontWeight: 500 }}>Ubicación no disponible — ingresa la altitud manualmente.</span>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 12, background: '#f1f5f9', borderRadius: 10, padding: 4 }}>
              {([
                { key: 'list', label: 'Elegir de la lista' },
                { key: 'escribir', label: 'Escribir altitud' },
              ] as const).map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setDeniedTab(key)}
                  style={{
                    flex: 1, padding: '9px 8px', borderRadius: 8, border: 'none', cursor: 'pointer',
                    fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: 13,
                    background: deniedTab === key ? '#fff' : 'transparent',
                    color: deniedTab === key ? '#1a6fa8' : '#64748b',
                    boxShadow: deniedTab === key ? '0 1px 4px rgba(0,0,0,0.10)' : 'none',
                    transition: 'all 0.15s',
                  }}
                >
                  {key === 'list' ? '🏥 ' : '✏️ '}{label}
                </button>
              ))}
            </div>

            {/* Tab: region → facility cascade */}
            {deniedTab === 'list' && (() => {
              const facilidades = region ? FACILITIES_BY_REGION[region] : []
              const selectedFacility = region && facilidades[facilityIdx] ? facilidades[facilityIdx] : null
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {/* Step 1: Region */}
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6, fontFamily: 'Outfit, sans-serif' }}>
                      Paso 1 — Región
                    </div>
                    <div style={{ position: 'relative' }}>
                      <select
                        value={region}
                        onChange={e => { setRegion(e.target.value); setFacilityIdx(0) }}
                        style={{ width: '100%', minHeight: 52, padding: '12px 44px 12px 16px', borderRadius: 12, border: `2px solid ${region ? '#c8ddf5' : '#e2e8f0'}`, background: region ? '#e8f1fb' : '#f8fafd', fontFamily: 'Outfit, sans-serif', fontWeight: 600, fontSize: 14, color: region ? '#0f4a73' : '#94a3b8', outline: 'none', appearance: 'none', cursor: 'pointer' }}
                        onFocus={e => { e.currentTarget.style.borderColor = '#1a6fa8' }}
                        onBlur={e => { e.currentTarget.style.borderColor = region ? '#c8ddf5' : '#e2e8f0' }}
                      >
                        <option value="">Selecciona una región...</option>
                        {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                      <div style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Facility — only when region chosen */}
                  {region && (
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 6, fontFamily: 'Outfit, sans-serif' }}>
                        Paso 2 — Establecimiento
                      </div>
                      <div style={{ position: 'relative' }}>
                        <select
                          value={facilityIdx}
                          onChange={e => setFacilityIdx(Number(e.target.value))}
                          style={{ width: '100%', minHeight: 52, padding: '12px 44px 12px 16px', borderRadius: 12, border: '2px solid #6ee7b7', background: '#f0fdf4', fontFamily: 'Outfit, sans-serif', fontWeight: 600, fontSize: 14, color: '#0f4a73', outline: 'none', appearance: 'none', cursor: 'pointer' }}
                          onFocus={e => { e.currentTarget.style.borderColor = '#059669' }}
                          onBlur={e => { e.currentTarget.style.borderColor = '#6ee7b7' }}
                        >
                          {facilidades.map((f, i) => (
                            <option key={i} value={i}>{f.name} — {f.altitud.toLocaleString('es-PE')} m.s.n.m.</option>
                          ))}
                        </select>
                        <div style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Result chip */}
                  {selectedFacility ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', background: '#d1fae5', borderRadius: 10, border: '1px solid #6ee7b7' }}>
                      <span style={{ fontSize: 14 }}>📍</span>
                      <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: 12, color: '#065f46', fontWeight: 600 }}>
                        Altitud seleccionada: <strong>{selectedFacility.altitud.toLocaleString('es-PE')} m.s.n.m.</strong>
                      </span>
                    </div>
                  ) : (
                    <div style={{ padding: '9px 12px', background: '#f8fafd', borderRadius: 10, border: '1px dashed #cbd5e1' }}>
                      <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: 12, color: '#94a3b8' }}>
                        Selecciona una región para ver los establecimientos disponibles.
                      </span>
                    </div>
                  )}
                </div>
              )
            })()}

            {/* Tab: free numeric input */}
            {deniedTab === 'escribir' && (
              <div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
                  <div style={{ flex: 1 }}>
                    <NumInput value={deniedManual} onChange={setDeniedManual} placeholder="m.s.n.m." min={0} max={5000} />
                  </div>
                  <div style={{ flexShrink: 0, padding: '10px 14px', background: '#eef2f7', borderRadius: 12, border: '1px solid #e2e8f0', minHeight: 56, display: 'flex', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: 13, fontWeight: 500, color: '#64748b' }}>m.s.n.m.</span>
                  </div>
                </div>
                {(parseInt(deniedManual) || 0) === 0 && (
                  <div style={{ marginTop: 6, fontSize: 11, color: '#94a3b8', fontFamily: 'Outfit, sans-serif' }}>
                    Ingresa la altitud exacta de tu ubicación en metros sobre el nivel del mar.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tier banner — shown when altitude is known */}
        {tierBanner && (
          <div style={{ marginTop: 10, padding: '10px 14px', background: tierBanner.bg, borderRadius: 10, border: `1px solid ${tierBanner.border}` }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: tierBanner.text, fontFamily: 'Outfit, sans-serif' }}>{tierBanner.label}</div>
            <div style={{ fontSize: 12, color: tierBanner.text, fontFamily: 'Outfit, sans-serif', marginTop: 2, opacity: 0.8 }}>{tierBanner.desc}</div>
          </div>
        )}
      </SectionCard>

      {/* SpO2 Inputs */}
      <SectionCard>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div>
            <Label required>SpO₂ Preductal</Label>
            <div style={{ fontSize: 11, color: '#64748b', marginBottom: 8, fontFamily: 'Outfit, sans-serif' }}>Mano Derecha</div>
            <NumInput value={spo2Pre} onChange={setSpo2Pre} placeholder="–" min={50} max={100} />
            <div style={{ textAlign: 'center', marginTop: 6, fontSize: 18 }}>🤚</div>
          </div>
          <div>
            <Label required>SpO₂ Postductal</Label>
            <div style={{ fontSize: 11, color: '#64748b', marginBottom: 8, fontFamily: 'Outfit, sans-serif' }}>Pie Derecho</div>
            <NumInput value={spo2Post} onChange={setSpo2Post} placeholder="–" min={50} max={100} />
            <div style={{ textAlign: 'center', marginTop: 6, fontSize: 18 }}>🦶</div>
          </div>
        </div>
        {diff !== null && (
          <div style={{ marginTop: 14, padding: '12px 16px', background: diff > 3 ? '#fee2e2' : '#eef2f7', borderRadius: 12, border: `1px solid ${diff > 3 ? '#fca5a5' : '#e2e8f0'}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: diff > 3 ? '#7f1d1d' : '#475569', fontFamily: 'Outfit, sans-serif' }}>Diferencial Pre–Post</span>
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, fontSize: 22, color: diff > 3 ? '#dc2626' : '#0f4a73' }}>
              {diff}%
            </span>
          </div>
        )}
      </SectionCard>

      {/* Result Card */}
      {result && (() => {
        const cfg = resultConfig[result]
        return (
          <div style={{ padding: '20px', background: cfg.bg, borderRadius: 16, border: `2px solid ${cfg.border}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 52, height: 52, borderRadius: 14, background: cfg.solid, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: `0 4px 12px ${cfg.solid}44` }}>
                <span style={{ fontSize: 24, color: '#fff', fontWeight: 700 }}>{cfg.icon}</span>
              </div>
              <div>
                <div style={{ fontSize: 18, fontWeight: 800, color: cfg.text, fontFamily: 'Outfit, sans-serif', letterSpacing: '0.02em' }}>{cfg.label}</div>
                <div style={{ fontSize: 13, color: cfg.text, opacity: 0.8, fontFamily: 'Outfit, sans-serif', marginTop: 2 }}>{cfg.sub}</div>
              </div>
            </div>
            {result === 'repetir' && (
              <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#713f12', fontFamily: 'Outfit, sans-serif' }}>Intento N°:</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  {[1, 2, 3].map(n => (
                    <button key={n} onClick={() => setIntentos(n)} style={{ width: 40, height: 40, borderRadius: 10, border: `2px solid ${n <= intentos ? '#ca8a04' : '#fde047'}`, background: n <= intentos ? '#ca8a04' : '#fef9c3', color: n <= intentos ? '#fff' : '#713f12', fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, fontSize: 16, cursor: 'pointer' }}>{n}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      })()}

      {/* Attempt counter */}
      {!result && (
        <div style={{ padding: '12px 16px', background: '#f8fafd', borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13, color: '#64748b', fontFamily: 'Outfit, sans-serif', textAlign: 'center' }}>
          Ingrese ambas lecturas SpO₂ para obtener el resultado clasificado.
        </div>
      )}

      {result && !submitted && (
        <BigButton
          onClick={() => {
            setSubmitted(true)
            onSubmitScreening({ spo2Pre: pre, spo2Post: post, altitud: alt, resultado: result, establecimiento })
          }}
          color="#0f4a73"
        >
          <IconSend /> Guardar y Continuar
        </BigButton>
      )}
      {submitted && (
        <div style={{ padding: '16px', background: '#d1fae5', borderRadius: 14, border: '1px solid #6ee7b7', display: 'flex', alignItems: 'center', gap: 12 }}>
          <IconCheck size={24} color="#059669" />
          <span style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 600, color: '#065f46', fontSize: 15 }}>
            {networkStatus === 'offline' ? 'Guardado localmente. Se sincronizará cuando haya conexión.' : 'Registro guardado y sincronizado.'}
          </span>
        </div>
      )}
    </div>
  )
}

// ─── Screen 3: CARDIO-PACKET ───────────────────────────────────────────────────
function PaqueteScreen({ networkStatus, screening }: { networkStatus: NetworkStatus; screening: LastScreening }) {
  const [sintomas, setSintomas] = useState<Record<string, boolean>>({
    cianosis: false, taquipnea: false, soplo: false, pulsos_debiles: false, dificultad_resp: false,
  })
  const [sendState, setSendState] = useState<'idle' | 'sending' | 'sent' | 'queued'>('idle')
  const resultLabel = { negativo: 'NEGATIVO', repetir: 'REPETIR', positivo: 'POSITIVO' }[screening.resultado || 'repetir']
  const diferencial = Math.abs(screening.spo2Pre - screening.spo2Post)

  const sitomasList = [
    { key: 'cianosis', label: 'Cianosis central', icon: '🔵' },
    { key: 'taquipnea', label: 'Taquipnea (FR > 60/min)', icon: '💨' },
    { key: 'soplo', label: 'Soplo cardíaco audible', icon: '🩺' },
    { key: 'pulsos_debiles', label: 'Pulsos débiles o ausentes', icon: '💓' },
    { key: 'dificultad_resp', label: 'Dificultad respiratoria', icon: '⚠' },
  ]

  const handleSend = () => {
    setSendState('sending')
    setTimeout(() => {
      setSendState(networkStatus === 'offline' ? 'queued' : 'sent')
    }, 1800)
  }

  const now = new Date()
  const fechaStr = now.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const horaStr = now.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Patient Card */}
      <SectionCard>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#1a6fa8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12, fontFamily: 'Outfit, sans-serif' }}>
          Datos del Paciente
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {[
            { label: 'Paciente', value: 'Recién nacido Quispe M.' },
            { label: 'Fecha de Nacimiento', value: fechaStr },
            { label: 'Edad Gestacional', value: '38 semanas' },
            { label: 'Establecimiento', value: screening.establecimiento },
            { label: 'Altitud', value: `${screening.altitud.toLocaleString('es-PE')} m.s.n.m.` },
            { label: 'Hora de Tamizaje', value: horaStr },
          ].map(({ label, value }) => (
            <div key={label} style={{ padding: '10px 12px', background: '#f8fafd', borderRadius: 10, border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 2, fontFamily: 'Outfit, sans-serif' }}>{label}</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#0f4a73', fontFamily: 'Outfit, sans-serif' }}>{value}</div>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Symptoms Checklist */}
      <SectionCard>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#1a6fa8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12, fontFamily: 'Outfit, sans-serif' }}>
          Síntomas Observados
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {sitomasList.map(({ key, label, icon }) => (
            <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: sintomas[key] ? '#fee2e2' : '#f8fafd', borderRadius: 12, border: `2px solid ${sintomas[key] ? '#fca5a5' : '#e2e8f0'}`, cursor: 'pointer', transition: 'all 0.15s' }}>
              <div style={{ width: 24, height: 24, borderRadius: 8, border: `2px solid ${sintomas[key] ? '#dc2626' : '#cbd5e1'}`, background: sintomas[key] ? '#dc2626' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {sintomas[key] && <IconCheck size={14} color="#fff" />}
              </div>
              <input type="checkbox" style={{ display: 'none' }} checked={sintomas[key]} onChange={e => setSintomas(s => ({ ...s, [key]: e.target.checked }))} />
              <span style={{ fontSize: 14 }}>{icon}</span>
              <span style={{ fontSize: 14, fontWeight: 500, color: sintomas[key] ? '#7f1d1d' : '#334155', fontFamily: 'Outfit, sans-serif' }}>{label}</span>
            </label>
          ))}
        </div>
      </SectionCard>

      {/* CARDIO-PACKET Preview */}
      <div style={{ padding: '18px', background: '#0f4a73', borderRadius: 16, border: '1px solid #155d8f', color: '#fff' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div style={{ width: 8, height: 8, borderRadius: 4, background: '#34d399' }} />
          <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: 'Outfit, sans-serif', color: '#7bb8e8' }}>PAQUETE CARDIO</span>
          <div style={{ flex: 1 }} />
          <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: '#64748b' }}>#{Date.now().toString().slice(-6)}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
          {[
            { label: 'SpO₂ Pre', value: `${screening.spo2Pre}%`, alert: screening.resultado !== 'negativo' },
            { label: 'SpO₂ Post', value: `${screening.spo2Post}%`, alert: screening.resultado !== 'negativo' },
            { label: 'Diferencial', value: `${diferencial}%`, alert: false },
            { label: 'Resultado', value: resultLabel, alert: screening.resultado !== 'negativo' },
          ].map(({ label, value, alert }) => (
            <div key={label} style={{ padding: '8px 12px', background: alert ? 'rgba(220,38,38,0.15)' : 'rgba(255,255,255,0.08)', borderRadius: 8, border: `1px solid ${alert ? 'rgba(220,38,38,0.3)' : 'rgba(255,255,255,0.12)'}` }}>
              <div style={{ fontSize: 10, color: '#94a3b8', fontFamily: 'Outfit, sans-serif', marginBottom: 2 }}>{label}</div>
              <div style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 700, fontSize: 16, color: alert ? '#fca5a5' : '#e2e8f0' }}>{value}</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 12, color: '#7bb8e8', fontFamily: 'Outfit, sans-serif' }}>
          Síntomas: {Object.entries(sintomas).filter(([, v]) => v).map(([k]) => k).join(', ') || 'Ninguno registrado'}
        </div>
      </div>

      {/* Send Button */}
      {sendState === 'idle' && (
        <BigButton onClick={handleSend} color={networkStatus === 'offline' ? '#ca8a04' : '#1a6fa8'}>
          <IconSend />
          {networkStatus === 'offline' ? 'Encolar para Línea de Especialistas' : 'Enviar a Línea de Especialistas'}
        </BigButton>
      )}
      {sendState === 'sending' && (
        <div style={{ padding: '18px', background: '#e8f1fb', borderRadius: 14, display: 'flex', alignItems: 'center', gap: 12, border: '1px solid #c8ddf5' }}>
          <div style={{ width: 24, height: 24, borderRadius: 12, border: '3px solid #1a6fa8', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }} />
          <span style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 600, color: '#155d8f' }}>Enviando paquete...</span>
        </div>
      )}
      {sendState === 'sent' && (
        <div style={{ padding: '18px', background: '#d1fae5', borderRadius: 14, display: 'flex', alignItems: 'center', gap: 12, border: '1px solid #6ee7b7' }}>
          <IconCheck size={24} color="#059669" />
          <div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, color: '#065f46', fontSize: 15 }}>Paquete enviado exitosamente</div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: 12, color: '#065f46', opacity: 0.7, marginTop: 2 }}>El especialista ha recibido la notificación.</div>
          </div>
        </div>
      )}
      {sendState === 'queued' && (
        <div style={{ padding: '18px', background: '#fff7ed', borderRadius: 14, display: 'flex', alignItems: 'center', gap: 12, border: '1px solid #fed7aa' }}>
          <IconAlert />
          <div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, color: '#9a3412', fontSize: 15 }}>En cola — Sin conexión</div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: 12, color: '#9a3412', opacity: 0.8, marginTop: 2 }}>Se enviará automáticamente cuando haya internet disponible.</div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Screen 4: Referral ───────────────────────────────────────────────────────
function DerivacionScreen({ networkStatus, screening }: { networkStatus: NetworkStatus; screening: LastScreening }) {
  const resultLabel = { negativo: 'NEGATIVO', repetir: 'REPETIR (limítrofe)', positivo: 'POSITIVO' }[screening.resultado || 'repetir']
  const diferencial = Math.abs(screening.spo2Pre - screening.spo2Post)
  const [editableText, setEditableText] = useState(
    `Se deriva a recién nacido con resultado ${resultLabel} en oximetría de pulso. SpO₂ preductal: ${screening.spo2Pre}%, postductal: ${screening.spo2Post}%. Diferencial: ${diferencial}%. Altitud: ${screening.altitud.toLocaleString('es-PE')} m.s.n.m. (${screening.establecimiento}). Se solicita evaluación cardiológica urgente.`
  )

  const facilities = [
    { name: 'Hospital Regional Huancavelica', dist: '12 km', time: '25 min', status: 'Disponible', urgencia: 'alta', phone: '+51 67 452 890' },
    { name: 'HRDLM Huancayo', dist: '48 km', time: '1h 10min', status: 'Disponible', urgencia: 'media', phone: '+51 64 231 456' },
    { name: 'Hospital Arzobispo Loayza', dist: '280 km', time: '5h', status: 'Referencia Nacional', urgencia: 'baja', phone: '+51 1 411 7700' },
  ]

  const specialists = [
    { name: 'Dr. Carlos Quispe', specialty: 'Cardiología Pediátrica', status: 'disponible', phone: '+51 987 654 321' },
    { name: 'Dra. María Flores', specialty: 'Neonatología', status: 'disponible', phone: '+51 976 543 210' },
    { name: 'Dr. Jorge Lima', specialty: 'Cardiología Pediátrica', status: 'no_disponible', phone: '+51 965 432 109' },
  ]

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Referral Document */}
      <SectionCard>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#1a6fa8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10, fontFamily: 'Outfit, sans-serif' }}>
          Documento de Derivación
        </div>
        <div style={{ padding: '4px 0 8px', fontSize: 11, color: '#94a3b8', fontFamily: 'Outfit, sans-serif' }}>Edite el texto de ser necesario:</div>
        <textarea
          value={editableText}
          onChange={e => setEditableText(e.target.value)}
          rows={5}
          style={{ width: '100%', padding: '12px', borderRadius: 10, border: '2px solid #e2e8f0', background: '#f8fafd', fontFamily: 'Outfit, sans-serif', fontSize: 13, color: '#334155', lineHeight: 1.6, resize: 'vertical', outline: 'none' }}
          onFocus={e => { e.currentTarget.style.borderColor = '#1a6fa8' }}
          onBlur={e => { e.currentTarget.style.borderColor = '#e2e8f0' }}
        />
        <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
          <button style={{ flex: 1, padding: '10px 16px', borderRadius: 10, border: '1px solid #c8ddf5', background: '#e8f1fb', color: '#155d8f', fontFamily: 'Outfit, sans-serif', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
            📋 Copiar
          </button>
          <button style={{ flex: 1, padding: '10px 16px', borderRadius: 10, border: '1px solid #c8ddf5', background: '#e8f1fb', color: '#155d8f', fontFamily: 'Outfit, sans-serif', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
            📄 Vista Previa PDF
          </button>
        </div>
      </SectionCard>

      {/* Facilities */}
      <div style={{ fontSize: 13, fontWeight: 700, color: '#0f4a73', fontFamily: 'Outfit, sans-serif', padding: '0 2px' }}>Establecimientos Cercanos</div>
      {facilities.map((f, i) => (
        <div key={i} style={{ padding: '14px', background: '#fff', borderRadius: 14, border: `2px solid ${f.urgencia === 'alta' ? '#6ee7b7' : '#e2e8f0'}`, boxShadow: '0 1px 4px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0f4a73', fontFamily: 'Outfit, sans-serif' }}>{f.name}</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 3, fontFamily: 'Outfit, sans-serif' }}>
                📍 {f.dist} · 🕐 {f.time}
              </div>
            </div>
            <div style={{ padding: '4px 10px', borderRadius: 20, background: f.urgencia === 'alta' ? '#d1fae5' : f.urgencia === 'media' ? '#fef9c3' : '#f1f5f9', border: `1px solid ${f.urgencia === 'alta' ? '#6ee7b7' : f.urgencia === 'media' ? '#fde047' : '#e2e8f0'}` }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: f.urgencia === 'alta' ? '#065f46' : f.urgencia === 'media' ? '#713f12' : '#64748b', fontFamily: 'Outfit, sans-serif' }}>{f.status}</span>
            </div>
          </div>
          <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
            <a href={`tel:${f.phone}`} style={{ flex: 1, padding: '10px 0', borderRadius: 10, background: '#0f4a73', color: '#fff', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: 'Outfit, sans-serif', fontWeight: 600, fontSize: 13 }}>
              <IconPhone /> Llamar
            </a>
            <button style={{ flex: 1, padding: '10px 0', borderRadius: 10, border: '2px solid #0f4a73', background: '#fff', color: '#0f4a73', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: 'Outfit, sans-serif', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
              <IconMessage /> Mensaje
            </button>
          </div>
        </div>
      ))}

      {/* Specialists */}
      <div style={{ fontSize: 13, fontWeight: 700, color: '#0f4a73', fontFamily: 'Outfit, sans-serif', padding: '4px 2px 0' }}>Especialistas de Guardia</div>
      {specialists.map((s, i) => (
        <div key={i} style={{ padding: '14px', background: '#fff', borderRadius: 14, border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 1px 4px rgba(0,0,0,0.04)' }}>
          <div style={{ width: 44, height: 44, borderRadius: 22, background: s.status === 'disponible' ? '#d1fae5' : '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: `2px solid ${s.status === 'disponible' ? '#6ee7b7' : '#e2e8f0'}` }}>
            <span style={{ fontSize: 20 }}>👨‍⚕️</span>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0f4a73', fontFamily: 'Outfit, sans-serif', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</div>
            <div style={{ fontSize: 12, color: '#64748b', fontFamily: 'Outfit, sans-serif' }}>{s.specialty}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3 }}>
              <div style={{ width: 6, height: 6, borderRadius: 3, background: s.status === 'disponible' ? '#059669' : '#94a3b8' }} />
              <span style={{ fontSize: 11, color: s.status === 'disponible' ? '#059669' : '#94a3b8', fontFamily: 'Outfit, sans-serif', fontWeight: 600 }}>
                {s.status === 'disponible' ? 'Disponible' : 'No disponible'}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
            <a href={`tel:${s.phone}`} style={{ width: 40, height: 40, borderRadius: 10, background: s.status === 'disponible' ? '#0f4a73' : '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', color: s.status === 'disponible' ? '#fff' : '#94a3b8' }}>
              <IconPhone />
            </a>
            <button style={{ width: 40, height: 40, borderRadius: 10, border: `2px solid ${s.status === 'disponible' ? '#0f4a73' : '#e2e8f0'}`, background: '#fff', color: s.status === 'disponible' ? '#0f4a73' : '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: s.status === 'disponible' ? 'pointer' : 'not-allowed' }}>
              <IconMessage />
            </button>
          </div>
        </div>
      ))}

      {/* Fallback */}
      <div style={{ padding: '14px 16px', background: '#fef9c3', borderRadius: 14, border: '1px solid #fde047' }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#713f12', marginBottom: 6, fontFamily: 'Outfit, sans-serif' }}>⚠ Teleconsulta de Respaldo</div>
        <div style={{ fontSize: 13, color: '#713f12', marginBottom: 10, fontFamily: 'Outfit, sans-serif', opacity: 0.85 }}>
          Si no hay especialista disponible o no es posible la transferencia inmediata, use la línea de teleconsulta nacional:
        </div>
        <a href="tel:+51800001234" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '12px', background: '#ca8a04', borderRadius: 12, color: '#fff', textDecoration: 'none', fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: 15 }}>
          <IconPhone /> 0800-001-234 (GRATUITO)
        </a>
      </div>
    </div>
  )
}

// ─── Screen 5: Alerts & Sync ──────────────────────────────────────────────────
const mockHistory: Screening[] = [
  { id: 'SCR-001', paciente: 'R.N. Mamani A.', fecha: '11/08/2026 08:14', spo2Pre: 96, spo2Post: 95, altitud: 3400, resultado: 'negativo', syncStatus: 'synced' },
  { id: 'SCR-002', paciente: 'R.N. Quispe M.', fecha: '11/08/2026 10:32', spo2Pre: 90, spo2Post: 88, altitud: 3400, resultado: 'repetir', syncStatus: 'pending' },
  { id: 'SCR-003', paciente: 'R.N. Huanca P.', fecha: '10/08/2026 15:07', spo2Pre: 85, spo2Post: 83, altitud: 3400, resultado: 'positivo', syncStatus: 'failed' },
  { id: 'SCR-004', paciente: 'R.N. Ccori B.', fecha: '10/08/2026 09:45', spo2Pre: 94, spo2Post: 94, altitud: 3400, resultado: 'negativo', syncStatus: 'synced' },
]

function AlertasScreen({ networkStatus, setNetworkStatus }: { networkStatus: NetworkStatus; setNetworkStatus: (s: NetworkStatus) => void }) {
  const [urgencia, setUrgencia] = useState<'alta' | 'media' | 'baja'>('alta')
  const [alertMsg, setAlertMsg] = useState('')
  const [autoSync, setAutoSync] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [alertSent, setAlertSent] = useState(false)

  const handleSync = () => {
    if (networkStatus === 'offline') return
    setSyncing(true)
    setNetworkStatus('syncing')
    setTimeout(() => {
      setSyncing(false)
      setNetworkStatus('online')
    }, 2500)
  }

  const handleSendAlert = () => {
    if (!alertMsg.trim()) return
    setAlertSent(true)
    setTimeout(() => setAlertSent(false), 3000)
    setAlertMsg('')
  }

  const urgenciaConfig = {
    alta: { color: '#dc2626', bg: '#fee2e2', border: '#fca5a5', label: 'URGENTE' },
    media: { color: '#ca8a04', bg: '#fef9c3', border: '#fde047', label: 'MEDIO' },
    baja: { color: '#1a6fa8', bg: '#e8f1fb', border: '#c8ddf5', label: 'INFORMATIVO' },
  }

  const syncStatusConfig = {
    synced: { color: '#059669', bg: '#d1fae5', label: 'Sincronizado', icon: '✓' },
    pending: { color: '#ca8a04', bg: '#fef9c3', label: 'Pendiente', icon: '⏳' },
    failed: { color: '#dc2626', bg: '#fee2e2', label: 'Error', icon: '✕' },
  }

  const resultLabel = { negativo: 'NEGATIVO', repetir: 'REPETIR', positivo: 'POSITIVO' }
  const resultColor = { negativo: '#059669', repetir: '#ca8a04', positivo: '#dc2626' }

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Alert Composer */}
      <SectionCard>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#1a6fa8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12, fontFamily: 'Outfit, sans-serif' }}>
          Compositor de Alerta
        </div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          {(['alta', 'media', 'baja'] as const).map(u => {
            const cfg = urgenciaConfig[u]
            return (
              <button key={u} onClick={() => setUrgencia(u)} style={{ flex: 1, padding: '10px 8px', borderRadius: 10, border: `2px solid ${urgencia === u ? cfg.color : '#e2e8f0'}`, background: urgencia === u ? cfg.bg : '#f8fafd', color: urgencia === u ? cfg.color : '#64748b', fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: 11, cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.04em', transition: 'all 0.15s' }}>
                {cfg.label}
              </button>
            )
          })}
        </div>
        <textarea
          value={alertMsg}
          onChange={e => setAlertMsg(e.target.value)}
          placeholder="Escriba el mensaje de alerta..."
          rows={3}
          style={{ width: '100%', padding: '12px', borderRadius: 10, border: `2px solid ${alertSent ? '#6ee7b7' : '#e2e8f0'}`, background: '#f8fafd', fontFamily: 'Outfit, sans-serif', fontSize: 14, color: '#334155', lineHeight: 1.5, resize: 'none', outline: 'none', transition: 'border-color 0.15s' }}
          onFocus={e => { e.currentTarget.style.borderColor = urgenciaConfig[urgencia].color }}
          onBlur={e => { e.currentTarget.style.borderColor = '#e2e8f0' }}
        />
        {!alertMsg.trim() && !alertSent && (
          <div style={{ marginTop: 6, fontSize: 11, color: '#94a3b8', fontFamily: 'Outfit, sans-serif' }}>Campo requerido para enviar alerta.</div>
        )}
        <BigButton onClick={handleSendAlert} disabled={!alertMsg.trim()} color={urgenciaConfig[urgencia].color} style={{ marginTop: 10 }}>
          <IconAlert /> Enviar Alerta {urgenciaConfig[urgencia].label}
        </BigButton>
        {alertSent && (
          <div style={{ marginTop: 8, padding: '10px 14px', background: '#d1fae5', borderRadius: 10, fontSize: 13, fontWeight: 600, color: '#065f46', fontFamily: 'Outfit, sans-serif' }}>
            ✓ Alerta enviada exitosamente.
          </div>
        )}
      </SectionCard>

      {/* Sync Panel */}
      <SectionCard>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#1a6fa8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12, fontFamily: 'Outfit, sans-serif' }}>
          Estado de Sincronización
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, padding: '12px 14px', background: '#f8fafd', borderRadius: 12, border: '1px solid #e2e8f0' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#334155', fontFamily: 'Outfit, sans-serif' }}>Sincronización automática</div>
            <div style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'Outfit, sans-serif', marginTop: 2 }}>Sincroniza cuando hay conexión disponible</div>
          </div>
          <div
            onClick={() => setAutoSync(a => !a)}
            style={{ width: 52, height: 28, borderRadius: 14, background: autoSync ? '#1a6fa8' : '#cbd5e1', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}
          >
            <div style={{ position: 'absolute', top: 3, left: autoSync ? 27 : 3, width: 22, height: 22, borderRadius: 11, background: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,0.25)', transition: 'left 0.2s' }} />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
          {[
            { label: 'Pendientes', value: '2', color: '#ca8a04' },
            { label: 'Fallidos', value: '1', color: '#dc2626' },
            { label: 'Sincronizados', value: '12', color: '#059669' },
            { label: 'Total registros', value: '15', color: '#1a6fa8' },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ padding: '10px 12px', background: '#f8fafd', borderRadius: 10, border: '1px solid #e2e8f0', textAlign: 'center' }}>
              <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 22, fontWeight: 700, color }}>{value}</div>
              <div style={{ fontSize: 11, color: '#64748b', fontFamily: 'Outfit, sans-serif', marginTop: 2 }}>{label}</div>
            </div>
          ))}
        </div>
        <BigButton onClick={handleSync} disabled={networkStatus === 'offline' || syncing} color="#1a6fa8">
          <IconSync /> {syncing ? 'Sincronizando...' : networkStatus === 'offline' ? 'Sin conexión' : 'Sincronizar Ahora'}
        </BigButton>

        {/* Network Simulator */}
        <div style={{ marginTop: 10, padding: '10px 14px', background: '#f1f5f9', borderRadius: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: '#64748b', fontFamily: 'Outfit, sans-serif', flexShrink: 0 }}>Simular red:</span>
          {(['online', 'offline'] as const).map(s => (
            <button key={s} onClick={() => { if (!syncing) setNetworkStatus(s) }} style={{ flex: 1, padding: '6px 8px', borderRadius: 8, border: `1.5px solid ${networkStatus === s ? (s === 'online' ? '#059669' : '#dc2626') : '#e2e8f0'}`, background: networkStatus === s ? (s === 'online' ? '#d1fae5' : '#fee2e2') : '#fff', color: networkStatus === s ? (s === 'online' ? '#059669' : '#dc2626') : '#64748b', fontFamily: 'Outfit, sans-serif', fontWeight: 600, fontSize: 11, cursor: 'pointer' }}>
              {s === 'online' ? '📶 En línea' : '📵 Sin conexión'}
            </button>
          ))}
        </div>
      </SectionCard>

      {/* History Log */}
      <div style={{ fontSize: 13, fontWeight: 700, color: '#0f4a73', fontFamily: 'Outfit, sans-serif', padding: '0 2px' }}>Historial de Tamizajes</div>
      {mockHistory.map(s => {
        const syncCfg = syncStatusConfig[s.syncStatus]
        const rColor = resultColor[s.resultado!]
        return (
          <div key={s.id} style={{ padding: '14px', background: '#fff', borderRadius: 14, border: '1px solid #e2e8f0', boxShadow: '0 1px 4px rgba(0,0,0,0.04)' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#0f4a73', fontFamily: 'Outfit, sans-serif' }}>{s.paciente}</div>
                <div style={{ fontSize: 11, color: '#94a3b8', fontFamily: 'JetBrains Mono, monospace', marginTop: 2 }}>{s.id} · {s.fecha}</div>
              </div>
              <div style={{ padding: '4px 10px', borderRadius: 20, background: syncCfg.bg, border: `1px solid ${s.syncStatus === 'synced' ? '#6ee7b7' : s.syncStatus === 'pending' ? '#fde047' : '#fca5a5'}`, flexShrink: 0 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: syncCfg.color, fontFamily: 'Outfit, sans-serif' }}>
                  {syncCfg.icon} {syncCfg.label}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 14, fontWeight: 600, color: '#0f4a73' }}>{s.spo2Pre}% Pre</span>
                <span style={{ color: '#cbd5e1' }}>·</span>
                <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 14, fontWeight: 600, color: '#0f4a73' }}>{s.spo2Post}% Post</span>
              </div>
              <div style={{ flex: 1 }} />
              <div style={{ padding: '3px 10px', borderRadius: 20, background: `${rColor}18`, border: `1px solid ${rColor}44` }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: rColor, fontFamily: 'Outfit, sans-serif' }}>{resultLabel[s.resultado!]}</span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ─── Splash Screen ────────────────────────────────────────────────────────────
function SplashScreen({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<'in' | 'hold' | 'out'>('in')
  const [spo2, setSpo2] = useState(0)
  const [bpm, setBpm] = useState(0)

  useEffect(() => {
    // Count up SpO2 and BPM (visual only — no auto-advance)
    const start = Date.now()
    const duration = 1400
    const tick = setInterval(() => {
      const t = Math.min((Date.now() - start) / duration, 1)
      const ease = 1 - Math.pow(1 - t, 3)
      setSpo2(Math.round(ease * 96))
      setBpm(Math.round(ease * 142))
      if (t >= 1) clearInterval(tick)
    }, 30)

    const holdTimer = setTimeout(() => setPhase('hold'), 400)

    return () => {
      clearInterval(tick)
      clearTimeout(holdTimer)
    }
  }, [])

  const handleStart = () => {
    setPhase('out')
    setTimeout(() => onDone(), 500)
  }

  // ECG path — flat → spike → flat
  const ecgD = 'M0,40 L30,40 L38,40 L44,10 L50,65 L56,40 L62,40 L160,40'

  return (
    <div style={{
      position: 'absolute', inset: 0, zIndex: 100,
      background: '#0a2f4a',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      gap: 0,
      opacity: phase === 'out' ? 0 : 1,
      transition: phase === 'out' ? 'opacity 0.6s ease' : 'opacity 0.4s ease',
    }}>
      <style>{`
        @keyframes ecgDraw {
          from { stroke-dashoffset: 220; }
          to   { stroke-dashoffset: 0; }
        }
        @keyframes ecgLoop {
          0%   { stroke-dashoffset: 220; opacity: 1; }
          60%  { stroke-dashoffset: 0;   opacity: 1; }
          80%  { stroke-dashoffset: 0;   opacity: 0.5; }
          100% { stroke-dashoffset: 220; opacity: 1; }
        }
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50%       { transform: scale(1.08); }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(14px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.4; }
        }
        .ecg-line {
          stroke-dasharray: 220;
          stroke-dashoffset: 220;
          animation: ecgLoop 2s ease-in-out infinite;
        }
        .splash-logo { animation: fadeUp 0.5s ease 0.1s both; }
        .splash-title { animation: fadeUp 0.5s ease 0.25s both; }
        .splash-sub   { animation: fadeUp 0.5s ease 0.4s both; }
        .splash-stats { animation: fadeUp 0.5s ease 0.55s both; }
        .splash-foot  { animation: fadeUp 0.5s ease 0.7s both; }
        .dot-blink    { animation: blink 1.2s ease-in-out infinite; }
      `}</style>

      {/* Logo mark */}
      <div className="splash-logo" style={{ marginBottom: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0 }}>
        <div style={{ width: 72, height: 72, background: 'linear-gradient(135deg, #1a6fa8, #1d95a1)', borderRadius: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 32px rgba(26,111,168,0.45)', animation: 'pulse 2.2s ease-in-out infinite' }}>
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </div>
      </div>

      {/* App name */}
      <div className="splash-title" style={{ textAlign: 'center', marginBottom: 6 }}>
        <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: 30, fontWeight: 800, color: '#ffffff', letterSpacing: '-0.02em' }}>CardioScreen</div>
      </div>
      <div className="splash-sub" style={{ fontFamily: 'Outfit, sans-serif', fontSize: 13, color: '#7bb8e8', marginBottom: 40, letterSpacing: '0.04em', textAlign: 'center', lineHeight: 1.5 }}>
        Tamizaje de Oximetría Neonatal<br />
        <span style={{ fontSize: 11, color: '#4a7fa8' }}>Perú · Zonas de Alta Altitud</span>
      </div>

      {/* ECG animation */}
      <div className="splash-stats" style={{ width: 220, marginBottom: 28 }}>
        <svg width="220" height="80" viewBox="0 0 220 80" style={{ overflow: 'visible' }}>
          {/* Grid lines */}
          {[0, 20, 40, 60, 80].map(y => (
            <line key={y} x1="0" y1={y} x2="220" y2={y} stroke="rgba(122,184,232,0.1)" strokeWidth="1" />
          ))}
          {[0, 55, 110, 165, 220].map(x => (
            <line key={x} x1={x} y1="0" x2={x} y2="80" stroke="rgba(122,184,232,0.1)" strokeWidth="1" />
          ))}
          {/* First beat */}
          <path d={ecgD} fill="none" stroke="#1d95a1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="ecg-line" />
          {/* Second beat offset */}
          <path d={`M${60},40 L${90},40 L${98},40 L${104},10 L${110},65 L${116},40 L${122},40 L${220},40`}
            fill="none" stroke="#1a6fa8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
            className="ecg-line"
            style={{ animationDelay: '0.6s' }}
          />
        </svg>
      </div>

      {/* Vital stats */}
      <div className="splash-stats" style={{ display: 'flex', gap: 20, marginBottom: 48 }}>
        <div style={{ textAlign: 'center', padding: '14px 20px', background: 'rgba(26,111,168,0.15)', borderRadius: 16, border: '1px solid rgba(26,111,168,0.3)', minWidth: 90 }}>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 28, fontWeight: 700, color: '#34d399' }}>
            {spo2}<span style={{ fontSize: 14, fontWeight: 400 }}>%</span>
          </div>
          <div style={{ fontSize: 10, color: '#7bb8e8', fontFamily: 'Outfit, sans-serif', marginTop: 2, textTransform: 'uppercase', letterSpacing: '0.08em' }}>SpO₂</div>
        </div>
        <div style={{ textAlign: 'center', padding: '14px 20px', background: 'rgba(29,149,161,0.15)', borderRadius: 16, border: '1px solid rgba(29,149,161,0.3)', minWidth: 90 }}>
          <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 28, fontWeight: 700, color: '#60a5fa' }}>
            {bpm}<span style={{ fontSize: 14, fontWeight: 400 }}> bpm</span>
          </div>
          <div style={{ fontSize: 10, color: '#7bb8e8', fontFamily: 'Outfit, sans-serif', marginTop: 2, textTransform: 'uppercase', letterSpacing: '0.08em' }}>FC</div>
        </div>
      </div>

      {/* Start button */}
      <button
        className="splash-foot"
        onClick={handleStart}
        style={{
          fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: 15, color: '#0a2f4a',
          background: '#ffffff', border: 'none', borderRadius: 14,
          padding: '14px 44px', cursor: 'pointer', boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
          marginBottom: 22,
        }}
      >
        Comenzar
      </button>

      {/* Footer */}
      <div className="splash-foot" style={{ display: 'flex', alignItems: 'center', gap: 7, position: 'absolute', bottom: 36 }}>
        <div className="dot-blink" style={{ width: 6, height: 6, borderRadius: 3, background: '#34d399' }} />
        <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: 11, color: '#4a7fa8', letterSpacing: '0.06em' }}>
          Sistema activo · Modo sin conexión listo
        </span>
      </div>
    </div>
  )
}

// ─── Onboarding Tour ──────────────────────────────────────────────────────────
const ONBOARDING_STEPS: { title: string; desc: string; icon: string }[] = [
  { icon: '📘', title: 'Tutorial', desc: 'Guía paso a paso de la técnica correcta de tamizaje, antes de cada medición.' },
  { icon: '📊', title: 'Medición', desc: 'Ingresa la altitud (automática o manual) y las lecturas de SpO₂ para obtener el resultado clasificado.' },
  { icon: '📄', title: 'Paquete', desc: 'Revisa los síntomas y genera el paquete clínico del caso, listo para enviar.' },
  { icon: '📍', title: 'Red', desc: 'Encuentra establecimientos y especialistas disponibles para derivar el caso.' },
  { icon: '🔔', title: 'Alertas', desc: 'Envía la alerta al especialista y revisa el estado de sincronización de tus casos.' },
]

function OnboardingTour({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0)
  const total = ONBOARDING_STEPS.length
  const current = ONBOARDING_STEPS[step]
  const leftPct = (step + 0.5) * (100 / total)

  const next = () => (step < total - 1 ? setStep(step + 1) : onDone())

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 90, pointerEvents: 'none' }}>
      {/* Dimmed backdrop */}
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(10,30,55,0.65)', pointerEvents: 'auto' }} onClick={next} />

      {/* Spotlight circle over the nav icon */}
      <div style={{
        position: 'absolute', bottom: 8, left: `${leftPct}%`, transform: 'translateX(-50%)',
        width: 64, height: 64, borderRadius: '50%',
        boxShadow: '0 0 0 9999px rgba(10,30,55,0.65)',
        background: 'transparent', border: '3px solid #34d399',
        transition: 'left 0.3s ease',
      }} />

      {/* Arrow pointing down to the icon */}
      <div style={{
        position: 'absolute', bottom: 82, left: `${leftPct}%`, transform: 'translateX(-50%)',
        fontSize: 22, color: '#34d399', transition: 'left 0.3s ease', lineHeight: 1,
      }}>↓</div>

      {/* Info card */}
      <div style={{
        position: 'absolute', bottom: 106, left: 16, right: 16,
        background: '#fff', borderRadius: 18, padding: '18px 20px', pointerEvents: 'auto',
        boxShadow: '0 -8px 32px rgba(0,0,0,0.25)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <span style={{ fontSize: 22 }}>{current.icon}</span>
          <span style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: 16, color: '#0f4a73' }}>{current.title}</span>
          <div style={{ flex: 1 }} />
          <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: '#94a3b8' }}>{step + 1}/{total}</span>
        </div>
        <p style={{ fontFamily: 'Outfit, sans-serif', fontSize: 13.5, color: '#334155', lineHeight: 1.55, marginBottom: 16 }}>
          {current.desc}
        </p>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            onClick={onDone}
            style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 600, fontSize: 13, color: '#64748b', background: 'transparent', border: 'none', padding: '10px 8px', cursor: 'pointer' }}
          >
            Omitir
          </button>
          <div style={{ flex: 1 }} />
          <button
            onClick={next}
            style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: 14, color: '#fff', background: '#1a6fa8', border: 'none', borderRadius: 12, padding: '11px 22px', cursor: 'pointer' }}
          >
            {step < total - 1 ? 'Siguiente →' : 'Entendido'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen] = useState<Screen>('tutorial')
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>('online')
  const [showSplash, setShowSplash] = useState(true)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [lastScreening, setLastScreening] = useState<LastScreening>(DEFAULT_SCREENING)

  const handleSplashDone = useCallback(() => {
    setShowSplash(false)
    setShowOnboarding(true)
  }, [])

  return (
    <>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        * { box-sizing: border-box; }
      `}</style>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', fontFamily: 'Outfit, sans-serif', position: 'relative' }}>
        {showSplash && <SplashScreen onDone={handleSplashDone} />}
        <TopBar networkStatus={networkStatus} screen={screen} />
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', animation: 'fadeIn 0.2s ease' }} key={screen}>
          {screen === 'tutorial' && <TutorialScreen />}
          {screen === 'medicion' && <MedicionScreen networkStatus={networkStatus} onSubmitScreening={setLastScreening} />}
          {screen === 'paquete' && <PaqueteScreen networkStatus={networkStatus} screening={lastScreening} />}
          {screen === 'derivacion' && <DerivacionScreen networkStatus={networkStatus} screening={lastScreening} />}
          {screen === 'alertas' && <AlertasScreen networkStatus={networkStatus} setNetworkStatus={setNetworkStatus} />}
        </div>
        <BottomNav screen={screen} setScreen={setScreen} />
        {showOnboarding && <OnboardingTour onDone={() => setShowOnboarding(false)} />}
      </div>
    </>
  )
}
