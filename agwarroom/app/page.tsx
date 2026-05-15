'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip as ChartTooltip,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, ChartTooltip)

type Sale = {
  id: number
  date: string
  amount: number
  type: 'retainer' | 'realestate' | 'drone' | 'custom'
  note: string
}

type Settings = {
  monthly_target: number
  annual_goal: number
  retainer_goal: number
  daily_goal: number
  daily_goal: number
}

const TYPE_LABELS: Record<string, string> = {
  retainer: 'Brand Retainer',
  realestate: 'Real Estate',
  drone: 'Drone Add-on',
  custom: 'Custom',
}

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function weekMon(ds: string) {
  const d = new Date(ds + 'T12:00:00')
  const diff = d.getDate() - d.getDay() + (d.getDay() === 0 ? -6 : 1)
  const m = new Date(d)
  m.setDate(diff)
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`
}

function moKey(ds: string) { return ds.slice(0, 7) }
function daysInMo(y: number, m: number) { return new Date(y, m, 0).getDate() }
function fmt(n: number) { return '$' + Math.round(n).toLocaleString() }
function pct(a: number, b: number) { return b === 0 ? 0 : Math.min(100, Math.round((a / b) * 100)) }

function getTier(p: number): { cls: string; label: string } {
  if (p >= 100) return { cls: 'tier-100', label: 'Crushed' }
  if (p >= 75) return { cls: 'tier-75', label: 'Almost' }
  if (p >= 50) return { cls: 'tier-50', label: 'Halfway' }
  return { cls: 'tier-0', label: 'In progress' }
}

export default function WarRoom() {
  const [sales, setSales] = useState<Sale[]>([])
  const [settings, setSettings] = useState<Settings>({ monthly_target: 15000, annual_goal: 100000, retainer_goal: 10000, daily_goal: 1000 })
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'week' | 'month'>('week')
  const [saleType, setSaleType] = useState('retainer')
  const [saleAmt, setSaleAmt] = useState('')
  const [saleNote, setSaleNote] = useState('')
  const [amtError, setAmtError] = useState(false)
  const [showLog, setShowLog] = useState(true)
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsForm, setSettingsForm] = useState({ monthly_target: 15000, annual_goal: 100000, retainer_goal: 10000, daily_goal: 1000 })
  const [tooltip, setTooltip] = useState<{ x: number; y: number; text: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const fetchAll = useCallback(async () => {
    const [salesRes, settingsRes] = await Promise.all([
      fetch('/api/sales'),
      fetch('/api/settings'),
    ])
    const salesData = await salesRes.json()
    const settingsData = await settingsRes.json()
    setSales(Array.isArray(salesData) ? salesData : [])
    setSettings(settingsData)
    setSettingsForm(settingsData)
    setLoading(false)
  }, [])

  useEffect(() => { fetchAll() }, [fetchAll])

  // Aggregations
  const today = todayStr()
  const wk = weekMon(today)
  const mo = moKey(today)
  const now = new Date()
  const totalDays = daysInMo(now.getFullYear(), now.getMonth() + 1)
  const daysLeft = totalDays - now.getDate() + 1

  const dayTotal = sales.filter(s => s.date === today).reduce((a, s) => a + s.amount, 0)
  const weekTotal = sales.filter(s => weekMon(s.date) === wk).reduce((a, s) => a + s.amount, 0)
  const monthTotal = sales.filter(s => moKey(s.date) === mo).reduce((a, s) => a + s.amount, 0)
  const retainerTotal = sales.filter(s => moKey(s.date) === mo && s.type === 'retainer').reduce((a, s) => a + s.amount, 0)
  const reCount = sales.filter(s => moKey(s.date) === mo && s.type === 'realestate').length
  const gap = Math.max(0, settings.monthly_target - monthTotal)
  const needed = settings.daily_goal
  const dayGoal = Math.round(settings.monthly_target / totalDays)
  const weekGoal = Math.round(settings.monthly_target / 4.33)
  const annualPace = monthTotal * 12

  // Status
  const status = dayTotal >= needed && needed > 0 ? 'hit' : dayTotal >= needed * 0.7 ? 'close' : 'behind'

  // Chart data
  const chartData = (() => {
    const labels: string[] = []
    const data: number[] = []
    const colors: string[] = []

    if (activeTab === 'week') {
      const dow = now.getDay()
      const mon = new Date(now)
      mon.setDate(now.getDate() - (dow === 0 ? 6 : dow - 1))
      ;['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((day, i) => {
        const d = new Date(mon)
        d.setDate(mon.getDate() + i)
        const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        labels.push(day)
        data.push(sales.filter(s => s.date === ds).reduce((a, s) => a + s.amount, 0))
        colors.push(ds === today ? '#f59e0b' : '#3b82f6')
      })
    } else {
      const weeks: Record<string, number> = {}
      for (let i = 1; i <= totalDays; i++) {
        const d = new Date(now.getFullYear(), now.getMonth(), i)
        const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        const wkKey = weekMon(ds)
        if (!weeks[wkKey]) weeks[wkKey] = 0
        weeks[wkKey] += sales.filter(s => s.date === ds).reduce((a, s) => a + s.amount, 0)
      }
      Object.keys(weeks).sort().forEach((k, i) => {
        labels.push(`W${i + 1}`)
        data.push(weeks[k])
        colors.push('#22c55e')
      })
    }
    return { labels, data, colors }
  })()

  // Heatmap
  const heatmapDays = (() => {
    const days: { ds: string; amt: number; lvl: number }[] = []
    const byDay: Record<string, number> = {}
    for (const s of sales) byDay[s.date] = (byDay[s.date] || 0) + s.amount
    const dailyGoal = settings.monthly_target / totalDays
    for (let i = 83; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(now.getDate() - i)
      const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const amt = byDay[ds] || 0
      let lvl = 0
      if (amt > 0) {
        if (amt >= dailyGoal) lvl = 4
        else if (amt >= dailyGoal * 0.75) lvl = 3
        else if (amt >= dailyGoal * 0.4) lvl = 2
        else lvl = 1
      }
      days.push({ ds, amt, lvl })
    }
    return days
  })()

  // Streak
  const streak = (() => {
    const byDay: Record<string, number> = {}
    for (const s of sales) byDay[s.date] = (byDay[s.date] || 0) + s.amount
    let count = 0
    for (let i = 0; i < 84; i++) {
      const d = new Date(now)
      d.setDate(now.getDate() - i)
      const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      if (ds > today) continue
      if ((byDay[ds] || 0) > 0) count++
      else if (ds < today) break
    }
    return count
  })()

  async function logSale() {
    const amt = parseFloat(saleAmt)
    if (!amt || amt <= 0) { setAmtError(true); setTimeout(() => setAmtError(false), 800); return }
    setSubmitting(true)
    await fetch('/api/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: today, amount: Math.round(amt), type: saleType, note: saleNote }),
    })
    setSaleAmt('')
    setSaleNote('')
    setSubmitting(false)
    fetchAll()
  }

  async function deleteSale(id: number) {
    await fetch(`/api/sales/${id}`, { method: 'DELETE' })
    fetchAll()
  }

  async function saveSettings() {
    setSavingSettings(true)
    await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settingsForm),
    })
    setSavingSettings(false)
    fetchAll()
  }

  const todaySales = sales.filter(s => s.date === today)

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--muted)', fontFamily: 'DM Sans, sans-serif', letterSpacing: '2px', fontSize: '12px', textTransform: 'uppercase' }}>
        Loading War Room...
      </div>
    )
  }

  return (
    <div style={{ padding: '20px', maxWidth: '1100px', margin: '0 auto' }}>

      {/* HEADER */}
      <div style={s.header}>
        <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: '26px', letterSpacing: '3px', color: 'var(--accent)' }}>
          AG VISUALS <span style={{ color: 'var(--muted)', fontSize: '13px', fontFamily: 'DM Sans, sans-serif', letterSpacing: '0', marginLeft: '10px', fontWeight: 400 }}>War Room</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '12px', color: 'var(--muted)', letterSpacing: '1px', textTransform: 'uppercase' }}>
            {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </span>
          <span style={{ ...s.pill, ...(status === 'hit' ? s.pillHit : status === 'close' ? s.pillClose : s.pillBehind) }}>
            {status === 'hit' ? 'ON PACE' : status === 'close' ? 'CLOSE' : 'BEHIND'}
          </span>
        </div>
      </div>

      {/* BATTLE TARGET */}
      <div style={s.card}>
        <div style={s.shimmer} />
        <div style={s.secLabel}>Today's Battle Target</div>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '20px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: '72px', lineHeight: 1, color: status === 'hit' ? 'var(--green)' : status === 'close' ? 'var(--amber)' : 'var(--red)' }}>
              {fmt(needed)}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>needed today to stay on pace</div>
          </div>
          <div style={{ flex: 1, minWidth: '200px', maxWidth: '260px' }}>
            {[
              ['Closed today', fmt(dayTotal), 'var(--green)'],
              ['Monthly target', fmt(settings.monthly_target), 'var(--text)'],
              ['Month closed', fmt(monthTotal), 'var(--text)'],
              ['Days left', `${daysLeft} days`, 'var(--text)'],
              ['Gap', fmt(gap), 'var(--amber)'],
            ].map(([label, val, color]) => (
              <div key={label} style={s.btRow}>
                <span style={{ color: 'var(--muted)', fontSize: '13px' }}>{label}</span>
                <span style={{ fontWeight: 600, fontSize: '13px', color: color as string }}>{val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SCOREBOARD */}
      <div style={s.scoreboard}>
        {[
          { label: 'Today', val: dayTotal, goal: dayGoal, color: 'var(--blue)', fire: '🔥 ON FIRE' },
          { label: 'This Week', val: weekTotal, goal: weekGoal, color: 'var(--amber)', fire: '⚡ CRUSHING IT' },
          { label: 'This Month', val: monthTotal, goal: settings.monthly_target, color: 'var(--green)', fire: '💰 LEGEND' },
        ].map(({ label, val, goal, color, fire }) => {
          const p = pct(val, goal)
          const { cls, label: tierLabel } = getTier(p)
          return (
            <div key={label} style={s.scoreCard}>
              {p >= 75 && <div style={{ position: 'absolute', top: '10px', right: '10px', fontSize: '10px', fontWeight: 700, color: 'var(--accent)', letterSpacing: '.5px' }}>{fire}</div>}
              <div style={s.secLabel}>{label}</div>
              <div style={{ fontFamily: 'Bebas Neue, sans-serif', fontSize: '34px', lineHeight: 1, marginBottom: '2px', color }}>{fmt(val)}</div>
              <div style={{ fontSize: '12px', color: 'var(--muted)' }}>of {fmt(goal)} target</div>
              <div style={{ height: '6px', background: 'var(--bg4)', borderRadius: '3px', margin: '10px 0 8px', overflow: 'hidden' }}>
                <div style={{ height: '100%', borderRadius: '3px', width: `${Math.max(0, p)}%`, background: color, transition: 'width .6s' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color }}>{p}%</span>
                <span style={s.tierBadge(cls)}>{tierLabel}</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* LOG SALE */}
      <div style={{ ...s.card, marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <span style={s.secTitle}>Log a Close</span>
          <button style={s.btnSm} onClick={() => setShowLog(v => !v)}>Show / Hide Log</button>
        </div>
        <div style={s.logForm}>
          <div style={s.fieldGroup}>
            <label style={s.fieldLabel}>Sale Type</label>
            <select style={s.fieldInput} value={saleType} onChange={e => setSaleType(e.target.value)}>
              <option value="retainer">Brand Retainer</option>
              <option value="realestate">Real Estate Job</option>
              <option value="drone">Drone Add-on</option>
              <option value="custom">Custom Package</option>
            </select>
          </div>
          <div style={s.fieldGroup}>
            <label style={s.fieldLabel}>Amount ($)</label>
            <input
              style={{ ...s.fieldInput, borderColor: amtError ? 'var(--red)' : 'var(--border2)' }}
              type="number" min="0" step="1"
              placeholder="e.g. 2500"
              value={saleAmt}
              onChange={e => setSaleAmt(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && logSale()}
            />
          </div>
          <div style={s.fieldGroup}>
            <label style={s.fieldLabel}>Client / Note</label>
            <input
              style={s.fieldInput}
              type="text"
              placeholder="e.g. Downtown loft"
              value={saleNote}
              onChange={e => setSaleNote(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && logSale()}
            />
          </div>
          <button style={s.btnPrimary} onClick={logSale} disabled={submitting}>
            {submitting ? '...' : '+ Close'}
          </button>
        </div>

        {showLog && (
          <div style={{ marginTop: '14px' }}>
            {todaySales.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '20px', color: 'var(--muted)', fontSize: '13px' }}>
                No closes today. Get on the phone.
              </div>
            ) : (
              [...todaySales].reverse().map(sale => (
                <div key={sale.id} style={s.logEntry}>
                  <span style={{ fontSize: '10px', letterSpacing: '.5px', textTransform: 'uppercase', color: 'var(--muted)', minWidth: '95px' }}>
                    {TYPE_LABELS[sale.type] || sale.type}
                  </span>
                  <span style={{ color: 'var(--muted)', fontSize: '12px', flex: 1 }}>{sale.note}</span>
                  <span style={{ fontWeight: 700, color: 'var(--green)', whiteSpace: 'nowrap' }}>+{fmt(sale.amount)}</span>
                  <button style={s.delBtn} onClick={() => deleteSale(sale.id)}>×</button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* CHART */}
      <div style={{ ...s.card, marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <span style={s.secTitle}>Revenue Chart</span>
          <div style={{ display: 'flex', gap: '4px' }}>
            {(['week', 'month'] as const).map(tab => (
              <button
                key={tab}
                style={{ ...s.tab, ...(activeTab === tab ? s.tabActive : {}) }}
                onClick={() => setActiveTab(tab)}
              >
                {tab === 'week' ? 'This Week' : 'This Month'}
              </button>
            ))}
          </div>
        </div>
        <div style={{ position: 'relative', height: '200px' }}>
          <Bar
            data={{
              labels: chartData.labels,
              datasets: [{
                data: chartData.data,
                backgroundColor: chartData.colors,
                borderRadius: 4,
                borderSkipped: false as const,
              }],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: { display: false },
                tooltip: {
                  callbacks: { label: (c) => 'Closed: ' + fmt(c.raw as number) },
                  backgroundColor: '#1a1a1a',
                  borderColor: '#333',
                  borderWidth: 1,
                  titleColor: '#f0f0f0',
                  bodyColor: '#999',
                },
              },
              scales: {
                x: { grid: { color: '#1a1a1a' }, ticks: { color: '#666', font: { size: 11 } }, border: { color: '#2a2a2a' } },
                y: { grid: { color: '#1a1a1a' }, ticks: { color: '#666', font: { size: 11 }, callback: (v) => '$' + Math.round(v as number).toLocaleString() }, border: { color: '#2a2a2a' } },
              },
            }}
          />
        </div>
      </div>

      {/* HEATMAP */}
      <div style={{ ...s.card, marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
          <span style={s.secTitle}>Consistency Streak</span>
          <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
            {streak > 0 ? `${streak} day streak 🔥` : '0 day streak — close something today'}
          </span>
        </div>
        <div style={{ fontSize: '11px', color: 'var(--muted)', marginBottom: '8px' }}>Every green square = a day you closed. Don't break the chain.</div>
        <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap' }}>
          {heatmapDays.map(({ ds, amt, lvl }) => (
            <div
              key={ds}
              style={{
                width: '16px', height: '16px', borderRadius: '3px', cursor: 'pointer',
                background: lvl === 0 ? 'var(--bg4)' : lvl === 1 ? '#052e16' : lvl === 2 ? '#14532d' : lvl === 3 ? '#15803d' : 'var(--green)',
                outline: ds === today ? '2px solid var(--accent)' : 'none',
                outlineOffset: '1px',
                transition: 'transform .1s',
              }}
              onMouseEnter={e => {
                const d = new Date(ds + 'T12:00:00')
                setTooltip({
                  x: (e as React.MouseEvent).clientX + 12,
                  y: (e as React.MouseEvent).clientY - 8,
                  text: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ': ' + (amt > 0 ? fmt(amt) : 'Nothing closed'),
                })
              }}
              onMouseLeave={() => setTooltip(null)}
            />
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '10px', fontSize: '11px', color: 'var(--muted)' }}>
          <span>Less</span>
          {['var(--bg4)', '#14532d', '#15803d', 'var(--green)'].map((bg, i) => (
            <div key={i} style={{ width: '12px', height: '12px', borderRadius: '2px', background: bg }} />
          ))}
          <span>More</span>
        </div>
      </div>

      {/* MISSIONS */}
      <div style={{ ...s.card, marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <span style={s.secTitle}>The Real Mission</span>
        </div>
        {[
          { icon: '🎯', bg: '#1c1100', color: '#f59e0b', name: 'Monthly Revenue Target', sub: `${fmt(monthTotal)} closed — ${fmt(Math.max(0, settings.monthly_target - monthTotal))} to go`, cur: monthTotal, tgt: settings.monthly_target },
          { icon: '📋', bg: '#0c1a3a', color: '#3b82f6', name: 'Retainer Revenue This Month', sub: `${fmt(retainerTotal)} in retainers — target ${fmt(settings.retainer_goal)}/mo`, cur: retainerTotal, tgt: settings.retainer_goal },
          { icon: '🏆', bg: '#1a0a2e', color: '#a855f7', name: `$${Math.round(settings.annual_goal / 1000)}K Annual Goal`, sub: `On pace for ${fmt(annualPace)}/yr — need ${fmt(Math.round(settings.annual_goal / 12))}/mo avg`, cur: Math.min(settings.annual_goal, annualPace), tgt: settings.annual_goal },
          { icon: '📸', bg: '#052e16', color: '#22c55e', name: 'Real Estate Jobs This Month', sub: `${reCount} job${reCount === 1 ? '' : 's'} closed — every shoot is a retainer pitch`, cur: reCount, tgt: 10 },
        ].map(m => {
          const p = m.tgt === 0 ? 0 : Math.min(100, Math.round((m.cur / m.tgt) * 100))
          return (
            <div key={m.name} style={s.missionItem}>
              <div style={{ width: '38px', height: '38px', borderRadius: '8px', background: m.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '17px', flexShrink: 0 }}>{m.icon}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '2px' }}>{m.name}</div>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{m.sub}</div>
              </div>
              <div style={{ width: '130px', flexShrink: 0 }}>
                <div style={{ height: '4px', background: 'var(--bg4)', borderRadius: '2px', overflow: 'hidden', marginBottom: '4px' }}>
                  <div style={{ height: '100%', width: `${p}%`, background: m.color, borderRadius: '2px', transition: 'width .6s' }} />
                </div>
                <div style={{ fontSize: '11px', fontWeight: 700, textAlign: 'right', color: m.color }}>{p}%</div>
              </div>
            </div>
          )
        })}
      </div>

      {/* SETTINGS */}
      <div style={s.settingsStrip}>
        <div style={s.fieldGroup}>
          <label style={s.fieldLabel}>Monthly Target ($)</label>
          <input style={s.fieldInput} type="number" min="0" step="500" value={settingsForm.monthly_target} onChange={e => setSettingsForm(f => ({ ...f, monthly_target: parseInt(e.target.value) || 0 }))} />
        </div>
        <div style={s.fieldGroup}>
          <label style={s.fieldLabel}>Annual Goal ($)</label>
          <input style={s.fieldInput} type="number" min="0" step="1000" value={settingsForm.annual_goal} onChange={e => setSettingsForm(f => ({ ...f, annual_goal: parseInt(e.target.value) || 0 }))} />
        </div>
        <div style={s.fieldGroup}>
          <label style={s.fieldLabel}>Retainer Goal ($/mo)</label>
          <input style={s.fieldInput} type="number" min="0" step="500" value={settingsForm.retainer_goal} onChange={e => setSettingsForm(f => ({ ...f, retainer_goal: parseInt(e.target.value) || 0 }))} />
        </div>
        <div style={s.fieldGroup}>
          <label style={s.fieldLabel}>Daily Goal ($)</label>
          <input style={s.fieldInput} type="number" min="0" step="100" value={settingsForm.daily_goal} onChange={e => setSettingsForm(f => ({ ...f, daily_goal: parseInt(e.target.value) || 0 }))} />
        </div>
        <button style={s.btnPrimary} onClick={saveSettings} disabled={savingSettings}>
          {savingSettings ? 'Saving...' : 'Save'}
        </button>
      </div>

      {/* TOOLTIP */}
      {tooltip && (
        <div style={{ position: 'fixed', left: tooltip.x, top: tooltip.y, background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: '8px', padding: '8px 12px', fontSize: '12px', pointerEvents: 'none', zIndex: 999, color: 'var(--text)' }}>
          {tooltip.text}
        </div>
      )}
    </div>
  )
}

// Styles object
const s = {
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', paddingBottom: '16px', borderBottom: '1px solid var(--border)' } as React.CSSProperties,
  card: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '16px', padding: '24px', marginBottom: '16px', position: 'relative', overflow: 'hidden' } as React.CSSProperties,
  shimmer: { position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg,#f59e0b,#f97316,#f59e0b)', backgroundSize: '200% 100%' } as React.CSSProperties,
  secLabel: { fontSize: '11px', letterSpacing: '2px', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: '6px', fontWeight: 500 } as React.CSSProperties,
  secTitle: { fontSize: '10px', letterSpacing: '2px', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 600 } as React.CSSProperties,
  pill: { padding: '4px 14px', borderRadius: '20px', fontSize: '11px', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase' } as React.CSSProperties,
  pillHit: { background: 'var(--green-bg)', color: 'var(--green)', border: '1px solid var(--green-dim)' } as React.CSSProperties,
  pillBehind: { background: 'var(--red-bg)', color: 'var(--red)', border: '1px solid #7f1d1d' } as React.CSSProperties,
  pillClose: { background: 'var(--amber-bg)', color: 'var(--amber)', border: '1px solid #78350f' } as React.CSSProperties,
  btRow: { display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border)' } as React.CSSProperties,
  scoreboard: { display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '12px', marginBottom: '16px' } as React.CSSProperties,
  scoreCard: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '12px', padding: '18px', position: 'relative', overflow: 'hidden' } as React.CSSProperties,
  tierBadge: (cls: string): React.CSSProperties => ({
    display: 'inline-block', padding: '2px 8px', borderRadius: '4px', fontSize: '10px', fontWeight: 700, letterSpacing: '.5px', textTransform: 'uppercase',
    ...(cls === 'tier-100' ? { background: 'var(--green-bg)', color: 'var(--green)' } :
      cls === 'tier-75' ? { background: 'var(--blue-bg)', color: 'var(--blue)' } :
      cls === 'tier-50' ? { background: '#1c1a00', color: '#a16207' } :
      { background: '#1a1a1a', color: 'var(--muted)' }),
  }),
  logForm: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr auto', gap: '10px', alignItems: 'end' } as React.CSSProperties,
  fieldGroup: { display: 'flex', flexDirection: 'column', gap: '4px' } as React.CSSProperties,
  fieldLabel: { fontSize: '11px', color: 'var(--muted)', letterSpacing: '.5px', textTransform: 'uppercase', fontWeight: 500 } as React.CSSProperties,
  fieldInput: { background: 'var(--bg3)', border: '1px solid var(--border2)', color: 'var(--text)', padding: '8px 12px', borderRadius: '8px', fontSize: '14px', fontFamily: 'DM Sans, sans-serif', width: '100%', outline: 'none' } as React.CSSProperties,
  btnPrimary: { background: 'var(--accent)', border: 'none', color: '#000', padding: '9px 18px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 700, fontFamily: 'DM Sans, sans-serif', whiteSpace: 'nowrap' } as React.CSSProperties,
  btnSm: { background: 'var(--bg3)', border: '1px solid var(--border2)', color: 'var(--muted)', padding: '5px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontFamily: 'DM Sans, sans-serif', letterSpacing: '.5px', textTransform: 'uppercase' } as React.CSSProperties,
  logEntry: { display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: '13px' } as React.CSSProperties,
  delBtn: { background: 'none', border: 'none', color: 'var(--muted2)', cursor: 'pointer', fontSize: '16px', padding: '0 4px', lineHeight: 1 } as React.CSSProperties,
  tab: { background: 'transparent', border: '1px solid var(--border2)', color: 'var(--muted)', padding: '5px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontFamily: 'DM Sans, sans-serif', letterSpacing: '.5px', textTransform: 'uppercase' } as React.CSSProperties,
  tabActive: { background: 'var(--bg4)', borderColor: 'var(--accent)', color: 'var(--accent)', fontWeight: 600 } as React.CSSProperties,
  missionItem: { display: 'flex', alignItems: 'center', gap: '14px', padding: '12px 0', borderBottom: '1px solid var(--border)' } as React.CSSProperties,
  settingsStrip: { background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: '12px', padding: '16px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr auto', gap: '10px', alignItems: 'end' } as React.CSSProperties,
}
