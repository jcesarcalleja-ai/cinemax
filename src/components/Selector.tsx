/** Filtro en forma de pastilla: muestra el nombre y lo elegido; encima, invisible, el selector nativo del iPhone. */
export function Selector({ nombre, valor = '', opciones, onChange, vacio = 'Sin filtro' }: {
  nombre: string
  valor?: string
  opciones: [string, string][]
  onChange: (v: string) => void
  /** Texto de la opción que quita el filtro */
  vacio?: string
}) {
  const elegido = opciones.find(([v]) => v === valor)?.[1]
  return (
    <span
      className={`relative flex h-11 shrink-0 items-center rounded-full border px-4 text-[15px] font-medium whitespace-nowrap text-white focus-within:ring-2 focus-within:ring-white ${valor ? 'border-brand bg-brand' : 'border-line bg-surface'}`}
    >
      <span aria-hidden>
        {nombre}
        {elegido ? `: ${elegido}` : ''} ▾
      </span>
      {/* 16 px: con menos, Safari amplía la página al tocarlo */}
      <select
        aria-label={nombre}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-base opacity-0"
      >
        <option value="">{vacio}</option>
        {opciones.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </span>
  )
}

export function QuitarFiltros({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="pressable h-11 shrink-0 rounded-full border border-white bg-white px-4 text-[15px] font-semibold text-black">
      ✕ Quitar todos
    </button>
  )
}
