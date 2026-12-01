function StatCard({ label, value, note, icon: Icon, tone = 'blue', trend }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon stat-icon-${tone}`}><Icon size={19} strokeWidth={1.9} /></div>
      <div className="stat-card-content">
        <span className="stat-label">{label}</span>
        <div className="stat-value-row">
          <strong className="stat-value">{value}</strong>
          {trend && <span className="stat-trend">{trend}</span>}
        </div>
        <span className="stat-note">{note}</span>
      </div>
    </article>
  )
}

export default StatCard
