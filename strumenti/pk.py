#!/usr/bin/env python3
"""Vault · cerca le nuove uscite di PK e aggiorna dati/pk-uscite.json e dati/pk-auto.json.
Gira su GitHub Actions due volte a settimana. Solo libreria standard."""
import json, os, re, sys, html, time, datetime, urllib.request, urllib.parse, pathlib

DATI = pathlib.Path(__file__).resolve().parent.parent / "dati"
OUT = DATI / "pk-uscite.json"
UA = {"User-Agent": "Mozilla/5.0 (Vault; collezione privata)", "Accept": "*/*"}
TODAY = datetime.date.today().isoformat()

PK_RX = re.compile(r"\bPK\b|\bPKNA\b|\bPKEDA\b|Pikappa|PK\s?[-–]\s?\d|Paperinik New", re.I)
SKIP_RX = re.compile(r"de\s?luxe|omnibus|giant|il mito|ristampa|cofanetto pieno|statua|portachiavi|\bpin\b|carte da gioco|gadget|t-?shirt|tazza|poster", re.I)

def get(url, timeout=25):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")

def wp_posts(base, search=None, n=20):
    q = {"per_page": n, "_fields": "date,link,title"}
    if search: q["search"] = search
    for path in ("/wp-json/wp/v2/posts", "/?rest_route=/wp/v2/posts"):
        try:
            sep = "&" if "?" in path else "?"
            data = json.loads(get(base + path + sep + urllib.parse.urlencode(q)))
            return [{"title": html.unescape(p["title"]["rendered"]), "link": p["link"], "date": p["date"]} for p in data]
        except Exception as e:
            print("  ", base, path, "→", e)
    return []

def guess(name):
    n = name.lower()
    if re.search(r"pk\s?[-–]\s?\d|early days|pkeda", n): series = "PKEDA"
    elif "topolino" in n: series = "PKNE"
    elif "paperinik" in n and "new" not in n: series = "Untold Tales"
    else: series = "Nuovi PK"
    num = re.search(r"(?:pk\s?)?([-–]?\s?\d{1,4})", name, re.I)
    number = num.group(1).replace(" ", "").replace("–", "-") if num else ""
    kind = "variant" if "variant" in n or "blank" in n else "regular"
    return series, number, kind

def panini():
    items = []
    url = "https://www.panini.it/shp_ita_it/catalogsearch/result/?q=" + urllib.parse.quote("PK") + "&product_list_limit=48"
    try:
        page = get(url)
    except Exception as e:
        print("   Panini →", e); return items
    for block in re.split(r'class="[^"]*product-item-info', page)[1:]:
        a = re.search(r'class="[^"]*product-item-link[^"]*"[^>]*href="([^"]+)"[^>]*>\s*([^<]+?)\s*</a>', block) \
            or re.search(r'href="([^"]+)"[^>]*class="[^"]*product-item-link[^"]*"[^>]*>\s*([^<]+?)\s*</a>', block)
        if not a: continue
        link, name = html.unescape(a.group(1)), html.unescape(a.group(2)).strip()
        if not PK_RX.search(name) or SKIP_RX.search(name): continue
        img = re.search(r'<img[^>]+class="[^"]*product-image-photo[^"]*"[^>]+(?:data-src|src)="([^"]+)"', block) \
              or re.search(r'<img[^>]+(?:data-src|src)="([^"]+)"[^>]+class="[^"]*product-image-photo', block)
        image = re.sub(r"/cache/[^/]+/", "/", html.unescape(img.group(1))) if img else ""
        series, number, kind = guess(name)
        slug = re.sub(r"[^a-z0-9]+", "-", link.rstrip("/").split("/")[-1].lower()).strip("-")[:60]
        items.append({"id": "auto-panini-" + slug, "title": name, "number": number, "series": series, "kind": kind,
                      "image": image, "source": link, "where": "Panini",
                      "upcoming": bool(re.search(r"preordin|prenota|in uscita|disponibile dal", block, re.I))})
    return items

