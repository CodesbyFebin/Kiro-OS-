export function CapabilityBanner({ unavailable }: { unavailable: readonly string[] }) {
  return <aside aria-label="Unavailable capabilities"><strong>Unavailable until verified</strong><ul>{unavailable.length ? unavailable.map((name) => <li key={name}>{name}</li>) : <li>No runtime capability snapshot loaded.</li>}</ul></aside>;
}
