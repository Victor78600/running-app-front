// Section « Ma progression » : régularité des 8 dernières semaines (barres), trois chiffres clés
// et évolution de la VMA (courbe).
import { useState } from "react";
import { STREAK_THRESHOLD, summarizeProgress, type WeekProgress } from "../utils/progress";
import { fromLocalISO } from "../utils/trainingDates";

const BAR_COLOR = "#3B82F6";   // bleu de l'application (validé sur fond sombre)
const TRACK_COLOR = "#1E1E1E"; // fond de barre = 100 % des séances prévues
const FEELING_EMOJI = ["😌", "🙂", "😐", "😓", "🥵"];

export interface VmaPoint { date: string; vma: number; }

// 14.2 → "14,2" ; 0.8 → "+0,8"
const formatVma = (v: number) => (Math.round(v * 10) / 10).toFixed(1).replace(".", ",");
const formatGain = (v: number) => `${v >= 0 ? "+" : "−"}${formatVma(Math.abs(v))}`;

// "2026-11-23" → "23/11"
const shortDate = (iso: string) => {
  const d = fromLocalISO(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const weekText = (w: WeekProgress) =>
  w.planned === 0
    ? `Semaine du ${shortDate(w.start)} : en dehors du plan`
    : `Semaine du ${shortDate(w.start)}${w.isCurrent ? " (en cours)" : ""} : ${w.done}/${w.planned} séances faites`;

// Courbe des VMA successives : abscisse proportionnelle aux dates, un point par mesure (touchable)
function VmaChart({ history }: { history: VmaPoint[] }) {
  const [selected, setSelected] = useState(history.length - 1);
  const W = 320, H = 110, LEFT = 8, RIGHT = 8, TOP = 18, BASE = 86;
  const times = history.map((p) => fromLocalISO(p.date).getTime());
  const span = times[times.length - 1] - times[0] || 1;
  const values = history.map((p) => p.vma);
  // Échelle verticale : au moins 2 km/h d'amplitude, pour ne pas exagérer une petite variation
  const mid = (Math.min(...values) + Math.max(...values)) / 2;
  const half = Math.max(1, (Math.max(...values) - Math.min(...values)) / 2 + 0.3);
  const x = (i: number) => LEFT + ((times[i] - times[0]) / span) * (W - LEFT - RIGHT);
  const y = (v: number) => BASE - ((v - (mid - half)) / (2 * half)) * (BASE - TOP);
  const last = history.length - 1;
  const pointText = (p: VmaPoint) => `${shortDate(p.date)} : ${formatVma(p.vma)} km/h`;

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="progressChart" role="img"
        aria-label={`VMA mesurées : ${history.map(pointText).join(" ; ")}`}>
        <line x1="0" x2={W} y1={BASE} y2={BASE} stroke="#2A2A2A" strokeWidth="1" />
        <polyline points={history.map((p, i) => `${x(i)},${y(p.vma)}`).join(" ")}
          fill="none" stroke={BAR_COLOR} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {history.map((p, i) => (
          <g key={p.date} tabIndex={0} role="button" aria-label={pointText(p)}
            onClick={() => setSelected(i)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setSelected(i)}
            className={`progressBar ${i === selected ? "selected" : ""}`}>
            {/* Zone touchable plus large que le point */}
            <circle cx={x(i)} cy={y(p.vma)} r="14" fill="transparent" />
            {/* Anneau couleur du fond : le point se détache de la ligne */}
            <circle cx={x(i)} cy={y(p.vma)} r={i === selected ? 5 : 4} fill={BAR_COLOR} stroke="#141414" strokeWidth="2" />
            {/* Valeurs affichées seulement au départ, à l'arrivée et sur le point touché */}
            {(i === 0 || i === last || i === selected) && (
              <text x={x(i)} y={y(p.vma) - 9} className="progressTick"
                textAnchor={i === 0 ? "start" : i === last ? "end" : "middle"}>{formatVma(p.vma)}</text>
            )}
            {(i === 0 || i === last) && (
              <text x={x(i)} y={BASE + 16} textAnchor={i === 0 ? "start" : "end"} className="progressTick">{shortDate(p.date)}</text>
            )}
          </g>
        ))}
      </svg>
      <p className="progressDetail" aria-live="polite">{pointText(history[selected])}</p>
    </>
  );
}

function ProgressSection({ weeks, vmaHistory = [] }: { weeks: WeekProgress[]; vmaHistory?: VmaPoint[] }) {
  const [selected, setSelected] = useState(weeks.length - 1); // semaine dont le détail est affiché
  const { rate, streak, feeling } = summarizeProgress(weeks);

  // Géométrie du graphique (coordonnées SVG, mises à l'échelle de la largeur disponible)
  const W = 320, H = 110, TOP = 6, BASE = 86, slot = W / weeks.length, bar = Math.min(24, slot - 8);

  return (
    <section className="progress">
      <p className="weekListTitle">Ma progression</p>
      <div className="progressCard">
        <p className="progressLabel">Régularité sur 8 semaines (séances faites / prévues)</p>
        <svg viewBox={`0 0 ${W} ${H}`} className="progressChart" role="img"
          aria-label={`Séances faites par semaine : ${weeks.map(weekText).join(" ; ")}`}>
          {/* Ligne de base, discrète */}
          <line x1="0" x2={W} y1={BASE} y2={BASE} stroke="#2A2A2A" strokeWidth="1" />
          {weeks.map((w, i) => {
            const x = i * slot + (slot - bar) / 2;
            const full = BASE - TOP;
            const h = w.planned ? Math.max(0, Math.min(1, w.done / w.planned)) * full : 0;
            return (
              <g key={w.start} tabIndex={0} role="button" aria-label={weekText(w)}
                onClick={() => setSelected(i)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setSelected(i)}
                className={`progressBar ${i === selected ? "selected" : ""}`}>
                {/* Zone cliquable plus large que la barre */}
                <rect x={i * slot} y="0" width={slot} height={H} fill="transparent" />
                {w.planned > 0 && <rect x={x} y={TOP} width={bar} height={full} rx="4" fill={TRACK_COLOR} />}
                {h > 0 && (
                  // Barre : bout arrondi de 4 px, base carrée (le 2e rectangle recouvre l'arrondi du bas).
                  // Semaine en cours estompée : l'opacité est sur le groupe, pour éviter un trait au raccord.
                  <g opacity={w.isCurrent ? 0.5 : 1}>
                    <rect x={x} y={BASE - h} width={bar} height={h} rx="4" fill={BAR_COLOR} />
                    {h > 4 && <rect x={x} y={BASE - 4} width={bar} height="4" fill={BAR_COLOR} />}
                  </g>
                )}
                {/* Dernière étiquette alignée à droite pour ne pas dépasser du graphique */}
                <text x={i === weeks.length - 1 ? W : i * slot + slot / 2} y={BASE + 16}
                  textAnchor={i === weeks.length - 1 ? "end" : "middle"} className="progressTick">
                  {w.isCurrent ? "en cours" : shortDate(w.start)}
                </text>
              </g>
            );
          })}
        </svg>
        {/* Détail de la barre touchée (par défaut : la semaine en cours) */}
        <p className="progressDetail" aria-live="polite">{weekText(weeks[selected])}</p>
      </div>

      <div className="progressStats">
        <div className="progressStat">
          <p className="progressValue">{rate === null ? "—" : `${Math.round(rate * 100)} %`}</p>
          <p className="progressLabel">séances faites (4 dernières semaines)</p>
        </div>
        <div className="progressStat">
          <p className="progressValue">{streak} sem.</p>
          <p className="progressLabel">série à {Math.round(STREAK_THRESHOLD * 100)} % ou plus</p>
        </div>
        <div className="progressStat">
          <p className="progressValue">
            {feeling === null ? "—" : `${FEELING_EMOJI[Math.round(feeling) - 1]} ${feeling.toFixed(1).replace(".", ",")}`}
          </p>
          <p className="progressLabel">ressenti moyen (1 facile → 5 très dur)</p>
        </div>
      </div>

      {/* Évolution de la VMA : courbe dès 2 mesures, sinon invitation à faire le test */}
      {vmaHistory.length > 0 && (
        <div className="progressCard" style={{ marginTop: "8px" }}>
          <p className="progressLabel">Évolution de la VMA</p>
          <p className="progressValue">
            {formatVma(vmaHistory[vmaHistory.length - 1].vma)} km/h
            {vmaHistory.length > 1 && (
              <span className="progressGain">
                {" "}{formatGain(vmaHistory[vmaHistory.length - 1].vma - vmaHistory[0].vma)} depuis le {shortDate(vmaHistory[0].date)}
              </span>
            )}
          </p>
          {vmaHistory.length > 1
            ? <VmaChart history={vmaHistory} />
            : <p className="progressDetail">Le test VMA proposé pendant les semaines allégées permettra de suivre ton évolution ici.</p>}
        </div>
      )}
    </section>
  );
}

export default ProgressSection;
