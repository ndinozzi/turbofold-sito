# Sito di TurboFold

Sorgenti di [turbofold.com](https://turbofold.com), il sito del file manager TurboFold per Mac.

- `sorgenti/home.dc.html`: la pagina, così come esce da Design. In cima allo script ci sono gli indirizzi e l'interruttore `MOSTRA_SOSTEGNO`.
- `sorgenti/lingue/`: i testi in 40 lingue. Ogni lingua ha le stesse righe, nello stesso ordine.
- `sorgenti/costruisci.mjs`: genera le pagine statiche nella cartella `pubblica/`.

A ogni modifica su `main` il sito viene ricostruito e pubblicato da GitHub Actions.

Prova sul proprio computer: `npm ci`, poi `npm run build`.

I caratteri Manrope e JetBrains Mono sono distribuiti con SIL Open Font License 1.1.
