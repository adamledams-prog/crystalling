export const STORAGE_STARTER_REVEAL = "guerre_starter_reveal_done";

/** Ancienne cinématique retirée : on marque seulement le flag (déblocages starter inchangés côté jeu). */
export async function markStarterRevealDoneIfNeeded() {
  if (localStorage.getItem(STORAGE_STARTER_REVEAL) === "1") return;
  localStorage.setItem(STORAGE_STARTER_REVEAL, "1");
}