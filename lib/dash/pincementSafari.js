// Pincement de Safari (événements « gesture », propres à WebKit) sur la carte des prestataires.
// L'état du geste vit ici, à part de celui des pointeurs : sur iPhone, Safari envoie à la fois
// gesturestart/gesturechange et deux pointerdown ; avec un état partagé, le pincement aux pointeurs
// écrasait celui de Safari et gesturechange plantait sur `at` absent. Pendant un pincement à deux
// doigts (tactile), les pointeurs mènent le zoom et Safari se tait ; sur le pavé tactile d'un Mac,
// il n'y a pas de pointeur posé et c'est Safari qui zoome.
export function pincementSafari({ view, pointers, local, zoomAt }) {
  let geste = null;
  return {
    start(e) {
      e.preventDefault();
      geste = { from: view.current, at: local(e) };
    },
    change(e) {
      e.preventDefault();
      if (!geste || pointers.current.size >= 2) return;
      zoomAt(e.scale, geste.at[0], geste.at[1], geste.from);
    },
    end(e) {
      e.preventDefault();
      geste = null;
    },
  };
}