# ---------- Catalogo automatico (ComicsBox + articoli di PK Hack) ----------
CB = "https://www.comicsbox.it/"
AUTO = DATI / "pk-auto.json"
PK_T = re.compile(r"\bPK|\bPk\b|[Pp]ikappa|Fangus|Evronian")
# collana ComicsBox → (serie nell'app, ristampa?)
WATCH = {"PKOMNI": ("PK Omnibus", True), "TPLDELUXE": ("De Luxe", True), "TSDLE": ("Super De Luxe", True),
         "DISPBKS": ("Volumi speciali", True), "TOPOFUORI": ("Fuoriserie", False), "DSNYSPEVEN": ("PKEDA", False),
         "PKAPG": ("Nuovi PK", False)}
# albi già in catalogo con un collegamento diverso da ComicsBox
SEEN = {"DISPBKS_101", "DSNYSPEVEN_058", "DSNYSPEVEN_061", "DSNYSPEVEN_063"}
MESI = "gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre".split()

GADGET = re.compile(r"statua|portachiavi|\bpins?\b|carte|gadget|robot|pikar|spilla|allegat", re.I)

def text(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h))).strip()

LAST = ["risposta vuota"]

def page(url, tries=4):
    """Pagina di ComicsBox (latin-1/utf-8), con qualche tentativo: ogni tanto risponde vuoto."""
    for t in range(tries):
        try:
            s = get(url)
            if "ComicsBox" in s: return s
        except Exception as e:
            LAST[0] = str(e); print("  ", url, "→", e)
        if t < tries - 1: time.sleep(2 + 3 * t)
    return ""

def series_rows(code):
    rows, start = [], 0
    while start < 1000:
        s = page(f"{CB}serie.php?serie={code}&limite={start}")
        if not s: return None
        part = []
        for tr in re.findall(r"(?s)<tr.*?</tr>", s):
            m = re.search(r"/albo/([\w-]+)", tr)
            c = [text(x) for x in re.findall(r"(?s)<td.*?</td>", tr)]
            if m and len(c) >= 4: part.append((m.group(1), c[0], c[2]))
        rows += part
        start += 50
        if f"limite={start}" not in s: break
        time.sleep(.5)
    return rows or None

def cover_ok(code):
    try:
        with urllib.request.urlopen(urllib.request.Request(f"{CB}cover/{code}.jpg", headers=UA), timeout=20) as r:
            return r.headers.get("Content-Type", "").startswith("image/")
    except Exception:
        return False

def release(when, day=""):
    """Data ISO: il giorno se lo conosciamo e cade nel mese indicato, altrimenti solo il mese."""
    m = re.search(r"([a-z]+) (\d{4})", when or "")
    if not m or m.group(1) not in MESI: return day
    month = f"{m.group(2)}-{MESI.index(m.group(1)) + 1:02d}"
    return day if day.startswith(month) else month

def is_upcoming(date, added=""):
    """Un mese in corso conta solo se l'albo era annunciato da prima."""
    if len(date) > 7: return date >= TODAY
    return date > TODAY[:7] or (date == TODAY[:7] and "" < added[:7] < date)

def days(news):
    """Giorni di uscita dai titoli di PK Hack, es. «Paperinik #119 (05/11/2026)»."""
    out = {}
    for p in news:
        m = re.search(r"Paperinik\s*#\s*(\d+)\s*\((\d\d)/(\d\d)/(\d{4})\)", p["title"])
        if m and p.get("src") == "PK Hack": out[m.group(1)] = f"{m.group(4)}-{m.group(3)}-{m.group(2)}"
    return out

def whats_next():
    """L'articolo di PK Hack con gli annunci: lo mostriamo con la data dell'ultima modifica."""
    try:
        p = json.loads(get("https://pkhack.altervista.org/wp-json/wp/v2/posts?slug=pk-whats-next&_fields=link,modified"))[0]
        return {"link": p["link"], "modified": p["modified"]}
    except Exception as e:
        print("   What's Next →", e); return None

