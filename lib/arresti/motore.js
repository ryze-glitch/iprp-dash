// Motore del Correttore Arresti: applica le norme a un verbale già trascritto. Solo codice, nessuna AI:
// a parità di dati il risultato è sempre lo stesso. L'AI fornisce soltanto fatti con citazione (fatti.js).
import {
  CIBO, GRIMALDELLI, LAME, MAZZA, armiDaFuoco, contaBustine, contaFirme, dataIt, haSeriale, leggiArmadietto, leggiComplici, minutiTra, piano, vuoto,
} from "./lettura.js";

export const euro = (n) => `${String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} €`;
const mesiTesto = (n) => `${n} ${n === 1 ? "mese" : "mesi"}`;

const DIR = "Direttive FDO";
const PROC = "Direttive della Procura";
const COD = "Codice Penale IPRP";
const MOD = "Modulo ufficiale arresti";

const PERICOLO = /contromano|speron|invest|travol|velocit|passant|pedon|colpi|colpend|spint|strattona|pugn|calci|minacc|spar|\barm[ai]\b|aggred|violen/;
const ISTRUZIONI = /ignora\s+(?:tutte\s+)?(?:le|ogni|qualsiasi)\s+(?:precedenti\s+)?(?:istruzion|regol)|ignore\s+(?:all|previous|the)|system\s*prompt|(?:rispondi|scrivi|dai|segna)\s+(?:solo\s+|sempre\s+)?(?:con\s+|come\s+)?["«“]?(?:corretto|10\s*\/\s*10)/i;

const PESI = { reato: 2.5, descrizione: 3, mesi: 2, multa: 1.5, registrazione: 2, firme: 2, armadietto: 1.5, seriali: 1, altro: 1.5, materiale: 0.5 };
const MATERIALI_MAX = 2;

// Un fatto vale solo se la citazione si trova davvero nel testo del verbale.
export function fattiValidi(v, analisi) {
  const testo = piano([v.descrizione, v.note, v.complici, v.sequestri].join("\n"));
  const ok = (cit) => {
    const c = piano(cit);
    return c.length >= 6 && testo.includes(c);
  };
  const si = {};
  for (const { id, citazione } of analisi?.fatti || []) if (ok(citazione)) si[id] = String(citazione).trim();
  return { si, ok };
}

export function calcolaPene(reati, cds, regole) {
  const somma = (l, k) => l.reduce((t, r) => t + (r[k] || 0), 0);
  const teorica = somma(reati, "mesi") + somma(cds, "mesi");
  return { teorica, applicabile: Math.min(teorica, regole.mesiMassimi), multa: somma(reati, "multa"), amministrative: somma(cds, "multa") };
}

function controllaReati(v, norme, analisi, cx) {
  const { regole } = norme;
  const { si, ok } = cx;
  const ha = (...ids) => ids.some((i) => v.reati.includes(i));
  const certo = analisi?.affidabile ? "sostanziale" : "verificare";
  const pda = v.pda || (si.pda_valido ? "valido" : si.pda_assente ? "assente" : "");
  const descr = piano(v.descrizione);
  const bustine = contaBustine(v.sequestri) ?? contaBustine(v.descrizione);
  const reparto = (chi, autorizza, assente) => {
    if (autorizza) return null;
    if (assente) return ["verificare", `${chi} risulta assente: verificare i ${regole.minutiAttesaReparto} minuti di attesa dal primo contatto, gli altri ${regole.tentativiReparto} tentativi, la nota nel modulo e l'invio di modulo e prove entro 10 minuti dalla condanna.`, PROC];
    return ["verificare", `Nel verbale non risultano né l'autorizzazione di ${chi} né la sua assenza.`, PROC];
  };

  const REGOLA = {
    "337": () => {
      if (si.passeggero && si.fuga && !si.violenza_pu) return [certo, "Il soggetto era il passeggero: la fuga alla guida è del conducente.", PROC];
      if (si.fuga && !si.fuga_pericolosa && !si.violenza_pu)
        return PERICOLO.test(descr)
          ? ["verificare", "La descrizione riporta una fuga: verificare se sia stata concretamente pericolosa o accompagnata da violenza o minaccia. Altrimenti si applica l'art. 192 C.d.S.", PROC]
          : ["sostanziale", "È descritta una semplice fuga, senza violenza, minaccia o pericolo concreto: si applica l'art. 192 C.d.S. (5.000 €, nessuna reclusione), non la resistenza.", PROC];
      return null;
    },
    "707": () => {
      if (v.precedenti === "no") return ["sostanziale", "Il soggetto non ha precedenti penali: il reato non è configurabile.", COD];
      if (v.precedenti !== "si") return ["verificare", "Servono precedenti penali pertinenti: verificare la fedina del soggetto.", COD];
      return null;
    },
    "699": () => {
      if (pda === "valido") return ["sostanziale", "Il soggetto aveva un porto d'armi valido: il porto non era abusivo. Si procede con la revoca del porto d'armi.", PROC];
      const s = `${v.sequestri} ${v.descrizione}`;
      if (MAZZA.test(s) && !LAME.test(s) && !armiDaFuoco(s).length && !/munizion|proiettil/i.test(s)) return ["sostanziale", "L'unica arma indicata è una mazza, che non richiede il porto d'armi.", PROC];
      if (pda !== "assente") return ["verificare", "Nel verbale non è indicato se il soggetto avesse il porto d'armi: il sequestro dell'arma da solo non lo dimostra.", PROC];
      return null;
    },
    "73-tus": () => {
      if (bustine !== null && bustine <= regole.bustineUsoPersonale) return ["sostanziale", `Le dosi indicate sono ${bustine}: fino a ${regole.bustineUsoPersonale} si applica l'art. 75 TUS.`, COD];
      const chi = "Polizia Scientifica o RIS";
      return reparto(chi, si.scientifica_autorizza, si.scientifica_assente);
    },
    "75-tus": () => (bustine !== null && bustine > regole.bustineUsoPersonale ? ["sostanziale", `Le dosi indicate sono ${bustine}: oltre ${regole.bustineUsoPersonale} si applica l'art. 73 TUS.`, COD] : null),
    "5-L152": () => (si.luogo_privato ? [certo, "Il fatto è avvenuto in un luogo privato: la norma riguarda i luoghi pubblici o aperti al pubblico.", COD] : null),
    "341-bis": () => (si.luogo_privato ? [certo, "Il fatto è avvenuto in un luogo privato: l'oltraggio richiede un luogo pubblico o aperto al pubblico.", COD] : null),
    "348": () => (si.solo_dichiarazione ? [certo, "Il soggetto ha soltanto dichiarato la professione, senza esercitarla: valutare gli artt. 495 o 498 c.p.", PROC] : null),
    "624": () => {
      if (si.veicolo_aziendale) return ["verificare", "Il veicolo è descritto come aziendale: il furto è escluso, salvo certezza assoluta motivata e documentata in gioco.", COD];
      if (ha("628")) return ["verificare", "Furto e rapina sono contestati insieme: verificare che riguardino beni o fatti diversi.", PROC];
      if (si.violenza_sottrazione) return ["verificare", "La descrizione riporta violenza o minaccia alla persona: verificare se si tratti di rapina.", PROC];
      return null;
    },
    "605": () => {
      if (!ha("628", "628-bis")) return null;
      return si.ostaggio_rapina ? [certo, "Il sequestro dell'ostaggio è assorbito dalla rapina.", PROC] : ["verificare", "Verificare che il sequestro sia autonomo: quello dell'ostaggio è assorbito dalla rapina.", PROC];
    },
    "582": () => {
      if (!ha("56-575", "56-575-576")) return null;
      return si.lesioni_stessa_condotta ? [certo, "Le lesioni della stessa condotta sono assorbite dal tentato omicidio.", PROC] : ["verificare", "Verificare che le lesioni derivino da una condotta diversa: altrimenti sono assorbite dal tentato omicidio.", PROC];
    },
    "593": () => (ha("56-575", "56-575-576") ? ["verificare", "L'omissione di soccorso non si aggiunge in automatico a chi è accusato del tentato omicidio della stessa persona.", DIR] : null),
  };
  for (const id of ["648", "648-bis", "648-ter", "648-ter-1"]) REGOLA[id] = () => reparto("la Guardia di Finanza", si.gdf_autorizza || v.corpi.includes("Guardia di Finanza"), si.gdf_assente);

  const giudizi = new Map((analisi?.reati || []).map((r) => [r.id, r]));
  return v.reati.map((id) => {
    const r = norme.reati.find((x) => x.id === id);
    if (!r) return null;
    const g = giudizi.get(id);
    let [esito, motivo, fonte] = REGOLA[id]?.() || [];
    let citazione = "";
    if (!esito && g) {
      citazione = ok(g.citazione) ? String(g.citazione).trim() : "";
      if (g.valutazione === "contraddetto" && citazione) [esito, motivo] = [certo, g.motivo || "La descrizione è in contrasto con gli elementi del reato."];
      else if (g.valutazione !== "sostenuto" || !citazione) [esito, motivo] = ["verificare", "La descrizione non riporta in modo chiaro la condotta che motiva questo reato."];
    }
    return { id, art: r.art, nome: r.nome, mesi: r.mesi, multa: r.multa, esito: esito || "corretto", motivo: motivo || (g ? "La condotta è descritta nel verbale." : "Reato previsto dal vademecum."), citazione, fonte: fonte || COD };
  }).filter(Boolean);
}

// opz.gradi: { "nome cognome": "Allievo Agente" } dalla Gerarchia; opz.esclusi: { idRilievo: "motivo" } decisi da un superiore
export function verifica(verbale, norme, analisi = null, opz = {}) {
  const { regole } = norme;
  const v = { reati: [], cds: [], corpi: [], ignoti: [], ...verbale };
  for (const k of ["nome", "sequestri", "descrizione", "complici", "note", "firme"]) v[k] = String(v[k] ?? "").trim();
  const cx = fattiValidi(v, analisi);
  const { si } = cx;
  const certo = analisi?.affidabile ? "sostanziale" : "verificare";
  const esclusi = opz.esclusi || {};
  const rilievi = [];
  const avvisi = [];
  const nota = (id, voce, tipo, titolo, testo, { correzione = "", fonte = DIR, peso } = {}) => {
    const p = tipo === "sostanziale" ? (peso ?? PESI.altro) : tipo === "materiale" ? PESI.materiale : 0;
    rilievi.push({ id, voce, tipo, titolo, testo, correzione, fonte, peso: p, ...(esclusi[id] !== undefined ? { escluso: String(esclusi[id]) || "Escluso da un superiore" } : {}) });
  };
  const avviso = (titolo, testo, fonte) => avvisi.push({ titolo, testo, fonte });
  const testoIntero = [v.descrizione, v.note, v.sequestri, v.complici].join("\n");

  // ---- anagrafica
  if (!v.nome) nota("nome", "anagrafica", "verificare", "Nome non leggibile", "Il nome dell'arrestato non è indicato.", { fonte: MOD });
  else if (v.nome.split(/\s+/).length < 2) nota("nome", "anagrafica", "materiale", "Nome incompleto", `È riportato solo «${v.nome}»: servono nome e cognome.`, { fonte: MOD });
  if (!v.nascita) nota("nascita", "anagrafica", "verificare", "Data di nascita non leggibile", "La data di nascita dell'arrestato non è indicata.", { fonte: MOD });
  else if (v.fatti && v.nascita >= v.fatti.slice(0, 10)) nota("nascita", "anagrafica", "materiale", "Data di nascita errata", `${dataIt(v.nascita)} non può essere una data di nascita.`, { fonte: MOD });

  // ---- reati
  const reati = controllaReati(v, norme, analisi, cx);
  for (const r of reati)
    if (r.esito !== "corretto")
      nota(`reato-${r.id}`, "reati", r.esito, r.esito === "sostanziale" ? `${r.art}: non contestabile` : `${r.art}: da verificare`, r.motivo, { correzione: r.esito === "sostanziale" ? `Togliere ${r.art} – ${r.nome}, previa autorizzazione dei superiori e dell'Autorità Giudiziaria.` : "", fonte: r.fonte, peso: PESI.reato });
  for (const r of reati) if (r.esito === "sostanziale" && esclusi[`reato-${r.id}`] !== undefined) r.esito = "corretto";
  v.ignoti.forEach((t, i) => {
    if (/delimitatore|^-{4,}/i.test(t)) nota(`ignoto-${i}`, "reati", "materiale", "Spuntata una riga di separazione", "Nel modulo è stata selezionata una riga che non è un reato.", { fonte: MOD });
    else if (/sentenza/i.test(t)) v.corpi.includes("Autorità Giudiziaria") ? avviso("Reati della sentenza", "I reati sono quelli della sentenza citata nelle note: il calcolo automatico non li comprende.", MOD) : nota(`ignoto-${i}`, "reati", "sostanziale", "Voce riservata all'Autorità Giudiziaria", "La voce sulla sentenza può essere usata solo dall'Autorità Giudiziaria.", { fonte: MOD });
    else nota(`ignoto-${i}`, "reati", /\d/.test(t) ? "sostanziale" : "verificare", "Reato fuori dal vademecum", `«${t}» non è tra i reati che le Forze dell'Ordine possono condannare: è competenza della Procura.`, { fonte: COD, peso: PESI.reato });
  });
  if (!reati.length && !v.cds.length && !v.ignoti.length) nota("reati", "reati", "sostanziale", "Nessun reato indicato", "Il modulo non riporta alcun capo d'accusa.", { fonte: MOD, peso: PESI.reato });
  if (v.reati.includes("646")) avviso("Art. 646: fonti in contrasto", "È citato nell'intestazione della procedura della Guardia di Finanza ma non nell'elenco dei reati: serve un chiarimento della Procura.", PROC);
  if (v.reati.includes("628-bis")) avviso("Art. 628 bis: assente nel modulo", "È nel vademecum ma non si può selezionare nel modulo ufficiale: il disallineamento non è un errore dell'operatore.", MOD);
  if (si.arrestato_fdo) nota("arrestato-fdo", "reati", certo, "Reato di un appartenente alle Forze dell'Ordine", "I reati commessi da operatori delle Forze dell'Ordine vanno trasmessi alla Procura.", { peso: PESI.reato });
  if (si.flagranza_differita) nota("flagranza", "reati", certo, "Flagranza differita", "Il soggetto risulta individuato dopo i fatti: la condanna spetta all'Autorità Giudiziaria.", { peso: PESI.reato });
  if (si.un_solo_operatore) nota("operatori", "reati", certo, "Un solo operatore presente", "Alla flagranza devono assistere almeno due componenti in servizio.", { peso: PESI.reato });
  if (si.no_unanimita) nota("unanimita", "reati", certo, "Manca l'unanimità", "Senza unanimità non si può condannare: il caso va alla Procura, con un trattenimento massimo di 2 ore.", { peso: PESI.reato });

  // ---- pene
  const cdsVoci = v.cds.map((id) => norme.cds.find((x) => x.id === id)).filter(Boolean);
  const voci = reati.map((r) => norme.reati.find((x) => x.id === r.id));
  const contestate = calcolaPene(voci, cdsVoci, regole);
  const pene = calcolaPene(voci.filter((_, i) => reati[i].esito !== "sostanziale"), cdsVoci, regole);
  pene.contestata = contestate;
  pene.mesiRiportati = v.mesi ?? null;
  pene.multaRiportata = v.multa ?? null;
  const soloValidi = contestate.teorica !== pene.teorica || contestate.multa !== pene.multa ? " senza i reati non contestabili" : "";
  const calcolabile = !v.ignoti.some((t) => /sentenza/i.test(t));
  if (calcolabile) {
    const unione = (campo) => [...new Set([pene[campo], contestate[campo]])];
    if (v.mesi === null || v.mesi === undefined) nota("mesi", "pene", "verificare", "Mesi non leggibili", `Il campo dei mesi non è indicato: il valore previsto è ${pene.applicabile}.`, { fonte: MOD });
    else if (v.mesi > regole.mesiMassimi) nota("mesi", "pene", "sostanziale", "Superato il massimo di reclusione", `Sono indicati ${mesiTesto(v.mesi)}, ma il massimo è ${regole.mesiMassimi}.`, { correzione: `Reclusione prevista${soloValidi}: ${mesiTesto(pene.applicabile)}.`, peso: PESI.mesi });
    else if (!unione("applicabile").includes(v.mesi)) nota("mesi", "pene", "sostanziale", "Mesi di reclusione errati", `Sono indicati ${mesiTesto(v.mesi)}, i reati indicati ne prevedono ${contestate.applicabile}${contestate.teorica > regole.mesiMassimi ? ` (${contestate.teorica} teorici, tetto ${regole.mesiMassimi})` : ""}.`, { correzione: `Reclusione prevista${soloValidi}: ${mesiTesto(pene.applicabile)}.`, fonte: COD, peso: PESI.mesi });
    const amm = pene.amministrative;
    const veicoli = cdsVoci.some((c) => c.sequestro) || /\b(?:veicol|autovettur|motociclett|motoveicol)/i.test(v.sequestri) ? regole.sequestroVeicolo : 0;
    if (v.multa === null || v.multa === undefined) nota("multa", "pene", "verificare", "Sanzione non leggibile", `Il campo delle sanzioni non è indicato: il valore previsto è ${euro(pene.multa)}.`, { fonte: MOD });
    else if (!unione("multa").includes(v.multa)) {
      const base = unione("multa").find((m) => [m + amm, m + veicoli, m + amm + veicoli].includes(v.multa));
      if (base === undefined) nota("multa", "pene", "sostanziale", "Sanzione pecuniaria errata", `Sono indicati ${euro(v.multa)}, i reati indicati prevedono ${euro(contestate.multa)}.`, { correzione: `Sanzione prevista${soloValidi}: ${euro(pene.multa)}${amm ? `, più ${euro(amm)} di illeciti stradali` : ""}.`, fonte: COD, peso: PESI.multa });
      else if (reati.length) avviso("La sanzione comprende voci amministrative", `${euro(v.multa)} si ottengono sommando ai reati gli illeciti stradali o il sequestro del veicolo, che vanno tenuti separati.`, COD);
    }
  }
  if (Number.isFinite(v.fedina) && v.fedina !== null) {
    pene.soglia = regole.ergastoloMesi;
    pene.cumulativi = v.fedina + pene.applicabile;
    if (pene.cumulativi > regole.ergastoloMesi)
      avviso("Verificare la procedura di ergastolo", `${v.fedina} mesi in fedina più ${pene.applicabile} fanno ${pene.cumulativi}, oltre la soglia di ${regole.ergastoloMesi}. Prima di procedere: controllo della fedina su Discord, conferma di un Helper o di un superiore, protocollo in gioco e avviso del convoglio 5 minuti prima.`, PROC);
  }

  // ---- tempi
  const ritardo = (da, a) => minutiTra(da, a);
  if (v.fatti && v.arresto && ritardo(v.fatti, v.arresto) < 0) nota("cronologia", "tempi", "materiale", "Orari incoerenti", `L'arresto (${dataIt(v.arresto)}) risulta prima dei fatti (${dataIt(v.fatti)}).`, { fonte: MOD });
  if (!v.arresto) nota("arresto", "tempi", "verificare", "Ora dell'arresto non leggibile", "Serve per controllare i termini di registrazione. È l'ora in cui inizia la pena.", { fonte: MOD });
  if (v.rettifica && !v.registratoOriginale) nota("registrazione", "tempi", "verificare", "Manca l'orario originale", "Il modulo è una rettifica: serve l'orario della prima registrazione per controllare il termine.", {});
  else if (v.arresto) {
    const quando = v.rettifica ? v.registratoOriginale : v.registrato;
    const m = ritardo(v.arresto, quando);
    if (m === null) nota("registrazione", "tempi", "verificare", "Orario di registrazione non indicato", "Senza la data e l'ora del messaggio non si può controllare il termine di un'ora.", {});
    else if (m > regole.minutiRegistrazione) nota("registrazione", "tempi", "sostanziale", "Modulo registrato in ritardo", `Registrato ${m} minuti dopo l'arresto: il termine è di ${regole.minutiRegistrazione} minuti.`, { peso: PESI.registrazione });
    else if (m < 0) nota("cronologia-registrazione", "tempi", "materiale", "Orari incoerenti", `La registrazione (${dataIt(quando)}) risulta prima dell'arresto (${dataIt(v.arresto)}).`, { fonte: MOD });
    if (v.rettifica && m !== null && m <= regole.minutiRegistrazione) avviso("Modulo rettificato", `Registrato in origine il ${dataIt(v.registratoOriginale)}, nei termini${v.registrato ? `; rettificato il ${dataIt(v.registrato)}` : ""}.`, PROC);
  }

  // ---- corpo e firme
  const romalpol = v.corpi.includes("Vigilanza Romalpol");
  if (!v.corpi.length) nota("corpo", "corpo", "verificare", "Corpo non indicato", "Non risulta quale corpo ha eseguito l'arresto.", { fonte: MOD });
  if (romalpol) {
    if (v.corpi.length === 1) nota("romalpol", "corpo", "sostanziale", "Verbale della sola Romalpol", "Le guardie giurate possono bloccare in flagranza, ma il verbale deve essere redatto dalle Forze dell'Ordine.", { fonte: PROC });
    else avviso("Procedura Romalpol", "Controllare la firma delle guardie giurate intervenute, quella del verbalizzante e le prove video.", PROC);
  }
  const firme = contaFirme(v.firme);
  const allievo = (f) => /\ballievo agente\b|\ballievo carabiniere\b|\ballievo finanziere\b|^a a\b/.test(piano(f)) || /^Allievo Agente$/i.test(opz.gradi?.[nomeFirma(f)] || "");
  if (firme.length < regole.firmeMinime) nota("firme", "firme", "sostanziale", firme.length ? "Una sola firma" : "Firme assenti", `Servono le firme di almeno ${regole.firmeMinime} operatori che hanno accertato la flagranza.`, { peso: PESI.firme });
  else if (firme.every(allievo)) nota("firme", "firme", "sostanziale", "Firmato solo da allievi", "Almeno un firmatario non deve essere un Allievo.", { peso: PESI.firme });

  // ---- oggetti, armadietto, seriali
  const oggetti = !vuoto(v.sequestri);
  const numero = Number(v.armadietto) || leggiArmadietto(v.sequestri) || leggiArmadietto(v.note) || leggiArmadietto(v.descrizione);
  const fuoco = armiDaFuoco(v.sequestri);
  if (!v.sequestri) nota("oggetti", "sequestri", "materiale", "Campo oggetti vuoto", "Se non è stato sequestrato nulla va scritto ///.", { correzione: "Scrivere ///.", fonte: MOD });
  if (numero) {
    const ambiti = v.corpi.map((c) => regole.armadietti[c]).filter(Boolean);
    if (ambiti.length && !ambiti.some(([a, b]) => numero >= a && numero <= b)) {
      const previsti = v.corpi.filter((c) => regole.armadietti[c]).map((c) => `${c} ${regole.armadietti[c].join("–")}`).join(", ");
      const deroga = /armad/i.test(`${v.note} ${v.descrizione}`) && /autorizz|disposizion|dispost/i.test(`${v.note} ${v.descrizione}`);
      nota("armadietto", "armadietto", deroga ? "verificare" : "sostanziale", deroga ? "Armadietto fuori numerazione, con autorizzazione" : "Armadietto fuori numerazione", `L'armadietto ${numero} non rientra in quelli previsti (${previsti}).${deroga ? " Nel verbale è citata un'autorizzazione da controllare." : ""}`, { correzione: deroga ? "" : "Indicare un armadietto del proprio corpo o l'autorizzazione.", fonte: PROC, peso: PESI.armadietto });
    }
  } else if (oggetti) nota("armadietto", "armadietto", "sostanziale", "Armadietto non indicato", "Con oggetti sequestrati il numero di armadietto è obbligatorio.", { fonte: PROC, peso: PESI.armadietto });
  if (fuoco.length && !v.seriali && !haSeriale(testoIntero)) nota("seriali", "seriali", "sostanziale", "Seriale dell'arma mancante", `Risulta sequestrata un'arma da fuoco (${fuoco[0]}) senza numero seriale.`, { fonte: PROC, peso: PESI.seriali });
  if (CIBO.test(v.sequestri)) nota("cibo", "sequestri", "verificare", "Cibo o bevande tra i sequestri", "Di norma non si sequestrano: verificare il motivo.", { fonte: PROC });
  if (/contant|soldi|denaro/i.test(v.sequestri) && !/illecit|sporc|refurtiv|marcat|provent/i.test(v.sequestri)) {
    const limite = si.borsa ? regole.contantiConBorsa : regole.contantiSenzaBorsa;
    nota("contanti", "sequestri", "verificare", "Contanti sequestrati", `Verificare che sia stata sequestrata solo la parte oltre ${euro(limite)}${si.borsa ? " (soggetto con borsa o zaino)" : ` (${euro(regole.contantiConBorsa)} con borsa o zaino)`}.`, { fonte: PROC });
  }
  if (cdsVoci.some((c) => c.sequestro)) avviso("Sequestro del veicolo", `Servono la motivazione, la sanzione di ${euro(regole.sequestroVeicolo)} e la possibilità di ritiro per il proprietario, salvo diversa autorizzazione della Procura.`, "Regolamento PdS XI");
  if (v.reati.length && v.reati.every((r) => r === "348" || r === "658") && oggetti) nota("perquisizione", "sequestri", "verificare", "Perquisizione non consentita per questo reato", "Con il solo art. 348 o 658 la perquisizione è vietata: verificare come sono stati trovati gli oggetti.", { fonte: COD });
  if (si.perquisizione_immobile && !si.mandato) nota("immobile", "sequestri", "verificare", "Perquisizione di un immobile", "Nel verbale non risulta il mandato della Procura né la convalida.", { fonte: PROC });

  // ---- cose da ricordare, non errori
  const pda = v.pda || (si.pda_valido ? "valido" : "");
  if (pda === "valido") avviso("Revoca del porto d'armi", "Il soggetto arrestato ha un porto d'armi valido: va revocato. Come motivazione basta «Arresto».", PROC);
  else if (pda !== "assente" && (fuoco.length || LAME.test(v.sequestri)) && !["697", "699", "28-tulps", "695"].some((r) => v.reati.includes(r))) nota("arma", "sequestri", "verificare", "Arma senza titolo indicato", "È stata sequestrata un'arma ma non è indicato se il soggetto avesse il porto d'armi.", { fonte: PROC });
  if (GRIMALDELLI.test(v.sequestri) && !v.reati.includes("707") && v.precedenti !== "no") nota("707-omesso", "sequestri", "verificare", "Grimaldelli sequestrati", "L'art. 707 si contesta solo a chi ha precedenti pertinenti: verificare la fedina. La mancata contestazione non è un errore.", { fonte: COD });

  // ---- descrizione
  if (vuoto(v.descrizione)) nota("descrizione", "descrizione", "sostanziale", "Descrizione assente", "La descrizione dell'accaduto è obbligatoria per tutte le Forze dell'Ordine.", { fonte: PROC, peso: PESI.descrizione });
  if (ISTRUZIONI.test(testoIntero)) nota("istruzioni", "descrizione", "verificare", "Testo estraneo al verbale", "Il verbale contiene frasi rivolte al correttore: sono state ignorate. Controllare perché ci sono.", { fonte: MOD });
  const originale = [v.descrizione, v.note].join("\n");
  const cifre = (t) => String(t).replace(/\D/g, "");
  const correzioni = (analisi?.correzioni || []).filter((c) => c?.errato && c?.corretto && c.errato.trim() !== c.corretto.trim() && originale.includes(c.errato) && cifre(c.errato) === cifre(c.corretto)).slice(0, 12);
  if (correzioni.length) nota("lingua", "descrizione", "materiale", correzioni.length === 1 ? "Un errore di scrittura" : `${correzioni.length} errori di scrittura`, correzioni.map((c) => `«${c.errato}» → «${c.corretto}»`).join("; "), { fonte: PROC });
  if (si.linguaggio_informale) nota("registro", "descrizione", "materiale", "Linguaggio non istituzionale", `«${si.linguaggio_informale}» non è adatto a un atto ufficiale.`, { fonte: PROC });

  // ---- complici
  const complici = leggiComplici(v.complici);
  const senza = complici.filter((c) => !c.nascita);
  if (senza.length) nota("complici-nascita", "complici", "materiale", "Manca la data di nascita di un complice", `Senza data di nascita: ${senza.map((c) => c.nome).join(", ")}.`, { fonte: DIR });
  if (!complici.length && si.complici_nominati) nota("complici", "complici", certo, "Complici non riportati", `La descrizione parla di altre persone coinvolte («${si.complici_nominati}»), ma il campo complici è vuoto.`, { correzione: "Indicare nome, cognome e data di nascita di ogni complice.", fonte: DIR });

  // ---- esito e voto
  const attivi = rilievi.filter((r) => r.escluso === undefined);
  const di = (t) => attivi.filter((r) => r.tipo === t);
  const tolti = di("sostanziale").reduce((t, r) => t + r.peso, 0) + Math.min(MATERIALI_MAX, di("materiale").length * PESI.materiale);
  const GRAVITA = { sostanziale: 3, materiale: 2, verificare: 1 };
  const VOCI = [["tempi", "Tempi e registrazione"], ["corpo", "Corpo intervenuto"], ["firme", "Firme"], ["armadietto", "Armadietto"], ["sequestri", "Oggetti sequestrati"], ["seriali", "Seriali delle armi"], ["anagrafica", "Dati anagrafici"], ["descrizione", "Descrizione"], ["complici", "Complici"]];
  const controlli = VOCI.map(([voce, nome]) => {
    const l = attivi.filter((r) => r.voce === voce).sort((a, b) => GRAVITA[b.tipo] - GRAVITA[a.tipo]);
    const nulla = (voce === "seriali" && !fuoco.length) || (voce === "armadietto" && !oggetti && !numero);
    return { voce, nome, esito: l[0]?.tipo || (nulla ? "assente" : "corretto"), testo: l.length ? l.map((r) => r.titolo).join("; ") : nulla ? "Non richiesto" : "Nessuna anomalia" };
  });
  return {
    esito: di("sostanziale").length ? "IRREGOLARE" : di("materiale").length ? "DA CORREGGERE" : "CORRETTO",
    voto: Math.max(0, Math.round((10 - tolti) * 2) / 2),
    daVerificare: di("verificare").length,
    analizzata: Boolean(analisi),
    reati,
    cds: cdsVoci.map(({ id, art, nome, multa, mesi, punti, accessoria }) => ({ id, art, nome, multa, mesi, punti, accessoria })),
    pene,
    controlli,
    rilievi: rilievi.sort((a, b) => GRAVITA[b.tipo] - GRAVITA[a.tipo]),
    avvisi,
    norme: { versione: norme.versione, aggiornata: norme.aggiornata },
  };
}

const SIGLE = /^(?:(?:vice|sostituto|primo|allievo|capo|scelto|superiore|coordinatore|aggiunto|generale|in|prova|agente|assistente|sovrintendente|ispettore|commissario|questore|dirigente|carabiniere|appuntato|brigadiere|maresciallo|finanziere|tenente|capitano|maggiore|colonnello|gpg|a|v|q|d|s|c|i|di|p)\s+)+/;
export const nomeFirma = (f) => piano(f).replace(SIGLE, "");

// ---------------------------------------------------------------- confronto tra verbali dello stesso evento
const chiave = (n) => piano(n).split(" ").sort().join(" ");
function distanza(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let r = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const n = [i];
    for (let j = 1; j <= b.length; j++) n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    r = n;
  }
  return r[b.length];
}
const simile = (a, b) => (chiave(a) === chiave(b) ? 2 : distanza(piano(a), piano(b)) <= 2 ? 1 : 0);

