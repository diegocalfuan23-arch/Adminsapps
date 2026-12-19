/** Se ve al instante al cambiar de sección, mientras el servidor lee la base. */
export default function Cargando() {
  return (
    <div role="status" aria-label="Cargando" className="animate-pulse space-y-6 pt-2">
      <div className="h-9 w-56 rounded-xl bg-[#ebe8f7]" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-2xl border border-[#ebe8f7] bg-white" />
        ))}
      </div>
      <div className="h-80 rounded-2xl border border-[#ebe8f7] bg-white" />
    </div>
  );
}
