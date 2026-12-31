// Prove della Scuola Allievi: node --test test/*.test.mjs  (nomi e fatti inventati)
import assert from "node:assert/strict";
import { test } from "node:test";
import { CASI, DECISIONI } from "../lib/arresti/casi.js";
import { correggi, MODULO_VUOTO, peneDelCaso } from "../lib/arresti/esercizio.js";
import { dataIt, haSeriale } from "../lib/arresti/lettura.js";
import { verifica } from "../lib/arresti/motore.js";
import { NORME } from "../lib/arresti/regole.js";

const arresti = CASI.filter((c) => c.decisione === "arresto");
const giusto = (c) => {
  const s = c.soluzione;
  const p = peneDelCaso(c, NORME);
  const roba = [...s.oggetti.map(([n]) => n), ...(s.contanti ? [`${s.contanti} € in contanti`] : [])].join(", ");
  return {
    ...MODULO_VUOTO, nome: s.nome, nascita: s.nascita, reati: s.reati, mesi: String(p.mesi), multa: String(p.multa), oggetti: `${roba || "///"}${s.seriale ? ` (seriale ${s.seriale})` : ""}`,
    descrizione: s.descrizione, complici: s.complici.map(([n, d]) => `${n} ${dataIt(d)}`).join("\n") || "///", fatti: s.fatti, arresto: s.arresto,
    note: s.armadietto ? `Armadietto ${s.armadietto}` : "///", corpi: s.corpi, firme: s.operatori.join(", "),
  };
};
const caso = (id) => CASI.find((c) => c.id === id);
const voce = (r, campo) => r.voci.find((x) => x.campo === campo);

test("ogni caso è completo e cita solo reati del codice penale", () => {
  assert.equal(new Set(CASI.map((c) => c.id)).size, CASI.length);
  for (const c of CASI) {
    assert.ok(DECISIONI[c.decisione] && c.perche && c.scheda.length, c.id);
    assert.equal(Boolean(c.soluzione), c.decisione === "arresto", c.id);
    for (const id of [...(c.soluzione?.reati || []), ...Object.keys(c.motivi || {}), ...Object.keys(c.trappole || {})]) assert.ok(NORME.reati.some((r) => r.id === id), `${c.id}: ${id}`);
    for (const id of c.soluzione?.reati || []) assert.ok(c.motivi[id], `${c.id}: manca il motivo di ${id}`);
    for (const id of Object.keys(c.trappole || {})) assert.ok(!c.soluzione.reati.includes(id), `${c.id}: ${id}`);
  }
});

test("compilando tutto bene si prende 10, e il correttore dei verbali non trova errori", () => {
  for (const c of arresti) {
    const m = giusto(c);
    const r = correggi(c, m, NORME, "arresto");
    assert.deepEqual(r.voci.filter((x) => x.esito !== "corretto").map((x) => `${x.campo}: ${x.testo}`), [], c.id);
    assert.equal(r.voto, 10, c.id);
    const s = verifica({ ...m, cds: [], ignoti: [], mesi: Number(m.mesi), multa: Number(m.multa), sequestri: m.oggetti, registrato: m.arresto, pda: "assente", precedenti: "no" }, NORME);
    assert.deepEqual(s.rilievi.filter((x) => x.tipo !== "verificare").map((x) => x.titolo), [], c.id);
  }
});

test("modulo vuoto: voto basso e nessun errore del programma", () => {
  for (const c of arresti) assert.ok(correggi(c, MODULO_VUOTO, NORME, "procura").voto <= 0.5, c.id);
});

test("colpo in gioielleria: 100 mesi diventano 45, la multa resta 63.000", () => {
  const c = caso("gioielleria");
  assert.deepEqual(peneDelCaso(c, NORME), { teorici: 100, mesi: 45, multa: 63000 });
  const r = correggi(c, { ...giusto(c), mesi: "100", multa: "63.000 €" }, NORME, "arresto");
  assert.equal(voce(r, "mesi").esito, "sbagliato");
  assert.match(voce(r, "mesi").testo, /massimo è 45/);
  assert.equal(voce(r, "multa").esito, "corretto");
});

test("reato in più: spiega perché e riconosce il conto fatto bene", () => {
  const c = caso("auto");
  const r = correggi(c, { ...giusto(c), reati: ["624", "707"], mesi: "13", multa: "12000" }, NORME, "arresto");
  assert.match(r.reati.find((x) => x.id === "707").testo, /fedina è pulita/);
  assert.equal(voce(r, "mesi").esito, "incompleto");
  assert.ok(r.voto < 8);
});

test("contanti: si sequestra solo la parte oltre il limite", () => {
  const c = caso("bustine");
  assert.equal(voce(correggi(c, { ...giusto(c), oggetti: "6 bustine, 2.500 € in contanti" }, NORME, "arresto"), "oggetti").esito, "incompleto");
  assert.equal(voce(correggi(c, { ...giusto(c), oggetti: "6 bustine di droga e 500€" }, NORME, "arresto"), "oggetti").esito, "corretto");
});

test("firme, nome invertito, complici e descrizione breve", () => {
  const c = caso("gioielleria");
  const con = (x) => correggi(c, { ...giusto(c), ...x }, NORME, "arresto");
  assert.equal(voce(con({ firme: "Vice Ispettore Carla Birilli" }), "firme").esito, "sbagliato");
  assert.equal(voce(con({ firme: "Carla Birilli, Aldo Faretti" }), "firme").esito, "corretto");
  assert.equal(voce(con({ firme: "Carla Birilli, Aldo Faretti, Mario Estraneo" }), "firme").esito, "incompleto");
  assert.equal(voce(con({ nome: "Tempesta Mirko" }), "nome").esito, "incompleto");
  assert.equal(voce(con({ complici: "Livio Grandine" }), "complici").esito, "incompleto");
  assert.equal(voce(con({ descrizione: "Ha rapinato la gioielleria." }), "descrizione").esito, "incompleto");
  assert.equal(voce(con({ oggetti: "pistola, passamontagna" }), "seriale").esito, "sbagliato");
});

test("il seriale vale anche scritto tra parentesi, l'armadietto no", () => {
  assert.ok(haSeriale("1x Beretta (123456ABC789) 1x telefono"));
  assert.ok(!haSeriale("1x Beretta (armadietto 1655)"));
  assert.ok(!haSeriale("1x Beretta (1655)"));
});