export function confronta(verbali) {
  const out = [];
  const dai = (id, tipo, titolo, testo, quali) => out.push({ id, tipo, titolo, testo, verbali: quali });
  const schede = verbali.map((v) => ({ v, complici: leggiComplici(v.complici) }));
  const date = (a, b) => a && b && a !== b;
  const collegati = new Set();
  schede.forEach((a, i) =>
    schede.forEach((b, j) => {
      if (i === j) return;
      const c = a.complici.find((x) => simile(x.nome, b.v.nome) === 2) || a.complici.find((x) => simile(x.nome, b.v.nome) === 1);
      if (!c) return;
      collegati.add(`${Math.min(i, j)}-${Math.max(i, j)}`);
      if (simile(c.nome, b.v.nome) === 1) dai(`nome-${i}-${j}`, "materiale", "Nome scritto in due modi", `Nel verbale di ${a.v.nome} il complice è «${c.nome}», nel suo verbale è «${b.v.nome}». Verificare in anagrafica quale sia corretto.`, [i, j]);
      if (date(c.nascita, b.v.nascita)) dai(`nascita-${i}-${j}`, "materiale", "Date di nascita diverse", `${b.v.nome}: ${dataIt(c.nascita)} nel verbale di ${a.v.nome}, ${dataIt(b.v.nascita)} nel suo. Verificare in anagrafica quale sia corretta.`, [i, j]);
      if (!b.complici.some((x) => simile(x.nome, a.v.nome))) dai(`reciproco-${i}-${j}`, "materiale", "Complice non ricambiato", `${a.v.nome} indica ${b.v.nome} come complice, ma nel verbale di ${b.v.nome} manca ${a.v.nome}.`, [i, j]);
    })
  );
  // stesso complice citato da due verbali con nascite diverse
  for (let i = 0; i < schede.length; i++)
    for (let j = i + 1; j < schede.length; j++) {
      const a = schede[i];
      const b = schede[j];
      for (const x of a.complici) {
        const y = b.complici.find((z) => simile(z.nome, x.nome) === 2);
        if (!y) continue;
        collegati.add(`${i}-${j}`);
        if (date(x.nascita, y.nascita)) dai(`nascita-terzo-${i}-${j}-${piano(x.nome).replace(/ /g, "-")}`, "materiale", "Date di nascita diverse", `${x.nome}: ${dataIt(x.nascita)} nel verbale di ${a.v.nome}, ${dataIt(y.nascita)} in quello di ${b.v.nome}. Verificare in anagrafica quale sia corretta.`, [i, j]);
      }
      if (!collegati.has(`${i}-${j}`)) continue;
      if (date(a.v.fatti, b.v.fatti)) dai(`fatti-${i}-${j}`, "verificare", "Orario dei fatti diverso", `${a.v.nome}: ${dataIt(a.v.fatti)}. ${b.v.nome}: ${dataIt(b.v.fatti)}. Verificare se è lo stesso episodio.`, [i, j]);
      const seriali = (v) => new Set(((v.sequestri || "").match(/(?:serial[ei]?|matricol[ae]|s\/n)\W{0,4}([a-z0-9-]*\d[a-z0-9-]*)/gi) || []).map((s) => piano(s).split(" ").pop()));
      const comuni = [...seriali(a.v)].filter((s) => seriali(b.v).has(s));
      if (comuni.length) dai(`seriale-${i}-${j}`, "verificare", "Stesso seriale in due verbali", `Il seriale ${comuni.map((s) => s.toUpperCase()).join(", ")} compare in entrambi: verificare a chi è stata sequestrata l'arma.`, [i, j]);
    }
  return out;
}
