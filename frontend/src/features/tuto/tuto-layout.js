/** Mise en page tutoriel hub — téléphone, tablette, PC. */
export function readTutoLayout() {
  const vv = window.visualViewport;
  const width = vv?.width ?? window.innerWidth;
  const height = vv?.height ?? window.innerHeight;
  const offsetTop = vv?.offsetTop ?? 0;
  const offsetLeft = vv?.offsetLeft ?? 0;

  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const portrait = height > width;
  const compactHeight = height < 520;
  const narrowWidth = width < 400;
  const touchLike = coarse || width < 768;

  return {
    width,
    height,
    offsetTop,
    offsetLeft,
    coarse,
    portrait,
    compactHeight,
    narrowWidth,
    touchLike,
    dockHint: touchLike || portrait || compactHeight || narrowWidth,
    holePad: touchLike ? Math.round(Math.max(14, Math.min(width, height) * 0.028)) : 10,
    holeRadius: touchLike ? 18 : 14,
    hintMaxWidth: touchLike ? Math.min(width * 0.94, 380) : Math.min(width * 0.42, 340),
  };
}

export function tapVerb(layout) {
  return layout.touchLike ? "Touche" : "Clique";
}

export function formatTutoMessage(template, layout) {
  if (!template) return "";
  const verb = tapVerb(layout);
  return template.replace(/\{tap\}/gi, verb);
}