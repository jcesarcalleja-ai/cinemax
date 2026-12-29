/** Filtro en forma de pastilla: en el iPhone abre la rueda nativa. */
export function Selector({ nombre, valor = '', opciones, onChange }: {
  nombre: string
  valor?: string
  opciones: [string, string][]
  onChange: (v: string) => void
}) {
  return (
    <select
      aria-label={nombre}
      value={valor}
      onChange={(e) => onChange(e.target.value)}
      className={`shrink-0 appearance-none rounded-full border px-3.5 py-1.5 text-sm font-medium text-white ${valor ? 'border-brand bg-brand' : 'border-line bg-surface'}`}
    >
      <option value="">{nombre} ▾</option>
      {opciones.map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  )
}
