import { rankInfo } from "@/lib/ranks";

function tooltip(info) {
  return `${info.rank} · ${info.pos}° grado su ${info.total} · ${info.tierName}`;
}

export function RankLine({ qualifica, className = "" }) {
  const info = rankInfo(qualifica);
  if (!info) return <span className={`rank-line ${className}`}>{qualifica}</span>;
  return (
    <span className={`rank-line tier-${info.tier} ${className}`} title={tooltip(info)}>
      <i className="rank-gem" aria-hidden="true" />
      {info.rank}
    </span>
  );
}

export function RankCorner({ qualifica }) {
  const info = rankInfo(qualifica);
  if (!info) return null;
  return (
    <span className={`rank-corner tier-${info.tier}`} title={tooltip(info)}>
      {info.roman}
    </span>
  );
}
