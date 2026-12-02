import { galloneOf, rankInfo } from "@/lib/ranks";

function tooltip(info) {
  return `${info.rank} · ${info.pos}° grado su ${info.total} · ${info.tierName}`;
}

export function RankLine({ qualifica, className = "" }) {
  const info = rankInfo(qualifica);
  if (!info) return <span className={`rank-line ${className}`}>{qualifica}</span>;
  const gallone = galloneOf(info.rank);
  if (gallone) {
    return (
      <span className={`rank-line rank-line--gallone tier-${info.tier} ${className}`} title={tooltip(info)}>
        <img className="rank-gallone" src={gallone} alt="" width={120} height={8} />
        {info.rank}
      </span>
    );
  }
  return (
    <span className={`rank-line tier-${info.tier} ${className}`} title={tooltip(info)}>
      <i className="rank-gem" aria-hidden="true" />
      {info.rank}
    </span>
  );
}
