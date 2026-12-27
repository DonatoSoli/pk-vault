# Vault

App personale per tenere d'occhio le collezioni di fumetti: Dylan Dog, PK, X-Mickey, Wizards of Mickey e La Spada di Ghiaccio.
Si apre su https://donatosoli.github.io/pk-vault/

## File

| File | Cosa contiene |
|---|---|
| `index.html` | struttura, stili e colori di ogni saga |
| `app.js` | tutta l'app |
| `sw.js` | copia salvata sul telefono: app, cataloghi e ultime 400 copertine |
| `dati/<saga>.json` | un catalogo per saga, da modificare a mano |
| `dati/pk-uscite.json`, `pk-auto.json`, `dylan-uscite.json`, `dylan-avvisi.json` | scritti da GitHub: non modificarli |
| `strumenti/pk.py`, `strumenti/dylan.py` | cercano le nuove uscite |
| `.github/workflows/novita.yml` | li avvia: Dylan Dog ogni 4 ore, PK lunedì e giovedì |

## Aggiungere una saga

1. Crea `dati/<nome>.json` con questo formato:
   ```json
   {"serie": ["Prima serie", "Volumi"],
    "items": [
     {"id": "XX-1", "series": "Prima serie", "number": "1", "title": "Titolo", "year": 2001, "kind": "regular", "image": "https://…", "source": "https://…"},
     {"id": "XV-1", "series": "Volumi", "number": "1", "title": "Raccolta", "year": 2010, "kind": "regular", "rist": true, "cb": "CODICE"}],
    "storie": {"XX-1": [["Titolo della storia", "Autori", 30]]},
    "contiene": {"XV-1": ["XX-1#0"]}}
   ```
   - Gli `id` devono essere unici fra tutte le saghe e non vanno più cambiati: la collezione salvata sul telefono si basa su quelli.
   - `rist` indica una ristampa. `contiene` dice quali storie ristampa: `XX-1#0` è la prima storia dell'albo `XX-1`.
   - `cb` è il codice ComicsBox e sostituisce `image` e `source`.
2. In `app.js` aggiungi una voce a `SAGHE`.
3. In `index.html` aggiungi i colori in un blocco `[data-saga=…]`.
4. In `sw.js` aggiungi il file a `BASE` e aumenta il numero in `APP`.

## Provarla sul computer

```
python -m http.server 8000
```
Poi apri http://localhost:8000. Aprendo `index.html` con un doppio clic i cataloghi non si caricano.

## Dati

La collezione resta solo sul telefono. Per spostarla: Altro, «Invia il backup fuori dal telefono», poi «Ripristina un backup» sull'altro dispositivo.

Cataloghi da ComicsBox, PK Hack, Sergio Bonelli Editore e Wikipedia (CC BY-SA 4.0). Caratteri Barlow (SIL Open Font License).