def card(code, series, rist, number=None, title=None):
    s = page(CB + "albo/" + code)
    if not s: return None, []
    pick = lambda rx: text(m.group(1)) if (m := re.search(r"(?s)" + rx, s)) else ""
    when = pick(r'id="data_issue">(.*?)</span>').lower()
    if not when: return None, []
    body = text(re.sub(r"(?s)<script.*?</script>", "", s[s.find("funzioni_albo"):]))
    title = title or pick(r'id="subtitolo_issue">(.*?)</span>').lstrip("| ")
    title = re.sub(r"^(Disney De Luxe - |PK: )", "", title) or f"{series} {number}"
    year = re.search(r"\d{4}", when)
    item = {"id": "RIST-" + code, "series": series, "number": number, "title": title.replace("'", "’"),
            "year": int(year.group()) if year else None, "kind": "regular",
            "image": f"{CB}cover/{code}.jpg" if cover_ok(code) else "", "source": CB + "albo/" + code, "label": series,
            "edition": " · ".join(x for x in (pick(r'id="editore_issue">(.*?)</span>'), when) if x), "when": when, "date": release(when), "added": TODAY}
    if rist: item["rist"] = True
    alts = [(a, html.unescape(t)) for t, a in re.findall(r'coverita_variant"><a title="([^"]*)" href="/albo/([\w-]+)"', s)]
    return dict(item, body=body), alts

def pkhack():
    """Albi ricavati dagli articoli di PK Hack: titolo, giorno, prezzo e copertina."""
    posts = json.loads(get("https://pkhack.altervista.org/wp-json/wp/v2/posts?per_page=30&_fields=date,link,title,content"))
    out = []
    for p in posts:
        name, raw = html.unescape(p["title"]["rendered"]).strip(), p["content"]["rendered"]
        body = text(raw)
        if m := re.match(r"PKEDA\s*#\s*([-–]?\d+)\s*[–-]\s*(.+)", name):
            series, label, number, title = "PKEDA", "PKEDA", m[1].replace("–", "-"), m[2]
        elif m := re.match(r"Paperinik\s*#\s*(\d+)", name):      # mensile: solo se contiene una storia «PK – Titolo (autori)»
            s = re.search(r"\bPK\s*[–-]\s*([^()]{2,60}?)\s*\([^)]*\)\s*[-–]?\s*>?\s*Inedita", body.split("Commento")[0])
            if not s: continue
            series, label, number, title = "Nuovi PK", "Paperinik", m[1], s[1]
        elif m := re.match(r"(?:PK|Pk|Pikappa)\s*#\s*(\d+)\s*[–-]\s*(.+)", name):      # la nuova serie spillata
            series, label, number, title = "Nuovi PK", "PK", m[1], m[2]
        elif m := re.search(r"Topolino\s*#?\s*(\d{4})", name):
            series, label, number = "Nuovi PK", "Topolino", m[1]
            title = re.sub(r"\s*[-–(]*\s*Topolino\s*#?\s*\d{4}\)?\s*", "", name).strip() or name
        else: continue
        y, d = int(p["date"][:4]), re.search(r"\((\d\d)/(\d\d)/(\d{4})\)", name)
        if d: date = f"{d[3]}-{d[2]}-{d[1]}"
        else:
            d = re.search(r"\b(\d{1,2})°?\s+(" + "|".join(MESI) + r")(?:\s+(\d{4}))?", body[:300].lower())
            if d:
                year, month = int(d[3] or y), MESI.index(d[2]) + 1
                if not d[3] and month < int(p["date"][5:7]) - 6: year += 1      # articolo di dicembre, albo di gennaio
                date = f"{year}-{month:02d}-{int(d[1]):02d}"
            else: date = p["date"][:7]
        cost = re.search(r"(\d+,\d\d)\s?€", body[:400])
        imgs = [i for i in re.findall(r'<img[^>]+?src="(https://[^"]+)"', raw) if not re.search(r"statua|splash|variant", i, re.I)]
        out.append({"id": f"PKH-{label}-{number}", "series": series, "number": number, "title": title.replace("'", "’").strip(), "year": int(date[:4]),
                    "kind": "regular", "image": imgs[0] if imgs else "", "source": p["link"], "label": label,
                    "edition": "Prima pubblicazione", "when": f"{MESI[int(date[5:7]) - 1]} {date[:4]}", "date": date, "added": TODAY,
                    **({"cost": cost[1] + " €"} if cost else {})})
    return out

