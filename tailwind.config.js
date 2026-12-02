/** Tailwind affiancato al CSS scritto a mano: senza reset ("preflight") per non toccare l'aspetto esistente. */
module.exports = {
  content: ["./app/**/*.{js,jsx}", "./lib/**/*.{js,jsx}"],
  corePlugins: { preflight: false },
  theme: { extend: {} },
  plugins: [],
};
