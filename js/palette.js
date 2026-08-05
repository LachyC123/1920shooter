// RED LITURGY — strict 5-colour risograph spot palette.
// These five inks are the ONLY colours that may appear anywhere in the game.
const PAL = {
  bone:  '#EFE6D2',
  ink:   '#14110F',
  blood: '#C8281E',
  cyan:  '#2E8C9E',
  ochre: '#D9A227'
};
// Print order, light to dark. Bone is "knockout" (paper showing through /
// opaque white ink) and is composited last, above the dark inks.
const PRINT_ORDER = ['ochre', 'cyan', 'blood', 'ink'];
const ALL_INKS = ['ochre', 'cyan', 'blood', 'ink', 'bone'];
