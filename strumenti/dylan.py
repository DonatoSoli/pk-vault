#!/usr/bin/env python3
"""Vault - legge le uscite di Dylan Dog dal sito ufficiale Sergio Bonelli Editore e aggiorna dati/dylan-uscite.json.
Gira su GitHub Actions piu' volte al giorno. Solo libreria standard.
Se il sito non risponde esce con errore (l'Action diventa rossa) e NON tocca il file esistente."""
import datetime, html, json, os, pathlib, re, sys, time, unicodedata, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

DATI = pathlib.Path(__file__).resolve().parent.parent / "dati"
OUT = DATI / "dylan-uscite.json"
AVVISI = DATI / "dylan-avvisi.json"      # cosa e' gia' stato segnalato, per non ripetere gli avvisi
PRIMA = 3                           # giorni di anticipo del promemoria
B = "https://www.sergiobonelli.it"
UA = {"User-Agent": "Mozilla/5.0 (Vault; collezione privata)", "Accept": "*/*"}
TODAY = datetime.date.today().isoformat()

# collana Bonelli -> (serie nell'app, prefisso id, etichetta, tipo)
COLLANE = {
    "dylan-dog": ("Serie regolare", "DD", "Dylan Dog", "regular"),
    "speciale-dylan-dog": ("Speciale", "SP", "Speciale", "special"),
    "dylan-dog-color-fest": ("Color Fest", "CF", "Color Fest", "special"),
    "lenciclopedia-della-paura": ("Enciclopedia della Paura", "ENC", "Enciclopedia della Paura", "special"),
    "dylan-dog-oldboy": ("OldBoy", "OB", "OldBoy", "special"),
    "dylan-dog-oldboy-seconda-serie": ("OldBoy II", "OB2", "OldBoy II", "special"),
}
FUMETTI = {"albi", "variant", "libri", "esclusive-ed-edizioni-limitate"}   # il resto e' merchandising

def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return r.read().decode("utf-8", "replace")

