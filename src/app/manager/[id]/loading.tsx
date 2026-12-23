/** Pendant le chargement d'une rubrique : la forme de la page, tout de suite. */
export default function Loading() {
  return (
    <div className="g-attente" role="status" aria-label="Chargement">
      <i style={{ width: 220, height: 34 }} /><i style={{ width: "60%", height: 16 }} />
      <div><i /><i /><i /><i /></div><i style={{ height: 260 }} />
    </div>
  );
}
