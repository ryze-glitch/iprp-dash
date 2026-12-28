# Da dove arrivano skill, agenti e comandi

Copiati a mano, senza hook automatici. Per aggiornare: riscaricare il repo e ricopiare.

| Repo | Commit | Cosa |
|---|---|---|
| nutlope/hallmark | 04977e1 | skill hallmark |
| pbakaus/impeccable | dfc1d23 | skill impeccable e 5 agenti |
| affaan-m/ecc | 88e768f | selezione: niente regole, hook, linguaggi non usati qui, comandi code-review, feature-dev e pr |
| dietrichgebert/ponytail | c018488 | tutte le skill |
| mattpocock/skills | 688f28b | le skill del plugin ufficiale, tranne code-review (stesso nome di quella di Claude Code) |
| juliusbrussee/caveman | 95227c7 | skill di stile e di metodo, 3 agenti cavecrew; escluse quelle di Caveman Cloud, caveman-compress, caveman-stats, caveman-explore, caveman-learn |
| lucasmarkes/hairline | 034f4bf | skill hairline-create e hairline-adopt; la libreria @lucasmarkes/hairline è in sito-principale/qualifiche |
| ibelick/skills (indicato da ibelick/ui-skills 01f346c, che è solo catalogo, sito e comando `npx ui-skills`) | 301548b | tutte tranne session-reels, che rilegge le conversazioni passate; ui-skills-root solo su richiesta, perché scarica skill di altri da internet |
| emilkowalski/skills | 3ee2f06 | solo la skill apple-design |

Nel contenitore cloud le skill che aprono il browser vogliono `CHROME_PATH=.claude/scripts/chrome.sh`.
