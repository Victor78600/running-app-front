// Saisie du résultat du test demi-Cooper directement dans le calendrier :
// met à jour la VMA, le niveau et le temps objectif, comme la page des préférences.
import { useId, useState, FormEvent } from "react";
import axios from "axios";
import myApi from "../service/Service";
import { levelFromVma, targetTimeFromVma, vmaFromDemiCooper } from "../utils/vma";

interface VmaTestInputProps {
  userId: string;
  distance?: number;   // distance du plan, pour recalculer le temps objectif
  onSaved: () => void; // recharge le profil : nouvelles allures dans le plan et les préférences
}

// "01:38" → "1h38", "00:19" → "19min"
const formatTime = (time: string) => {
  const [h, m] = time.split(":");
  return Number(h) > 0 ? `${Number(h)}h${m}` : `${Number(m)}min`;
};

function VmaTestInput({ userId, distance, onSaved }: VmaTestInputProps) {
  const inputId = useId(); // identifiant unique : plusieurs tests peuvent être affichés (un par bloc)
  const [km, setKm] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const kmValue = Number(km.replace(",", ".")); // accepte "1,5" comme "1.5"
    const vma = vmaFromDemiCooper(kmValue);
    if (!vma) {
      setError("Distance invalide : entre 0,6 et 3 km en 6 min.");
      return;
    }
    // Même enchaînement que les préférences : VMA → niveau → temps objectif
    const level = levelFromVma(vma);
    const targetTime = distance ? targetTimeFromVma(distance, vma) : null;
    setError("");
    setSaving(true);
    try {
      await myApi.put(`/users/${userId}`, {
        demiCooperDistance: kmValue,
        vmaDirect: vma,
        level,
        targetTime: targetTime ?? undefined,
      });
      setSuccess(`✓ VMA mise à jour : ${vma} km/h · niveau ${level}${targetTime ? ` · objectif ${formatTime(targetTime)}` : ""}`);
      onSaved();
    } catch (err) {
      setError(axios.isAxiosError(err) && err.response?.data?.message ? err.response.data.message : "Erreur lors de l'enregistrement");
    } finally {
      setSaving(false);
    }
  }

  // Résultat enregistré : on affiche la confirmation à la place du formulaire
  if (success) {
    return <p style={{ marginTop: "6px", fontSize: "11px", color: "#10B981" }}>{success}</p>;
  }

  return (
    <form onSubmit={handleSubmit} style={{ marginTop: "6px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px" }}>
      <label htmlFor={inputId} style={{ fontSize: "11px", color: "#B0B0B0" }}>Distance parcourue (km)</label>
      <input
        id={inputId}
        type="text"
        inputMode="decimal" // clavier numérique sur mobile
        placeholder="1,5"
        value={km}
        onChange={(event) => setKm(event.target.value)}
        style={{ width: "56px", padding: "2px 6px", fontSize: "12px" }}
      />
      <button type="submit" disabled={saving} style={{ padding: "2px 10px", fontSize: "12px" }}>
        {saving ? "…" : "Valider"}
      </button>
      {error && <p role="alert" style={{ width: "100%", margin: 0, fontSize: "11px", color: "#EF4444" }}>{error}</p>}
    </form>
  );
}

export default VmaTestInput;
