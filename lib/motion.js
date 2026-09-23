// Preset di transizione condivisi (stessi valori di sito-pds-iprp-finale):
// solo opacity/transform, brevi e nitidi, così restano fluidi anche su PC
// poco potenti o con le animazioni di Windows disattivate.
const EASE = [0.2, 0, 0, 1];

// cambio di sezione/vista
export const pageSwap = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.2, ease: EASE },
};

// schede interne (step laterali)
export const stepSwap = {
  initial: { opacity: 0, x: 10 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -10 },
  transition: { duration: 0.18, ease: EASE },
};

// menu a tendina che si aprono verso il basso
export const dropdown = {
  initial: { opacity: 0, y: -10, scale: 0.95 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -10, scale: 0.95 },
  transition: { duration: 0.15, ease: EASE },
};

// pannelli che salgono (modale)
export const popUp = {
  initial: { opacity: 0, y: 10, scale: 0.95 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 10, scale: 0.95 },
  transition: { duration: 0.18, ease: EASE },
};

export const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.15 },
};

// notifiche che entrano da destra
export const toastSlide = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 24 },
  transition: { duration: 0.2, ease: EASE },
};
