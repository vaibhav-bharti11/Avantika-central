export function Sparkline({ data }: { data: number[] }) {
  const max = Math.max(...data)
  return (
    <div className="spark">
      {data.map((v, i) => (
        <i
          key={i}
          style={{ height: `${((v / max) * 100).toFixed(0)}%` }}
          className={i >= data.length - 3 ? 'hot' : ''}
        />
      ))}
    </div>
  )
}