def key(i):
    """Stesso albo anche se arriva da fonti diverse."""
    n = str(i.get("number", "")).split(" ")[0]
    if i.get("rist"): return None
    if re.fullmatch(r"3\d{3}", n): return "Topolino " + n
    if i.get("series") == "Untold Tales": return "Paperinik " + n
    return f"{i.get('label')} {n}"

def catalogo(news):
    data = json.loads(AUTO.read_text("utf-8")) if AUTO.exists() else {"items": []}
    items = data["items"]
    # nel catalogo l'etichetta c'e' solo se diversa dalla serie, e "cb" sostituisce i collegamenti a ComicsBox
    base = [{"label": i["series"], **i} for i in json.loads((DATI / "pk.json").read_text("utf-8"))["items"]]
    known = set(SEEN) | set(data.get("skip", []))
    for i in base + items:
        if i.get("cb"): known.add(i["cb"])
        known |= set(re.findall(r"/(?:albo|cover)/([\w-]+)", i.get("source", "") + " " + i.get("image", "")))
    skip, new, failed = set(data.get("skip", [])), [], []
    giorni, spostati = days(news), []

    def add(code, series, rist, number, title=None, check=False):
        it, alts = card(code, series, rist, number, title)
        if not it: return
        e = re.search(r"-\d+", it["title"]) if it["series"] == "PKEDA" else None
        if key({**it, "label": "Paperinik"} if code.startswith("PKAPG_") else {**it, "number": e.group()} if e else it) in have:
            known.add(code); skip.add(code); return      # già preso da PK Hack
        if check and not PK_T.search(it["body"]):
            if not is_upcoming(it["date"]) and it["date"] < TODAY[:7]: skip.add(code)      # già uscito e senza PK: non riguardarlo più
            return
        known.add(code)
        it.pop("body"); new.append(it)
        for n, (a, name) in enumerate(alts, 1):
            if a in known: continue
            known.add(a)
            what = name.split(" - ", 1)[-1]
            if GADGET.search(what): skip.add(a); continue
            again = re.search(r"edizione|ristampa", what, re.I)
            new.append({**it, "id": "RIST-" + a, "number": f"{number} V{n}", "title": it["title"] + " · " + what,
                        "kind": "reprint" if again else "variant", "source": CB + "albo/" + a,
                        "image": f"{CB}cover/{a}.jpg" if cover_ok(a) else ""})

    have = {key(i) for i in base + items} - {None}
    try: trovati = pkhack()
    except Exception as e:
        print(f"::warning title=PK Hack::Non leggibile: {e}"); trovati = None
    for it in trovati or []:
        old = next((i for i in items if key(i) == key(it)), None)
        if old and old.get("tmp"):             # annuncio inserito prima che si sapessero i dettagli
            old.pop("tmp"); old.update({k: v for k, v in it.items() if v and k not in ("id", "added")}); spostati.append(old)
        elif key(it) not in have:
            have.add(key(it)); new.append(it)
    # ComicsBox (De Luxe, Omnibus, variant…) può non rispondere ai server di GitHub: in quel caso si va avanti senza
    cb = bool(page(f"{CB}serie.php?serie=PKOMNI&limite=0", 2))
    if not cb: print(f"::warning title=ComicsBox::Non leggibile da qui ({LAST[0]}): De Luxe, Omnibus e variant non controllati")

    for code, (series, rist) in WATCH.items() if cb else ():
        rows = series_rows(code)
        if rows is None:
            print("   ComicsBox:", code, "non letto"); failed.append(code); continue
        for c, number, title in rows:
            if c in known: continue
            if code == "PKAPG":       # Paperinik mensile: solo dopo il n. 120 e solo se parla di PK
                if int(re.sub(r"\D", "", c) or 0) <= 171: continue
                n = re.search(r"Paperinik (\d+)", title)
                add(c, series, rist, n.group(1) if n else number, title or None, check=True)
            elif code == "PKOMNI" or PK_T.search(title):
                s = "Nuovi PK" if code == "DSNYSPEVEN" and "PKEDA" not in title else series
                add(c, s, rist, number)
    # storie su Topolino: le ricaviamo dai titoli degli articoli di PK Hack
    for p in news:
        m = re.search(r"Topolino\s*#?\s*(\d{4})", p["title"])
        if cb and p.get("src") == "PK Hack" and m and f"Topolino {m.group(1)}" not in have and f"TOPOLIB_{m.group(1)}" not in known:
            t = re.sub(r"\s*[-–(]*\s*Topolino\s*#?\s*\d{4}\)?\s*", "", p["title"]).strip()
            add(f"TOPOLIB_{m.group(1)}", "Nuovi PK", False, m.group(1), t or None)
    for i in items:                   # copertine arrivate dopo
        if not cb or "comicsbox" not in i["source"]: continue
        code = i["source"].rsplit("/", 1)[-1]
        if not i["image"] and cover_ok(code): i["image"] = f"{CB}cover/{code}.jpg"
        if is_upcoming(i.get("date", ""), i.get("added", "")):      # non ancora uscito: la data può cambiare
            it, _ = card(code, i["series"], i.get("rist"), i["number"], i["title"])
            if it and it["when"] != i["when"]:
                i["edition"] = i["edition"].replace(i["when"], it["when"])
                i.update(when=it["when"], date=it["date"], year=it["year"]); spostati.append(i)
    items += new
    for i in items:
        i.pop("upcoming", None)
        if i["source"].rsplit("/", 1)[-1].startswith("PKAPG_"):
            i["date"] = release(i["when"], giorni.get(i["number"].split(" ")[0], ""))
        if is_upcoming(i.get("date", ""), i.get("added", "")): i["upcoming"] = True
    AUTO.write_text(json.dumps({"items": items, "skip": sorted(skip)}, ensure_ascii=False, indent=1), "utf-8")
    print(f"Catalogo · {len(new)} nuovi albi · {len(items)} automatici in totale")
    if (new or spostati) and os.environ.get("NOTIFICA"):
        righe = [f"- **{i['series']} {i['number']}** · [{i['title']}]({i['source']}) · {i['edition']}" + (" · _in uscita_" if i.get("upcoming") else "") for i in new]
        righe += [f"- Aggiornato: **{i['series']} {i['number']}** · {i['title']} · {i['when']}" for i in spostati]
        pathlib.Path(os.environ["NOTIFICA"]).write_text("\n".join(righe) + "\n", "utf-8")
    return trovati is None and (not cb or len(failed) == len(WATCH))

