# Sito di TurboFold

Sorgenti di [turbofold.com](https://turbofold.com), il sito del file manager TurboFold per Mac.

- `sorgenti/home.dc.html`: la pagina, così come esce da Design. In cima allo script ci sono gli indirizzi e l'interruttore `MOSTRA_SOSTEGNO`.
- `sorgenti/turboshot.dc.html`: la pagina di TurboShot, in italiano e in inglese.
- `sorgenti/funzioni.dc.html`: le pagine delle funzioni, con i loro testi in italiano e in inglese (`PAGINE`). Il menu (`MENU`) deve essere uguale in `home`, `turboshot` e `funzioni`: se non lo è, la costruzione si ferma e lo dice.
- `sorgenti/lingue/`: i testi in 40 lingue, con le righe nello stesso ordine. Italiano e inglese sono sempre completi; nelle altre lingue le righe in fondo possono mancare e al loro posto compare l'inglese.
- `sorgenti/documenti/`: privacy, condizioni d'uso e note legali, in italiano e in inglese. Nome, email e data stanno in `titolare.json`.
- `sorgenti/costruisci.mjs`: genera le pagine statiche nella cartella `pubblica/`.

A ogni modifica su `main` il sito viene ricostruito e pubblicato da GitHub Actions.

Prova sul proprio computer: `npm ci`, poi `npm run build`.

I caratteri Manrope e JetBrains Mono sono distribuiti con SIL Open Font License 1.1.

© 2026 Nicola Di Nozzi. Tutti i diritti riservati: il codice è consultabile, ma non è concesso in uso.
