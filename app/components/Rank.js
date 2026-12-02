import { galloneOf, rankInfo, spallinaOf } from "@/lib/ranks";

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
        <img className="rank-gallone" src={gallone} alt="" width={200} height={14} />
        <span className="rank-gallone-row">
          {spallinaOf(info.rank) ? <img className="rank-spallina" src={spallinaOf(info.rank)} alt="" width={26} height={44} /> : null}
          {info.rank}
        </span>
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