def main():
    old = {}
    if OUT.exists():
        try: old = json.loads(OUT.read_text("utf-8"))
        except Exception: old = {}
    print("PK Hack…");   news = [dict(n, src="PK Hack") for n in wp_posts("https://pkhack.altervista.org")]
    print("Papersera…"); news += [dict(n, src="Papersera") for n in wp_posts("https://www.papersera.net/wp", "PK") if PK_RX.search(n["title"])]
    news.sort(key=lambda n: n["date"], reverse=True)
    print("Panini…");    found = panini()
    prev = {i["id"]: i for i in old.get("items", [])}
    for i in found:
        i["date"] = prev.get(i["id"], {}).get("date", TODAY)   # data in cui l'abbiamo vista la prima volta
        prev[i["id"]] = {**prev.get(i["id"], {}), **i}
    items = sorted(prev.values(), key=lambda i: i.get("date", ""), reverse=True)[:80]
    data = {"updated": datetime.datetime.utcnow().replace(microsecond=0).isoformat() + "Z",
            "news": news[:25] or old.get("news", []), "items": items, "next": whats_next() or old.get("next")}
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), "utf-8")
    print(f"OK · {len(data['news'])} articoli · {len(items)} albi candidati")
    print("Catalogo…")
    if catalogo(news): sys.exit("Né PK Hack né ComicsBox raggiungibili: catalogo non controllato")

if __name__ == "__main__":
    main()