def text(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()

def products(pages):
    def page(p):
        q = urllib.parse.urlencode({"search": "dylan dog", "per_page": 50, "page": p, "orderby": "date", **FIELDS})
        return json.loads(get(f"{B}/wp-json/wp/v2/product?{q}"))
    with ThreadPoolExecutor(3) as ex: return [x for l in ex.map(page, range(1, pages + 1)) for x in l]

FIELDS = {"_fields": "id,date,link,title,class_list,_links,_embedded", "_embed": "wp:featuredmedia"}

def from_series(have):
    """La ricerca del sito salta gli albi il cui testo non dice "Dylan Dog": si recuperano dalle pagine di collana."""
    def links(slug):
        try: h = get(f"{B}/collana/{slug}/")
        except Exception as e: print("  collana non letta:", slug, e); return []
        i = h.find("products-grid-container")
        return re.findall(r'href="https://www\.sergiobonelli\.it/prodotto/([^"/]+)/" class="product-image-link"', h[i:]) if i > 0 else []
    with ThreadPoolExecutor(3) as ex: slugs = {s for l in ex.map(links, COLLANE) for s in l}
    if not slugs: print("  ATTENZIONE: nessun albo dalle pagine di collana, il sito potrebbe essere cambiato")
    miss = sorted(slugs - have)
    out = []
    for k in range(0, len(miss), 50):
        q = urllib.parse.urlencode({"slug": ",".join(miss[k:k+50]), "per_page": 50, **FIELDS})
        out += json.loads(get(f"{B}/wp-json/wp/v2/product?{q}"))
    return out

def norm(t):
    t = unicodedata.normalize("NFD", t.lower())
    return re.sub(r"[^a-z0-9]+", " ", "".join(c for c in t if not unicodedata.combining(c))).strip()

CAT = {}
try:
    for c in json.loads((DATI / "dylan.json").read_text("utf-8"))["items"]: CAT.setdefault((c["series"], norm(c["title"])), c["number"])
except FileNotFoundError: pass

def base(p):
    cl = p.get("class_list") or []
    cl = list(cl.values()) if isinstance(cl, dict) else cl
    has = lambda pre: [c[len(pre):] for c in cl if c.startswith(pre)]
    if "dylan-dog" not in has("pa_personaggio-"): return None
    cats = set(has("product_cat-"))
    if not cats & FUMETTI: return None
    d = re.match(r"(\d{1,2})-(\d{1,2})-(\d{4})$", (has("pa_data-di-uscita-") or [""])[0])
    date = f"{d[3]}-{int(d[2]):02d}-{int(d[1]):02d}" if d else ""
    media = ((p.get("_embedded") or {}).get("wp:featuredmedia") or [{}])[0]
    return dict(pid=p["id"], title=text(p["title"]["rendered"]), source=p["link"], image=media.get("source_url") or "",
                date=date, collana=(has("pa_collana-") or [""])[0], cats=sorted(cats),
                who={k: has(f"pa_{v}-autori-") for k, v in {"story": "soggetto", "script": "sceneggiatura", "art": "disegni", "coverBy": "copertina"}.items()})

def details(it):
    """Dati presenti solo nella pagina del prodotto: numero, prezzo, pagine, autori, codice a barre."""
    h = re.sub(r"<(script|style)\b.*?</\1>", "", get(it["source"]), flags=re.S | re.I)
    h = h[max(0, h.find("character-info-section")):]
    end = h.find("product-card"); h = h[:end] if end > 0 else h      # fuori i prodotti correlati
    m = re.search(r'class="numero-text"[^>]*>\s*n\.\s*([^<]+)<', h)
    if m: it["num"] = m.group(1).strip()
    m = re.search(r'woocommerce-Price-amount amount"><bdi>([\d.,]+)', h)
    if m: it["price"] = m.group(1)
    f = {text(a).rstrip(":").lower(): text(b) for a, b in
         re.findall(r'<span class="body-small-regular">(.*?)</span>\s*<span class="body-small-medium">(.*?)</span>', h, re.S)}
    for k, names in {"pages": ["pagine"], "barcode": ["codice a barre"], "format": ["formato"]}.items():
        for n in names:
            if f.get(n): it[k] = f[n]
    names = {a: text(b) for a, b in re.findall(r'/author_bonelli/([^/"]+)/"[^>]*>(.*?)</a>', h, re.S) if text(b)}
    for k, slugs in it["who"].items():
        if slugs: it[k] = ", ".join(names.get(x) or x.replace("-", " ").title() for x in slugs)
    return it

def number(it):
    n = it.get("num", "")
    if it["collana"] == "lenciclopedia-della-paura":          # il sito la numera per anno, il catalogo da 1 (2023)
        y = re.search(r"20\d\d", it["title"] + " " + it["date"]); return str(int(y.group()) - 2022) if y else ""
    n = re.sub(r"^0+(?=\d)", "", n)
    if it["collana"] == "dylan-dog" and n.isdigit() and re.search(r"\d[-_ ]?bis\b", it["image"].replace("_", "-"), re.I): n += " bis"
    # il sito a volte scrive "n. 454" anche per il 454 bis: se titolo e numero base coincidono, vale il catalogo
    known = CAT.get((COLLANE[it["collana"]][0], norm(it["title"]))) if it["collana"] in COLLANE else None
    if known and known.split()[0] == n: n = known
    return n

def final(it):
    c = COLLANE.get(it["collana"])
    out = {k: it[k] for k in ("title", "source", "image", "date", "price", "pages", "format", "barcode", "story", "script", "art", "coverBy") if it.get(k)}
    out["year"] = int((it["date"] or TODAY)[:4])
    n = number(it)
    if c and "albi" in it["cats"] and n and "mini copertina" not in it["title"].lower():
        kind = "special" if "bis" in n else c[3]
        out.update(id=f"{c[1]}-{n.replace(' ', '-')}", series=c[0], label=c[2], number=n, kind=kind); return "items", out
    variant = "variant" in it["cats"] or "mini copertina" in it["title"].lower() or "variant" in it["title"].lower()
    out.update(id=f"BN-{it['pid']}", series="Variant" if variant else "Libri e ristampe", label="Variant" if variant else "Libro",
               number=n or (re.search(r"\b\d{1,3}\s?(?:bis)?\b", it["title"], re.I) or [""])[0].strip() or "s.n.", kind="variant" if variant else "special")
    return "extra", out

def avvisa(data, today=None):
    """Prepara gli avvisi: annuncio di un'uscita nuova e promemoria pochi giorni prima che esca."""
    today = today or datetime.date.today()
    first = not AVVISI.exists()
    st = {"annunciati": [], "promemoria": {}} if first else json.loads(AVVISI.read_text("utf-8"))
    seen, rem = set(st["annunciati"]), st["promemoria"]
    everything = data["items"] + data["extra"]
    new = [] if first else [i for i in everything if i["id"] not in seen]      # al primo giro non si segnala tutto l'archivio
    def days(i):
        try: return (datetime.date.fromisoformat(i.get("date", "")) - today).days
        except ValueError: return None
    # la data fa parte della memoria: se l'uscita viene rimandata, il promemoria riparte
    soon = sorted((i for i in everything if days(i) is not None and 0 <= days(i) <= PRIMA and rem.get(i["id"]) != i["date"]), key=lambda i: i["date"])
    def row(i):
        name = i["title"] if i["id"].startswith("BN-") else f"{i['label']} {i['number']} - {i['title']}"
        d = days(i); when = "" if d is None else datetime.date.fromisoformat(i["date"]).strftime("%d/%m/%Y")
        if d is not None and 0 <= d: when += " (oggi)" if d == 0 else " (domani)" if d == 1 else f" (tra {d} giorni)"
        return f"- **[{name}]({i['source']})**" + (f", {when}" if when else "") + (f", {i['price']} euro" if i.get("price") else "")
    st = {"annunciati": sorted(seen | {i["id"] for i in everything}),
          "promemoria": {**{k: v for k, v in rem.items() if v >= str(today - datetime.timedelta(60))}, **{i["id"]: i["date"] for i in soon}}}
    AVVISI.write_text(json.dumps(st, ensure_ascii=False, indent=1) + "\n", "utf-8")
    new = [i for i in new if i not in soon and (days(i) is None or days(i) >= -30)]     # non i vecchi titoli rimessi in elenco
    body = ("### Sta per uscire\n" + "\n".join(map(row, soon)) + "\n\n" if soon else "") + ("### Appena annunciati\n" + "\n".join(map(row, new)) + "\n" if new else "")
    if not body: return "", ""
    lead = (soon or new)[0]
    name = lead["title"] if lead["id"].startswith("BN-") else f"{lead['label']} {lead['number']}: {lead['title']}"
    more = len(soon) + len(new) - 1
    title = ("Sta per uscire: " if soon else "Annunciato: ") + name + (f" e altri {more}" if more > 1 else " e un altro" if more else "")
    print("Avviso:", title)
    if os.environ.get("NOTIFICA"):
        pathlib.Path(os.environ["NOTIFICA"]).write_text(title + "\n" + body, "utf-8")
    return title, body

def main():
    full = "--tutto" in sys.argv
    old = json.loads(OUT.read_text("utf-8")) if OUT.exists() else {}
    known = {i["source"]: (k, i) for k in ("items", "extra") for i in old.get(k, [])}
    skipped = []
    found = products(3 if full or not old else 1)
    found += from_series({p["link"].rstrip("/").split("/")[-1] for p in found})
    raw = [b for b in map(base, found) if b]
    if len(raw) < 5: sys.exit(f"Solo {len(raw)} prodotti: il sito Bonelli potrebbe essere cambiato. File non modificato.")
    # Le pagine si rileggono solo se nuove o non ancora uscite (prezzo, data e copertina possono cambiare)
    todo = [r for r in raw if r["source"] not in known or known[r["source"]][1].get("date", "9") >= TODAY]
    end = time.time() + 40      # tetto di tempo: gli albi non letti restano per il giro successivo
    def safe(it):
        if not (it["collana"] in COLLANE and "albi" in it["cats"]): return it      # per variant e libri basta l'elenco
        if time.time() > end: skipped.append(it["title"]); return None
        try: return details(it)
        except Exception as e: print("  pagina non letta:", it["source"], e); return None
    with ThreadPoolExecutor(3) as ex: fresh = [final(x) for x in ex.map(safe, todo) if x]
    res = {k: {i["id"]: i for i in old.get(k, [])} for k in ("items", "extra")}
    for k, i in fresh:
        # se la classificazione e' cambiata (es. il numero e' arrivato dopo) si toglie la vecchia voce
        for kk in res: res[kk] = {a: b for a, b in res[kk].items() if b["source"] != i["source"]}
        res[k][i["id"]] = i
    q = urllib.parse.urlencode({"search": "dylan dog", "per_page": 30, "_fields": "date,link,title"})
    posts = [dict(title=text(p["title"]["rendered"]), link=p["link"], date=p["date"], src="Sergio Bonelli Editore") for p in json.loads(get(f"{B}/wp-json/wp/v2/posts?{q}"))]
    news = [n for n in posts if re.search(r"dylan|groucho|sclavi|incub|xabaras", n["title"], re.I)][:20]
    if skipped: print(f"{len(skipped)} albi rimandati al prossimo giro")
    srt = lambda d: sorted(d.values(), key=lambda i: (i.get("date", ""), i["id"]), reverse=True)
    data = dict(items=srt(res["items"]), extra=srt(res["extra"]), news=news or old.get("news", []))
    avvisa(data)
    if data == {k: old.get(k) for k in data}: print("Nessuna novita'."); return
    data = dict(updated=datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **data)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(f"OK: {len(data['items'])} albi, {len(data['extra'])} variant/libri, {len(news)} articoli, {len(fresh)} pagine lette")

if __name__ == "__main__":
    main()
